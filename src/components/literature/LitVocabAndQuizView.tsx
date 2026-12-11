import React, { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import { apiGenerateQuiz, apiGradeAnswer, speakLiteratureText } from '../../literature/apiClient';
import { IDIOMS_AND_FAMILIES } from '../../literature/glossary';
import type { GradeAnswerApiResponse } from '../../literature/apiClient';
import type {
  LitBook,
  LitClassLevel,
  LitParagraph,
  LitQuizSet,
  LitText,
  LitUserWord,
} from '../../types/literature';

interface LitVocabBankProps {
  userWords: LitUserWord[];
  paragraphs: LitParagraph[];
  onReviewWord: (word: LitUserWord, rating: 'again' | 'good' | 'easy') => Promise<void>;
  onDeleteWord: (id: string) => Promise<void>;
}

export const LitVocabBankView: React.FC<LitVocabBankProps> = ({
  userWords,
  paragraphs,
  onReviewWord,
  onDeleteWord,
}) => {
  const [tab, setTab] = useState<'list' | 'flashcards' | 'fill' | 'idioms'>('list');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Fill-in-the-blank answers state
  const [fillAnswers, setFillAnswers] = useState<Record<string, string>>({});
  const [fillChecked, setFillChecked] = useState<Record<string, boolean>>({});

  const dueWords = useMemo(
    () => userWords.filter((w) => w.nextReview <= Date.now()),
    [userWords]
  );

  // Deterministic Word of the Day rotated by calendar date
  const wordOfDay = useMemo(() => {
    if (userWords.length === 0) return null;
    const dayIdx = Math.floor(Date.now() / 86_400_000) % userWords.length;
    return userWords[dayIdx];
  }, [userWords]);

  const deck = dueWords.length > 0 ? dueWords : userWords;
  const activeCard = deck[cardIdx % Math.max(1, deck.length)] || null;

  // Build fill-in-the-blank items straight from the student's own saved stories/examples
  const fillItems = useMemo(() => {
    return userWords.slice(0, 6).map((w) => {
      const rx = new RegExp(`\\b${w.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      const matchedPara = paragraphs.find((p) => rx.test(p.text));
      const baseSentence = matchedPara
        ? matchedPara.text.split(/(?<=[.!?])\s+/).find((s) => rx.test(s)) || w.example
        : w.example;
      const blanked = baseSentence.replace(rx, '________');
      return { word: w, prompt: blanked };
    });
  }, [userWords, paragraphs]);

  return (
    <div className="space-y-5">
      {/* Word of the Day */}
      {wordOfDay && (
        <div className="slate-card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[var(--or)]">
              Word of the Day · {wordOfDay.pos} · {wordOfDay.sourceTextTitle}
            </div>
            <div className="flex items-baseline gap-3">
              <h2 className="font-serif-display text-2xl italic text-[var(--ink)]">
                {wordOfDay.word}
              </h2>
              <span className="text-sm text-[var(--mute)]">{wordOfDay.meaning}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => speakLiteratureText(wordOfDay.word, 'en')}
            className="slate-btn flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
          >
            <Volume2 className="h-4 w-4 text-[var(--or)]" />
            Pronounce
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-2 p-3">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'list', label: `Saved Words (${userWords.length})` },
              { id: 'flashcards', label: `Flashcards (${dueWords.length} due)` },
              { id: 'fill', label: 'Fill in the Blank' },
              { id: 'idioms', label: 'Idioms & Word Families' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[var(--inv)] text-[var(--invt)]'
                  : 'text-[var(--mute)] hover:text-[var(--ink)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'list' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {userWords.length === 0 ? (
            <div className="slate-card p-8 text-center text-sm text-[var(--mute)] sm:col-span-2">
              No saved words yet. Open a story, tap any orange word, and press &ldquo;Add to Vocabulary Bank&rdquo;.
            </div>
          ) : (
            userWords.map((w) => (
              <div key={w.id} className="slate-card flex flex-col justify-between gap-3 p-4">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-serif text-lg font-bold text-[var(--ink)]">{w.word}</span>
                      <span className="ml-2 font-mono text-xs text-[var(--or)]">{w.pos}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => speakLiteratureText(w.word, 'en')}
                        className="slate-btn flex h-8 w-8 items-center justify-center rounded-lg"
                        aria-label={`Pronounce ${w.word}`}
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[var(--or)]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteWord(w.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--danger-bg)] text-[var(--danger)]"
                        aria-label={`Remove ${w.word}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ink)]">{w.meaning}</p>
                  <p className="text-[11px] italic text-[var(--mute)]">&ldquo;{w.example}&rdquo;</p>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--line)] pt-2 text-[11px] text-[var(--mute)] tabular-nums">
                  <span>{w.sourceTextTitle}</span>
                  <span>Box {w.box} · {w.nextReview <= Date.now() ? 'Due now' : 'Scheduled'}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'flashcards' && (
        <div className="mx-auto max-w-xl">
          {!activeCard ? (
            <div className="slate-card p-10 text-center text-sm text-[var(--mute)]">
              Save words from your stories to practice spaced-repetition flashcards.
            </div>
          ) : (
            <div className="slate-card space-y-5 p-6 text-center">
              <div className="text-xs font-medium text-[var(--mute)] tabular-nums">
                Card {(cardIdx % deck.length) + 1} of {deck.length} · Box {activeCard.box}
              </div>

              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                className="slate-subcard flex min-h-[210px] w-full flex-col items-center justify-center gap-2 p-6 transition hover:border-[var(--or)]"
              >
                {!flipped ? (
                  <>
                    <div className="font-serif-display text-3xl italic text-[var(--ink)]">
                      {activeCard.word}
                    </div>
                    <div className="font-mono text-xs text-[var(--or)]">{activeCard.pos}</div>
                    <div className="mt-2 text-xs text-[var(--mute)]">Tap card to reveal meaning</div>
                  </>
                ) : (
                  <>
                    <div className="text-base font-semibold text-[var(--ink)]">
                      {activeCard.meaning}
                    </div>
                    <div className="text-xs italic text-[var(--mute)]">
                      &ldquo;{activeCard.example}&rdquo;
                    </div>
                    {activeCard.synonyms.length > 0 && (
                      <div className="mt-1 text-xs text-[var(--or)]">
                        Synonyms: {activeCard.synonyms.join(', ')}
                      </div>
                    )}
                  </>
                )}
              </button>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onReviewWord(activeCard, 'again');
                    setFlipped(false);
                    setCardIdx((i) => i + 1);
                  }}
                  className="slate-btn min-h-[40px] rounded-xl px-4 text-xs font-semibold text-[var(--danger)]"
                >
                  Again (10m)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onReviewWord(activeCard, 'good');
                    setFlipped(false);
                    setCardIdx((i) => i + 1);
                  }}
                  className="slate-btn-inv min-h-[40px] rounded-xl px-5 text-xs font-semibold"
                >
                  Good (1d)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onReviewWord(activeCard, 'easy');
                    setFlipped(false);
                    setCardIdx((i) => i + 1);
                  }}
                  className="slate-btn-or min-h-[40px] rounded-xl px-4 text-xs font-semibold"
                >
                  Easy (4d)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'fill' && (
        <div className="space-y-3">
          {fillItems.length === 0 ? (
            <div className="slate-card p-8 text-center text-sm text-[var(--mute)]">
              Save story words first to generate fill-in-the-blank sentences from your own texts.
            </div>
          ) : (
            fillItems.map(({ word, prompt }) => {
              const userVal = fillAnswers[word.id] || '';
              const checked = fillChecked[word.id];
              const isCorrect =
                userVal.trim().toLowerCase() === word.word.toLowerCase() ||
                userVal.trim().toLowerCase() === word.lemma.toLowerCase();
              return (
                <div key={word.id} className="slate-card space-y-2.5 p-4 text-sm">
                  <div className="text-xs font-medium text-[var(--mute)]">
                    Hint: {word.meaning} ({word.pos})
                  </div>
                  <p className="font-serif leading-relaxed text-[var(--ink)]">{prompt}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={userVal}
                      onChange={(e) =>
                        setFillAnswers((prev) => ({ ...prev, [word.id]: e.target.value }))
                      }
                      placeholder="Type the missing word..."
                      className="slate-input min-h-[38px] flex-1 px-3 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFillChecked((prev) => ({ ...prev, [word.id]: true }))
                      }
                      className="slate-btn-inv min-h-[38px] rounded-xl px-4 text-xs font-semibold"
                    >
                      Check
                    </button>
                  </div>
                  {checked && (
                    <div
                      className={`text-xs font-semibold ${
                        isCorrect ? 'text-[var(--ok)]' : 'text-[var(--danger)]'
                      }`}
                    >
                      {isCorrect
                        ? `Correct! "${word.word}" matches the text.`
                        : `Expected "${word.word}".`}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'idioms' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {IDIOMS_AND_FAMILIES.map((it) => (
            <div key={it.phrase} className="slate-card space-y-1.5 p-4 text-xs">
              <div className="text-sm font-bold text-[var(--or)]">{it.phrase}</div>
              <p className="text-[var(--ink)]">{it.meaning}</p>
              <p className="italic text-[var(--mute)]">&ldquo;{it.example}&rdquo;</p>
              {it.wordFamily && (
                <div className="pt-1 text-[11px] text-[var(--mute)]">
                  Word family: {it.wordFamily.join(' · ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface LitQuizViewProps {
  text: LitText | null;
  books: LitBook[];
  onSaveQuiz: (textId: string, quiz: LitQuizSet) => Promise<void>;
  onToast: (msg: string) => void;
}

export const LitQuizView: React.FC<LitQuizViewProps> = ({
  text,
  books,
  onSaveQuiz,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'summary' | 'mcq' | 'written' | 'paper'>('mcq');
  const [mcqPicked, setMcqPicked] = useState<Record<number, number>>({});
  const [writtenDrafts, setWrittenDrafts] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, GradeAnswerApiResponse>>({});
  const [gradingKey, setGradingKey] = useState<string | null>(null);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  if (!text) {
    return (
      <div className="slate-card p-10 text-center text-sm text-[var(--mute)]">
        Open any poem or story from My Library first to view its chapter quiz and summary.
      </div>
    );
  }

  const book = books.find((b) => b.id === text.bookId);
  const cls: LitClassLevel = book?.classLevel || 'Class 10';
  const quiz = text.quiz;

  const handleGenerateFreshQuiz = async () => {
    setGeneratingQuiz(true);
    try {
      const generated = await apiGenerateQuiz({
        title: text.title,
        kind: text.kind,
        classLevel: cls,
        text: text.rawText,
      });
      await onSaveQuiz(text.id, generated);
      setMcqPicked({});
      onToast('Generated new board-style questions with Novi AI');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to generate quiz');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleGradeWritten = async (
    key: string,
    question: string,
    modelAnswer: string,
    maxMarks: number
  ) => {
    const draft = writtenDrafts[key] || '';
    if (!draft.trim()) {
      onToast('Write your answer first before marking.');
      return;
    }
    setGradingKey(key);
    try {
      const res = await apiGradeAnswer({
        classLevel: cls,
        question,
        modelAnswer,
        studentAnswer: draft,
        maxMarks,
      });
      setGrades((prev) => ({ ...prev, [key]: res }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to mark answer');
    } finally {
      setGradingKey(null);
    }
  };

  const allWritten = [
    ...(quiz?.shortAnswers || []).map((q, i) => ({ ...q, key: `short-${i}`, typeLabel: 'Short Answer' })),
    ...(quiz?.longAnswers || []).map((q, i) => ({ ...q, key: `long-${i}`, typeLabel: 'Long Answer' })),
  ];

  return (
    <div className="space-y-4">
      <div className="slate-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="text-xs font-medium text-[var(--mute)]">
            {text.title} · {cls}
          </div>
          <h2 className="font-serif-display text-xl italic text-[var(--ink)]">
            Quiz, Marking &amp; Chapter Summary
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'mcq', label: 'MCQs' },
                { id: 'written', label: 'Written Practice' },
                { id: 'summary', label: 'Theme & Central Idea' },
                { id: 'paper', label: 'Board Paper' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                  subTab === t.id
                    ? 'bg-[var(--inv)] text-[var(--invt)]'
                    : 'text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={generatingQuiz}
            onClick={handleGenerateFreshQuiz}
            className="slate-btn-or flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${generatingQuiz ? 'animate-spin' : ''}`} />
            {generatingQuiz ? 'Generating...' : quiz ? 'Regenerate Quiz' : 'Generate Quiz (Novi AI)'}
          </button>
        </div>
      </div>

      {subTab === 'summary' && (
        <div className="slate-card space-y-4 p-5 text-sm">
          <div>
            <h3 className="font-bold text-[var(--ink)]">Chapter / Poem Summary</h3>
            <p className="mt-1.5 leading-relaxed text-[var(--ink)]">
              {text.summary || text.theme || 'Summary not generated yet.'}
            </p>
          </div>
          {text.centralIdea && (
            <div className="slate-subcard p-4">
              <div className="text-xs font-semibold text-[var(--or)]">Theme &amp; Central Idea</div>
              <p className="mt-1 leading-relaxed text-[var(--ink)]">{text.centralIdea}</p>
            </div>
          )}
        </div>
      )}

      {subTab === 'mcq' && (
        <div className="space-y-3">
          {!quiz || quiz.mcqs.length === 0 ? (
            <div className="slate-card p-8 text-center text-sm text-[var(--mute)]">
              No MCQs saved for this text yet. Tap &ldquo;Generate Quiz (Novi AI)&rdquo; above.
            </div>
          ) : (
            quiz.mcqs.map((q, qIdx) => {
              const picked = mcqPicked[qIdx];
              const answered = picked !== undefined;
              return (
                <div key={qIdx} className="slate-card space-y-3 p-5">
                  <div className="text-sm font-bold text-[var(--ink)] tabular-nums">
                    {qIdx + 1}. {q.question}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => {
                      const isThis = picked === oIdx;
                      const isRight = oIdx === q.correctIndex;
                      let clsName = 'slate-btn text-left';
                      if (answered) {
                        if (isRight) clsName = 'border border-emerald-600 bg-emerald-500/15 text-[var(--ok)] font-semibold';
                        else if (isThis) clsName = 'border border-red-600 bg-[var(--danger-bg)] text-[var(--danger)]';
                      }
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => setMcqPicked((prev) => ({ ...prev, [qIdx]: oIdx }))}
                          className={`min-h-[40px] rounded-xl px-3.5 py-2 text-left text-xs ${clsName}`}
                        >
                          {String.fromCharCode(65 + oIdx)}. {opt}
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <div className="slate-subcard flex items-start gap-2 p-3 text-xs text-[var(--ink)]">
                      {picked === q.correctIndex ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
                      )}
                      <span>{q.explanation}</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'written' && (
        <div className="space-y-4">
          {allWritten.length === 0 ? (
            <div className="slate-card p-8 text-center text-sm text-[var(--mute)]">
              No short/long answer prompts yet. Tap &ldquo;Generate Quiz (Novi AI)&rdquo;.
            </div>
          ) : (
            allWritten.map((q) => {
              const g = grades[q.key];
              const isGrading = gradingKey === q.key;
              return (
                <div key={q.key} className="slate-card space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--or)]">
                      {q.typeLabel} · {q.marks} Marks
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[var(--ink)]">{q.question}</div>
                  <textarea
                    rows={4}
                    value={writtenDrafts[q.key] || ''}
                    onChange={(e) =>
                      setWrittenDrafts((prev) => ({ ...prev, [q.key]: e.target.value }))
                    }
                    placeholder="Write your board-exam answer here..."
                    className="slate-input w-full p-3 text-sm leading-relaxed"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isGrading}
                      onClick={() =>
                        handleGradeWritten(q.key, q.question, q.modelAnswer, q.marks)
                      }
                      className="slate-btn-inv flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
                    >
                      <Bot className="h-4 w-4 text-[var(--or)]" />
                      {isGrading ? 'Novi AI Marking...' : 'Mark with Novi AI'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setWrittenDrafts((prev) => ({ ...prev, [q.key]: '' }))
                      }
                      className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Clear
                    </button>
                  </div>

                  {g && (
                    <div className="slate-subcard space-y-2 p-4 text-xs">
                      <div className="flex items-center justify-between font-bold text-[var(--ink)] tabular-nums">
                        <span>Novi AI Score: {g.score} / {g.maxScore}</span>
                        <span className="text-[var(--or)]">{g.verdict}</span>
                      </div>
                      {g.strengths.length > 0 && (
                        <div>
                          <span className="font-semibold text-[var(--ok)]">Strengths: </span>
                          {g.strengths.join('; ')}
                        </div>
                      )}
                      {g.missingPoints.length > 0 && (
                        <div>
                          <span className="font-semibold text-[var(--danger)]">Add for full marks: </span>
                          {g.missingPoints.join('; ')}
                        </div>
                      )}
                      <div className="text-[var(--mute)]">Tip: {g.tip}</div>
                    </div>
                  )}

                  <details className="slate-subcard p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-[var(--ink)]">
                      View Model Answer &amp; Marking Key Points
                    </summary>
                    <p className="mt-2 leading-relaxed text-[var(--ink)]">{q.modelAnswer}</p>
                    <div className="mt-1.5 text-[var(--mute)]">
                      Key points: {q.keyPoints.join(' · ')}
                    </div>
                  </details>
                </div>
              );
            })
          )}
        </div>
      )}

      {subTab === 'paper' && (
        <div className="slate-card space-y-4 p-6 text-sm">
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
            <div>
              <div className="text-xs font-semibold text-[var(--mute)]">
                {book?.board || 'CBSE'} Practice Sheet · {cls}
              </div>
              <h3 className="font-serif-display text-2xl italic text-[var(--ink)]">
                {text.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
            >
              <Printer className="h-4 w-4 text-[var(--or)]" />
              Print Paper
            </button>
          </div>

          {quiz ? (
            <div className="space-y-4 text-xs leading-relaxed">
              <div>
                <h4 className="font-bold text-[var(--ink)]">Section A — Objective Questions (1 mark each)</h4>
                <ol className="mt-1.5 list-decimal space-y-1.5 pl-5">
                  {quiz.mcqs.map((m, i) => (
                    <li key={i}>
                      {m.question} ({m.options.join(' / ')})
                    </li>
                  ))}
                </ol>
              </div>
              <div>
                <h4 className="font-bold text-[var(--ink)]">Section B — Short Answer Questions (3 marks each)</h4>
                <ol className="mt-1.5 list-decimal space-y-1.5 pl-5">
                  {quiz.shortAnswers.map((s, i) => (
                    <li key={i}>{s.question}</li>
                  ))}
                </ol>
              </div>
              <div>
                <h4 className="font-bold text-[var(--ink)]">Section C — Long Answer Questions (5 marks each)</h4>
                <ol className="mt-1.5 list-decimal space-y-1.5 pl-5">
                  {quiz.longAnswers.map((l, i) => (
                    <li key={i}>{l.question}</li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--mute)]">Generate a quiz first to assemble a printable question paper.</p>
          )}
        </div>
      )}
    </div>
  );
};
