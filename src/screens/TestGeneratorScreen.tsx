import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  EyeOff,
  PenTool,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AppSettings,
  BookItem,
  Flashcard,
  PaperStyle,
  RouteEntry,
  Stroke,
} from '../types';
import {
  generateOfflineTestQuestions,
  type GeneratedTestQuestion,
  type QuestionDifficulty,
  type QuestionFormat,
} from '../ai/testQuestionGenerator';
import { dbAll, dbPut, uid } from '../db/studyDb';
import { StylusCanvas } from '../components/StylusCanvas';

interface TestGeneratorScreenProps {
  settings: AppSettings;
  onToggleFingerDraw: () => void;
  onNavigate?: (route: RouteEntry) => void;
  onToast: (msg: string) => void;
  onDataChange: () => void;
}

const STOP_WORDS = new Set([
  'the',
  'is',
  'are',
  'was',
  'were',
  'a',
  'an',
  'of',
  'in',
  'on',
  'to',
  'for',
  'and',
  'or',
  'with',
  'by',
  'that',
  'this',
  'it',
  'as',
  'at',
  'from',
]);

function checkTypedAnswerMatch(
  userInput: string,
  expectedAnswer: string,
  format: 'short' | 'numerical'
): boolean {
  const cleanUser = userInput.trim().toLowerCase();
  const cleanExp = expectedAnswer.trim().toLowerCase();
  if (!cleanUser || !cleanExp) return false;

  const compactUser = cleanUser.replace(/\s+/g, '');
  const compactExp = cleanExp.replace(/\s+/g, '');
  if (compactUser === compactExp) return true;

  if (format === 'numerical') {
    const expNums = cleanExp.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const userNums = cleanUser.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    if (expNums.length > 0 && userNums.length > 0) {
      if (expNums.length === 1) {
        const target = expNums[0];
        const tol = Math.max(0.05, Math.abs(target) * 0.02);
        return userNums.some((u) => Math.abs(u - target) <= tol);
      }
      const allMatched = expNums.every((target) => {
        const tol = Math.max(0.05, Math.abs(target) * 0.02);
        return userNums.some((u) => Math.abs(u - target) <= tol);
      });
      if (allMatched) return true;
    }
    if (compactUser.length >= 2 && compactExp.includes(compactUser)) {
      return true;
    }
    return false;
  }

  const stripPunct = (s: string) => s.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const uNorm = stripPunct(cleanUser);
  const eNorm = stripPunct(cleanExp);
  if (!uNorm || !eNorm) return false;
  if (uNorm === eNorm || (uNorm.length >= 4 && eNorm.includes(uNorm))) return true;

  const expWords = eNorm
    .split(' ')
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  if (expWords.length === 0) return uNorm === eNorm;

  const userWords = new Set(uNorm.split(' '));
  let hits = 0;
  for (const w of expWords) {
    if (userWords.has(w) || uNorm.includes(w)) hits++;
  }
  return hits / expWords.length >= 0.6;
}

function normKey(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 72);
}

export const TestGeneratorScreen: React.FC<TestGeneratorScreenProps> = ({
  settings,
  onToggleFingerDraw,
  onNavigate,
  onToast,
  onDataChange,
}) => {
  const [subjectId, setSubjectId] = useState<string>('all');
  const [focusedBookId, setFocusedBookId] = useState<string>('all');
  const [format, setFormat] = useState<QuestionFormat>('mixed');
  const [count, setCount] = useState<number>(5);
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('standard');
  const [topicHint, setTopicHint] = useState<string>('');

  const [textbooks, setTextbooks] = useState<BookItem[]>([]);
  const [questions, setQuestions] = useState<GeneratedTestQuestion[]>([]);
  const [engineLabel, setEngineLabel] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [appending, setAppending] = useState(false);

  const [selectedMcq, setSelectedMcq] = useState<Record<string, number>>({});
  const [typedAnswers, setTypedAnswers] = useState<Record<string, string>>({});
  const [checkedTyped, setCheckedTyped] = useState<Record<string, boolean | null>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedAll, setCopiedAll] = useState(false);

  const [showScratchpad, setShowScratchpad] = useState(false);
  const [scratchStrokes, setScratchStrokes] = useState<Stroke[]>([]);
  const [scratchPaper, setScratchPaper] = useState<PaperStyle>('grid');

  // Custom question builder state
  const [showCustomBuilder, setShowCustomBuilder] = useState(false);
  const [customFormat, setCustomFormat] = useState<'mcq' | 'short' | 'numerical'>('mcq');
  const [customSubjectId, setCustomSubjectId] = useState<string>(
    settings.subjects[0]?.id || 'phy'
  );
  const [customQuestion, setCustomQuestion] = useState('');
  const [customOptions, setCustomOptions] = useState<[string, string, string, string]>([
    '',
    '',
    '',
    '',
  ]);
  const [customCorrectIdx, setCustomCorrectIdx] = useState<number>(0);
  const [customAnswer, setCustomAnswer] = useState('');
  const [customExplanation, setCustomExplanation] = useState('');

  useEffect(() => {
    dbAll<BookItem>('books').then((allBooks) => {
      setTextbooks(allBooks.filter((b) => b.kind === 'textbook'));
    });
  }, []);

  useEffect(() => {
    if (subjectId !== 'all') {
      setCustomSubjectId(subjectId);
    }
  }, [subjectId]);

  const handleGenerate = async () => {
    if (generating || appending) return;
    setGenerating(true);
    try {
      const res = await generateOfflineTestQuestions({
        subjectFilterId: subjectId,
        focusedBookId,
        topicHint,
        format,
        count,
        difficulty,
        subjects: settings.subjects,
      });
      setQuestions(res.questions);
      setEngineLabel(res.engineLabel);
      setSelectedMcq({});
      setTypedAnswers({});
      setCheckedTyped({});
      setRevealedIds({});
      if (res.questions.length === 0) {
        onToast('Add notes, textbooks, or flashcards to generate custom questions');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to generate test questions.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAppendMore = async (addCount: number) => {
    if (generating || appending) return;
    setAppending(true);
    try {
      const existingList = questions.map((q) => q.question);
      const res = await generateOfflineTestQuestions({
        subjectFilterId: subjectId,
        focusedBookId,
        topicHint,
        format,
        count: addCount,
        difficulty,
        subjects: settings.subjects,
        excludeQuestions: existingList,
      });
      const existingKeys = new Set(questions.map((q) => normKey(q.question)));
      const fresh = res.questions.filter((q) => !existingKeys.has(normKey(q.question)));
      if (fresh.length === 0) {
        onToast('No extra unique questions found for this filter — try "All Subjects" or add your own');
        return;
      }
      setQuestions((prev) => [...prev, ...fresh]);
      if (!engineLabel) setEngineLabel(res.engineLabel);
      onToast(`Added ${fresh.length} more question${fresh.length === 1 ? '' : 's'}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to append additional questions.');
    } finally {
      setAppending(false);
    }
  };

  const handleAddCustomQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const qText = customQuestion.trim();
    if (!qText) {
      onToast('Enter the question text first');
      return;
    }

    let finalOptions: string[] | undefined;
    let finalCorrectIdx: number | undefined;
    let finalAnswer = customAnswer.trim();

    if (customFormat === 'mcq') {
      const cleanOpts = customOptions.map((o) => o.trim());
      if (cleanOpts.filter(Boolean).length < 2) {
        onToast('Provide at least 2 answer options for an MCQ');
        return;
      }
      const mappedOpts: string[] = [];
      let remappedCorrect = 0;
      cleanOpts.forEach((opt, i) => {
        if (opt) {
          if (i === customCorrectIdx) remappedCorrect = mappedOpts.length;
          mappedOpts.push(opt);
        }
      });
      finalOptions = mappedOpts;
      finalCorrectIdx = remappedCorrect;
      if (!finalAnswer) {
        finalAnswer = mappedOpts[remappedCorrect] || mappedOpts[0];
      }
    } else if (!finalAnswer) {
      onToast('Enter the expected answer');
      return;
    }

    const newQ: GeneratedTestQuestion = {
      id: `custom-${uid()}`,
      format: customFormat,
      subjectId: customSubjectId || settings.subjects[0]?.id || 'phy',
      question: qText,
      options: finalOptions,
      correctIndex: finalCorrectIdx,
      answer: finalAnswer,
      explanation: customExplanation.trim() || `Answer: ${finalAnswer}`,
      sourceLabel: 'Custom Question',
    };

    setQuestions((prev) => [...prev, newQ]);
    if (!engineLabel) setEngineLabel('Custom & Study Test Builder');
    setCustomQuestion('');
    setCustomOptions(['', '', '', '']);
    setCustomCorrectIdx(0);
    setCustomAnswer('');
    setCustomExplanation('');
    onToast('Custom question added to test');
  };

  const handleRemoveQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    setSelectedMcq((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setTypedAnswers((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setCheckedTyped((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setRevealedIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleCheckTyped = (q: GeneratedTestQuestion) => {
    const val = (typedAnswers[q.id] || '').trim();
    if (!val) {
      onToast('Type an answer first to check it');
      return;
    }
    const fmt = q.format === 'numerical' ? 'numerical' : 'short';
    const ok = checkTypedAnswerMatch(val, q.answer, fmt);
    setCheckedTyped((prev) => ({ ...prev, [q.id]: ok }));
    setRevealedIds((prev) => ({ ...prev, [q.id]: true }));
  };

  const handleAskNovi = (q: GeneratedTestQuestion) => {
    if (!onNavigate) return;
    const subj = settings.subjects.find((s) => s.id === q.subjectId);
    const optLine = q.options?.length
      ? `\nOptions: ${q.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join(' | ')}`
      : '';
    onNavigate({
      name: 'ai',
      title: 'Novi AI',
      subject: subj,
      initialPrompt: `Explain this question step by step, why the answer is "${q.answer}", and any common mistakes to avoid:\n${q.question}${optLine}`,
    });
  };

  const toggleRevealAll = () => {
    if (questions.length === 0) return;
    const allOpen = questions.every((q) => revealedIds[q.id]);
    if (allOpen) {
      setRevealedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const q of questions) next[q.id] = true;
      setRevealedIds(next);
    }
  };

  const saveQuestionAsFlashcard = async (q: GeneratedTestQuestion) => {
    const fc: Flashcard = {
      id: uid(),
      subjectId: q.subjectId || settings.subjects[0]?.id || 'phy',
      front: q.question,
      back: `${q.answer}${q.explanation && q.explanation !== q.answer ? `\n\n${q.explanation}` : ''}`,
      box: 1,
      nextReview: Date.now(),
      createdAt: Date.now(),
    };
    await dbPut('flashcards', fc);
    onDataChange();
    onToast('Question saved to Flashcards');
  };

  const copyAllQuestions = async () => {
    if (questions.length === 0) return;
    const lines = questions.map((q, idx) => {
      const parts = [`Q${idx + 1}. ${q.question}`];
      if (q.options?.length) {
        q.options.forEach((opt, i) => {
          parts.push(`   ${String.fromCharCode(65 + i)}) ${opt}`);
        });
      }
      parts.push(`Answer: ${q.answer}`);
      if (q.explanation) parts.push(`Explanation: ${q.explanation}`);
      return parts.join('\n');
    });
    try {
      await navigator.clipboard?.writeText(lines.join('\n\n'));
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1600);
      onToast('Practice test copied');
    } catch {
      onToast('Could not copy automatically');
    }
  };

  const mcqQuestions = questions.filter((q) => q.format === 'mcq' && q.options?.length);
  const answeredMcqs = mcqQuestions.filter((q) => selectedMcq[q.id] !== undefined);
  const correctMcqs = answeredMcqs.filter((q) => selectedMcq[q.id] === q.correctIndex);

  const typedQuestions = questions.filter((q) => q.format !== 'mcq' || !q.options?.length);
  const checkedTypedItems = typedQuestions.filter(
    (q) => checkedTyped[q.id] !== undefined && checkedTyped[q.id] !== null
  );
  const correctTypedItems = checkedTypedItems.filter((q) => checkedTyped[q.id] === true);

  const totalAttempted = answeredMcqs.length + checkedTypedItems.length;
  const totalCorrect = correctMcqs.length + correctTypedItems.length;

  const activeSubtitle = '100% Offline · Notebooks, Textbooks & Flashcards';

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 pb-8">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--inv)] text-[var(--or)]">
            <ClipboardCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-serif-display text-xl italic leading-none text-[var(--ink)]">
              Test Question Generator
            </h2>
            <p className="mt-0.5 text-xs text-[var(--mute)]">{activeSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCustomBuilder((v) => !v)}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap transition ${
              showCustomBuilder ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Custom Question
          </button>

          <button
            type="button"
            onClick={() => setShowScratchpad((v) => !v)}
            className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap transition ${
              showScratchpad ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Scratchpad
          </button>
        </div>
      </div>

      {/* Generator Controls Card */}
      <div className="slate-card space-y-3 p-4">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--mute)]">Subject</span>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="slate-input min-h-[40px] w-full bg-[var(--card2)] px-2.5 text-xs font-medium text-[var(--ink)]"
            >
              <option value="all">All Subjects</option>
              {settings.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--mute)]">Question Format</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as QuestionFormat)}
              className="slate-input min-h-[40px] w-full bg-[var(--card2)] px-2.5 text-xs font-medium text-[var(--ink)]"
            >
              <option value="mixed">Mixed (MCQ, Short &amp; Numerical)</option>
              <option value="mcq">Multiple Choice (MCQ)</option>
              <option value="short">Short Answer</option>
              <option value="numerical">Numerical Problems</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--mute)]">Questions</span>
            <select
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="slate-input min-h-[40px] w-full bg-[var(--card2)] px-2.5 text-xs font-medium text-[var(--ink)]"
            >
              <option value={3}>3 Questions</option>
              <option value={5}>5 Questions</option>
              <option value={8}>8 Questions</option>
              <option value={10}>10 Questions</option>
              <option value={15}>15 Questions</option>
              <option value={20}>20 Questions</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--mute)]">Difficulty</span>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
              className="slate-input min-h-[40px] w-full bg-[var(--card2)] px-2.5 text-xs font-medium text-[var(--ink)]"
            >
              <option value="standard">Standard Review</option>
              <option value="hard">Exam Hard</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {textbooks.length > 0 && (
            <select
              aria-label="Filter by textbook"
              value={focusedBookId}
              onChange={(e) => setFocusedBookId(e.target.value)}
              className="slate-input min-h-[44px] max-w-[200px] bg-[var(--card2)] px-3 text-xs font-medium text-[var(--ink)]"
            >
              <option value="all">All Textbooks ({textbooks.length})</option>
              {textbooks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          )}

          <input
            type="text"
            value={topicHint}
            onChange={(e) => setTopicHint(e.target.value)}
            placeholder="Optional topic or chapter (e.g. Optics, Mole concept, Quadratics)..."
            className="slate-input min-h-[44px] flex-1 bg-[var(--card2)] px-3.5 text-sm text-[var(--ink)]"
          />

          <button
            type="button"
            disabled={generating || appending}
            onClick={handleGenerate}
            className="slate-btn-or flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-semibold whitespace-nowrap disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {generating ? 'Generating...' : 'Generate Test'}
          </button>
        </div>
      </div>

      {/* Custom Question Builder Drawer */}
      {showCustomBuilder && (
        <form onSubmit={handleAddCustomQuestion} className="slate-card space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              Add Custom Question to Test
            </h3>
            <button
              type="button"
              onClick={() => setShowCustomBuilder(false)}
              className="slate-btn flex h-8 w-8 items-center justify-center rounded-lg"
              aria-label="Close custom question builder"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--mute)]">Format</span>
              <select
                value={customFormat}
                onChange={(e) =>
                  setCustomFormat(e.target.value as 'mcq' | 'short' | 'numerical')
                }
                className="slate-input min-h-[38px] w-full bg-[var(--card2)] px-2.5 text-xs font-medium text-[var(--ink)]"
              >
                <option value="mcq">Multiple Choice (MCQ)</option>
                <option value="short">Short Answer</option>
                <option value="numerical">Numerical</option>
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--mute)]">Subject</span>
              <select
                value={customSubjectId}
                onChange={(e) => setCustomSubjectId(e.target.value)}
                className="slate-input min-h-[38px] w-full bg-[var(--card2)] px-2.5 text-xs font-medium text-[var(--ink)]"
              >
                {settings.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--mute)]">Question</span>
            <textarea
              rows={2}
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              placeholder="Write your question or problem statement..."
              className="slate-input w-full bg-[var(--card2)] p-2.5 text-sm text-[var(--ink)]"
            />
          </label>

          {customFormat === 'mcq' ? (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--mute)]">
                Options (click A/B/C/D to mark the correct answer)
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {customOptions.map((optVal, i) => {
                  const isCorrect = customCorrectIdx === i;
                  return (
                    <div key={i} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCustomCorrectIdx(i)}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition ${
                          isCorrect
                            ? 'border border-emerald-500 bg-emerald-500/20 text-emerald-600'
                            : 'slate-btn text-[var(--mute)]'
                        }`}
                        title={`Mark option ${String.fromCharCode(65 + i)} as correct`}
                      >
                        {String.fromCharCode(65 + i)}
                      </button>
                      <input
                        type="text"
                        value={optVal}
                        onChange={(e) => {
                          const next: [string, string, string, string] = [...customOptions] as [
                            string,
                            string,
                            string,
                            string,
                          ];
                          next[i] = e.target.value;
                          setCustomOptions(next);
                        }}
                        placeholder={`Option ${String.fromCharCode(65 + i)}${i < 2 ? ' (required)' : ' (optional)'}`}
                        className="slate-input min-h-[36px] flex-1 bg-[var(--card2)] px-2.5 text-xs text-[var(--ink)]"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[var(--mute)]">Correct Answer</span>
              <input
                type="text"
                value={customAnswer}
                onChange={(e) => setCustomAnswer(e.target.value)}
                placeholder={
                  customFormat === 'numerical'
                    ? 'e.g. 24 N or 12.5 m/s'
                    : 'Expected answer key...'
                }
                className="slate-input min-h-[38px] w-full bg-[var(--card2)] px-3 text-sm text-[var(--ink)]"
              />
            </label>
          )}

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[var(--mute)]">Explanation (optional)</span>
            <input
              type="text"
              value={customExplanation}
              onChange={(e) => setCustomExplanation(e.target.value)}
              placeholder="Formula, key reason, or working steps..."
              className="slate-input min-h-[38px] w-full bg-[var(--card2)] px-3 text-xs text-[var(--ink)]"
            />
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCustomBuilder(false)}
              className="slate-btn min-h-[36px] rounded-xl px-3.5 text-xs font-medium"
            >
              Done
            </button>
            <button
              type="submit"
              className="slate-btn-or flex min-h-[36px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Question
            </button>
          </div>
        </form>
      )}

      {/* Optional Stylus Rough Scratchpad */}
      {showScratchpad && (
        <div className="slate-card p-3">
          <StylusCanvas
            strokes={scratchStrokes}
            paper={scratchPaper}
            fingerDraw={!!settings.fingerDraw}
            onToggleFingerDraw={onToggleFingerDraw}
            onChangeStrokes={setScratchStrokes}
            onChangePaper={setScratchPaper}
            onToast={onToast}
          />
        </div>
      )}

      {/* Results Header Bar */}
      {questions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="text-xs text-[var(--mute)] tabular-nums">
            <span>
              {questions.length} questions · {engineLabel}
            </span>
            {totalAttempted > 0 && (
              <span className="ml-2 font-semibold text-[var(--ink)]">
                · Score: {totalCorrect} / {totalAttempted} checked
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={generating || appending}
              onClick={() => handleAppendMore(3)}
              className="slate-btn-or flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {appending ? 'Adding...' : 'Add 3 More'}
            </button>

            <button
              type="button"
              disabled={generating || appending}
              onClick={() => handleAppendMore(5)}
              className="slate-btn flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--or)]" />
              Add 5 More
            </button>

            <button
              type="button"
              onClick={toggleRevealAll}
              className="slate-btn flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
            >
              {questions.every((q) => revealedIds[q.id]) ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Hide All Answers
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Reveal All Answers
                </>
              )}
            </button>

            <button
              type="button"
              onClick={copyAllQuestions}
              className="slate-btn flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
            >
              {copiedAll ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedAll ? 'Copied' : 'Copy Test'}
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedMcq({});
                setTypedAnswers({});
                setCheckedTyped({});
                setRevealedIds({});
              }}
              className="slate-btn flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Attempt
            </button>
          </div>
        </div>
      )}

      {/* Question Cards */}
      {questions.length === 0 ? (
        <div className="slate-card p-8 text-center">
          <p className="text-sm font-medium text-[var(--ink)]">
            Generate practice tests from your Notebooks, Textbooks, and Flashcards.
          </p>
          <p className="mt-1 text-xs text-[var(--mute)]">
            Pick up to 20 questions above and tap <strong>Generate Test</strong>, or click{' '}
            <strong>Custom Question</strong> to add your own instantly offline.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q, idx) => {
            const chosen = selectedMcq[q.id];
            const isRevealed = Boolean(revealedIds[q.id]);
            const typedVal = typedAnswers[q.id] || '';
            const typedResult = checkedTyped[q.id];
            const isMcq = Boolean(q.options && q.options.length > 0);
            const subjName =
              settings.subjects.find((s) => s.id === q.subjectId)?.name || 'Study';

            return (
              <div key={q.id} className="slate-card space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--mute)]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--ink)] tabular-nums">
                      Q{idx + 1}
                    </span>
                    <span className="rounded-md border border-[var(--line)] bg-[var(--card2)] px-2 py-0.5 text-[11px] font-medium">
                      {q.format === 'mcq'
                        ? 'MCQ'
                        : q.format === 'numerical'
                          ? 'Numerical'
                          : 'Short Answer'}
                    </span>
                    <span>{subjName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="max-w-[240px] truncate text-[11px]">
                      {q.sourceLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(q.id)}
                      className="rounded-lg p-1 text-[var(--mute)] transition hover:bg-[var(--card2)] hover:text-[var(--danger)]"
                      title="Remove question"
                      aria-label={`Remove question ${idx + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-[15px] font-medium leading-relaxed text-[var(--ink)]">
                  {q.question}
                </div>

                {isMcq && q.options ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isChosen = chosen === optIdx;
                      const isRight = q.correctIndex === optIdx;
                      const showResult = chosen !== undefined || isRevealed;

                      let btnStyle = 'slate-btn text-[var(--ink)]';
                      if (showResult && isRight) {
                        btnStyle =
                          'border border-emerald-500/60 bg-emerald-500/12 text-[var(--ink)]';
                      } else if (isChosen && !isRight) {
                        btnStyle =
                          'border border-[var(--danger)] bg-[var(--danger-bg)] text-[var(--ink)]';
                      } else if (isChosen) {
                        btnStyle = 'slate-btn-inv';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() =>
                            setSelectedMcq((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left text-xs font-medium transition ${btnStyle}`}
                        >
                          <span>
                            <strong className="mr-1.5 font-mono">
                              {String.fromCharCode(65 + optIdx)})
                            </strong>
                            {opt}
                          </span>
                          {showResult && isRight && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                          )}
                          {isChosen && !isRight && (
                            <XCircle className="h-4 w-4 shrink-0 text-[var(--danger)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={typedVal}
                      onChange={(e) => {
                        const v = e.target.value;
                        setTypedAnswers((prev) => ({ ...prev, [q.id]: v }));
                        if (typedResult !== undefined) {
                          setCheckedTyped((prev) => ({ ...prev, [q.id]: null }));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCheckTyped(q);
                        }
                      }}
                      placeholder={
                        q.format === 'numerical'
                          ? 'Type numerical answer & unit...'
                          : 'Type your short answer...'
                      }
                      className={`slate-input min-h-[40px] flex-1 bg-[var(--card2)] px-3 text-sm text-[var(--ink)] ${
                        typedResult === true
                          ? 'border-emerald-500/70'
                          : typedResult === false
                            ? 'border-[var(--danger)]'
                            : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => handleCheckTyped(q)}
                      className="slate-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5 text-[var(--or)]" />
                      Check Answer
                    </button>
                    {typedResult === true && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" />
                        Correct
                      </span>
                    )}
                    {typedResult === false && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--danger)]">
                        <XCircle className="h-4 w-4" />
                        Review Answer
                      </span>
                    )}
                  </div>
                )}

                {isRevealed && (
                  <div className="slate-subcard space-y-1.5 p-3 text-sm">
                    <div className="font-semibold text-[var(--ink)]">
                      Answer: <span className="font-normal">{q.answer}</span>
                    </div>
                    {q.explanation && q.explanation !== q.answer && (
                      <div className="text-xs leading-relaxed text-[var(--mute)]">
                        {q.explanation}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                    className="slate-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
                  >
                    {isRevealed ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide Answer
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5 text-[var(--or)]" />
                        Show Answer
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => saveQuestionAsFlashcard(q)}
                    className="slate-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5 text-[var(--or)]" />
                    Save Flashcard
                  </button>

                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => handleAskNovi(q)}
                      className="slate-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
                    >
                      <Bot className="h-3.5 w-3.5 text-[var(--or)]" />
                      Ask Novi AI
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Bottom Append Bar */}
          <div className="slate-card flex flex-wrap items-center justify-between gap-2 p-3.5">
            <span className="text-xs font-medium text-[var(--mute)]">
              Want a longer practice set? Append fresh questions without losing your answers.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={generating || appending}
                onClick={() => handleAppendMore(3)}
                className="slate-btn-or flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {appending ? 'Adding...' : 'Add 3 More'}
              </button>
              <button
                type="button"
                disabled={generating || appending}
                onClick={() => handleAppendMore(5)}
                className="slate-btn flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--or)]" />
                Add 5 More
              </button>
              <button
                type="button"
                onClick={() => setShowCustomBuilder(true)}
                className="slate-btn flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Custom Question
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
