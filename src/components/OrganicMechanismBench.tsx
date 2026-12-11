import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { MECHANISM_LIBRARY } from '../utils/organicChemData';

interface OrganicMechanismBenchProps {
  onSelectNote?: (note: string) => void;
}

export const OrganicMechanismBench: React.FC<OrganicMechanismBenchProps> = ({ onSelectNote }) => {
  const [mechId, setMechId] = useState<string>('sn2');
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);

  const mech = MECHANISM_LIBRARY.find((m) => m.id === mechId) || MECHANISM_LIBRARY[0];
  const step = mech.steps[Math.min(stepIdx, mech.steps.length - 1)];

  useEffect(() => {
    setStepIdx(0);
    setPlaying(false);
  }, [mechId]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStepIdx((s) => (s + 1) % mech.steps.length);
    }, 2000);
    return () => clearInterval(id);
  }, [playing, mech.steps.length]);

  useEffect(() => {
    onSelectNote?.(`${mech.name}: ${step.title}`);
  }, [mech.name, step.title, onSelectNote]);

  // Curved path generator for curly electron flow arrows
  const makeCurlyPath = (coords: [number, number, number, number]) => {
    const [x1, y1, x2, y2] = coords;
    const mx = (x1 + x2) / 2;
    const my = Math.min(y1, y2) - 42;
    return `M ${x1},${y1} Q ${mx},${my} ${x2},${y2}`;
  };

  // Reaction Coordinate Energy Profile curve points
  const energyPts = mech.steps.map((st, idx) => {
    const x = 35 + (idx / Math.max(1, mech.steps.length - 1)) * 190;
    const y = 78 - st.energyLevel * 58;
    return { x, y, active: idx === stepIdx, isTS: !!st.isTransition };
  });
  const energyPath =
    energyPts.length > 1
      ? energyPts
          .map((p, i) => (i === 0 ? `M ${p.x},${p.y}` : `Q ${(energyPts[i - 1].x + p.x) / 2},${Math.min(energyPts[i - 1].y, p.y) - 8} ${p.x},${p.y}`))
          .join(' ')
      : '';

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={mechId}
          onChange={(e) => setMechId(e.target.value)}
          className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
        >
          {MECHANISM_LIBRARY.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        {(mechId === 'addition_markov' || mechId === 'addition_antimarkov') && (
          <button
            type="button"
            onClick={() =>
              setMechId(mechId === 'addition_markov' ? 'addition_antimarkov' : 'addition_markov')
            }
            className="slate-btn-or min-h-[40px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
          >
            {mechId === 'addition_antimarkov' ? 'Peroxide ON (Anti-M)' : 'Peroxide OFF (Markovnikov)'}
          </button>
        )}
      </div>

      {/* Curly-Arrow Mechanism Stage */}
      <div className="rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-3">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[var(--or)]">{step.title}</span>
          <span className="font-mono text-[11px] text-[var(--mute)]">{mech.rateLaw}</span>
        </div>

        <svg viewBox="0 0 480 165" className="w-full select-none">
          <defs>
            <marker id="curlyArrowHead" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,1 L7,4 L0,7 Z" fill="#ff6b1a" />
            </marker>
          </defs>

          {/* Reactant / Center / Leaving Group Nodes */}
          <rect x="35" y="72" width="110" height="46" rx="14" fill="rgba(2,132,199,0.12)" stroke="#0284c7" strokeWidth="1.5" />
          <text x="90" y="99" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--chem-stage-ink)">
            {step.reactantLabel}
          </text>

          <rect x="185" y="72" width="110" height="46" rx="14" fill="rgba(255,107,26,0.12)" stroke="#ff6b1a" strokeWidth="1.8" />
          <text x="240" y="99" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--chem-stage-ink)">
            {step.centerLabel}
          </text>

          <rect x="335" y="72" width="110" height="46" rx="14" fill="rgba(16,185,129,0.12)" stroke="#16a34a" strokeWidth="1.5" />
          <text x="390" y="99" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--chem-stage-ink)">
            {step.leavingLabel}
          </text>

          {/* Curly Electron-Flow Arrows */}
          <path
            d={makeCurlyPath(step.arrow1FromTo)}
            fill="none"
            stroke="#ff6b1a"
            strokeWidth="2.4"
            markerEnd="url(#curlyArrowHead)"
          />
          {step.arrow2FromTo && (
            <path
              d={makeCurlyPath(step.arrow2FromTo)}
              fill="none"
              stroke="#ff6b1a"
              strokeWidth="2.4"
              strokeDasharray="5 3"
              markerEnd="url(#curlyArrowHead)"
            />
          )}

          <text x="240" y="148" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--chem-stage-ink)" className="font-mono">
            {step.equation}
          </text>
        </svg>

        <p className="mt-1 text-xs leading-relaxed text-[var(--mute)]">{step.note}</p>
      </div>

      {/* Energy Profile Diagram + Step Playback */}
      <div className="grid items-center gap-3 sm:grid-cols-[1fr_200px]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
            disabled={stepIdx === 0}
            className="chem-stage-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Prev
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="slate-btn-inv flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Pause' : 'Play Steps'}
          </button>
          <button
            type="button"
            onClick={() => setStepIdx((s) => Math.min(mech.steps.length - 1, s + 1))}
            disabled={stepIdx === mech.steps.length - 1}
            className="chem-stage-btn flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="font-mono text-xs font-semibold text-[var(--mute)]">
            Step {stepIdx + 1}/{mech.steps.length} · {mech.stereochem}
          </span>
        </div>

        <svg viewBox="0 0 260 90" className="h-[82px] w-full rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)]">
          <line x1="22" y1="80" x2="246" y2="80" stroke="#94a3b8" strokeWidth="1" />
          <line x1="22" y1="10" x2="22" y2="80" stroke="#94a3b8" strokeWidth="1" />
          <path d={energyPath} fill="none" stroke="#64748b" strokeWidth="2" />
          {energyPts.map((pt, i) => (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r={pt.active ? 5.5 : 3.5}
              fill={pt.active ? '#ff6b1a' : '#64748b'}
            />
          ))}
          <text x="135" y="14" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="var(--chem-stage-mute)">
            ENERGY PROFILE (E vs RXN)
          </text>
        </svg>
      </div>
    </div>
  );
};
