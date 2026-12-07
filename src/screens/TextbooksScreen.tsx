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
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Bluetooth,
  Bot,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Plus,
  StickyNote as StickyIcon,
  Trash2,
  Usb,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  AppSettings,
  BlobRecord,
  BookItem,
  RouteEntry,
  StickyNote,
  Stroke,
} from '../types';
import { dbAll, dbDel, dbGet, dbPut, fmtBytes, guessSubjectIdFromTitle, uid } from '../db/studyDb';
import { ConfirmModal } from '../components/PinModal';
import { AnnotatablePdfCanvas, type PdfFitMode } from '../components/AnnotatablePdfCanvas';
import { AnnotatableTextCanvas } from '../components/AnnotatableTextCanvas';
import { createStickyNote, getStickyTheme } from '../components/TextbookStickyOverlay';
import { UsbImportModal } from '../components/UsbImportModal';
import { BluetoothImportModal } from '../components/BluetoothImportModal';
import {
  getSafePdfIndexLimit,
  MAX_EXTRACTED_TEXT_CHARS,
  MAX_OFFLINE_IMPORT_BYTES,
  toExactArrayBuffer,
} from '../utils/deviceMemory';

interface TextbooksScreenProps {
  settings: AppSettings;
  initialBookId?: string;
  initialPage?: number;
  onToggleFingerDraw?: () => void;
  onNavigate: (route: RouteEntry) => void;
  onToast: (msg: string) => void;
  onDataChange: () => void;
}

export const TextbooksScreen: React.FC<TextbooksScreenProps> = ({
  settings,
  initialBookId,
  initialPage,
  onToggleFingerDraw,
  onNavigate,
  onToast,
  onDataChange,
}) => {
  const [books, setBooks] = useState<BookItem[]>([]);
  const [activeBook, setActiveBook] = useState<BookItem | null>(null);
  const activeBookRef = useRef<BookItem | null>(null);
  activeBookRef.current = activeBook;
  const [textContent, setTextContent] = useState<string>('');
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pageNum, setPageNum] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [fitMode, setFitMode] = useState<PdfFitMode>('fit-width');
  const [effectiveScale, setEffectiveScale] = useState<number>(1.0);
  const [importing, setImporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<BookItem | null>(null);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [showStickyList, setShowStickyList] = useState(false);
  const [focusStickyId, setFocusStickyId] = useState<string | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [jumpInput, setJumpInput] = useState('');
  const [editingBookmarkLabel, setEditingBookmarkLabel] = useState<number | null>(null);
  const [bookmarkLabelDraft, setBookmarkLabelDraft] = useState('');
  const [usbOpen, setUsbOpen] = useState(false);
  const [btOpen, setBtOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const openSeqRef = useRef(0);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);

  const loadBooks = async () => {
    const all = await dbAll<BookItem>('books');
    const textbooks = all
      .filter((b) => b.kind === 'textbook')
      .sort((a, b) => b.addedAt - a.addedAt);
    setBooks(textbooks);
    return textbooks;
  };

  useEffect(() => {
    loadBooks().then((list) => {
      if (initialBookId) {
        const found = list.find((b) => b.id === initialBookId);
        if (found) openBook(found, initialPage);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBookId, initialPage]);

  useEffect(() => {
    return () => {
      try {
        pdfDocRef.current?.destroy?.();
      } catch {
        // Ignore cleanup failure
      }
      pdfDocRef.current = null;
    };
  }, []);

  const openBook = async (book: BookItem, jumpToPage?: number) => {
    const seq = ++openSeqRef.current;
    try {
      await pdfDocRef.current?.destroy?.();
    } catch {
      // Ignore cleanup failure
    }
    pdfDocRef.current = null;
    setPdfDoc(null);
    setPdfError(null);
    setTextContent('');
    setActiveBook(book);

    if (book.format === 'pdf') {
      setPdfLoading(true);
      try {
        const blobRec = await dbGet<BlobRecord>('blobs', book.id);
        if (seq !== openSeqRef.current) return;
        const bytes = toPdfBytes(blobRec?.data);
        if (!bytes || bytes.byteLength === 0) {
          throw new Error('Stored PDF data is missing or empty.');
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
        const target = jumpToPage || book.lastPage || 1;
        setPageNum(Math.min(Math.max(1, target), doc.numPages));
      } catch (err) {
        if (seq !== openSeqRef.current) return;
        const msg = err instanceof Error ? err.message : 'Unknown error';
        setPdfError(msg);
        onToast('Could not open PDF: ' + msg);
      } finally {
        if (seq === openSeqRef.current) setPdfLoading(false);
      }
    } else {
      setPdfLoading(false);
      const blobRec = await dbGet<BlobRecord>('blobs', book.id);
      if (seq !== openSeqRef.current) return;
      setTextContent(typeof blobRec?.data === 'string' ? blobRec.data : book.extractedText || '');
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
    const nextAnnotations = {
      ...(current.annotations || {}),
    };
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

  const handleSaveStickyNotes = async (nextNotes: StickyNote[], targetPage = pageNum) => {
    const current = activeBookRef.current;
    if (!current) return;
    const nextStickyMap = {
      ...(current.stickyNotes || {}),
    };
    if (nextNotes.length === 0) {
      delete nextStickyMap[targetPage];
    } else {
      nextStickyMap[targetPage] = nextNotes;
    }
    const updated: BookItem = { ...current, stickyNotes: nextStickyMap };
    activeBookRef.current = updated;
    setActiveBook(updated);
    await dbPut('books', updated);
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const handleQuickPasteSticky = async () => {
    const current = activeBookRef.current;
    if (!current) return;
    const existing = current.stickyNotes?.[pageNum] || [];
    const created = createStickyNote(
      650 - (existing.length % 3) * 65,
      115 + (existing.length % 4) * 85,
      'amber',
      ''
    );
    setFocusStickyId(created.id);
    await handleSaveStickyNotes([...existing, created], pageNum);
    onToast('Pasted sticky note — write with your stylus or tap Aa to type');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const isPdf = await isPdfFile(file);
      const id = uid();
      const rawName = (file.name || 'Imported Textbook').trim();
      const title = rawName.replace(/\.(pdf|txt|md)$/i, '') || 'Untitled Textbook';
      const guessedSubject = guessSubjectIdFromTitle(title, settings.subjects);

      if (isPdf) {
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
          // Ignore PDF cleanup failure
        }
        const book: BookItem = {
          id,
          kind: 'textbook',
          subjectId: guessedSubject,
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
        await dbPut('blobs', { id, data: storedBuffer, mimeType: 'application/pdf' } as BlobRecord);
        setBooks((prev) => [book, ...prev]);
        onToast(`Imported PDF (${totalPages} pages indexed for Novi AI)`);
      } else {
        const text = await readFileAsText(file);
        const book: BookItem = {
          id,
          kind: 'textbook',
          subjectId: guessedSubject,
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
        await dbPut('blobs', { id, data: text, mimeType: 'text/plain' } as BlobRecord);
        setBooks((prev) => [book, ...prev]);
        onToast('Imported text study guide');
      }
      onDataChange();
    } catch (err) {
      onToast('Import failed: ' + (err instanceof Error ? err.message : 'Error'));
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const toggleBookmark = async (targetPage = pageNum) => {
    const currentBook = activeBookRef.current;
    if (!currentBook) return;
    const current = currentBook.bookmarks || [];
    const removing = current.includes(targetPage);
    const next = removing
      ? current.filter((p) => p !== targetPage)
      : [...current, targetPage].sort((a, b) => a - b);
    const nextNotes = { ...(currentBook.bookmarkNotes || {}) };
    if (removing) {
      delete nextNotes[targetPage];
    }
    const updated: BookItem = {
      ...currentBook,
      bookmarks: next,
      bookmarkNotes: nextNotes,
    };
    activeBookRef.current = updated;
    setActiveBook(updated);
    await dbPut('books', updated);
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    onToast(removing ? `Removed bookmark on page ${targetPage}` : `Bookmarked page ${targetPage}`);
  };

  const saveBookmarkLabel = async (targetPage: number, label: string) => {
    const currentBook = activeBookRef.current;
    if (!currentBook) return;
    const nextNotes = { ...(currentBook.bookmarkNotes || {}) };
    const clean = label.trim();
    if (clean) {
      nextNotes[targetPage] = clean;
    } else {
      delete nextNotes[targetPage];
    }
    const updated: BookItem = { ...currentBook, bookmarkNotes: nextNotes };
    activeBookRef.current = updated;
    setActiveBook(updated);
    await dbPut('books', updated);
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    setEditingBookmarkLabel(null);
    onToast('Saved bookmark label');
  };

  const handleDelete = async (b: BookItem) => {
    await dbDel('books', b.id);
    await dbDel('blobs', b.id);
    setBooks((prev) => prev.filter((item) => item.id !== b.id));
    if (activeBook?.id === b.id) {
      setActiveBook(null);
      setPdfDoc(null);
    }
    setConfirmDelete(null);
    onDataChange();
    onToast('Removed textbook');
  };

  if (activeBook) {
    const savedBookmarks = activeBook.bookmarks || [];
    const isBookmarked = savedBookmarks.includes(pageNum);
    const allStickyEntries = Object.entries(activeBook.stickyNotes || {})
      .flatMap(([pg, list]) =>
        (list || []).map((note) => ({
          page: Number(pg),
          note,
        }))
      )
      .sort((a, b) => a.page - b.page || b.note.updatedAt - a.note.updatedAt);

    return (
      <div className="mx-auto max-w-7xl space-y-2.5 pb-6">
        <div className="slate-card flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                openSeqRef.current++;
                setActiveBook(null);
                setPdfDoc(null);
                setPdfError(null);
                setPdfLoading(false);
                setShowBookmarks(false);
                setShowStickyList(false);
                setFocusStickyId(null);
              }}
              className="slate-btn flex min-h-[44px] items-center gap-1 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
              All Books
            </button>
            <h2 className="max-w-[240px] truncate text-base font-semibold text-[var(--ink)] sm:max-w-md">
              {activeBook.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {pdfDoc && (
              <>
                <button
                  type="button"
                  onClick={() => changePage(Math.max(1, pageNum - 1))}
                  disabled={pageNum <= 1}
                  className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl disabled:opacity-40"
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
                  className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl disabled:opacity-40"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            {pdfDoc ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(0.35, +((effectiveScale || scale) - 0.15).toFixed(2));
                    setFitMode('custom');
                    setScale(next);
                  }}
                  aria-label="Zoom out"
                  className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('fit-width')}
                  className="min-h-[44px] px-2 text-xs font-medium text-[var(--ink)] tabular-nums"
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
                  className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('fit-width')}
                  className={`min-h-[44px] rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                    fitMode === 'fit-width' ? 'slate-btn-inv' : 'slate-btn'
                  }`}
                  title="Fit PDF to screen width"
                >
                  Fit Width
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('fit-page')}
                  className={`min-h-[44px] rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 transition ${
                    fitMode === 'fit-page' ? 'slate-btn-inv' : 'slate-btn'
                  }`}
                  title="Fit whole PDF page on screen"
                >
                  Fit Page
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setScale((s) => Math.max(0.55, +(s - 0.15).toFixed(2)))}
                  aria-label="Zoom out"
                  className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setScale(1)}
                  className="min-h-[44px] px-2 text-xs font-medium text-[var(--ink)] tabular-nums"
                  title="Reset zoom"
                >
                  {Math.round(scale * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))}
                  aria-label="Zoom in"
                  className="slate-btn flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => toggleBookmark(pageNum)}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap shrink-0 transition ${
                isBookmarked ? 'slate-btn-or' : 'slate-btn'
              }`}
              title={isBookmarked ? 'Remove bookmark on this page' : 'Bookmark this page'}
            >
              {isBookmarked ? (
                <BookmarkCheck className="h-4 w-4" />
              ) : (
                <Bookmark className="h-4 w-4" />
              )}
              {isBookmarked ? 'Saved' : 'Save Page'}
            </button>

            {pdfDoc && (
              <button
                type="button"
                onClick={() => {
                  setShowBookmarks((v) => !v);
                  setShowStickyList(false);
                }}
                className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap shrink-0 transition tabular-nums ${
                  showBookmarks ? 'slate-btn-inv' : 'slate-btn'
                }`}
                title="Open saved bookmarks and page jumper"
              >
                Bookmarks ({savedBookmarks.length})
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowStickyList((v) => !v);
                setShowBookmarks(false);
              }}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium whitespace-nowrap shrink-0 transition tabular-nums ${
                showStickyList ? 'slate-btn-inv' : 'slate-btn'
              }`}
              title="View all pasted sticky notes in this textbook"
            >
              <StickyIcon className="h-4 w-4 text-[var(--or)]" />
              Sticky Notes ({allStickyEntries.length})
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate({
                  name: 'ai',
                  title: 'Novi AI',
                  initialPrompt: activeBook.title,
                  subject: settings.subjects.find((s) => s.id === activeBook.subjectId),
                })
              }
              className="slate-btn-inv flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Bot className="h-4 w-4 text-[var(--or)]" />
              Novi AI
            </button>
          </div>
        </div>

        {/* All Sticky Notes Panel */}
        {showStickyList && (
          <div className="slate-card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  Pasted Sticky Notes
                </h3>
                <p className="text-xs text-[var(--mute)]">
                  Tap any note to jump directly to that page, or paste a new note on page {pageNum}.
                </p>
              </div>
              <button
                type="button"
                onClick={handleQuickPasteSticky}
                className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Paste Sticky on Page {pageNum}
              </button>
            </div>

            {allStickyEntries.length === 0 ? (
              <p className="slate-subcard border-dashed px-3.5 py-3 text-xs text-[var(--mute)]">
                No sticky notes pasted yet. Select <strong>Sticky</strong> in the page toolbar below and tap anywhere on the page to paste one.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {allStickyEntries.map(({ page, note }) => {
                  const theme = getStickyTheme(note.color);
                  return (
                    <div
                      key={note.id}
                      style={{
                        backgroundColor: theme.bodyBg,
                        borderColor: theme.border,
                      }}
                      className="flex flex-col justify-between gap-1.5 rounded-xl border p-2.5 text-[#1c1917]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            if (pdfDoc && page !== pageNum) {
                              await changePage(page);
                            }
                            if (note.collapsed) {
                              const pageList = activeBook.stickyNotes?.[page] || [];
                              await handleSaveStickyNotes(
                                pageList.map((n) =>
                                  n.id === note.id ? { ...n, collapsed: false } : n
                                ),
                                page
                              );
                            }
                            setFocusStickyId(note.id);
                          }}
                          className="flex flex-1 items-center gap-1.5 text-left text-xs font-semibold tabular-nums"
                        >
                          <StickyIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>Page {page}</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Delete sticky note"
                          onClick={() => {
                            const pageList = activeBook.stickyNotes?.[page] || [];
                            handleSaveStickyNotes(
                              pageList.filter((n) => n.id !== note.id),
                              page
                            );
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded hover:bg-black/10"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="line-clamp-3 text-xs leading-snug text-[#292524]">
                        {note.text.trim()
                          ? note.text.trim()
                          : note.strokes && note.strokes.length > 0
                          ? `Handwritten sticky note (${note.strokes.length} ${
                              note.strokes.length === 1 ? 'stroke' : 'strokes'
                            }) — tap Page link to view`
                          : 'Empty sticky note — tap Page link to write or type'}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Bookmarks & Page Jump Panel */}
        {pdfDoc && showBookmarks && (
          <div className="slate-card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  Saved Bookmarks &amp; Quick Jump
                </h3>
                <p className="text-xs text-[var(--mute)]">
                  Last read page {activeBook.lastPage} · Saved locally to this device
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
                  className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-sm font-medium"
                >
                  Go
                </button>
              </form>
            </div>

            {savedBookmarks.length === 0 ? (
              <p className="slate-subcard border-dashed px-3.5 py-3 text-xs text-[var(--mute)]">
                No bookmarks saved yet. Tap <strong>Save Page</strong> on any page to mark your spot.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {savedBookmarks.map((bp) => {
                  const note = activeBook.bookmarkNotes?.[bp];
                  const isCurrent = bp === pageNum;
                  const isEditing = editingBookmarkLabel === bp;
                  return (
                    <div
                      key={bp}
                      className={`slate-subcard flex flex-col justify-between gap-2 p-2.5 ${
                        isCurrent ? 'border-[var(--or)] bg-[var(--or-soft)]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => changePage(bp)}
                          className="flex min-h-[36px] flex-1 items-center gap-2 text-left text-sm font-semibold text-[var(--ink)] tabular-nums"
                        >
                          <Bookmark className="h-4 w-4 shrink-0 text-[var(--or)]" />
                          <span className="truncate">
                            Page {bp}
                            {note ? ` · ${note}` : ''}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBookmarkLabel(isEditing ? null : bp);
                            setBookmarkLabelDraft(note || '');
                          }}
                          className="slate-btn min-h-[34px] rounded-lg px-2 text-xs font-medium"
                        >
                          {isEditing ? 'Cancel' : note ? 'Edit' : 'Label'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove bookmark page ${bp}`}
                          onClick={() => toggleBookmark(bp)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--danger-bg)] text-[var(--danger)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={(ev) => {
                            ev.preventDefault();
                            saveBookmarkLabel(bp, bookmarkLabelDraft);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={bookmarkLabelDraft}
                            onChange={(e) => setBookmarkLabelDraft(e.target.value)}
                            placeholder="e.g. Ch 4 Theorems"
                            className="slate-input min-h-[36px] flex-1 px-2.5 text-xs"
                          />
                          <button
                            type="submit"
                            className="slate-btn-inv min-h-[36px] rounded-lg px-2.5 text-xs font-medium"
                          >
                            Save
                          </button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeBook.format === 'pdf' ? (
          pdfLoading ? (
            <div className="slate-card flex min-h-[320px] flex-col items-center justify-center gap-3 p-10 text-center">
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--line)]">
                <div className="h-full w-1/2 animate-[slate-splash_1.1s_ease-in-out_infinite] rounded-full bg-[var(--or)]" />
              </div>
              <p className="text-sm font-medium text-[var(--mute)]">Opening PDF textbook...</p>
            </div>
          ) : pdfError ? (
            <div className="slate-card flex flex-col items-center justify-center gap-3 p-10 text-center">
              <p className="text-base font-semibold text-[var(--ink)]">Unable to display this PDF</p>
              <p className="text-xs text-[var(--mute)]">{pdfError}</p>
              <button
                type="button"
                onClick={() => openBook(activeBook, pageNum)}
                className="slate-btn-or min-h-[42px] rounded-xl px-4 text-sm font-medium"
              >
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
                stickyNotes={activeBook.stickyNotes?.[pageNum] || []}
                fingerDraw={!!settings.fingerDraw}
                viewportClassName="h-[calc(100vh-13.5rem)] min-h-[440px] max-h-[82vh]"
                onToggleFingerDraw={onToggleFingerDraw}
                onChangeScale={setScale}
                onChangeFitMode={setFitMode}
                onEffectiveScaleChange={setEffectiveScale}
                onChangeStrokes={handleSaveAnnotations}
                onChangeStickyNotes={(next) => handleSaveStickyNotes(next, pageNum)}
                focusStickyId={focusStickyId}
                onToast={onToast}
              />
            </div>
          ) : null
        ) : (
          <div className="slate-card p-3">
            <AnnotatableTextCanvas
              title={activeBook.title}
              textContent={textContent}
              scale={scale > 2.2 ? 1.1 : scale}
              strokes={activeBook.annotations?.[pageNum] || []}
              stickyNotes={activeBook.stickyNotes?.[pageNum] || []}
              fingerDraw={!!settings.fingerDraw}
              onToggleFingerDraw={onToggleFingerDraw}
              onChangeScale={setScale}
              onChangeStrokes={handleSaveAnnotations}
              onChangeStickyNotes={(next) => handleSaveStickyNotes(next, pageNum)}
              focusStickyId={focusStickyId}
              onToast={onToast}
            />
          </div>
        )}
      </div>
    );
  }

  const filteredBooks =
    subjectFilter === 'all'
      ? books
      : subjectFilter === 'unassigned'
      ? books.filter((b) => !b.subjectId)
      : books.filter((b) => b.subjectId === subjectFilter);

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-8">
      <div className="slate-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl italic tracking-tight text-[var(--ink)]">
              Textbooks
            </h2>
            <p className="text-sm text-[var(--mute)]">
              Open any textbook to highlight, annotate with stylus or pen, and paste small sticky notes offline.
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
              className="slate-btn-or flex min-h-[46px] items-center gap-2 rounded-xl px-4 text-base font-medium whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <FileUp className="h-5 w-5" />
              {importing ? 'Importing...' : 'Import PDF / Guide'}
            </button>
            <button
              type="button"
              onClick={() => setUsbOpen(true)}
              className="slate-btn flex min-h-[46px] items-center gap-2 rounded-xl px-4 text-base font-medium whitespace-nowrap shrink-0"
              title="Browse and import PDF/TXT textbooks directly from a plugged-in USB drive"
            >
              <Usb className="h-5 w-5 text-[var(--or)]" />
              From USB Drive
            </button>
            <button
              type="button"
              onClick={() => setBtOpen(true)}
              className="slate-btn flex min-h-[46px] items-center gap-2 rounded-xl px-4 text-base font-medium whitespace-nowrap shrink-0"
              title="Receive or import PDF/TXT textbooks directly via Bluetooth"
            >
              <Bluetooth className="h-5 w-5 text-[var(--or)]" />
              Bluetooth
            </button>
          </div>
        </div>

        {books.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-3">
            <button
              type="button"
              onClick={() => setSubjectFilter('all')}
              className={`min-h-[38px] rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 ${
                subjectFilter === 'all' ? 'slate-btn-inv' : 'slate-btn'
              }`}
            >
              All ({books.length})
            </button>
            {settings.subjects.map((s) => {
              const count = books.filter((b) => b.subjectId === s.id).length;
              if (count === 0) return null;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSubjectFilter(s.id)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 ${
                    subjectFilter === s.id ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  {s.icon} {s.name} ({count})
                </button>
              );
            })}
            {books.some((b) => !b.subjectId) && (
              <button
                type="button"
                onClick={() => setSubjectFilter('unassigned')}
                className={`min-h-[38px] rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0 ${
                  subjectFilter === 'unassigned' ? 'slate-btn-or' : 'slate-btn'
                }`}
              >
                General ({books.filter((b) => !b.subjectId).length})
              </button>
            )}
          </div>
        )}
      </div>

      {filteredBooks.length === 0 ? (
        <div className="slate-card p-12 text-center text-[var(--mute)]">
          {books.length === 0
            ? 'No textbooks yet. Tap "Import PDF / Guide" to add a local PDF or text study file.'
            : 'No textbooks tagged under this subject yet.'}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filteredBooks.map((book) => {
            const stickyCount = Object.values(book.stickyNotes || {}).reduce(
              (sum, arr) => sum + (arr?.length || 0),
              0
            );
            const markedPages = Object.keys(book.annotations || {}).length;
            return (
              <div
                key={book.id}
                className="slate-card flex flex-col justify-between gap-3 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => openBook(book)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--inv)] text-[var(--invt)]">
                      <BookOpen className="h-6 w-6 text-[var(--or)]" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-base font-semibold text-[var(--ink)]">{book.title}</div>
                      <div className="mt-0.5 text-xs text-[var(--mute)] tabular-nums">
                        {book.format.toUpperCase()} · {book.totalPages}{' '}
                        {book.totalPages === 1 ? 'page' : 'pages'} · Page {book.lastPage} ·{' '}
                        {fmtBytes(book.size)}
                        {stickyCount > 0
                          ? ` · ${stickyCount} ${stickyCount === 1 ? 'sticky note' : 'sticky notes'}`
                          : ''}
                        {markedPages > 0 ? ` · ${markedPages} marked` : ''}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${book.title}`}
                    onClick={() => setConfirmDelete(book)}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[var(--danger-bg)] text-[var(--danger)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {book.bookmarks && book.bookmarks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-[var(--mute)]">Bookmarks:</span>
                    {book.bookmarks.slice(0, 5).map((bp) => (
                      <button
                        key={bp}
                        type="button"
                        onClick={() => openBook(book, bp)}
                        className="min-h-[32px] rounded-lg border border-[var(--or)]/40 bg-[var(--or-soft)] px-2.5 text-xs font-medium text-[var(--ink)] tabular-nums"
                        title={book.bookmarkNotes?.[bp] || `Jump to page ${bp}`}
                      >
                        p.{bp}
                        {book.bookmarkNotes?.[bp] ? ` (${book.bookmarkNotes[bp]})` : ''}
                      </button>
                    ))}
                    {book.bookmarks.length > 5 && (
                      <span className="text-xs text-[var(--mute)]">+{book.bookmarks.length - 5} more</span>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-[var(--mute)]">Subject:</label>
                    <select
                      aria-label={`Subject for ${book.title}`}
                      value={book.subjectId || ''}
                      onChange={async (e) => {
                        const updated: BookItem = {
                          ...book,
                          subjectId: e.target.value || undefined,
                        };
                        await dbPut('books', updated);
                        setBooks((prev) => prev.map((b) => (b.id === book.id ? updated : b)));
                        onToast('Updated textbook subject');
                      }}
                      className="slate-input min-h-[38px] px-2.5 text-xs font-medium"
                    >
                      <option value="">General</option>
                      {settings.subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.icon} {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBook(book)}
                    className="slate-btn-inv min-h-[38px] rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0"
                  >
                    Open &amp; Annotate
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmDelete && (
        <ConfirmModal
          message={`Remove "${confirmDelete.title}" from offline storage?`}
          confirmLabel="Remove"
          onConfirm={() => handleDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      <UsbImportModal
        open={usbOpen}
        mode="textbooks"
        subjects={settings.subjects}
        onClose={() => setUsbOpen(false)}
        onImportedBook={(book) => {
          setBooks((prev) => [book, ...prev]);
          onDataChange();
        }}
        onToast={onToast}
      />

      <BluetoothImportModal
        open={btOpen}
        mode="textbooks"
        subjects={settings.subjects}
        onClose={() => setBtOpen(false)}
        onImportedBook={(book) => {
          setBooks((prev) => [book, ...prev]);
          onDataChange();
        }}
        onToast={onToast}
      />
    </div>
  );
};
