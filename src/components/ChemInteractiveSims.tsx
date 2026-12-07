import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Magnet,
  Play,
  RotateCcw,
  Scale,
  Shuffle,
  Sparkles,
  Square,
  Zap,
} from 'lucide-react';
import {
  ORGANIC_REAGENTS,
  ORGANIC_SAMPLES,
  REACTION_TUBE_DATA,
  evaluateOrganicTest,
  type OrganicGroupKey,
  type OrganicReagentId,
} from '../utils/cbse46Catalog';

interface SimCommonProps {
  presetKey: string;
  onToast: (msg: string) => void;
  onLogJournal: (module: string, action: string, observation: string) => void;
}

// ============================================================================
// 1. KINETICS BENCH (Disappearing Cross + Temp Effect + Iodine Clock)
// ============================================================================
export const KineticsBench: React.FC<SimCommonProps> = ({ presetKey, onToast, onLogJournal }) => {
  const mode = presetKey === 'kin-temp' ? 'temp' : presetKey === 'kin-clock' ? 'clock' : 'conc';
  const [concM, setConcM] = useState<number>(0.08);
  const [tempC, setTempC] = useState<number>(25);
  const [running, setRunning] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);
  const [trials, setTrials] = useState<Array<{ param: string; timeS: number; rate: number }>>([]);
  const timerRef = useRef<number | null>(null);

  const targetTimeS = useMemo(() => {
    if (mode === 'conc') return +(0.56 / Math.max(0.02, concM)).toFixed(1);
    if (mode === 'temp') return +(24 * Math.pow(0.5, (tempC - 25) / 10)).toFixed(1);
    return +(0.6 / Math.max(0.02, concM)).toFixed(1);
  }, [mode, concM, tempC]);

  useEffect(() => {
    setRunning(false);
    setElapsedSec(0);
    setFinished(false);
    setTrials([]);
  }, [mode]);

  useEffect(() => {
    if (!running) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = +(prev + 0.1).toFixed(1);
        if (next >= targetTimeS) {
          setRunning(false);
          setFinished(true);
          const paramLbl = mode === 'temp' ? `${tempC} °C` : `${concM.toFixed(2)} M`;
          const rate = +(1 / targetTimeS).toFixed(3);
          setTrials((t) => [...t, { param: paramLbl, timeS: targetTimeS, rate }]);
          onLogJournal(
            'Kinetics',
            mode === 'clock' ? `Iodine Clock @ ${paramLbl}` : `Na₂S₂O₃ + HCl @ ${paramLbl}`,
            `Endpoint at t = ${targetTimeS.toFixed(1)} s (Rate 1/t = ${rate.toFixed(3)} s⁻¹)`
          );
          onToast(
            mode === 'clock'
              ? `Blue-black starch flash at ${targetTimeS.toFixed(1)} s!`
              : `Cross obscured by S(s) at ${targetTimeS.toFixed(1)} s!`
          );
          return targetTimeS;
        }
        return next;
      });
    }, 100);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [running, targetTimeS, mode, concM, tempC, onLogJournal, onToast]);

  const progress = Math.min(1, elapsedSec / Math.max(0.5, targetTimeS));

  return (
    <div className="grid gap-4 lg:grid-cols-[1.08fr_1fr]">
      <div className="chem-stage flex flex-col justify-between p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--chem-stage-mute)]">
              {mode === 'clock' ? 'Optical Starch Endpoint' : 'Overhead Flask Observation'}
            </div>
            <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
              {mode === 'clock' ? 'Iodine Clock Vessel' : 'Disappearing Cross (✕) Tile'}
            </h3>
          </div>
          <div className="chem-lcd px-4 py-2 text-right">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400">STOPWATCH</div>
            <div className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
              {elapsedSec.toFixed(1)} <span className="text-xs text-slate-400">s</span>
            </div>
          </div>
        </div>

        <div className="my-4 flex flex-col items-center justify-center">
          <svg viewBox="0 0 210 210" className="h-[205px] w-[205px] select-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.22)]">
            <defs>
              <radialGradient id="ceramicTile" cx="50%" cy="45%" r="58%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#e4e6eb" />
              </radialGradient>
              <radialGradient id="sulfurTurbidity" cx="50%" cy="50%" r="52%">
                <stop offset="0%" stopColor="#f7f2d0" />
                <stop offset="70%" stopColor="#ede4ad" />
                <stop offset="100%" stopColor="#ded49a" />
              </radialGradient>
              <radialGradient id="glassRim" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.52)" />
                <stop offset="65%" stopColor="rgba(148,163,184,0.08)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.4)" />
              </radialGradient>
            </defs>
            {/* Glazed White Porcelain Tile */}
            <rect x="18" y="18" width="174" height="174" rx="14" fill="url(#ceramicTile)" stroke="#9ca3af" strokeWidth="1.8" />
            {mode !== 'clock' ? (
              <>
                <line x1="68" y1="68" x2="142" y2="142" stroke="#1f2937" strokeWidth="9" strokeLinecap="round" />
                <line x1="142" y1="68" x2="68" y2="142" stroke="#1f2937" strokeWidth="9" strokeLinecap="round" />
                <circle cx="105" cy="105" r="70" fill="url(#sulfurTurbidity)" fillOpacity={Math.min(0.96, Math.pow(progress, 1.35))} />
              </>
            ) : (
              <circle cx="105" cy="105" r="70" fill={finished ? '#1e1b4b' : 'rgba(186, 230, 253, 0.36)'} />
            )}
            {/* Overhead Conical Flask Base & Neck Rim */}
            <circle cx="105" cy="105" r="70" fill="url(#glassRim)" stroke="var(--chem-glass-stroke)" strokeWidth="2.2" />
            <circle cx="105" cy="105" r="24" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2.4" />
            <circle cx="105" cy="105" r="24" fill="none" stroke="var(--chem-glass-stroke)" strokeOpacity="0.45" strokeWidth="0.9" />
          </svg>

          <p className="mt-2 text-center text-xs font-medium text-[var(--chem-stage-mute)]">
            {finished
              ? mode === 'clock'
                ? 'Sudden deep blue-black starch-triiodide flash reached.'
                : 'Black cross obscured beneath colloidal sulfur suspension.'
              : running
                ? 'Reaction in progress — measuring optical endpoint...'
                : 'Adjust reactant setting below and start the stopwatch.'}
          </p>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 space-y-3 p-4">
          {mode !== 'temp' ? (
            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--chem-stage-ink)]">
                <span>Reactant Concentration</span>
                <span className="font-mono text-[var(--or)] tabular-nums">{concM.toFixed(2)} M</span>
              </div>
              <input
                type="range"
                min={0.02}
                max={0.1}
                step={0.02}
                disabled={running}
                value={concM}
                onChange={(e) => {
                  setConcM(parseFloat(e.target.value));
                  setElapsedSec(0);
                  setFinished(false);
                }}
                className="w-full accent-[var(--or)]"
              />
            </div>
          ) : (
            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--chem-stage-ink)]">
                <span>Water Bath Temperature</span>
                <span className="font-mono text-[var(--or)] tabular-nums">{tempC} °C</span>
              </div>
              <input
                type="range"
                min={25}
                max={65}
                step={10}
                disabled={running}
                value={tempC}
                onChange={(e) => {
                  setTempC(parseInt(e.target.value, 10));
                  setElapsedSec(0);
                  setFinished(false);
                }}
                className="w-full accent-[var(--or)]"
              />
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                if (finished) {
                  setElapsedSec(0);
                  setFinished(false);
                }
                setRunning((r) => !r);
              }}
              className="slate-btn-or flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold"
            >
              {running ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Pause Stopwatch' : 'Mix & Start Stopwatch'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setElapsedSec(0);
                setFinished(false);
              }}
              className="chem-stage-btn flex min-h-[42px] items-center gap-1 rounded-xl px-3.5 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>

      <div className="slate-card flex flex-col gap-3 p-4">
        <h3 className="text-sm font-bold">Recorded Rate Readings (Rate ∝ 1/t)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">{mode === 'temp' ? 'Temp' : 'Molarity'}</th>
                <th className="py-2 pr-2 text-right">Time t (s)</th>
                <th className="py-2 text-right">Rate 1/t (s⁻¹)</th>
              </tr>
            </thead>
            <tbody>
              {trials.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center font-sans text-xs text-[var(--mute)]">
                    Run multiple trials across concentrations or temperatures to observe Rate ∝ 1/t.
                  </td>
                </tr>
              ) : (
                trials.map((tr, i) => (
                  <tr key={i} className="border-b border-[var(--line)]/60">
                    <td className="py-2.5 pr-2 font-bold">{i + 1}</td>
                    <td className="py-2.5 pr-2">{tr.param}</td>
                    <td className="py-2.5 pr-2 text-right">{tr.timeS.toFixed(1)}</td>
                    <td className="py-2.5 text-right font-bold text-[var(--or)]">{tr.rate.toFixed(3)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. ELECTROCHEMISTRY BENCH (Daniell Cell + Salt Bridge + Nernst Voltmeter)
// ============================================================================
export const ElectrochemBench: React.FC<SimCommonProps> = ({ onLogJournal, onToast }) => {
  const [znMolarity, setZnMolarity] = useState<number>(1.0);
  const [cuMolarity, setCuMolarity] = useState<number>(1.0);
  const [saltBridgeConnected, setSaltBridgeConnected] = useState<boolean>(true);
  const [readings, setReadings] = useState<Array<{ zn: number; cu: number; emf: number }>>([]);

  const eCellV = useMemo(() => {
    if (!saltBridgeConnected) return 0;
    return +(1.1 - (0.0591 / 2) * Math.log10(znMolarity / cuMolarity)).toFixed(4);
  }, [znMolarity, cuMolarity, saltBridgeConnected]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1.12fr_1fr]">
      <div className="chem-stage flex flex-col justify-between p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-bold text-[var(--chem-stage-ink)]">
            <Zap className="h-4 w-4 text-[var(--or)]" />
            Daniell Galvanic Cell (298 K)
          </h3>
          <button
            type="button"
            onClick={() => setSaltBridgeConnected((c) => !c)}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition ${
              saltBridgeConnected
                ? 'border border-[var(--ok)]/40 bg-[var(--ok)]/15 text-[var(--ok)]'
                : 'border border-[var(--danger)]/40 bg-[var(--danger)]/15 text-[var(--danger)]'
            }`}
          >
            KCl Salt Bridge: {saltBridgeConnected ? 'Closed Circuit' : 'Open (Removed)'}
          </button>
        </div>

        <div className="my-3 flex flex-col items-center">
          <svg viewBox="0 0 340 232" className="h-[225px] w-full max-w-[340px] select-none">
            <defs>
              <linearGradient id="znMetal" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="45%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <linearGradient id="cuMetal" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#92400e" />
                <stop offset="45%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
              <linearGradient id="glassSheen" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(255,255,255,0.4)" />
                <stop offset="18%" stopColor="rgba(255,255,255,0.06)" />
                <stop offset="85%" stopColor="rgba(255,255,255,0.04)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
              </linearGradient>
            </defs>

            {/* Benchtop Digital Voltmeter */}
            <rect x="108" y="8" width="124" height="44" rx="8" fill="#23262b" stroke="#4b5563" strokeWidth="1.5" />
            <text x="170" y="21" textAnchor="middle" fontSize="8" className="fill-slate-400 font-mono">
              POTENTIOMETER
            </text>
            <text x="170" y="41" textAnchor="middle" fontSize="15" fontWeight="700" className="fill-amber-400 font-mono">
              {eCellV.toFixed(3)} V
            </text>

            {/* Insulated Test Leads & Crocodile Clips */}
            <path d="M 108 30 L 60 30 L 60 85" fill="none" stroke="#1f2937" strokeWidth="2.5" />
            <path d="M 232 30 L 280 30 L 280 85" fill="none" stroke="#b91c1c" strokeWidth="2.5" />
            <rect x="55" y="82" width="10" height="7" rx="1" fill="#374151" />
            <rect x="275" y="82" width="10" height="7" rx="1" fill="#b91c1c" />

            {/* Left Beaker: ZnSO4 */}
            <rect x="30" y="112" width="94" height="86" rx="5" fill="rgba(219,234,254,0.45)" />
            <ellipse cx="77" cy="112" rx="47" ry="3.8" fill="rgba(255,255,255,0.45)" />
            <rect x="50" y="86" width="20" height="98" rx="1.5" fill="url(#znMetal)" stroke="#475569" strokeWidth="0.8" />
            <rect x="30" y="96" width="94" height="102" rx="5" fill="url(#glassSheen)" stroke="var(--chem-glass-stroke)" strokeWidth="1.8" />
            <text x="77" y="216" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--chem-stage-ink)">
              Zn(s) | Zn²⁺ (−)
            </text>

            {/* Right Beaker: CuSO4 */}
            <rect x="216" y="112" width="94" height="86" rx="5" fill={`rgba(3,105,161,${Math.min(0.86, 0.28 + cuMolarity * 0.34).toFixed(2)})`} />
            <ellipse cx="263" cy="112" rx="47" ry="3.8" fill="rgba(186,230,253,0.45)" />
            <rect x="270" y="86" width="20" height="98" rx="1.5" fill="url(#cuMetal)" stroke="#78350f" strokeWidth="0.8" />
            <rect x="216" y="96" width="94" height="102" rx="5" fill="url(#glassSheen)" stroke="var(--chem-glass-stroke)" strokeWidth="1.8" />
            <text x="263" y="216" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--chem-stage-ink)">
              Cu²⁺ | Cu(s) (+)
            </text>

            {/* Glass KCl Salt Bridge U-Tube + Porous Cotton Plugs */}
            {saltBridgeConnected && (
              <g>
                <path
                  d="M 102 158 L 102 80 Q 102 64 120 64 L 220 64 Q 238 64 238 80 L 238 158"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.72)"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d="M 96 158 L 96 80 Q 96 58 120 58 L 220 58 Q 244 58 244 80 L 244 158"
                  fill="none"
                  stroke="var(--chem-glass-stroke)"
                  strokeOpacity="0.65"
                  strokeWidth="1.4"
                />
                <rect x="97" y="151" width="10" height="8" rx="2" fill="#f8fafc" stroke="#9ca3af" strokeWidth="0.8" />
                <rect x="233" y="151" width="10" height="8" rx="2" fill="#f8fafc" stroke="#9ca3af" strokeWidth="0.8" />
              </g>
            )}
          </svg>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 grid gap-3 p-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--chem-stage-ink)]">
              <span>[Zn²⁺] Anode</span>
              <span className="font-mono text-[var(--or)] tabular-nums">{znMolarity.toFixed(2)} M</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={2.0}
              step={0.05}
              value={znMolarity}
              onChange={(e) => setZnMolarity(parseFloat(e.target.value))}
              className="w-full accent-[var(--or)]"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--chem-stage-ink)]">
              <span>[Cu²⁺] Cathode</span>
              <span className="font-mono text-[var(--or)] tabular-nums">{cuMolarity.toFixed(2)} M</span>
            </div>
            <input
              type="range"
              min={0.01}
              max={2.0}
              step={0.05}
              value={cuMolarity}
              onChange={(e) => setCuMolarity(parseFloat(e.target.value))}
              className="w-full accent-[var(--or)]"
            />
          </div>
        </div>
      </div>

      <div className="slate-card flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Nernst EMF Observation Log</h3>
          <button
            type="button"
            onClick={() => {
              setReadings((r) => [...r, { zn: znMolarity, cu: cuMolarity, emf: eCellV }]);
              onLogJournal('Electrochem', `[Zn²⁺]=${znMolarity.toFixed(2)}M, [Cu²⁺]=${cuMolarity.toFixed(2)}M`, `Measured E_cell = ${eCellV.toFixed(3)} V`);
              onToast(`Logged E_cell = ${eCellV.toFixed(3)} V`);
            }}
            className="slate-btn-or min-h-[38px] rounded-xl px-3.5 text-xs font-semibold"
          >
            Record EMF
          </button>
        </div>
        <div className="slate-subcard p-3 font-mono text-xs">
          E_cell = 1.100 − (0.0591 / 2) · log₁₀([Zn²⁺] / [Cu²⁺]) = <strong>{eCellV.toFixed(3)} V</strong>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                <th className="py-2 pr-2">[Zn²⁺]</th>
                <th className="py-2 pr-2">[Cu²⁺]</th>
                <th className="py-2 text-right">E_cell (V)</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((r, idx) => (
                <tr key={idx} className="border-b border-[var(--line)]/60">
                  <td className="py-2 pr-2">{r.zn.toFixed(2)} M</td>
                  <td className="py-2 pr-2">{r.cu.toFixed(2)} M</td>
                  <td className="py-2 text-right font-bold text-[var(--or)]">{r.emf.toFixed(3)} V</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. THERMOCHEMISTRY CALORIMETER BENCH (#38 Neutralization, #39 Dissolution)
// ============================================================================
export const ThermoBench: React.FC<SimCommonProps> = ({ presetKey, onLogJournal, onToast }) => {
  const isDissolution = presetKey === 'thermo-diss';
  const [dissSolute, setDissSolute] = useState<'cuso4' | 'kno3'>('cuso4');
  const [molesReacted, setMolesReacted] = useState<number>(0.05);
  const [measured, setMeasured] = useState<boolean>(false);

  const waterMassG = 100.0;
  const tInitial = 25.0;
  const molarDeltaH = useMemo(() => {
    if (!isDissolution) return -57.3;
    return dissSolute === 'cuso4' ? -66.5 : +34.9;
  }, [isDissolution, dissSolute]);

  const deltaT = useMemo(() => {
    const qJ = -molarDeltaH * 1000 * molesReacted;
    return +(qJ / (waterMassG * 4.184)).toFixed(2);
  }, [molarDeltaH, molesReacted]);

  const tFinal = +(tInitial + (measured ? deltaT : 0)).toFixed(2);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="chem-stage flex flex-col justify-between p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-bold text-[var(--chem-stage-ink)]">
            <Flame className="h-4 w-4 text-[var(--or)]" />
            Polystyrene Cup Calorimeter
          </h3>
          {isDissolution && (
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => { setDissSolute('cuso4'); setMeasured(false); }}
                className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold ${dissSolute === 'cuso4' ? 'slate-btn-or' : 'chem-stage-btn'}`}
              >
                CuSO₄(s)
              </button>
              <button
                type="button"
                onClick={() => { setDissSolute('kno3'); setMeasured(false); }}
                className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold ${dissSolute === 'kno3' ? 'slate-btn-or' : 'chem-stage-btn'}`}
              >
                KNO₃(s)
              </button>
            </div>
          )}
        </div>

        <div className="my-4 grid items-center gap-4 sm:grid-cols-[175px_1fr]">
          {/* Insulated Calorimeter + Graduated Thermometer Cross-Section */}
          <svg viewBox="0 0 180 190" className="mx-auto h-[175px] w-[165px] select-none">
            <rect x="40" y="60" width="100" height="114" rx="8" fill="#d1d5db" stroke="#6b7280" strokeWidth="2" />
            <rect x="52" y="72" width="76" height="90" rx="5" fill={isDissolution && dissSolute === 'cuso4' ? 'rgba(2,132,199,0.72)' : 'rgba(186,230,253,0.72)'} />
            <rect x="34" y="52" width="112" height="12" rx="4" fill="#6b7280" />
            {/* Graduated Glass Thermometer Stem & Column */}
            <rect x="74" y="10" width="8" height="122" rx="4" fill="#f9fafb" stroke="#64748b" strokeWidth="1.2" />
            {[24, 38, 52, 66, 80, 94].map((ty) => (
              <line key={ty} x1="74" y1={ty} x2="77" y2={ty} stroke="#64748b" strokeWidth="0.9" />
            ))}
            <rect
              x="76"
              y={Math.max(18, Math.min(100, 90 - (tFinal - 15) * 2.2))}
              width="4"
              height={128 - Math.max(18, Math.min(100, 90 - (tFinal - 15) * 2.2))}
              fill={deltaT < 0 && measured ? '#0284c7' : '#dc2626'}
            />
            <circle cx="78" cy="130" r="6" fill={deltaT < 0 && measured ? '#0284c7' : '#dc2626'} />
            {/* Copper Wire Ring Stirrer */}
            <path d="M 106 16 L 106 140 M 92 140 L 116 140" fill="none" stroke="#b45309" strokeWidth="2.3" strokeLinecap="round" />
            <circle cx="106" cy="16" r="3" fill="none" stroke="#b45309" strokeWidth="1.8" />
          </svg>

          <div className="chem-lcd p-4 text-center">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400">CALORIMETER PROBE</div>
            <div className="mt-1 font-mono text-3xl font-bold text-white tabular-nums">
              {tFinal.toFixed(1)} <span className="text-sm text-slate-400">°C</span>
            </div>
            <div className="mt-1 font-mono text-xs text-amber-400">
              {measured
                ? `ΔT = ${deltaT >= 0 ? '+' : ''}${deltaT.toFixed(2)} °C (${deltaT >= 0 ? 'Exothermic' : 'Endothermic'})`
                : `Initial Baseline: ${tInitial.toFixed(1)} °C`}
            </div>
          </div>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 space-y-3 p-4">
          <div>
            <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--chem-stage-ink)]">
              <span>Moles Reacted (100.0 g Solution)</span>
              <span className="font-mono text-[var(--or)] tabular-nums">{molesReacted.toFixed(3)} mol</span>
            </div>
            <input
              type="range"
              min={0.02}
              max={0.12}
              step={0.01}
              value={molesReacted}
              onChange={(e) => {
                setMolesReacted(parseFloat(e.target.value));
                setMeasured(false);
              }}
              className="w-full accent-[var(--or)]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setMeasured(true);
              const label = !isDissolution ? 'HCl + NaOH' : dissSolute === 'cuso4' ? 'CuSO₄(s) + H₂O' : 'KNO₃(s) + H₂O';
              onLogJournal('Calorimetry', `Mixed ${molesReacted.toFixed(2)} mol ${label}`, `T_final = ${(tInitial + deltaT).toFixed(2)} °C, ΔH = ${molarDeltaH.toFixed(1)} kJ/mol`);
              onToast('Calorimeter temperature stabilized');
            }}
            className="slate-btn-or min-h-[42px] w-full rounded-xl text-xs font-semibold"
          >
            Mix &amp; Stir Calorimeter
          </button>
        </div>
      </div>

      <div className="slate-card flex flex-col gap-3 p-4">
        <h3 className="text-sm font-bold">Thermodynamic Calculation (q = m · c · ΔT)</h3>
        <div className="slate-subcard space-y-2.5 p-4 font-mono text-xs tabular-nums">
          <div className="flex justify-between"><span>Solution Mass (m)</span><span>100.0 g</span></div>
          <div className="flex justify-between"><span>Specific Heat (c)</span><span>4.184 J/(g·°C)</span></div>
          <div className="flex justify-between"><span>Temperature Shift (ΔT)</span><span>{measured ? `${deltaT >= 0 ? '+' : ''}${deltaT.toFixed(2)} °C` : '—'}</span></div>
          <div className="flex justify-between"><span>Heat (q_soln)</span><span>{measured ? `${(waterMassG * 4.184 * deltaT).toFixed(0)} J` : '—'}</span></div>
          <div className="flex justify-between border-t border-[var(--line)] pt-2.5 text-sm font-bold text-[var(--or)]">
            <span>Molar Enthalpy (ΔH)</span>
            <span>{measured ? `${molarDeltaH.toFixed(1)} kJ/mol` : '—'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. CHEMICAL EQUILIBRIUM BENCH (Le Chatelier Fe3+/SCN- & [CoCl4]2-)
// ============================================================================
export const EquilibriumBench: React.FC<SimCommonProps> = ({ presetKey, onLogJournal, onToast }) => {
  const isCobalt = presetKey === 'eq-cobalt';
  const [shiftLevel, setShiftLevel] = useState<number>(2);
  const [statusMsg, setStatusMsg] = useState<string>('Equilibrium Reference State');

  const liquidColor = useMemo(() => {
    if (!isCobalt) {
      return [
        'rgba(254, 240, 138, 0.72)',
        'rgba(251, 146, 60, 0.78)',
        'rgba(220, 38, 38, 0.84)',
        'rgba(185, 28, 28, 0.90)',
        'rgba(127, 29, 29, 0.96)',
      ][shiftLevel];
    }
    return [
      'rgba(244, 114, 182, 0.78)',
      'rgba(217, 70, 239, 0.76)',
      'rgba(139, 92, 246, 0.82)',
      'rgba(59, 130, 246, 0.88)',
      'rgba(29, 78, 216, 0.96)',
    ][shiftLevel];
  }, [isCobalt, shiftLevel]);

  const applyStress = (delta: number, label: string, obs: string) => {
    setShiftLevel((s) => Math.max(0, Math.min(4, s + delta)));
    setStatusMsg(obs);
    onLogJournal('Equilibrium', label, obs);
    onToast(label);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="chem-stage flex flex-col items-center justify-between gap-4 p-5">
        <div className="w-full text-left font-mono text-xs font-semibold text-[var(--chem-stage-ink)]">
          {isCobalt ? '[Co(H₂O)₆]²⁺(pink) + 4Cl⁻ ⇌ [CoCl₄]²⁻(blue)' : 'Fe³⁺(yellow) + SCN⁻ ⇌ [Fe(SCN)]²⁺(blood-red)'}
        </div>

        <svg viewBox="0 0 150 205" className="h-[195px] w-[145px] select-none">
          <defs>
            <linearGradient id="eqSheen" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
              <stop offset="24%" stopColor="rgba(255,255,255,0.04)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
            </linearGradient>
          </defs>
          <rect x="44" y="68" width="52" height="114" rx="22" fill={liquidColor} />
          <ellipse cx="70" cy="68" rx="26" ry="3.8" fill="rgba(255,255,255,0.4)" />
          <path d="M 38 22 L 44 22 L 44 158 Q 44 182 70 182 Q 96 182 96 158 L 96 22 L 102 22" fill="url(#eqSheen)" stroke="var(--chem-glass-stroke)" strokeWidth="2.1" />
          {/* Metal clamp jaw */}
          <rect x="97" y="44" width="38" height="7" rx="2" fill="#6b7280" stroke="#4b5563" strokeWidth="0.8" />
        </svg>

        <div className="chem-bench-floor -mx-5 -mb-5 w-[calc(100%+40px)] p-3.5 text-center text-xs font-semibold text-[var(--chem-stage-ink)]">
          {statusMsg}
        </div>
      </div>

      <div className="slate-card flex flex-col gap-3 p-4">
        <h3 className="text-sm font-bold">Apply Le Chatelier Stress</h3>
        {!isCobalt ? (
          <div className="grid gap-2">
            <button type="button" onClick={() => applyStress(2, 'Add FeCl₃(aq)', 'Excess Fe³⁺ shifts equilibrium RIGHT → deeper Blood-Red [Fe(SCN)]²⁺.')} className="slate-btn min-h-[44px] rounded-xl px-3.5 text-left text-xs font-semibold">
              + Add FeCl₃(aq) (Increases [Fe³⁺])
            </button>
            <button type="button" onClick={() => applyStress(2, 'Add KSCN(aq)', 'Excess SCN⁻ shifts equilibrium RIGHT → deeper Blood-Red [Fe(SCN)]²⁺.')} className="slate-btn min-h-[44px] rounded-xl px-3.5 text-left text-xs font-semibold">
              + Add KSCN(aq) (Increases [SCN⁻])
            </button>
            <button type="button" onClick={() => applyStress(-2, 'Add Oxalic Acid', 'C₂O₄²⁻ chelates Fe³⁺, shifting equilibrium LEFT → pale yellow!')} className="slate-btn min-h-[44px] rounded-xl px-3.5 text-left text-xs font-semibold">
              + Add Oxalic Acid (Chelates Fe³⁺)
            </button>
          </div>
        ) : (
          <div className="grid gap-2">
            <button type="button" onClick={() => applyStress(2, 'Add Conc. HCl', 'Excess Cl⁻ shifts RIGHT → vivid Royal Blue [CoCl₄]²⁻.')} className="slate-btn min-h-[44px] rounded-xl px-3.5 text-left text-xs font-semibold">
              + Add Conc. HCl (Increases [Cl⁻])
            </button>
            <button type="button" onClick={() => applyStress(-2, 'Add Distilled H₂O', 'Added H₂O shifts LEFT → Rose Pink [Co(H₂O)₆]²⁺.')} className="slate-btn min-h-[44px] rounded-xl px-3.5 text-left text-xs font-semibold">
              + Add Distilled Water (Dilute)
            </button>
            <button type="button" onClick={() => applyStress(2, 'Hot Water Bath (80°C)', 'Endothermic forward shift absorbs heat → Royal Blue!')} className="slate-btn-or min-h-[44px] rounded-xl px-3.5 text-left text-xs font-semibold">
              Place in Hot Bath (80 °C)
            </button>
            <button type="button" onClick={() => applyStress(-2, 'Ice Bath (0°C)', 'Cooling favors exothermic reverse direction → Rose Pink!')} className="slate-btn min-h-[44px] rounded-xl px-3.5 text-left text-xs font-semibold">
              Place in Ice Bath (0 °C)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 5. PAPER CHROMATOGRAPHY BENCH (#41 Rf Values)
// ============================================================================
export const ChromatographyBench: React.FC<SimCommonProps> = ({ onLogJournal, onToast }) => {
  const [solventCm, setSolventCm] = useState<number>(0.5);
  const [sampleType, setSampleType] = useState<'chlorophyll' | 'ink'>('chlorophyll');

  const bands = useMemo(
    () =>
      sampleType === 'chlorophyll'
        ? [
            { name: 'Carotene (Orange)', rf: 0.94, color: '#f97316' },
            { name: 'Xanthophyll (Yellow)', rf: 0.72, color: '#eab308' },
            { name: 'Chlorophyll-a (Blue-Green)', rf: 0.56, color: '#0d9488' },
            { name: 'Chlorophyll-b (Olive)', rf: 0.38, color: '#65a30d' },
          ]
        : [
            { name: 'Fast Cyan Dye', rf: 0.88, color: '#06b6d4' },
            { name: 'Magenta Dye', rf: 0.62, color: '#ec4899' },
            { name: 'Yellow Dye', rf: 0.34, color: '#facc15' },
          ],
    [sampleType]
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.08fr]">
      <div className="chem-stage flex flex-col justify-between gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setSampleType('chlorophyll')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${sampleType === 'chlorophyll' ? 'slate-btn-or' : 'chem-stage-btn'}`}
            >
              Spinach Extract
            </button>
            <button
              type="button"
              onClick={() => setSampleType('ink')}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold ${sampleType === 'ink' ? 'slate-btn-or' : 'chem-stage-btn'}`}
            >
              Fountain Ink
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setSolventCm(10.0);
              onLogJournal('Chromatography', `Developed ${sampleType} chromatogram to 10.0 cm`, bands.map((b) => `${b.name} Rf=${b.rf}`).join(', '));
              onToast('Solvent front reached 10.0 cm mark!');
            }}
            className="slate-btn-or min-h-[36px] rounded-lg px-3 text-xs font-semibold"
          >
            Run 10.0 cm
          </button>
        </div>

        <div className="flex justify-center">
          <svg viewBox="0 0 210 250" className="h-[235px] w-[200px] select-none">
            <defs>
              <filter id="chromFeather">
                <feGaussianBlur stdDeviation="1.4" />
              </filter>
            </defs>
            {/* Ground Glass Lid & Jar */}
            <rect x="38" y="10" width="134" height="10" rx="3" fill="#9ca3af" stroke="#4b5563" strokeWidth="1.4" />
            <rect x="44" y="20" width="122" height="216" rx="8" fill="rgba(255,255,255,0.22)" stroke="var(--chem-glass-stroke)" strokeWidth="2.1" />
            <rect x="46" y="206" width="118" height="28" fill="rgba(186,230,253,0.45)" />
            {/* Filter Paper Strip */}
            <rect x="74" y="24" width="62" height="198" fill="#fafaf9" stroke="#cbd5e1" strokeWidth="1.2" />
            <line x1="74" y1="196" x2="136" y2="196" stroke="#64748b" strokeDasharray="3 2" strokeWidth="1.1" />
            <line x1="74" y1={196 - solventCm * 15} x2="136" y2={196 - solventCm * 15} stroke="#0284c7" strokeWidth="1.4" />
            {bands.map((b) => (
              <ellipse
                key={b.name}
                cx="105"
                cy={196 - b.rf * solventCm * 15}
                rx="19"
                ry="4.8"
                fill={b.color}
                fillOpacity="0.88"
                filter="url(#chromFeather)"
              />
            ))}
          </svg>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 p-4">
          <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--chem-stage-ink)]">
            <span>Solvent Front Travel</span>
            <span className="font-mono text-[var(--or)] tabular-nums">{solventCm.toFixed(1)} cm</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={10.0}
            step={0.5}
            value={solventCm}
            onChange={(e) => setSolventCm(parseFloat(e.target.value))}
            className="w-full accent-[var(--or)]"
          />
        </div>
      </div>

      <div className="slate-card flex flex-col gap-3 p-4">
        <h3 className="text-sm font-bold">Measured Rf Values (Rf = d_spot / d_solvent)</h3>
        <table className="w-full text-left font-mono text-xs tabular-nums">
          <thead>
            <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
              <th className="py-2 pr-2">Component</th>
              <th className="py-2 pr-2 text-right">Dist (cm)</th>
              <th className="py-2 text-right">Rf</th>
            </tr>
          </thead>
          <tbody>
            {bands.map((b) => (
              <tr key={b.name} className="border-b border-[var(--line)]/60">
                <td className="py-2.5 pr-2 font-sans font-semibold">
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: b.color }} />
                  {b.name}
                </td>
                <td className="py-2.5 pr-2 text-right">{(b.rf * solventCm).toFixed(2)}</td>
                <td className="py-2.5 text-right font-bold text-[var(--or)]">{b.rf.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 6. ORGANIC FUNCTIONAL GROUP TESTS BENCH (#44)
// ============================================================================
export const OrganicBench: React.FC<SimCommonProps> = ({ onLogJournal, onToast }) => {
  const [unknownMode, setUnknownMode] = useState<boolean>(false);
  const [sampleId, setSampleId] = useState<string>(ORGANIC_SAMPLES[3].id);
  const [reagentId, setReagentId] = useState<OrganicReagentId>('tollens');
  const [guessGroup, setGuessGroup] = useState<OrganicGroupKey>('aldehyde');
  const [verdict, setVerdict] = useState<{ ok: boolean; msg: string } | null>(null);

  const sample = useMemo(
    () => ORGANIC_SAMPLES.find((s) => s.id === sampleId) || ORGANIC_SAMPLES[0],
    [sampleId]
  );
  const visual = useMemo(() => evaluateOrganicTest(sample, reagentId), [sample, reagentId]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.05fr]">
      <div className="chem-stage flex flex-col justify-between gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={sampleId}
            disabled={unknownMode}
            onChange={(e) => {
              setSampleId(e.target.value);
              setVerdict(null);
            }}
            className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
          >
            {ORGANIC_SAMPLES.map((s) => (
              <option key={s.id} value={s.id}>
                {unknownMode ? 'Unknown Organic Sample X' : `${s.name} (${s.formula})`}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const pick = ORGANIC_SAMPLES[Math.floor(Math.random() * ORGANIC_SAMPLES.length)];
              setUnknownMode(true);
              setSampleId(pick.id);
              setVerdict(null);
              onToast('Loaded Unknown Organic Liquid X — run reagent tests!');
            }}
            className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Unknown Compound
          </button>
        </div>

        <div className="flex justify-center">
          <svg viewBox="0 0 140 205" className="h-[195px] w-[135px] select-none">
            <defs>
              <clipPath id="orgTubeClip">
                <path d="M 44 22 L 44 160 Q 44 182 70 182 Q 96 182 96 160 L 96 22 Z" />
              </clipPath>
              <linearGradient id="silverMirror" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#64748b" />
                <stop offset="30%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#cbd5e1" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <linearGradient id="orgSheen" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
                <stop offset="30%" stopColor="rgba(255,255,255,0.04)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
              </linearGradient>
            </defs>
            <g clipPath="url(#orgTubeClip)">
              <rect x="44" y="74" width="52" height="110" fill={visual.mirror ? 'url(#silverMirror)' : visual.liquidHex} />
              <ellipse cx="70" cy="74" rx="26" ry="3.5" fill="rgba(255,255,255,0.42)" />
              {visual.solidHex && (
                <path d="M 44 160 Q 70 152 96 160 L 96 184 L 44 184 Z" fill={visual.solidHex} stroke="rgba(15,23,42,0.2)" strokeWidth="0.8" />
              )}
              {visual.bubbles && (
                <g fill="rgba(255,255,255,0.85)" stroke="rgba(15,23,42,0.2)" strokeWidth="0.5">
                  <circle cx="62" cy="124" r="2.0" />
                  <circle cx="76" cy="112" r="2.2" />
                  <circle cx="68" cy="144" r="1.7" />
                </g>
              )}
            </g>
            <path d="M 38 22 L 44 22 L 44 160 Q 44 182 70 182 Q 96 182 96 160 L 96 22 L 102 22" fill="url(#orgSheen)" stroke="var(--chem-glass-stroke)" strokeWidth="2.1" />
          </svg>
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 space-y-1 p-4 text-xs">
          <div className="text-[var(--chem-stage-ink)]"><strong className="text-[var(--or)]">Observation: </strong>{visual.observation}</div>
          <div className="text-[var(--chem-stage-mute)]"><strong className="text-[var(--chem-stage-ink)]">Inference: </strong>{visual.inference}</div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="slate-card flex flex-col gap-2.5 p-4">
          <h3 className="text-sm font-bold">Functional Group Reagent Shelf</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ORGANIC_REAGENTS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setReagentId(r.id);
                  const res = evaluateOrganicTest(sample, r.id);
                  onLogJournal('Organic FG', `Tested ${unknownMode ? 'Unknown X' : sample.formula} + ${r.label}`, res.observation);
                }}
                className={`rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                  reagentId === r.id ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]' : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                }`}
              >
                <div className="font-bold">{r.label}</div>
                <div className="text-[11px] opacity-75">{r.target}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="slate-card flex flex-col gap-2.5 p-4">
          <h3 className="text-sm font-bold">Identify Functional Group</h3>
          <div className="flex flex-wrap gap-2">
            <select
              value={guessGroup}
              onChange={(e) => setGuessGroup(e.target.value as OrganicGroupKey)}
              className="slate-input min-h-[40px] flex-1 text-xs font-semibold"
            >
              {ORGANIC_SAMPLES.map((s) => (
                <option key={s.group} value={s.group}>{s.groupLabel}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const ok = guessGroup === sample.group;
                setVerdict({
                  ok,
                  msg: ok ? `Correct! Compound is ${sample.name} (${sample.groupLabel}).` : 'Not quite — run specific confirmatory tests above.',
                });
                if (ok) setUnknownMode(false);
              }}
              className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" />
              Verify
            </button>
          </div>
          {verdict && (
            <div className={`text-xs font-semibold ${verdict.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
              {verdict.msg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7. MULTI-STEP INTERACTIVE REACTION BENCH (All 26 CBSE Reaction Labs)
// ============================================================================
export const ReactionTubeBench: React.FC<SimCommonProps> = ({ presetKey, onLogJournal }) => {
  const exp = REACTION_TUBE_DATA[presetKey] || Object.values(REACTION_TUBE_DATA)[0];
  const [stepIdx, setStepIdx] = useState<number>(0);

  useEffect(() => {
    setStepIdx(0);
  }, [presetKey]);

  const currentStep = exp.steps[Math.min(stepIdx, exp.steps.length - 1)];

  return (
    <div className="grid gap-4 lg:grid-cols-[1.08fr_1fr]">
      <div className="chem-stage flex flex-col justify-between p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">{exp.vesselLabel}</h3>
          <div className="flex items-center gap-2 font-mono text-xs">
            {currentStep.tempC !== undefined && (
              <span className="chem-lcd px-2.5 py-1 font-bold text-amber-400 tabular-nums">
                {currentStep.tempC.toFixed(1)} °C
              </span>
            )}
            {currentStep.pH !== undefined && (
              <span className="chem-lcd px-2.5 py-1 font-bold text-sky-400 tabular-nums">
                pH {currentStep.pH.toFixed(2)}
              </span>
            )}
            {currentStep.massG !== undefined && (
              <span className="chem-lcd flex items-center gap-1 px-2.5 py-1 font-bold text-emerald-400 tabular-nums">
                <Scale className="h-3.5 w-3.5" />
                {currentStep.massG.toFixed(3)} g
              </span>
            )}
          </div>
        </div>

        <div className="my-4 flex flex-col items-center justify-center">
          {exp.apparatus === 'melting' && exp.mpBpData ? (
            <div className="w-full space-y-2 rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-3">
              <svg viewBox="0 0 280 140" className="mx-auto h-[155px] w-full max-w-[295px]">
                <line x1="20" y1="115" x2="260" y2="115" stroke="var(--line)" />
                <polyline
                  fill="none"
                  stroke="#ea580c"
                  strokeWidth="2.5"
                  points={exp.mpBpData
                    .map((pt) => `${20 + pt.tMin * 19},${112 - ((pt.tempC + 10) / 120) * 95}`)
                    .join(' ')}
                />
                {exp.mpBpData.map((pt, i) => (
                  <g key={i}>
                    <circle cx={20 + pt.tMin * 19} cy={112 - ((pt.tempC + 10) / 120) * 95} r="3.2" fill="#ea580c" />
                    <text x={20 + pt.tMin * 19} y={102 - ((pt.tempC + 10) / 120) * 95} textAnchor="middle" fontSize="7.5" fill="var(--ink)" className="font-mono">
                      {pt.tempC}°
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          ) : (
            <svg viewBox="0 0 220 210" className="h-[205px] w-[210px] select-none">
              <defs>
                <clipPath id="rxnBeakerClip">
                  <path d="M 56 40 L 56 164 Q 56 170 64 170 L 156 170 Q 164 170 164 164 L 164 40 Z" />
                </clipPath>
                <clipPath id="rxnTubeClip">
                  <path d="M 84 24 L 84 146 Q 84 168 110 168 Q 136 168 136 146 L 136 24 Z" />
                </clipPath>
                <linearGradient id="rxnGlassSheen" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
                  <stop offset="22%" stopColor="rgba(255,255,255,0.04)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
                </linearGradient>
                <filter id="rxnFlameBlur">
                  <feGaussianBlur stdDeviation="1.4" />
                </filter>
              </defs>

              {/* Realistic Laser Pointer & Conical Scattered Tyndall Beam */}
              {currentStep.tyndallBeam && (
                <g>
                  <rect x="4" y="110" width="22" height="12" rx="2" fill="#374151" stroke="#1f2937" />
                  <polygon points="26,114 56,112 56,120 26,118" fill="rgba(220,38,38,0.25)" />
                  <polygon points="56,112 164,106 164,126 56,120" fill="rgba(239,68,68,0.48)" filter="url(#rxnFlameBlur)" />
                  <line x1="26" y1="116" x2="212" y2="116" stroke="#dc2626" strokeWidth="1.8" strokeOpacity="0.85" />
                </g>
              )}

              {exp.apparatus === 'beaker' ? (
                <>
                  <g clipPath="url(#rxnBeakerClip)">
                    <rect x="56" y="74" width="108" height="96" fill={currentStep.liquidHex} />
                    <ellipse cx="110" cy="74" rx="54" ry="4" fill="rgba(255,255,255,0.42)" />
                    {currentStep.solidHex && (
                      <path d="M 56 150 Q 110 144 164 150 L 164 170 L 56 170 Z" fill={currentStep.solidHex} stroke="rgba(15,23,42,0.18)" strokeWidth="0.8" />
                    )}
                    {currentStep.bubbles && (
                      <g fill="rgba(255,255,255,0.84)" stroke="rgba(15,23,42,0.2)" strokeWidth="0.4">
                        <circle cx="98" cy="124" r="1.9" />
                        <circle cx="118" cy="110" r="2.1" />
                        <circle cx="108" cy="138" r="1.6" />
                      </g>
                    )}
                  </g>
                  <path d="M 52 40 L 56 40 L 56 164 Q 56 170 64 170 L 156 170 Q 164 170 164 164 L 164 40 L 168 40" fill="url(#rxnGlassSheen)" stroke="var(--chem-glass-stroke)" strokeWidth="2.1" />
                  <g stroke="var(--chem-glass-stroke)" strokeOpacity="0.45" strokeWidth="1">
                    <line x1="72" y1="70" x2="86" y2="70" />
                    <line x1="72" y1="95" x2="82" y2="95" />
                    <line x1="72" y1="120" x2="86" y2="120" />
                  </g>
                </>
              ) : (
                <>
                  <g clipPath="url(#rxnTubeClip)">
                    {currentStep.gasHex && <rect x="84" y="24" width="52" height="72" fill={currentStep.gasHex} />}
                    <rect x="84" y="90" width="52" height="80" fill={currentStep.liquidHex} />
                    <ellipse cx="110" cy="90" rx="26" ry="3.5" fill="rgba(255,255,255,0.42)" />
                    {currentStep.solidHex && (
                      <path d="M 84 150 Q 110 144 136 150 L 136 168 L 84 168 Z" fill={currentStep.solidHex} stroke="rgba(15,23,42,0.18)" strokeWidth="0.8" />
                    )}
                    {currentStep.bubbles && (
                      <g fill="rgba(255,255,255,0.84)" stroke="rgba(15,23,42,0.2)" strokeWidth="0.4">
                        <circle cx="100" cy="124" r="1.9" />
                        <circle cx="117" cy="110" r="2.1" />
                        <circle cx="108" cy="138" r="1.6" />
                      </g>
                    )}
                  </g>
                  <path d="M 78 24 L 84 24 L 84 146 Q 84 168 110 168 Q 136 168 136 146 L 136 24 L 142 24" fill="url(#rxnGlassSheen)" stroke="var(--chem-glass-stroke)" strokeWidth="2.1" />
                </>
              )}

              {currentStep.flameHex && (
                <path d="M 110 172 C 98 186, 100 202, 110 206 C 120 202, 122 186, 110 172 Z" fill={currentStep.flameHex} fillOpacity="0.88" filter="url(#rxnFlameBlur)" />
              )}
            </svg>
          )}
        </div>

        <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center justify-center gap-2 p-3.5 text-xs font-semibold">
          {currentStep.solidLabel && <span className="text-[var(--chem-stage-ink)]">{currentStep.solidLabel}</span>}
          {currentStep.litmusChange && <span className="text-[var(--or)]">· {currentStep.litmusChange}</span>}
          {currentStep.splintResult && (
            <span className="text-[var(--or)]">
              <Sparkles className="mr-1 inline h-3.5 w-3.5" />
              {currentStep.splintResult}
            </span>
          )}
          {currentStep.magnetAttracts !== undefined && (
            <span className="text-[var(--chem-stage-ink)]">
              <Magnet className="mr-1 inline h-3.5 w-3.5 text-[var(--or)]" />
              {currentStep.magnetAttracts ? 'Magnet pulls out Iron' : 'Non-magnetic (FeS formed)'}
            </span>
          )}
        </div>
      </div>

      <div className="slate-card flex flex-col gap-3 p-4">
        <h3 className="text-sm font-bold">Experimental Procedure</h3>
        <div className="grid gap-2">
          {exp.steps.map((st, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setStepIdx(idx);
                onLogJournal('CBSE Bench', st.buttonText, st.observation);
              }}
              className={`min-h-[44px] rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                stepIdx === idx ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]' : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
              }`}
            >
              {st.label} — <span className="opacity-85">{st.buttonText}</span>
            </button>
          ))}
        </div>

        <div className="slate-subcard mt-1 space-y-2 p-4 text-xs leading-relaxed">
          <div><strong className="text-[var(--or)]">Observation: </strong>{currentStep.observation}</div>
          <div className="text-[var(--mute)]"><strong className="text-[var(--ink)]">Inference: </strong>{currentStep.inference}</div>
        </div>
      </div>
    </div>
  );
};
