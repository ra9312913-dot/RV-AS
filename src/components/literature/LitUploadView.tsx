import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  FileUp,
  Loader2,
} from 'lucide-react';
import { fmtBytes } from '../../db/studyDb';
import { isPdfFile, loadPdfDocument, readFileAsBytes } from '../../pdf/pdfjs';
import { startPdfLiteratureJob, startTextOrScanJob } from '../../literature/jobManager';
import type {
  LitBoard,
  LitClassLevel,
  LitProcessingJob,
  LitSubject,
} from '../../types/literature';

interface LitUploadViewProps {
  initialMode?: 'pdf' | 'paste' | 'scan';
  jobs: LitProcessingJob[];
  onRefreshLibrary: () => Promise<void>;
  onOpenReview: (bookId: string) => void;
  onToast: (msg: string) => void;
}

const CLASS_OPTIONS: LitClassLevel[] = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

const SUBJECT_OPTIONS: LitSubject[] = ['English', 'Hindi', 'Kannada', 'Literature'];
const BOARD_OPTIONS: LitBoard[] = ['CBSE', 'ICSE', 'State'];

export const LitUploadView: React.FC<LitUploadViewProps> = ({
  initialMode = 'pdf',
  jobs,
  onRefreshLibrary,
  onOpenReview,
  onToast,
}) => {
  const [inputMode, setInputMode] = useState<'pdf' | 'paste' | 'scan'>(initialMode);
  const [classLevel, setClassLevel] = useState<LitClassLevel>('Class 10');
  const [subject, setSubject] = useState<LitSubject>('English');
  const [board, setBoard] = useState<LitBoard>('CBSE');

  // PDF Drop State
  const [dragOver, setDragOver] = useState(false);
  const [pickedPdf, setPickedPdf] = useState<{
    name: string;
    size: number;
    pageCount: number;
    bytes: Uint8Array;
  } | null>(null);
  const [pdfTitle, setPdfTitle] = useState('');
  const [inspectingPdf, setInspectingPdf] = useState(false);

  // Paste Fallback State
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteAuthor, setPasteAuthor] = useState('');
  const [pasteKind, setPasteKind] = useState<'auto' | 'poem' | 'story'>('auto');
  const [pasteBody, setPasteBody] = useState('');

  // Scan Page Fallback State
  const [scanTitle, setScanTitle] = useState('');
  const [scanPreview, setScanPreview] = useState<{
    name: string;
    dataUrl: string;
    mimeType: string;
  } | null>(null);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const inspectPickedPdfFile = async (file: File) => {
    setInspectingPdf(true);
    try {
      const ok = await isPdfFile(file);
      if (!ok) {
        onToast('Please choose a valid .pdf file (or switch to Paste Text / Scan Page).');
        return;
      }
      if (file.size > 32 * 1024 * 1024) {
        onToast('PDF exceeds 32 MB tablet safety cap.');
        return;
      }
      const bytes = await readFileAsBytes(file);
      const doc = await loadPdfDocument(bytes);
      const pageCount = doc.numPages;
      try {
        await doc.destroy();
      } catch {
        // Ignore
      }
      const cleanTitle = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
      setPickedPdf({ name: file.name, size: file.size || bytes.byteLength, pageCount, bytes });
      setPdfTitle(cleanTitle || 'Uploaded Textbook');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to read PDF metadata.');
    } finally {
      setInspectingPdf(false);
    }
  };

  const handleStartPdfPipeline = () => {
    if (!pickedPdf) return;
    startPdfLiteratureJob({
      title: pdfTitle.trim() || pickedPdf.name.replace(/\.pdf$/i, ''),
      bytes: pickedPdf.bytes,
      fileSizeBytes: pickedPdf.size,
      classLevel,
      subject,
      board,
      onComplete: () => {
        onRefreshLibrary();
      },
    });
    onToast('Conversion started in background. You can keep using Slate while it finishes.');
    setPickedPdf(null);
  };

  const handleStartPaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pasteBody.trim()) {
      onToast('Paste a poem or story chapter first.');
      return;
    }
    startTextOrScanJob({
      title: pasteTitle.trim() || 'Pasted Reading Text',
      author: pasteAuthor.trim() || undefined,
      rawText: pasteBody.trim(),
      sourceType: 'paste',
      preferredKind: pasteKind,
      classLevel,
      subject,
      board,
      onComplete: () => {
        onRefreshLibrary();
      },
    });
    onToast('Processing pasted text with Novi AI...');
    setPasteBody('');
    setPasteTitle('');
    setPasteAuthor('');
  };

  const handlePickScanImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      setScanPreview({
        name: file.name,
        dataUrl,
        mimeType: file.type || 'image/jpeg',
      });
      if (!scanTitle) {
        setScanTitle(file.name.replace(/\.[^.]+$/, '') || 'Scanned Textbook Page');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStartScan = () => {
    if (!scanPreview) return;
    startTextOrScanJob({
      title: scanTitle.trim() || 'Scanned Page',
      rawText: ' ',
      imageBase64: scanPreview.dataUrl,
      mimeType: scanPreview.mimeType,
      sourceType: 'scan',
      preferredKind: 'auto',
      classLevel,
      subject,
      board,
      onComplete: () => {
        onRefreshLibrary();
      },
    });
    onToast('OCR + Novi AI analysis running in background...');
    setScanPreview(null);
    setScanTitle('');
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
      {/* Left: Input Configuration & Drop Zone */}
      <div className="slate-card space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl italic text-[var(--ink)]">
              Convert Textbook to Reader
            </h2>
            <p className="mt-0.5 text-xs text-[var(--mute)]">
              Select your class first to calibrate hard-word difficulty and board exam tips.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--card2)] p-1">
            {(
              [
                { id: 'pdf', label: 'Upload PDF', Icon: FileUp },
                { id: 'paste', label: 'Paste Text', Icon: ClipboardPaste },
                { id: 'scan', label: 'Scan Page', Icon: Camera },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setInputMode(m.id)}
                className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition ${
                  inputMode === m.id
                    ? 'bg-[var(--inv)] text-[var(--invt)]'
                    : 'text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                <m.Icon className="h-3.5 w-3.5" />
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Class, Subject & Board Selectors */}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1 text-xs font-semibold text-[var(--mute)]">
            <span>Class Level</span>
            <select
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value as LitClassLevel)}
              className="slate-input min-h-[42px] w-full px-3 text-sm font-semibold text-[var(--ink)]"
            >
              {CLASS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-[var(--mute)]">
            <span>Subject</span>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value as LitSubject)}
              className="slate-input min-h-[42px] w-full px-3 text-sm font-semibold text-[var(--ink)]"
            >
              {SUBJECT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold text-[var(--mute)]">
            <span>Board</span>
            <select
              value={board}
              onChange={(e) => setBoard(e.target.value as LitBoard)}
              className="slate-input min-h-[42px] w-full px-3 text-sm font-semibold text-[var(--ink)]"
            >
              {BOARD_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Mode 1: PDF Drop Zone */}
        {inputMode === 'pdf' && (
          <div className="space-y-4">
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) inspectPickedPdfFile(f);
                if (pdfInputRef.current) pdfInputRef.current.value = '';
              }}
              className="hidden"
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) inspectPickedPdfFile(f);
              }}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition ${
                dragOver
                  ? 'border-[var(--or)] bg-[var(--or-soft)]'
                  : 'border-[var(--line)] bg-[var(--card2)]'
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--card)] text-[var(--or)]">
                {inspectingPdf ? <Loader2 className="h-6 w-6 animate-spin" /> : <FileUp className="h-6 w-6" />}
              </div>
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[var(--ink)]">
                  Drop textbook chapter PDF here or tap to browse
                </div>
                <div className="text-xs text-[var(--mute)]">
                  Supports clean text PDFs, two-column layouts, and scanned pages (automatic OCR)
                </div>
              </div>
              <button
                type="button"
                disabled={inspectingPdf}
                onClick={() => pdfInputRef.current?.click()}
                className="slate-btn min-h-[42px] rounded-xl px-4 text-sm font-semibold"
              >
                {inspectingPdf ? 'Inspecting PDF...' : 'Choose PDF File'}
              </button>
            </div>

            {pickedPdf && (
              <div className="slate-subcard space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <FileText className="h-5 w-5 text-[var(--or)]" />
                    <div>
                      <div className="text-sm font-semibold text-[var(--ink)]">{pickedPdf.name}</div>
                      <div className="text-xs text-[var(--mute)] tabular-nums">
                        {fmtBytes(pickedPdf.size)} · {pickedPdf.pageCount}{' '}
                        {pickedPdf.pageCount === 1 ? 'page' : 'pages'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickedPdf(null)}
                    className="text-xs font-semibold text-[var(--danger)]"
                  >
                    Remove
                  </button>
                </div>

                <label className="block space-y-1 text-xs font-semibold text-[var(--mute)]">
                  <span>Book / Chapter Shelf Title</span>
                  <input
                    type="text"
                    value={pdfTitle}
                    onChange={(e) => setPdfTitle(e.target.value)}
                    className="slate-input min-h-[40px] w-full px-3 text-sm text-[var(--ink)]"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleStartPdfPipeline}
                  className="slate-btn-or min-h-[44px] w-full rounded-xl text-sm font-semibold"
                >
                  Convert PDF into Interactive Reader
                </button>
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Paste Text Fallback */}
        {inputMode === 'paste' && (
          <form onSubmit={handleStartPaste} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
                placeholder="Chapter or Poem Title"
                className="slate-input min-h-[40px] px-3 text-sm sm:col-span-2"
              />
              <select
                value={pasteKind}
                onChange={(e) => setPasteKind(e.target.value as 'auto' | 'poem' | 'story')}
                className="slate-input min-h-[40px] px-3 text-sm font-medium"
              >
                <option value="auto">Auto-Detect Type</option>
                <option value="poem">Force Poem</option>
                <option value="story">Force Story / Prose</option>
              </select>
            </div>
            <input
              type="text"
              value={pasteAuthor}
              onChange={(e) => setPasteAuthor(e.target.value)}
              placeholder="Author / Poet name (optional)"
              className="slate-input min-h-[40px] w-full px-3 text-sm"
            />
            <textarea
              rows={7}
              value={pasteBody}
              onChange={(e) => setPasteBody(e.target.value)}
              placeholder="Paste poem stanzas (blank line between stanzas) or story paragraphs here..."
              className="slate-input w-full p-3 text-sm leading-relaxed"
            />
            <button
              type="submit"
              className="slate-btn-or min-h-[44px] w-full rounded-xl text-sm font-semibold"
            >
              Analyze &amp; Add to Library
            </button>
          </form>
        )}

        {/* Mode 3: Scan Page Fallback (Photo / Camera OCR for EN/HI/KN) */}
        {inputMode === 'scan' && (
          <div className="space-y-4">
            <input
              ref={scanInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePickScanImage(f);
                if (scanInputRef.current) scanInputRef.current.value = '';
              }}
              className="hidden"
            />

            <div className="slate-subcard flex flex-col items-center justify-center gap-3 p-6 text-center">
              <Camera className="h-8 w-8 text-[var(--or)]" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[var(--ink)]">
                  Scan Printed Textbook Page (English, Hindi, or Kannada)
                </div>
                <div className="text-xs text-[var(--mute)]">
                  Take a clear photo or upload a page screenshot. Side-margin glossary notes are separated automatically.
                </div>
              </div>
              <button
                type="button"
                onClick={() => scanInputRef.current?.click()}
                className="slate-btn min-h-[42px] rounded-xl px-4 text-sm font-semibold"
              >
                Choose Photo or Camera
              </button>
            </div>

            {scanPreview && (
              <div className="slate-subcard space-y-3 p-4">
                <img
                  src={scanPreview.dataUrl}
                  alt="Scanned page preview"
                  referrerPolicy="no-referrer"
                  className="max-h-56 w-full rounded-xl border border-[var(--line)] object-contain bg-white"
                />
                <input
                  type="text"
                  value={scanTitle}
                  onChange={(e) => setScanTitle(e.target.value)}
                  placeholder="Chapter or Poem Title"
                  className="slate-input min-h-[40px] w-full px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={handleStartScan}
                  className="slate-btn-or min-h-[44px] w-full rounded-xl text-sm font-semibold"
                >
                  Run OCR &amp; Generate Reader
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Background Processing Queue & 5-Step Checklist */}
      <div className="slate-card space-y-4 p-5">
        <div>
          <h3 className="text-base font-bold text-[var(--ink)]">Conversion Queue</h3>
          <p className="mt-0.5 text-xs text-[var(--mute)]">
            Runs in the background — you can open other texts while conversion finishes.
          </p>
        </div>

        {jobs.length === 0 ? (
          <div className="slate-subcard p-6 text-center text-xs text-[var(--mute)]">
            No active conversions yet. Select a PDF, paste text, or scan a page to watch the 5-step pipeline run live.
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => (
              <div key={job.id} className="slate-subcard space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">{job.bookTitle}</div>
                    <div className="text-xs text-[var(--mute)] tabular-nums">
                      {job.classLevel} · {job.subject} · {job.pageCount} {job.pageCount === 1 ? 'pg' : 'pp'}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      job.status === 'ready'
                        ? 'text-[var(--ok)]'
                        : job.status === 'error'
                        ? 'text-[var(--danger)]'
                        : 'text-[var(--or)]'
                    }`}
                  >
                    {job.status === 'ready' ? 'Completed' : job.status === 'error' ? 'Needs Check' : 'Processing...'}
                  </span>
                </div>

                <ol className="space-y-1.5">
                  {job.steps.map((st, idx) => (
                    <li
                      key={st.id}
                      className="flex items-start justify-between gap-2 rounded-lg bg-[var(--card)] px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        {st.status === 'done' ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--ok)]" />
                        ) : st.status === 'running' ? (
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--or)]" />
                        ) : st.status === 'error' ? (
                          <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
                        ) : (
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--line)] text-[10px] text-[var(--mute)] tabular-nums">
                            {idx + 1}
                          </span>
                        )}
                        <span
                          className={
                            st.status === 'pending' ? 'text-[var(--mute)]' : 'font-medium text-[var(--ink)]'
                          }
                        >
                          {st.label}
                        </span>
                      </div>
                      {st.detail && (
                        <span className="max-w-[46%] truncate text-[11px] text-[var(--mute)] tabular-nums">
                          {st.detail}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>

                {job.errorMessage && (
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger)]">
                    {job.errorMessage}
                  </div>
                )}

                {job.status === 'ready' && job.bookId && (
                  <button
                    type="button"
                    onClick={() => onOpenReview(job.bookId!)}
                    className="slate-btn-inv min-h-[40px] w-full rounded-xl text-xs font-semibold"
                  >
                    Inspect &amp; Approve in Review ({job.detectedCount || 0} found)
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
