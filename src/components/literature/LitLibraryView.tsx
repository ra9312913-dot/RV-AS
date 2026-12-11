import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  BookText,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  FileUp,
  ListPlus,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { INDIAN_SYLLABUS_REFERENCE } from '../../literature/glossary';
import type {
  LitBook,
  LitClassLevel,
  LitLine,
  LitParagraph,
  LitText,
  LitVocabEntry,
} from '../../types/literature';

interface LitLibraryViewProps {
  books: LitBook[];
  texts: LitText[];
  lines: LitLine[];
  paragraphs: LitParagraph[];
  vocab: LitVocabEntry[];
  onGoUpload: (mode: 'pdf' | 'paste' | 'scan') => void;
  onOpenText: (text: LitText) => void;
  onOpenReview: (bookId: string) => void;
  onBulkCreateChapters: (
    bookTitle: string,
    classLevel: LitClassLevel,
    items: Array<{ title: string; kind: 'poem' | 'story' }>
  ) => void;
  onDeleteBook: (bookId: string) => void;
  onToast: (msg: string) => void;
}

export const LitLibraryView: React.FC<LitLibraryViewProps> = ({
  books,
  texts,
  lines,
  paragraphs,
  vocab,
  onGoUpload,
  onOpenText,
  onOpenReview,
  onBulkCreateChapters,
  onDeleteBook,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'poem' | 'story' | 'review'>('all');
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showSyllabus, setShowSyllabus] = useState(false);

  const [bulkTitle, setBulkTitle] = useState('Class 10 First Flight Contents');
  const [bulkClass, setBulkClass] = useState<LitClassLevel>('Class 10');
  const [bulkListText, setBulkListText] = useState(
    'A Letter to God (Story)\nDust of Snow (Poem)\nFire and Ice (Poem)\nNelson Mandela: Long Walk to Freedom (Story)'
  );

  const classesAvailable = useMemo(
    () => Array.from(new Set(books.map((b) => b.classLevel))).sort(),
    [books]
  );

  const filteredBooks = useMemo(() => {
    return books.filter((b) => classFilter === 'all' || b.classLevel === classFilter);
  }, [books, classFilter]);

  const searchHits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;

    const textMap = new Map(texts.map((t) => [t.id, t]));
    const matchedTexts = texts.filter(
      (t) => t.title.toLowerCase().includes(q) || t.author.toLowerCase().includes(q)
    );
    const matchedLines = lines
      .filter((l) => l.text.toLowerCase().includes(q) || l.meaning.toLowerCase().includes(q))
      .slice(0, 12)
      .map((l) => ({ line: l, text: textMap.get(l.textId) }))
      .filter((x) => x.text);
    const matchedParas = paragraphs
      .filter((p) => p.text.toLowerCase().includes(q))
      .slice(0, 8)
      .map((p) => ({ para: p, text: textMap.get(p.textId) }))
      .filter((x) => x.text);
    const matchedWords = vocab
      .filter((v) => v.word.toLowerCase().includes(q) || v.meaning.toLowerCase().includes(q))
      .slice(0, 12)
      .map((v) => ({ voc: v, text: textMap.get(v.textId) }))
      .filter((x) => x.text);

    return { matchedTexts, matchedLines, matchedParas, matchedWords };
  }, [search, texts, lines, paragraphs, vocab]);

  const handleShareClassroomPack = async (book: LitBook) => {
    const bookTexts = texts.filter((t) => t.bookId === book.id);
    const payload = {
      sharedFrom: 'Slate Literature Lab',
      book: { title: book.title, classLevel: book.classLevel, subject: book.subject, board: book.board },
      items: bookTexts.map((t) => ({
        kind: t.kind,
        title: t.title,
        author: t.author,
        theme: t.theme || t.summary || '',
        rawText: t.rawText,
      })),
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(jsonStr);
        onToast(`Copied classroom pack for "${book.title}" to clipboard`);
        return;
      }
    } catch {
      // Fallback to download below
    }
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${book.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-slate-pack.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Downloaded share pack for "${book.title}"`);
  };

  const handleSubmitBulk = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = bulkListText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const isPoem = /\(poem\)|poem:/i.test(line);
        const cleanTitle = line.replace(/\((?:poem|story)\)/gi, '').replace(/^(?:poem|story)\s*:\s*/i, '').trim();
        return {
          title: cleanTitle || line,
          kind: (isPoem ? 'poem' : 'story') as 'poem' | 'story',
        };
      });
    if (parsed.length === 0) {
      onToast('Add at least one poem or story title.');
      return;
    }
    onBulkCreateChapters(bulkTitle.trim() || 'Syllabus Shelf', bulkClass, parsed);
    setShowBulkModal(false);
  };

  return (
    <div className="space-y-5">
      {/* Action Hero Card */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0 flex-1">
          <h2 className="font-serif-display text-2xl italic text-[var(--ink)]">My Literature Library</h2>
          <p className="mt-1 text-sm text-[var(--mute)]">
            Upload a textbook PDF to unlock tappable poem lines, hard-word definitions, flashcards, and quizzes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onGoUpload('pdf')}
            className="slate-btn-or flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap"
          >
            <FileUp className="h-4 w-4" />
            Upload PDF
          </button>
          <button
            type="button"
            onClick={() => onGoUpload('paste')}
            className="slate-btn flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap"
          >
            <ClipboardPaste className="h-4 w-4 text-[var(--or)]" />
            Paste Text
          </button>
          <button
            type="button"
            onClick={() => onGoUpload('scan')}
            className="slate-btn flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap"
          >
            <Camera className="h-4 w-4 text-[var(--or)]" />
            Scan Page
          </button>
        </div>
      </div>

      {/* Search + Shelf Filters */}
      <div className="slate-card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--mute)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search across all titles, poem lines, story passages & hard words..."
              className="slate-input min-h-[42px] w-full pl-9 pr-3 text-sm"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by class"
            className="slate-input min-h-[42px] px-3 text-sm font-medium"
          >
            <option value="all">All Classes</option>
            {classesAvailable.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--card2)] p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'poem', label: 'Poems' },
                { id: 'story', label: 'Stories' },
                { id: 'review', label: 'Needs Review' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                className={`min-h-[34px] shrink-0 rounded-lg px-3 text-xs font-semibold whitespace-nowrap transition ${
                  kindFilter === tab.id
                    ? 'bg-[var(--inv)] text-[var(--invt)]'
                    : 'text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowBulkModal((v) => !v)}
            className="slate-btn flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
          >
            <ListPlus className="h-3.5 w-3.5 text-[var(--or)]" />
            Bulk Contents Import
          </button>
          <button
            type="button"
            onClick={() => setShowSyllabus((v) => !v)}
            className="slate-btn flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5 text-[var(--or)]" />
            Syllabus Index
          </button>
        </div>

        {/* Bulk Contents Import */}
        {showBulkModal && (
          <form onSubmit={handleSubmitBulk} className="slate-subcard space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[var(--ink)]">
                Bulk Import Chapters from Contents Page
              </div>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="text-xs font-semibold text-[var(--mute)] hover:text-[var(--ink)]"
              >
                Close
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={bulkTitle}
                onChange={(e) => setBulkTitle(e.target.value)}
                placeholder="Book or Textbook Title"
                className="slate-input min-h-[40px] px-3 text-sm"
              />
              <select
                value={bulkClass}
                onChange={(e) => setBulkClass(e.target.value as LitClassLevel)}
                className="slate-input min-h-[40px] px-3 text-sm"
              >
                {(['Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'] as LitClassLevel[]).map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>
            <textarea
              rows={4}
              value={bulkListText}
              onChange={(e) => setBulkListText(e.target.value)}
              placeholder="One item per line, e.g. Dust of Snow (Poem)"
              className="slate-input w-full p-3 text-sm"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="slate-btn-or min-h-[40px] rounded-xl px-4 text-xs font-semibold"
              >
                Create Shelf Outline
              </button>
            </div>
          </form>
        )}

        {/* CBSE / ICSE Syllabus Index */}
        {showSyllabus && (
          <div className="slate-subcard space-y-2.5 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--ink)]">
                CBSE / ICSE Standard Literature Reference
              </span>
              <button
                type="button"
                onClick={() => setShowSyllabus(false)}
                className="text-xs font-semibold text-[var(--mute)] hover:text-[var(--ink)]"
              >
                Close
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {INDIAN_SYLLABUS_REFERENCE.map((entry) => (
                <div
                  key={`${entry.classLevel}-${entry.title}`}
                  className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2 text-xs"
                >
                  <div className="font-semibold text-[var(--ink)]">{entry.title}</div>
                  <div className="mt-0.5 text-[var(--mute)]">
                    {entry.author} · {entry.kind === 'poem' ? 'Poem' : 'Story'} · {entry.classLevel} · {entry.board}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Cross-Library Search Results */}
      {searchHits && (
        <div className="slate-card space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              Search Results for &ldquo;{search.trim()}&rdquo;
            </h3>
            <button
              type="button"
              onClick={() => setSearch('')}
              className="text-xs font-semibold text-[var(--or)]"
            >
              Clear Search
            </button>
          </div>

          {searchHits.matchedTexts.length === 0 &&
          searchHits.matchedLines.length === 0 &&
          searchHits.matchedParas.length === 0 &&
          searchHits.matchedWords.length === 0 ? (
            <p className="text-sm text-[var(--mute)]">
              No matching poems, lines, passages, or words found.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {searchHits.matchedTexts.map((t) => (
                <button
                  key={`st-${t.id}`}
                  type="button"
                  onClick={() => onOpenText(t)}
                  className="slate-subcard flex flex-col items-start gap-1 p-3 text-left hover:border-[var(--or)]"
                >
                  <span className="text-xs text-[var(--mute)]">
                    {t.kind === 'poem' ? 'Poem' : 'Story'} · {t.author}
                  </span>
                  <span className="text-sm font-semibold text-[var(--ink)]">{t.title}</span>
                </button>
              ))}
              {searchHits.matchedWords.map(({ voc, text }) =>
                text ? (
                  <button
                    key={`sw-${voc.id}`}
                    type="button"
                    onClick={() => onOpenText(text)}
                    className="slate-subcard flex flex-col items-start gap-1 p-3 text-left hover:border-[var(--or)]"
                  >
                    <span className="text-xs text-[var(--or)] font-semibold">
                      Word: {voc.word} ({voc.pos})
                    </span>
                    <span className="text-xs text-[var(--ink)] line-clamp-2">{voc.meaning}</span>
                    <span className="text-[11px] text-[var(--mute)]">In {text.title}</span>
                  </button>
                ) : null
              )}
              {searchHits.matchedLines.map(({ line, text }) =>
                text ? (
                  <button
                    key={`sl-${line.id}`}
                    type="button"
                    onClick={() => onOpenText(text)}
                    className="slate-subcard flex flex-col items-start gap-1 p-3 text-left hover:border-[var(--or)]"
                  >
                    <span className="text-xs text-[var(--mute)] tabular-nums">
                      {text.title} · Line {line.idx}
                    </span>
                    <span className="font-serif text-sm text-[var(--ink)]">&ldquo;{line.text}&rdquo;</span>
                  </button>
                ) : null
              )}
              {searchHits.matchedParas.map(({ para, text }) =>
                text ? (
                  <button
                    key={`sp-${para.id}`}
                    type="button"
                    onClick={() => onOpenText(text)}
                    className="slate-subcard flex flex-col items-start gap-1 p-3 text-left hover:border-[var(--or)]"
                  >
                    <span className="text-xs text-[var(--mute)] tabular-nums">
                      {text.title} · Paragraph {para.idx}
                    </span>
                    <span className="text-xs text-[var(--ink)] line-clamp-2">{para.text}</span>
                  </button>
                ) : null
              )}
            </div>
          )}
        </div>
      )}

      {/* Shelves grouped by Book */}
      {filteredBooks.length === 0 ? (
        <div className="slate-card p-10 text-center text-sm text-[var(--mute)]">
          No books match this filter. Tap &ldquo;Upload PDF&rdquo; to convert a textbook chapter into an interactive reader.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBooks.map((book) => {
            const bookTexts = texts.filter((t) => {
              if (t.bookId !== book.id) return false;
              if (kindFilter === 'poem') return t.kind === 'poem';
              if (kindFilter === 'story') return t.kind === 'story';
              if (kindFilter === 'review') return t.status === 'needs_review';
              return true;
            });
            if (kindFilter !== 'all' && bookTexts.length === 0) return null;

            const needsReviewCount = texts.filter(
              (t) => t.bookId === book.id && t.status === 'needs_review'
            ).length;

            return (
              <section key={book.id} className="slate-card space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--line)] pb-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[var(--mute)] tabular-nums">
                      {book.classLevel} · {book.subject} · {book.board} · {book.pageCount}{' '}
                      {book.pageCount === 1 ? 'page' : 'pages'}
                    </div>
                    <h3 className="mt-0.5 font-serif-display text-xl italic text-[var(--ink)]">
                      {book.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenReview(book.id)}
                      className="slate-btn min-h-[38px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                    >
                      {needsReviewCount > 0 ? `Review (${needsReviewCount} flagged)` : 'Review Items'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShareClassroomPack(book)}
                      className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                    >
                      <Share2 className="h-3.5 w-3.5 text-[var(--or)]" />
                      Share
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBook(book.id)}
                      aria-label={`Delete ${book.title}`}
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl bg-[var(--danger-bg)] text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {bookTexts.length === 0 ? (
                  <p className="text-xs text-[var(--mute)]">
                    No texts under this book yet. Open Review to edit or paste text into chapters.
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {bookTexts.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onOpenText(t)}
                        className="slate-subcard flex flex-col justify-between gap-2.5 p-4 text-left transition hover:border-[var(--or)]"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs text-[var(--mute)] tabular-nums">
                            <span>
                              {t.kind === 'poem' ? 'Poem' : 'Story'} · pp. {t.pageStart}
                              {t.pageEnd > t.pageStart ? `–${t.pageEnd}` : ''}
                            </span>
                            {t.status === 'needs_review' ? (
                              <span className="font-semibold text-[var(--or)]">Check Review</span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[var(--ok)]">
                                <CheckCircle2 className="h-3 w-3" />
                                Ready
                              </span>
                            )}
                          </div>
                          <div className="flex items-start gap-2">
                            <BookText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--or)]" />
                            <span className="text-base font-semibold leading-snug text-[var(--ink)]">
                              {t.title}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--mute)]">{t.author}</div>
                        </div>

                        <div className="text-xs leading-relaxed text-[var(--mute)] line-clamp-2">
                          {t.theme || t.summary || t.rawText.slice(0, 110)}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
