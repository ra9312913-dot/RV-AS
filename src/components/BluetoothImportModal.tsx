import React, { useEffect, useRef, useState } from 'react';
import {
  Bluetooth,
  BluetoothConnected,
  BluetoothSearching,
  Check,
  FileText,
  FolderOpen,
  Radio,
  RefreshCw,
  Send,
  Smartphone,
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
  connectDesktopWebBluetoothDevice,
  getAndroidBluetoothState,
  isAndroidBluetoothBridgeAvailable,
  isWebBluetoothSupported,
  listPairedBluetoothDevices,
  onBluetoothFileReceived,
  readBluetoothEntryAsFile,
  requestAndroidBluetoothPermissions,
  requestAndroidEnableBluetooth,
  scanAndroidBluetoothInbox,
  sendBytesViaBluetooth,
  startBluetoothReceiveListener,
  stopBluetoothReceiveListener,
  type BluetoothInboxEntry,
  type PairedBluetoothDevice,
} from '../utils/bluetoothBridge';
import {
  getSafePdfIndexLimit,
  MAX_EXTRACTED_TEXT_CHARS,
  MAX_OFFLINE_IMPORT_BYTES,
  toExactArrayBuffer,
} from '../utils/deviceMemory';

interface BluetoothImportModalProps {
  open: boolean;
  mode: 'textbooks' | 'notebook' | 'library';
  subjects?: Subject[];
  targetSubject?: Subject;
  activeNotebookPage?: NotebookPage;
  onClose: () => void;
  onImportedBook?: (book: BookItem) => void;
  onImportedNotebookPage?: (page: NotebookPage) => void;
  onToast: (msg: string) => void;
}

export const BluetoothImportModal: React.FC<BluetoothImportModalProps> = ({
  open,
  mode,
  subjects = [],
  targetSubject,
  activeNotebookPage,
  onClose,
  onImportedBook,
  onImportedNotebookPage,
  onToast,
}) => {
  const nativeBt = isAndroidBluetoothBridgeAvailable();
  const allowedExts =
    mode === 'notebook' ? ['pdf', 'txt', 'md', 'json'] : ['pdf', 'txt', 'md'];

  const [btState, setBtState] = useState(() => getAndroidBluetoothState());
  const [pairedDevices, setPairedDevices] = useState<PairedBluetoothDevice[]>([]);
  const [inboxEntries, setInboxEntries] = useState<BluetoothInboxEntry[]>([]);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [listening, setListening] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [sendingTo, setSendingTo] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [selectedPeerAddr, setSelectedPeerAddr] = useState<string>('');
  const folderFallbackRef = useRef<HTMLInputElement | null>(null);

  const refreshAndroidBluetooth = async (askPerms = false) => {
    setBusy(true);
    try {
      if (askPerms) {
        await requestAndroidBluetoothPermissions();
      }
      const nextState = getAndroidBluetoothState();
      setBtState(nextState);
      const paired = listPairedBluetoothDevices();
      setPairedDevices(paired);
      if (paired.length > 0 && !selectedPeerAddr) {
        setSelectedPeerAddr(paired[0].address);
      }
      const items = scanAndroidBluetoothInbox(allowedExts);
      setInboxEntries(items);
      if (items.length === 0) {
        setStatusMsg(
          'No Bluetooth files detected yet. Turn on "Receive via Bluetooth" below or accept a Bluetooth share from another tablet/phone, then tap Scan Inbox.'
        );
      } else {
        setStatusMsg('');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open) {
      if (listening) {
        stopBluetoothReceiveListener();
        setListening(false);
      }
      return;
    }

    setSelectedPaths(new Set());
    setStatusMsg('');
    if (nativeBt) {
      refreshAndroidBluetooth(true);
    } else {
      setInboxEntries([]);
      setPairedDevices([]);
    }

    const unsub = onBluetoothFileReceived((info) => {
      onToast(`Bluetooth received: ${info.name}`);
      const refreshed = scanAndroidBluetoothInbox(allowedExts);
      setInboxEntries(refreshed);
      setSelectedPaths((prev) => new Set([...prev, info.path]));
      setStatusMsg('');
    });

    return () => {
      unsub();
      stopBluetoothReceiveListener();
      setListening(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const handleEnableBluetooth = async () => {
    setBusy(true);
    try {
      await requestAndroidBluetoothPermissions();
      const ok = await requestAndroidEnableBluetooth();
      const nextState = getAndroidBluetoothState();
      setBtState(nextState);
      if (ok || nextState.enabled) {
        onToast('Bluetooth turned on');
        await refreshAndroidBluetooth(false);
      } else {
        onToast('Bluetooth remained off');
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleReceiveServer = async () => {
    if (listening) {
      stopBluetoothReceiveListener();
      setListening(false);
      onToast('Bluetooth direct receive paused');
      return;
    }
    await requestAndroidBluetoothPermissions();
    const curState = getAndroidBluetoothState();
    if (!curState.enabled) {
      const enabled = await requestAndroidEnableBluetooth();
      setBtState(getAndroidBluetoothState());
      if (!enabled) {
        onToast('Turn on Bluetooth to receive direct transfers');
        return;
      }
    }
    const res = startBluetoothReceiveListener();
    if (res.ok) {
      setListening(true);
      onToast('Listening for direct Bluetooth study files...');
    } else {
      onToast(res.error || 'Could not start Bluetooth receiver');
    }
  };

  const handleSendNoteToDevice = async () => {
    if (!activeNotebookPage || !targetSubject) return;
    if (!selectedPeerAddr) {
      onToast('Pair and select a receiving device first');
      return;
    }
    setSendingTo(selectedPeerAddr);
    try {
      const safeName = `${targetSubject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-bt-${Date.now()}.json`;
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
      const bytes = new TextEncoder().encode(jsonStr);
      const res = await sendBytesViaBluetooth(selectedPeerAddr, safeName, bytes);
      if (res.ok) {
        onToast(`Sent "${safeName}" via Bluetooth`);
      } else {
        onToast(res.error || 'Bluetooth send failed — ensure receiver has "Receive via Bluetooth" active');
      }
    } finally {
      setSendingTo(null);
    }
  };

  const handleDesktopWebBluetooth = async () => {
    setBusy(true);
    try {
      const res = await connectDesktopWebBluetoothDevice();
      if (res.noteText) {
        const name = `${res.deviceName.replace(/[^a-z0-9]+/gi, '_')}_bt_note.txt`;
        const file = new File([res.noteText], name, { type: 'text/plain', lastModified: Date.now() });
        const item: BluetoothInboxEntry = {
          name,
          path: `webbt://${name}`,
          size: file.size,
          ext: 'txt',
          lastModified: Date.now(),
          source: `BLE: ${res.deviceName}`,
          browserFile: file,
        };
        setInboxEntries((prev) => [item, ...prev]);
        setSelectedPaths((prev) => new Set([...prev, item.path]));
        onToast(`Read note stream from ${res.deviceName}`);
      } else {
        onToast(`Connected "${res.deviceName}". Select received files below or open your Bluetooth folder.`);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'NotFoundError') {
        onToast(err instanceof Error ? err.message : 'Bluetooth scan cancelled');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBrowserBluetoothFolder = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const extSet = new Set(allowedExts);
    const items: BluetoothInboxEntry[] = files
      .filter((f) => extSet.has((f.name.split('.').pop() || '').toLowerCase()))
      .filter((f) => f.size <= MAX_OFFLINE_IMPORT_BYTES)
      .map((f, idx) => ({
        name: f.name,
        path: `browserbt://${idx}_${f.name}`,
        size: f.size,
        ext: (f.name.split('.').pop() || '').toLowerCase(),
        lastModified: f.lastModified,
        source: 'Bluetooth Exchange Selection',
        browserFile: f,
      }));
    setInboxEntries(items);
    setSelectedPaths(new Set(items.map((x) => x.path)));
    setStatusMsg(
      items.length === 0
        ? `No files under 32 MB matching ${allowedExts.map((x) => '.' + x).join(', ')} selected.`
        : `Ready to import ${items.length} file(s).`
    );
    e.target.value = '';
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
    const picks = inboxEntries.filter((e) => selectedPaths.has(e.path));
    if (picks.length === 0) {
      onToast('Select at least one Bluetooth file first');
      return;
    }

    setBusy(true);
    let booksAdded = 0;
    let notesAdded = 0;

    try {
      for (const entry of picks) {
        const file = await readBluetoothEntryAsFile(entry);
        const isPdf = await isPdfFile(file);
        const title = entry.name.replace(/\.(pdf|txt|md|json)$/i, '') || 'Bluetooth Import';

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
              // Keep JSON string as plain note text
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
          notesAdded++;
        } else {
          const id = uid();
          const bookKind = mode === 'library' ? 'story' : 'textbook';
          const subjectId =
            mode === 'library'
              ? undefined
              : targetSubject?.id || guessSubjectIdFromTitle(title, subjects);

          if (isPdf) {
            const bytes = await readFileAsBytes(file);
            if (bytes.byteLength > MAX_OFFLINE_IMPORT_BYTES) {
              throw new Error(`${entry.name} exceeds 32 MB limit for 3 GB tablets`);
            }
            const storedBuffer = toExactArrayBuffer(bytes);
            const doc = await loadPdfDocument(bytes);
            const pageTexts = await extractPdfTextPages(
              doc,
              getSafePdfIndexLimit(bytes.byteLength)
            );
            const totalPages = doc.numPages;
            try {
              await doc.destroy();
            } catch {
              // Ignore PDF cleanup failure
            }
            const book: BookItem = {
              id,
              kind: bookKind,
              subjectId,
              author: mode === 'library' ? 'Bluetooth PDF' : undefined,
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
              kind: bookKind,
              subjectId,
              author: mode === 'library' ? 'Bluetooth File' : undefined,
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
          booksAdded++;
        }
      }

      if (notesAdded > 0 && booksAdded > 0) {
        onToast(`Imported ${notesAdded} note page(s) and ${booksAdded} PDF(s) via Bluetooth`);
      } else if (notesAdded > 0) {
        onToast(`Imported ${notesAdded} note page(s) into ${targetSubject?.name || 'Notebook'} via Bluetooth`);
      } else if (booksAdded > 0) {
        onToast(
          `Imported ${booksAdded} ${mode === 'library' ? 'book(s)' : 'textbook(s)'} via Bluetooth`
        );
      }
      onClose();
    } catch (err) {
      onToast('Bluetooth import failed: ' + (err instanceof Error ? err.message : 'Error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed top-0 right-0 bottom-0 left-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="slate-card flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--or)] text-white">
              <Bluetooth className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-serif-display text-xl italic text-[var(--ink)]">
                {mode === 'textbooks'
                  ? 'Import Textbooks via Bluetooth'
                  : mode === 'library'
                  ? 'Import Books via Bluetooth'
                  : `Bluetooth Transfer · ${targetSubject?.name || 'Notebook'}`}
              </h3>
              <p className="text-xs text-[var(--mute)]">
                Receive PDFs, guides, or study notes beamed directly from another tablet or phone (max 32 MB).
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Bluetooth dialog"
            onClick={onClose}
            className="slate-btn flex h-10 w-10 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Radio & Direct Receive Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--card2)] px-4 py-2.5">
          {nativeBt ? (
            <div className="flex flex-wrap items-center gap-2">
              {!btState.enabled && (
                <button
                  type="button"
                  onClick={handleEnableBluetooth}
                  className="slate-btn-inv flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <Bluetooth className="h-4 w-4 text-[var(--or)]" />
                  Turn On Bluetooth
                </button>
              )}

              <button
                type="button"
                onClick={toggleReceiveServer}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
                  listening ? 'slate-btn-or' : 'slate-btn'
                }`}
              >
                {listening ? (
                  <BluetoothConnected className="h-4 w-4" />
                ) : (
                  <Radio className="h-4 w-4 text-[var(--or)]" />
                )}
                {listening ? 'Receiving Active (Tap to Pause)' : 'Receive Direct via Bluetooth'}
              </button>

              <button
                type="button"
                onClick={() => refreshAndroidBluetooth(true)}
                className="slate-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Scan Inbox
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {isWebBluetoothSupported() && (
                <button
                  type="button"
                  onClick={handleDesktopWebBluetooth}
                  className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                >
                  <BluetoothSearching className="h-4 w-4" />
                  Scan Nearby BLE Device
                </button>
              )}
              <button
                type="button"
                onClick={() => folderFallbackRef.current?.click()}
                className="slate-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
              >
                <FolderOpen className="h-4 w-4 text-[var(--or)]" />
                Select Bluetooth Received Files
              </button>
              <input
                ref={folderFallbackRef}
                type="file"
                multiple
                accept={allowedExts.map((x) => '.' + x).join(',')}
                onChange={handleBrowserBluetoothFolder}
                className="hidden"
              />
            </div>
          )}

          {nativeBt && mode === 'notebook' && activeNotebookPage && pairedDevices.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Paired Bluetooth device"
                value={selectedPeerAddr}
                onChange={(e) => setSelectedPeerAddr(e.target.value)}
                className="slate-input min-h-[38px] max-w-[180px] px-2.5 text-xs font-medium"
              >
                {pairedDevices.map((d) => (
                  <option key={d.address} value={d.address}>
                    {d.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={sendingTo !== null}
                onClick={handleSendNoteToDevice}
                className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
              >
                <Send className="h-3.5 w-3.5 text-[var(--or)]" />
                {sendingTo ? 'Sending...' : 'Send Page'}
              </button>
            </div>
          )}
        </div>

        {/* Paired Devices Summary Strip */}
        {nativeBt && pairedDevices.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] px-4 py-2 text-xs text-[var(--mute)]">
            <span className="font-semibold text-[var(--ink)]">Paired Devices:</span>
            {pairedDevices.slice(0, 5).map((d) => (
              <span
                key={d.address}
                className="inline-flex items-center gap-1 text-xs text-[var(--mute)]"
              >
                <Smartphone className="h-3 w-3 text-[var(--or)]" />
                {d.name}
              </span>
            ))}
          </div>
        )}

        {/* Received Bluetooth Files List */}
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {busy && (
            <p className="text-xs font-medium text-[var(--mute)]">Scanning Bluetooth transfers...</p>
          )}
          {statusMsg && !busy && inboxEntries.length === 0 && (
            <div className="slate-subcard p-5 text-center text-xs text-[var(--mute)]">
              {statusMsg}
            </div>
          )}

          {inboxEntries.map((item) => {
            const checked = selectedPaths.has(item.path);
            const tooBig = item.size > MAX_OFFLINE_IMPORT_BYTES;
            return (
              <button
                key={item.path}
                type="button"
                disabled={tooBig}
                onClick={() => toggleSelect(item.path)}
                className={`flex min-h-[50px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-left transition ${
                  tooBig
                    ? 'border-[var(--line)] bg-[var(--card2)] opacity-55'
                    : checked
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
                  <FileText className="h-4 w-4 shrink-0 text-[var(--or)]" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--ink)]">{item.name}</div>
                    <div className="text-[11px] text-[var(--mute)] tabular-nums">
                      {item.ext.toUpperCase()} · {fmtBytes(item.size)} · {item.source}
                      {tooBig ? ' · Exceeds 32 MB limit' : ''}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--card2)] px-4 py-3">
          <div>
            {inboxEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const importable = inboxEntries.filter((f) => f.size <= MAX_OFFLINE_IMPORT_BYTES);
                  if (selectedPaths.size === importable.length) {
                    setSelectedPaths(new Set());
                  } else {
                    setSelectedPaths(new Set(importable.map((f) => f.path)));
                  }
                }}
                className="slate-btn min-h-[38px] rounded-xl px-3 text-xs font-semibold"
              >
                {selectedPaths.size > 0 ? 'Clear Selection' : `Select All (${inboxEntries.length})`}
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
              {busy ? 'Importing...' : `Import Selected (${selectedPaths.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
