import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Bot, PenTool, RotateCcw, Send } from 'lucide-react';
import type { AppSettings, BookItem, Flashcard, PaperStyle, RouteEntry, Stroke, Subject } from '../types';
import { askOfflineAi, type OfflineAiResponse } from '../ai/offlineAi';
import { dbAll, dbPut, uid } from '../db/studyDb';
import { StylusCanvas } from '../components/StylusCanvas';

interface ChatItem {
  id: string;
  role: 'user' | 'ai';
  text: string;
  details?: OfflineAiResponse;
}

interface AiTutorScreenProps {
  settings: AppSettings;
  initialSubject?: Subject;
  initialPrompt?: string;
  onToggleFingerDraw: () => void;
  onNavigate: (route: RouteEntry) => void;
  onToast: (msg: string) => void;
  onDataChange: () => void;
}

const STARTER_PROMPTS = [
  'Solve x^2 - 5x + 6 = 0',
  'Molar mass of H2SO4',
  'mass = 5 kg, acceleration = 3 m/s^2 find force',
  'What is photosynthesis?',
];

const WELCOME_MSG: ChatItem = {
  id: 'welcome',
  role: 'ai',
  text: 'Ask any study question, equation, or problem across any subject. I only read from your Notes and Textbooks offline.',
};

export const AiTutorScreen: React.FC<AiTutorScreenProps> = ({
  settings,
  initialSubject,
  initialPrompt,
  onToggleFingerDraw,
  onNavigate,
  onToast,
  onDataChange,
}) => {
  const [subjectId, setSubjectId] = useState<string>(initialSubject?.id || 'all');
  const [focusedBookId, setFocusedBookId] = useState<string>('all');
  const [textbooks, setTextbooks] = useState<BookItem[]>([]);
  const [input, setInput] = useState('');
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [scratchStrokes, setScratchStrokes] = useState<Stroke[]>([]);
  const [scratchPaper, setScratchPaper] = useState<PaperStyle>('grid');
  const [messages, setMessages] = useState<ChatItem[]>([WELCOME_MSG]);

  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    dbAll<BookItem>('books').then((all) => {
      setTextbooks(all.filter((b) => b.kind === 'textbook'));
    });
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    const userMsg: ChatItem = { id: uid(), role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    const resp = await askOfflineAi(trimmed, subjectId, settings.subjects, focusedBookId);
    const aiMsg: ChatItem = {
      id: uid(),
      role: 'ai',
      text: resp.answer,
      details: resp,
    };
    setMessages((prev) => [...prev, aiMsg]);
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      sendQuestion(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveAsFlashcard = async (card: { front: string; back: string; subjectId: string }) => {
    const fc: Flashcard = {
      id: uid(),
      subjectId: card.subjectId,
      front: card.front,
      back: card.back,
      box: 1,
      nextReview: Date.now(),
      createdAt: Date.now(),
    };
    await dbPut('flashcards', fc);
    onDataChange();
    onToast('Saved to Study Tools flashcards');
  };

  const isEmptyState = messages.length <= 1;

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col gap-3 pb-2">
      {/* Compact, Calm Top Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--inv)] text-[var(--or)]">
            <Bot className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-serif-display text-xl italic leading-none text-[var(--ink)]">
              Novi AI
            </h2>
            <p className="mt-0.5 text-xs text-[var(--mute)]">Offline Tutor</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Subject filter"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="slate-input min-h-[38px] max-w-[150px] bg-[var(--card)] px-2.5 text-xs font-medium text-[var(--ink)]"
          >
            <option value="all">All Subjects</option>
            {settings.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          {textbooks.length > 0 && (
            <select
              aria-label="Textbook source filter"
              value={focusedBookId}
              onChange={(e) => setFocusedBookId(e.target.value)}
              className="slate-input min-h-[38px] max-w-[165px] bg-[var(--card)] px-2.5 text-xs font-medium text-[var(--ink)]"
            >
              <option value="all">All Textbooks ({textbooks.length})</option>
              {textbooks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setShowScratchpad((v) => !v)}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap transition ${
              showScratchpad ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Scratchpad
          </button>

          {!isEmptyState && (
            <button
              type="button"
              onClick={() => setMessages([WELCOME_MSG])}
              aria-label="New conversation"
              title="Clear conversation"
              className="slate-btn flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[var(--mute)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Optional Stylus Scratchpad */}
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

      {/* Calm Conversation Stream */}
      <div className="slate-card flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[var(--inv)] text-[var(--invt)]'
                  : 'border border-[var(--line)] bg-[var(--card2)] text-[var(--ink)]'
              }`}
            >
              <div className="whitespace-pre-wrap">{m.text}</div>

              {m.details?.formula && (
                <div className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5 font-mono text-sm text-[var(--ink)]">
                  <span className="font-sans text-xs font-semibold text-[var(--mute)]">Formula: </span>
                  {m.details.formula}
                </div>
              )}

              {m.details?.steps && m.details.steps.length > 0 && (
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-[var(--mute)]">
                  {m.details.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              )}

              {m.details?.example && (
                <div className="mt-2.5 text-sm text-[var(--ink)]">
                  <strong>Example:</strong> {m.details.example}
                </div>
              )}

              {m.details?.citations && m.details.citations.length > 0 && (
                <div className="mt-3 border-t border-[var(--line)] pt-2.5">
                  <div className="mb-1.5 text-xs font-medium text-[var(--mute)]">
                    Sources:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {m.details.citations.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          if (c.kind === 'notebook' && c.subjectId) {
                            const subj = settings.subjects.find((s) => s.id === c.subjectId);
                            if (subj) {
                              onNavigate({
                                name: 'notebook',
                                title: `${subj.name} Notebook`,
                                subject: subj,
                                initialId: c.id,
                              });
                            }
                          } else if (c.kind === 'book') {
                            onNavigate({
                              name: 'textbooks',
                              title: 'My Textbooks',
                              initialId: c.id,
                              initialPage: c.page,
                            });
                          }
                        }}
                        className="slate-btn min-h-[34px] rounded-lg px-2.5 py-1 text-left text-xs font-medium text-[var(--or)]"
                      >
                        {c.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {m.details?.suggestedCard && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => saveAsFlashcard(m.details!.suggestedCard!)}
                    className="slate-btn inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5 text-[var(--or)]" />
                    Save Flashcard
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Quick Suggestions only on initial empty state */}
        {isEmptyState && (
          <div className="pt-2">
            <p className="mb-2 text-xs font-medium text-[var(--mute)]">Try asking</p>
            <div className="flex flex-wrap gap-2">
              {STARTER_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => sendQuestion(qp)}
                  className="slate-btn min-h-[38px] rounded-xl px-3.5 text-xs font-medium"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* Clean Focused Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything..."
          className="slate-input min-h-[48px] flex-1 bg-[var(--card)] px-4 text-base shadow-[var(--sh)]"
        />
        <button
          type="submit"
          aria-label="Ask Novi AI"
          className="slate-btn-or flex min-h-[48px] shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap shadow-[var(--sh)]"
        >
          <Send className="h-4 w-4" />
          Ask
        </button>
      </form>
    </div>
  );
};
