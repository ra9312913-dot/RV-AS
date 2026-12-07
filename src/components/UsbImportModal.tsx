import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FileText,
  Folder,
  FolderOpen,
  HardDrive,
  RefreshCw,
  Upload,
  Usb,
  X,
} from 'lucide-react';
import {
  extractPdfTextPages,
  isPdfFile,
  loadPdfDocument,
  readFileAsBytes,
  readFileAsText,
} from '../pdf/pdfjs';
import type { BlobRecord, BookItem, NotebookPage, PaperStyle, Subject } from '../types';
import { dbPut, fmtBytes, guessSubjectIdFromTitle, uid } from '../db/studyDb';
import {
  isAndroidUsbAvailable,
  isWebDirectoryPickerSupported,
  listAndroidUsbEntries,
  listAndroidUsbVolumes,
  readDirectoryHandleEntries,
  readUsbEntryAsFile,
  requestAndroidUsbPermission,
  writeBlobToWebDirectory,
  writeBytesToAndroidUsb,
  type UsbFileEntry,
  type UsbVolumeInfo,
} from '../utils/usbBridge';
import {
  getSafePdfIndexLimit,
  MAX_EXTRACTED_TEXT_CHARS,
  MAX_OFFLINE_IMPORT_BYTES,
  toExactArrayBuffer,
} from '../utils/deviceMemory';

interface UsbImportModalProps {
  open: boolean;
  mode: 'textbooks' | 'notebook';
  subjects: Subject[];
  targetSubject?: Subject;
  activeNotebookPage?: NotebookPage;
  onClose: () => void;
  onImportedBook?: (book: BookItem) => void;
  onImportedNotebookPage?: (page: NotebookPage) => void;
  onToast: (msg: string) => void;
}

export const UsbImportModal: React.FC<UsbImportModalProps> = ({
  open,
  mode,
  subjects,
  targetSubject,
  activeNotebookPage,
  onClose,
  onImportedBook,
  onImportedNotebookPage,
  onToast,
}) => {
  const androidMode = isAndroidUsbAvailable();
  const allowedExts =
    mode === 'textbooks' ? ['pdf', 'txt', 'md'] : ['pdf', 'txt', 'md', 'json'];

  const [volumes, setVolumes] = useState<UsbVolumeInfo[]>([]);
  const [currentAndroidPath, setCurrentAndroidPath] = useState<string>('');
  const [androidTrail, setAndroidTrail] = useState<string[]>([]);

  const [webDirStack, setWebDirStack] = useState<FileSystemDirectoryHandle[]>([]);
  const [entries, setEntries] = useState<UsbFileEntry[]>([]);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [exportingUsb, setExportingUsb] = useState<boolean>(false);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const loadAndroidVolumes = async () => {
    setBusy(true);
    try {
      await requestAndroidUsbPermission();
      const vols = listAndroidUsbVolumes();
      setVolumes(vols);
      if (vols.length > 0) {
        const preferred = vols.find((v) => v.removable) || vols[0];
        setCurrentAndroidPath(preferred.path);
        setAndroidTrail([preferred.path]);
        setEntries(listAndroidUsbEntries(preferred.path, allowedExts));
        setStatusMsg('');
      } else {
        setEntries([]);
        setStatusMsg('Plug in a USB OTG drive or use "Pick Folder / Files" below.');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setSelectedPaths(new Set());
    setStatusMsg('');
    if (androidMode) {
      loadAndroidVolumes();
    } else {
      setVolumes([]);
      setEntries([]);
      setWebDirStack([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const openAndroidDir = (dirPath: string) => {
    setCurrentAndroidPath(dirPath);
    setAndroidTrail((prev) => [...prev, dirPath]);
    setSelectedPaths(new Set());
    setEntries(listAndroidUsbEntries(dirPath, allowedExts));
  };

  const goBackAndroid = () => {
    if (androidTrail.length <= 1) return;
    const nextTrail = androidTrail.slice(0, -1);
    const parent = nextTrail[nextTrail.length - 1];
    setAndroidTrail(nextTrail);
    setCurrentAndroidPath(parent);
    setSelectedPaths(new Set());
    setEntries(listAndroidUsbEntries(parent, allowedExts));
  };

  const handleOpenWebUsbFolder = async () => {
    const win = window as Window & {
      showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
    };
    if (typeof win.showDirectoryPicker === 'function') {
      try {
        setBusy(true);
        const dirHandle = await win.showDirectoryPicker({
          mode: mode === 'notebook' ? 'readwrite' : 'read',
        });
        setWebDirStack([dirHandle]);
        setSelectedPaths(new Set());
        const items = await readDirectoryHandleEntries(dirHandle, allowedExts);
        setEntries(items);
        setStatusMsg(
          items.length === 0
            ? `No matching files (${allowedExts.map((e) => '.' + e).join(', ')}) found in "${dirHandle.name}".`
            : ''
        );
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          folderInputRef.current?.click();
        }
      } finally {
        setBusy(false);
      }
    } else {
      folderInputRef.current?.click();
    }
  };

  const handleFallbackFolderInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const extSet = new Set(allowedExts);
    const filtered: UsbFileEntry[] = files
      .filter((f) => extSet.has((f.name.split('.').pop() || '').toLowerCase()))
      .map((f) => ({
        name: f.name,
        path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
        isDir: false,
        size: f.size,
        ext: (f.name.split('.').pop() || '').toLowerCase(),
        lastModified: f.lastModified,
        browserFile: f,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    setEntries(filtered);
    setSelectedPaths(new Set(filtered.map((x) => x.path)));
    setStatusMsg(
      filtered.length === 0
        ? `No ${allowedExts.map((x) => '.' + x).join(' / ')} files in the chosen folder.`
        : `Found ${filtered.length} file(s) ready to import.`
    );
    e.target.value = '';
  };

  const openWebSubDir = async (dirHandle: FileSystemDirectoryHandle) => {
    setBusy(true);
    try {
      const items = await readDirectoryHandleEntries(
        dirHandle,
        allowedExts,
        webDirStack.map((d) => d.name).join('/')
      );
      setWebDirStack((prev) => [...prev, dirHandle]);
      setSelectedPaths(new Set());
      setEntries(items);
    } finally {
      setBusy(false);
    }
  };

  const goBackWebDir = async () => {
    if (webDirStack.length <= 1) return;
    const nextStack = webDirStack.slice(0, -1);
    const parent = nextStack[nextStack.length - 1];
    setBusy(true);
    try {
      const items = await readDirectoryHandleEntries(
        parent,
        allowedExts,
        nextStack.slice(0, -1).map((d) => d.name).join('/')
      );
      setWebDirStack(nextStack);
      setSelectedPaths(new Set());
      setEntries(items);
    } finally {
      setBusy(false);
    }
  };

  const toggleSelect = (path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const importSelected = async () => {
    const picks = entries.filter((e) => !e.isDir && selectedPaths.has(e.path));
    if (picks.length === 0) {
      onToast('Select at least one file from the USB list');
      return;
    }

    setBusy(true);
    let importedBooksCount = 0;
    let importedNotesCount = 0;

    try {
      for (const entry of picks) {
        const file = await readUsbEntryAsFile(entry);
        const isPdf = await isPdfFile(file);
        const title = entry.name.replace(/\.(pdf|txt|md|json)$/i, '') || 'USB Import';

        if (mode === 'notebook' && !isPdf && targetSubject) {
          const text = await readFileAsText(file);
          let noteText = text;
          let parsedStrokes = [];
          let paper: PaperStyle = 'ruled';
          if (entry.ext === 'json') {
            try {
              const obj = JSON.parse(text);
              if (typeof obj.textNote === 'string') noteText = obj.textNote;
              if (Array.isArray(obj.strokes)) parsedStrokes = obj.strokes;
              if (obj.paper) paper = obj.paper;
            } catch {
              // Treat plain JSON as note text
            }
          }
          const page: NotebookPage = {
            id: uid(),
            subjectId: targetSubject.id,
            title,
            paper,
            strokes: parsedStrokes,
            textNote: noteText,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          await dbPut('pages', page);
          onImportedNotebookPage?.(page);
          importedNotesCount++;
        } else {
          // Import as Textbook (available in Textbooks & Side Reference pane inside Notebook)
          const id = uid();
          const subjectId =
            targetSubject?.id || guessSubjectIdFromTitle(title, subjects);

          if (isPdf) {
            if (file.size > MAX_OFFLINE_IMPORT_BYTES) {
              throw new Error(`${entry.name} exceeds 32 MB limit for 3 GB tablets`);
            }
            const bytes = await readFileAsBytes(file);
            const storedBuffer = toExactArrayBuffer(bytes);
            const doc = await loadPdfDocument(bytes);
            const pageTexts = await extractPdfTextPages(doc, getSafePdfIndexLimit(bytes.byteLength));
            const totalPages = doc.numPages;
            try {
              await doc.destroy();
            } catch {
              // Ignore PDF cleanup failure
            }
            const book: BookItem = {
              id,
              kind: 'textbook',
              subjectId,
              title,
              format: 'pdf',
              totalPages,
              lastPage: 1,
              size: file.size || bytes.byteLength,
              addedAt: Date.now(),
              pageTexts,
              extractedText: pageTexts.join('\n').slice(0, MAX_EXTRACTED_TEXT_CHARS),
              bookmarks: [],
            };
            await dbPut('books', book);
            await dbPut('blobs', {
              id,
              data: storedBuffer,
              mimeType: 'application/pdf',
            } as BlobRecord);
            onImportedBook?.(book);
          } else {
            const text = await readFileAsText(file);
            const book: BookItem = {
              id,
              kind: 'textbook',
              subjectId,
              title,
              format: 'txt',
              totalPages: 1,
              lastPage: 1,
              size: file.size || text.length,
              addedAt: Date.now(),
              pageTexts: [text],
              extractedText: text.slice(0, MAX_EXTRACTED_TEXT_CHARS),
            };
            await dbPut('books', book);
            await dbPut('blobs', {
              id,
              data: text,
              mimeType: 'text/plain',
            } as BlobRecord);
            onImportedBook?.(book);
          }
          importedBooksCount++;
        }
      }

      if (importedNotesCount > 0 && importedBooksCount > 0) {
        onToast(
          `Imported ${importedNotesCount} notebook page(s) and ${importedBooksCount} reference textbook(s) from USB`
        );
      } else if (importedNotesCount > 0) {
        onToast(`Imported ${importedNotesCount} note page(s) into ${targetSubject?.name || 'Notebook'} from USB`);
      } else if (importedBooksCount > 0) {
        onToast(`Imported ${importedBooksCount} textbook(s) from USB`);
      }
      onClose();
    } catch (err) {
      onToast('USB import error: ' + (err instanceof Error ? err.message : 'Failed'));
    } finally {
      setBusy(false);
    }
  };

  const handleExportActivePageToUsb = async () => {
    if (!activeNotebookPage || !targetSubject) return;
    setExportingUsb(true);
    try {
      const safeName = `${targetSubject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-page-${Date.now()}.json`;
      const jsonStr = JSON.stringify(
        {
          subjectName: targetSubject.name,
          title: activeNotebookPage.title,
          paper: activeNotebookPage.paper,
          textNote: activeNotebookPage.textNote,
          strokes: activeNotebookPage.strokes,
          textBoxes: activeNotebookPage.textBoxes || [],
          exportedAt: new Date().toISOString(),
        },
        null,
        2
      );

      if (androidMode && currentAndroidPath) {
        const enc = new TextEncoder().encode(jsonStr);
        const res = await writeBytesToAndroidUsb(currentAndroidPath, safeName, enc);
        if (res.ok) {
          onToast(`Saved ${safeName} directly to USB`);
          setEntries(listAndroidUsbEntries(currentAndroidPath, allowedExts));
        } else {
          onToast(res.error || 'USB folder is read-only — use Download PNG');
        }
      } else if (webDirStack.length > 0) {
        const dir = webDirStack[webDirStack.length - 1];
        await writeBlobToWebDirectory(dir, safeName, new Blob([jsonStr], { type: 'application/json' }));
        onToast(`Saved ${safeName} directly to "${dir.name}"`);
        setEntries(await readDirectoryHandleEntries(dir, allowedExts));
      } else {
        onToast('Open a USB folder first to save this notebook page directly to USB');
      }
    } catch (err) {
      onToast('USB save error: ' + (err instanceof Error ? err.message : 'Write denied'));
    } finally {
      setExportingUsb(false);
    }
  };

  const selectableFiles = entries.filter((e) => !e.isDir);

  return (
    <div className="fixed top-0 right-0 bottom-0 left-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="slate-card flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--or)] text-white">
              <Usb className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif-display text-xl italic text-[var(--ink)]">
                {mode === 'textbooks'
                  ? 'Import Textbooks from USB Drive'
                  : `USB Drive · ${targetSubject?.name || 'Notebook'}`}
              </h3>
              <p className="text-xs text-[var(--mute)]">
                {mode === 'textbooks'
                  ? 'Browse plugged-in USB drives directly and load PDF, TXT, or MD textbooks offline.'
                  : 'Import note files (.txt/.md/.json) into pages, side PDFs, or save current page to USB.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close USB dialog"
            onClick={onClose}
            className="slate-btn flex h-10 w-10 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* USB Volume / Folder Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--card2)] px-4 py-2.5">
          {androidMode ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {volumes.map((v) => (
                <button
                  key={v.path}
                  type="button"
                  onClick={() => {
                    setCurrentAndroidPath(v.path);
                    setAndroidTrail([v.path]);
                    setSelectedPaths(new Set());
                    setEntries(listAndroidUsbEntries(v.path, allowedExts));
                  }}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                    currentAndroidPath.startsWith(v.path) ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  {v.label} {v.removable ? '(USB)' : ''}
                </button>
              ))}
              {androidTrail.length > 1 && (
                <button
                  type="button"
                  onClick={goBackAndroid}
                  className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Up
                </button>
              )}
              <button
                type="button"
                onClick={loadAndroidVolumes}
                className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold"
                title="Rescan USB OTG volumes"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Rescan
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleOpenWebUsbFolder}
                className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
              >
                <FolderOpen className="h-4 w-4" />
                {isWebDirectoryPickerSupported()
                  ? webDirStack.length > 0
                    ? `Switch USB Folder (${webDirStack[webDirStack.length - 1].name})`
                    : 'Connect USB Drive / Folder'
                  : 'Select USB Folder'}
              </button>
              {webDirStack.length > 1 && (
                <button
                  type="button"
                  onClick={goBackWebDir}
                  className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
              )}
              <input
                ref={folderInputRef}
                type="file"
                multiple
                webkitdirectory=""
                onChange={handleFallbackFolderInput}
                className="hidden"
              />
            </div>
          )}

          {mode === 'notebook' && activeNotebookPage && (
            <button
              type="button"
              disabled={exportingUsb}
              onClick={handleExportActivePageToUsb}
              className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
              title="Backup current notebook page JSON directly onto open USB folder"
            >
              <Upload className="h-3.5 w-3.5 text-[var(--or)]" />
              {exportingUsb ? 'Saving...' : 'Save Page to USB'}
            </button>
          )}
        </div>

        {/* File Browser List */}
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {busy && (
            <p className="text-xs font-medium text-[var(--mute)]">Reading USB directory...</p>
          )}
          {statusMsg && !busy && (
            <div className="slate-subcard p-4 text-center text-xs text-[var(--mute)]">
              {statusMsg}
            </div>
          )}

          {!busy && entries.length === 0 && !statusMsg && (
            <div className="slate-subcard p-6 text-center text-sm text-[var(--mute)]">
              {androidMode
                ? 'This folder has no PDF/TXT/MD study files. Tap a folder above or Rescan your USB drive.'
                : 'Tap "Connect USB Drive / Folder" to browse PDFs and notes straight from your USB drive.'}
            </div>
          )}

          {entries.map((item) => {
            if (item.isDir) {
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() =>
                    androidMode
                      ? openAndroidDir(item.path)
                      : item.webDirHandle && openWebSubDir(item.webDirHandle)
                  }
                  className="slate-subcard flex min-h-[46px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left hover:border-[var(--or)]"
                >
                  <span className="flex items-center gap-2.5 font-semibold text-sm text-[var(--ink)]">
                    <Folder className="h-4 w-4 text-[var(--or)]" />
                    {item.name}
                  </span>
                  <span className="text-xs text-[var(--mute)]">Open →</span>
                </button>
              );
            }

            const checked = selectedPaths.has(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => toggleSelect(item.path)}
                className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition ${
                  checked
                    ? 'border-[var(--or)] bg-[var(--or-soft)]'
                    : 'border-[var(--line)] bg-[var(--card2)]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                      checked
                        ? 'border-[var(--or)] bg-[var(--or)] text-white'
                        : 'border-[var(--line)] bg-[var(--card)]'
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <FileText className="h-4 w-4 shrink-0 text-[var(--mute)]" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--ink)]">{item.name}</div>
                    <div className="text-[11px] text-[var(--mute)]">
                      {item.ext.toUpperCase()} · {fmtBytes(item.size)}
                      {mode === 'notebook'
                        ? item.ext === 'pdf'
                          ? ' · Imports as Side Reference Textbook'
                          : ' · Imports as New Notebook Page'
                        : ' · Imports into Textbooks Shelf'}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--card2)] px-4 py-3">
          <div className="flex items-center gap-2">
            {selectableFiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (selectedPaths.size === selectableFiles.length) {
                    setSelectedPaths(new Set());
                  } else {
                    setSelectedPaths(new Set(selectableFiles.map((f) => f.path)));
                  }
                }}
                className="slate-btn min-h-[38px] rounded-xl px-3 text-xs font-semibold"
              >
                {selectedPaths.size === selectableFiles.length ? 'Clear All' : `Select All (${selectableFiles.length})`}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="slate-btn min-h-[42px] rounded-xl px-4 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || selectedPaths.size === 0}
              onClick={importSelected}
              className="slate-btn-or min-h-[42px] rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
            >
              {busy
                ? 'Importing...'
                : `Import Selected (${selectedPaths.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
