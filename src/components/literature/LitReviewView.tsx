import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  GitMerge,
  RefreshCw,
  Scissors,
  Trash2,
} from 'lucide-react';
import { getBookPageImage } from '../../db/literatureDb';
import type { LitBook, LitText, LitTextKind } from '../../types/literature';

interface LitReviewViewProps {
  books: LitBook[];
  selectedBookId: string | null;
  onSelectBook: (bookId: string) => void;
  texts: LitText[];
  onUpdateTextMeta: (
    text: LitText,
    patch: { title: string; author: string; kind: LitTextKind; rawText: string; rerunAi: boolean }
  ) => Promise<void>;
  onApproveText: (text: LitText) => Promise<void>;
  onMergeTexts: (first: LitText, second: LitText) => Promise<void>;
  onSplitText: (text: LitText, splitIndex: number) => Promise<void>;
  onDeleteText: (textId: string) => Promise<void>;
  onOpenReader: (text: LitText) => void;
}

export const LitReviewView: React.FC<LitReviewViewProps> = ({
  books,
  selectedBookId,
  onSelectBook,
  texts,
  onUpdateTextMeta,
  onApproveText,
  onMergeTexts,
  onSplitText,
  onDeleteText,
  onOpenReader,
}) => {
  const activeBook = books.find((b) => b.id === selectedBookId) || books[0] || null;
  const bookTexts = texts.filter((t) => t.bookId === activeBook?.id);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editKind, setEditKind] = useState<LitTextKind>('poem');
  const [editRaw, setEditRaw] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [splitTargetId, setSplitTargetId] = useState<string | null>(null);
  const [splitBlockIdx, setSplitBlockIdx] = useState<number>(1);

  const [previewTextId, setPreviewTextId] = useState<string | null>(null);
  const [previewPageImg, setPreviewPageImg] = useState<string | null>(null);

  useEffect(() => {
    const firstId = bookTexts[0]?.id || null;
    if (!previewTextId || !bookTexts.some((t) => t.id === previewTextId)) {
      setPreviewTextId(firstId);
    }
  }, [activeBook?.id, bookTexts, previewTextId]);

  const activePreviewText = bookTexts.find((t) => t.id === previewTextId) || null;

  useEffect(() => {
    let alive = true;
    if (!activeBook || !activePreviewText) {
      setPreviewPageImg(null);
      return;
    }
    getBookPageImage(activeBook.id, activePreviewText.pageStart).then((img) => {
      if (alive) setPreviewPageImg(img);
    });
    return () => {
      alive = false;
    };
  }, [activeBook, activePreviewText]);

  const startEdit = (t: LitText) => {
    setEditingId(t.id);
    setEditTitle(t.title);
    setEditAuthor(t.author);
    setEditKind(t.kind);
    setEditRaw(t.rawText);
    setSplitTargetId(null);
  };

  const handleSaveEdit = async (t: LitText, rerunAi: boolean) => {
    setBusyId(t.id);
    try {
      await onUpdateTextMeta(t, {
        title: editTitle.trim() || t.title,
        author: editAuthor.trim() || t.author,
        kind: editKind,
        rawText: editRaw.trim() || t.rawText,
        rerunAi,
      });
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  if (!activeBook) {
    return (
      <div className="slate-card p-10 text-center text-sm text-[var(--mute)]">
        Upload or paste a textbook chapter first to review detected poems and stories.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Book Selector Strip */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <h2 className="font-serif-display text-xl italic text-[var(--ink)]">
            Review Detected Poems &amp; Stories
          </h2>
          <p className="text-xs text-[var(--mute)]">
            Rename items, flip Poem/Story classification, merge split chapters, or compare side-by-side against the original page.
          </p>
        </div>

        <select
          value={activeBook.id}
          onChange={(e) => onSelectBook(e.target.value)}
          className="slate-input min-h-[42px] px-3 text-sm font-semibold"
        >
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} ({b.classLevel})
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* Left: Detected Items Management */}
        <div className="space-y-3">
          {bookTexts.length === 0 ? (
            <div className="slate-card p-8 text-center text-sm text-[var(--mute)]">
              No chapters found in this book yet.
            </div>
          ) : (
            bookTexts.map((item, idx) => {
              const isEditing = editingId === item.id;
              const isSplitting = splitTargetId === item.id;
              const isBusy = busyId === item.id;
              const nextItem = bookTexts[idx + 1];
              const splitChunks = item.rawText
                .split(/\n\s*\n/)
                .map((s) => s.trim())
                .filter(Boolean);

              return (
                <div
                  key={item.id}
                  onClick={() => setPreviewTextId(item.id)}
                  className={`slate-card space-y-3 p-4 transition ${
                    previewTextId === item.id ? 'border-[var(--or)]' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--mute)] tabular-nums">
                        <span className="font-semibold text-[var(--ink)]">
                          {item.kind === 'poem' ? 'Poem' : 'Story'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Pages {item.pageStart}
                          {item.pageEnd > item.pageStart ? `–${item.pageEnd}` : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Confidence {Math.round(item.confidence * 100)}%</span>
                      </div>
                      <h3 className="text-base font-bold text-[var(--ink)]">{item.title}</h3>
                      <div className="text-xs text-[var(--mute)]">{item.author}</div>
                    </div>

                    {item.status === 'needs_review' ? (
                      <div className="flex items-center gap-1 rounded-md border border-[var(--or)]/40 bg-[var(--or-soft)] px-2 py-1 text-xs font-semibold text-[var(--or)]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Low Confidence / Flagged
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-xs font-semibold text-[var(--ok)]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approved
                      </div>
                    )}
                  </div>

                  {item.confidenceReasons.length > 0 && (
                    <div className="text-xs text-[var(--mute)]">
                      Signals: {item.confidenceReasons.join(' · ')}
                    </div>
                  )}

                  {item.aiError && (
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger)]">
                      Novi AI error: {item.aiError}
                    </div>
                  )}

                  {isEditing ? (
                    <div className="slate-subcard space-y-2.5 p-3" onClick={(e) => e.stopPropagation()}>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Title"
                          className="slate-input min-h-[38px] px-2.5 text-sm sm:col-span-2"
                        />
                        <select
                          value={editKind}
                          onChange={(e) => setEditKind(e.target.value as LitTextKind)}
                          className="slate-input min-h-[38px] px-2.5 text-sm font-medium"
                        >
                          <option value="poem">Poem</option>
                          <option value="story">Story</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={editAuthor}
                        onChange={(e) => setEditAuthor(e.target.value)}
                        placeholder="Author / Poet"
                        className="slate-input min-h-[38px] w-full px-2.5 text-sm"
                      />
                      <textarea
                        rows={5}
                        value={editRaw}
                        onChange={(e) => setEditRaw(e.target.value)}
                        className="slate-input w-full p-2.5 text-xs leading-relaxed"
                      />
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="slate-btn min-h-[36px] rounded-lg px-3 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveEdit(item, false)}
                          className="slate-btn-inv min-h-[36px] rounded-lg px-3 text-xs font-semibold"
                        >
                          Save Edits
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveEdit(item, true)}
                          className="slate-btn-or flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-semibold"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                          Save &amp; Re-run Novi AI
                        </button>
                      </div>
                    </div>
                  ) : isSplitting ? (
                    <div className="slate-subcard space-y-2.5 p-3" onClick={(e) => e.stopPropagation()}>
                      <div className="text-xs font-semibold text-[var(--ink)]">
                        Split &ldquo;{item.title}&rdquo; into two items after block:
                      </div>
                      <select
                        value={splitBlockIdx}
                        onChange={(e) => setSplitBlockIdx(Number(e.target.value))}
                        className="slate-input min-h-[38px] w-full px-2.5 text-xs"
                      >
                        {splitChunks.slice(0, -1).map((chk, cIdx) => (
                          <option key={cIdx} value={cIdx + 1}>
                            After Part {cIdx + 1}: &ldquo;{chk.slice(0, 60)}...&rdquo;
                          </option>
                        ))}
                      </select>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSplitTargetId(null)}
                          className="slate-btn min-h-[36px] rounded-lg px-3 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onSplitText(item, splitBlockIdx);
                            setSplitTargetId(null);
                          }}
                          className="slate-btn-or min-h-[36px] rounded-lg px-3 text-xs font-semibold"
                        >
                          Confirm Split
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="flex flex-wrap items-center gap-1.5 pt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenReader(item)}
                        className="slate-btn-or flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Open Reader
                      </button>

                      {item.status === 'needs_review' && (
                        <button
                          type="button"
                          onClick={() => onApproveText(item)}
                          className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--ok)]" />
                          Approve
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                      >
                        <ArrowUpDown className="h-3.5 w-3.5 text-[var(--or)]" />
                        Edit / Switch Type
                      </button>

                      {splitChunks.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSplitTargetId(item.id);
                            setSplitBlockIdx(Math.max(1, Math.floor(splitChunks.length / 2)));
                            setEditingId(null);
                          }}
                          className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                        >
                          <Scissors className="h-3.5 w-3.5 text-[var(--or)]" />
                          Split
                        </button>
                      )}

                      {nextItem && (
                        <button
                          type="button"
                          onClick={() => onMergeTexts(item, nextItem)}
                          className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                        >
                          <GitMerge className="h-3.5 w-3.5 text-[var(--or)]" />
                          Merge Next
                        </button>
                      )}

                      <button
                        type="button"
                        aria-label={`Delete ${item.title}`}
                        onClick={() => onDeleteText(item.id)}
                        className="ml-auto flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl bg-[var(--danger-bg)] text-[var(--danger)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right: Side-by-Side Original Page Image vs Extracted Clean Text */}
        <div className="slate-card space-y-3 p-4">
          <div className="border-b border-[var(--line)] pb-2">
            <h3 className="text-sm font-bold text-[var(--ink)]">
              Side-by-Side Original Page &amp; Extracted Text
            </h3>
            <p className="text-xs text-[var(--mute)]">
              Compare scanned/OCR pages or side-column notes against the cleaned text.
            </p>
          </div>

          {activePreviewText ? (
            <div className="space-y-3">
              {previewPageImg ? (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-[var(--mute)] tabular-nums">
                    Original Page {activePreviewText.pageStart} Snapshot
                  </div>
                  <img
                    src={previewPageImg}
                    alt={`Original page ${activePreviewText.pageStart}`}
                    referrerPolicy="no-referrer"
                    className="max-h-72 w-full rounded-xl border border-[var(--line)] bg-white object-contain"
                  />
                </div>
              ) : (
                <div className="slate-subcard p-3 text-xs text-[var(--mute)]">
                  Original page snapshot unavailable for text/sample item. Cleaned text shown below.
                </div>
              )}

              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-[var(--mute)]">
                  Extracted Main Text ({activePreviewText.language?.toUpperCase() || 'EN'})
                </div>
                <pre className="slate-subcard max-h-64 overflow-y-auto whitespace-pre-wrap p-3 font-serif text-xs leading-relaxed text-[var(--ink)]">
                  {activePreviewText.rawText}
                </pre>
              </div>

              {activePreviewText.sideNotes && (
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-[var(--or)]">
                    Separated Margin Notes / Book Glossary
                  </div>
                  <div className="slate-subcard whitespace-pre-wrap p-3 text-xs text-[var(--mute)]">
                    {activePreviewText.sideNotes}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--mute)]">Select an item on the left to inspect.</p>
          )}
        </div>
      </div>
    </div>
  );
};
