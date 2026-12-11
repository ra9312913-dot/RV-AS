import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  BookMarked,
  CheckSquare,
  Download,
  Eye,
  FileUp,
  HelpCircle,
  Library,
  Loader2,
  Type,
} from 'lucide-react';
import { LitLibraryView } from '../components/literature/LitLibraryView';
import { LitUploadView } from '../components/literature/LitUploadView';
import { LitReviewView } from '../components/literature/LitReviewView';
import { LitPoetryReader } from '../components/literature/LitPoetryReader';
import { LitStoryReader } from '../components/literature/LitStoryReader';
import { LitQuizView, LitVocabBankView } from '../components/literature/LitVocabAndQuizView';
import {
  deleteLitBookCascade,
  deleteLitTextCascade,
  litAll,
  litDel,
  litGet,
  litPut,
  loadAllLiteratureSnapshot,
} from '../db/literatureDb';
import { uid } from '../db/studyDb';
import { segmentPagesIntoTexts } from '../literature/heuristics';
import { enrichAndSaveTextBlock, subscribeLiteratureJobs } from '../literature/jobManager';
import type {
  LitBook,
  LitClassLevel,
  LitLine,
  LitNote,
  LitParagraph,
  LitProcessingJob,
  LitQuizSet,
  LitReaderPrefs,
  LitText,
  LitTextKind,
  LitUserWord,
  LitVocabEntry,
} from '../types/literature';

type LitTab = 'library' | 'upload' | 'review' | 'reader' | 'vocab' | 'quiz';

interface LiteratureLabScreenProps {
  onToast: (msg: string) => void;
}

const DEFAULT_PREFS: LitReaderPrefs = {
  fontSize: 18,
  dyslexiaFont: false,
  lineFocus: false,
  highlightDevices: true,
  rhymeColors: false,
  memoriseMode: false,
};

export const LiteratureLabScreen: React.FC<LiteratureLabScreenProps> = ({ onToast }) => {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<LitTab>('library');
  const [uploadInitialMode, setUploadInitialMode] = useState<'pdf' | 'paste' | 'scan'>('pdf');

  const [books, setBooks] = useState<LitBook[]>([]);
  const [texts, setTexts] = useState<LitText[]>([]);
  const [lines, setLines] = useState<LitLine[]>([]);
  const [paragraphs, setParagraphs] = useState<LitParagraph[]>([]);
  const [vocab, setVocab] = useState<LitVocabEntry[]>([]);
  const [userWords, setUserWords] = useState<LitUserWord[]>([]);
  const [notes, setNotes] = useState<LitNote[]>([]);

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<LitReaderPrefs>(DEFAULT_PREFS);

  const [jobs, setJobs] = useState<LitProcessingJob[]>([]);
  const [jobAlert, setJobAlert] = useState<{ bookId?: string; message: string } | null>(null);

  const refreshLibrary = useCallback(async () => {
    const snap = await loadAllLiteratureSnapshot();
    setBooks(snap.books);
    setTexts(snap.texts);
    setLines(snap.lines);
    setParagraphs(snap.paragraphs);
    setVocab(snap.vocab);
    setUserWords(snap.userWords);
    setNotes(snap.notes);

    setSelectedBookId((prev) =>
      prev && snap.books.some((b) => b.id === prev) ? prev : snap.books[0]?.id || null
    );
    setSelectedTextId((prev) =>
      prev && snap.texts.some((t) => t.id === prev) ? prev : snap.texts[0]?.id || null
    );
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const savedPrefs = await litGet<{ key: string; value: LitReaderPrefs }>(
          'litKv',
          'reader_prefs'
        );
        if (alive && savedPrefs?.value) {
          setPrefs({ ...DEFAULT_PREFS, ...savedPrefs.value });
        }
        await refreshLibrary();
      } catch (err) {
        if (alive) {
          onToast(err instanceof Error ? err.message : 'Unable to load Literature Library');
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [refreshLibrary, onToast]);

  useEffect(() => {
    return subscribeLiteratureJobs((nextJobs, notification) => {
      setJobs(nextJobs);
      if (notification) {
        refreshLibrary();
        setJobAlert({ bookId: notification.job.bookId, message: notification.message });
        onToast(notification.message);
      }
    });
  }, [refreshLibrary, onToast]);

  const updatePrefs = async (patch: Partial<LitReaderPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    await litPut('litKv', { key: 'reader_prefs', value: next });
  };

  const activeText = useMemo(
    () => texts.find((t) => t.id === selectedTextId) || texts[0] || null,
    [texts, selectedTextId]
  );

  const activeBook = useMemo(
    () =>
      (activeText ? books.find((b) => b.id === activeText.bookId) : null) ||
      books.find((b) => b.id === selectedBookId) ||
      books[0] ||
      null,
    [books, activeText, selectedBookId]
  );

  const activeLines = useMemo(
    () => (activeText ? lines.filter((l) => l.textId === activeText.id) : []),
    [lines, activeText]
  );

  const activeParagraphs = useMemo(
    () => (activeText ? paragraphs.filter((p) => p.textId === activeText.id) : []),
    [paragraphs, activeText]
  );

  const activeVocab = useMemo(
    () => (activeText ? vocab.filter((v) => v.textId === activeText.id) : []),
    [vocab, activeText]
  );

  const allPoems = useMemo(() => texts.filter((t) => t.kind === 'poem'), [texts]);

  const savedVocabIds = useMemo(
    () => new Set(userWords.filter((w) => w.saved).map((w) => w.vocabId)),
    [userWords]
  );

  const flaggedReviewCount = useMemo(
    () => texts.filter((t) => t.status === 'needs_review').length,
    [texts]
  );

  const runningJobsCount = useMemo(
    () => jobs.filter((j) => j.status === 'running').length,
    [jobs]
  );

  const handleOpenText = (t: LitText) => {
    setSelectedTextId(t.id);
    setSelectedBookId(t.bookId);
    setActiveTab('reader');
  };

  const handleOpenReview = (bookId: string) => {
    setSelectedBookId(bookId);
    setActiveTab('review');
  };

  const clearTextChildRecords = async (textId: string) => {
    const [allLines, allParas, allVocab] = await Promise.all([
      litAll<LitLine>('litLines'),
      litAll<LitParagraph>('litParagraphs'),
      litAll<LitVocabEntry>('litVocab'),
    ]);
    await Promise.all([
      ...allLines.filter((l) => l.textId === textId).map((l) => litDel('litLines', l.id)),
      ...allParas.filter((p) => p.textId === textId).map((p) => litDel('litParagraphs', p.id)),
      ...allVocab.filter((v) => v.textId === textId).map((v) => litDel('litVocab', v.id)),
    ]);
  };

  const handleBulkCreateChapters = async (
    bookTitle: string,
    classLevel: LitClassLevel,
    items: Array<{ title: string; kind: 'poem' | 'story' }>
  ) => {
    const bookId = uid();
    const book: LitBook = {
      id: bookId,
      userId: 'local-student',
      title: bookTitle,
      classLevel,
      subject: 'English',
      board: 'CBSE',
      pageCount: items.length,
      sourceType: 'paste',
      addedAt: Date.now(),
    };
    await litPut('litBooks', book);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const rec: LitText = {
        id: uid(),
        bookId,
        kind: it.kind,
        title: it.title,
        author: 'Unknown Author',
        pageStart: i + 1,
        pageEnd: i + 1,
        confidence: 0.6,
        confidenceReasons: ['Created from contents outline — paste chapter text in Edit'],
        status: 'needs_review',
        rawText: `${it.title}\n\nPaste or scan the chapter text here, then tap Save & Re-run Novi AI.`,
        createdAt: Date.now() + i,
      };
      await litPut('litTexts', rec);
    }

    await refreshLibrary();
    setSelectedBookId(bookId);
    setActiveTab('review');
    onToast(`Added ${items.length} chapter outline(s) to Review`);
  };

  const handleUpdateTextMeta = async (
    text: LitText,
    patch: { title: string; author: string; kind: LitTextKind; rawText: string; rerunAi: boolean }
  ) => {
    const book = books.find((b) => b.id === text.bookId);
    const classLevel: LitClassLevel = book?.classLevel || 'Class 10';
    const structureChanged =
      patch.rerunAi || patch.kind !== text.kind || patch.rawText !== text.rawText;

    if (!structureChanged) {
      await litPut('litTexts', {
        ...text,
        title: patch.title,
        author: patch.author,
      });
      await refreshLibrary();
      onToast('Saved chapter details');
      return;
    }

    onToast('Re-analyzing with Novi AI...');
    await clearTextChildRecords(text.id);
    const res = await enrichAndSaveTextBlock({
      bookId: text.bookId,
      classLevel,
      existingTextId: text.id,
      block: {
        kind: patch.kind,
        title: patch.title,
        author: patch.author,
        pageStart: text.pageStart,
        pageEnd: text.pageEnd,
        confidence: 0.92,
        confidenceReasons: ['Edited and verified by user'],
        rawText: patch.rawText,
        sideNotes: text.sideNotes,
        boldWords: [],
        language: text.language || 'en',
      },
    });
    await refreshLibrary();
    if (res.aiError) {
      onToast(`Saved edits, but Novi AI returned: ${res.aiError}`);
    } else {
      onToast('Updated explanations & saved');
    }
  };

  const handleApproveText = async (text: LitText) => {
    await litPut('litTexts', { ...text, status: 'approved' });
    await refreshLibrary();
    onToast(`Approved "${text.title}"`);
  };

  const handleMergeTexts = async (first: LitText, second: LitText) => {
    const book = books.find((b) => b.id === first.bookId);
    const classLevel: LitClassLevel = book?.classLevel || 'Class 10';
    const combinedRaw = `${first.rawText.trim()}\n\n${second.rawText.trim()}`;

    onToast(`Merging "${first.title}" and "${second.title}"...`);
    await deleteLitTextCascade(second.id);
    await clearTextChildRecords(first.id);

    await enrichAndSaveTextBlock({
      bookId: first.bookId,
      classLevel,
      existingTextId: first.id,
      block: {
        kind: first.kind,
        title: first.title,
        author: first.author !== 'Unknown Author' ? first.author : second.author,
        pageStart: Math.min(first.pageStart, second.pageStart),
        pageEnd: Math.max(first.pageEnd, second.pageEnd),
        confidence: 0.9,
        confidenceReasons: ['Merged adjacent segments cleanly'],
        rawText: combinedRaw,
        sideNotes: [first.sideNotes, second.sideNotes].filter(Boolean).join('\n') || undefined,
        boldWords: [],
        language: first.language || 'en',
      },
    });
    await refreshLibrary();
    onToast(`Merged into "${first.title}"`);
  };

  const handleSplitText = async (text: LitText, splitIndex: number) => {
    const chunks = text.rawText
      .split(/\n\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (chunks.length < 2) return;

    const firstRaw = chunks.slice(0, splitIndex).join('\n\n');
    const secondRaw = chunks.slice(splitIndex).join('\n\n');
    if (!firstRaw || !secondRaw) return;

    const book = books.find((b) => b.id === text.bookId);
    const classLevel: LitClassLevel = book?.classLevel || 'Class 10';
    onToast(`Splitting "${text.title}" into two texts...`);

    await clearTextChildRecords(text.id);
    await enrichAndSaveTextBlock({
      bookId: text.bookId,
      classLevel,
      existingTextId: text.id,
      block: {
        kind: text.kind,
        title: `${text.title} (Part 1)`,
        author: text.author,
        pageStart: text.pageStart,
        pageEnd: text.pageEnd,
        confidence: 0.85,
        confidenceReasons: ['Split manually in Review'],
        rawText: firstRaw,
        boldWords: [],
        language: text.language || 'en',
      },
    });

    // Re-classify second part intelligently
    const guessedSecond = segmentPagesIntoTexts(
      [
        {
          pageNum: text.pageEnd,
          mainText: secondRaw,
          sideNotes: '',
          boldTerms: [],
          hasTextLayer: true,
          twoColumnDetected: false,
          language: text.language || 'en',
        },
      ],
      `${text.title} (Part 2)`
    )[0];

    await enrichAndSaveTextBlock({
      bookId: text.bookId,
      classLevel,
      block: guessedSecond || {
        kind: text.kind,
        title: `${text.title} (Part 2)`,
        author: text.author,
        pageStart: text.pageEnd,
        pageEnd: text.pageEnd,
        confidence: 0.72,
        confidenceReasons: ['Split manually in Review'],
        rawText: secondRaw,
        boldWords: [],
        language: text.language || 'en',
      },
    });

    await refreshLibrary();
    onToast('Split into two interactive items');
  };

  const handleDeleteText = async (textId: string) => {
    await deleteLitTextCascade(textId);
    await refreshLibrary();
    onToast('Removed item from book');
  };

  const handleDeleteBook = async (bookId: string) => {
    await deleteLitBookCascade(bookId);
    await refreshLibrary();
    onToast('Deleted book from Literature Library');
  };

  const handleAddToVocabBank = async (
    entry: LitVocabEntry,
    sourceTitle: string,
    cls: LitClassLevel
  ) => {
    const rec: LitUserWord = {
      id: `uw_${entry.id}`,
      userId: 'local-student',
      vocabId: entry.id,
      word: entry.word,
      lemma: entry.lemma,
      pos: entry.pos,
      meaning: entry.meaning,
      example: entry.example,
      synonyms: entry.synonyms,
      antonyms: entry.antonyms,
      sourceTextTitle: sourceTitle,
      classLevel: cls,
      ease: 2.5,
      box: 1,
      nextReview: Date.now(),
      saved: true,
    };
    await litPut('litUserWords', rec);
    await refreshLibrary();
    onToast(`Added "${entry.word}" to Vocabulary Bank`);
  };

  const handleReviewWord = async (
    word: LitUserWord,
    rating: 'again' | 'good' | 'easy'
  ) => {
    const now = Date.now();
    let nextBox = word.box;
    let nextEase = word.ease;
    let intervalMs = 10 * 60_000;

    if (rating === 'again') {
      nextBox = 1;
      nextEase = Math.max(1.3, word.ease - 0.2);
      intervalMs = 10 * 60_000;
    } else if (rating === 'good') {
      nextBox = Math.min(5, word.box + 1);
      intervalMs = Math.pow(2, Math.max(0, word.box - 1)) * 86_400_000;
    } else {
      nextBox = Math.min(5, word.box + 2);
      nextEase = word.ease + 0.15;
      intervalMs = 4 * Math.pow(2, Math.max(0, word.box - 1)) * 86_400_000;
    }

    await litPut('litUserWords', {
      ...word,
      box: nextBox,
      ease: nextEase,
      nextReview: now + intervalMs,
      lastReviewedAt: now,
    });
    await refreshLibrary();
  };

  const handleDeleteWord = async (id: string) => {
    await litDel('litUserWords', id);
    await refreshLibrary();
    onToast('Removed word from Vocabulary Bank');
  };

  const handleSaveNote = async (note: LitNote) => {
    await litPut('litNotes', note);
    await refreshLibrary();
  };

  const handleSaveQuiz = async (textId: string, quiz: LitQuizSet) => {
    const target = texts.find((t) => t.id === textId);
    if (!target) return;
    await litPut('litTexts', { ...target, quiz });
    await refreshLibrary();
  };

  const handleExportNotes = () => {
    const exportLines: string[] = [
      'SLATE LITERATURE LAB — STUDY NOTES EXPORT',
      `Exported: ${new Date().toLocaleString()}`,
      '',
    ];

    if (activeText) {
      exportLines.push(`== ACTIVE CHAPTER: ${activeText.title} (${activeText.author}) ==`);
      if (activeText.theme) exportLines.push(`Theme: ${activeText.theme}`);
      if (activeText.summary) exportLines.push(`Summary: ${activeText.summary}`);
      if (activeText.centralIdea) exportLines.push(`Central Idea: ${activeText.centralIdea}`);
      exportLines.push('');
    }

    if (notes.length > 0) {
      exportLines.push('== SAVED MARGIN NOTES & BOOKMARKS ==');
      notes.forEach((n) => {
        exportLines.push(`- [${n.targetLabel}] ${n.text}`);
      });
      exportLines.push('');
    }

    if (userWords.length > 0) {
      exportLines.push('== VOCABULARY BANK ==');
      userWords.forEach((w) => {
        exportLines.push(`- ${w.word} (${w.pos}): ${w.meaning} | e.g. "${w.example}"`);
      });
    }

    const blob = new Blob([exportLines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `slate-literature-notes.txt`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported Literature Notes & Vocabulary');
  };

  if (loading) {
    return (
      <div className="mx-auto flex max-w-6xl items-center justify-center py-20 text-sm text-[var(--mute)]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[var(--or)]" />
        Loading Literature Lab...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Top Module Navigation + Accessibility / Quality Controls */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-3 p-3">
        <nav aria-label="Literature Lab Sections" className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'library', label: 'My Library', Icon: Library },
              {
                id: 'upload',
                label: runningJobsCount > 0 ? `Upload (${runningJobsCount} active)` : 'Upload & Scan',
                Icon: FileUp,
              },
              {
                id: 'review',
                label: flaggedReviewCount > 0 ? `Review (${flaggedReviewCount})` : 'Review',
                Icon: CheckSquare,
              },
              { id: 'reader', label: 'Reader', Icon: BookOpen },
              {
                id: 'vocab',
                label: `Vocabulary (${userWords.length})`,
                Icon: BookMarked,
              },
              { id: 'quiz', label: 'Quiz & Summary', Icon: HelpCircle },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap transition ${
                  isActive
                    ? 'bg-[var(--or)] text-white'
                    : 'bg-[var(--card2)] text-[var(--ink)] hover:bg-[var(--inv)] hover:text-[var(--invt)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Quality / Reading Tools Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--card2)]">
            <button
              type="button"
              onClick={() => updatePrefs({ fontSize: Math.max(15, prefs.fontSize - 1) })}
              className="min-h-[36px] px-2.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--card)]"
              title="Decrease reading text size"
            >
              A-
            </button>
            <span className="px-1.5 text-[11px] font-medium text-[var(--mute)] tabular-nums">
              {prefs.fontSize}px
            </span>
            <button
              type="button"
              onClick={() => updatePrefs({ fontSize: Math.min(26, prefs.fontSize + 1) })}
              className="min-h-[36px] px-2.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--card)]"
              title="Increase reading text size"
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() => updatePrefs({ dyslexiaFont: !prefs.dyslexiaFont })}
            className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              prefs.dyslexiaFont ? 'slate-btn-or' : 'slate-btn'
            }`}
            title="Toggle dyslexia-friendly wide spacing sans font"
          >
            <Type className="h-3.5 w-3.5" />
            Dyslexia Font
          </button>

          <button
            type="button"
            onClick={() => updatePrefs({ lineFocus: !prefs.lineFocus })}
            className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              prefs.lineFocus ? 'slate-btn-or' : 'slate-btn'
            }`}
            title="Dim surrounding stanzas or paragraphs while reading"
          >
            <Eye className="h-3.5 w-3.5" />
            Focus Default
          </button>

          <button
            type="button"
            onClick={handleExportNotes}
            className="slate-btn flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[var(--or)]" />
            Export Notes
          </button>
        </div>
      </div>

      {/* Background Job Completion Notification Banner */}
      {jobAlert && (
        <div className="slate-subcard flex flex-wrap items-center justify-between gap-3 border-[var(--or)]/50 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-medium text-[var(--ink)]">
            <Bell className="h-4 w-4 shrink-0 text-[var(--or)]" />
            <span>{jobAlert.message}</span>
          </div>
          <div className="flex items-center gap-2">
            {jobAlert.bookId && (
              <button
                type="button"
                onClick={() => {
                  handleOpenReview(jobAlert.bookId!);
                  setJobAlert(null);
                }}
                className="slate-btn-or min-h-[34px] rounded-lg px-3 font-semibold"
              >
                Open in Review
              </button>
            )}
            <button
              type="button"
              onClick={() => setJobAlert(null)}
              className="slate-btn min-h-[34px] rounded-lg px-2.5 font-semibold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Active Tab View */}
      {activeTab === 'library' && (
        <LitLibraryView
          books={books}
          texts={texts}
          lines={lines}
          paragraphs={paragraphs}
          vocab={vocab}
          onGoUpload={(mode) => {
            setUploadInitialMode(mode);
            setActiveTab('upload');
          }}
          onOpenText={handleOpenText}
          onOpenReview={handleOpenReview}
          onBulkCreateChapters={handleBulkCreateChapters}
          onDeleteBook={handleDeleteBook}
          onToast={onToast}
        />
      )}

      {activeTab === 'upload' && (
        <LitUploadView
          key={uploadInitialMode}
          initialMode={uploadInitialMode}
          jobs={jobs}
          onRefreshLibrary={refreshLibrary}
          onOpenReview={handleOpenReview}
          onToast={onToast}
        />
      )}

      {activeTab === 'review' && (
        <LitReviewView
          books={books}
          selectedBookId={selectedBookId}
          onSelectBook={setSelectedBookId}
          texts={texts}
          onUpdateTextMeta={handleUpdateTextMeta}
          onApproveText={handleApproveText}
          onMergeTexts={handleMergeTexts}
          onSplitText={handleSplitText}
          onDeleteText={handleDeleteText}
          onOpenReader={handleOpenText}
        />
      )}

      {activeTab === 'reader' && (
        <>
          {!activeText ? (
            <div className="slate-card p-10 text-center text-sm text-[var(--mute)]">
              Select a poem or story from My Library to launch the interactive reader.
            </div>
          ) : activeText.kind === 'poem' ? (
            <LitPoetryReader
              text={activeText}
              classLevel={activeBook?.classLevel || 'Class 10'}
              lines={activeLines}
              allPoems={allPoems}
              notes={notes}
              prefs={prefs}
              onUpdateLines={(updated) => {
                const map = new Map(updated.map((l) => [l.id, l]));
                setLines((prev) => prev.map((l) => map.get(l.id) || l));
              }}
              onSaveNote={handleSaveNote}
              onOpenQuiz={() => setActiveTab('quiz')}
              onToast={onToast}
            />
          ) : (
            <LitStoryReader
              text={activeText}
              classLevel={activeBook?.classLevel || 'Class 10'}
              paragraphs={activeParagraphs}
              vocab={activeVocab}
              savedVocabIds={savedVocabIds}
              prefs={prefs}
              userWords={userWords}
              onUpdateVocab={(updated) => {
                const map = new Map(updated.map((v) => [v.id, v]));
                setVocab((prev) => prev.map((v) => map.get(v.id) || v));
              }}
              onAddToVocabBank={handleAddToVocabBank}
              onOpenQuiz={() => setActiveTab('quiz')}
              onToast={onToast}
            />
          )}
        </>
      )}

      {activeTab === 'vocab' && (
        <LitVocabBankView
          userWords={userWords}
          paragraphs={paragraphs}
          onReviewWord={handleReviewWord}
          onDeleteWord={handleDeleteWord}
        />
      )}

      {activeTab === 'quiz' && (
        <LitQuizView
          text={activeText}
          books={books}
          onSaveQuiz={handleSaveQuiz}
          onToast={onToast}
        />
      )}
    </div>
  );
};
