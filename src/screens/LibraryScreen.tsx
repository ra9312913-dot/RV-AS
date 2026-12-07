import React, { useEffect, useRef, useState } from 'react';
import {
  extractPdfTextPages,
  isPdfFile,
  loadPdfDocument,
  readFileAsBytes,
  readFileAsText,
  toPdfBytes,
  type PDFDocumentProxy,
} from '../pdf/pdfjs';
import {
  AlertCircle,
  Bluetooth,
  Bookmark,
  BookmarkCheck,
  BookText,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BlobRecord, BookItem, Stroke } from '../types';
import { dbAll, dbDel, dbGet, dbPut, fmtBytes, uid } from '../db/studyDb';
import { ConfirmModal } from '../components/PinModal';
import { AnnotatablePdfCanvas, type PdfFitMode } from '../components/AnnotatablePdfCanvas';
import { BluetoothImportModal } from '../components/BluetoothImportModal';
import {
  getSafePdfIndexLimit,
  MAX_EXTRACTED_TEXT_CHARS,
  MAX_OFFLINE_IMPORT_BYTES,
  toExactArrayBuffer,
} from '../utils/deviceMemory';

interface LibraryScreenProps {
  initialStoryId?: string;
  fingerDraw?: boolean;
  onToggleFingerDraw?: () => void;
  onToast: (msg: string) => void;
  onDataChange: () => void;
}

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  initialStoryId,
  fingerDraw = false,
  onToggleFingerDraw,
  onToast,
  onDataChange,
}) => {
  const [books, setBooks] = useState<BookItem[]>([]);
  const [activeBook, setActiveBook] = useState<BookItem | null>(null);
  const activeBookRef = useRef<BookItem | null>(null);
  activeBookRef.current = activeBook;

  const [body, setBody] = useState('');
  const [fontSize, setFontSize] = useState(19);
  const [serif, setSerif] = useState(true);

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [fitMode, setFitMode] = useState<PdfFitMode>('fit-width');
  const [effectiveScale, setEffectiveScale] = useState(1.0);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [jumpInput, setJumpInput] = useState('');
  const [importing, setImporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<BookItem | null>(null);
  const [btOpen, setBtOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const openSeqRef = useRef(0);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);

  useEffect(() => {
    return () => {
      try {
        pdfDocRef.current?.destroy?.();
      } catch {
        // Ignore cleanup
      }
      pdfDocRef.current = null;
    };
  }, []);

  useEffect(() => {
    dbAll<BookItem>('books').then((all) => {
      const filtered = all
        .filter((b) => b.kind === 'story')
        .sort((a, b) => b.addedAt - a.addedAt);
      setBooks(filtered);
      if (initialStoryId) {
        const match = filtered.find((s) => s.id === initialStoryId);
        if (match) openItem(match);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialStoryId]);

  const openItem = async (item: BookItem, jumpToPage?: number) => {
    const seq = ++openSeqRef.current;
    try {
      await pdfDocRef.current?.destroy?.();
    } catch {
      // Ignore cleanup
    }
    pdfDocRef.current = null;
    setPdfDoc(null);
    setPdfError(null);
    setBody('');
    setShowBookmarks(false);
    setActiveBook(item);

    if (item.format === 'pdf') {
      setPdfLoading(true);
      try {
        const rec = await dbGet<BlobRecord>('blobs', item.id);
        if (seq !== openSeqRef.current) return;
        const bytes = toPdfBytes(rec?.data);
        if (!bytes || bytes.byteLength === 0) {
          throw new Error('Stored PDF file data is missing or empty.');
        }
        const doc = await loadPdfDocument(bytes);
        if (seq !== openSeqRef.current) {
          try {
            await doc.destroy();
          } catch {
            // Ignore stale cleanup
          }
          return;
        }
        pdfDocRef.current = doc;
        setPdfDoc(doc);
        setFitMode('fit-width');
        const target = jumpToPage || item.lastPage || 1;
        setPageNum(Math.min(Math.max(1, target), doc.numPages));
      } catch (err) {
        if (seq !== openSeqRef.current) return;
        const msg = err instanceof Error ? err.message : 'Unable to open PDF';
        setPdfError(msg);
        onToast('Could not open PDF: ' + msg);
      } finally {
        if (seq === openSeqRef.current) {
          setPdfLoading(false);
        }
      }
    } else {
      setPdfLoading(false);
      const rec = await dbGet<BlobRecord>('blobs', item.id);
      if (seq !== openSeqRef.current) return;
      setBody(typeof rec?.data === 'string' ? rec.data : item.extractedText || '');
      setPageNum(1);
    }
  };

  const changePage = async (nextPage: number) => {
    setPageNum(nextPage);
    const current = activeBookRef.current;
    if (!current || !pdfDoc) return;
    const updated: BookItem = { ...current, lastPage: nextPage, totalPages: pdfDoc.numPages };
    activeBookRef.current = updated;
    setActiveBook(updated);
    await dbPut('books', updated);
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const handleSaveAnnotations = async (nextStrokes: Stroke[]) => {
    const current = activeBookRef.current;
    if (!current) return;
    const nextAnnotations = { ...(current.annotations || {}) };
    if (nextStrokes.length === 0) {
      delete nextAnnotations[pageNum];
    } else {
      nextAnnotations[pageNum] = nextStrokes;
    }
    const updated: BookItem = { ...current, annotations: nextAnnotations };
    activeBookRef.current = updated;
    setActiveBook(updated);
    await dbPut('books', updated);
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const toggleBookmark = async (targetPage = pageNum) => {
    const current = activeBookRef.current;
    if (!current) return;
    const existing = current.bookmarks || [];
    const removing = existing.includes(targetPage);
    const next = removing
      ? existing.filter((p) => p !== targetPage)
      : [...existing, targetPage].sort((a, b) => a - b);
    const updated: BookItem = { ...current, bookmarks: next };
    activeBookRef.current = updated;
    setActiveBook(updated);
    await dbPut('books', updated);
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    onToast(removing ? `Removed bookmark on page ${targetPage}` : `Bookmarked page ${targetPage}`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const pdfDetected = await isPdfFile(file);
      const id = uid();
      const rawName = (file.name || 'Imported File').trim();
      const title = rawName.replace(/\.(pdf|txt|md)$/i, '') || 'Untitled Document';

      if (pdfDetected) {
        if (file.size > MAX_OFFLINE_IMPORT_BYTES) {
          throw new Error('PDF exceeds 32 MB limit for 3 GB RAM tablets');
        }
        const bytes = await readFileAsBytes(file);
        const storedBuffer = toExactArrayBuffer(bytes);
        const doc = await loadPdfDocument(bytes);
        const pageTexts = await extractPdfTextPages(doc, getSafePdfIndexLimit(bytes.byteLength));
        const totalPages = doc.numPages;
        try {
          await doc.destroy();
        } catch {
          // Ignore PDF cleanup
        }
        const item: BookItem = {
          id,
          kind: 'story',
          title,
          author: 'Local PDF',
          format: 'pdf',
          totalPages,
          lastPage: 1,
          size: file.size || bytes.byteLength,
          addedAt: Date.now(),
          pageTexts,
          extractedText: pageTexts.join('\n').slice(0, MAX_EXTRACTED_TEXT_CHARS),
          bookmarks: [],
        };
        await dbPut('books', item);
        await dbPut('blobs', { id, data: storedBuffer, mimeType: 'application/pdf' } as BlobRecord);
        setBooks((prev) => [item, ...prev]);
        onToast(`Added PDF (${totalPages} pages) to Library`);
      } else {
        const text = await readFileAsText(file);
        const item: BookItem = {
          id,
          kind: 'story',
          title,
          author: 'Local File',
          format: 'txt',
          totalPages: 1,
          lastPage: 1,
          size: file.size || text.length,
          addedAt: Date.now(),
          pageTexts: [text],
          extractedText: text.slice(0, 120000),
        };
        await dbPut('books', item);
        await dbPut('blobs', { id, data: text, mimeType: 'text/plain' } as BlobRecord);
        setBooks((prev) => [item, ...prev]);
        onToast('Added book to offline Library');
      }
      onDataChange();
    } catch (err) {
      onToast('Could not read file: ' + (err instanceof Error ? err.message : 'Error'));
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleDelete = async (item: BookItem) => {
    await dbDel('books', item.id);
    await dbDel('blobs', item.id);
    setBooks((prev) => prev.filter((s) => s.id !== item.id));
    if (activeBook?.id === item.id) {
      setActiveBook(null);
      setPdfDoc(null);
      setPdfError(null);
    }
    setConfirmDelete(null);
    onDataChange();
    onToast('Removed from Library');
  };

  if (activeBook) {
    const savedBookmarks = activeBook.bookmarks || [];
    const isBookmarked = savedBookmarks.includes(pageNum);
    const isPdfItem = activeBook.format === 'pdf';

    return (
      <div className={`mx-auto ${isPdfItem ? 'max-w-7xl space-y-2.5 pb-6' : 'max-w-5xl space-y-4 pb-8'}`}>
        <div className="slate-card flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                openSeqRef.current++;
                setActiveBook(null);
                setPdfDoc(null);
                setPdfError(null);
                setPdfLoading(false);
                setShowBookmarks(false);
              }}
              className="slate-btn flex min-h-[42px] shrink-0 items-center gap-1 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap"
            >
              <ChevronLeft className="h-4 w-4" />
              Library
            </button>
            <span className="truncate text-base font-semibold text-[var(--ink)]">
              {activeBook.title}
            </span>
          </div>

          {isPdfItem ? (
            pdfDoc && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changePage(Math.max(1, pageNum - 1))}
                  disabled={pageNum <= 1}
                  aria-label="Previous page"
                  className="slate-btn flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl disabled:opacity-40"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <span className="px-2 text-sm font-medium text-[var(--ink)] tabular-nums">
                  {pageNum} / {pdfDoc.numPages}
                </span>
                <button
                  type="button"
                  onClick={() => changePage(Math.min(pdfDoc.numPages, pageNum + 1))}
                  disabled={pageNum >= pdfDoc.numPages}
                  aria-label="Next page"
                  className="slate-btn flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl disabled:opacity-40"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(0.35, +((effectiveScale || scale) - 0.15).toFixed(2));
                    setFitMode('custom');
                    setScale(next);
                  }}
                  aria-label="Zoom out"
                  className="slate-btn flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('fit-width')}
                  className="min-h-[42px] px-2 text-xs font-medium text-[var(--ink)] tabular-nums"
                  title="Reset to Fit Width"
                >
                  {Math.round((effectiveScale || scale) * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(3.0, +((effectiveScale || scale) + 0.15).toFixed(2));
                    setFitMode('custom');
                    setScale(next);
                  }}
                  aria-label="Zoom in"
                  className="slate-btn flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('fit-width')}
                  className={`min-h-[42px] shrink-0 rounded-xl px-3 text-xs font-medium whitespace-nowrap transition ${
                    fitMode === 'fit-width' ? 'slate-btn-inv' : 'slate-btn'
                  }`}
                  title="Fit PDF to screen width"
                >
                  Fit Width
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('fit-page')}
                  className={`min-h-[42px] shrink-0 rounded-xl px-3 text-xs font-medium whitespace-nowrap transition ${
                    fitMode === 'fit-page' ? 'slate-btn-inv' : 'slate-btn'
                  }`}
                  title="Fit whole PDF page on screen"
                >
                  Fit Page
                </button>
                <button
                  type="button"
                  onClick={() => toggleBookmark(pageNum)}
                  className={`flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition ${
                    isBookmarked ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  {isBookmarked ? (
                    <BookmarkCheck className="h-4 w-4" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                  {isBookmarked ? 'Saved' : 'Save Page'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowBookmarks((v) => !v)}
                  className={`flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap tabular-nums transition ${
                    showBookmarks ? 'slate-btn-inv' : 'slate-btn'
                  }`}
                >
                  Bookmarks ({savedBookmarks.length})
                </button>
              </div>
            )
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(14, s - 2))}
                aria-label="Decrease text size"
                className="slate-btn flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="text-sm font-medium text-[var(--mute)] tabular-nums">{fontSize}px</span>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(28, s + 2))}
                aria-label="Increase text size"
                className="slate-btn flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSerif((v) => !v)}
                className="slate-btn min-h-[42px] shrink-0 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap"
              >
                {serif ? 'Serif' : 'Sans'}
              </button>
            </div>
          )}
        </div>

        {isPdfItem && pdfDoc && showBookmarks && (
          <div className="slate-card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink)]">Saved Bookmarks &amp; Page Jump</h3>
                <p className="text-xs text-[var(--mute)] tabular-nums">
                  Last read page {activeBook.lastPage} · Saved offline on device
                </p>
              </div>
              <form
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const parsed = parseInt(jumpInput, 10);
                  if (!Number.isFinite(parsed) || parsed < 1 || parsed > pdfDoc.numPages) {
                    onToast(`Enter a page between 1 and ${pdfDoc.numPages}`);
                    return;
                  }
                  changePage(parsed);
                  setJumpInput('');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="number"
                  min={1}
                  max={pdfDoc.numPages}
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  placeholder={`Page (1–${pdfDoc.numPages})`}
                  className="slate-input min-h-[40px] w-32 px-3 text-sm tabular-nums"
                />
                <button
                  type="submit"
                  className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-sm font-medium whitespace-nowrap"
                >
                  Go
                </button>
              </form>
            </div>

            {savedBookmarks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--line)] px-3.5 py-3 text-xs text-[var(--mute)]">
                No bookmarks saved yet. Tap Save Page on any page to mark your spot.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {savedBookmarks.map((bp) => (
                  <div
                    key={bp}
                    className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold tabular-nums ${
                      bp === pageNum
                        ? 'border-[var(--or)] bg-[var(--or-soft)] text-[var(--ink)]'
                        : 'border-[var(--line)] bg-[var(--card2)] text-[var(--ink)]'
                    }`}
                  >
                    <button type="button" onClick={() => changePage(bp)} className="flex items-center gap-1.5">
                      <Bookmark className="h-3.5 w-3.5 text-[var(--or)]" />
                      Page {bp}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove bookmark page ${bp}`}
                      onClick={() => toggleBookmark(bp)}
                      className="ml-1 rounded p-0.5 text-[var(--mute)] hover:text-[var(--danger)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {isPdfItem ? (
          pdfLoading ? (
            <div className="slate-card flex min-h-[320px] flex-col items-center justify-center gap-3 p-10 text-center">
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--line)]">
                <div className="h-full w-1/2 animate-[slate-splash_1.1s_ease-in-out_infinite] rounded-full bg-[var(--or)]" />
              </div>
              <p className="text-sm font-medium text-[var(--mute)]">Opening PDF document...</p>
            </div>
          ) : pdfError ? (
            <div className="slate-card flex flex-col items-center justify-center gap-3 p-10 text-center">
              <AlertCircle className="h-8 w-8 text-[var(--danger)]" />
              <div className="space-y-1">
                <p className="text-base font-semibold text-[var(--ink)]">Unable to display this PDF</p>
                <p className="text-xs text-[var(--mute)]">{pdfError}</p>
              </div>
              <button
                type="button"
                onClick={() => openItem(activeBook, pageNum)}
                className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-sm font-medium"
              >
                <RefreshCw className="h-4 w-4" />
                Retry
              </button>
            </div>
          ) : pdfDoc ? (
            <div className="slate-card p-2 sm:p-3">
              <AnnotatablePdfCanvas
                pdfDoc={pdfDoc}
                pageNum={pageNum}
                scale={scale}
                fitMode={fitMode}
                strokes={activeBook.annotations?.[pageNum] || []}
                fingerDraw={fingerDraw}
                viewportClassName="h-[calc(100vh-13.5rem)] min-h-[440px] max-h-[82vh]"
                onToggleFingerDraw={onToggleFingerDraw}
                onChangeScale={setScale}
                onChangeFitMode={setFitMode}
                onEffectiveScaleChange={setEffectiveScale}
                onChangeStrokes={handleSaveAnnotations}
                onToast={onToast}
              />
            </div>
          ) : null
        ) : (
          <article className="slate-card p-6 sm:p-10">
            <h1 className="font-serif-display text-3xl italic text-[var(--ink)]">{activeBook.title}</h1>
            {activeBook.author && (
              <p className="mt-1 text-sm text-[var(--mute)]">{activeBook.author}</p>
            )}
            <div
              className={`mt-6 whitespace-pre-wrap leading-relaxed text-[var(--ink)] ${
                serif ? 'font-serif' : 'font-sans'
              }`}
              style={{ fontSize: `${fontSize}px` }}
            >
              {body}
            </div>
          </article>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-8">
      <div className="slate-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-serif-display text-2xl italic text-[var(--ink)]">Library</h2>
          <p className="mt-1 text-sm text-[var(--mute)]">
            Import PDFs, stories, or reading guides (.pdf, .txt, .md) for 100% offline reading &amp; highlighting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf,text/plain,.txt,.md,*/*"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className="slate-btn-or flex min-h-[46px] shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap disabled:opacity-60"
          >
            <FileUp className="h-4 w-4" />
            {importing ? 'Importing PDF...' : 'Add PDF or Book'}
          </button>
          <button
            type="button"
            onClick={() => setBtOpen(true)}
            className="slate-btn flex min-h-[46px] shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap"
            title="Import PDFs or study books directly via Bluetooth"
          >
            <Bluetooth className="h-4 w-4 text-[var(--or)]" />
            Bluetooth
          </button>
        </div>
      </div>

      {books.length === 0 ? (
        <div className="slate-card p-12 text-center text-[var(--mute)]">
          Your Library is empty. Tap &ldquo;Add PDF or Book&rdquo; to import a PDF or text file.
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {books.map((item) => (
            <div
              key={item.id}
              className="slate-card flex items-center justify-between gap-3 p-4"
            >
              <button
                type="button"
                onClick={() => openItem(item)}
                className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--card2)] text-[var(--or)]">
                  <BookText className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-base font-semibold text-[var(--ink)]">{item.title}</div>
                  <div className="mt-0.5 text-xs text-[var(--mute)] tabular-nums">
                    {item.format.toUpperCase()} ·{' '}
                    {item.format === 'pdf'
                      ? `${item.totalPages} ${item.totalPages === 1 ? 'page' : 'pages'} · Page ${item.lastPage}`
                      : item.author || 'Offline Reading'}{' '}
                    · {fmtBytes(item.size)}
                  </div>
                </div>
              </button>
              <button
                type="button"
                aria-label={`Delete ${item.title}`}
                onClick={() => setConfirmDelete(item)}
                className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl bg-[var(--danger-bg)] text-[var(--danger)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {confirmDelete && (
        <ConfirmModal
          message={`Remove "${confirmDelete.title}" from Library?`}
          confirmLabel="Remove"
          onConfirm={() => handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      <BluetoothImportModal
        open={btOpen}
        mode="library"
        onClose={() => setBtOpen(false)}
        onImportedBook={(item) => {
          setBooks((prev) => [item, ...prev]);
          onDataChange();
        }}
        onToast={onToast}
      />
    </div>
  );
};
