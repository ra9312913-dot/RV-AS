import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Bot,
  Camera,
  Check,
  ClipboardCheck,
  Copy,
  Edit3,
  Lightbulb,
  PenTool,
  RotateCcw,
  Send,
  Sigma,
  Sparkles,
  Square,
} from 'lucide-react';
import type {
  AppSettings,
  BookItem,
  Flashcard,
  PaperStyle,
  RouteEntry,
  Stroke,
  Subject,
} from '../types';
import {
  askOfflineAi,
  TUTOR_MODE_PRESETS,
  type OfflineAiResponse,
  type TutorMode,
} from '../ai/offlineAi';
import { dbAll, dbPut, uid } from '../db/studyDb';
import { StylusCanvas } from '../components/StylusCanvas';
import { CameraEquationModal } from '../components/CameraEquationModal';
import { AiMarkdown } from '../components/AiMarkdown';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';
import { recognizeMathFromFileOrDataUrl } from '../ocr/mathImageOcr';

interface ChatItem {
  id: string;
  role: 'user' | 'ai';
  text: string;
  imageUrl?: string;
  details?: OfflineAiResponse;
  streaming?: boolean;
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

const QUICK_MATH_SYMBOLS = ['^2', '√(', '=', '+', '-', '*', '/', '(', ')', 'π'];
const TUTOR_MODE_STORAGE_KEY = 'novi_tutor_mode_v1';

function loadSavedTutorMode(): TutorMode {
  try {
    const raw = localStorage.getItem(TUTOR_MODE_STORAGE_KEY);
    if (raw === 'tutor' || raw === 'quizzer' || raw === 'solver') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'tutor';
}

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
  const [tutorMode, setTutorMode] = useState<TutorMode>(loadSavedTutorMode);

  const [input, setInput] = useState('');
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState<string | null>(null);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [showMathKeys, setShowMathKeys] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [scratchStrokes, setScratchStrokes] = useState<Stroke[]>([]);
  const [scratchPaper, setScratchPaper] = useState<PaperStyle>('grid');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [busy, setBusy] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortCtrlRef = useRef<AbortController | null>(null);

  useEffect(() => {
    dbAll<BookItem>('books').then((allBooks) => {
      setTextbooks(allBooks.filter((b) => b.kind === 'textbook'));
    });
  }, []);

  useEffect(() => {
    return () => {
      abortCtrlRef.current?.abort();
    };
  }, []);

  const prevMsgCountRef = useRef<number>(messages.length);
  useEffect(() => {
    const isNewMessage = messages.length !== prevMsgCountRef.current;
    prevMsgCountRef.current = messages.length;
    threadEndRef.current?.scrollIntoView({
      behavior: isNewMessage ? 'smooth' : 'auto',
      block: 'end',
    });
  }, [messages.length, messages[messages.length - 1]?.text]);

  const stopGeneration = () => {
    abortCtrlRef.current?.abort();
  };

  const sendQuestion = async (q: string, attachedImageUrl?: string) => {
    const imgToAttach = attachedImageUrl || pendingPhotoUrl || undefined;
    const trimmed = q.trim();
    if ((!trimmed && !imgToAttach) || busy) return;

    let effectiveText = trimmed;
    if (!effectiveText && imgToAttach) {
      try {
        const ocr = await recognizeMathFromFileOrDataUrl(imgToAttach);
        effectiveText = ocr.text.trim();
      } catch {
        // Ignore OCR error; handled below
      }
    }
    if (!effectiveText) {
      effectiveText = 'Could not read text clearly from the scanned photo — try typing or re-scanning clearly.';
    }

    const userMsg: ChatItem = {
      id: uid(),
      role: 'user',
      text: trimmed || 'Scanned equation image',
      imageUrl: imgToAttach,
    };
    const replyId = uid();
    const historySnapshot = messages
      .filter((m) => !m.streaming && m.text.trim())
      .map((m) => ({ role: m.role, text: m.text }));

    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: replyId, role: 'ai', text: '', streaming: true },
    ]);
    setInput('');
    setPendingPhotoUrl(null);
    setBusy(true);

    try {
      const resp = await askOfflineAi(
        effectiveText,
        subjectId,
        settings.subjects,
        focusedBookId,
        historySnapshot,
        tutorMode
      );

      if (ctrl.signal.aborted) {
        setMessages((prev) => prev.filter((m) => m.id !== replyId));
        return;
      }

      const fullText = resp.answer || '';
      const words = fullText.split(/(\s+)/);
      const totalTokens = words.length;
      const chunkSize = Math.max(4, Math.ceil(totalTokens / 16));

      for (let i = chunkSize; i < totalTokens; i += chunkSize) {
        if (ctrl.signal.aborted) break;
        const slice = words.slice(0, i).join('');
        setMessages((prev) =>
          prev.map((m) => (m.id === replyId ? { ...m, text: slice } : m))
        );
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 18);
          ctrl.signal.addEventListener(
            'abort',
            () => {
              window.clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
      }

      if (ctrl.signal.aborted) {
        setMessages((prev) =>
          prev
            .map((m) => {
              if (m.id !== replyId) return m;
              if (m.text.trim().length >= 12) {
                return { ...m, details: resp, streaming: false };
              }
              return null;
            })
            .filter((item): item is ChatItem => item !== null)
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === replyId
              ? {
                  ...m,
                  text: fullText,
                  details: resp,
                  streaming: false,
                }
              : m
          )
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to generate offline response right now.';
      onToast(message);
      setMessages((prev) => prev.filter((m) => m.id !== replyId));
    } finally {
      if (abortCtrlRef.current === ctrl) {
        abortCtrlRef.current = null;
      }
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      sendQuestion(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCameraResult = (text: string, imageDataUrl?: string, autoSend = true) => {
    if (autoSend) {
      sendQuestion(text, imageDataUrl);
    } else {
      setInput(text);
      setPendingPhotoUrl(imageDataUrl || null);
      inputRef.current?.focus();
    }
  };

  const handleSolveInk = async () => {
    if (scratchStrokes.length === 0) {
      onToast('Write an equation on the scratchpad first');
      return;
    }
    const text = (await recognizeStrokesOffline(scratchStrokes)).trim();
    if (!text) {
      onToast('Could not read ink strokes — try writing slightly larger');
      return;
    }
    setShowScratchpad(false);
    await sendQuestion(text);
  };

  const copyAnswer = async (m: ChatItem) => {
    const lines = [m.text];
    if (m.details?.formula) lines.push(`Formula: ${m.details.formula}`);
    if (m.details?.steps?.length) {
      lines.push(...m.details.steps.map((s, idx) => `${idx + 1}. ${s}`));
    }
    const payload = lines.join('\n');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
      }
      setCopiedId(m.id);
      window.setTimeout(() => setCopiedId(null), 1600);
      onToast('Answer copied');
    } catch {
      onToast('Could not copy automatically');
    }
  };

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

  const isEmptyState = messages.length === 0;
  const activeSubtitle = 'Offline AI Mode · Notebooks, Textbooks & Flashcards';

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col gap-3 pb-2">
      {/* Compact Top Context Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--inv)] text-[var(--or)]">
            <Bot className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-serif-display text-xl italic leading-none text-[var(--ink)]">
              Novi AI
            </h2>
            <p className="mt-0.5 max-w-[260px] truncate text-xs text-[var(--mute)] sm:max-w-xs">
              {activeSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Tutor mode"
            value={tutorMode}
            onChange={(e) => {
              const mode = e.target.value as TutorMode;
              setTutorMode(mode);
              try {
                localStorage.setItem(TUTOR_MODE_STORAGE_KEY, mode);
              } catch {
                // Ignore storage errors
              }
            }}
            className="slate-input min-h-[38px] max-w-[140px] bg-[var(--card)] px-2.5 text-xs font-medium text-[var(--ink)]"
          >
            {TUTOR_MODE_PRESETS.map((mode) => (
              <option key={mode.id} value={mode.id}>
                {mode.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Subject filter"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="slate-input min-h-[38px] max-w-[140px] bg-[var(--card)] px-2.5 text-xs font-medium text-[var(--ink)]"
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
              className="slate-input min-h-[38px] max-w-[155px] bg-[var(--card)] px-2.5 text-xs font-medium text-[var(--ink)]"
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
            onClick={() => onNavigate({ name: 'testgen', title: 'Test Generator' })}
            className="slate-btn flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
          >
            <ClipboardCheck className="h-3.5 w-3.5 text-[var(--or)]" />
            Tests
          </button>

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
              disabled={busy}
              onClick={() => {
                setMessages([]);
              }}
              aria-label="New conversation"
              title="Clear conversation"
              className="slate-btn flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl text-[var(--mute)] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Optional Stylus Scratchpad + One-Tap Handwriting Solve */}
      {showScratchpad && (
        <div className="slate-card space-y-2.5 p-3">
          <StylusCanvas
            strokes={scratchStrokes}
            paper={scratchPaper}
            fingerDraw={!!settings.fingerDraw}
            onToggleFingerDraw={onToggleFingerDraw}
            onChangeStrokes={setScratchStrokes}
            onChangePaper={setScratchPaper}
            onToast={onToast}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSolveInk}
              className="slate-btn-or flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Transcribe &amp; Solve Ink
            </button>
          </div>
        </div>
      )}

      {/* Calm Conversation Stream */}
      <div
        className={`slate-card flex-1 min-h-0 space-y-4 overflow-y-auto p-4 sm:p-6 ${
          showScratchpad ? 'min-h-[220px]' : ''
        }`}
      >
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
              {m.imageUrl && (
                <div className="mb-2 overflow-hidden rounded-xl border border-white/15 bg-black/20">
                  <img
                    src={m.imageUrl}
                    alt="Scanned equation"
                    className="max-h-28 w-auto rounded-lg object-contain"
                  />
                </div>
              )}

              {m.role === 'ai' ? (
                m.text ? (
                  <AiMarkdown text={m.text} />
                ) : (
                  <div className="text-sm text-[var(--mute)]">
                    Reasoning offline in AI Mode...
                  </div>
                )
              ) : (
                <div className="whitespace-pre-wrap">{m.text}</div>
              )}

              {m.role === 'ai' && !m.streaming && m.details?.engineLabel && (
                <div className="mt-1.5 text-[11px] text-[var(--mute)] tabular-nums">
                  {m.details.engineLabel}
                </div>
              )}

              {m.role === 'user' && (
                <div className="mt-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setInput(m.text);
                      inputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] opacity-75 hover:opacity-100"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                </div>
              )}

              {m.details?.intuition && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--or)]/35 bg-[var(--or-soft)] px-3.5 py-2.5 text-sm text-[var(--ink)]">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[var(--or)]" />
                  <div>
                    <span className="font-semibold">Intuition: </span>
                    {m.details.intuition}
                  </div>
                </div>
              )}

              {m.details?.formula && (
                <div className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3.5 py-2.5 font-mono text-sm text-[var(--ink)]">
                  <span className="font-sans text-xs font-semibold text-[var(--or)]">
                    Equation / Formula:{' '}
                  </span>
                  {m.details.formula}
                </div>
              )}

              {m.details?.steps && m.details.steps.length > 0 && (
                <div className="mt-3">
                  <div className="mb-1 text-xs font-semibold text-[var(--ink)]">
                    Step-by-step explanation:
                  </div>
                  <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--mute)]">
                    {m.details.steps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ol>
                </div>
              )}

              {m.details?.example && (
                <div className="mt-2.5 text-sm text-[var(--ink)]">
                  <strong>Example:</strong> {m.details.example}
                </div>
              )}

              {m.role === 'ai' && !m.streaming && m.text && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyAnswer(m)}
                    className="slate-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
                  >
                    {copiedId === m.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[var(--mute)]" />
                    )}
                    {copiedId === m.id ? 'Copied' : 'Copy'}
                  </button>

                  {m.details?.suggestedCard && (
                    <button
                      type="button"
                      onClick={() => saveAsFlashcard(m.details!.suggestedCard!)}
                      className="slate-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5 text-[var(--or)]" />
                      Save Flashcard
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        <div ref={threadEndRef} />
      </div>

      {/* Collapsible Student Math Symbol Bar */}
      {showMathKeys && (
        <div className="flex flex-wrap items-center gap-1.5 px-0.5">
          {QUICK_MATH_SYMBOLS.map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => {
                setInput((prev) => prev + sym);
                inputRef.current?.focus();
              }}
              className="slate-btn min-h-[34px] min-w-[36px] rounded-lg px-2.5 font-mono text-xs font-semibold"
            >
              {sym}
            </button>
          ))}
        </div>
      )}

      {/* Pending Scanned Equation Photo Badge */}
      {pendingPhotoUrl && (
        <div className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5">
          <img
            src={pendingPhotoUrl}
            alt="Pending equation scan"
            className="h-9 w-16 rounded object-cover"
          />
          <span className="flex-1 text-xs text-[var(--mute)]">
            Photo attached — review the equation below and tap Ask.
          </span>
          <button
            type="button"
            onClick={() => setPendingPhotoUrl(null)}
            className="text-xs font-medium text-[var(--danger)]"
          >
            Remove
          </button>
        </div>
      )}

      {/* Clean Focused Composer with Camera Math Capture */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setShowCameraModal(true)}
          aria-label="Capture photo of math equation"
          title="Scan math equation with camera"
          className="slate-btn flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap shadow-[var(--sh)]"
        >
          <Camera className="h-4.5 w-4.5 text-[var(--or)]" />
          <span className="hidden sm:inline">Scan</span>
        </button>

        <button
          type="button"
          onClick={() => setShowMathKeys((v) => !v)}
          aria-label="Toggle math symbols"
          title="Math symbols keypad"
          className={`flex min-h-[48px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-xs font-semibold shadow-[var(--sh)] transition ${
            showMathKeys ? 'slate-btn-inv' : 'slate-btn'
          }`}
        >
          <Sigma className="h-4 w-4" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything, solve math/science, or search notes (Offline)"
          className="slate-input min-h-[48px] flex-1 bg-[var(--card)] px-4 text-base shadow-[var(--sh)]"
        />

        {busy ? (
          <button
            type="button"
            onClick={stopGeneration}
            aria-label="Stop response"
            className="slate-btn-inv flex min-h-[48px] shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap shadow-[var(--sh)]"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
        ) : (
          <button
            type="submit"
            aria-label="Ask Novi AI"
            className="slate-btn-or flex min-h-[48px] shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap shadow-[var(--sh)]"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        )}
      </form>

      {showCameraModal && (
        <CameraEquationModal
          onClose={() => setShowCameraModal(false)}
          onTranscribeAndSolve={handleCameraResult}
          onToast={onToast}
        />
      )}
    </div>
  );
};
