import React, { useMemo, useState } from 'react';
import {
  Atom,
  BookOpen,
  ClipboardCopy,
  Crosshair,
  Layers,
  Minus,
  Plus,
  Radiation,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  BE_CURVE_POINTS,
  DECAY_PRESETS,
  LIGHT_ATOMS,
  RUTHERFORD_TARGETS,
  calcHydrogenTransition,
  calcNuclearMetrics,
  rutherfordClosestApproachFm,
  type HydrogenTransition,
} from '../utils/atomsNucleiData';

interface AtomsNucleiScreenProps {
  onToast: (msg: string) => void;
}

type AtomsModule = 'build' | 'isotopes' | 'nuclei' | 'rutherford' | 'hydrogen';

interface PhysicsJournalEntry {
  id: string;
  time: string;
  module: string;
  action: string;
  observation: string;
}

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

// Deterministic packed nucleon layout so nucleons never overlap awkwardly
function packNucleons(protons: number, neutrons: number): Array<{ kind: 'p' | 'n'; x: number; y: number }> {
  const total = protons + neutrons;
  if (total === 0) return [];
  const items: Array<{ kind: 'p' | 'n'; x: number; y: number }> = [];
  // Interleave p and n cleanly
  let pRem = protons;
  let nRem = neutrons;
  const order: Array<'p' | 'n'> = [];
  while (pRem > 0 || nRem > 0) {
    if (pRem > 0) {
      order.push('p');
      pRem--;
    }
    if (nRem > 0) {
      order.push('n');
      nRem--;
    }
  }

  const goldenAngle = 2.3999632;
  order.forEach((kind, idx) => {
    if (idx === 0) {
      items.push({ kind, x: 0, y: 0 });
    } else {
      const r = 6.2 * Math.sqrt(idx);
      const a = idx * goldenAngle;
      items.push({ kind, x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
  });
  return items;
}

export const AtomsNucleiScreen: React.FC<AtomsNucleiScreenProps> = ({ onToast }) => {
  const [activeModule, setActiveModule] = useState<AtomsModule>('build');
  const [showJournal, setShowJournal] = useState<boolean>(false);
  const [journal, setJournal] = useState<PhysicsJournalEntry[]>([
    {
      id: 'pj-init',
      time: nowTimeStr(),
      module: 'Atoms & Nuclei',
      action: 'Quantum Bench Ready',
      observation: 'NIST nuclide & Rydberg spectral tables loaded offline.',
    },
  ]);

  const logJournal = (module: string, action: string, observation: string) => {
    setJournal((prev) => [
      {
        id: `pj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        time: nowTimeStr(),
        module,
        action,
        observation,
      },
      ...prev.slice(0, 49),
    ]);
  };

  const handleCopyJournal = async () => {
    const txt = journal
      .slice()
      .reverse()
      .map((j) => `[${j.time}] (${j.module}) ${j.action} -> ${j.observation}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      onToast('Lab Journal copied');
    } catch {
      onToast('Journal visible above');
    }
  };

  // =========================================================
  // MODULE 1: BUILD AN ATOM
  // =========================================================
  const [protons, setProtons] = useState<number>(6);
  const [neutrons, setNeutrons] = useState<number>(6);
  const [electrons, setElectrons] = useState<number>(6);
  const [atomViewMode, setAtomViewMode] = useState<'orbits' | 'cloud'>('orbits');

  const atomDef = useMemo(() => LIGHT_ATOMS.find((a) => a.z === protons) || null, [protons]);
  const massNumberA = protons + neutrons;
  const netCharge = protons - electrons;
  const atomMetrics = useMemo(() => calcNuclearMetrics(protons, neutrons), [protons, neutrons]);

  const shellOccupancies = useMemo(() => {
    const k = Math.min(2, electrons);
    const l = Math.min(8, Math.max(0, electrons - 2));
    const m = Math.max(0, electrons - 10);
    return [k, l, m];
  }, [electrons]);

  const packedAtomNucleons = useMemo(() => packNucleons(protons, neutrons), [protons, neutrons]);

  // =========================================================
  // MODULE 2: ISOTOPES & ATOMIC MASS
  // =========================================================
  const [isoElementZ, setIsoElementZ] = useState<number>(17); // Chlorine default (classic 75.8% Cl-35 / 24.2% Cl-37)
  const [isoMode, setIsoMode] = useState<'mixture' | 'nature'>('mixture');
  const [isoCounts, setIsoCounts] = useState<Record<number, number>>({ 35: 3, 37: 1 });

  const isoElement = useMemo(
    () => LIGHT_ATOMS.find((a) => a.z === isoElementZ) || LIGHT_ATOMS[5],
    [isoElementZ]
  );

  const selectIsoElement = (z: number) => {
    setIsoElementZ(z);
    const def = LIGHT_ATOMS.find((a) => a.z === z) || LIGHT_ATOMS[0];
    const nextCounts: Record<number, number> = {};
    def.isotopes.forEach((iso, idx) => {
      nextCounts[iso.a] = idx === 0 ? 3 : 1;
    });
    setIsoCounts(nextCounts);
  };

  const isoStats = useMemo(() => {
    const naturalMass = isoElement.isotopes.reduce(
      (sum, iso) => sum + (iso.naturalPct / 100) * iso.exactMassU,
      0
    );
    const totalCount = isoElement.isotopes.reduce((s, iso) => s + (isoCounts[iso.a] || 0), 0);
    const mixtureMass =
      totalCount > 0
        ? isoElement.isotopes.reduce(
            (sum, iso) => sum + ((isoCounts[iso.a] || 0) / totalCount) * iso.exactMassU,
            0
          )
        : 0;
    return { naturalMass, mixtureMass, totalCount };
  }, [isoElement, isoCounts]);

  // =========================================================
  // MODULE 3: BUILD A NUCLEUS & RADIOACTIVE DECAY
  // =========================================================
  const [nucZ, setNucZ] = useState<number>(6);
  const [nucN, setNucN] = useState<number>(8); // Starts on Carbon-14
  const [halfLifeUnits, setHalfLifeUnits] = useState<number>(2.0);
  const [decayLog, setDecayLog] = useState<string>('Loaded ¹⁴C (Z = 6, N = 8) — β⁻ emitter (t½ = 5,730 y)');

  const nucMetrics = useMemo(() => calcNuclearMetrics(nucZ, nucN), [nucZ, nucN]);

  const nucElementSym = useMemo(() => {
    if (nucZ === 0) return 'n';
    const light = LIGHT_ATOMS.find((a) => a.z === nucZ);
    if (light) return light.sym;
    const heavies: Record<number, string> = {
      26: 'Fe',
      80: 'Hg',
      81: 'Tl',
      82: 'Pb',
      83: 'Bi',
      84: 'Po',
      85: 'At',
      86: 'Rn',
      88: 'Ra',
      90: 'Th',
      92: 'U',
    };
    return heavies[nucZ] || `Z${nucZ}`;
  }, [nucZ]);

  const triggerDecay = (mode: 'alpha' | 'beta-' | 'beta+' | 'gamma') => {
    if (mode === 'alpha') {
      if (nucZ < 2 || nucN < 2) {
        onToast('Need at least 2p and 2n for α emission');
        return;
      }
      const nextZ = nucZ - 2;
      const nextN = nucN - 2;
      setNucZ(nextZ);
      setNucN(nextN);
      const msg = `α decay: emitted ⁴He → Daughter Z=${nextZ}, N=${nextN}, A=${nextZ + nextN}`;
      setDecayLog(msg);
      logJournal('Nuclei & Decay', 'Emitted α particle', msg);
    } else if (mode === 'beta-') {
      if (nucN < 1) {
        onToast('Need at least 1 neutron for β⁻ decay');
        return;
      }
      const nextZ = nucZ + 1;
      const nextN = nucN - 1;
      setNucZ(nextZ);
      setNucN(nextN);
      const msg = `β⁻ decay: n → p⁺ + e⁻ + ν̄ → Daughter Z=${nextZ}, N=${nextN}`;
      setDecayLog(msg);
      logJournal('Nuclei & Decay', 'Emitted β⁻ electron', msg);
    } else if (mode === 'beta+') {
      if (nucZ < 1) {
        onToast('Need at least 1 proton for β⁺ decay');
        return;
      }
      const nextZ = nucZ - 1;
      const nextN = nucN + 1;
      setNucZ(nextZ);
      setNucN(nextN);
      const msg = `β⁺ decay: p⁺ → n + e⁺ + ν → Daughter Z=${nextZ}, N=${nextN}`;
      setDecayLog(msg);
      logJournal('Nuclei & Decay', 'Emitted β⁺ positron', msg);
    } else {
      const msg = `γ de-excitation: nucleus relaxes to ground state (Z=${nucZ}, N=${nucN} unchanged)`;
      setDecayLog(msg);
      logJournal('Nuclei & Decay', 'Emitted γ photon', msg);
    }
  };

  // =========================================================
  // MODULE 4: RUTHERFORD SCATTERING BENCH
  // =========================================================
  const [ruthModel, setRuthModel] = useState<'rutherford' | 'thomson'>('rutherford');
  const [ruthTargetId, setRuthTargetId] = useState<string>('au');
  const [alphaEnergyMev, setAlphaEnergyMev] = useState<number>(5.5); // Po-214 typical ~5.5–7.7 MeV
  const [impactParamFm, setImpactParamFm] = useState<number>(28);

  const ruthTarget = useMemo(
    () => RUTHERFORD_TARGETS.find((t) => t.id === ruthTargetId) || RUTHERFORD_TARGETS[2],
    [ruthTargetId]
  );

  const closestApproachFm = useMemo(
    () => rutherfordClosestApproachFm(ruthTarget.z, alphaEnergyMev),
    [ruthTarget.z, alphaEnergyMev]
  );

  // Rutherford scattering deflection angle in degrees for chosen impact parameter b
  const singleScatterDeg = useMemo(() => {
    if (ruthModel === 'thomson') return 0.2;
    const b0 = closestApproachFm / 2;
    const rad = 2 * Math.atan2(b0, Math.max(0.5, impactParamFm));
    return (rad * 180) / Math.PI;
  }, [ruthModel, closestApproachFm, impactParamFm]);

  const alphaBeamPaths = useMemo(() => {
    // 11 collinear alpha rays across y offsets around nucleus (185, 130)
    const offsets = [-82, -62, -44, -28, -14, -4, 4, 14, 28, 44, 62, 82];
    const b0 = closestApproachFm / 2;
    return offsets.map((dy, idx) => {
      const yEntry = 130 + dy;
      if (ruthModel === 'thomson') {
        // Uniform positive pudding deflects alpha particles < 1°
        const yExit = yEntry + dy * 0.015;
        return {
          key: idx,
          d: `M 28 ${yEntry} L 312 ${yExit.toFixed(1)}`,
          deg: 0.2,
          isHighlight: false,
        };
      }
      // Map screen pixel offset to femtometre impact parameter (scale ~0.55 fm/px)
      const bFm = Math.max(1.2, Math.abs(dy) * 0.65);
      const thetaRad = 2 * Math.atan2(b0, bFm);
      const thetaDeg = (thetaRad * 180) / Math.PI;
      const sign = dy >= 0 ? 1 : -1;
      const vx = Math.cos(thetaRad);
      const vy = sign * Math.sin(thetaRad);
      // Turning point near nucleus
      const turnX = 185 - Math.min(28, b0 * 0.45) * (thetaRad / Math.PI);
      const turnY = 130 + dy * (thetaDeg > 90 ? 0.42 : 0.72);
      const endX = 185 + vx * 135;
      const endY = 130 + dy * 0.4 + vy * 135;
      return {
        key: idx,
        d: `M 28 ${yEntry} Q ${turnX.toFixed(1)} ${turnY.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`,
        deg: thetaDeg,
        isHighlight: thetaDeg >= 90,
      };
    });
  }, [ruthModel, closestApproachFm]);

  // =========================================================
  // MODULE 5: MODELS OF THE HYDROGEN ATOM & SPECTRA
  // =========================================================
  const [hModel, setHModel] = useState<'bohr' | 'debroglie' | 'rutherford'>('bohr');
  const [nFrom, setNFrom] = useState<number>(3);
  const [nTo, setNTo] = useState<number>(2);
  const [lastTransition, setLastTransition] = useState<HydrogenTransition>(() => calcHydrogenTransition(3, 2));

  const triggerHTransition = (fromLevel: number, toLevel: number) => {
    if (fromLevel === toLevel) {
      onToast('Pick two distinct n levels to emit or absorb a photon');
      return;
    }
    setNFrom(fromLevel);
    setNTo(toLevel);
    const res = calcHydrogenTransition(fromLevel, toLevel);
    setLastTransition(res);
    const kind = fromLevel > toLevel ? 'Emitted' : 'Absorbed';
    logJournal(
      'Hydrogen Spectra',
      `${kind} n=${fromLevel} -> n=${toLevel}`,
      `${res.seriesName} (${res.band}): λ = ${res.wavelengthNm.toFixed(1)} nm, ΔE = ${res.deltaE.toFixed(2)} eV`
    );
  };

  // Notable visible Balmer lines + UV Lyman reference for spectroscope strip
  const SPECTRO_LINES = useMemo(
    () => [
      { label: 'Lyman α', ni: 2, nf: 1, res: calcHydrogenTransition(2, 1) },
      { label: 'Lyman β', ni: 3, nf: 1, res: calcHydrogenTransition(3, 1) },
      { label: 'H-δ', ni: 6, nf: 2, res: calcHydrogenTransition(6, 2) },
      { label: 'H-γ', ni: 5, nf: 2, res: calcHydrogenTransition(5, 2) },
      { label: 'H-β', ni: 4, nf: 2, res: calcHydrogenTransition(4, 2) },
      { label: 'H-α', ni: 3, nf: 2, res: calcHydrogenTransition(3, 2) },
      { label: 'Paschen α', ni: 4, nf: 3, res: calcHydrogenTransition(4, 3) },
    ],
    []
  );

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-4">
      {/* Top Module Switcher */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-2.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'build', label: 'Build an Atom', icon: Atom },
              { id: 'isotopes', label: 'Isotopes & Mass', icon: Layers },
              { id: 'nuclei', label: 'Nuclei & Decay', icon: Radiation },
              { id: 'rutherford', label: 'Rutherford Foil', icon: Crosshair },
              { id: 'hydrogen', label: 'Hydrogen Spectra', icon: Sparkles },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeModule === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveModule(tab.id)}
                className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  active ? 'slate-btn-or' : 'slate-btn'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowJournal((v) => !v)}
          className={`flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
            showJournal ? 'slate-btn-or' : 'slate-btn'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Lab Journal ({journal.length})
        </button>
      </div>

      {/* Collapsible Journal */}
      {showJournal && (
        <div className="slate-card flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--or)]">
              Physics Observation Log
            </h3>
            <button
              type="button"
              onClick={handleCopyJournal}
              className="slate-btn flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              Copy Report
            </button>
          </div>
          <div className="max-h-[180px] space-y-1.5 overflow-y-auto pr-1 font-mono text-xs">
            {journal.map((entry) => (
              <div key={entry.id} className="slate-subcard flex flex-wrap items-baseline justify-between gap-2 px-3 py-2">
                <div>
                  <span className="text-[11px] font-bold text-[var(--or)]">[{entry.module}] </span>
                  <span className="font-semibold text-[var(--ink)]">{entry.action}: </span>
                  <span className="font-sans text-[var(--ink)]">{entry.observation}</span>
                </div>
                <span className="text-[10px] text-[var(--mute)] tabular-nums">{entry.time}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. BUILD AN ATOM                                                      */}
      {/* ===================================================================== */}
      {activeModule === 'build' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  Atomic Builder (Z = {protons}, A = {massNumberA})
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Assemble protons, neutrons &amp; electrons to identify element, net charge, and nuclear stability.
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setAtomViewMode((m) => (m === 'orbits' ? 'cloud' : 'orbits'))}
                  className="chem-stage-btn min-h-[34px] rounded-xl px-3 text-xs font-semibold"
                >
                  Model: {atomViewMode === 'orbits' ? 'Bohr Shells' : 'Quantum Cloud'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProtons(6);
                    setNeutrons(6);
                    setElectrons(6);
                  }}
                  className="chem-stage-btn flex h-[34px] w-[34px] items-center justify-center rounded-xl"
                  title="Reset to Carbon-12"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid items-center gap-4 sm:grid-cols-[1fr_200px]">
              {/* Interactive Atom SVG */}
              <svg viewBox="0 0 280 260" className="mx-auto h-[250px] w-full max-w-[300px]">
                <defs>
                  <radialGradient id="electronCloudGrad" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
                    <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {atomViewMode === 'cloud' && electrons > 0 ? (
                  <circle
                    cx="140"
                    cy="130"
                    r={Math.min(115, 42 + shellOccupancies.filter((c) => c > 0).length * 24)}
                    fill="url(#electronCloudGrad)"
                  />
                ) : (
                  <>
                    {/* K, L, M Bohr Shells */}
                    {[
                      { r: 54, count: shellOccupancies[0], label: 'K' },
                      { r: 82, count: shellOccupancies[1], label: 'L' },
                      { r: 108, count: shellOccupancies[2], label: 'M' },
                    ].map((shell) => (
                      <g key={shell.label}>
                        <circle
                          cx="140"
                          cy="130"
                          r={shell.r}
                          fill="none"
                          stroke="var(--chem-glass-stroke)"
                          strokeOpacity={shell.count > 0 ? 0.55 : 0.18}
                          strokeDasharray={shell.count > 0 ? '4 3' : '2 4'}
                          strokeWidth="1.4"
                        />
                        {Array.from({ length: shell.count }, (_, idx) => {
                          const angle = (idx / shell.count) * Math.PI * 2 - Math.PI / 2;
                          const ex = 140 + Math.cos(angle) * shell.r;
                          const ey = 130 + Math.sin(angle) * shell.r;
                          return (
                            <g key={idx}>
                              <circle cx={ex} cy={ey} r="5.5" fill="#2563eb" stroke="#ffffff" strokeWidth="1.2" />
                              <text x={ex} y={ey + 2.5} textAnchor="middle" fontSize="7" fontWeight="800" fill="#fff">
                                −
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    ))}
                  </>
                )}

                {/* Packed Nucleus */}
                <g transform="translate(140, 130)">
                  {packedAtomNucleons.length === 0 ? (
                    <circle cx="0" cy="0" r="6" fill="none" stroke="var(--chem-stage-mute)" strokeDasharray="2 2" />
                  ) : (
                    packedAtomNucleons.map((nuc, idx) => (
                      <circle
                        key={idx}
                        cx={nuc.x}
                        cy={nuc.y}
                        r="5.6"
                        fill={nuc.kind === 'p' ? '#dc2626' : '#64748b'}
                        stroke="#0f172a"
                        strokeWidth="0.9"
                      />
                    ))
                  )}
                </g>
              </svg>

              {/* Nuclide Tile + Charge / Stability Readouts */}
              <div className="flex flex-col gap-3">
                <div className="chem-lcd flex items-center justify-between p-3.5">
                  <div>
                    <div className="font-mono text-xs text-slate-400 tabular-nums">A = {massNumberA}</div>
                    <div className="font-mono text-xs text-amber-400 tabular-nums">Z = {protons}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-extrabold leading-none text-white">
                      {atomDef ? atomDef.sym : '—'}
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-slate-300">
                      {atomDef ? atomDef.name : 'No Protons'}
                    </div>
                  </div>
                  <div className="text-right font-mono text-sm font-bold text-sky-400 tabular-nums">
                    {netCharge === 0 ? '0' : netCharge > 0 ? `+${netCharge}` : netCharge}
                  </div>
                </div>

                <div className="chem-lcd space-y-1.5 p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Net Charge</span>
                    <span className="font-bold text-white">
                      {netCharge === 0 ? 'Neutral Atom' : netCharge > 0 ? `+${netCharge} Cation` : `${netCharge} Anion`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Nucleus</span>
                    <span
                      className={`font-bold ${
                        atomMetrics.stable ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {atomMetrics.stable ? 'Stable' : 'Unstable'}
                    </span>
                  </div>
                  <div className="flex justify-between font-mono text-[11px]">
                    <span className="text-slate-400">Shells K·L·M</span>
                    <span className="text-slate-200 tabular-nums">
                      {shellOccupancies[0]}·{shellOccupancies[1]}·{shellOccupancies[2]}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Subatomic Particle Trays */}
            <div className="chem-bench-floor -mx-5 -mb-5 grid gap-3 p-4 sm:grid-cols-3">
              {[
                { label: 'Protons (p⁺)', val: protons, min: 0, max: 18, color: '#dc2626', set: setProtons },
                { label: 'Neutrons (n⁰)', val: neutrons, min: 0, max: 22, color: '#64748b', set: setNeutrons },
                { label: 'Electrons (e⁻)', val: electrons, min: 0, max: 18, color: '#2563eb', set: setElectrons },
              ].map((ctrl) => (
                <div
                  key={ctrl.label}
                  className="flex items-center justify-between rounded-xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] px-3 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: ctrl.color }} />
                    <div>
                      <div className="text-xs font-bold">{ctrl.label}</div>
                      <div className="font-mono text-xs text-[var(--chem-stage-mute)] tabular-nums">{ctrl.val}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => ctrl.set(Math.max(ctrl.min, ctrl.val - 1))}
                      className="chem-stage-btn flex h-8 w-8 items-center justify-center rounded-lg"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => ctrl.set(Math.min(ctrl.max, ctrl.val + 1))}
                      className="chem-stage-btn flex h-8 w-8 items-center justify-center rounded-lg"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="slate-card flex flex-col justify-between gap-3 p-4">
            <div className="space-y-3">
              <h3 className="text-sm font-bold">Quick Nuclide Presets</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  { lbl: '¹H Hydrogen', p: 1, n: 0, e: 1 },
                  { lbl: '⁴He Helium', p: 2, n: 2, e: 2 },
                  { lbl: '⁷Li⁺ Ion', p: 3, n: 4, e: 2 },
                  { lbl: '¹²C Carbon', p: 6, n: 6, e: 6 },
                  { lbl: '¹⁶O²⁻ Oxide', p: 8, n: 8, e: 10 },
                  { lbl: '²³Na⁺ Cation', p: 11, n: 12, e: 10 },
                ].map((pre) => (
                  <button
                    key={pre.lbl}
                    type="button"
                    onClick={() => {
                      setProtons(pre.p);
                      setNeutrons(pre.n);
                      setElectrons(pre.e);
                    }}
                    className="slate-btn min-h-[40px] rounded-xl px-2.5 text-xs font-semibold"
                  >
                    {pre.lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="slate-subcard space-y-2 p-3.5 text-xs">
              <div className="font-bold">Atomic Identity Rule</div>
              <p className="leading-relaxed text-[var(--mute)]">
                Proton count (Z) fixes the chemical element. Neutron count (N) determines the isotope and nuclear
                stability, while electron count (e⁻) sets net ionic charge (q = Z − e⁻).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. ISOTOPES & ATOMIC MASS                                             */}
      {/* ===================================================================== */}
      {activeModule === 'isotopes' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  Isotope Scale &amp; Weighted Atomic Mass ({isoElement.name}, Z = {isoElement.z})
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Place isotopes onto the precision balance pan or compare against natural terrestrial abundance.
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsoMode('mixture')}
                  className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold ${
                    isoMode === 'mixture' ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  My Mix
                </button>
                <button
                  type="button"
                  onClick={() => setIsoMode('nature')}
                  className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold ${
                    isoMode === 'nature' ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  Nature&apos;s Mix
                </button>
              </div>
            </div>

            {/* Balance Pan Visualization */}
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="flex min-h-[120px] w-full max-w-[440px] flex-wrap items-center justify-center gap-2 rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-4">
                {isoMode === 'nature' ? (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {isoElement.isotopes.map((iso) => (
                      <div key={iso.a} className="flex flex-col items-center gap-1 rounded-xl border border-black/15 bg-white/75 px-3 py-2 text-[#111827]">
                        <span className="font-mono text-sm font-extrabold">
                          {iso.a}{isoElement.sym}
                        </span>
                        <span className="font-mono text-xs font-bold text-amber-700 tabular-nums">
                          {iso.naturalPct.toFixed(2)}%
                        </span>
                      </div>
                    ))}
                  </div>
                ) : isoStats.totalCount === 0 ? (
                  <span className="text-xs text-[var(--chem-stage-mute)]">Add isotope atoms below onto the balance pan</span>
                ) : (
                  isoElement.isotopes.map((iso) =>
                    Array.from({ length: Math.min(24, isoCounts[iso.a] || 0) }, (_, i) => (
                      <div
                        key={`${iso.a}-${i}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-700 bg-slate-200 font-mono text-[10px] font-extrabold text-slate-900"
                      >
                        {iso.a}{isoElement.sym}
                      </div>
                    ))
                  )
                )}
              </div>

              <div className="chem-lcd grid w-full max-w-[440px] grid-cols-2 gap-3 p-3.5 text-center">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    {isoMode === 'nature' ? 'Nature Average Mass' : 'Your Mixture Mass'}
                  </div>
                  <div className="mt-0.5 font-mono text-2xl font-extrabold text-amber-400 tabular-nums">
                    {(isoMode === 'nature' ? isoStats.naturalMass : isoStats.mixtureMass).toFixed(4)} u
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">IUPAC Natural Mass</div>
                  <div className="mt-0.5 font-mono text-2xl font-extrabold text-white tabular-nums">
                    {isoStats.naturalMass.toFixed(4)} u
                  </div>
                </div>
              </div>
            </div>

            {isoMode === 'mixture' && (
              <div className="chem-bench-floor -mx-5 -mb-5 grid gap-2.5 p-4 sm:grid-cols-3">
                {isoElement.isotopes.map((iso) => {
                  const cnt = isoCounts[iso.a] || 0;
                  return (
                    <div
                      key={iso.a}
                      className="flex items-center justify-between rounded-xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] px-3 py-2"
                    >
                      <div>
                        <div className="font-mono text-xs font-extrabold">
                          {iso.a}{isoElement.sym}
                        </div>
                        <div className="font-mono text-[10px] text-[var(--chem-stage-mute)] tabular-nums">
                          {iso.exactMassU.toFixed(4)} u · ×{cnt}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setIsoCounts((prev) => ({ ...prev, [iso.a]: Math.max(0, (prev[iso.a] || 0) - 1) }))
                          }
                          className="chem-stage-btn flex h-8 w-8 items-center justify-center rounded-lg"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setIsoCounts((prev) => ({ ...prev, [iso.a]: Math.min(20, (prev[iso.a] || 0) + 1) }))
                          }
                          className="chem-stage-btn flex h-8 w-8 items-center justify-center rounded-lg"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="slate-card flex flex-col gap-3 p-4">
            <h3 className="text-sm font-bold">Select Element (Z = 1..18)</h3>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {LIGHT_ATOMS.filter((a) => a.isotopes.length > 1).map((a) => {
                const active = a.z === isoElementZ;
                return (
                  <button
                    key={a.z}
                    type="button"
                    onClick={() => selectIsoElement(a.z)}
                    className={`rounded-xl border p-2 text-center transition ${
                      active
                        ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                        : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                    }`}
                  >
                    <div className="font-mono text-[10px] opacity-75">{a.z}</div>
                    <div className="text-sm font-extrabold">{a.sym}</div>
                  </button>
                );
              })}
            </div>

            <div className="slate-subcard space-y-2 p-3.5 text-xs">
              <div className="font-bold">Percentage Composition Formula</div>
              <div className="font-mono text-[11px] text-[var(--mute)]">
                Ar = Σ (fᵢ × mᵢ) = {isoElement.isotopes.map((iso) => {
                  const frac =
                    isoMode === 'nature'
                      ? iso.naturalPct / 100
                      : isoStats.totalCount > 0
                        ? (isoCounts[iso.a] || 0) / isoStats.totalCount
                        : 0;
                  return `(${(frac * 100).toFixed(1)}% × ${iso.exactMassU.toFixed(3)})`;
                }).join(' + ')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. BUILD A NUCLEUS, BINDING ENERGY CURVE & RADIOACTIVE DECAY          */}
      {/* ===================================================================== */}
      {activeModule === 'nuclei' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  Nuclear Stability, Binding Energy &amp; Decay ({nucMetrics.a}{nucElementSym})
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Explore Segrè Z–N stability band, mass defect Δm·931.5 MeV, and trigger α / β⁻ / β⁺ / γ decay.
                </p>
              </div>
              <select
                value=""
                onChange={(e) => {
                  const found = DECAY_PRESETS.find((d) => d.id === e.target.value);
                  if (found) {
                    setNucZ(found.z);
                    setNucN(found.n);
                    setDecayLog(`Loaded ${found.label} · t½ = ${found.halfLifeLabel}`);
                  }
                }}
                className="slate-input min-h-[38px] px-3 text-xs font-semibold"
              >
                <option value="">Load Preset Nuclide...</option>
                {DECAY_PRESETS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label} (t½ {d.halfLifeLabel})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Segrè Z vs N Stability Chart */}
              <svg viewBox="0 0 260 220" className="w-full rounded-xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)]">
                <line x1="36" y1="186" x2="244" y2="186" stroke="var(--chem-stage-mute)" strokeWidth="1.2" />
                <line x1="36" y1="16" x2="36" y2="186" stroke="var(--chem-stage-mute)" strokeWidth="1.2" />
                <text x="140" y="208" fontSize="9" fill="var(--chem-stage-mute)" textAnchor="middle">
                  Neutrons N (0–155)
                </text>
                <text x="14" y="102" fontSize="9" fill="var(--chem-stage-mute)" transform="rotate(-90 14 102)" textAnchor="middle">
                  Protons Z (0–100)
                </text>
                {/* N = Z line */}
                <line
                  x1="36"
                  y1="186"
                  x2={36 + (100 / 155) * 202}
                  y2={186 - (100 / 100) * 165}
                  stroke="#94a3b8"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                {/* Valley of Beta Stability Strip */}
                {(() => {
                  const pts: string[] = [];
                  for (let z = 1; z <= 82; z += 4) {
                    const idealN = z + 0.006 * z * z;
                    const x = 36 + (idealN / 155) * 202;
                    const y = 186 - (z / 100) * 165;
                    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
                  }
                  return (
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="6"
                      strokeOpacity="0.32"
                      strokeLinecap="round"
                      points={pts.join(' ')}
                    />
                  );
                })()}
                {/* Current Nucleus Dot */}
                <circle
                  cx={36 + (Math.min(155, nucN) / 155) * 202}
                  cy={186 - (Math.min(100, nucZ) / 100) * 165}
                  r="6"
                  fill={nucMetrics.stable ? '#10b981' : '#ea580c'}
                  stroke="#0f172a"
                  strokeWidth="1.5"
                />
              </svg>

              {/* Binding Energy & Mass Defect LCD */}
              <div className="flex flex-col justify-between gap-2">
                <div className="chem-lcd space-y-2 p-3.5 font-mono text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Nuclide</span>
                    <span className="text-sm font-extrabold text-white">
                      {nucMetrics.a}{nucElementSym} (Z={nucZ}, N={nucN})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Binding Energy</span>
                    <span className="font-bold text-amber-400">{nucMetrics.bindingEnergyMev.toFixed(2)} MeV</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">BE / Nucleon</span>
                    <span className="font-bold text-emerald-400">{nucMetrics.bePerNucleonMev.toFixed(3)} MeV</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Mass Defect Δm</span>
                    <span className="text-slate-200">{nucMetrics.massDefectU.toFixed(4)} u</span>
                  </div>
                  <div className="border-t border-slate-700 pt-1.5 text-[11px] font-sans">
                    <span className="text-slate-400">Favored Path: </span>
                    <span className="font-semibold text-white">{nucMetrics.recommendedDecay}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-2.5 text-[11px] font-medium">
                  {decayLog}
                </div>
              </div>
            </div>

            <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center justify-between gap-2 p-4">
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={() => triggerDecay('alpha')} className="slate-btn-or min-h-[38px] rounded-xl px-3 text-xs font-semibold">
                  Emit α (⁴He)
                </button>
                <button type="button" onClick={() => triggerDecay('beta-')} className="chem-stage-btn min-h-[38px] rounded-xl px-3 text-xs font-semibold">
                  Emit β⁻
                </button>
                <button type="button" onClick={() => triggerDecay('beta+')} className="chem-stage-btn min-h-[38px] rounded-xl px-3 text-xs font-semibold">
                  Emit β⁺
                </button>
                <button type="button" onClick={() => triggerDecay('gamma')} className="chem-stage-btn min-h-[38px] rounded-xl px-3 text-xs font-semibold">
                  Emit γ
                </button>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-xs">
                <button type="button" onClick={() => setNucZ((z) => Math.max(1, z - 1))} className="chem-stage-btn h-8 rounded-lg px-2">-p⁺</button>
                <button type="button" onClick={() => setNucZ((z) => Math.min(96, z + 1))} className="chem-stage-btn h-8 rounded-lg px-2">+p⁺</button>
                <button type="button" onClick={() => setNucN((n) => Math.max(0, n - 1))} className="chem-stage-btn h-8 rounded-lg px-2">-n⁰</button>
                <button type="button" onClick={() => setNucN((n) => Math.min(150, n + 1))} className="chem-stage-btn h-8 rounded-lg px-2">+n⁰</button>
              </div>
            </div>
          </div>

          <div className="slate-card flex flex-col justify-between gap-3 p-4">
            <div>
              <h3 className="text-sm font-bold">Binding Energy / Nucleon Curve &amp; Half-Life Law</h3>
              <p className="text-xs text-[var(--mute)]">
                Peak near ⁵⁶Fe (~8.79 MeV); light fusion &amp; heavy fission both release energy.
              </p>
            </div>

            {/* BE/A Chart */}
            <svg viewBox="0 0 320 140" className="w-full rounded-xl border border-[var(--line)] bg-[var(--card2)]">
              <line x1="34" y1="15" x2="34" y2="116" stroke="var(--mute)" strokeWidth="1" />
              <line x1="34" y1="116" x2="305" y2="116" stroke="var(--mute)" strokeWidth="1" />
              <text x="170" y="132" fontSize="8.5" fill="var(--mute)" textAnchor="middle">
                Mass Number A
              </text>
              <polyline
                fill="none"
                stroke="var(--or)"
                strokeWidth="2.2"
                points={BE_CURVE_POINTS.map((p) => {
                  const x = 34 + (p.a / 245) * 265;
                  const y = 116 - (p.bePerA / 10) * 95;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                }).join(' ')}
              />
              {BE_CURVE_POINTS.filter((_, i) => i % 2 === 0).map((p) => {
                const x = 34 + (p.a / 245) * 265;
                const y = 116 - (p.bePerA / 10) * 95;
                return (
                  <g key={p.label}>
                    <circle cx={x} cy={y} r="3" fill="var(--ink)" />
                    <text x={x} y={y - 6} fontSize="7.5" fill="var(--ink)" textAnchor="middle">
                      {p.label}
                    </text>
                  </g>
                );
              })}
              {/* Marker for active nucleus */}
              {nucMetrics.a >= 2 && nucMetrics.a <= 245 && (
                <circle
                  cx={34 + (nucMetrics.a / 245) * 265}
                  cy={116 - (Math.min(9.5, nucMetrics.bePerNucleonMev) / 10) * 95}
                  r="4.5"
                  fill="#10b981"
                  stroke="#fff"
                  strokeWidth="1.2"
                />
              )}
            </svg>

            {/* Half-Life N(t) Slider */}
            <div className="slate-subcard space-y-2 p-3.5">
              <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                <span className="font-sans font-bold">Elapsed Half-Lives (t / t½)</span>
                <span className="font-bold text-[var(--or)]">
                  {halfLifeUnits.toFixed(1)} t½ → {(100 * Math.pow(0.5, halfLifeUnits)).toFixed(1)}% remaining
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={6}
                step={0.25}
                value={halfLifeUnits}
                onChange={(e) => setHalfLifeUnits(parseFloat(e.target.value))}
                className="w-full accent-[var(--or)]"
              />
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 4. RUTHERFORD SCATTERING EXPERIMENT                                   */}
      {/* ===================================================================== */}
      {activeModule === 'rutherford' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  Geiger–Marsden α-Scattering Chamber ({ruthTarget.name})
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Compare concentrated Coulomb repulsion (Rutherford) against Thomson&apos;s Plum Pudding model.
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setRuthModel('rutherford')}
                  className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold ${
                    ruthModel === 'rutherford' ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  Nuclear Atom
                </button>
                <button
                  type="button"
                  onClick={() => setRuthModel('thomson')}
                  className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold ${
                    ruthModel === 'thomson' ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  Plum Pudding
                </button>
              </div>
            </div>

            <svg viewBox="0 0 340 260" className="mx-auto h-[260px] w-full max-w-[440px]">
              {/* Annular ZnS Scintillation Screen */}
              <circle
                cx="185"
                cy="130"
                r="116"
                fill="rgba(15, 23, 42, 0.08)"
                stroke="#475569"
                strokeWidth="4"
                strokeDasharray="10 4"
              />
              {/* Collimated Lead Box α-Emitter on Left */}
              <rect x="6" y="106" width="24" height="48" rx="4" fill="#374151" />
              <text x="18" y="133" textAnchor="middle" fontSize="9" fontWeight="800" fill="#facc15">
                α
              </text>

              {/* Target Foil / Plum Pudding Sphere */}
              {ruthModel === 'thomson' ? (
                <g>
                  <circle cx="185" cy="130" r="36" fill="rgba(251, 146, 60, 0.28)" stroke="#ea580c" strokeDasharray="3 3" />
                  {[-16, 0, 16].map((dx) =>
                    [-16, 16].map((dy) => (
                      <circle key={`${dx}-${dy}`} cx={185 + dx} cy={130 + dy} r="3" fill="#2563eb" />
                    ))
                  )}
                </g>
              ) : (
                <g>
                  <circle cx="185" cy="130" r="14" fill="rgba(250, 204, 21, 0.22)" />
                  <circle cx="185" cy="130" r="7" fill={ruthTarget.color} stroke="#92400e" strokeWidth="1.4" />
                </g>
              )}

              {/* α Trajectories */}
              {alphaBeamPaths.map((ray) => (
                <path
                  key={ray.key}
                  d={ray.d}
                  fill="none"
                  stroke={ray.isHighlight ? '#dc2626' : '#f59e0b'}
                  strokeWidth={ray.isHighlight ? '2' : '1.3'}
                  strokeOpacity={ray.isHighlight ? 0.95 : 0.72}
                />
              ))}
            </svg>

            <div className="chem-bench-floor -mx-5 -mb-5 grid gap-3 p-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>α Particle Energy (E)</span>
                  <span>{alphaEnergyMev.toFixed(1)} MeV</span>
                </div>
                <input
                  type="range"
                  min={2.0}
                  max={10.0}
                  step={0.2}
                  value={alphaEnergyMev}
                  onChange={(e) => setAlphaEnergyMev(parseFloat(e.target.value))}
                  className="w-full accent-[var(--or)]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>Test Impact Parameter (b)</span>
                  <span>{impactParamFm} fm</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={120}
                  step={2}
                  value={impactParamFm}
                  onChange={(e) => setImpactParamFm(parseInt(e.target.value, 10))}
                  className="w-full accent-[var(--or)]"
                />
              </div>
            </div>
          </div>

          <div className="slate-card flex flex-col justify-between gap-3 p-4">
            <div className="space-y-3">
              <h3 className="text-sm font-bold">Select Foil Target (Z)</h3>
              <div className="grid grid-cols-3 gap-2">
                {RUTHERFORD_TARGETS.map((t) => {
                  const active = t.id === ruthTargetId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setRuthTargetId(t.id)}
                      className={`rounded-xl border p-3 text-center transition ${
                        active
                          ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                          : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                      }`}
                    >
                      <div className="text-lg font-extrabold">{t.sym}</div>
                      <div className="font-mono text-[11px] opacity-80">Z = {t.z}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="slate-subcard space-y-2 p-3.5 font-mono text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="font-sans text-[var(--mute)]">Distance of Closest Approach r₀</span>
                <span className="font-bold text-[var(--or)]">{closestApproachFm.toFixed(1)} fm</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-[var(--mute)]">Deflection θ at b = {impactParamFm} fm</span>
                <span className="font-bold">{singleScatterDeg.toFixed(1)}°</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-[var(--mute)]">Backscatter Fraction (θ &gt; 90°)</span>
                <span className="font-bold">
                  {ruthModel === 'thomson' ? '~0.00%' : '1 in ~8,000'}
                </span>
              </div>
            </div>

            <div className="slate-subcard p-3.5 text-xs leading-relaxed text-[var(--mute)]">
              Formula: <span className="font-mono font-semibold text-[var(--ink)]">r₀ = (2·Z·k·e²) / E</span>. Large-angle
              backscattering (red trajectories) proves nearly all atomic mass &amp; positive charge sit inside a core
              smaller than r₀ ≈ 10⁻¹⁴ m.
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 5. MODELS OF THE HYDROGEN ATOM & RYDBERG SPECTROSCOPY                 */}
      {/* ===================================================================== */}
      {activeModule === 'hydrogen' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  Hydrogen Atom Models &amp; Quantum Spectra
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Jump electron levels n = 1..6 to inspect Bohr quantized orbits, de Broglie standing waves &amp; spectral lines.
                </p>
              </div>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'bohr', label: 'Bohr Orbits' },
                    { id: 'debroglie', label: 'de Broglie Wave' },
                    { id: 'rutherford', label: 'Classical' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setHModel(m.id)}
                    className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold ${
                      hModel === m.id ? 'slate-btn-or' : 'chem-stage-btn'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid items-center gap-4 sm:grid-cols-[1fr_210px]">
              {/* Hydrogen Model SVG */}
              <svg viewBox="0 0 280 260" className="mx-auto h-[250px] w-full max-w-[300px]">
                <circle cx="140" cy="130" r="7" fill="#dc2626" stroke="#1e293b" strokeWidth="1.2" />
                <text x="140" y="133" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff">
                  p⁺
                </text>

                {hModel === 'rutherford' ? (
                  <path
                    d="M 245 130 C 245 45, 50 40, 52 130 C 54 205, 200 200, 198 130 C 196 80, 95 85, 96 130 C 98 165, 165 162, 162 130 C 160 112, 144 118, 140 130"
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth="1.8"
                    strokeDasharray="4 3"
                  />
                ) : (
                  <>
                    {[1, 2, 3, 4, 5, 6].map((level) => {
                      const r = 18 + level * 16;
                      const isTarget = level === nTo;
                      return (
                        <circle
                          key={level}
                          cx="140"
                          cy="130"
                          r={r}
                          fill="none"
                          stroke={isTarget ? lastTransition.hexColor : 'var(--chem-glass-stroke)'}
                          strokeOpacity={isTarget ? 0.9 : 0.3}
                          strokeWidth={isTarget ? 2 : 1.1}
                        />
                      );
                    })}

                    {/* de Broglie Standing Wave loop for current n = nTo */}
                    {hModel === 'debroglie' && (() => {
                      const baseR = 18 + nTo * 16;
                      const pts: string[] = [];
                      for (let deg = 0; deg <= 360; deg += 4) {
                        const rad = (deg * Math.PI) / 180;
                        const rr = baseR + 4.5 * Math.sin(nTo * rad);
                        const x = 140 + rr * Math.cos(rad);
                        const y = 130 + rr * Math.sin(rad);
                        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
                      }
                      return (
                        <polyline
                          fill="none"
                          stroke="#2563eb"
                          strokeWidth="2"
                          points={pts.join(' ')}
                        />
                      );
                    })()}

                    {/* Transition Photon Arrow & Electron */}
                    {(() => {
                      const rFrom = 18 + nFrom * 16;
                      const rTo = 18 + nTo * 16;
                      return (
                        <>
                          <line
                            x1={140 + rFrom}
                            y1="130"
                            x2={140 + rTo}
                            y2="130"
                            stroke={lastTransition.hexColor}
                            strokeWidth="2.4"
                            strokeDasharray="3 2"
                          />
                          <circle cx={140 + rTo} cy="130" r="5.5" fill="#2563eb" stroke="#fff" strokeWidth="1.3" />
                        </>
                      );
                    })()}
                  </>
                )}
              </svg>

              {/* Photon Spectrometer Readout */}
              <div className="flex flex-col gap-3">
                <div className="chem-lcd space-y-2 p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {lastTransition.seriesName} Series · {lastTransition.band}
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-amber-400 tabular-nums">
                    {lastTransition.wavelengthNm.toFixed(1)} <span className="text-xs text-slate-400">nm</span>
                  </div>
                  <div className="flex items-center justify-between font-mono text-xs text-slate-300 tabular-nums">
                    <span>ΔE = {lastTransition.deltaE.toFixed(3)} eV</span>
                    <span
                      className="h-3.5 w-8 rounded border border-white/25"
                      style={{ backgroundColor: lastTransition.hexColor }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3 text-xs">
                  {hModel === 'rutherford' ? (
                    <span className="text-[var(--chem-stage-mute)]">
                      Classical failure: accelerating e⁻ would radiate continuously and spiral into p⁺ in ~10⁻¹¹ s.
                    </span>
                  ) : hModel === 'debroglie' ? (
                    <span className="font-mono text-[11px]">
                      2πrₙ = {nTo}λ standing electron wave explains why angular momentum L = nℏ is quantized.
                    </span>
                  ) : (
                    <span className="font-mono text-[11px]">
                      E(n={nTo}) = {(-13.606 / (nTo * nTo)).toFixed(2)} eV
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Calibrated Spectroscope Strip */}
            <div className="chem-bench-floor -mx-5 -mb-5 space-y-2 p-4">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[var(--chem-stage-mute)]">
                <span>Hydrogen Emission Lines (Tap Line to Trigger Transition)</span>
                <span className="font-mono">R = 1.097×10⁷ m⁻¹</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SPECTRO_LINES.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => triggerHTransition(sp.ni, sp.nf)}
                    className="chem-lcd flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] hover:border-amber-400"
                  >
                    <span
                      className="h-4 w-1.5 rounded-sm"
                      style={{ backgroundColor: sp.res.hexColor }}
                    />
                    <span>
                      <strong className="text-white">{sp.label}</strong>{' '}
                      <span className="font-mono text-slate-300 tabular-nums">
                        ({sp.res.wavelengthNm.toFixed(0)} nm)
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="slate-card flex flex-col justify-between gap-3 p-4">
            <div className="space-y-3">
              <h3 className="text-sm font-bold">Select Energy-Level Jump (n_i → n_f)</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--mute)]">
                    Initial Level (n_i)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={`ni-${n}`}
                        type="button"
                        onClick={() => triggerHTransition(n, nTo)}
                        className={`min-h-[38px] rounded-xl font-mono text-xs font-bold ${
                          nFrom === n ? 'slate-btn-or' : 'slate-btn'
                        }`}
                      >
                        n={n}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--mute)]">
                    Final Level (n_f)
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={`nf-${n}`}
                        type="button"
                        onClick={() => triggerHTransition(nFrom, n)}
                        className={`min-h-[38px] rounded-xl font-mono text-xs font-bold ${
                          nTo === n ? 'slate-btn-inv' : 'slate-btn'
                        }`}
                      >
                        n={n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="slate-subcard space-y-1.5 p-3.5 font-mono text-xs tabular-nums">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="flex items-center justify-between border-b border-[var(--line)]/50 py-1 last:border-b-0">
                  <span>n = {n} orbit</span>
                  <span className="font-bold">E = {(-13.6057 / (n * n)).toFixed(2)} eV</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
