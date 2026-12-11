import React, { useMemo, useState } from 'react';
import {
  Atom,
  Calculator,
  CheckCircle2,
  Flame,
  Gauge,
  Grid3X3,
  RotateCcw,
  Scale,
  Search,
} from 'lucide-react';
import {
  CATEGORY_COLORS,
  ELEMENT_BY_SYMBOL,
  PERIODIC_ELEMENTS,
  VSEPR_SHAPES,
  balanceChemicalEquation,
  parseChemicalFormula,
  type ElementCategory,
  type PeriodicElement,
} from '../utils/periodicTableData';
import { RICH_ELEMENT_BY_Z, LATTICE_NAMES } from '../utils/periodicTableRichData';
import { REACTION_DB_LITE, type ReactionDatasetKind } from '../utils/reactionDbLite';

interface ChemLabToolsProps {
  onToast: (msg: string) => void;
  onLogJournal: (module: string, action: string, observation: string) => void;
}

type ChemToolTab = 'periodic' | 'balancer' | 'kinetics' | 'gaslaws' | 'vsepr';

const SAMPLE_FORMULAS = [
  'H2SO4',
  'KMnO4',
  'CuSO4.5H2O',
  'FeSO4.(NH4)2SO4.6H2O',
  'Ca(OH)2',
  'Na2CO3.10H2O',
  'K2Cr2O7',
  'C6H12O6',
];

const SAMPLE_EQUATIONS = [
  { label: 'KMnO₄ + Oxalic Acid (CBSE)', eq: 'KMnO4 + H2SO4 + H2C2O4 -> K2SO4 + MnSO4 + CO2 + H2O' },
  { label: 'Rusting / Iron Oxide', eq: 'Fe + O2 -> Fe2O3' },
  { label: 'Haber Ammonia Synthesis', eq: 'N2 + H2 -> NH3' },
  { label: 'Permanganate + FAS (CBSE)', eq: 'KMnO4 + FeSO4 + H2SO4 -> K2SO4 + MnSO4 + Fe2(SO4)3 + H2O' },
  { label: 'Copper + Conc. HNO₃', eq: 'Cu + HNO3 -> Cu(NO3)2 + NO2 + H2O' },
  { label: 'Photosynthesis', eq: 'CO2 + H2O -> C6H12O6 + O2' },
];

export const ChemLabTools: React.FC<ChemLabToolsProps> = ({ onToast, onLogJournal }) => {
  const [subTab, setSubTab] = useState<ChemToolTab>('periodic');

  // ---------- 1. Periodic Table + Molar Mass + Dilution ----------
  const [selectedEl, setSelectedEl] = useState<PeriodicElement>(ELEMENT_BY_SYMBOL['Fe'] || PERIODIC_ELEMENTS[0]);
  const [catFilter, setCatFilter] = useState<'all' | ElementCategory>('all');
  const [formulaInput, setFormulaInput] = useState<string>('CuSO4.5H2O');
  const [targetMolarity, setTargetMolarity] = useState<number>(0.1);
  const [targetVolMl, setTargetVolMl] = useState<number>(250);
  const [stockMolarity, setStockMolarity] = useState<number>(1.0);

  const parsedFormula = useMemo(() => {
    try {
      return { ok: true as const, data: parseChemicalFormula(formulaInput) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : 'Invalid formula' };
    }
  }, [formulaInput]);

  const solidPrepGrams = useMemo(() => {
    if (!parsedFormula.ok) return 0;
    return targetMolarity * parsedFormula.data.molarMass * (targetVolMl / 1000);
  }, [parsedFormula, targetMolarity, targetVolMl]);

  const dilutionStockMl = useMemo(() => {
    if (stockMolarity <= 0) return 0;
    return (targetMolarity * targetVolMl) / stockMolarity;
  }, [targetMolarity, targetVolMl, stockMolarity]);

  // ---------- 2. Chemical Equation Balancer ----------
  const [eqInput, setEqInput] = useState<string>(SAMPLE_EQUATIONS[0].eq);
  const [scaleMoles, setScaleMoles] = useState<number>(1.0);

  const balancedResult = useMemo(() => {
    try {
      return { ok: true as const, data: balanceChemicalEquation(eqInput) };
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : 'Unable to balance' };
    }
  }, [eqInput]);

  // ---------- 3. Gas Laws Piston & Manometer Chamber (PV = nRT) ----------
  const R_ATM_L = 0.082057;
  const [gasMoles, setGasMoles] = useState<number>(1.0);
  const [gasTempK, setGasTempK] = useState<number>(298);
  const [gasVolumeL, setGasVolumeL] = useState<number>(24.5);
  const [gasLockMode, setGasLockMode] = useState<'free' | 'isobaric' | 'isothermal'>('free');

  const gasPressureAtm = useMemo(() => {
    return (gasMoles * R_ATM_L * gasTempK) / Math.max(2, gasVolumeL);
  }, [gasMoles, gasTempK, gasVolumeL]);

  const handleTempChange = (nextT: number) => {
    if (gasLockMode === 'isobaric') {
      // Hold current P constant -> scale V linearly with T
      const curP = gasPressureAtm;
      const nextV = Math.min(45, Math.max(4, (gasMoles * R_ATM_L * nextT) / curP));
      setGasVolumeL(+nextV.toFixed(1));
    }
    setGasTempK(nextT);
  };

  const handleVolumeChange = (nextV: number) => {
    if (gasLockMode === 'isobaric') {
      // Scale T with V at fixed P
      const curP = gasPressureAtm;
      const nextT = Math.min(600, Math.max(120, Math.round((curP * nextV) / (gasMoles * R_ATM_L))));
      setGasTempK(nextT);
    }
    setGasVolumeL(nextV);
  };

  // Bourdon dial needle angle (-130° to +130° across 0..10 atm)
  const gaugeAngleDeg = useMemo(() => {
    const clamped = Math.min(10, Math.max(0, gasPressureAtm));
    return -125 + (clamped / 10) * 250;
  }, [gasPressureAtm]);

  // Deterministic gas particle positions driven by pressure/temp without continuous animation loops
  const gasParticles = useMemo(() => {
    const count = Math.min(28, Math.max(6, Math.round(gasMoles * 10)));
    const pistonTopY = 232 - ((gasVolumeL - 4) / 41) * 140; // maps 4L..45L -> lower..higher chamber
    const heightSpan = Math.max(24, 240 - pistonTopY);
    return Array.from({ length: count }, (_, idx) => {
      const rx = ((idx * 37 + Math.round(gasTempK * 0.3)) % 88) + 6;
      const ry = pistonTopY + 8 + ((idx * 53 + Math.round(gasVolumeL * 3)) % Math.max(12, Math.floor(heightSpan - 14)));
      return { id: idx, cx: 92 + (rx / 100) * 116, cy: ry };
    });
  }, [gasMoles, gasVolumeL, gasTempK]);

  // ---------- 4. 3D VSEPR Geometry Viewer ----------
  const [vseprId, setVseprId] = useState<string>(VSEPR_SHAPES[2].id); // CH4 tetrahedral
  const [yawDeg, setYawDeg] = useState<number>(28);
  const [pitchDeg, setPitchDeg] = useState<number>(18);
  const [showLonePairs, setShowLonePairs] = useState<boolean>(true);
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number; yaw: number; pitch: number } | null>(null);

  // ---------- 5. Reaction Kinetics & Energetics (hesther/reactiondatabase) ----------
  const [rxnFilter, setRxnFilter] = useState<'all' | ReactionDatasetKind>('all');
  const [rxnSearch, setRxnSearch] = useState<string>('');
  const [selectedRxnId, setSelectedRxnId] = useState<string>(REACTION_DB_LITE[0].id);
  const [rxnTempK, setRxnTempK] = useState<number>(298);
  const [catalystDropKj, setCatalystDropKj] = useState<number>(0);

  const filteredReactions = useMemo(() => {
    const q = rxnSearch.trim().toLowerCase();
    return REACTION_DB_LITE.filter((r) => {
      if (rxnFilter !== 'all' && r.dataset !== rxnFilter) return false;
      if (!q) return true;
      return (
        r.eqFormula.toLowerCase().includes(q) ||
        r.mechanism.toLowerCase().includes(q) ||
        r.smilesClean.toLowerCase().includes(q)
      );
    });
  }, [rxnFilter, rxnSearch]);

  const activeRxn = useMemo(
    () => REACTION_DB_LITE.find((r) => r.id === selectedRxnId) || filteredReactions[0] || REACTION_DB_LITE[0],
    [selectedRxnId, filteredReactions]
  );

  const effectiveEaKj = Math.max(2, +(activeRxn.eaKj - catalystDropKj).toFixed(1));
  const arrheniusRatio = useMemo(() => {
    // k(T) / k(298) = exp(-(Ea*1000/8.314)*(1/T - 1/298))
    const expo = -(effectiveEaKj * 1000 / 8.31446) * (1 / rxnTempK - 1 / 298);
    if (expo > 18) return '> 10⁷×';
    if (expo < -18) return '< 10⁻⁷×';
    const val = Math.exp(expo);
    if (val >= 1000) return `${val.toExponential(2)}×`;
    if (val >= 10) return `${val.toFixed(1)}×`;
    if (val >= 0.01) return `${val.toFixed(2)}×`;
    return `${val.toExponential(2)}×`;
  }, [effectiveEaKj, rxnTempK]);

  const activeShape = useMemo(
    () => VSEPR_SHAPES.find((s) => s.id === vseprId) || VSEPR_SHAPES[0],
    [vseprId]
  );

  const projectedVsepr = useMemo(() => {
    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const project = (vec: [number, number, number]) => {
      const [x0, y0, z0] = vec;
      // Rotate Y (yaw)
      const x1 = x0 * Math.cos(yaw) + z0 * Math.sin(yaw);
      const z1 = -x0 * Math.sin(yaw) + z0 * Math.cos(yaw);
      // Rotate X (pitch)
      const y2 = y0 * Math.cos(pitch) - z1 * Math.sin(pitch);
      const z2 = y0 * Math.sin(pitch) + z1 * Math.cos(pitch);
      const persp = 1 + z2 * 0.22;
      return {
        sx: 150 + x1 * 78 * persp,
        sy: 122 + y2 * 78 * persp,
        z: z2,
        r: 17 * (0.85 + (z2 + 1) * 0.18),
      };
    };

    const items = [
      { kind: 'center' as const, key: 'center', sx: 150, sy: 122, z: 0, r: 22 },
      ...activeShape.atoms.map((v, i) => ({
        kind: 'ligand' as const,
        key: `lig-${i}`,
        ...project(v),
      })),
      ...(showLonePairs
        ? activeShape.lonePairDirs.map((v, i) => ({
            kind: 'lp' as const,
            key: `lp-${i}`,
            ...project(v),
          }))
        : []),
    ].sort((a, b) => a.z - b.z);

    return items;
  }, [activeShape, yawDeg, pitchDeg, showLonePairs]);

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-navigation bar */}
      <div className="slate-card flex flex-wrap items-center gap-2 p-3">
        {(
          [
            { id: 'periodic', label: 'Periodic Table & Molar Mass', icon: Grid3X3 },
            { id: 'balancer', label: 'Equation Balancer', icon: Scale },
            { id: 'kinetics', label: 'Reaction Kinetics & Barriers', icon: Flame },
            { id: 'gaslaws', label: 'Gas Laws (PV = nRT)', icon: Gauge },
            { id: 'vsepr', label: 'VSEPR 3D Shapes', icon: Atom },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                active ? 'slate-btn-or' : 'slate-btn'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* 1. PERIODIC TABLE + MOLAR MASS + DILUTION BENCH                       */}
      {/* ===================================================================== */}
      {subTab === 'periodic' && (
        <div className="flex flex-col gap-4">
          <div className="chem-stage flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  IUPAC 118-Element Reference Table
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Tap any element to inspect electron shell configuration or append it to the molar calculator.
                </p>
              </div>
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'all' | ElementCategory)}
                className="slate-input min-h-[38px] px-3 text-xs font-semibold"
              >
                <option value="all">All Categories (118)</option>
                {Object.entries(CATEGORY_COLORS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            {/* 18-Column Periodic Table Grid (horizontally scrollable on compact tablets) */}
            <div className="overflow-x-auto pb-2">
              <div
                className="grid gap-1"
                style={{
                  gridTemplateColumns: 'repeat(18, minmax(44px, 1fr))',
                  minWidth: '820px',
                }}
              >
                {PERIODIC_ELEMENTS.map((el) => {
                  const isSel = selectedEl.z === el.z;
                  const dimmed = catFilter !== 'all' && el.cat !== catFilter;
                  const colInfo = CATEGORY_COLORS[el.cat];
                  return (
                    <button
                      key={el.z}
                      type="button"
                      onClick={() => setSelectedEl(el)}
                      style={{
                        gridColumnStart: el.group,
                        gridRowStart: el.period,
                        backgroundColor: colInfo.bg,
                        opacity: dimmed ? 0.25 : 1,
                      }}
                      className={`flex flex-col items-center justify-between rounded-lg border p-1 text-center text-[#111827] transition ${
                        isSel
                          ? 'ring-2 ring-[var(--or)] border-[#111827] shadow-md scale-[1.04] z-10'
                          : 'border-black/15 hover:border-black/50'
                      }`}
                    >
                      <span className="self-start font-mono text-[8px] font-bold leading-none opacity-75">
                        {el.z}
                      </span>
                      <span className="text-xs font-extrabold leading-tight">{el.sym}</span>
                      <span className="font-mono text-[7.5px] leading-none opacity-70 tabular-nums">
                        {el.mass.toFixed(el.mass < 10 ? 2 : 1)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Element Inspector + Bench Readout */}
            <div className="chem-bench-floor -mx-5 -mb-5 grid gap-4 p-4 md:grid-cols-[1fr_1.4fr]">
              <div className="chem-lcd flex items-center gap-4 p-3.5">
                <div
                  className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-black/20 text-[#111827]"
                  style={{ backgroundColor: CATEGORY_COLORS[selectedEl.cat].bg }}
                >
                  <span className="font-mono text-[10px] font-bold">Z = {selectedEl.z}</span>
                  <span className="text-2xl font-extrabold leading-none">{selectedEl.sym}</span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-bold text-white">{selectedEl.name}</span>
                    <span className="font-mono text-xs font-bold text-amber-400 tabular-nums">
                      {selectedEl.mass} g/mol
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-300">
                    {selectedEl.config}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                    <span>{CATEGORY_COLORS[selectedEl.cat].label}</span>
                    {selectedEl.en !== undefined && (
                      <span className="font-mono">EN: {selectedEl.en}</span>
                    )}
                    {RICH_ELEMENT_BY_Z[selectedEl.z]?.meltK !== undefined && (
                      <span className="font-mono">
                        Tm: {RICH_ELEMENT_BY_Z[selectedEl.z].meltK} K
                      </span>
                    )}
                    {RICH_ELEMENT_BY_Z[selectedEl.z]?.lattice && (
                      <span className="font-mono text-amber-300">
                        {LATTICE_NAMES[RICH_ELEMENT_BY_Z[selectedEl.z].lattice!] || RICH_ELEMENT_BY_Z[selectedEl.z].lattice}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setFormulaInput((prev) => `${prev}${selectedEl.sym}`)}
                      className="rounded-md border border-slate-500/60 bg-slate-700/60 px-2 py-0.5 font-mono text-[10px] font-semibold text-white hover:border-amber-400"
                    >
                      + Append {selectedEl.sym}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-center gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={formulaInput}
                    onChange={(e) => setFormulaInput(e.target.value)}
                    placeholder="Formula e.g. CuSO4.5H2O"
                    className="slate-input min-h-[40px] flex-1 font-mono text-sm font-bold"
                  />
                  {parsedFormula.ok && (
                    <button
                      type="button"
                      onClick={() => {
                        onLogJournal(
                          'Molar Mass',
                          `Calculated ${formulaInput}`,
                          `M = ${parsedFormula.data.molarMass.toFixed(3)} g/mol`
                        );
                        onToast(`Logged ${formulaInput} = ${parsedFormula.data.molarMass.toFixed(2)} g/mol`);
                      }}
                      className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap"
                    >
                      Log Formula
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SAMPLE_FORMULAS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFormulaInput(f)}
                      className="chem-stage-btn rounded-lg px-2 py-1 font-mono text-[11px] font-semibold"
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Molar Mass Composition + Solution Preparation Cards */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="slate-card flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[var(--or)]" />
                  <h3 className="text-sm font-bold">Molar Mass &amp; Mass % Breakdown</h3>
                </div>
                {parsedFormula.ok && (
                  <span className="font-mono text-base font-extrabold text-[var(--or)] tabular-nums">
                    {parsedFormula.data.molarMass.toFixed(3)} g/mol
                  </span>
                )}
              </div>

              {!parsedFormula.ok ? (
                <div className="text-xs font-semibold text-[var(--danger)]">{parsedFormula.error}</div>
              ) : (
                <div className="space-y-2">
                  {parsedFormula.data.breakdown.map((b) => (
                    <div key={b.sym} className="space-y-1">
                      <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                        <span>
                          <strong>{b.sym}</strong> ({b.name}) × {b.count}
                        </span>
                        <span>
                          {b.mass.toFixed(2)} g ({b.percent.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--card2)]">
                        <div
                          className="h-full rounded-full bg-[var(--or)]"
                          style={{ width: `${Math.min(100, b.percent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="slate-card flex flex-col gap-3 p-4">
              <h3 className="text-sm font-bold">Standard Solution &amp; Dilution Prep (M₁V₁ = M₂V₂)</h3>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--mute)]">
                    Target M₂ (mol/L)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.001"
                    value={targetMolarity}
                    onChange={(e) => setTargetMolarity(Math.max(0.001, parseFloat(e.target.value) || 0.1))}
                    className="slate-input min-h-[38px] w-full font-mono text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--mute)]">
                    Final V₂ (mL)
                  </label>
                  <input
                    type="number"
                    step="10"
                    min="10"
                    value={targetVolMl}
                    onChange={(e) => setTargetVolMl(Math.max(10, parseFloat(e.target.value) || 250))}
                    className="slate-input min-h-[38px] w-full font-mono text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--mute)]">
                    Stock M₁ (mol/L)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.01"
                    value={stockMolarity}
                    onChange={(e) => setStockMolarity(Math.max(0.01, parseFloat(e.target.value) || 1))}
                    className="slate-input min-h-[38px] w-full font-mono text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div className="slate-subcard p-3">
                  <div className="text-[11px] font-semibold text-[var(--mute)]">From Solid Solute</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-[var(--or)] tabular-nums">
                    {solidPrepGrams.toFixed(3)} g
                  </div>
                  <div className="text-[11px] text-[var(--mute)]">
                    Dissolve {formulaInput} and make up to {targetVolMl} mL.
                  </div>
                </div>
                <div className="slate-subcard p-3">
                  <div className="text-[11px] font-semibold text-[var(--mute)]">From {stockMolarity} M Stock</div>
                  <div className="mt-1 font-mono text-lg font-extrabold text-[var(--ink)] tabular-nums">
                    {dilutionStockMl.toFixed(2)} mL
                  </div>
                  <div className="text-[11px] text-[var(--mute)]">
                    Pipette stock + {(Math.max(0, targetVolMl - dilutionStockMl)).toFixed(2)} mL water.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 2. EXACT CHEMICAL EQUATION BALANCER & STOICHIOMETRY                   */}
      {/* ===================================================================== */}
      {subTab === 'balancer' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="space-y-3">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  Algebraic Chemical Equation Balancer
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Uses exact rational nullspace RREF linear algebra. Use -&gt; or = between reactants and products.
                </p>
              </div>

              <input
                type="text"
                value={eqInput}
                onChange={(e) => setEqInput(e.target.value)}
                placeholder="e.g. Fe2(SO4)3 + NH4OH -> Fe(OH)3 + (NH4)2SO4"
                className="slate-input min-h-[44px] w-full font-mono text-sm font-semibold"
              />

              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_EQUATIONS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => setEqInput(s.eq)}
                    className="chem-stage-btn rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="chem-bench-floor -mx-5 -mb-5 p-4">
              {balancedResult.ok ? (
                <div className="chem-lcd space-y-2 p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Balanced Equation
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onLogJournal('Equation Balancer', 'Balanced Reaction', balancedResult.data.formatted);
                        onToast('Balanced equation saved to journal');
                      }}
                      className="rounded-lg border border-slate-500/60 bg-slate-700/60 px-2.5 py-1 text-[11px] font-semibold text-white hover:border-amber-400"
                    >
                      Save to Journal
                    </button>
                  </div>
                  <div className="font-mono text-base font-bold leading-relaxed text-amber-300">
                    {balancedResult.data.formatted}
                  </div>
                </div>
              ) : (
                <div className="chem-lcd p-4 text-xs font-semibold text-rose-300">
                  {balancedResult.error}
                </div>
              )}
            </div>
          </div>

          <div className="slate-card flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Stoichiometric Mole &amp; Mass Table</h3>
                <p className="text-xs text-[var(--mute)]">Scale reaction extent (ξ moles)</p>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.1"
                  min="0.05"
                  value={scaleMoles}
                  onChange={(e) => setScaleMoles(Math.max(0.01, parseFloat(e.target.value) || 1))}
                  className="slate-input min-h-[36px] w-[82px] text-right font-mono text-xs tabular-nums"
                />
                <span className="font-mono text-xs text-[var(--mute)]">×</span>
              </div>
            </div>

            {balancedResult.ok ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                      <th className="py-2 pr-2">Role</th>
                      <th className="py-2 pr-2">Species</th>
                      <th className="py-2 pr-2 text-right">Moles</th>
                      <th className="py-2 text-right">Mass (g)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {balancedResult.data.reactants.map((r, i) => (
                      <tr key={`r-${i}`} className="border-b border-[var(--line)]/50">
                        <td className="py-2 pr-2 font-sans text-[11px] font-semibold text-[var(--mute)]">Reactant</td>
                        <td className="py-2 pr-2 font-bold">{r.formula}</td>
                        <td className="py-2 pr-2 text-right">{(r.coeff * scaleMoles).toFixed(2)}</td>
                        <td className="py-2 text-right font-semibold">
                          {(r.coeff * scaleMoles * r.molarMass).toFixed(2)} g
                        </td>
                      </tr>
                    ))}
                    {balancedResult.data.products.map((p, i) => (
                      <tr key={`p-${i}`} className="border-b border-[var(--line)]/50">
                        <td className="py-2 pr-2 font-sans text-[11px] font-semibold text-[var(--or)]">Product</td>
                        <td className="py-2 pr-2 font-bold">{p.formula}</td>
                        <td className="py-2 pr-2 text-right">{(p.coeff * scaleMoles).toFixed(2)}</td>
                        <td className="py-2 text-right font-semibold text-[var(--or)]">
                          {(p.coeff * scaleMoles * p.molarMass).toFixed(2)} g
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[var(--mute)]">
                Enter a valid reaction on the left to inspect stoichiometric masses.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 3. GAS LAWS PISTON & BOURDON GAUGE CHAMBER (PV = nRT)                 */}
      {/* ===================================================================== */}
      {subTab === 'gaslaws' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  Ideal Gas Kinetic Piston (PV = nRT)
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Adjust cylinder volume, thermal bath temperature, or moles under Boyle, Charles &amp; Ideal regimes.
                </p>
              </div>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'free', label: 'Ideal Free' },
                    { id: 'isothermal', label: "Boyle (Const T)" },
                    { id: 'isobaric', label: 'Charles (Const P)' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGasLockMode(m.id)}
                    className={`min-h-[34px] rounded-xl px-2.5 text-[11px] font-semibold ${
                      gasLockMode === m.id ? 'slate-btn-or' : 'chem-stage-btn'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid items-center gap-4 sm:grid-cols-[1fr_200px]">
              {/* Piston-Cylinder & Bourdon Manometer SVG */}
              <svg viewBox="0 0 320 270" className="mx-auto h-[255px] w-full max-w-[330px]">
                {/* Steel Base Frame */}
                <rect x="64" y="242" width="172" height="14" rx="4" fill="#6b7280" stroke="#374151" strokeWidth="1.2" />
                {/* Heater / Bath indicator strip under base */}
                <rect
                  x="86"
                  y="246"
                  width="128"
                  height="6"
                  rx="2"
                  fill={gasTempK > 340 ? '#ea580c' : gasTempK < 265 ? '#38bdf8' : '#94a3b8'}
                />

                {/* Glass Cylinder Walls */}
                <rect
                  x="84"
                  y="78"
                  width="132"
                  height="164"
                  rx="4"
                  fill="var(--chem-glass-fill)"
                  stroke="var(--chem-glass-stroke)"
                  strokeWidth="2.4"
                />

                {/* Scale Graduations on Cylinder */}
                {[10, 20, 30, 40].map((vTick) => {
                  const yPos = 232 - ((vTick - 4) / 41) * 140;
                  return (
                    <g key={vTick}>
                      <line x1="84" y1={yPos} x2="94" y2={yPos} stroke="var(--chem-stage-mute)" strokeWidth="1.1" />
                      <text x="68" y={yPos + 3} fontSize="8" fill="var(--chem-stage-mute)" className="font-mono">
                        {vTick}L
                      </text>
                    </g>
                  );
                })}

                {/* Gas Molecules inside Chamber */}
                {gasParticles.map((p) => (
                  <circle
                    key={p.id}
                    cx={p.cx}
                    cy={p.cy}
                    r="3.2"
                    fill={gasTempK > 380 ? '#ef4444' : gasTempK < 250 ? '#3b82f6' : '#0ea5e9'}
                    fillOpacity="0.82"
                  />
                ))}

                {/* Movable Brushed-Steel Piston Head */}
                {(() => {
                  const pistonY = 232 - ((gasVolumeL - 4) / 41) * 140;
                  return (
                    <g>
                      <rect x="145" y="18" width="10" height={Math.max(12, pistonY - 18)} fill="#9ca3af" stroke="#4b5563" strokeWidth="1" />
                      <rect x="128" y="14" width="44" height="8" rx="3" fill="#4b5563" />
                      <rect x="86" y={pistonY - 12} width="128" height="12" rx="2" fill="#4b5563" stroke="#1f2937" strokeWidth="1" />
                      <line x1="86" y1={pistonY - 6} x2="214" y2={pistonY - 6} stroke="#9ca3af" strokeWidth="1.5" />
                    </g>
                  );
                })()}

                {/* Copper Capillary Line to Bourdon Pressure Gauge */}
                <path d="M 216 218 L 258 218 L 258 148" fill="none" stroke="#b45309" strokeWidth="4" strokeLinecap="round" />

                {/* Bourdon Dial Gauge */}
                <circle cx="258" cy="112" r="36" fill="#f8fafc" stroke="#374151" strokeWidth="3.5" />
                <circle cx="258" cy="112" r="31" fill="none" stroke="#cbd5e1" strokeWidth="1" />
                <text x="258" y="96" textAnchor="middle" fontSize="7" fill="#475569" className="font-mono font-bold">
                  ATM
                </text>
                <g transform={`translate(258, 112) rotate(${gaugeAngleDeg})`}>
                  <line x1="0" y1="6" x2="0" y2="-24" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
                </g>
                <circle cx="258" cy="112" r="3.5" fill="#1f2937" />
                <text x="258" y="135" textAnchor="middle" fontSize="9.5" fill="#0f172a" className="font-mono font-bold tabular-nums">
                  {gasPressureAtm.toFixed(2)}
                </text>
              </svg>

              <div className="flex flex-col gap-3">
                <div className="chem-lcd space-y-2 p-3.5 text-center">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    MANOMETER READOUT
                  </div>
                  <div className="font-mono text-2xl font-extrabold text-amber-400 tabular-nums">
                    {gasPressureAtm.toFixed(2)} <span className="text-xs text-slate-400">atm</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-300 tabular-nums">
                    {(gasPressureAtm * 101.325).toFixed(1)} kPa
                  </div>
                </div>

                <div className="chem-lcd space-y-1 p-3 font-mono text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-400">V:</span>
                    <span className="font-bold text-white">{gasVolumeL.toFixed(1)} L</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">T:</span>
                    <span className="font-bold text-white">{gasTempK} K ({(gasTempK - 273.15).toFixed(0)} °C)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">n:</span>
                    <span className="font-bold text-white">{gasMoles.toFixed(2)} mol</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="chem-bench-floor -mx-5 -mb-5 grid gap-3 p-4 sm:grid-cols-3">
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>Volume (V)</span>
                  <span>{gasVolumeL.toFixed(1)} L</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={45}
                  step={0.5}
                  value={gasVolumeL}
                  onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                  className="w-full accent-[var(--or)]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>Temp (T)</span>
                  <span>{gasTempK} K</span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={600}
                  step={5}
                  disabled={gasLockMode === 'isothermal'}
                  value={gasTempK}
                  onChange={(e) => handleTempChange(parseInt(e.target.value, 10))}
                  className="w-full accent-[var(--or)] disabled:opacity-40"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>Moles (n)</span>
                  <span>{gasMoles.toFixed(2)} mol</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  value={gasMoles}
                  onChange={(e) => setGasMoles(parseFloat(e.target.value))}
                  className="w-full accent-[var(--or)]"
                />
              </div>
            </div>
          </div>

          <div className="slate-card flex flex-col justify-between gap-3 p-4">
            <div>
              <h3 className="text-sm font-bold">Live P–V Isotherm at T = {gasTempK} K</h3>
              <p className="text-xs text-[var(--mute)]">
                Boyle hyperbola P(V) = nRT / V for n = {gasMoles.toFixed(2)} mol
              </p>
            </div>

            <svg viewBox="0 0 320 200" className="w-full rounded-xl border border-[var(--line)] bg-[var(--card2)]">
              <line x1="40" y1="20" x2="40" y2="170" stroke="var(--mute)" strokeWidth="1.2" />
              <line x1="40" y1="170" x2="300" y2="170" stroke="var(--mute)" strokeWidth="1.2" />
              <text x="16" y="95" fontSize="9" fill="var(--mute)" transform="rotate(-90 16 95)" textAnchor="middle">
                P (atm)
              </text>
              <text x="170" y="190" fontSize="9" fill="var(--mute)" textAnchor="middle">
                Volume (L)
              </text>
              {(() => {
                const pts: string[] = [];
                for (let v = 4; v <= 45; v += 1.5) {
                  const p = Math.min(12, (gasMoles * R_ATM_L * gasTempK) / v);
                  const x = 40 + ((v - 4) / 41) * 255;
                  const y = 170 - (p / 12) * 145;
                  pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
                }
                const curX = 40 + ((gasVolumeL - 4) / 41) * 255;
                const curY = 170 - (Math.min(12, gasPressureAtm) / 12) * 145;
                return (
                  <>
                    <polyline fill="none" stroke="var(--or)" strokeWidth="2.4" points={pts.join(' ')} />
                    <circle cx={curX} cy={curY} r="5.5" fill="var(--ink)" stroke="#fff" strokeWidth="1.5" />
                  </>
                );
              })()}
            </svg>

            <div className="slate-subcard flex items-center justify-between p-3 font-mono text-xs tabular-nums">
              <span>PV / nT check = {(gasPressureAtm * gasVolumeL / (gasMoles * gasTempK)).toFixed(4)}</span>
              <span className="font-bold text-[var(--or)]">R = 0.0821 L·atm/(mol·K)</span>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 4. INTERACTIVE 3D VSEPR MOLECULAR GEOMETRY VIEWER                     */}
      {/* ===================================================================== */}
      {subTab === 'vsepr' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  3D VSEPR Molecular Geometry ({activeShape.formula})
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Drag across the molecule stage to orbit in 3D space and compare bond angles &amp; lone pairs.
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowLonePairs((v) => !v)}
                  className={`min-h-[34px] rounded-xl px-3 text-xs font-semibold ${
                    showLonePairs ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  Lone Pairs: {showLonePairs ? 'Shown' : 'Hidden'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setYawDeg(28);
                    setPitchDeg(18);
                  }}
                  className="chem-stage-btn flex h-[34px] w-[34px] items-center justify-center rounded-xl"
                  title="Reset Camera Angle"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div
              className="touch-none select-none cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                setDragOrigin({ x: e.clientX, y: e.clientY, yaw: yawDeg, pitch: pitchDeg });
              }}
              onPointerMove={(e) => {
                if (!dragOrigin) return;
                setYawDeg(dragOrigin.yaw + (e.clientX - dragOrigin.x) * 0.7);
                setPitchDeg(Math.max(-85, Math.min(85, dragOrigin.pitch + (e.clientY - dragOrigin.y) * 0.7)));
              }}
              onPointerUp={() => setDragOrigin(null)}
            >
              <svg viewBox="0 0 300 245" className="mx-auto h-[250px] w-full max-w-[360px]">
                <defs>
                  <radialGradient id="sphereGrad" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
                  </radialGradient>
                </defs>

                {/* Bonds first */}
                {projectedVsepr
                  .filter((p) => p.kind === 'ligand')
                  .map((p) => (
                    <line
                      key={`bond-${p.key}`}
                      x1="150"
                      y1="122"
                      x2={p.sx}
                      y2={p.sy}
                      stroke="#64748b"
                      strokeWidth={p.z > 0 ? 5.2 : 3.4}
                      strokeOpacity={p.z > 0 ? 0.9 : 0.55}
                      strokeLinecap="round"
                    />
                  ))}

                {/* Painter's algorithm sorted spheres & lone pairs */}
                {projectedVsepr.map((item) => {
                  if (item.kind === 'lp') {
                    return (
                      <g key={item.key}>
                        <line
                          x1="150"
                          y1="122"
                          x2={item.sx}
                          y2={item.sy}
                          stroke="#94a3b8"
                          strokeDasharray="4 3"
                          strokeWidth="1.5"
                        />
                        <ellipse
                          cx={item.sx}
                          cy={item.sy}
                          rx={item.r * 0.95}
                          ry={item.r * 0.68}
                          fill="rgba(249, 115, 22, 0.25)"
                          stroke="#ea580c"
                          strokeWidth="1.3"
                        />
                        <circle cx={item.sx - 4} cy={item.sy} r="2.3" fill="#ea580c" />
                        <circle cx={item.sx + 4} cy={item.sy} r="2.3" fill="#ea580c" />
                      </g>
                    );
                  }
                  const isCenter = item.kind === 'center';
                  const fill = isCenter ? activeShape.centralColor : activeShape.ligandColor;
                  return (
                    <g key={item.key}>
                      <circle
                        cx={item.sx}
                        cy={item.sy}
                        r={item.r}
                        fill={fill}
                        stroke="#1e293b"
                        strokeWidth="1.3"
                      />
                      <circle cx={item.sx} cy={item.sy} r={item.r} fill="url(#sphereGrad)" />
                      <text
                        x={item.sx}
                        y={item.sy + 4}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="800"
                        fill={fill === '#f8fafc' ? '#0f172a' : '#ffffff'}
                      >
                        {isCenter ? activeShape.centralLabel : activeShape.ligandLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="chem-bench-floor -mx-5 -mb-5 grid gap-3 p-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>Yaw (Azimuth)</span>
                  <span>{Math.round(yawDeg)}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={yawDeg}
                  onChange={(e) => setYawDeg(parseFloat(e.target.value))}
                  className="w-full accent-[var(--or)]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>Pitch (Elevation)</span>
                  <span>{Math.round(pitchDeg)}°</span>
                </div>
                <input
                  type="range"
                  min={-85}
                  max={85}
                  value={pitchDeg}
                  onChange={(e) => setPitchDeg(parseFloat(e.target.value))}
                  className="w-full accent-[var(--or)]"
                />
              </div>
            </div>
          </div>

          <div className="slate-card flex flex-col gap-3 p-4">
            <h3 className="text-sm font-bold">Select Molecule Geometry</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {VSEPR_SHAPES.map((s) => {
                const active = s.id === activeShape.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setVseprId(s.id)}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                        : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between font-mono text-xs">
                      <span className="font-extrabold text-[var(--or)]">{s.formula}</span>
                      <span>{s.hybrid}</span>
                    </div>
                    <div className="mt-0.5 text-xs font-bold">{s.name}</div>
                  </button>
                );
              })}
            </div>

            <div className="slate-subcard grid grid-cols-2 gap-3 p-3.5 text-xs">
              <div>
                <div className="text-[11px] text-[var(--mute)]">Hybridization</div>
                <div className="font-mono text-base font-extrabold">{activeShape.hybrid}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--mute)]">Bond Angle</div>
                <div className="font-mono text-base font-extrabold text-[var(--or)]">{activeShape.angle}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--mute)]">Steric Number</div>
                <div className="font-mono text-sm font-bold">{activeShape.stericNo}</div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--mute)]">Lone Pairs on Center</div>
                <div className="font-mono text-sm font-bold">{activeShape.lonePairs}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 5. REACTION KINETICS & ACTIVATION BARRIERS (hesther/reactiondatabase) */}
      {/* ===================================================================== */}
      {subTab === 'kinetics' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">
                  Reaction Energy Profile &amp; Arrhenius Kinetics
                </h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Quantum CCSD activation barriers (E2/S<sub>N</sub>2), Rad-6-RE enthalpies &amp; rate constants.
                </p>
              </div>
              <span className="rounded-lg border border-[var(--chem-stage-border)] bg-[var(--card)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--or)]">
                {activeRxn.mechanism}
              </span>
            </div>

            {/* Reaction Coordinate SVG Profile */}
            {(() => {
              const reactY = 125;
              const peakH = Math.min(92, Math.max(18, effectiveEaKj * 0.45));
              const peakY = Math.max(22, reactY - peakH);
              const prodShift = Math.max(-42, Math.min(42, activeRxn.dhKj * 0.25));
              const prodY = Math.max(45, Math.min(168, reactY + prodShift));
              const uncatPeakY = Math.max(18, reactY - Math.min(96, Math.max(18, activeRxn.eaKj * 0.45)));
              const curvePath = `M 38 ${reactY} C 95 ${reactY}, 115 ${peakY}, 160 ${peakY} C 205 ${peakY}, 225 ${prodY}, 282 ${prodY}`;
              const uncatPath = `M 38 ${reactY} C 95 ${reactY}, 115 ${uncatPeakY}, 160 ${uncatPeakY} C 205 ${uncatPeakY}, 225 ${prodY}, 282 ${prodY}`;

              return (
                <svg viewBox="0 0 320 195" className="w-full rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)]">
                  <line x1="28" y1="16" x2="28" y2="176" stroke="var(--mute)" strokeWidth="1.2" />
                  <line x1="28" y1="176" x2="302" y2="176" stroke="var(--mute)" strokeWidth="1.2" />
                  <text x="14" y="96" fontSize="8.5" fill="var(--mute)" transform="rotate(-90 14 96)" textAnchor="middle">
                    Potential Energy (kJ/mol)
                  </text>
                  <text x="165" y="190" fontSize="8.5" fill="var(--mute)" textAnchor="middle">
                    Reaction Coordinate
                  </text>

                  {/* Baseline & Product dotted reference */}
                  <line x1="38" y1={reactY} x2="285" y2={reactY} stroke="var(--line)" strokeDasharray="3 3" strokeWidth="1.2" />

                  {/* Uncatalyzed Ghost Curve when catalyst applied */}
                  {catalystDropKj > 0 && (
                    <path d={uncatPath} fill="none" stroke="#94a3b8" strokeDasharray="4 3" strokeWidth="1.8" />
                  )}

                  {/* Active Reaction Coordinate Curve */}
                  <path d={curvePath} fill="none" stroke="#ff6b1a" strokeWidth="3" strokeLinecap="round" />

                  {/* Activation Energy Vertical Marker */}
                  <line x1="160" y1={peakY} x2="160" y2={reactY} stroke="#0284c7" strokeWidth="1.6" strokeDasharray="3 2" />
                  <circle cx="160" cy={peakY} r="4.5" fill="#ff6b1a" stroke="#ffffff" strokeWidth="1.2" />
                  <text x="160" y={Math.max(14, peakY - 7)} textAnchor="middle" fontSize="9" fontWeight="800" fill="#ff6b1a">
                    TS‡ (Ea = {effectiveEaKj} kJ/mol)
                  </text>

                  {/* ΔH Marker */}
                  <line x1="265" y1={reactY} x2="265" y2={prodY} stroke={activeRxn.dhKj < 0 ? '#16a34a' : '#dc2626'} strokeWidth="2" />
                  <text
                    x="270"
                    y={(reactY + prodY) / 2 + 3}
                    fontSize="8.5"
                    fontWeight="700"
                    fill={activeRxn.dhKj < 0 ? '#16a34a' : '#dc2626'}
                  >
                    ΔH {activeRxn.dhKj > 0 ? `+${activeRxn.dhKj}` : activeRxn.dhKj}
                  </text>

                  <text x="58" y={reactY - 6} fontSize="8.5" fontWeight="700" fill="var(--ink)" textAnchor="middle">
                    Reactants
                  </text>
                  <text x="242" y={prodY - 7} fontSize="8.5" fontWeight="700" fill="var(--ink)" textAnchor="middle">
                    Products
                  </text>
                </svg>
              );
            })()}

            {/* LCD Formula & SMILES Readout */}
            <div className="chem-lcd space-y-1.5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {activeRxn.dataset.toUpperCase()} ENTRY · {activeRxn.id}
                </span>
                <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                  Rel. Rate k({rxnTempK}K)/k(298K) = {arrheniusRatio}
                </span>
              </div>
              <div className="font-mono text-sm font-bold text-amber-300">{activeRxn.eqFormula}</div>
              <div className="break-all font-mono text-[10px] text-slate-300">
                SMILES: {activeRxn.smilesClean}
              </div>
              <div className="text-[11px] text-slate-400">{activeRxn.notes}</div>
            </div>

            {/* Temperature & Catalyst Controls */}
            <div className="chem-bench-floor -mx-5 -mb-5 grid gap-3 p-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>Temperature (T)</span>
                  <span className="text-[var(--or)]">{rxnTempK} K ({rxnTempK - 273} °C)</span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={900}
                  step={10}
                  value={rxnTempK}
                  onChange={(e) => setRxnTempK(parseInt(e.target.value, 10))}
                  className="w-full accent-[var(--or)]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between font-mono text-xs font-semibold tabular-nums">
                  <span>Catalyst ΔEa Lowering</span>
                  <span className="text-[var(--or)]">-{catalystDropKj} kJ/mol</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={2}
                  value={catalystDropKj}
                  onChange={(e) => setCatalystDropKj(parseInt(e.target.value, 10))}
                  className="w-full accent-[var(--or)]"
                />
              </div>
            </div>
          </div>

          {/* Right Selector & Actions */}
          <div className="slate-card flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Reaction Database Explorer ({filteredReactions.length})</h3>
              <button
                type="button"
                onClick={() => {
                  onLogJournal(
                    'Reaction Kinetics',
                    `${activeRxn.mechanism}: ${activeRxn.eqFormula}`,
                    `Ea=${effectiveEaKj} kJ/mol (${activeRxn.eaKcal} kcal/mol) · T=${rxnTempK}K (${arrheniusRatio})`
                  );
                  onToast('Reaction kinetics logged to Journal');
                }}
                className="slate-btn-or min-h-[34px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
              >
                Log to Journal
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All (42)' },
                  { id: 'e2sn2', label: 'SN2 / E2' },
                  { id: 'lograte', label: 'LogRate (k)' },
                  { id: 'rad6re', label: 'Rad-6-RE (ΔH)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRxnFilter(f.id)}
                  className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold ${
                    rxnFilter === f.id ? 'slate-btn-inv' : 'slate-btn'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--mute)]" />
              <input
                type="text"
                value={rxnSearch}
                onChange={(e) => setRxnSearch(e.target.value)}
                placeholder="Search formula, SN2, E2, Br, H2O..."
                className="slate-input min-h-[36px] w-full pl-8 pr-3 text-xs"
              />
            </div>

            <div className="max-h-[290px] space-y-1.5 overflow-y-auto pr-1">
              {filteredReactions.map((r) => {
                const isSel = r.id === activeRxn.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRxnId(r.id);
                      setCatalystDropKj(0);
                    }}
                    className={`flex w-full flex-col items-start gap-0.5 rounded-xl border p-2.5 text-left transition ${
                      isSel
                        ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                        : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="font-bold text-[var(--or)]">{r.mechanism}</span>
                      <span className="tabular-nums opacity-85">
                        Ea {r.eaKj} kJ · {r.logRate !== undefined ? `log k=${r.logRate}` : `ΔH=${r.dhKj} kJ`}
                      </span>
                    </div>
                    <div className="font-mono text-xs font-bold">{r.eqFormula}</div>
                  </button>
                );
              })}
            </div>

            {activeRxn.balancerEq && (
              <button
                type="button"
                onClick={() => {
                  setEqInput(activeRxn.balancerEq!);
                  setSubTab('balancer');
                  onToast('Loaded reaction into Equation Balancer');
                }}
                className="slate-btn-inv min-h-[38px] w-full rounded-xl px-3 text-xs font-semibold"
              >
                Send to Algebraic Equation Balancer →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
