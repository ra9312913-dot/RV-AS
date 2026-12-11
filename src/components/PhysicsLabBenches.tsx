import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Trash2,
  Zap,
} from 'lucide-react';

export interface PhysicsBenchSavePayload {
  headers: string[];
  rows: Array<{ cells: string[] }>;
  calculations: string;
  result: string;
}

export interface PhysicsBenchProps {
  presetVariant?: string;
  formulaHint: string;
  onLogJournal: (module: string, action: string, observation: string) => void;
  onSyncSave?: (payload: PhysicsBenchSavePayload) => void;
  onToast: (msg: string) => void;
}

function rndJitter(base: number, span: number, decimals = 2): number {
  const raw = base + (Math.random() * 2 - 1) * span;
  return +raw.toFixed(decimals);
}

// =====================================================================
// 1. VERNIER CALIPERS & SCREW GAUGE WORKBENCH
// =====================================================================
interface VernierTrial {
  trialNo: number;
  msr: number;
  vsr: number;
  observed: number;
  corrected: number;
}

const VERNIER_SPECIMENS = [
  { id: 'caliper-sphere', label: 'Steel Sphere (Vernier, 0.01 cm)', mode: 'caliper' as const, baseMm: 18.4, unit: 'cm' },
  { id: 'caliper-cylinder', label: 'Metal Cylinder (Vernier, 0.01 cm)', mode: 'caliper' as const, baseMm: 22.8, unit: 'cm' },
  { id: 'caliper-slab', label: 'Glass Plate / Curvature (Vernier)', mode: 'caliper' as const, baseMm: 14.6, unit: 'cm' },
  { id: 'screw-wire', label: 'Constantan Wire (Screw Gauge, 0.001 cm)', mode: 'screw' as const, baseMm: 0.72, unit: 'cm' },
  { id: 'screw-sheet', label: 'Mica Lamina Sheet (Screw Gauge)', mode: 'screw' as const, baseMm: 1.38, unit: 'cm' },
];

export const VernierScrewBench: React.FC<PhysicsBenchProps> = ({
  presetVariant,
  formulaHint,
  onLogJournal,
  onSyncSave,
  onToast,
}) => {
  const initialSpec =
    VERNIER_SPECIMENS.find((s) => s.id === presetVariant) || VERNIER_SPECIMENS[0];
  const [specId, setSpecId] = useState<string>(initialSpec.id);
  const spec = useMemo(
    () => VERNIER_SPECIMENS.find((s) => s.id === specId) || VERNIER_SPECIMENS[0],
    [specId]
  );

  const [trueDimCm, setTrueDimCm] = useState<number>(() =>
    spec.mode === 'caliper'
      ? +(initialSpec.baseMm / 10 + rndJitter(0, 0.14, 2)).toFixed(2)
      : +(initialSpec.baseMm / 10 + rndJitter(0, 0.018, 3)).toFixed(3)
  );
  const [zeroErrorCm, setZeroErrorCm] = useState<number>(() =>
    spec.mode === 'caliper' ? 0.02 : 0.004
  );
  const [jawPosCm, setJawPosCm] = useState<number>(spec.mode === 'caliper' ? 0.0 : 0.0);
  const [trials, setTrials] = useState<VernierTrial[]>([]);
  const [studentAnswer, setStudentAnswer] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!presetVariant) return;
    const found = VERNIER_SPECIMENS.find((s) => s.id === presetVariant);
    if (found) {
      resetInstrument(found.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetVariant]);

  function resetInstrument(nextId = specId) {
    const nextSpec = VERNIER_SPECIMENS.find((s) => s.id === nextId) || VERNIER_SPECIMENS[0];
    setSpecId(nextId);
    const nextTrue =
      nextSpec.mode === 'caliper'
        ? +(nextSpec.baseMm / 10 + rndJitter(0, 0.18, 2)).toFixed(2)
        : +(nextSpec.baseMm / 10 + rndJitter(0, 0.024, 3)).toFixed(3);
    const zeOptions =
      nextSpec.mode === 'caliper' ? [-0.03, 0.0, 0.02, 0.04] : [-0.004, 0.0, 0.003, 0.006];
    const ze = zeOptions[Math.floor(Math.random() * zeOptions.length)];
    setTrueDimCm(nextTrue);
    setZeroErrorCm(ze);
    setJawPosCm(0);
    setTrials([]);
    setStudentAnswer('');
    setCheckResult(null);
    setShowHint(false);
    onLogJournal('Vernier / Screw', 'Apparatus Reset', `${nextSpec.label} loaded (ZE=${ze.toFixed(nextSpec.mode === 'caliper' ? 2 : 3)} cm).`);
  }

  const maxSpanCm = spec.mode === 'caliper' ? 3.5 : 0.4;
  const lcCm = spec.mode === 'caliper' ? 0.01 : 0.001;
  const stepFine = spec.mode === 'caliper' ? 0.01 : 0.001;
  const stepMed = spec.mode === 'caliper' ? 0.1 : 0.01;
  const stepBig = spec.mode === 'caliper' ? 0.5 : 0.05;

  // Observed jaw reading includes zero error offset
  const observedReading = +(jawPosCm + zeroErrorCm).toFixed(spec.mode === 'caliper' ? 2 : 3);
  const clampedDiff = +(jawPosCm - trueDimCm).toFixed(4);
  const inContact = Math.abs(clampedDiff) <= lcCm * 1.1;
  const crushed = clampedDiff < -lcCm * 1.2 && jawPosCm > 0.02;

  // Decompose observedReading into MSR & VSR/CSR
  const msr =
    spec.mode === 'caliper'
      ? Math.floor(Math.max(0, observedReading) * 10 + 1e-6) / 10
      : Math.floor(Math.max(0, observedReading) * 10 + 1e-6) / 10;
  const remainderCm = Math.max(0, +(observedReading - msr).toFixed(4));
  const subDiv = Math.round(remainderCm / lcCm) % (spec.mode === 'caliper' ? 10 : 100);

  const nudgeJaw = (delta: number) => {
    setJawPosCm((prev) => {
      const next = +(prev + delta).toFixed(spec.mode === 'caliper' ? 2 : 3);
      return Math.max(0, Math.min(maxSpanCm, next));
    });
  };

  const snapToSpecimen = () => {
    setJawPosCm(trueDimCm);
    onToast('Jaws gently gripped specimen without compression');
  };

  const handleRecord = () => {
    const corrected = +(observedReading - zeroErrorCm).toFixed(spec.mode === 'caliper' ? 2 : 3);
    const next: VernierTrial = {
      trialNo: trials.length + 1,
      msr,
      vsr: subDiv,
      observed: observedReading,
      corrected,
    };
    const nextList = [...trials, next];
    setTrials(nextList);
    onLogJournal(
      spec.mode === 'caliper' ? 'Vernier Caliper' : 'Screw Gauge',
      `Trial #${next.trialNo} Logged`,
      `MSR=${msr.toFixed(1)} cm, Coinc=${subDiv}, Corrected=${corrected.toFixed(spec.mode === 'caliper' ? 2 : 3)} cm`
    );
    if (onSyncSave) {
      const mean = nextList.reduce((acc, r) => acc + r.corrected, 0) / nextList.length;
      onSyncSave({
        headers: ['Trial', 'MSR (cm)', spec.mode === 'caliper' ? 'VSD' : 'CSD', 'Observed (cm)', 'Corrected (cm)'],
        rows: nextList.map((r) => ({
          cells: [
            `#${r.trialNo}`,
            r.msr.toFixed(1),
            String(r.vsr),
            r.observed.toFixed(spec.mode === 'caliper' ? 2 : 3),
            r.corrected.toFixed(spec.mode === 'caliper' ? 2 : 3),
          ],
        })),
        calculations: `Zero Error = ${zeroErrorCm >= 0 ? '+' : ''}${zeroErrorCm} cm\nMean Corrected Dimension = ${mean.toFixed(spec.mode === 'caliper' ? 2 : 3)} cm`,
        result: `Measured ${spec.label} = ${mean.toFixed(spec.mode === 'caliper' ? 2 : 3)} cm`,
      });
    }
  };

  const decPlaces = spec.mode === 'caliper' ? 2 : 3;
  const meanCorrected =
    trials.length > 0 ? trials.reduce((acc, r) => acc + r.corrected, 0) / trials.length : null;
  const handleDeleteTrial = (trialNo: number) => {
    setTrials((prev) =>
      prev.filter((r) => r.trialNo !== trialNo).map((r, idx) => ({ ...r, trialNo: idx + 1 }))
    );
  };

  const handleCheck = () => {
    const val = parseFloat(studentAnswer);
    if (!Number.isFinite(val)) return;
    const tol = spec.mode === 'caliper' ? 0.025 : 0.004;
    const pctErr = Math.abs((val - trueDimCm) / trueDimCm) * 100;
    const ok = Math.abs(val - trueDimCm) <= tol;
    setCheckResult({
      ok,
      msg: ok
        ? `Verified! True ${spec.unit} dimension = ${trueDimCm.toFixed(spec.mode === 'caliper' ? 2 : 3)} cm (${pctErr.toFixed(1)}% error).`
        : `Off by ${Math.abs(val - trueDimCm).toFixed(3)} cm. Remember Corrected = Observed - (${zeroErrorCm >= 0 ? '+' : ''}${zeroErrorCm}).`,
    });
    if (ok) {
      onLogJournal('Vernier / Screw', 'Result Verified', `Student entered ${val} cm vs ${trueDimCm} cm.`);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      {/* LEFT STAGE */}
      <div className="chem-stage flex flex-col justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={specId}
            onChange={(e) => resetInstrument(e.target.value)}
            className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
          >
            {VERNIER_SPECIMENS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => resetInstrument(specId)}
            className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Specimen
          </button>
        </div>

        <div className="grid items-center gap-4 sm:grid-cols-[1fr_195px]">
          {/* Interactive SVG Apparatus */}
          <div className="flex flex-col gap-2">
            <svg viewBox="0 0 320 210" className="mx-auto h-[225px] w-full max-w-[330px] select-none">
              <defs>
                <linearGradient id="phySteel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e2e8f0" />
                  <stop offset="50%" stopColor="#cbd5e1" />
                  <stop offset="100%" stopColor="#94a3b8" />
                </linearGradient>
                <radialGradient id="phySphereGrad" cx="35%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#fdba74" />
                  <stop offset="60%" stopColor="#ea580c" />
                  <stop offset="100%" stopColor="#7c2d12" />
                </radialGradient>
              </defs>

              {spec.mode === 'caliper' ? (
                <g>
                  {/* Main Beam */}
                  <rect x="28" y="68" width="270" height="26" rx="2" fill="url(#phySteel)" stroke="#475569" strokeWidth="1.2" />
                  {/* Fixed Jaw */}
                  <path d="M 28 94 L 28 168 Q 34 168 44 134 L 44 94 Z" fill="url(#phySteel)" stroke="#475569" strokeWidth="1.2" />
                  {/* Upper Internal Fixed Jaw */}
                  <path d="M 28 68 L 28 42 L 36 42 L 42 68 Z" fill="url(#phySteel)" stroke="#475569" strokeWidth="1.1" />

                  {/* Main Scale cm ticks */}
                  {[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((cmVal) => {
                    const xPos = 44 + cmVal * 62;
                    const isInt = Math.abs(cmVal - Math.round(cmVal)) < 0.01;
                    return (
                      <g key={cmVal}>
                        <line x1={xPos} y1="94" x2={xPos} y2={isInt ? 81 : 86} stroke="#0f172a" strokeWidth={isInt ? 1.3 : 0.8} />
                        {isInt && (
                          <text x={xPos} y="78" textAnchor="middle" fontSize="8" fill="#0f172a" className="font-mono font-bold">
                            {cmVal}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Specimen Sphere / Cylinder positioned between jaws */}
                  <circle
                    cx={44 + (trueDimCm * 62) / 2}
                    cy={138}
                    r={Math.max(12, (trueDimCm * 62) / 2)}
                    fill="url(#phySphereGrad)"
                    stroke="#7c2d12"
                    strokeWidth="1.2"
                  />

                  {/* Sliding Vernier Carriage */}
                  <g transform={`translate(${jawPosCm * 62}, 0)`}>
                    <rect x="44" y="64" width="68" height="34" rx="2" fill="rgba(226,232,240,0.92)" stroke="#334155" strokeWidth="1.3" />
                    <path d="M 44 98 L 44 134 Q 54 168 60 168 L 60 98 Z" fill="url(#phySteel)" stroke="#334155" strokeWidth="1.2" />
                    <path d="M 44 64 L 50 42 L 58 42 L 58 64 Z" fill="url(#phySteel)" stroke="#334155" strokeWidth="1.1" />
                    {/* Vernier window */}
                    <rect x="46" y="88" width="58" height="10" fill="#f8fafc" stroke="#64748b" strokeWidth="0.7" />
                    {Array.from({ length: 11 }).map((_, vi) => {
                      const vx = 48 + vi * 5.2;
                      return (
                        <line key={vi} x1={vx} y1="88" x2={vx} y2={vi % 5 === 0 ? 94 : 92} stroke="#ea580c" strokeWidth="0.9" />
                      );
                    })}
                    {/* Locking Screw */}
                    <rect x="74" y="56" width="8" height="8" rx="1.5" fill="#ea580c" />
                  </g>
                </g>
              ) : (
                <g>
                  {/* U-Frame of Screw Gauge */}
                  <path
                    d="M 48 64 C 18 64, 18 164, 90 164 C 145 164, 155 128, 155 112 L 135 112 C 135 128, 125 144, 90 144 C 42 144, 42 84, 58 84 Z"
                    fill="url(#phySteel)"
                    stroke="#334155"
                    strokeWidth="1.4"
                  />
                  {/* Fixed Anvil */}
                  <rect x="52" y="82" width="16" height="14" fill="#64748b" stroke="#334155" strokeWidth="1" />
                  {/* Wire / Sheet specimen */}
                  <rect
                    x="68"
                    y="75"
                    width={Math.max(4, trueDimCm * 85)}
                    height="28"
                    rx="3"
                    fill="#ea580c"
                    stroke="#7c2d12"
                    strokeWidth="1"
                  />
                  {/* Sleeve / Pitch Scale */}
                  <rect x="148" y="76" width="88" height="26" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
                  <line x1="152" y1="89" x2="232" y2="89" stroke="#0f172a" strokeWidth="1.2" />
                  {[0, 1, 2, 3, 4].map((mm) => (
                    <line key={mm} x1={154 + mm * 14} y1="82" x2={154 + mm * 14} y2="89" stroke="#0f172a" strokeWidth="1" />
                  ))}
                  {/* Moving Spindle & Thimble */}
                  <rect
                    x={68 + jawPosCm * 85}
                    y="83"
                    width={Math.max(12, 82 - jawPosCm * 85)}
                    height="12"
                    fill="#94a3b8"
                    stroke="#475569"
                    strokeWidth="1"
                  />
                  <g transform={`translate(${jawPosCm * 60}, 0)`}>
                    <rect x="180" y="68" width="66" height="42" rx="3" fill="url(#phySteel)" stroke="#334155" strokeWidth="1.3" />
                    <rect x="246" y="78" width="22" height="22" rx="3" fill="#ea580c" stroke="#9a3412" strokeWidth="1" />
                    {Array.from({ length: 7 }).map((_, ti) => (
                      <line key={ti} x1="180" y1={72 + ti * 6} x2="196" y2={72 + ti * 6} stroke="#0f172a" strokeWidth="0.9" />
                    ))}
                  </g>
                </g>
              )}

              {/* Contact / Clamp status caption */}
              <text x="160" y="196" textAnchor="middle" fontSize="10" fill="var(--chem-stage-ink)" className="font-mono font-semibold">
                {inContact
                  ? 'RATCHET CONTACT LOCKED · READY TO RECORD'
                  : crushed
                  ? 'WARNING: JAWS PAST SPECIMEN BOUNDARY!'
                  : `GAP OPEN (${jawPosCm.toFixed(spec.mode === 'caliper' ? 2 : 3)} cm) — ADJUST SLIDER`}
              </text>
            </svg>

            <div className="px-2">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>Jaw / Spindle Position</span>
                <span className="font-mono text-[var(--or)] tabular-nums">
                  {jawPosCm.toFixed(spec.mode === 'caliper' ? 2 : 3)} cm
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxSpanCm}
                step={stepFine}
                value={jawPosCm}
                onChange={(e) => setJawPosCm(Number(e.target.value))}
                className="w-full accent-[var(--or)]"
              />
            </div>
          </div>

          {/* 4x Coincidence Loupe + Digital Readout */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3">
              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[var(--chem-stage-mute)]">
                SCALE LOUPE (4×)
              </div>
              <svg viewBox="0 0 116 116" className="h-[108px] w-[108px] rounded-full border-2 border-[#4b5563] bg-[#f8fafc]">
                {/* Magnified Vernier/Screw Coincidence View */}
                <rect x="0" y="0" width="116" height="58" fill="#e2e8f0" />
                <rect x="0" y="58" width="116" height="58" fill="#ffffff" />
                <line x1="0" y1="58" x2="116" y2="58" stroke="#334155" strokeWidth="1.4" />

                {/* Main scale lines */}
                {Array.from({ length: 11 }).map((_, idx) => {
                  const x = 14 + idx * 9;
                  return (
                    <line
                      key={`ms-${idx}`}
                      x1={x}
                      y1="30"
                      x2={x}
                      y2="58"
                      stroke="#0f172a"
                      strokeWidth={idx === 5 ? 1.8 : 1.1}
                    />
                  );
                })}
                {/* Coincidence vernier mark */}
                {Array.from({ length: 11 }).map((_, idx) => {
                  const alignIdx = spec.mode === 'caliper' ? subDiv : subDiv % 10;
                  const x = 14 + idx * 9 - (idx - alignIdx) * 0.6;
                  const isMatch = idx === alignIdx;
                  return (
                    <line
                      key={`vs-${idx}`}
                      x1={x}
                      y1="58"
                      x2={x}
                      y2={isMatch ? 86 : 78}
                      stroke={isMatch ? '#ea580c' : '#475569'}
                      strokeWidth={isMatch ? 2.2 : 1}
                    />
                  );
                })}
                <text x="58" y="20" textAnchor="middle" fontSize="8" fill="#334155" className="font-mono font-bold">
                  MSR {msr.toFixed(1)} cm
                </text>
                <text x="58" y="102" textAnchor="middle" fontSize="8.5" fill="#ea580c" className="font-mono font-bold">
                  COINC #{subDiv}
                </text>
              </svg>
            </div>

            <div className="chem-lcd p-3 text-center">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                OBSERVED READING
              </div>
              <div className="mt-0.5 font-mono text-xl font-bold text-amber-400 tabular-nums">
                {observedReading.toFixed(decPlaces)}{' '}
                <span className="text-xs text-slate-400">cm</span>
              </div>
              <div className="mt-1 font-mono text-[10px] text-slate-300 tabular-nums">
                {msr.toFixed(1)} + ({subDiv}×{lcCm}) − ({zeroErrorCm >= 0 ? '+' : ''}
                {zeroErrorCm.toFixed(decPlaces)}) = {(observedReading - zeroErrorCm).toFixed(decPlaces)} cm
              </div>
              <div className="mt-2 flex justify-center gap-1">
                {(spec.mode === 'caliper' ? [-0.02, 0.0, 0.02] : [-0.004, 0.0, 0.004]).map((ze) => (
                  <button
                    key={ze}
                    type="button"
                    onClick={() => setZeroErrorCm(ze)}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold ${
                      Math.abs(zeroErrorCm - ze) < 0.0005
                        ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                        : 'border-slate-600 text-slate-400 hover:text-white'
                    }`}
                  >
                    ZE {ze >= 0 ? '+' : ''}
                    {ze.toFixed(decPlaces)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Control Floor */}
        <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
          <button
            type="button"
            onClick={snapToSpecimen}
            className="slate-btn-inv flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
          >
            <Sliders className="h-3.5 w-3.5" />
            Grip Specimen Gently
          </button>
          {[
            { lbl: `-${stepFine}`, val: -stepFine },
            { lbl: `+${stepFine}`, val: stepFine },
            { lbl: `+${stepMed}`, val: stepMed },
            { lbl: `+${stepBig}`, val: stepBig },
          ].map((btn) => (
            <button
              key={btn.lbl}
              type="button"
              onClick={() => nudgeJaw(btn.val)}
              className="chem-stage-btn min-h-[42px] rounded-xl px-3 font-mono text-xs font-semibold tabular-nums whitespace-nowrap"
            >
              {btn.lbl}
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT PANEL: OBSERVATION TABLE & VERIFICATION */}
      <div className="flex flex-col gap-4">
        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Observation Table</h3>
              <p className="text-xs text-[var(--mute)]">
                Grip specimen cleanly, read MSR + Coincidence, then log 3 trials.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRecord}
              className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Record Reading
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                  <th className="py-2 pr-2">Trial</th>
                  <th className="py-2 pr-2 text-right">MSR</th>
                  <th className="py-2 pr-2 text-right">{spec.mode === 'caliper' ? 'VSR' : 'CSR'}</th>
                  <th className="py-2 pr-2 text-right">Obs (cm)</th>
                  <th className="py-2 pr-2 text-right">Corr (cm)</th>
                  <th className="w-6 py-2" aria-label="Delete" />
                </tr>
              </thead>
              <tbody>
                {trials.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center font-sans text-xs text-[var(--mute)]">
                      No trials recorded yet. Grip the specimen and click Record Reading.
                    </td>
                  </tr>
                ) : (
                  trials.map((row) => (
                    <tr key={row.trialNo} className="border-b border-[var(--line)]/60">
                      <td className="py-2 pr-2 font-bold">#{row.trialNo}</td>
                      <td className="py-2 pr-2 text-right">{row.msr.toFixed(1)}</td>
                      <td className="py-2 pr-2 text-right">{row.vsr}</td>
                      <td className="py-2 pr-2 text-right">
                        {row.observed.toFixed(decPlaces)}
                      </td>
                      <td className="py-2 pr-2 text-right font-bold text-[var(--or)]">
                        {row.corrected.toFixed(decPlaces)} cm
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTrial(row.trialNo)}
                          className="p-1 text-[var(--mute)] hover:text-[var(--danger)]"
                          aria-label={`Delete trial ${row.trialNo}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {meanCorrected !== null && (
                <tfoot>
                  <tr className="border-t border-[var(--line)] bg-[var(--card2)] font-bold">
                    <td colSpan={4} className="py-2 pr-2 text-right text-[11px] text-[var(--mute)]">
                      MEAN ({trials.length} TRIALS)
                    </td>
                    <td className="py-2 pr-2 text-right text-[var(--ok)]">
                      {meanCorrected.toFixed(decPlaces)} cm
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Verify Mean Corrected Dimension</h3>
            <div className="flex items-center gap-1.5">
              {meanCorrected !== null && (
                <button
                  type="button"
                  onClick={() => setStudentAnswer(meanCorrected.toFixed(decPlaces))}
                  className="slate-btn min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold text-[var(--or)]"
                >
                  Use Mean
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[var(--or)]" />
                Formula Hint
              </button>
            </div>
          </div>
          {showHint && (
            <div className="slate-subcard p-3 text-xs leading-relaxed text-[var(--ink)]">
              {formulaHint}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              step="any"
              value={studentAnswer}
              onChange={(e) => setStudentAnswer(e.target.value)}
              placeholder="Mean Diameter / Thickness (cm)"
              className="slate-input min-h-[42px] flex-1 font-mono text-sm tabular-nums"
            />
            <span className="font-mono text-xs text-[var(--mute)]">cm</span>
            <button
              type="button"
              onClick={handleCheck}
              className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-4 w-4" />
              Check Result
            </button>
          </div>
          {checkResult && (
            <div className={`text-xs font-semibold ${checkResult.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
              {checkResult.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// 2. SIMPLE PENDULUM (L vs T^2 -> g) WORKBENCH
// =====================================================================
interface PendulumTrial {
  trialNo: number;
  lengthCm: number;
  oscTime20: number;
  periodS: number;
  tSq: number;
}

const PENDULUM_PRESETS = [
  { id: 'earth-g', label: 'Lab Room Brass Bob (Sea Level g)', baseG: 9.81 },
  { id: 'seconds-pendulum', label: "Second's Pendulum Brass Bob", baseG: 9.81 },
  { id: 'heavy-bob', label: 'Iron Bob (Comparative Mass)', baseG: 9.81 },
  { id: 'high-altitude', label: 'High-Altitude Reduced Gravity', baseG: 9.45 },
];

export const PendulumBench: React.FC<PhysicsBenchProps> = ({
  presetVariant,
  formulaHint,
  onLogJournal,
  onSyncSave,
  onToast,
}) => {
  const initialPreset =
    PENDULUM_PRESETS.find((p) => p.id === presetVariant) || PENDULUM_PRESETS[0];
  const [presetId, setPresetId] = useState<string>(initialPreset.id);
  const [trueG, setTrueG] = useState<number>(() => +(initialPreset.baseG + rndJitter(0, 0.14, 2)).toFixed(2));
  const [lengthCm, setLengthCm] = useState<number>(90);
  const [swinging, setSwinging] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [oscCount, setOscCount] = useState<number>(0);
  const [thetaDeg, setThetaDeg] = useState<number>(8);
  const [trials, setTrials] = useState<PendulumTrial[]>([]);
  const [studentG, setStudentG] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const rafRef = useRef<number>(0);
  const tStartRef = useRef<number>(0);

  const truePeriodS = useMemo(() => {
    const lMeters = lengthCm / 100;
    return 2 * Math.PI * Math.sqrt(lMeters / trueG);
  }, [lengthCm, trueG]);

  useEffect(() => {
    if (!presetVariant) return;
    const found = PENDULUM_PRESETS.find((p) => p.id === presetVariant);
    if (found) resetPendulum(found.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetVariant]);

  useEffect(() => {
    if (!swinging) {
      cancelAnimationFrame(rafRef.current);
      return;
    }
    tStartRef.current = performance.now() - elapsedSec * 1000;
    const step = (now: number) => {
      const t = (now - tStartRef.current) / 1000;
      const cycles = t / truePeriodS;
      const ang = 8 * Math.cos((2 * Math.PI * t) / truePeriodS);
      setElapsedSec(t);
      setOscCount(Math.floor(cycles));
      setThetaDeg(ang);
      if (cycles >= 20) {
        setSwinging(false);
        setElapsedSec(+(20 * truePeriodS).toFixed(2));
        setOscCount(20);
        setThetaDeg(8);
        onToast(`Completed 20 oscillations in ${(20 * truePeriodS).toFixed(2)} s`);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swinging, truePeriodS]);

  function resetPendulum(nextId = presetId) {
    const found = PENDULUM_PRESETS.find((p) => p.id === nextId) || PENDULUM_PRESETS[0];
    setPresetId(nextId);
    setSwinging(false);
    setTrueG(+(found.baseG + rndJitter(0, 0.16, 2)).toFixed(2));
    setElapsedSec(0);
    setOscCount(0);
    setThetaDeg(8);
    setTrials([]);
    setStudentG('');
    setCheckResult(null);
    setShowHint(false);
    onLogJournal('Simple Pendulum', 'Apparatus Reset', `${found.label} calibrated.`);
  }

  const timeFastForward20 = () => {
    setSwinging(false);
    const t20 = +(20 * truePeriodS + rndJitter(0, 0.08, 2)).toFixed(2);
    setElapsedSec(t20);
    setOscCount(20);
    setThetaDeg(8);
  };

  const handleRecord = () => {
    const t20 = oscCount >= 20 ? elapsedSec : +(20 * truePeriodS + rndJitter(0, 0.06, 2)).toFixed(2);
    const tSingle = +(t20 / 20).toFixed(3);
    const tSq = +(tSingle * tSingle).toFixed(3);
    const next: PendulumTrial = {
      trialNo: trials.length + 1,
      lengthCm,
      oscTime20: t20,
      periodS: tSingle,
      tSq,
    };
    const nextList = [...trials, next];
    setTrials(nextList);
    onLogJournal('Simple Pendulum', `L = ${lengthCm} cm`, `20 osc = ${t20.toFixed(2)} s, T = ${tSingle.toFixed(3)} s, T² = ${tSq.toFixed(3)} s²`);
    if (onSyncSave) {
      const meanG =
        nextList.reduce((acc, r) => acc + (4 * Math.PI * Math.PI * (r.lengthCm / 100)) / r.tSq, 0) /
        nextList.length;
      onSyncSave({
        headers: ['Trial', 'L (cm)', '20 Osc (s)', 'T (s)', 'T² (s²)'],
        rows: nextList.map((r) => ({
          cells: [`#${r.trialNo}`, String(r.lengthCm), r.oscTime20.toFixed(2), r.periodS.toFixed(3), r.tSq.toFixed(3)],
        })),
        calculations: `g = 4 * pi^2 * (L / T^2)\nMean g = ${meanG.toFixed(2)} m/s²`,
        result: `Acceleration due to gravity g = ${meanG.toFixed(2)} m/s²`,
      });
    }
  };

  const meanPendG =
    trials.length > 0
      ? trials.reduce((acc, r) => acc + (4 * Math.PI * Math.PI * (r.lengthCm / 100)) / r.tSq, 0) /
        trials.length
      : null;

  const handleDeleteTrial = (trialNo: number) => {
    setTrials((prev) =>
      prev.filter((r) => r.trialNo !== trialNo).map((r, idx) => ({ ...r, trialNo: idx + 1 }))
    );
  };

  const handleCheck = () => {
    const val = parseFloat(studentG);
    if (!Number.isFinite(val)) return;
    const errPct = Math.abs((val - trueG) / trueG) * 100;
    const ok = errPct <= 3.0;
    setCheckResult({
      ok,
      msg: ok
        ? `Correct! Local g = ${trueG.toFixed(2)} m/s² (${errPct.toFixed(2)}% error).`
        : `Off by ${errPct.toFixed(1)}%. Use L in meters: g = 4 * pi^2 * (L_m / T^2).`,
    });
  };

  const rad = (thetaDeg * Math.PI) / 180;
  const ropePx = 70 + (lengthCm / 130) * 120;
  const bobX = 135 + Math.sin(rad) * ropePx;
  const bobY = 30 + Math.cos(rad) * ropePx;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <div className="chem-stage flex flex-col justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={presetId}
            onChange={(e) => resetPendulum(e.target.value)}
            className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
          >
            {PENDULUM_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => resetPendulum(presetId)}
            className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="grid items-center gap-4 sm:grid-cols-[1fr_195px]">
          <div className="flex flex-col gap-2">
            <svg viewBox="0 0 270 250" className="mx-auto h-[230px] w-full max-w-[280px] select-none">
              <defs>
                <radialGradient id="pendBob" cx="35%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="65%" stopColor="#d97706" />
                  <stop offset="100%" stopColor="#78350f" />
                </radialGradient>
              </defs>
              {/* Stand Base & Clamp */}
              <rect x="40" y="232" width="190" height="10" rx="3" fill="#3f434a" />
              <rect x="52" y="16" width="8" height="218" fill="#94a3b8" />
              <rect x="56" y="24" width="84" height="7" rx="2" fill="#64748b" />
              {/* Vertical dashed equilibrium */}
              <line x1="135" y1="30" x2="135" y2="225" stroke="rgba(100,116,139,0.4)" strokeDasharray="4 4" strokeWidth="1" />
              {/* String */}
              <line x1="135" y1="30" x2={bobX} y2={bobY} stroke="var(--chem-stage-ink)" strokeWidth="1.6" />
              {/* Bob */}
              <circle cx={bobX} cy={bobY} r="12" fill="url(#pendBob)" stroke="#78350f" strokeWidth="1.2" />
              <text x="135" y="248" textAnchor="middle" fontSize="9.5" fill="var(--chem-stage-ink)" className="font-mono font-semibold">
                Effective Length L = {lengthCm} cm
              </text>
            </svg>

            <div className="px-2">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>Thread Length L</span>
                <span className="font-mono text-[var(--or)] tabular-nums">{lengthCm} cm</span>
              </div>
              <input
                type="range"
                min={50}
                max={130}
                step={5}
                value={lengthCm}
                onChange={(e) => {
                  setSwinging(false);
                  setElapsedSec(0);
                  setOscCount(0);
                  setLengthCm(Number(e.target.value));
                }}
                className="w-full accent-[var(--or)]"
              />
            </div>
          </div>

          {/* 4x Protractor/Cycle Loupe + Digital Stopwatch LCD */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3">
              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[var(--chem-stage-mute)]">
                AMPLITUDE LOUPE (4×)
              </div>
              <svg viewBox="0 0 110 110" className="h-[104px] w-[104px] rounded-full border-2 border-[#4b5563] bg-[#f8fafc]">
                <line x1="55" y1="15" x2="55" y2="95" stroke="#94a3b8" strokeDasharray="3 3" strokeWidth="1" />
                <path d="M 22 45 Q 55 82 88 45" fill="none" stroke="#cbd5e1" strokeWidth="1.5" />
                <line
                  x1="55"
                  y1="15"
                  x2={55 + Math.sin(rad) * 65}
                  y2={15 + Math.cos(rad) * 65}
                  stroke="#ea580c"
                  strokeWidth="2"
                />
                <circle
                  cx={55 + Math.sin(rad) * 65}
                  cy={15 + Math.cos(rad) * 65}
                  r="6"
                  fill="#ea580c"
                />
                <text x="55" y="100" textAnchor="middle" fontSize="8" fill="#1e293b" className="font-mono font-bold">
                  θ = {thetaDeg.toFixed(1)}°
                </text>
              </svg>
            </div>

            <div className="chem-lcd p-3 text-center">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                STOPWATCH · {oscCount}/20 OSC
              </div>
              <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {elapsedSec.toFixed(2)} <span className="text-xs text-slate-400">s</span>
              </div>
              <div className="mt-1 font-mono text-[10.5px] text-slate-300 tabular-nums">
                {oscCount >= 20 ? `T = ${(elapsedSec / 20).toFixed(3)} s` : swinging ? 'Counting Cycles...' : 'Ready'}
              </div>
            </div>
          </div>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
          <button
            type="button"
            onClick={() => {
              if (!swinging && oscCount >= 20) {
                setElapsedSec(0);
                setOscCount(0);
              }
              setSwinging((s) => !s);
            }}
            className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              swinging ? 'slate-btn-or' : 'slate-btn-inv'
            }`}
          >
            {swinging ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {swinging ? 'Stop Timer' : 'Start Oscillations'}
          </button>
          <button
            type="button"
            onClick={timeFastForward20}
            className="chem-stage-btn min-h-[42px] rounded-xl px-3 font-mono text-xs font-semibold whitespace-nowrap"
          >
            Measure 20 Osc
          </button>
          {[60, 80, 100, 120].map((len) => (
            <button
              key={len}
              type="button"
              onClick={() => {
                setSwinging(false);
                setElapsedSec(0);
                setOscCount(0);
                setLengthCm(len);
              }}
              className="chem-stage-btn min-h-[42px] rounded-xl px-2.5 font-mono text-xs font-semibold tabular-nums whitespace-nowrap"
            >
              {len}cm
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="flex flex-col gap-4">
        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Observation Table &amp; L–T² Plot</h3>
              <p className="text-xs text-[var(--mute)]">Record 3–5 lengths to plot L vs T² linearity.</p>
            </div>
            <button
              type="button"
              onClick={handleRecord}
              className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Record Reading
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                  <th className="py-2 pr-2">Trial</th>
                  <th className="py-2 pr-2 text-right">L (cm)</th>
                  <th className="py-2 pr-2 text-right">20 Osc (s)</th>
                  <th className="py-2 pr-2 text-right">T (s)</th>
                  <th className="py-2 pr-2 text-right">T² (s²)</th>
                  <th className="w-6 py-2" aria-label="Delete" />
                </tr>
              </thead>
              <tbody>
                {trials.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-5 text-center font-sans text-xs text-[var(--mute)]">
                      Time 20 oscillations and record readings across different thread lengths.
                    </td>
                  </tr>
                ) : (
                  trials.map((r) => (
                    <tr key={r.trialNo} className="border-b border-[var(--line)]/60">
                      <td className="py-2 pr-2 font-bold">#{r.trialNo}</td>
                      <td className="py-2 pr-2 text-right">{r.lengthCm}</td>
                      <td className="py-2 pr-2 text-right">{r.oscTime20.toFixed(2)}</td>
                      <td className="py-2 pr-2 text-right">{r.periodS.toFixed(3)}</td>
                      <td className="py-2 pr-2 text-right font-bold text-[var(--or)]">{r.tSq.toFixed(3)}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTrial(r.trialNo)}
                          className="p-1 text-[var(--mute)] hover:text-[var(--danger)]"
                          aria-label={`Delete trial ${r.trialNo}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {meanPendG !== null && (
                <tfoot>
                  <tr className="border-t border-[var(--line)] bg-[var(--card2)] font-bold">
                    <td colSpan={4} className="py-2 pr-2 text-right text-[11px] text-[var(--mute)]">
                      MEAN COMPUTED g
                    </td>
                    <td className="py-2 pr-2 text-right text-[var(--ok)]">
                      {meanPendG.toFixed(2)} m/s²
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Mini Auto-Plotted L vs T^2 Graph */}
          {trials.length > 0 && (
            <div className="slate-subcard p-2.5">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--mute)]">
                <span>L (cm) vs T² (s²) PLOT</span>
                <span className="font-mono">Slope = L / T²</span>
              </div>
              <svg viewBox="0 0 260 95" className="h-[90px] w-full">
                <line x1="28" y1="80" x2="248" y2="80" stroke="var(--mute)" strokeWidth="1" />
                <line x1="28" y1="10" x2="28" y2="80" stroke="var(--mute)" strokeWidth="1" />
                <line x1="28" y1="80" x2="236" y2="16" stroke="rgba(249,115,22,0.4)" strokeDasharray="3 3" strokeWidth="1.2" />
                {trials.map((r) => {
                  const x = 28 + Math.min(1, r.tSq / 6) * 210;
                  const y = 80 - Math.min(1, r.lengthCm / 140) * 65;
                  return <circle key={r.trialNo} cx={x} cy={y} r="3.5" fill="var(--or)" />;
                })}
                <text x="140" y="92" textAnchor="middle" fontSize="8" fill="var(--mute)">T² (s²)</text>
                <text x="14" y="45" textAnchor="middle" fontSize="8" fill="var(--mute)" transform="rotate(-90 14 45)">L</text>
              </svg>
            </div>
          )}
        </div>

        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Verify Gravity g (m/s²)</h3>
            <div className="flex items-center gap-1.5">
              {meanPendG !== null && (
                <button
                  type="button"
                  onClick={() => setStudentG(meanPendG.toFixed(2))}
                  className="slate-btn min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold text-[var(--or)]"
                >
                  Use Mean
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[var(--or)]" />
                Formula Hint
              </button>
            </div>
          </div>
          {showHint && <div className="slate-subcard p-3 text-xs text-[var(--ink)]">{formulaHint}</div>}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              step="any"
              value={studentG}
              onChange={(e) => setStudentG(e.target.value)}
              placeholder="Enter Calculated g (m/s²)"
              className="slate-input min-h-[42px] flex-1 font-mono text-sm tabular-nums"
            />
            <span className="font-mono text-xs text-[var(--mute)]">m/s²</span>
            <button
              type="button"
              onClick={handleCheck}
              className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-4 w-4" />
              Check Result
            </button>
          </div>
          {checkResult && (
            <div className={`text-xs font-semibold ${checkResult.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
              {checkResult.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// 3. OHM'S LAW & METER BRIDGE WORKBENCH
// =====================================================================
interface OhmsTrial {
  trialNo: number;
  vOrR: number;
  iOrL: number;
  computedR: number;
}

const CIRCUIT_PRESETS = [
  { id: 'ohms-constantan', label: 'Constantan Wire A (Ohm V–I)', kind: 'ohms' as const, baseR: 4.4 },
  { id: 'ohms-nichrome', label: 'Nichrome Coil B (Ohm V–I)', kind: 'ohms' as const, baseR: 7.2 },
  { id: 'ohms-manganin', label: 'Manganin Wire C (Ohm V–I)', kind: 'ohms' as const, baseR: 3.1 },
  { id: 'bridge-unknown', label: 'Meter Bridge Unknown Wire X', kind: 'bridge' as const, baseR: 6.5 },
  { id: 'bridge-series', label: 'Meter Bridge Series Pair (R1+R2)', kind: 'bridge' as const, baseR: 11.4 },
  { id: 'bridge-parallel', label: 'Meter Bridge Parallel Pair (R1||R2)', kind: 'bridge' as const, baseR: 2.8 },
];

export const OhmsMeterBridgeBench: React.FC<PhysicsBenchProps> = ({
  presetVariant,
  formulaHint,
  onLogJournal,
  onSyncSave,
  onToast,
}) => {
  const initialP = CIRCUIT_PRESETS.find((p) => p.id === presetVariant) || CIRCUIT_PRESETS[0];
  const [presetId, setPresetId] = useState<string>(initialP.id);
  const preset = useMemo(
    () => CIRCUIT_PRESETS.find((p) => p.id === presetId) || CIRCUIT_PRESETS[0],
    [presetId]
  );

  const [trueResOhm, setTrueResOhm] = useState<number>(() => +(initialP.baseR + rndJitter(0, 0.45, 2)).toFixed(2));
  const [keyClosed, setKeyClosed] = useState<boolean>(false);
  const [batteryV] = useState<number>(3.0);
  const [rheostatOhm, setRheostatOhm] = useState<number>(4.0);
  const [knownBoxOhm, setKnownBoxOhm] = useState<number>(5.0);
  const [jockeyCm, setJockeyCm] = useState<number>(45.0);
  const [trials, setTrials] = useState<OhmsTrial[]>([]);
  const [studentRes, setStudentRes] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!presetVariant) return;
    const found = CIRCUIT_PRESETS.find((p) => p.id === presetVariant);
    if (found) resetCircuit(found.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetVariant]);

  function resetCircuit(nextId = presetId) {
    const p = CIRCUIT_PRESETS.find((x) => x.id === nextId) || CIRCUIT_PRESETS[0];
    setPresetId(nextId);
    setTrueResOhm(+(p.baseR + rndJitter(0, 0.5, 2)).toFixed(2));
    setKeyClosed(false);
    setRheostatOhm(4.0);
    setKnownBoxOhm(p.baseR > 9 ? 10 : p.baseR < 3.5 ? 3 : 5);
    setJockeyCm(42.0);
    setTrials([]);
    setStudentRes('');
    setCheckResult(null);
    setShowHint(false);
    onLogJournal('Circuit Bench', 'Circuit Reset', `${p.label} initialized with fresh resistance wire.`);
  }

  // Ohm's law values
  const liveI = keyClosed ? +(batteryV / (trueResOhm + rheostatOhm)).toFixed(3) : 0;
  const liveV = keyClosed ? +(liveI * trueResOhm).toFixed(2) : 0;

  // Meter Bridge null point l where R_known / X = l / (100 - l) => l = 100 * R / (R + X)
  const nullCm = useMemo(
    () => +((100 * knownBoxOhm) / (knownBoxOhm + trueResOhm)).toFixed(1),
    [knownBoxOhm, trueResOhm]
  );
  const galvDeflection = keyClosed ? Math.max(-30, Math.min(30, (jockeyCm - nullCm) * 1.4)) : 0;
  const atNull = keyClosed && Math.abs(jockeyCm - nullCm) <= 0.35;

  const handleRecord = () => {
    if (!keyClosed) {
      onToast('Close the plug key first to energize circuit');
      return;
    }
    if (preset.kind === 'ohms') {
      const calcR = +(liveV / Math.max(0.001, liveI)).toFixed(2);
      const next: OhmsTrial = { trialNo: trials.length + 1, vOrR: liveV, iOrL: liveI, computedR: calcR };
      const nextList = [...trials, next];
      setTrials(nextList);
      onLogJournal("Ohm's Law", `Trial #${next.trialNo}`, `V = ${liveV.toFixed(2)} V, I = ${liveI.toFixed(2)} A => R = ${calcR} Ω`);
      if (onSyncSave) {
        const meanR = nextList.reduce((acc, r) => acc + r.computedR, 0) / nextList.length;
        onSyncSave({
          headers: ['Trial', 'Voltmeter (V)', 'Ammeter (A)', 'R = V/I (Ω)'],
          rows: nextList.map((r) => ({ cells: [`#${r.trialNo}`, r.vOrR.toFixed(2), r.iOrL.toFixed(3), r.computedR.toFixed(2)] })),
          calculations: `Mean Resistance R = ${meanR.toFixed(2)} Ω`,
          result: `Resistance of ${preset.label} = ${meanR.toFixed(2)} Ω`,
        });
      }
    } else {
      const calcX = +((knownBoxOhm * (100 - jockeyCm)) / Math.max(0.5, jockeyCm)).toFixed(2);
      const next: OhmsTrial = { trialNo: trials.length + 1, vOrR: knownBoxOhm, iOrL: jockeyCm, computedR: calcX };
      const nextList = [...trials, next];
      setTrials(nextList);
      onLogJournal('Meter Bridge', `Trial #${next.trialNo}`, `R = ${knownBoxOhm} Ω, l = ${jockeyCm.toFixed(1)} cm => X = ${calcX} Ω`);
      if (onSyncSave) {
        const meanX = nextList.reduce((acc, r) => acc + r.computedR, 0) / nextList.length;
        onSyncSave({
          headers: ['Trial', 'Known R (Ω)', 'Null l (cm)', 'Unknown X (Ω)'],
          rows: nextList.map((r) => ({ cells: [`#${r.trialNo}`, r.vOrR.toFixed(1), r.iOrL.toFixed(1), r.computedR.toFixed(2)] })),
          calculations: `X = R * (100 - l) / l\nMean X = ${meanX.toFixed(2)} Ω`,
          result: `Unknown Resistance X = ${meanX.toFixed(2)} Ω`,
        });
      }
    }
  };

  const meanRes =
    trials.length > 0 ? trials.reduce((acc, r) => acc + r.computedR, 0) / trials.length : null;

  const handleDeleteTrial = (trialNo: number) => {
    setTrials((prev) =>
      prev.filter((r) => r.trialNo !== trialNo).map((r, idx) => ({ ...r, trialNo: idx + 1 }))
    );
  };

  const handleCheck = () => {
    const val = parseFloat(studentRes);
    if (!Number.isFinite(val)) return;
    const errPct = Math.abs((val - trueResOhm) / trueResOhm) * 100;
    const ok = errPct <= 4.0;
    setCheckResult({
      ok,
      msg: ok
        ? `Verified! True resistance = ${trueResOhm.toFixed(2)} Ω (${errPct.toFixed(1)}% error).`
        : `Off by ${errPct.toFixed(1)}%. Check mean of your recorded trials.`,
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <div className="chem-stage flex flex-col justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={presetId}
            onChange={(e) => resetCircuit(e.target.value)}
            className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
          >
            {CIRCUIT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => resetCircuit(presetId)}
            className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Wire
          </button>
        </div>

        <div className="grid items-center gap-4 sm:grid-cols-[1fr_195px]">
          <div className="flex flex-col gap-2">
            {preset.kind === 'ohms' ? (
              <svg viewBox="0 0 280 215" className="mx-auto h-[215px] w-full max-w-[295px] select-none">
                {/* Circuit Loop */}
                <rect x="35" y="28" width="210" height="145" rx="12" fill="none" stroke="var(--chem-stage-ink)" strokeWidth="2.2" />
                {/* Unknown Resistance Wire */}
                <rect x="92" y="18" width="96" height="20" rx="4" fill="#f8fafc" stroke="#334155" strokeWidth="1.3" />
                <path d="M 102 28 L 108 22 L 116 34 L 124 22 L 132 34 L 140 22 L 148 34 L 156 22 L 164 34 L 174 28" fill="none" stroke="#ea580c" strokeWidth="2" />
                {/* Voltmeter in Parallel */}
                <path d="M 85 28 L 85 68 L 195 68 L 195 28" fill="none" stroke="#0284c7" strokeWidth="1.6" />
                <circle cx="140" cy="68" r="15" fill="#f8fafc" stroke="#0284c7" strokeWidth="2" />
                <text x="140" y="72" textAnchor="middle" fontSize="11" fill="#0284c7" className="font-mono font-bold">V</text>
                {/* Ammeter on Right Wire */}
                <circle cx="245" cy="96" r="15" fill="#f8fafc" stroke="#16a34a" strokeWidth="2" />
                <text x="245" y="100" textAnchor="middle" fontSize="11" fill="#16a34a" className="font-mono font-bold">A</text>
                {/* Battery */}
                <rect x="24" y="84" width="22" height="28" rx="4" fill="#1e293b" />
                <text x="35" y="101" textAnchor="middle" fontSize="9" fill="#fbbf24" className="font-mono font-bold">3V</text>
                {/* Plug Key */}
                <rect x="64" y="164" width="44" height="18" rx="4" fill="#e2e8f0" stroke="#334155" />
                <circle cx="86" cy="173" r="5" fill={keyClosed ? '#ea580c' : '#94a3b8'} />
                {/* Rheostat */}
                <rect x="148" y="160" width="70" height="24" rx="4" fill="#475569" stroke="#1e293b" />
                <rect x={152 + Math.min(56, (rheostatOhm / 12) * 56)} y="153" width="8" height="14" rx="2" fill="#ea580c" />
                <text x="140" y="205" textAnchor="middle" fontSize="9.5" fill="var(--chem-stage-ink)" className="font-mono font-semibold">
                  {keyClosed ? `RHEOSTAT: ${rheostatOhm.toFixed(1)} Ω · CIRCUIT CLOSED` : 'PLUG KEY OPEN · TAP CLOSE KEY'}
                </text>
              </svg>
            ) : (
              <svg viewBox="0 0 280 215" className="mx-auto h-[215px] w-full max-w-[295px] select-none">
                {/* Brass L-strips on Wooden Meter Bridge Board */}
                <rect x="20" y="142" width="240" height="36" rx="4" fill="#d97706" fillOpacity="0.22" stroke="#92400e" strokeWidth="1.2" />
                <rect x="30" y="154" width="220" height="3" fill="#ea580c" />
                <line x1="30" y1="168" x2="250" y2="168" stroke="var(--chem-stage-ink)" strokeWidth="1" />
                {[0, 20, 40, 60, 80, 100].map((cm) => (
                  <text key={cm} x={30 + cm * 2.2} y="177" textAnchor="middle" fontSize="7.5" fill="var(--chem-stage-ink)" className="font-mono">
                    {cm}
                  </text>
                ))}
                {/* Known R box & Unknown X */}
                <rect x="52" y="34" width="54" height="28" rx="4" fill="#1e293b" stroke="#475569" />
                <text x="79" y="51" textAnchor="middle" fontSize="10" fill="#fbbf24" className="font-mono font-bold">R={knownBoxOhm}Ω</text>
                <rect x="174" y="34" width="54" height="28" rx="4" fill="#f8fafc" stroke="#334155" />
                <text x="201" y="51" textAnchor="middle" fontSize="10" fill="#ea580c" className="font-mono font-bold">X=?</text>
                {/* Connecting wires */}
                <path d="M 30 154 L 30 48 L 52 48 M 106 48 L 174 48 M 228 48 L 250 48 L 250 154" fill="none" stroke="var(--chem-stage-ink)" strokeWidth="1.8" />
                {/* Galvanometer from center to sliding jockey */}
                <path d={`M 140 48 L 140 96 L ${30 + jockeyCm * 2.2} 145`} fill="none" stroke="#0284c7" strokeWidth="1.6" />
                <circle cx="140" cy="96" r="14" fill="#f8fafc" stroke="#0284c7" strokeWidth="2" />
                <text x="140" y="100" textAnchor="middle" fontSize="11" fill="#0284c7" className="font-mono font-bold">G</text>
                {/* Sliding Jockey */}
                <polygon points={`${30 + jockeyCm * 2.2},154 ${25 + jockeyCm * 2.2},140 ${35 + jockeyCm * 2.2},140`} fill="#ea580c" />
                <text x="140" y="205" textAnchor="middle" fontSize="9.5" fill="var(--chem-stage-ink)" className="font-mono font-semibold">
                  {atNull ? `NULL POINT LOCKED AT ${jockeyCm.toFixed(1)} cm` : `JOCKEY AT ${jockeyCm.toFixed(1)} cm`}
                </text>
              </svg>
            )}

            <div className="px-2">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>{preset.kind === 'ohms' ? 'Rheostat Resistance' : 'Jockey Position along 100 cm wire'}</span>
                <span className="font-mono text-[var(--or)] tabular-nums">
                  {preset.kind === 'ohms' ? `${rheostatOhm.toFixed(1)} Ω` : `${jockeyCm.toFixed(1)} cm`}
                </span>
              </div>
              {preset.kind === 'ohms' ? (
                <input
                  type="range"
                  min={0.5}
                  max={12}
                  step={0.1}
                  value={rheostatOhm}
                  onChange={(e) => setRheostatOhm(Number(e.target.value))}
                  className="w-full accent-[var(--or)]"
                />
              ) : (
                <input
                  type="range"
                  min={5}
                  max={95}
                  step={0.1}
                  value={jockeyCm}
                  onChange={(e) => setJockeyCm(Number(e.target.value))}
                  className="w-full accent-[var(--or)]"
                />
              )}
            </div>
          </div>

          {/* 4x Needle / Galvanometer Loupe + LCD */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3">
              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[var(--chem-stage-mute)]">
                {preset.kind === 'ohms' ? 'ANALOG METER LOUPE (4×)' : 'GALVANOMETER LOUPE (4×)'}
              </div>
              <svg viewBox="0 0 110 110" className="h-[104px] w-[104px] rounded-full border-2 border-[#4b5563] bg-[#f8fafc]">
                <path d="M 18 75 A 45 45 0 0 1 92 75" fill="none" stroke="#64748b" strokeWidth="2" />
                <line x1="55" y1="26" x2="55" y2="36" stroke="#16a34a" strokeWidth="2" />
                {preset.kind === 'ohms' ? (
                  <>
                    <line
                      x1="55"
                      y1="82"
                      x2={55 + Math.sin(((-40 + Math.min(80, liveI * 90)) * Math.PI) / 180) * 44}
                      y2={82 - Math.cos(((-40 + Math.min(80, liveI * 90)) * Math.PI) / 180) * 44}
                      stroke="#ea580c"
                      strokeWidth="2.2"
                    />
                    <text x="55" y="98" textAnchor="middle" fontSize="8" fill="#1e293b" className="font-mono font-bold">
                      {liveI.toFixed(2)} A / {liveV.toFixed(2)} V
                    </text>
                  </>
                ) : (
                  <>
                    <line
                      x1="55"
                      y1="82"
                      x2={55 + Math.sin((galvDeflection * Math.PI) / 180) * 44}
                      y2={82 - Math.cos((galvDeflection * Math.PI) / 180) * 44}
                      stroke={atNull ? '#16a34a' : '#ea580c'}
                      strokeWidth="2.2"
                    />
                    <text x="55" y="98" textAnchor="middle" fontSize="8" fill={atNull ? '#16a34a' : '#1e293b'} className="font-mono font-bold">
                      {atNull ? 'NULL (0.0 mA)' : `${galvDeflection > 0 ? '+' : ''}${galvDeflection.toFixed(1)} div`}
                    </text>
                  </>
                )}
              </svg>
            </div>

            <div className="chem-lcd p-3 text-center">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                {keyClosed ? (preset.kind === 'bridge' && atNull ? 'NULL POINT LOCKED' : 'CIRCUIT CLOSED') : 'CIRCUIT OPEN'}
              </div>
              {preset.kind === 'ohms' ? (
                <>
                  <div className="mt-0.5 font-mono text-lg font-bold text-amber-400 tabular-nums">
                    {liveV.toFixed(2)}V · {liveI.toFixed(2)}A
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
                    {keyClosed && liveI > 0 ? `V/I = ${(liveV / liveI).toFixed(2)} Ω` : 'Close key to read'}
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-0.5 font-mono text-lg font-bold text-amber-400 tabular-nums">
                    R={knownBoxOhm}Ω · l={jockeyCm.toFixed(1)}cm
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
                    100−l = {(100 - jockeyCm).toFixed(1)} cm · X≈{((knownBoxOhm * (100 - jockeyCm)) / Math.max(0.5, jockeyCm)).toFixed(2)}Ω
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
          <button
            type="button"
            onClick={() => setKeyClosed((k) => !k)}
            className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              keyClosed ? 'slate-btn-or' : 'slate-btn-inv'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            {keyClosed ? 'Open Key' : 'Close Key'}
          </button>
          {preset.kind === 'ohms' ? (
            [-1.0, -0.2, 0.2, 1.0].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRheostatOhm((r) => Math.max(0.5, Math.min(12, +(r + d).toFixed(1))))}
                className="chem-stage-btn min-h-[42px] rounded-xl px-3 font-mono text-xs font-semibold tabular-nums whitespace-nowrap"
              >
                {d > 0 ? `+${d}` : d} Ω
              </button>
            ))
          ) : (
            <>
              <button
                type="button"
                onClick={() => setKnownBoxOhm((r) => (r === 2 ? 5 : r === 5 ? 10 : 2))}
                className="chem-stage-btn min-h-[42px] rounded-xl px-3 font-mono text-xs font-semibold whitespace-nowrap"
              >
                Box R={knownBoxOhm}Ω
              </button>
              {[-5, -0.5, 0.5, 5].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setJockeyCm((c) => Math.max(5, Math.min(95, +(c + d).toFixed(1))))}
                  className="chem-stage-btn min-h-[42px] rounded-xl px-2.5 font-mono text-xs font-semibold tabular-nums whitespace-nowrap"
                >
                  {d > 0 ? `+${d}` : d}cm
                </button>
              ))}
            </>
          )}
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="flex flex-col gap-4">
        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">
                Observation Table {preset.kind === 'ohms' ? '& V–I Plot' : '(Meter Bridge)'}
              </h3>
              <p className="text-xs text-[var(--mute)]">
                Close key, vary {preset.kind === 'ohms' ? 'rheostat' : 'jockey to 0 mA null'}, then record.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRecord}
              className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Record Reading
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                  <th className="py-2 pr-2">Trial</th>
                  <th className="py-2 pr-2 text-right">{preset.kind === 'ohms' ? 'Voltmeter (V)' : 'Known R (Ω)'}</th>
                  <th className="py-2 pr-2 text-right">{preset.kind === 'ohms' ? 'Ammeter (A)' : 'Null l (cm)'}</th>
                  <th className="py-2 pr-2 text-right">R (Ω)</th>
                  <th className="w-6 py-2" aria-label="Delete" />
                </tr>
              </thead>
              <tbody>
                {trials.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-5 text-center font-sans text-xs text-[var(--mute)]">
                      No circuit readings logged yet.
                    </td>
                  </tr>
                ) : (
                  trials.map((r) => (
                    <tr key={r.trialNo} className="border-b border-[var(--line)]/60">
                      <td className="py-2 pr-2 font-bold">#{r.trialNo}</td>
                      <td className="py-2 pr-2 text-right">{r.vOrR.toFixed(2)}</td>
                      <td className="py-2 pr-2 text-right">{r.iOrL.toFixed(preset.kind === 'ohms' ? 3 : 1)}</td>
                      <td className="py-2 pr-2 text-right font-bold text-[var(--or)]">{r.computedR.toFixed(2)} Ω</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTrial(r.trialNo)}
                          className="p-1 text-[var(--mute)] hover:text-[var(--danger)]"
                          aria-label={`Delete trial ${r.trialNo}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {meanRes !== null && (
                <tfoot>
                  <tr className="border-t border-[var(--line)] bg-[var(--card2)] font-bold">
                    <td colSpan={3} className="py-2 pr-2 text-right text-[11px] text-[var(--mute)]">
                      MEAN RESISTANCE
                    </td>
                    <td className="py-2 pr-2 text-right text-[var(--ok)]">{meanRes.toFixed(2)} Ω</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {preset.kind === 'ohms' && trials.length > 0 && (
            <div className="slate-subcard p-2.5">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--mute)]">
                <span>V (V) vs I (A) GRAPH</span>
                <span className="font-mono">Slope = R ({meanRes?.toFixed(2)} Ω)</span>
              </div>
              <svg viewBox="0 0 260 95" className="h-[90px] w-full">
                <line x1="28" y1="80" x2="248" y2="80" stroke="var(--mute)" strokeWidth="1" />
                <line x1="28" y1="10" x2="28" y2="80" stroke="var(--mute)" strokeWidth="1" />
                {meanRes !== null && (
                  <line
                    x1="28"
                    y1="80"
                    x2={28 + Math.min(1, 3.0 / Math.max(0.5, meanRes)) * 210}
                    y2={80 - Math.min(1, (Math.min(1, 3.0 / Math.max(0.5, meanRes)) * meanRes) / 3.0) * 65}
                    stroke="rgba(249,115,22,0.45)"
                    strokeDasharray="3 3"
                    strokeWidth="1.3"
                  />
                )}
                {trials.map((r) => {
                  const x = 28 + Math.min(1, r.iOrL / 1.0) * 210;
                  const y = 80 - Math.min(1, r.vOrR / 3.0) * 65;
                  return <circle key={r.trialNo} cx={x} cy={y} r="3.5" fill="var(--or)" />;
                })}
                <text x="140" y="92" textAnchor="middle" fontSize="8" fill="var(--mute)">Current I (A)</text>
                <text x="14" y="45" textAnchor="middle" fontSize="8" fill="var(--mute)" transform="rotate(-90 14 45)">V</text>
              </svg>
            </div>
          )}
        </div>

        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Verify Resistance (Ω)</h3>
            <div className="flex items-center gap-1.5">
              {meanRes !== null && (
                <button
                  type="button"
                  onClick={() => setStudentRes(meanRes.toFixed(2))}
                  className="slate-btn min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold text-[var(--or)]"
                >
                  Use Mean
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[var(--or)]" />
                Formula Hint
              </button>
            </div>
          </div>
          {showHint && <div className="slate-subcard p-3 text-xs text-[var(--ink)]">{formulaHint}</div>}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              step="any"
              value={studentRes}
              onChange={(e) => setStudentRes(e.target.value)}
              placeholder="Mean Resistance (Ω)"
              className="slate-input min-h-[42px] flex-1 font-mono text-sm tabular-nums"
            />
            <span className="font-mono text-xs text-[var(--mute)]">Ω</span>
            <button
              type="button"
              onClick={handleCheck}
              className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-4 w-4" />
              Check Result
            </button>
          </div>
          {checkResult && (
            <div className={`text-xs font-semibold ${checkResult.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
              {checkResult.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// 4. CONCAVE MIRROR / CONVEX LENS OPTICAL BENCH
// =====================================================================
interface OpticsTrial {
  trialNo: number;
  uCm: number;
  vCm: number;
  fCm: number;
}

const OPTICS_PRESETS = [
  { id: 'concave-mirror-15', label: 'Concave Mirror (Unknown f ~ 15 cm)', mode: 'mirror' as const, baseF: 15.0 },
  { id: 'concave-mirror-20', label: 'Concave Mirror (C = 2f Study ~ 20 cm)', mode: 'mirror' as const, baseF: 20.0 },
  { id: 'convex-lens-18', label: 'Convex Lens (Double Convex ~ 18 cm)', mode: 'lens' as const, baseF: 18.0 },
  { id: 'convex-lens-12', label: 'Short Focal Convex Lens (+8 D)', mode: 'lens' as const, baseF: 12.5 },
  { id: 'convex-lens-15', label: 'Conjugate Lens Displacement (~ 15 cm)', mode: 'lens' as const, baseF: 15.0 },
];

export const OpticsBench: React.FC<PhysicsBenchProps> = ({
  presetVariant,
  formulaHint,
  onLogJournal,
  onSyncSave,
  onToast,
}) => {
  const initOpt = OPTICS_PRESETS.find((p) => p.id === presetVariant) || OPTICS_PRESETS[0];
  const [presetId, setPresetId] = useState<string>(initOpt.id);
  const preset = useMemo(() => OPTICS_PRESETS.find((p) => p.id === presetId) || OPTICS_PRESETS[0], [presetId]);

  const [trueFocalCm, setTrueFocalCm] = useState<number>(() => +(initOpt.baseF + rndJitter(0, 1.4, 1)).toFixed(1));
  const [uCm, setUCm] = useState<number>(30);
  const [sliderVCm, setSliderVCm] = useState<number>(30);
  const [trials, setTrials] = useState<OpticsTrial[]>([]);
  const [studentF, setStudentF] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!presetVariant) return;
    const found = OPTICS_PRESETS.find((p) => p.id === presetVariant);
    if (found) resetOptics(found.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetVariant]);

  function resetOptics(nextId = presetId) {
    const p = OPTICS_PRESETS.find((x) => x.id === nextId) || OPTICS_PRESETS[0];
    setPresetId(nextId);
    const nf = +(p.baseF + rndJitter(0, 1.6, 1)).toFixed(1);
    setTrueFocalCm(nf);
    setUCm(Math.round(nf * 2));
    setSliderVCm(Math.round(nf * 1.8));
    setTrials([]);
    setStudentF('');
    setCheckResult(null);
    setShowHint(false);
    onLogJournal('Optical Bench', 'Reset Bench', `${p.label} mounted.`);
  }

  const exactVCm = useMemo(() => {
    if (uCm <= trueFocalCm + 1) return 120;
    return +((uCm * trueFocalCm) / (uCm - trueFocalCm)).toFixed(1);
  }, [uCm, trueFocalCm]);

  const parallaxDiff = +(sliderVCm - exactVCm).toFixed(1);
  const inFocus = Math.abs(parallaxDiff) <= 0.6;

  const snapToNoParallax = () => {
    setSliderVCm(Math.min(90, Math.max(10, exactVCm)));
    onToast('Needle tips aligned cleanly with zero parallax!');
  };

  const handleRecord = () => {
    if (!inFocus) {
      onToast('Eliminate parallax gap in the 4× loupe before recording!');
      return;
    }
    const calcF = +((uCm * sliderVCm) / (uCm + sliderVCm)).toFixed(2);
    const next: OpticsTrial = { trialNo: trials.length + 1, uCm, vCm: sliderVCm, fCm: calcF };
    const nextList = [...trials, next];
    setTrials(nextList);
    onLogJournal('Optics Bench', `Trial #${next.trialNo}`, `u = ${uCm} cm, v = ${sliderVCm.toFixed(1)} cm => f = ${calcF} cm`);
    if (onSyncSave) {
      const meanF = nextList.reduce((acc, r) => acc + r.fCm, 0) / nextList.length;
      onSyncSave({
        headers: ['Trial', 'Object u (cm)', 'Image v (cm)', 'Focal Length f (cm)'],
        rows: nextList.map((r) => ({ cells: [`#${r.trialNo}`, r.uCm.toFixed(1), r.vCm.toFixed(1), r.fCm.toFixed(2)] })),
        calculations: `f = (u * v) / (u + v)\nMean f = ${meanF.toFixed(2)} cm`,
        result: `Focal length = ${meanF.toFixed(2)} cm`,
      });
    }
  };

  const meanF =
    trials.length > 0 ? trials.reduce((acc, r) => acc + r.fCm, 0) / trials.length : null;
  const estF = +((uCm * sliderVCm) / (uCm + sliderVCm)).toFixed(1);

  const handleDeleteTrial = (trialNo: number) => {
    setTrials((prev) =>
      prev.filter((r) => r.trialNo !== trialNo).map((r, idx) => ({ ...r, trialNo: idx + 1 }))
    );
  };

  const handleCheck = () => {
    const val = parseFloat(studentF);
    if (!Number.isFinite(val)) return;
    const errPct = Math.abs((val - trueFocalCm) / trueFocalCm) * 100;
    const ok = errPct <= 4.0;
    setCheckResult({
      ok,
      msg: ok
        ? `Verified! True focal length f = ${trueFocalCm.toFixed(1)} cm (${errPct.toFixed(1)}% error).`
        : `Off by ${errPct.toFixed(1)}%. Formula in magnitudes: f = (u * v) / (u + v).`,
    });
  };

  // Visual coordinates along 280px optical rail
  const elementX = preset.mode === 'mirror' ? 235 : 140;
  const objX = Math.max(20, elementX - uCm * 1.9);
  const imgX = preset.mode === 'mirror' ? Math.max(20, elementX - sliderVCm * 1.9) : Math.min(265, elementX + sliderVCm * 1.8);

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <div className="chem-stage flex flex-col justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={presetId}
            onChange={(e) => resetOptics(e.target.value)}
            className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
          >
            {OPTICS_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => resetOptics(presetId)}
            className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New {preset.mode === 'mirror' ? 'Mirror' : 'Lens'}
          </button>
        </div>

        <div className="grid items-center gap-4 sm:grid-cols-[1fr_195px]">
          <div className="flex flex-col gap-2">
            <svg viewBox="0 0 280 185" className="mx-auto h-[195px] w-full max-w-[300px] select-none">
              {/* Principal Axis & Bench Rail */}
              <line x1="12" y1="88" x2="268" y2="88" stroke="#64748b" strokeDasharray="4 3" strokeWidth="1" />
              <rect x="14" y="148" width="252" height="12" rx="3" fill="#475569" />

              {/* Optical Element (Concave Mirror OR Convex Lens) */}
              {preset.mode === 'mirror' ? (
                <path d="M 230 34 Q 246 88 230 142" fill="none" stroke="#0284c7" strokeWidth="4" />
              ) : (
                <ellipse cx={elementX} cy="88" rx="7" ry="52" fill="rgba(56,189,248,0.32)" stroke="#0284c7" strokeWidth="2" />
              )}

              {/* Object Upright */}
              <line x1={objX} y1="148" x2={objX} y2="62" stroke="#1e293b" strokeWidth="2.5" />
              <polygon points={`${objX},55 ${objX - 4},64 ${objX + 4},64`} fill="#ea580c" />

              {/* Ray lines */}
              <line x1={objX} y1="62" x2={elementX} y2="62" stroke="#f59e0b" strokeWidth="1.2" />
              <line x1={elementX} y1="62" x2={imgX} y2="112" stroke="#f59e0b" strokeWidth="1.2" />

              {/* Image Pin */}
              <line x1={imgX} y1="148" x2={imgX} y2="88" stroke="#0284c7" strokeWidth="2.2" />
              <circle cx={imgX} cy="112" r="3" fill={inFocus ? '#16a34a' : '#ef4444'} />

              <text x="140" y="176" textAnchor="middle" fontSize="9.5" fill="var(--chem-stage-ink)" className="font-mono font-semibold">
                u = {uCm} cm · Image Upright v = {sliderVCm.toFixed(1)} cm
              </text>
            </svg>

            <div className="space-y-1.5 px-2">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>Object Distance u</span>
                <span className="font-mono text-[var(--or)] tabular-nums">{uCm} cm</span>
              </div>
              <input
                type="range"
                min={20}
                max={60}
                step={1}
                value={uCm}
                onChange={(e) => setUCm(Number(e.target.value))}
                className="w-full accent-[var(--or)]"
              />
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>Image Pin / Screen Distance v</span>
                <span className="font-mono text-[var(--or)] tabular-nums">{sliderVCm.toFixed(1)} cm</span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                step={0.5}
                value={sliderVCm}
                onChange={(e) => setSliderVCm(Number(e.target.value))}
                className="w-full accent-[var(--or)]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3">
              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[var(--chem-stage-mute)]">
                PARALLAX LOUPE (4×)
              </div>
              <svg viewBox="0 0 110 110" className="h-[104px] w-[104px] rounded-full border-2 border-[#4b5563] bg-[#f8fafc]">
                {/* Tip-to-tip Inverted Real Image vs Upright Needle */}
                <line x1="14" y1="55" x2="96" y2="55" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 2" />
                {/* Real inverted tip shifts horizontally with parallax error */}
                <line x1={55 + Math.max(-24, Math.min(24, parallaxDiff * 2.5))} y1="12" x2={55 + Math.max(-24, Math.min(24, parallaxDiff * 2.5))} y2="55" stroke="#ef4444" strokeWidth="3" />
                {/* Reference image pin upright */}
                <line x1="55" y1="55" x2="55" y2="98" stroke="#0f172a" strokeWidth="3" />
                <text x="55" y="106" textAnchor="middle" fontSize="7.5" fill={inFocus ? '#16a34a' : '#ea580c'} className="font-mono font-bold">
                  {inFocus ? 'NO PARALLAX!' : `SHIFT ${parallaxDiff > 0 ? '+' : ''}${parallaxDiff} cm`}
                </text>
              </svg>
            </div>

            <div className="chem-lcd p-3 text-center">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                OPTICAL READOUT
              </div>
              <div className="mt-0.5 font-mono text-lg font-bold text-amber-400 tabular-nums">
                u={uCm} · v={sliderVCm.toFixed(1)} cm
              </div>
              <div className="mt-1 font-mono text-[10px] text-slate-300 tabular-nums">
                m = -{(sliderVCm / uCm).toFixed(2)} · P = +{(100 / estF).toFixed(2)} D
              </div>
            </div>
          </div>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
          <button
            type="button"
            onClick={snapToNoParallax}
            className="slate-btn-inv flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
          >
            Align Zero Parallax
          </button>
          {[-2.0, -0.5, 0.5, 2.0].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSliderVCm((v) => Math.max(10, Math.min(90, +(v + d).toFixed(1))))}
              className="chem-stage-btn min-h-[42px] rounded-xl px-2.5 font-mono text-xs font-semibold tabular-nums whitespace-nowrap"
            >
              {d > 0 ? `+${d}` : d} cm
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="flex flex-col gap-4">
        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Observation Table &amp; 1/u–1/v Plot</h3>
              <p className="text-xs text-[var(--mute)]">Align tips in 4× loupe, then record (u, v) pairs.</p>
            </div>
            <button
              type="button"
              onClick={handleRecord}
              className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Record Reading
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                  <th className="py-2 pr-2">Trial</th>
                  <th className="py-2 pr-2 text-right">u (cm)</th>
                  <th className="py-2 pr-2 text-right">v (cm)</th>
                  <th className="py-2 pr-2 text-right">f = uv/(u+v)</th>
                  <th className="w-6 py-2" aria-label="Delete" />
                </tr>
              </thead>
              <tbody>
                {trials.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-5 text-center font-sans text-xs text-[var(--mute)]">
                      No optical pairs logged yet.
                    </td>
                  </tr>
                ) : (
                  trials.map((r) => (
                    <tr key={r.trialNo} className="border-b border-[var(--line)]/60">
                      <td className="py-2 pr-2 font-bold">#{r.trialNo}</td>
                      <td className="py-2 pr-2 text-right">{r.uCm.toFixed(1)}</td>
                      <td className="py-2 pr-2 text-right">{r.vCm.toFixed(1)}</td>
                      <td className="py-2 pr-2 text-right font-bold text-[var(--or)]">{r.fCm.toFixed(2)} cm</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTrial(r.trialNo)}
                          className="p-1 text-[var(--mute)] hover:text-[var(--danger)]"
                          aria-label={`Delete trial ${r.trialNo}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {meanF !== null && (
                <tfoot>
                  <tr className="border-t border-[var(--line)] bg-[var(--card2)] font-bold">
                    <td colSpan={3} className="py-2 pr-2 text-right text-[11px] text-[var(--mute)]">
                      MEAN FOCAL LENGTH ({(100 / meanF).toFixed(1)} D)
                    </td>
                    <td className="py-2 pr-2 text-right text-[var(--ok)]">{meanF.toFixed(2)} cm</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {trials.length > 0 && (
            <div className="slate-subcard p-2.5">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--mute)]">
                <span>1/u vs 1/v PLOT (cm⁻¹)</span>
                <span className="font-mono">Intercept = 1/f</span>
              </div>
              <svg viewBox="0 0 260 95" className="h-[90px] w-full">
                <line x1="28" y1="80" x2="248" y2="80" stroke="var(--mute)" strokeWidth="1" />
                <line x1="28" y1="10" x2="28" y2="80" stroke="var(--mute)" strokeWidth="1" />
                {meanF !== null && (
                  <line
                    x1={28}
                    y1={80 - Math.min(1, 1 / meanF / 0.1) * 65}
                    x2={28 + Math.min(1, 1 / meanF / 0.1) * 210}
                    y2={80}
                    stroke="rgba(249,115,22,0.45)"
                    strokeDasharray="3 3"
                    strokeWidth="1.2"
                  />
                )}
                {trials.map((r) => {
                  const invU = 1 / r.uCm;
                  const invV = 1 / r.vCm;
                  const x = 28 + Math.min(1, invU / 0.1) * 210;
                  const y = 80 - Math.min(1, invV / 0.1) * 65;
                  return <circle key={r.trialNo} cx={x} cy={y} r="3.5" fill="var(--or)" />;
                })}
                <text x="140" y="92" textAnchor="middle" fontSize="8" fill="var(--mute)">1/u (cm⁻¹)</text>
                <text x="14" y="45" textAnchor="middle" fontSize="8" fill="var(--mute)" transform="rotate(-90 14 45)">1/v</text>
              </svg>
            </div>
          )}
        </div>

        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Verify Focal Length f (cm)</h3>
            <div className="flex items-center gap-1.5">
              {meanF !== null && (
                <button
                  type="button"
                  onClick={() => setStudentF(meanF.toFixed(2))}
                  className="slate-btn min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold text-[var(--or)]"
                >
                  Use Mean
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[var(--or)]" />
                Formula Hint
              </button>
            </div>
          </div>
          {showHint && <div className="slate-subcard p-3 text-xs text-[var(--ink)]">{formulaHint}</div>}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              step="any"
              value={studentF}
              onChange={(e) => setStudentF(e.target.value)}
              placeholder="Calculated Focal Length (cm)"
              className="slate-input min-h-[42px] flex-1 font-mono text-sm tabular-nums"
            />
            <span className="font-mono text-xs text-[var(--mute)]">cm</span>
            <button
              type="button"
              onClick={handleCheck}
              className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-4 w-4" />
              Check Result
            </button>
          </div>
          {checkResult && (
            <div className={`text-xs font-semibold ${checkResult.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
              {checkResult.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// 5. RESONANCE TUBE & SONOMETER WORKBENCH
// =====================================================================
interface WaveTrial {
  trialNo: number;
  freqHz: number;
  l1Cm: number;
  l2Cm: number;
  computedVal: number;
}

const WAVE_PRESETS = [
  { id: 'fork-512', label: 'Resonance Tube (512 Hz Fork)', mode: 'tube' as const, freqHz: 512, baseSpeed: 344 },
  { id: 'fork-426', label: 'Resonance End Correction (426 Hz)', mode: 'tube' as const, freqHz: 426, baseSpeed: 344 },
  { id: 'fork-unknown', label: 'Unknown Tuning Fork (Find f)', mode: 'tube-unknown' as const, freqHz: 480, baseSpeed: 343 },
  { id: 'sonometer-wire', label: 'Sonometer Wire (Paper Rider Jump)', mode: 'sonometer' as const, freqHz: 512, baseSpeed: 286 },
  { id: 'sonometer-tension', label: 'Sonometer Law of Tension', mode: 'sonometer' as const, freqHz: 426, baseSpeed: 298 },
];

export const ResonanceSonometerBench: React.FC<PhysicsBenchProps> = ({
  presetVariant,
  formulaHint,
  onLogJournal,
  onSyncSave,
  onToast,
}) => {
  const initW = WAVE_PRESETS.find((p) => p.id === presetVariant) || WAVE_PRESETS[0];
  const [presetId, setPresetId] = useState<string>(initW.id);
  const preset = useMemo(() => WAVE_PRESETS.find((p) => p.id === presetId) || WAVE_PRESETS[0], [presetId]);

  const [trueSpeed, setTrueSpeed] = useState<number>(() => +(initW.baseSpeed + rndJitter(0, 4, 1)).toFixed(1));
  const [colLenCm, setColLenCm] = useState<number>(16.0);
  const [forkStruck, setForkStruck] = useState<boolean>(false);
  const [l1Recorded, setL1Recorded] = useState<number | null>(null);
  const [trials, setTrials] = useState<WaveTrial[]>([]);
  const [studentVal, setStudentVal] = useState<string>('');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!presetVariant) return;
    const found = WAVE_PRESETS.find((p) => p.id === presetVariant);
    if (found) resetWaveBench(found.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetVariant]);

  function resetWaveBench(nextId = presetId) {
    const p = WAVE_PRESETS.find((x) => x.id === nextId) || WAVE_PRESETS[0];
    setPresetId(nextId);
    setTrueSpeed(+(p.baseSpeed + rndJitter(0, 5, 1)).toFixed(1));
    setColLenCm(15.0);
    setForkStruck(false);
    setL1Recorded(null);
    setTrials([]);
    setStudentVal('');
    setCheckResult(null);
    setShowHint(false);
    onLogJournal('Waves Bench', 'Reset Bench', `${p.label} calibrated.`);
  }

  const endCorrCm = preset.mode === 'sonometer' ? 0 : 0.9;
  const trueL1 = useMemo(
    () => +((trueSpeed * 100) / (4 * preset.freqHz) - endCorrCm).toFixed(1),
    [trueSpeed, preset.freqHz, endCorrCm]
  );
  const trueL2 = useMemo(
    () => +((3 * trueSpeed * 100) / (4 * preset.freqHz) - endCorrCm).toFixed(1),
    [trueSpeed, preset.freqHz, endCorrCm]
  );

  // Resonance response 0..100
  const resScore = useMemo(() => {
    if (!forkStruck) return 0;
    const d1 = Math.abs(colLenCm - trueL1);
    const d2 = preset.mode === 'sonometer' ? 999 : Math.abs(colLenCm - trueL2);
    const dMin = Math.min(d1, d2);
    return Math.round(100 * Math.exp(-(dMin * dMin) / 4.2));
  }, [forkStruck, colLenCm, trueL1, trueL2, preset.mode]);

  const atResonance = forkStruck && resScore >= 92;

  const handleMarkFirstOrSecond = () => {
    if (!forkStruck) {
      onToast('Strike the tuning fork first!');
      return;
    }
    if (preset.mode === 'sonometer') {
      const calcV = +(2 * preset.freqHz * (colLenCm / 100)).toFixed(1);
      const next: WaveTrial = {
        trialNo: trials.length + 1,
        freqHz: preset.freqHz,
        l1Cm: colLenCm,
        l2Cm: colLenCm,
        computedVal: calcV,
      };
      setTrials((prev) => [...prev, next]);
      onLogJournal('Sonometer', `Trial #${next.trialNo}`, `Bridge l = ${colLenCm.toFixed(1)} cm -> v = ${calcV} m/s`);
      return;
    }
    if (l1Recorded === null || Math.abs(colLenCm - trueL1) < Math.abs(colLenCm - trueL2)) {
      setL1Recorded(colLenCm);
      onToast(`First Resonance l1 marked at ${colLenCm.toFixed(1)} cm. Now lower water near 3x l1!`);
    } else {
      const val =
        preset.mode === 'tube-unknown'
          ? +(trueSpeed / (2 * ((colLenCm - l1Recorded) / 100))).toFixed(1)
          : +(2 * preset.freqHz * ((colLenCm - l1Recorded) / 100)).toFixed(1);
      const next: WaveTrial = {
        trialNo: trials.length + 1,
        freqHz: preset.freqHz,
        l1Cm: l1Recorded,
        l2Cm: colLenCm,
        computedVal: val,
      };
      const nextList = [...trials, next];
      setTrials(nextList);
      setL1Recorded(null);
      onLogJournal('Resonance Tube', `Trial #${next.trialNo}`, `l1=${next.l1Cm} cm, l2=${next.l2Cm} cm -> ${val}`);
      if (onSyncSave) {
        onSyncSave({
          headers: ['Trial', 'Fork f (Hz)', 'l1 (cm)', 'l2 (cm)', preset.mode === 'tube-unknown' ? 'Freq (Hz)' : 'Speed v (m/s)'],
          rows: nextList.map((r) => ({ cells: [`#${r.trialNo}`, String(r.freqHz), r.l1Cm.toFixed(1), r.l2Cm.toFixed(1), r.computedVal.toFixed(1)] })),
          calculations: `v = 2 * f * (l2 - l1)`,
          result: `${preset.mode === 'tube-unknown' ? 'Frequency' : 'Speed of sound'} = ${val}`,
        });
      }
    }
  };

  const meanWaveVal =
    trials.length > 0 ? trials.reduce((acc, r) => acc + r.computedVal, 0) / trials.length : null;
  const meanEndCorr =
    trials.length > 0 && preset.mode !== 'sonometer'
      ? trials.reduce((acc, r) => acc + (r.l2Cm - 3 * r.l1Cm) / 2, 0) / trials.length
      : null;

  const handleDeleteTrial = (trialNo: number) => {
    setTrials((prev) =>
      prev.filter((r) => r.trialNo !== trialNo).map((r, idx) => ({ ...r, trialNo: idx + 1 }))
    );
  };

  const handleCheck = () => {
    const val = parseFloat(studentVal);
    if (!Number.isFinite(val)) return;
    const target = preset.mode === 'tube-unknown' ? preset.freqHz : trueSpeed;
    const errPct = Math.abs((val - target) / target) * 100;
    const ok = errPct <= 4.0;
    setCheckResult({
      ok,
      msg: ok
        ? `Verified! True value = ${target.toFixed(1)} (${errPct.toFixed(1)}% error).`
        : `Off by ${errPct.toFixed(1)}%. Remember l1 & l2 must be converted from cm to meters (/ 100).`,
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <div className="chem-stage flex flex-col justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={presetId}
            onChange={(e) => resetWaveBench(e.target.value)}
            className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
          >
            {WAVE_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => resetWaveBench(presetId)}
            className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="grid items-center gap-4 sm:grid-cols-[1fr_195px]">
          <div className="flex flex-col gap-2">
            <svg viewBox="0 0 260 220" className="mx-auto h-[215px] w-full max-w-[270px] select-none">
              {preset.mode !== 'sonometer' ? (
                <g>
                  {/* Vertical Glass Resonance Tube */}
                  <rect x="108" y="34" width="38" height="162" fill="rgba(255,255,255,0.22)" stroke="var(--chem-glass-stroke)" strokeWidth="2" />
                  {/* Water Column */}
                  <rect
                    x="110"
                    y={34 + (colLenCm / 70) * 155}
                    width="34"
                    height={Math.max(4, 160 - (colLenCm / 70) * 155)}
                    fill="rgba(56,189,248,0.52)"
                  />
                  {/* Tuning Fork above rim */}
                  <path d="M 122 10 L 122 24 Q 127 28 132 24 L 132 10" fill="none" stroke={forkStruck ? '#ea580c' : '#475569'} strokeWidth="2.8" />
                  <line x1="127" y1="26" x2="127" y2="33" stroke="#475569" strokeWidth="2.5" />
                  {/* Standing Wave indicator */}
                  {forkStruck && (
                    <path
                      d={`M 127 36 Q ${127 + resScore * 0.14} ${36 + ((colLenCm / 70) * 155) / 2} 127 ${34 + (colLenCm / 70) * 155}`}
                      fill="none"
                      stroke="#ea580c"
                      strokeWidth="1.6"
                    />
                  )}
                </g>
              ) : (
                <g>
                  {/* Wooden Sonometer Box */}
                  <rect x="26" y="106" width="208" height="60" rx="5" fill="#d97706" fillOpacity="0.25" stroke="#92400e" strokeWidth="1.6" />
                  {/* Bridges */}
                  <polygon points="48,106 43,92 53,92" fill="#78350f" />
                  <polygon points={`${48 + colLenCm * 2.5},106 ${43 + colLenCm * 2.5},92 ${53 + colLenCm * 2.5},92`} fill="#78350f" />
                  {/* Wire */}
                  <line x1="20" y1="92" x2="242" y2="92" stroke="#0f172a" strokeWidth="1.8" />
                  {/* Paper Rider */}
                  <polygon
                    points={`${48 + colLenCm * 1.25},${atResonance ? 74 : 92} ${43 + colLenCm * 1.25},${atResonance ? 80 : 98} ${53 + colLenCm * 1.25},${atResonance ? 80 : 98}`}
                    fill="#ea580c"
                  />
                </g>
              )}
              <text x="130" y="212" textAnchor="middle" fontSize="9.5" fill="var(--chem-stage-ink)" className="font-mono font-semibold">
                {preset.mode === 'sonometer'
                  ? `Bridge Span l = ${colLenCm.toFixed(1)} cm`
                  : `Air Column L = ${colLenCm.toFixed(1)} cm`}
              </text>
            </svg>

            <div className="px-2">
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>{preset.mode === 'sonometer' ? 'Movable Bridge Span l' : 'Air Column Length'}</span>
                <span className="font-mono text-[var(--or)] tabular-nums">{colLenCm.toFixed(1)} cm</span>
              </div>
              <input
                type="range"
                min={8}
                max={65}
                step={0.1}
                value={colLenCm}
                onChange={(e) => setColLenCm(Number(e.target.value))}
                className="w-full accent-[var(--or)]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3">
              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[var(--chem-stage-mute)]">
                {preset.mode === 'sonometer' ? 'PAPER RIDER LOUPE (4×)' : 'MENISCUS LOUPE (4×)'}
              </div>
              <svg viewBox="0 0 110 110" className="h-[104px] w-[104px] rounded-full border-2 border-[#4b5563] bg-[#f8fafc]">
                <line x1="16" y1="55" x2="94" y2="55" stroke="#ea580c" strokeDasharray="3 2" strokeWidth="1.2" />
                {preset.mode === 'sonometer' ? (
                  <>
                    <line x1="12" y1="68" x2="98" y2="68" stroke="#0f172a" strokeWidth="2.5" />
                    <polygon
                      points={atResonance ? '55,22 44,36 66,36' : '55,54 44,68 66,68'}
                      fill="#ea580c"
                    />
                    <text x="55" y="96" textAnchor="middle" fontSize="8" fill={atResonance ? '#16a34a' : '#334155'} className="font-mono font-bold">
                      {atResonance ? 'RIDER JUMPED!' : 'RESONANCE HUNT'}
                    </text>
                  </>
                ) : (
                  <>
                    <rect x="35" y="55" width="40" height="55" fill="rgba(56,189,248,0.65)" />
                    <path d="M 35 50 Q 55 59 75 50 L 75 56 L 35 56 Z" fill="rgba(56,189,248,0.4)" />
                    <text x="55" y="24" textAnchor="middle" fontSize="8.5" fill="#1e293b" className="font-mono font-bold">
                      L = {colLenCm.toFixed(1)} cm
                    </text>
                  </>
                )}
              </svg>
            </div>

            <div className="chem-lcd p-3 text-center">
              <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                ACOUSTIC RESONANCE
              </div>
              <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {resScore}%
              </div>
              <div className="mt-1 font-mono text-[10px] text-slate-300">
                {preset.mode === 'tube-unknown'
                  ? `v_air = ${trueSpeed} m/s`
                  : `Fork: ${preset.freqHz} Hz`}
              </div>
            </div>
          </div>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
          <button
            type="button"
            onClick={() => setForkStruck((f) => !f)}
            className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
              forkStruck ? 'slate-btn-or' : 'slate-btn-inv'
            }`}
          >
            {forkStruck ? 'Damp Tuning Fork' : 'Strike Tuning Fork'}
          </button>
          {[-2.0, -0.5, 0.5, 2.0].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setColLenCm((c) => Math.max(8, Math.min(65, +(c + d).toFixed(1))))}
              className="chem-stage-btn min-h-[42px] rounded-xl px-2.5 font-mono text-xs font-semibold tabular-nums whitespace-nowrap"
            >
              {d > 0 ? `+${d}` : d} cm
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="flex flex-col gap-4">
        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Observation Table</h3>
              <p className="text-xs text-[var(--mute)]">
                {l1Recorded !== null
                  ? `l1 logged (${l1Recorded} cm). Find loud 2nd resonance (~3× l1) & click Record!`
                  : 'Peak Acoustic Resonance (>92%) indicates true standing wave node.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleMarkFirstOrSecond}
              className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {preset.mode === 'sonometer'
                ? 'Record Reading'
                : l1Recorded === null
                ? 'Mark l₁'
                : 'Mark l₂ & Log'}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                  <th className="py-2 pr-2">Trial</th>
                  <th className="py-2 pr-2 text-right">f (Hz)</th>
                  <th className="py-2 pr-2 text-right">l₁ (cm)</th>
                  <th className="py-2 pr-2 text-right">l₂ (cm)</th>
                  <th className="py-2 pr-2 text-right">{preset.mode === 'tube-unknown' ? 'Freq (Hz)' : 'Speed (m/s)'}</th>
                  <th className="w-6 py-2" aria-label="Delete" />
                </tr>
              </thead>
              <tbody>
                {trials.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-5 text-center font-sans text-xs text-[var(--mute)]">
                      Strike fork, sweep column to peak resonance, and record l₁ &amp; l₂.
                    </td>
                  </tr>
                ) : (
                  trials.map((r) => (
                    <tr key={r.trialNo} className="border-b border-[var(--line)]/60">
                      <td className="py-2 pr-2 font-bold">#{r.trialNo}</td>
                      <td className="py-2 pr-2 text-right">{preset.mode === 'tube-unknown' ? '?' : r.freqHz}</td>
                      <td className="py-2 pr-2 text-right">{r.l1Cm.toFixed(1)}</td>
                      <td className="py-2 pr-2 text-right">{r.l2Cm.toFixed(1)}</td>
                      <td className="py-2 pr-2 text-right font-bold text-[var(--or)]">{r.computedVal.toFixed(1)}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTrial(r.trialNo)}
                          className="p-1 text-[var(--mute)] hover:text-[var(--danger)]"
                          aria-label={`Delete trial ${r.trialNo}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {meanWaveVal !== null && (
                <tfoot>
                  <tr className="border-t border-[var(--line)] bg-[var(--card2)] font-bold">
                    <td colSpan={4} className="py-2 pr-2 text-right text-[11px] text-[var(--mute)]">
                      {meanEndCorr !== null ? `MEAN (e ≈ ${meanEndCorr.toFixed(2)} cm)` : 'MEAN SPEED'}
                    </td>
                    <td className="py-2 pr-2 text-right text-[var(--ok)]">
                      {meanWaveVal.toFixed(1)} {preset.mode === 'tube-unknown' ? 'Hz' : 'm/s'}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          <div className="slate-subcard p-2.5">
            <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--mute)]">
              <span>RESONANCE PROFILE (% vs L)</span>
              <span className="font-mono">{forkStruck ? `Current: ${resScore}%` : 'Strike Fork'}</span>
            </div>
            <svg viewBox="0 0 260 66" className="h-[62px] w-full">
              <line x1="20" y1="54" x2="245" y2="54" stroke="var(--mute)" strokeWidth="1" />
              <polyline
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1.5"
                points={Array.from({ length: 58 })
                  .map((_, i) => {
                    const l = 8 + i;
                    const d1 = Math.abs(l - trueL1);
                    const d2 = preset.mode === 'sonometer' ? 999 : Math.abs(l - trueL2);
                    const amp = forkStruck ? Math.exp(-(Math.min(d1, d2) ** 2) / 4.2) : 0;
                    const x = 20 + ((l - 8) / 57) * 225;
                    const y = 54 - amp * 42;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
              <circle
                cx={20 + ((colLenCm - 8) / 57) * 225}
                cy={54 - (resScore / 100) * 42}
                r="4"
                fill="var(--or)"
              />
              <text x="132" y="64" textAnchor="middle" fontSize="7.5" fill="var(--mute)">
                Column Length 8–65 cm
              </text>
            </svg>
          </div>
        </div>

        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">
              {preset.mode === 'tube-unknown' ? 'Verify Fork Frequency (Hz)' : 'Verify Wave Speed v (m/s)'}
            </h3>
            <div className="flex items-center gap-1.5">
              {meanWaveVal !== null && (
                <button
                  type="button"
                  onClick={() => setStudentVal(meanWaveVal.toFixed(1))}
                  className="slate-btn min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold text-[var(--or)]"
                >
                  Use Mean
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[var(--or)]" />
                Formula Hint
              </button>
            </div>
          </div>
          {showHint && <div className="slate-subcard p-3 text-xs text-[var(--ink)]">{formulaHint}</div>}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              step="any"
              value={studentVal}
              onChange={(e) => setStudentVal(e.target.value)}
              placeholder={preset.mode === 'tube-unknown' ? 'Frequency (Hz)' : 'Speed of Sound (m/s)'}
              className="slate-input min-h-[42px] flex-1 font-mono text-sm tabular-nums"
            />
            <span className="font-mono text-xs text-[var(--mute)]">
              {preset.mode === 'tube-unknown' ? 'Hz' : 'm/s'}
            </span>
            <button
              type="button"
              onClick={handleCheck}
              className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="h-4 w-4" />
              Check Result
            </button>
          </div>
          {checkResult && (
            <div className={`text-xs font-semibold ${checkResult.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
              {checkResult.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
