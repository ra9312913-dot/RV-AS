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
  Bot,
  ChevronLeft,
  ChevronRight,
  FileUp,
  StickyNote as StickyIcon,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BlobRecord, BookItem, StickyNote, Stroke, Subject } from '../types';
import { dbAll, dbGet, dbPut, guessSubjectIdFromTitle, uid } from '../db/studyDb';
import { AnnotatablePdfCanvas, type PdfFitMode, type PdfOverlayTool } from './AnnotatablePdfCanvas';
import { AnnotatableTextCanvas } from './AnnotatableTextCanvas';
import { createStickyNote } from './TextbookStickyOverlay';
import {
  getSafePdfIndexLimit,
  MAX_EXTRACTED_TEXT_CHARS,
  MAX_OFFLINE_IMPORT_BYTES,
  toExactArrayBuffer,
} from '../utils/deviceMemory';

export interface PdfHistoryHandle {
  undo: () => void;
  canUndo: boolean;
}

interface InlineTextbookPaneProps {
  subject: Subject;
  subjects: Subject[];
  fingerDraw: boolean;
  externalTool: PdfOverlayTool;
  externalColor: string;
  externalWidth: number;
  onInteract: () => void;
  onRegisterActions?: (handle: PdfHistoryHandle) => void;
  onClose: () => void;
  onAskAi: (bookTitle: string, pageNumber: number) => void;
  onToast: (msg: string) => void;
  onDataChange: () => void;
}

export const InlineTextbookPane: React.FC<InlineTextbookPaneProps> = ({
  subject,
  subjects,
  fingerDraw,
  externalTool,
  externalColor,
  externalWidth,
  onInteract,
  onRegisterActions,
  onClose,
  onAskAi,
  onToast,
  onDataChange,
}) => {
  const [books, setBooks] = useState<BookItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [textBody, setTextBody] = useState<string>('');
  const [pageNum, setPageNum] = useState<number>(1);
  const [scale, setScale] = useState<number>(1.0);
  const [fitMode, setFitMode] = useState<PdfFitMode>('fit-width');
  const [effectiveScale, setEffectiveScale] = useState<number>(1.0);
  const [textZoom, setTextZoom] = useState<number>(1);
  const [importing, setImporting] = useState(false);
  const [focusStickyId, setFocusStickyId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);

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

  const loadList = async (preferId?: string) => {
    const all = await dbAll<BookItem>('books');
    const textbooks = all
      .filter((b) => b.kind === 'textbook')
      .sort((a, b) => {
        const aMatch = a.subjectId === subject.id ? 1 : 0;
        const bMatch = b.subjectId === subject.id ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
        return b.addedAt - a.addedAt;
      });
    setBooks(textbooks);

    if (preferId && textbooks.some((b) => b.id === preferId)) {
      setSelectedId(preferId);
    } else if (textbooks.length > 0 && !textbooks.some((b) => b.id === selectedId)) {
      setSelectedId(textbooks[0].id);
    }
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject.id]);

  const activeBook = books.find((b) => b.id === selectedId) || null;
  const activeBookRef = useRef<BookItem | null>(null);
  activeBookRef.current = activeBook;

  useEffect(() => {
    if (!activeBook) {
      setPdfDoc(null);
      setTextBody('');
      return;
    }
    let cancelled = false;
    try {
      pdfDocRef.current?.destroy?.();
    } catch {
      // Ignore cleanup
    }
    pdfDocRef.current = null;
    (async () => {
      const rec = await dbGet<BlobRecord>('blobs', activeBook.id);
      if (cancelled || !rec) return;
      if (activeBook.format === 'pdf') {
        const bytes = toPdfBytes(rec.data);
        if (!bytes || bytes.byteLength === 0) {
          onToast('PDF data missing or corrupted');
          return;
        }
        try {
          const doc = await loadPdfDocument(bytes);
          if (cancelled) {
            try {
              await doc.destroy();
            } catch {
              // Ignore stale cleanup
            }
            return;
          }
          pdfDocRef.current = doc;
          setPdfDoc(doc);
          setTextBody('');
          setFitMode('fit-width');
          setPageNum(Math.min(Math.max(1, activeBook.lastPage || 1), doc.numPages));
        } catch {
          onToast('Could not render PDF in side pane');
        }
      } else {
        setPdfDoc(null);
        setTextBody(typeof rec.data === 'string' ? rec.data : activeBook.extractedText || '');
        setPageNum(1);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBook?.id]);

  const updateBookPage = async (nextPage: number) => {
    setPageNum(nextPage);
    const current = activeBookRef.current;
    if (!current) return;
    const updated: BookItem = { ...current, lastPage: nextPage };
    activeBookRef.current = updated;
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    await dbPut('books', updated);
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
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    await dbPut('books', updated);
  };

  const handleSaveStickyNotes = async (nextNotes: StickyNote[]) => {
    const current = activeBookRef.current;
    if (!current) return;
    const nextStickyMap = {
      ...(current.stickyNotes || {}),
    };
    if (nextNotes.length === 0) {
      delete nextStickyMap[pageNum];
    } else {
      nextStickyMap[pageNum] = nextNotes;
    }
    const updated: BookItem = { ...current, stickyNotes: nextStickyMap };
    activeBookRef.current = updated;
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    await dbPut('books', updated);
  };

  const handleQuickPasteSticky = async () => {
    const current = activeBookRef.current;
    if (!current) return;
    const existing = current.stickyNotes?.[pageNum] || [];
    const created = createStickyNote(
      620 - (existing.length % 3) * 60,
      110 + (existing.length % 4) * 80,
      'amber',
      ''
    );
    setFocusStickyId(created.id);
    await handleSaveStickyNotes([...existing, created]);
    onToast('Pasted sticky note — write with your stylus or tap Aa to type');
  };

  const toggleBookmark = async (targetPage = pageNum) => {
    const current = activeBookRef.current;
    if (!current) return;
    const existing = current.bookmarks || [];
    const removing = existing.includes(targetPage);
    const next = removing
      ? existing.filter((p) => p !== targetPage)
      : [...existing, targetPage].sort((a, b) => a - b);
    const nextNotes = { ...(current.bookmarkNotes || {}) };
    if (removing) delete nextNotes[targetPage];
    const updated: BookItem = { ...current, bookmarks: next, bookmarkNotes: nextNotes };
    activeBookRef.current = updated;
    setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    await dbPut('books', updated);
    onToast(removing ? `Removed bookmark p.${targetPage}` : `Bookmarked p.${targetPage}`);
  };

  const currentAnnotations = activeBook?.annotations?.[pageNum] || [];
  const currentStickyNotes = activeBook?.stickyNotes?.[pageNum] || [];

  useEffect(() => {
    onRegisterActions?.({
      undo: () => {
        if (currentAnnotations.length === 0) return;
        handleSaveAnnotations(currentAnnotations.slice(0, -1));
      },
      canUndo: currentAnnotations.length > 0,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBook?.id, pageNum, currentAnnotations.length]);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const isPdf = await isPdfFile(file);
      const id = uid();
      const rawName = (file.name || 'Imported Textbook').trim();
      const title = rawName.replace(/\.(pdf|txt|md)$/i, '') || 'Untitled Textbook';
      const autoSubj = guessSubjectIdFromTitle(title, subjects) || subject.id;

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
          // Ignore PDF cleanup
        }
        const book: BookItem = {
          id,
          kind: 'textbook',
          subjectId: autoSubj,
          title,
          format: 'pdf',
          totalPages,
          lastPage: 1,
          size: file.size || bytes.byteLength,
          addedAt: Date.now(),
          pageTexts,
          extractedText: pageTexts.join('\n').slice(0, MAX_EXTRACTED_TEXT_CHARS),
          bookmarks: [],
          annotations: {},
        };
        await dbPut('books', book);
        await dbPut('blobs', { id, data: storedBuffer, mimeType: 'application/pdf' } as BlobRecord);
        await loadList(id);
        onDataChange();
        onToast(`Imported ${title} (${totalPages} pages)`);
      } else {
        const text = await readFileAsText(file);
        const book: BookItem = {
          id,
          kind: 'textbook',
          subjectId: autoSubj,
          title,
          format: 'txt',
          totalPages: 1,
          lastPage: 1,
          size: file.size || text.length,
          addedAt: Date.now(),
          pageTexts: [text],
          extractedText: text.slice(0, MAX_EXTRACTED_TEXT_CHARS),
          annotations: {},
        };
        await dbPut('books', book);
        await dbPut('blobs', { id, data: text, mimeType: 'text/plain' } as BlobRecord);
        await loadList(id);
        onDataChange();
        onToast(`Imported ${title}`);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not import textbook');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-[#cfd8dd] bg-white p-2.5">
      {/* Compact Textbook Selector & Close */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <BookOpen className="h-4 w-4 shrink-0 text-[#1d6f6f]" />
          <select
            aria-label="Select textbook for dual view"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="min-h-[40px] min-w-0 flex-1 truncate rounded-xl border border-[#cfd8dd] bg-[#f8fafb] px-2 text-xs font-medium text-[#1d2b3a]"
          >
            {books.length === 0 ? (
              <option value="">No textbooks imported yet</option>
            ) : (
              books.map((b) => {
                const subj = subjects.find((s) => s.id === b.subjectId);
                return (
                  <option key={b.id} value={b.id}>
                    {subj ? `${subj.name}: ` : ''}
                    {b.title}
                  </option>
                );
              })
            )}
          </select>
        </div>

        <div className="flex items-center gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf,.pdf,text/plain,.txt,.md,*/*"
            onChange={handleImport}
            className="hidden"
          />
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className="flex min-h-[40px] items-center gap-1 rounded-xl bg-[#1d6f6f] px-2.5 text-xs font-medium text-white"
            title="Import PDF or study guide"
          >
            <FileUp className="h-3.5 w-3.5" />
            {importing ? '...' : 'Import'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close side textbook"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-[#eef2f5] text-[#1d2b3a]"
            title="Hide textbook pane"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Slim Page & Zoom Strip (Stylus tools live in the unified top bar!) */}
      {activeBook && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-[#f4f7f9] px-2 py-1">
          {pdfDoc ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => updateBookPage(Math.max(1, pageNum - 1))}
                disabled={pageNum <= 1}
                aria-label="Previous page"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white text-[#1d2b3a] shadow-xs disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-1.5 text-xs font-medium text-[#1d2b3a] tabular-nums">
                {pageNum}/{pdfDoc.numPages}
              </span>
              <button
                type="button"
                onClick={() => updateBookPage(Math.min(pdfDoc.numPages, pageNum + 1))}
                disabled={pageNum >= pdfDoc.numPages}
                aria-label="Next page"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white text-[#1d2b3a] shadow-xs disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(0.35, +((effectiveScale || scale) - 0.15).toFixed(2));
                  setFitMode('custom');
                  setScale(next);
                }}
                aria-label="Zoom out PDF"
                className="ml-1 flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white text-[#1d2b3a] shadow-xs"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFitMode('fit-width')}
                className="min-h-[36px] px-1 text-xs font-medium text-[#1d2b3a] tabular-nums"
                title="Reset PDF to fit width"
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
                aria-label="Zoom in PDF"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white text-[#1d2b3a] shadow-xs"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFitMode('fit-width')}
                title="Fit PDF to pane width"
                className={`min-h-[36px] rounded-lg px-2 text-[11px] font-semibold whitespace-nowrap shadow-xs ${
                  fitMode === 'fit-width'
                    ? 'bg-[#1d6f6f] text-white'
                    : 'bg-white text-[#1d2b3a]'
                }`}
              >
                Fit W
              </button>
              <button
                type="button"
                onClick={() => setFitMode('fit-page')}
                title="Fit entire PDF page"
                className={`min-h-[36px] rounded-lg px-2 text-[11px] font-semibold whitespace-nowrap shadow-xs ${
                  fitMode === 'fit-page'
                    ? 'bg-[#1d6f6f] text-white'
                    : 'bg-white text-[#1d2b3a]'
                }`}
              >
                Fit P
              </button>
              <button
                type="button"
                onClick={() => toggleBookmark(pageNum)}
                aria-label="Bookmark PDF page"
                title="Bookmark current page"
                className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg shadow-xs ${
                  (activeBook.bookmarks || []).includes(pageNum)
                    ? 'bg-[#d97706] text-white'
                    : 'bg-white text-[#1d2b3a]'
                }`}
              >
                {(activeBook.bookmarks || []).includes(pageNum) ? (
                  <BookmarkCheck className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <span className="mr-1 text-xs font-medium text-[#5d6f7c]">Guide</span>
              <button
                type="button"
                onClick={() => setTextZoom((z) => Math.max(0.8, +(z - 0.15).toFixed(2)))}
                aria-label="Zoom out study guide"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white text-[#1d2b3a] shadow-xs"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTextZoom(1)}
                className="min-h-[36px] px-1 text-xs font-medium text-[#1d2b3a] tabular-nums"
              >
                {Math.round(textZoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setTextZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))}
                aria-label="Zoom in study guide"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg bg-white text-[#1d2b3a] shadow-xs"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleQuickPasteSticky}
              className="flex min-h-[36px] items-center gap-1 rounded-lg border border-[#cfd8dd] bg-white px-2 text-xs font-medium text-[#1d2b3a]"
              title="Paste a small sticky note on this page"
            >
              <StickyIcon className="h-3.5 w-3.5 text-[#ff6b1a]" />
              + Sticky
            </button>
            <button
              type="button"
              onClick={() => onAskAi(activeBook.title, pageNum)}
              className="flex min-h-[36px] items-center gap-1 rounded-lg bg-[#1f4e79] px-2.5 text-xs font-medium text-white"
            >
              <Bot className="h-3.5 w-3.5" />
              Novi AI
            </button>
          </div>
        </div>
      )}

      {activeBook && pdfDoc && activeBook.bookmarks && activeBook.bookmarks.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 px-1 text-xs">
          <span className="font-medium text-[#5d6f7c]">Bookmarks:</span>
          {activeBook.bookmarks.map((bp) => (
            <button
              key={bp}
              type="button"
              onClick={() => updateBookPage(bp)}
              className={`min-h-[28px] rounded-md px-2 font-medium tabular-nums ${
                bp === pageNum
                  ? 'bg-[#d97706] text-white'
                  : 'border border-[#efd4a4] bg-[#fffbeb] text-[#92400e]'
              }`}
              title={activeBook.bookmarkNotes?.[bp] || `Jump to page ${bp}`}
            >
              p.{bp}
            </button>
          ))}
        </div>
      )}

      {/* PDF or Study Guide Content (Controlled by Unified Stylus Bar) */}
      {!activeBook ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-[#cfd8dd] bg-[#f8fafb] p-6 text-center">
          <p className="text-sm text-[#5d6f7c]">
            No textbook selected for {subject.name}. Tap <strong>Import</strong> above to open a PDF textbook beside your notes.
          </p>
        </div>
      ) : pdfDoc ? (
        <AnnotatablePdfCanvas
          hideToolbar
          pdfDoc={pdfDoc}
          pageNum={pageNum}
          scale={scale}
          fitMode={fitMode}
          strokes={currentAnnotations}
          stickyNotes={currentStickyNotes}
          fingerDraw={fingerDraw}
          viewportClassName="h-[calc(100vh-16rem)] min-h-[420px] max-h-[78vh]"
          externalTool={externalTool}
          externalColor={externalColor}
          externalWidth={externalWidth}
          focusStickyId={focusStickyId}
          onInteract={onInteract}
          onChangeScale={setScale}
          onChangeFitMode={setFitMode}
          onEffectiveScaleChange={setEffectiveScale}
          onChangeStrokes={handleSaveAnnotations}
          onChangeStickyNotes={handleSaveStickyNotes}
          onToast={onToast}
        />
      ) : (
        <AnnotatableTextCanvas
          hideToolbar
          title={activeBook.title}
          textContent={textBody}
          scale={textZoom}
          strokes={currentAnnotations}
          stickyNotes={currentStickyNotes}
          fingerDraw={fingerDraw}
          externalTool={externalTool}
          externalColor={externalColor}
          externalWidth={externalWidth}
          focusStickyId={focusStickyId}
          onInteract={onInteract}
          onChangeScale={setTextZoom}
          onChangeStrokes={handleSaveAnnotations}
          onChangeStickyNotes={handleSaveStickyNotes}
          onToast={onToast}
        />
      )}
    </div>
  );
};
