import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Beaker,
  CheckCircle2,
  Droplets,
  Filter,
  Flame,
  FlaskConical,
  HelpCircle,
  Plus,
  RotateCcw,
  Scale,
  Snowflake,
  Trash2,
} from 'lucide-react';
import {
  SPECIES_CATALOG,
  STOCKROOM_REAGENTS,
  STOICHIOMETRY_CHALLENGES,
  VESSEL_TEMPLATES,
  addReagentToVessel,
  computeVesselMetrics,
  createVessel,
  transferBetweenVessels,
  type LabVessel,
  type StockReagent,
  type StoichiometryChallenge,
  type VesselKind,
} from '../utils/chemistryEngine';

interface ChemStoichBenchProps {
  onToast: (msg: string) => void;
  onLogJournal?: (module: string, action: string, observation: string) => void;
}

function makeStarterBench(): LabVessel[] {
  return [
    createVessel('beaker', 'Beaker 1', 250),
    createVessel('flask', 'Titration Flask', 250),
    createVessel('burette', '50 mL Burette', 50),
  ];
}

const VesselSvg: React.FC<{
  vessel: LabVessel;
  liquidColor: string;
  precipitateGrams: number;
  precipitateColor: string;
  hasGasBubbles: boolean;
}> = ({ vessel, liquidColor, precipitateGrams, precipitateColor, hasGasBubbles }) => {
  const clipId = `clip_stoich_${vessel.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const fillFrac = Math.min(1, Math.max(0, vessel.waterMl / Math.max(1, vessel.capacityMl)));
  const precipFrac = precipitateGrams > 0 ? Math.min(0.18, 0.04 + precipitateGrams * 0.018) : 0;

  let outlinePath = 'M 22 18 L 22 98 Q 22 106 30 106 L 70 106 Q 78 106 78 98 L 78 18';
  let topY = 22;
  let bottomY = 104;

  if (vessel.kind === 'flask') {
    outlinePath =
      'M 40 14 L 40 42 L 16 96 Q 14 106 24 106 L 76 106 Q 86 106 84 96 L 60 42 L 60 14';
    topY = 24;
    bottomY = 105;
  } else if (vessel.kind === 'burette') {
    outlinePath = 'M 38 10 L 38 90 L 46 98 L 46 110 L 54 110 L 54 98 L 62 90 L 62 10';
    topY = 12;
    bottomY = 92;
  } else if (vessel.kind === 'cylinder') {
    outlinePath = 'M 33 12 L 33 102 L 24 108 L 76 108 L 67 102 L 67 12';
    topY = 14;
    bottomY = 101;
  } else if (vessel.kind === 'weighboat') {
    outlinePath = 'M 14 72 L 26 98 L 74 98 L 86 72 Z';
    topY = 74;
    bottomY = 97;
  }

  const heightSpan = bottomY - topY;
  const liquidTopY = bottomY - fillFrac * heightSpan;
  const precipTopY = bottomY - precipFrac * heightSpan;

  return (
    <svg viewBox="0 0 100 118" className="h-[108px] w-[92px] shrink-0 select-none" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d={outlinePath} />
        </clipPath>
        <linearGradient id={`${clipId}_sheen`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
          <stop offset="22%" stopColor="rgba(255,255,255,0.06)" />
          <stop offset="82%" stopColor="rgba(255,255,255,0.02)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {fillFrac > 0 && (
          <rect
            x="10"
            y={liquidTopY}
            width="80"
            height={Math.max(2, bottomY - liquidTopY + 4)}
            fill={liquidColor}
          />
        )}
        {fillFrac > 0.02 && (
          <ellipse cx="50" cy={liquidTopY} rx="29" ry="2.4" fill="rgba(255,255,255,0.52)" />
        )}
        {precipFrac > 0 && (
          <path
            d={`M 10 ${precipTopY + 3} Q 50 ${precipTopY - 3} 90 ${precipTopY + 3} L 90 ${bottomY + 6} L 10 ${bottomY + 6} Z`}
            fill={precipitateColor}
            fillOpacity="0.95"
            stroke="rgba(15,23,42,0.18)"
            strokeWidth="0.8"
          />
        )}
        {hasGasBubbles && fillFrac > 0.05 && (
          <g fill="rgba(255,255,255,0.82)" stroke="rgba(15,23,42,0.2)" strokeWidth="0.4">
            <circle cx="42" cy={Math.min(bottomY - 6, liquidTopY + 12)} r="1.5" />
            <circle cx="55" cy={Math.min(bottomY - 12, liquidTopY + 21)} r="1.8" />
            <circle cx="48" cy={Math.min(bottomY - 8, liquidTopY + 29)} r="1.3" />
            <circle cx="58" cy={Math.min(bottomY - 5, liquidTopY + 9)} r="1.2" />
          </g>
        )}
      </g>
      <path
        d={outlinePath}
        fill={`url(#${clipId}_sheen)`}
        stroke="var(--chem-glass-stroke)"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {(vessel.kind === 'beaker' || vessel.kind === 'cylinder') && (
        <g stroke="var(--chem-glass-stroke)" strokeOpacity="0.45" strokeWidth="1">
          <line x1="40" y1="36" x2="50" y2="36" />
          <line x1="40" y1="54" x2="47" y2="54" />
          <line x1="40" y1="72" x2="50" y2="72" />
          <line x1="40" y1="90" x2="47" y2="90" />
        </g>
      )}
      {vessel.kind === 'burette' && <rect x="40" y="96" width="20" height="4" rx="1.5" fill="var(--or)" />}
    </svg>
  );
};

export const ChemStoichBench: React.FC<ChemStoichBenchProps> = ({ onToast, onLogJournal }) => {
  const [vessels, setVessels] = useState<LabVessel[]>(() => makeStarterBench());
  const [selectedVesselId, setSelectedVesselId] = useState<string>(() => vessels[0].id);

  const [reagentCategory, setReagentCategory] = useState<'solution' | 'solid' | 'indicator'>('solution');
  const [reagentQuery, setReagentQuery] = useState('');
  const [selectedReagentId, setSelectedReagentId] = useState<string>('sol-hcl-1m');
  const [dispenseAmount, setDispenseAmount] = useState<string>('25');

  const [pourSourceId, setPourSourceId] = useState<string>(() => vessels[2]?.id || vessels[0].id);
  const [pourDestId, setPourDestId] = useState<string>(() => vessels[1]?.id || vessels[0].id);
  const [pourVolumeStr, setPourVolumeStr] = useState<string>('5.0');
  const [deliveredFromBurette, setDeliveredFromBurette] = useState<Record<string, number>>({});
  const [tareZeroed, setTareZeroed] = useState<boolean>(false);

  const [activeChallengeId, setActiveChallengeId] = useState<string>('free');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [answerInput, setAnswerInput] = useState<string>('');
  const [challengeFeedback, setChallengeFeedback] = useState<{ correct: boolean; message: string } | null>(null);

  const selectedVessel = useMemo(
    () => vessels.find((v) => v.id === selectedVesselId) || vessels[0],
    [vessels, selectedVesselId]
  );

  const selectedMetrics = useMemo(() => computeVesselMetrics(selectedVessel), [selectedVessel]);

  const activeChallenge: StoichiometryChallenge | null = useMemo(
    () => STOICHIOMETRY_CHALLENGES.find((c) => c.id === activeChallengeId) || null,
    [activeChallengeId]
  );

  const selectedReagent: StockReagent = useMemo(
    () => STOCKROOM_REAGENTS.find((r) => r.id === selectedReagentId) || STOCKROOM_REAGENTS[0],
    [selectedReagentId]
  );

  const filteredReagents = useMemo(() => {
    const q = reagentQuery.trim().toLowerCase();
    return STOCKROOM_REAGENTS.filter((r) => {
      if (r.hiddenFromStockroom || r.category !== reagentCategory) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.formula.toLowerCase().includes(q);
    });
  }, [reagentCategory, reagentQuery]);

  const loadMode = (modeId: string) => {
    setActiveChallengeId(modeId);
    setShowHint(false);
    setAnswerInput('');
    setChallengeFeedback(null);
    setDeliveredFromBurette({});

    if (modeId === 'free') {
      const fresh = makeStarterBench();
      setVessels(fresh);
      setSelectedVesselId(fresh[0].id);
      setPourSourceId(fresh[2].id);
      setPourDestId(fresh[1].id);
      onToast('Stoichiometry bench reset');
      return;
    }

    const ch = STOICHIOMETRY_CHALLENGES.find((c) => c.id === modeId);
    if (!ch) return;
    const setup = ch.setup();
    setVessels(setup.vessels);
    setSelectedVesselId(setup.activeVesselId);
    const bur = setup.vessels.find((v) => v.kind === 'burette');
    const target = setup.vessels.find((v) => v.id !== (bur?.id || '')) || setup.vessels[0];
    setPourSourceId(bur ? bur.id : setup.vessels[1]?.id || setup.vessels[0].id);
    setPourDestId(target.id);
    onToast(`Loaded: ${ch.title}`);
  };

  const addGlassware = (kind: VesselKind) => {
    const tpl = VESSEL_TEMPLATES.find((t) => t.kind === kind) || VESSEL_TEMPLATES[0];
    const count = vessels.filter((v) => v.kind === kind).length + 1;
    const baseName = `${kind.charAt(0).toUpperCase() + kind.slice(1)} ${count}`;
    const next = createVessel(kind, baseName, tpl.capacityMl);
    setVessels((prev) => [...prev, next]);
    setSelectedVesselId(next.id);
    onToast(`Added ${next.label}`);
  };

  const handleDispense = (overrideAmount?: number) => {
    if (!selectedVessel) return;
    const amount = overrideAmount ?? parseFloat(dispenseAmount);
    if (selectedReagent.category !== 'indicator' && (!Number.isFinite(amount) || amount <= 0)) {
      onToast('Enter a positive amount');
      return;
    }
    const updated = addReagentToVessel(selectedVessel, selectedReagent, amount || 0);
    setVessels((prev) => prev.map((v) => (v.id === selectedVessel.id ? updated : v)));
    const note = updated.lastReactionNotes[0] || `Added ${amount} ${selectedReagent.category === 'solid' ? 'g' : 'mL'} ${selectedReagent.formula}`;
    onLogJournal?.('Stoich Bench', `Dispensed ${selectedReagent.formula} → ${selectedVessel.label}`, note);
    onToast(`Added ${selectedReagent.formula} to ${selectedVessel.label}`);
  };

  const handlePour = (requestedMl: number) => {
    const src = vessels.find((v) => v.id === pourSourceId);
    const dst = vessels.find((v) => v.id === pourDestId);
    if (!src || !dst || src.id === dst.id || src.waterMl <= 0) return;

    const { source: nextSrc, dest: nextDst, pouredMl } = transferBetweenVessels(src, dst, requestedMl);
    if (pouredMl <= 0) return;

    setVessels((prev) =>
      prev.map((v) => (v.id === nextSrc.id ? nextSrc : v.id === nextDst.id ? nextDst : v))
    );
    setSelectedVesselId(nextDst.id);
    if (src.kind === 'burette') {
      setDeliveredFromBurette((prev) => ({
        ...prev,
        [src.id]: +((prev[src.id] || 0) + pouredMl).toFixed(2),
      }));
    }
    onLogJournal?.(
      'Stoich Bench',
      `Poured ${pouredMl.toFixed(2)} mL: ${src.label} → ${dst.label}`,
      nextDst.lastReactionNotes[0] || `pH ${computeVesselMetrics(nextDst).pH.toFixed(2)}`
    );
  };

  const handleFilterPrecipitate = (vessel: LabVessel) => {
    const solidsOnly: Record<string, number> = {};
    for (const [spId, mol] of Object.entries(vessel.speciesMoles)) {
      if (SPECIES_CATALOG[spId]?.phase === 's' && mol > 1e-9) solidsOnly[spId] = mol;
    }
    if (Object.keys(solidsOnly).length === 0) return;
    const boat = createVessel('weighboat', `Dry Solid (${vessel.label})`, 30);
    boat.speciesMoles = solidsOnly;
    const filtrateSpecies = { ...vessel.speciesMoles };
    for (const spId of Object.keys(solidsOnly)) delete filtrateSpecies[spId];

    setVessels((prev) => [
      ...prev.map((v) => (v.id === vessel.id ? { ...v, speciesMoles: filtrateSpecies } : v)),
      boat,
    ]);
    setSelectedVesselId(boat.id);
    onLogJournal?.('Stoich Bench', `Filtered solid from ${vessel.label}`, `Dry mass ${computeVesselMetrics(boat).precipitateGrams.toFixed(3)} g`);
    onToast('Filtered dry solid onto Weighing Boat');
  };

  const activeSpeciesRows = useMemo(() => {
    const liters = selectedVessel.waterMl / 1000;
    return Object.entries(selectedVessel.speciesMoles)
      .filter(([, mol]) => mol > 1e-8)
      .map(([spId, mol]) => {
        const meta = SPECIES_CATALOG[spId];
        return {
          id: spId,
          formula: meta?.formula || spId,
          name: meta?.name || spId,
          phase: meta?.phase || 'aq',
          mmol: mol * 1000,
          grams: mol * (meta?.molarMass || 0),
          molarity: meta?.phase === 'aq' && liters > 0 ? mol / liters : null,
        };
      })
      .sort((a, b) => b.mmol - a.mmol);
  }, [selectedVessel]);

  return (
    <div className="flex flex-col gap-4">
      <div className="slate-card flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeChallengeId}
            onChange={(e) => loadMode(e.target.value)}
            className="slate-input min-h-[40px] max-w-[340px] py-1.5 text-xs font-semibold"
          >
            <option value="free">Open Stoichiometry Bench (Sandbox)</option>
            {STOICHIOMETRY_CHALLENGES.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => loadMode(activeChallengeId)}
            className="slate-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['beaker', 'flask', 'burette', 'cylinder', 'weighboat'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => addGlassware(g)}
              className="slate-btn flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold capitalize"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--or)]" />
              {g}
            </button>
          ))}
        </div>
      </div>

      {activeChallenge && (
        <div className="slate-card flex flex-col gap-2.5 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="font-mono text-xs font-semibold text-[var(--or)]">{activeChallenge.equation}</div>
              <p className="mt-0.5 text-sm font-medium text-[var(--ink)]">{activeChallenge.goal}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="slate-btn flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[var(--or)]" />
              Hint
            </button>
          </div>
          {showHint && <div className="slate-subcard px-3 py-2 text-xs text-[var(--ink)]">{activeChallenge.hint}</div>}
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-2.5">
            <span className="text-xs font-semibold text-[var(--mute)]">{activeChallenge.answerLabel}:</span>
            <input
              type="number"
              step="any"
              value={answerInput}
              onChange={(e) => setAnswerInput(e.target.value)}
              placeholder="0.000"
              className="slate-input min-h-[38px] w-[130px] font-mono text-xs tabular-nums"
            />
            <span className="font-mono text-xs text-[var(--mute)]">{activeChallenge.answerUnit}</span>
            <button
              type="button"
              onClick={() => {
                const val = parseFloat(answerInput);
                const ok = Number.isFinite(val) && Math.abs(val - activeChallenge.expectedValue) <= activeChallenge.tolerance;
                setChallengeFeedback({
                  correct: ok,
                  message: ok
                    ? `Correct (${activeChallenge.expectedValue} ${activeChallenge.answerUnit}).`
                    : 'Not quite — check stoichiometry ratios & volume.',
                });
              }}
              className="slate-btn-or flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" />
              Verify
            </button>
            {challengeFeedback && (
              <span className={`text-xs font-semibold ${challengeFeedback.correct ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
                {challengeFeedback.message}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <aside className="flex flex-col gap-4">
          <div className="slate-card flex flex-col gap-2.5 p-3.5">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--card2)] p-1">
              {(['solution', 'solid', 'indicator'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setReagentCategory(cat);
                    const first = STOCKROOM_REAGENTS.find((r) => r.category === cat);
                    if (first) setSelectedReagentId(first.id);
                    setDispenseAmount(cat === 'solid' ? '1.00' : '25');
                  }}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold capitalize ${
                    reagentCategory === cat ? 'bg-[var(--inv)] text-[var(--invt)]' : 'text-[var(--mute)]'
                  }`}
                >
                  {cat}s
                </button>
              ))}
            </div>
            <input
              type="text"
              value={reagentQuery}
              onChange={(e) => setReagentQuery(e.target.value)}
              placeholder="Search formula..."
              className="slate-input min-h-[36px] py-1 text-xs"
            />
            <div className="max-h-[210px] space-y-1.5 overflow-y-auto pr-1">
              {filteredReagents.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReagentId(r.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs ${
                    r.id === selectedReagent.id
                      ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                      : 'border-[var(--line)] bg-[var(--card2)]'
                  }`}
                >
                  <span className="truncate font-semibold">{r.name}</span>
                  <span className="shrink-0 font-mono text-[11px] opacity-80">{r.formula}</span>
                </button>
              ))}
            </div>
            <div className="slate-subcard flex items-center gap-2 p-2.5">
              {selectedReagent.category === 'indicator' ? (
                <button
                  type="button"
                  onClick={() => handleDispense(1)}
                  className="slate-btn-or min-h-[38px] w-full rounded-xl text-xs font-semibold"
                >
                  +2 Drops → {selectedVessel.label}
                </button>
              ) : (
                <>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={dispenseAmount}
                    onChange={(e) => setDispenseAmount(e.target.value)}
                    className="slate-input min-h-[38px] flex-1 font-mono text-xs tabular-nums"
                  />
                  <span className="font-mono text-xs text-[var(--mute)]">
                    {selectedReagent.category === 'solution' ? 'mL' : 'g'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDispense()}
                    className="slate-btn-or min-h-[38px] rounded-xl px-3.5 text-xs font-semibold"
                  >
                    Dispense
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="slate-card flex flex-col gap-2.5 p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold">
                <ArrowRightLeft className="h-3.5 w-3.5 text-[var(--or)]" />
                Pour Between Vessels
              </span>
              {(deliveredFromBurette[pourSourceId] || 0) > 0 && (
                <span className="font-mono text-[11px] font-bold text-[var(--or)] tabular-nums">
                  Out: {deliveredFromBurette[pourSourceId].toFixed(2)} mL
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={pourSourceId}
                onChange={(e) => setPourSourceId(e.target.value)}
                className="slate-input min-h-[36px] py-1 text-xs"
              >
                {vessels.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
              <select
                value={pourDestId}
                onChange={(e) => setPourDestId(e.target.value)}
                className="slate-input min-h-[36px] py-1 text-xs"
              >
                {vessels.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0.1, 0.5, 1, 5, 25].map((vol) => (
                <button
                  key={vol}
                  type="button"
                  onClick={() => handlePour(vol)}
                  className="slate-btn min-h-[34px] flex-1 rounded-lg font-mono text-[11px] font-semibold"
                >
                  {vol}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step="any"
                value={pourVolumeStr}
                onChange={(e) => setPourVolumeStr(e.target.value)}
                className="slate-input min-h-[36px] flex-1 font-mono text-xs tabular-nums"
              />
              <button
                type="button"
                onClick={() => {
                  const v = parseFloat(pourVolumeStr);
                  if (Number.isFinite(v) && v > 0) handlePour(v);
                }}
                className="slate-btn-inv min-h-[36px] rounded-xl px-3 text-xs font-semibold"
              >
                Pour mL
              </button>
            </div>
          </div>
        </aside>

        <section className="flex flex-col gap-4">
          <div className="slate-card flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <FlaskConical className="h-4 w-4 text-[var(--or)]" />
                Bench Vessels
              </span>
              <div className="flex flex-wrap gap-1.5">
                {selectedMetrics.precipitateGrams > 0.0005 && (
                  <button
                    type="button"
                    onClick={() => handleFilterPrecipitate(selectedVessel)}
                    className="slate-btn-or flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold"
                  >
                    <Filter className="h-3.5 w-3.5" />
                    Filter Solid
                  </button>
                )}
                {Math.abs(selectedVessel.temperatureC - 22.0) > 0.2 && (
                  <button
                    type="button"
                    onClick={() =>
                      setVessels((prev) =>
                        prev.map((v) => (v.id === selectedVessel.id ? { ...v, temperatureC: 22.0 } : v))
                      )
                    }
                    className="slate-btn flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold"
                  >
                    <Snowflake className="h-3.5 w-3.5 text-[var(--or)]" />
                    Cool
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setVessels((prev) =>
                      prev.map((v) =>
                        v.id === selectedVessel.id
                          ? { ...v, waterMl: 0, speciesMoles: {}, indicators: [], gasEvolvedMoles: {}, temperatureC: 22.0, lastReactionNotes: [] }
                          : v
                      )
                    )
                  }
                  className="slate-btn flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold"
                >
                  <Beaker className="h-3.5 w-3.5" />
                  Empty
                </button>
                {vessels.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const rem = vessels.filter((v) => v.id !== selectedVessel.id);
                      setVessels(rem);
                      setSelectedVesselId(rem[0].id);
                    }}
                    className="slate-btn flex min-h-[34px] items-center rounded-xl px-2 text-xs text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="chem-stage grid grid-cols-2 gap-3 p-3.5 sm:grid-cols-3 xl:grid-cols-4">
              {vessels.map((v) => {
                const vm = computeVesselMetrics(v);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVesselId(v.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition ${
                      v.id === selectedVessel.id
                        ? 'border-[var(--or)] bg-[var(--card)] shadow-sm ring-1 ring-[var(--or)]'
                        : 'border-[var(--chem-control-border)] bg-[var(--chem-control-bg)] hover:border-[var(--or)]'
                    }`}
                  >
                    <VesselSvg
                      vessel={v}
                      liquidColor={vm.liquidColor}
                      precipitateGrams={vm.precipitateGrams}
                      precipitateColor={vm.precipitates[0]?.colorHex || '#f1f5f9'}
                      hasGasBubbles={vm.hasGasBubbles}
                    />
                    <div className="w-full truncate text-xs font-bold text-[var(--chem-stage-ink)]">{v.label}</div>
                    <div className="font-mono text-[11px] text-[var(--chem-stage-mute)] tabular-nums">
                      {v.waterMl.toFixed(1)} / {v.capacityMl} mL
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="chem-lcd p-3.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <Scale className="h-3.5 w-3.5 text-amber-400" /> Balance
                </span>
                <button
                  type="button"
                  onClick={() => setTareZeroed((z) => !z)}
                  className="font-mono text-[10px] font-semibold text-amber-400"
                >
                  {tareZeroed ? 'NET' : 'TARE'}
                </button>
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {(tareZeroed ? selectedMetrics.contentsMassG : selectedMetrics.totalBalanceMassG).toFixed(3)} <span className="text-xs text-slate-400">g</span>
              </div>
            </div>
            <div className="chem-lcd p-3.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Droplets className="h-3.5 w-3.5 text-sky-400" /> pH Meter
              </span>
              <div className="mt-1 font-mono text-2xl font-bold text-sky-300 tabular-nums">
                {selectedVessel.waterMl > 0 ? selectedMetrics.pH.toFixed(2) : '—'}
              </div>
            </div>
            <div className="chem-lcd p-3.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Flame className="h-3.5 w-3.5 text-amber-400" /> Temp
              </span>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                {selectedVessel.temperatureC.toFixed(1)} <span className="text-xs text-slate-400">°C</span>
              </div>
            </div>
          </div>

          {activeSpeciesRows.length > 0 && (
            <div className="slate-card overflow-x-auto p-3.5">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                    <th className="py-1.5 pr-2">Species</th>
                    <th className="py-1.5 pr-2 text-right">mmol</th>
                    <th className="py-1.5 pr-2 text-right">g</th>
                    <th className="py-1.5 text-right">Molarity</th>
                  </tr>
                </thead>
                <tbody>
                  {activeSpeciesRows.map((row) => (
                    <tr key={row.id} className="border-b border-[var(--line)]/50 last:border-none">
                      <td className="py-1.5 pr-2 font-bold">{row.formula}</td>
                      <td className="py-1.5 pr-2 text-right">{row.mmol.toFixed(3)}</td>
                      <td className="py-1.5 pr-2 text-right">{row.grams.toFixed(4)}</td>
                      <td className="py-1.5 text-right text-[var(--or)]">
                        {row.molarity !== null ? `${row.molarity.toFixed(4)} M` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
