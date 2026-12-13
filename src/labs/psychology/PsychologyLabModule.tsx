import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { LabModuleProps, SubjectLabMeta } from '../types';

export const PSYCHOLOGY_LAB_META: SubjectLabMeta = {
  id: 'psychology',
  shortLabel: 'Psychology',
  fullLabel: 'Psychology (CBSE Class 11 & 12 Practicals)',
  stream: 'Class 11–12 · Cognitive & Experimental Psychology',
  practicals: [
    {
      id: 'stroop',
      label: 'Stroop Interference Test',
      classLevel: 'Class 11–12 Practical',
      aim: 'Measure selective attention and response inhibition latency between congruent and incongruent color words.',
    },
    {
      id: 'span',
      label: 'Digit & Word Memory Span',
      classLevel: 'Class 11 Ch. 7 / Cl. 12',
      aim: 'Determine short-term working memory capacity (Miller’s 7 ± 2 chunks) across progressive spans.',
    },
    {
      id: 'reaction',
      label: 'Visual Reaction Time Lab',
      classLevel: 'Class 11 Experimental',
      aim: 'Record simple sensorimotor visual reaction times in milliseconds across randomized foreperiods.',
    },
  ],
};

const STROOP_COLORS = [
  { id: 'RED', label: 'RED', hex: '#DC2626' },
  { id: 'BLUE', label: 'BLUE', hex: '#0284C7' },
  { id: 'GREEN', label: 'GREEN', hex: '#059669' },
  { id: 'AMBER', label: 'AMBER', hex: '#D97706' },
] as const;

const SPAN_WORDS = [
  'APPLE',
  'RIVER',
  'CLOCK',
  'TIGER',
  'CLOUD',
  'PIANO',
  'TRAIN',
  'STONE',
  'LAMP',
  'BREAD',
  'BOOK',
  'STAR',
];

interface StroopTrialLog {
  trial: number;
  word: string;
  inkColor: string;
  condition: 'Congruent' | 'Incongruent';
  chosen: string;
  correct: boolean;
  rtMs: number;
}

interface SpanLog {
  trial: number;
  mode: 'Digit' | 'Word';
  spanLen: number;
  stimulus: string;
  response: string;
  passed: boolean;
}

interface RtLog {
  trial: number;
  foreperiodMs: number;
  rtMs: number;
  status: 'Valid' | 'False Start';
}

export const PsychologyLabModule: React.FC<LabModuleProps> = ({
  activePracticalId,
  resetCounter,
  onUpdateInspector,
}) => {
  // Stroop State
  const [stroopRunning, setStroopRunning] = useState(false);
  const [stroopWord, setStroopWord] = useState<string>('BLUE');
  const [stroopInk, setStroopInk] = useState<(typeof STROOP_COLORS)[number]>(STROOP_COLORS[0]);
  const [stroopLogs, setStroopLogs] = useState<StroopTrialLog[]>([]);
  const stroopStartRef = useRef<number>(0);

  // Memory Span State
  const [spanMode, setSpanMode] = useState<'Digit' | 'Word'>('Digit');
  const [spanLength, setSpanLength] = useState(4);
  const [spanPhase, setSpanPhase] = useState<'idle' | 'showing' | 'recall'>('idle');
  const [spanSeq, setSpanSeq] = useState<string[]>([]);
  const [spanShowIdx, setSpanShowIdx] = useState(0);
  const [spanInput, setSpanInput] = useState('');
  const [spanLogs, setSpanLogs] = useState<SpanLog[]>([]);
  const timerRef = useRef<number | null>(null);

  // Visual RT State
  const [rtPhase, setRtPhase] = useState<'idle' | 'waiting' | 'go' | 'result'>('idle');
  const [rtForeperiod, setRtForeperiod] = useState(0);
  const [rtLastMs, setRtLastMs] = useState<number | null>(null);
  const [rtLogs, setRtLogs] = useState<RtLog[]>([]);
  const rtStartRef = useRef<number>(0);

  const clearTimers = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, [activePracticalId]);

  useEffect(() => {
    clearTimers();
    setStroopRunning(false);
    setStroopLogs([]);
    setSpanMode('Digit');
    setSpanLength(4);
    setSpanPhase('idle');
    setSpanSeq([]);
    setSpanInput('');
    setSpanLogs([]);
    setRtPhase('idle');
    setRtLastMs(null);
    setRtLogs([]);
  }, [resetCounter]);

  const spawnStroopTrial = () => {
    const congruent = Math.random() < 0.45;
    const ink = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)];
    let word = ink;
    if (!congruent) {
      const others = STROOP_COLORS.filter((c) => c.id !== ink.id);
      word = others[Math.floor(Math.random() * others.length)];
    }
    setStroopInk(ink);
    setStroopWord(word.label);
    setStroopRunning(true);
    stroopStartRef.current = performance.now();
  };

  const handleStroopAnswer = (colorId: string) => {
    if (!stroopRunning) return;
    const rt = Math.round(performance.now() - stroopStartRef.current);
    const cond: 'Congruent' | 'Incongruent' =
      stroopWord === stroopInk.label ? 'Congruent' : 'Incongruent';
    const log: StroopTrialLog = {
      trial: stroopLogs.length + 1,
      word: stroopWord,
      inkColor: stroopInk.label,
      condition: cond,
      chosen: colorId,
      correct: colorId === stroopInk.id,
      rtMs: rt,
    };
    setStroopLogs((prev) => [...prev, log]);
    spawnStroopTrial();
  };

  // Start Memory Span Sequence
  const startSpanTrial = () => {
    clearTimers();
    const seq: string[] = [];
    if (spanMode === 'Digit') {
      for (let i = 0; i < spanLength; i++) {
        seq.push(String(Math.floor(Math.random() * 9) + 1));
      }
    } else {
      const pool = [...SPAN_WORDS].sort(() => Math.random() - 0.5);
      seq.push(...pool.slice(0, spanLength));
    }
    setSpanSeq(seq);
    setSpanShowIdx(0);
    setSpanInput('');
    setSpanPhase('showing');

    let step = 0;
    const advance = () => {
      step += 1;
      if (step < seq.length) {
        setSpanShowIdx(step);
        timerRef.current = window.setTimeout(advance, 950);
      } else {
        setSpanPhase('recall');
      }
    };
    timerRef.current = window.setTimeout(advance, 950);
  };

  const handleSpanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNorm =
      spanMode === 'Digit'
        ? spanSeq.join('')
        : spanSeq.join(' ');
    const respNorm =
      spanMode === 'Digit'
        ? spanInput.replace(/\s+/g, '')
        : spanInput.trim().toUpperCase().replace(/\s+/g, ' ');
    const passed = targetNorm === respNorm;

    setSpanLogs((prev) => [
      ...prev,
      {
        trial: prev.length + 1,
        mode: spanMode,
        spanLen: spanLength,
        stimulus: targetNorm,
        response: respNorm || '(blank)',
        passed,
      },
    ]);
    setSpanPhase('idle');
    if (passed) {
      setSpanLength((l) => Math.min(10, l + 1));
    } else {
      setSpanLength((l) => Math.max(3, l - 1));
    }
  };

  // Start Visual RT
  const startRtTrial = () => {
    clearTimers();
    const delay = Math.round(1200 + Math.random() * 2200);
    setRtForeperiod(delay);
    setRtPhase('waiting');
    timerRef.current = window.setTimeout(() => {
      setRtPhase('go');
      rtStartRef.current = performance.now();
    }, delay);
  };

  const handleRtPadPress = () => {
    if (rtPhase === 'waiting') {
      clearTimers();
      setRtPhase('result');
      setRtLastMs(null);
      setRtLogs((prev) => [
        ...prev,
        { trial: prev.length + 1, foreperiodMs: rtForeperiod, rtMs: 0, status: 'False Start' },
      ]);
    } else if (rtPhase === 'go') {
      const rt = Math.round(performance.now() - rtStartRef.current);
      setRtPhase('result');
      setRtLastMs(rt);
      setRtLogs((prev) => [
        ...prev,
        { trial: prev.length + 1, foreperiodMs: rtForeperiod, rtMs: rt, status: 'Valid' },
      ]);
    }
  };

  const stroopStats = useMemo(() => {
    const cong = stroopLogs.filter((l) => l.condition === 'Congruent' && l.correct);
    const incong = stroopLogs.filter((l) => l.condition === 'Incongruent' && l.correct);
    const meanC = cong.length ? cong.reduce((a, b) => a + b.rtMs, 0) / cong.length : 0;
    const meanI = incong.length ? incong.reduce((a, b) => a + b.rtMs, 0) / incong.length : 0;
    const interference = meanC && meanI ? meanI - meanC : 0;
    const acc = stroopLogs.length
      ? (stroopLogs.filter((l) => l.correct).length / stroopLogs.length) * 100
      : 0;
    return { meanC, meanI, interference, acc };
  }, [stroopLogs]);

  const rtStats = useMemo(() => {
    const valid = rtLogs.filter((r) => r.status === 'Valid').map((r) => r.rtMs);
    const mean = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0;
    const best = valid.length ? Math.min(...valid) : 0;
    return { mean, best, count: valid.length };
  }, [rtLogs]);

  useEffect(() => {
    if (activePracticalId === 'stroop') {
      onUpdateInspector({
        observations: {
          title: 'Stroop Trial-by-Trial Latency Log',
          columns: ['Trial', 'Word / Ink', 'Condition', 'RT (ms)', 'Result'],
          rows: stroopLogs.map((l) => [
            l.trial,
            `${l.word} / ${l.inkColor}`,
            l.condition,
            `${l.rtMs} ms`,
            l.correct ? 'Correct' : 'Error',
          ]),
        },
        summaryNote:
          stroopLogs.length > 0
            ? `Congruent Mean: ${stroopStats.meanC.toFixed(0)} ms · Incongruent Mean: ${stroopStats.meanI.toFixed(0)} ms · Interference Effect: +${stroopStats.interference.toFixed(0)} ms (${stroopStats.acc.toFixed(0)}% accuracy).`
            : 'Tap Start Stroop Task and identify the INK COLOR (ignore the written word).',
        formulas: [
          {
            title: 'Stroop Interference Score',
            formula: 'Interference = Mean RT(Incongruent) − Mean RT(Congruent)',
            explanation: 'Quantifies cognitive conflict when automatic word reading competes with controlled color naming.',
          },
        ],
      });
    } else if (activePracticalId === 'span') {
      const maxSpan = spanLogs.filter((l) => l.passed).reduce((m, l) => Math.max(m, l.spanLen), 0);
      onUpdateInspector({
        observations: {
          title: 'Memory Span Recall Table',
          columns: ['Trial', 'Type', 'Span', 'Target', 'Outcome'],
          rows: spanLogs.map((l) => [
            l.trial,
            l.mode,
            l.spanLen,
            l.stimulus,
            l.passed ? 'Recalled' : 'Missed',
          ]),
        },
        summaryNote: `Current Test Span: ${spanLength} items · Best Verified Span: ${maxSpan || '—'} items.`,
        formulas: [
          {
            title: 'Miller’s Working Memory Law',
            formula: 'STM Capacity = 7 ± 2 chunks',
            explanation: 'Short-term memory holds ~5 to 9 meaningful chunks without active rehearsal or chunking.',
          },
        ],
      });
    } else {
      onUpdateInspector({
        observations: {
          title: 'Visual Reaction Time Trials',
          columns: ['Trial', 'Foreperiod', 'RT (ms)', 'Status'],
          rows: rtLogs.map((r) => [
            r.trial,
            `${r.foreperiodMs} ms`,
            r.status === 'Valid' ? `${r.rtMs} ms` : '—',
            r.status,
          ]),
        },
        summaryNote:
          rtStats.count > 0
            ? `Mean RT: ${rtStats.mean.toFixed(1)} ms · Fastest Trial: ${rtStats.best} ms across ${rtStats.count} valid responses.`
            : 'Press Start Trial, wait for the box to turn GREEN, and tap immediately.',
        formulas: [
          {
            title: 'Simple Visual Reaction Time',
            formula: 'RT = t(response) − t(stimulus_onset)',
            explanation: 'Typical human visual reaction latency ranges between 180 ms and 290 ms.',
          },
        ],
      });
    }
  }, [activePracticalId, stroopLogs, stroopStats, spanLogs, spanLength, rtLogs, rtStats, onUpdateInspector]);

  return (
    <div className="flex flex-col gap-4">
      {activePracticalId === 'stroop' && (
        <div className="flex flex-col items-center gap-5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6">
          <div className="text-center">
            <div className="text-xs font-semibold text-[#475569]">
              Instruction: Click the button matching the INK COLOR, ignoring the word text.
            </div>
          </div>

          <div className="flex h-36 w-full max-w-md items-center justify-center rounded-xl border border-[#CBD5E1] bg-white">
            {stroopRunning ? (
              <span
                className="text-4xl font-extrabold tracking-wide"
                style={{ color: stroopInk.hex }}
              >
                {stroopWord}
              </span>
            ) : (
              <button
                type="button"
                onClick={spawnStroopTrial}
                className="rounded-lg bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1]"
              >
                Start Stroop Trials
              </button>
            )}
          </div>

          <div className="grid w-full max-w-md grid-cols-2 gap-2.5 sm:grid-cols-4">
            {STROOP_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={!stroopRunning}
                onClick={() => handleStroopAnswer(c.id)}
                className="rounded-lg border border-[#CBD5E1] bg-white py-3 text-xs font-bold text-[#0F172A] hover:border-[#0284C7] disabled:opacity-45"
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {activePracticalId === 'span' && (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-lg bg-[#E2E8F0] p-1">
              {(['Digit', 'Word'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={spanPhase === 'showing'}
                  onClick={() => setSpanMode(m)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${
                    spanMode === m ? 'bg-white text-[#0F172A]' : 'text-[#475569]'
                  }`}
                >
                  {m} Span
                </button>
              ))}
            </div>
            <span className="font-mono text-xs font-semibold text-[#0284C7]">
              Current Length: {spanLength}
            </span>
          </div>

          <div className="flex h-36 w-full max-w-md flex-col items-center justify-center rounded-xl border border-[#CBD5E1] bg-white p-4">
            {spanPhase === 'idle' && (
              <button
                type="button"
                onClick={startSpanTrial}
                className="rounded-lg bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Present {spanLength}-{spanMode} Sequence
              </button>
            )}
            {spanPhase === 'showing' && (
              <div className="text-center">
                <div className="text-[11px] font-medium text-[#64748B]">
                  Item {spanShowIdx + 1} of {spanSeq.length}
                </div>
                <div className="mt-1 font-mono text-4xl font-bold text-[#0F172A]">
                  {spanSeq[spanShowIdx]}
                </div>
              </div>
            )}
            {spanPhase === 'recall' && (
              <form onSubmit={handleSpanSubmit} className="flex w-full flex-col gap-2">
                <label className="text-xs font-semibold text-[#334155]">
                  {spanMode === 'Digit'
                    ? 'Enter digits in exact order (e.g. 4829):'
                    : 'Enter words separated by spaces:'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={spanInput}
                    onChange={(e) => setSpanInput(e.target.value)}
                    className="flex-1 rounded border border-[#CBD5E1] px-3 py-2 font-mono text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-md bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Submit
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {activePracticalId === 'reaction' && (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6">
          <button
            type="button"
            onPointerDown={() => {
              if (rtPhase === 'idle' || rtPhase === 'result') startRtTrial();
              else handleRtPadPress();
            }}
            className={`flex h-56 w-full max-w-lg flex-col items-center justify-center rounded-xl border-2 text-center transition-colors ${
              rtPhase === 'waiting'
                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]'
                : rtPhase === 'go'
                ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
                : 'border-[#CBD5E1] bg-white text-[#0F172A]'
            }`}
          >
            {rtPhase === 'idle' && (
              <>
                <span className="text-base font-bold">Tap to Start Visual Reaction Trial</span>
                <span className="mt-1 text-xs text-[#64748B]">
                  Wait for the panel to switch from RED to GREEN, then tap immediately.
                </span>
              </>
            )}
            {rtPhase === 'waiting' && (
              <>
                <span className="text-xl font-bold">WAIT FOR GREEN...</span>
                <span className="mt-1 text-xs">Do not tap prematurely!</span>
              </>
            )}
            {rtPhase === 'go' && (
              <span className="text-3xl font-extrabold">TAP NOW! (GO)</span>
            )}
            {rtPhase === 'result' && (
              <>
                <span className="font-mono text-3xl font-bold">
                  {rtLastMs !== null ? `${rtLastMs} ms` : 'False Start!'}
                </span>
                <span className="mt-1 text-xs text-[#475569]">Tap anywhere inside box for next trial</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
