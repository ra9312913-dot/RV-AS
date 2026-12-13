import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Check,
  Copy,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipForward,
  Sparkles,
  TestTube2,
} from 'lucide-react';
import { BioOrgan3DStage, type OrganModelId } from './BioOrgan3DStage';
import { getSafeDpr } from '../utils/deviceMemory';

interface BioModuleProps {
  onToast: (msg: string) => void;
}

/* ═══════════════════════════════════════════════════════════════════════════
   1. DIGESTIVE & 3D ORGANS MODULE
   Inspired by organui/stomach-3d, yihalem123/Human-Organ3D,
   ruiluucas/digestive-system & newmanjb/DigestiveSystem
   ═══════════════════════════════════════════════════════════════════════════ */

type MealPresetId = 'balanced' | 'starch' | 'protein' | 'lipid';

interface MealPreset {
  id: MealPresetId;
  label: string;
  carbG: number;
  proteinG: number;
  lipidG: number;
  notes: string;
}

const MEAL_PRESETS: MealPreset[] = [
  {
    id: 'balanced',
    label: 'Balanced Meal',
    carbG: 50,
    proteinG: 25,
    lipidG: 15,
    notes: 'Sequential digestion: salivary amylase → gastric pepsin → pancreatic lipase & brush-border peptidases.',
  },
  {
    id: 'starch',
    label: 'Starch Bread',
    carbG: 75,
    proteinG: 8,
    lipidG: 3,
    notes: 'Rapid oral hydrolysis of amylose to maltose begins immediately at pH 6.8; resumes in duodenum.',
  },
  {
    id: 'protein',
    label: 'Protein Steak',
    carbG: 2,
    proteinG: 48,
    lipidG: 14,
    notes: 'Stomach HCl unfolds globular proteins while pepsin cleaves aromatic peptide bonds into peptones.',
  },
  {
    id: 'lipid',
    label: 'Lipid Butter',
    carbG: 1,
    proteinG: 2,
    lipidG: 45,
    notes: 'Minimal breakdown before the duodenum; bile salts emulsify fat droplets so pancreatic lipase can act.',
  },
];

interface GiStation {
  id: string;
  step: number;
  organ: string;
  shortName: string;
  transitStart: number;
  transitEnd: number;
  ph: number;
  enzymes: string[];
  mechanical: string;
  chemical: string;
  carbHydrolysis: number; // cumulative fraction 0..1
  proteinHydrolysis: number;
  lipidHydrolysis: number;
  absorbedPct: number;
  color: string;
}

const GI_STATIONS: GiStation[] = [
  {
    id: 'mouth',
    step: 1,
    organ: 'Mouth & Salivary Glands',
    shortName: 'Mouth',
    transitStart: 0,
    transitEnd: 15,
    ph: 6.8,
    enzymes: ['Salivary Amylase (Ptyalin)', 'Lingual Lipase (trace)'],
    mechanical: 'Mastication (teeth) & tongue shape moistened food into a cohesive bolus.',
    chemical: 'Amylase hydrolyzes α-1,4 glycosidic bonds in starch into maltose & dextrins (~25% starch cut).',
    carbHydrolysis: 0.26,
    proteinHydrolysis: 0.0,
    lipidHydrolysis: 0.02,
    absorbedPct: 2,
    color: '#ec4899',
  },
  {
    id: 'esophagus',
    step: 2,
    organ: 'Esophagus (Peristalsis)',
    shortName: 'Esophagus',
    transitStart: 15,
    transitEnd: 30,
    ph: 6.6,
    enzymes: ['No new enzymes secreted (mucus lubrication)'],
    mechanical: 'Coordinated circular & longitudinal peristaltic waves propel bolus past upper & lower esophageal sphincters.',
    chemical: 'Salivary amylase continues working briefly inside the bolus core until gastric acid penetrates.',
    carbHydrolysis: 0.3,
    proteinHydrolysis: 0.0,
    lipidHydrolysis: 0.02,
    absorbedPct: 2,
    color: '#f43f5e',
  },
  {
    id: 'stomach',
    step: 3,
    organ: 'Stomach (Gastric Chyme)',
    shortName: 'Stomach',
    transitStart: 30,
    transitEnd: 52,
    ph: 1.8,
    enzymes: ['Pepsin (from Pepsinogen + HCl)', 'Gastric Lipase'],
    mechanical: 'Three smooth muscle layers churn bolus with gastric juice into acidic semi-fluid chyme.',
    chemical: 'pH 1.8 denatures proteins and halts salivary amylase; pepsin cleaves proteins into smaller polypeptides.',
    carbHydrolysis: 0.3,
    proteinHydrolysis: 0.48,
    lipidHydrolysis: 0.14,
    absorbedPct: 6,
    color: '#dc2626',
  },
  {
    id: 'duodenum',
    step: 4,
    organ: 'Duodenum + Pancreas & Bile',
    shortName: 'Duodenum',
    transitStart: 52,
    transitEnd: 72,
    ph: 7.8,
    enzymes: [
      'Pancreatic Amylase',
      'Trypsin & Chymotrypsin',
      'Pancreatic Lipase + Bile Salts',
    ],
    mechanical: 'Segmentation mixes chyme with liver bile (gallbladder) and alkaline pancreatic NaHCO₃.',
    chemical: 'Bile emulsifies triglycerides into micelles; pancreatic enzymes cleave starch, peptides, & lipids simultaneously.',
    carbHydrolysis: 0.88,
    proteinHydrolysis: 0.85,
    lipidHydrolysis: 0.88,
    absorbedPct: 35,
    color: '#d97706',
  },
  {
    id: 'jejunum',
    step: 5,
    organ: 'Jejunum & Ileum Villi',
    shortName: 'Villi',
    transitStart: 72,
    transitEnd: 88,
    ph: 7.6,
    enzymes: ['Maltase, Sucrase, Lactase', 'Aminopeptidases & Dipeptidases'],
    mechanical: 'Microvilli brush border maximizes absorptive surface area (~250 m²).',
    chemical: 'Monosaccharides & amino acids enter capillary blood; chylomicron lipids enter lymphatic lacteals.',
    carbHydrolysis: 0.99,
    proteinHydrolysis: 0.98,
    lipidHydrolysis: 0.97,
    absorbedPct: 92,
    color: '#ea580c',
  },
  {
    id: 'colon',
    step: 6,
    organ: 'Colon & Water Recovery',
    shortName: 'Colon',
    transitStart: 88,
    transitEnd: 100,
    ph: 6.9,
    enzymes: ['Gut Microbiome Fermentation (Vit K & B12)'],
    mechanical: 'Haustral churning compacts unabsorbed cellulose fiber and absorbs residual water & Na⁺/Cl⁻.',
    chemical: 'Commensal bacteria ferment soluble fibers into short-chain fatty acids and synthesize Vitamin K.',
    carbHydrolysis: 1.0,
    proteinHydrolysis: 0.99,
    lipidHydrolysis: 0.98,
    absorbedPct: 98,
    color: '#7c3aed',
  },
];

export const BioDigestiveModule: React.FC<BioModuleProps> = ({ onToast }) => {
  const [subMode, setSubMode] = useState<'organ3d' | 'gitract'>('organ3d');
  const [organId, setOrganId] = useState<OrganModelId>('stomach');
  const [mealId, setMealId] = useState<MealPresetId>('balanced');
  const [transitPct, setTransitPct] = useState<number>(38);
  const [giPlaying, setGiPlaying] = useState<boolean>(false);

  const meal = useMemo(
    () => MEAL_PRESETS.find((m) => m.id === mealId) || MEAL_PRESETS[0],
    [mealId]
  );

  const activeStation = useMemo(() => {
    return (
      GI_STATIONS.find((s) => transitPct >= s.transitStart && transitPct <= s.transitEnd) ||
      GI_STATIONS[GI_STATIONS.length - 1]
    );
  }, [transitPct]);

  useEffect(() => {
    if (subMode !== 'gitract' || !giPlaying) return;
    const timer = window.setInterval(() => {
      setTransitPct((prev) => {
        if (prev >= 100) {
          setGiPlaying(false);
          return 100;
        }
        return Math.min(100, prev + 1.2);
      });
    }, 90);
    return () => window.clearInterval(timer);
  }, [subMode, giPlaying]);

  const remainingCarbs = Math.max(0, meal.carbG * (1 - activeStation.carbHydrolysis));
  const remainingProtein = Math.max(0, meal.proteinG * (1 - activeStation.proteinHydrolysis));
  const remainingLipid = Math.max(0, meal.lipidG * (1 - activeStation.lipidHydrolysis));

  return (
    <section className="labsec rl-page">
      <div className="wrap wrap--page">
        <header className="sec-head">
          <p className="kicker">
            <span className="kicker__n">02B</span>3D Organ Dissection &amp; Digestive Physiology
          </p>
          <h2>Explore 3D organs &amp; GI bolus transit</h2>
          <p className="lead">
            Inspect interactive 3D Stomach, Heart, Respiratory Lungs, and Liver-Kidney anatomy with X-ray cutaway &amp; dissection explode, or trace real-time pH and enzymatic hydrolysis along the GI tract.
          </p>
        </header>

        {/* Clean sub-mode segmented toggle — ensures <= 1 WebGL context when switching */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="seg" role="tablist" aria-label="Digestive & 3D Organ mode">
            <button
              type="button"
              role="tab"
              aria-selected={subMode === 'organ3d'}
              onClick={() => {
                setGiPlaying(false);
                setSubMode('organ3d');
              }}
              className={`min-h-[42px] gap-1.5 ${subMode === 'organ3d' ? 'is-on' : ''}`}
            >
              <Box className="ico" />
              <span>3D Stomach &amp; Organ Studio</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subMode === 'gitract'}
              onClick={() => setSubMode('gitract')}
              className={`min-h-[42px] gap-1.5 ${subMode === 'gitract' ? 'is-on' : ''}`}
            >
              <Activity className="ico" />
              <span>GI Tract &amp; Bolus Transit</span>
            </button>
          </div>
          <span className="text-xs text-[var(--ink-3)]">
            {subMode === 'organ3d'
              ? 'Drag to orbit · Tap anatomical structures · Single low-RAM WebGL stage'
              : 'Interactive 6-organ enzymatic digestion & nutrient absorption trace'}
          </span>
        </div>

        {/* SUBMODE A: 3D ORGAN STUDIO (Unmounts cleanly when in GI Tract mode) */}
        {subMode === 'organ3d' && (
          <BioOrgan3DStage organId={organId} onChangeOrgan={setOrganId} />
        )}

        {/* SUBMODE B: GI TRACT & BOLUS TRANSIT SIMULATOR */}
        {subMode === 'gitract' && (
          <div className="lab__frame">
            <div id="lab-root" className="lab" style={{ height: 'auto', minHeight: 580 }}>
              <div className="lab-bar">
                <div className="lab-bar-l">
                  <div className="lab-title">
                    <b>{activeStation.organ}</b>
                    <span>
                      Station {activeStation.step}/6 · Luminal pH {activeStation.ph.toFixed(1)} ·{' '}
                      {Math.round(transitPct)}% Transit
                    </span>
                  </div>
                </div>
                <div className="lab-bar-r">
                  <button
                    type="button"
                    onClick={() => {
                      if (transitPct >= 100) setTransitPct(0);
                      setGiPlaying((p) => !p);
                    }}
                    className={`lab-btn lab-primary flex min-h-[42px] items-center gap-1.5 ${
                      giPlaying ? 'is-stop' : ''
                    }`}
                  >
                    {giPlaying ? <Pause className="ico" /> : <Play className="ico" />}
                    {giPlaying ? 'Pause Transit' : transitPct >= 100 ? 'Replay Meal' : 'Simulate Transit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGiPlaying(false);
                      const nextIdx =
                        (GI_STATIONS.findIndex((s) => s.id === activeStation.id) + 1) %
                        GI_STATIONS.length;
                      const st = GI_STATIONS[nextIdx];
                      setTransitPct((st.transitStart + st.transitEnd) / 2);
                    }}
                    className="lab-btn flex min-h-[42px] items-center gap-1.5"
                  >
                    <SkipForward className="ico" />
                    Next Organ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGiPlaying(false);
                      setTransitPct(6);
                    }}
                    className="lab-btn flex min-h-[42px] items-center gap-1.5"
                  >
                    <RotateCcw className="ico" />
                    Reset
                  </button>
                </div>
              </div>

              <div className="lab-main">
                {/* Left Sidebar: Meal Presets & Station Jump */}
                <aside className="lab-palette">
                  <h4>Meal Bolus Input</h4>
                  <div className="grid gap-1.5">
                    {MEAL_PRESETS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMealId(m.id);
                          setTransitPct(6);
                          setGiPlaying(false);
                          onToast(`Loaded ${m.label} into oral cavity`);
                        }}
                        className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs transition ${
                          mealId === m.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                            : 'border-[var(--line)] bg-white text-[var(--ink-2)] hover:border-[var(--line-2)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{m.label}</span>
                          <span className="font-mono text-[10px] text-[var(--ink-3)]">
                            {m.carbG}C / {m.proteinG}P / {m.lipidG}L
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="note mt-3 space-y-2">
                    <label className="hw-slider">
                      <span>
                        <span>Manual Transit Position</span>
                        <em className="tabular-nums">{Math.round(transitPct)}%</em>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={transitPct}
                        onChange={(e) => {
                          setGiPlaying(false);
                          setTransitPct(Number(e.target.value));
                        }}
                      />
                    </label>
                    <p className="text-[11px] leading-relaxed text-[var(--ink-2)]">{meal.notes}</p>
                  </div>
                </aside>

                {/* Center Stage: Interactive GI Schematic SVG & Nutrient Breakdown */}
                <div className="lab-canvas-wrap flex flex-col justify-between gap-4 p-4">
                  {/* Interactive 6-station schematic */}
                  <div className="rounded-xl border border-[var(--line)] bg-white p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ink)]">
                        Alimentary Canal &amp; Bolus Progression
                      </span>
                      <span
                        className="rounded px-2 py-0.5 font-mono text-xs font-bold text-white"
                        style={{ backgroundColor: activeStation.color }}
                      >
                        pH {activeStation.ph.toFixed(1)}
                      </span>
                    </div>

                    <svg
                      viewBox="0 0 640 210"
                      className="h-auto w-full select-none"
                      role="img"
                      aria-label="Human gastrointestinal bolus transit schematic"
                    >
                      <defs>
                        <linearGradient id="gi-ph-track" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#ec4899" />
                          <stop offset="30%" stopColor="#f43f5e" />
                          <stop offset="45%" stopColor="#dc2626" />
                          <stop offset="68%" stopColor="#d97706" />
                          <stop offset="85%" stopColor="#ea580c" />
                          <stop offset="100%" stopColor="#7c3aed" />
                        </linearGradient>
                      </defs>

                      {/* Anatomical track curve */}
                      <path
                        d="M 48 64 L 160 64 C 215 64, 240 128, 300 132 C 360 136, 390 88, 435 94 C 482 100, 495 148, 536 146 L 592 86"
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth={18}
                        strokeLinecap="round"
                      />
                      <path
                        d="M 48 64 L 160 64 C 215 64, 240 128, 300 132 C 360 136, 390 88, 435 94 C 482 100, 495 148, 536 146 L 592 86"
                        fill="none"
                        stroke="url(#gi-ph-track)"
                        strokeWidth={8}
                        strokeLinecap="round"
                        opacity={0.75}
                      />

                      {/* Stomach pouch silhouette */}
                      <path
                        d="M 255 112 C 266 86, 316 86, 326 122 C 334 152, 294 166, 268 150 Z"
                        fill="#fecdd3"
                        stroke="#dc2626"
                        strokeWidth={2}
                        opacity={0.72}
                      />
                      {/* Liver / Gallbladder accessory hint above duodenum */}
                      <path
                        d="M 340 52 L 395 42 L 408 72 L 348 76 Z"
                        fill="#fed7aa"
                        stroke="#d97706"
                        strokeWidth={1.6}
                        opacity={0.75}
                      />
                      <text x={374} y={64} textAnchor="middle" fontSize="9.5" fill="#9a3412" fontWeight="600">
                        Bile + Pancreas
                      </text>

                      {/* Station interactive nodes */}
                      {GI_STATIONS.map((st, idx) => {
                        const coords = [
                          { x: 52, y: 64 },
                          { x: 158, y: 64 },
                          { x: 292, y: 128 },
                          { x: 406, y: 98 },
                          { x: 506, y: 142 },
                          { x: 590, y: 86 },
                        ][idx];
                        const isActive = st.id === activeStation.id;
                        return (
                          <g
                            key={st.id}
                            className="cursor-pointer"
                            onClick={() => {
                              setGiPlaying(false);
                              setTransitPct((st.transitStart + st.transitEnd) / 2);
                            }}
                          >
                            <circle
                              cx={coords.x}
                              cy={coords.y}
                              r={isActive ? 14 : 10}
                              fill={isActive ? st.color : '#ffffff'}
                              stroke={st.color}
                              strokeWidth={isActive ? 3 : 2}
                            />
                            <text
                              x={coords.x}
                              y={coords.y + 3.5}
                              textAnchor="middle"
                              fontSize="10"
                              fontWeight="700"
                              fill={isActive ? '#ffffff' : st.color}
                            >
                              {st.step}
                            </text>
                            <text
                              x={coords.x}
                              y={idx % 2 === 0 ? coords.y - 20 : coords.y + 27}
                              textAnchor="middle"
                              fontSize="10.5"
                              fontWeight={isActive ? '700' : '600'}
                              fill={isActive ? '#0f172a' : '#475569'}
                            >
                              {st.shortName}
                            </text>
                          </g>
                        );
                      })}

                      {/* Moving food bolus glow */}
                      {(() => {
                        const t = transitPct / 100;
                        const bx = 52 + t * (590 - 52);
                        const by =
                          t < 0.25
                            ? 64
                            : t < 0.5
                              ? 64 + ((t - 0.25) / 0.25) * 64
                              : t < 0.72
                                ? 128 - ((t - 0.5) / 0.22) * 30
                                : t < 0.88
                                  ? 98 + ((t - 0.72) / 0.16) * 44
                                  : 142 - ((t - 0.88) / 0.12) * 56;
                        return (
                          <g>
                            <circle cx={bx} cy={by} r={16} fill="#f59e0b" opacity={0.25} />
                            <circle
                              cx={bx}
                              cy={by}
                              r={7.5}
                              fill="#f59e0b"
                              stroke="#ffffff"
                              strokeWidth={2}
                            />
                          </g>
                        );
                      })()}
                    </svg>
                  </div>

                  {/* Live Hydrolysis & Absorption Meters */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[var(--line)] bg-white p-3">
                      <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                        <span>Starch → Glucose</span>
                        <span className="font-mono text-[11px] text-amber-700">
                          {Math.round(activeStation.carbHydrolysis * 100)}% digested ({remainingCarbs.toFixed(1)} g intact)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${Math.round(activeStation.carbHydrolysis * 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--line)] bg-white p-3">
                      <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                        <span>Protein → Amino Acids</span>
                        <span className="font-mono text-[11px] text-rose-700">
                          {Math.round(activeStation.proteinHydrolysis * 100)}% digested ({remainingProtein.toFixed(1)} g intact)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-rose-500 transition-all"
                          style={{ width: `${Math.round(activeStation.proteinHydrolysis * 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--line)] bg-white p-3">
                      <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                        <span>Lipids → Fatty Acids</span>
                        <span className="font-mono text-[11px] text-orange-700">
                          {Math.round(activeStation.lipidHydrolysis * 100)}% digested ({remainingLipid.toFixed(1)} g intact)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-orange-500 transition-all"
                          style={{ width: `${Math.round(activeStation.lipidHydrolysis * 100)}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--line)] bg-white p-3">
                      <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                        <span>Villi &amp; Colon Absorption</span>
                        <span className="font-mono text-[11px] text-emerald-700">
                          {activeStation.absorbedPct}% absorbed
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${activeStation.absorbedPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Inspector */}
                <aside className="lab-inspector">
                  <div className="lab-inspector-h">
                    <h4>{activeStation.organ}</h4>
                    <span className="chip-mono">pH {activeStation.ph.toFixed(1)}</span>
                  </div>
                  <div className="lab-inspector-body space-y-3">
                    <div>
                      <h6>Active Enzymes &amp; Secretions</h6>
                      <ul className="lab-learn">
                        {activeStation.enzymes.map((enz) => (
                          <li key={enz}>{enz}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h6>Mechanical Action</h6>
                      <p className="text-xs leading-relaxed text-[var(--ink-2)]">
                        {activeStation.mechanical}
                      </p>
                    </div>
                    <div>
                      <h6>Chemical Hydrolysis</h6>
                      <p className="text-xs leading-relaxed text-[var(--ink-2)]">
                        {activeStation.chemical}
                      </p>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   2. ENZYME KINETICS & VIRTUAL MACROMOLECULE FOOD TESTS
   Inspired by sjlu/Virtual-Biology-Lab & PriontoAbdullah/Anushilon-Virtual-Science-Lab
   ═══════════════════════════════════════════════════════════════════════════ */

type EnzymeId = 'amylase' | 'pepsin' | 'catalase' | 'lipase';

interface EnzymeSpec {
  id: EnzymeId;
  name: string;
  source: string;
  substrate: string;
  product: string;
  optTempC: number;
  denatureTempC: number;
  optPh: number;
  phSpread: number;
  maxRate: number;
  color: string;
}

const ENZYME_SPECS: EnzymeSpec[] = [
  {
    id: 'amylase',
    name: 'Salivary Amylase',
    source: 'Parotid & Submandibular Glands',
    substrate: 'Amylose Starch',
    product: 'Maltose + Dextrins',
    optTempC: 37,
    denatureTempC: 58,
    optPh: 6.8,
    phSpread: 1.4,
    maxRate: 100,
    color: '#2563eb',
  },
  {
    id: 'pepsin',
    name: 'Gastric Pepsin',
    source: 'Stomach Chief Cells (pH ~2)',
    substrate: 'Polypeptide Chains',
    product: 'Short Peptides',
    optTempC: 37,
    denatureTempC: 55,
    optPh: 2.0,
    phSpread: 1.1,
    maxRate: 95,
    color: '#dc2626',
  },
  {
    id: 'catalase',
    name: 'Liver Catalase',
    source: 'Hepatocyte Peroxisomes',
    substrate: '2 H₂O₂ (Hydrogen Peroxide)',
    product: '2 H₂O + O₂↑',
    optTempC: 38,
    denatureTempC: 60,
    optPh: 7.0,
    phSpread: 1.6,
    maxRate: 120,
    color: '#059669',
  },
  {
    id: 'lipase',
    name: 'Pancreatic Lipase',
    source: 'Exocrine Pancreas (+ Bile)',
    substrate: 'Emulsified Triglycerides',
    product: 'Fatty Acids + Glycerol',
    optTempC: 37,
    denatureTempC: 56,
    optPh: 8.0,
    phSpread: 1.3,
    maxRate: 90,
    color: '#d97706',
  },
];

function computeEnzymeRate(
  spec: EnzymeSpec,
  tempC: number,
  ph: number,
  substrateM: number,
  compInhibitor: boolean,
  nonCompInhibitor: boolean
): { rate: number; tempFactor: number; phFactor: number; denatured: boolean } {
  // Asymmetric temperature curve: Q10 rise up to optTempC, steep thermal unfolding past denatureTempC
  let tempFactor = 0;
  if (tempC <= spec.optTempC) {
    tempFactor = Math.max(0.04, Math.pow(2, (tempC - spec.optTempC) / 10));
  } else {
    const dropSpan = Math.max(6, spec.denatureTempC - spec.optTempC);
    const over = (tempC - spec.optTempC) / dropSpan;
    tempFactor = Math.max(0, Math.exp(-over * over * 2.1));
  }

  const phDiff = (ph - spec.optPh) / spec.phSpread;
  const phFactor = Math.max(0, Math.exp(-phDiff * phDiff * 1.4));

  // Michaelis-Menten saturation with competitive Km shift & non-competitive Vmax reduction
  const km = compInhibitor ? 0.95 : 0.32;
  const vmaxFactor = nonCompInhibitor ? 0.45 : 1.0;
  const satFactor = substrateM / (km + substrateM);

  const denatured = tempC >= spec.denatureTempC || phFactor < 0.08;
  const rate = denatured ? 0 : spec.maxRate * tempFactor * phFactor * satFactor * vmaxFactor;

  return { rate, tempFactor, phFactor, denatured };
}

type FoodSampleId = 'potato' | 'albumin' | 'glucose' | 'oil' | 'milk' | 'water';
type ReagentId = 'benedict' | 'iodine' | 'biuret' | 'sudan3';

interface FoodSample {
  id: FoodSampleId;
  name: string;
  reducingSugar: boolean;
  starch: boolean;
  protein: boolean;
  lipid: boolean;
}

const FOOD_SAMPLES: FoodSample[] = [
  { id: 'potato', name: 'Potato Extract', reducingSugar: false, starch: true, protein: false, lipid: false },
  { id: 'albumin', name: 'Egg Albumin', reducingSugar: false, starch: false, protein: true, lipid: false },
  { id: 'glucose', name: 'Glucose Broth', reducingSugar: true, starch: false, protein: false, lipid: false },
  { id: 'oil', name: 'Olive Oil', reducingSugar: false, starch: false, protein: false, lipid: true },
  { id: 'milk', name: 'Whole Milk', reducingSugar: true, starch: false, protein: true, lipid: true },
  { id: 'water', name: 'Distilled Water (Ctrl)', reducingSugar: false, starch: false, protein: false, lipid: false },
];

interface ReagentSpec {
  id: ReagentId;
  name: string;
  target: string;
  requiresHeat: boolean;
  startHex: string;
  positiveHex: string;
  negativeHex: string;
  positiveDesc: string;
  negativeDesc: string;
}

const REAGENTS: ReagentSpec[] = [
  {
    id: 'benedict',
    name: "Benedict's (+ 85°C Heat)",
    target: 'Reducing Sugars',
    requiresHeat: true,
    startHex: '#2563eb',
    positiveHex: '#c2410c',
    negativeHex: '#2563eb',
    positiveDesc: 'Brick-red Cu₂O precipitate formed upon heating',
    negativeDesc: 'Remains clear Cu²⁺ sky-blue (no reducing sugar)',
  },
  {
    id: 'iodine',
    name: "Lugol's Iodine (KI₃)",
    target: 'Starch (Amylose)',
    requiresHeat: false,
    startHex: '#d97706',
    positiveHex: '#1e1b4b',
    negativeHex: '#d97706',
    positiveDesc: 'Deep blue-black triiodide-amylose helix complex',
    negativeDesc: 'Remains amber-brown (no starch)',
  },
  {
    id: 'biuret',
    name: 'Biuret (NaOH + CuSO₄)',
    target: 'Peptide Bonds (Protein)',
    requiresHeat: false,
    startHex: '#38bdf8',
    positiveHex: '#7e22ce',
    negativeHex: '#38bdf8',
    positiveDesc: 'Rich violet-purple chelate with peptide bonds',
    negativeDesc: 'Remains pale sky-blue (no protein)',
  },
  {
    id: 'sudan3',
    name: 'Sudan III Stain',
    target: 'Non-Polar Lipids',
    requiresHeat: false,
    startHex: '#fb923c',
    positiveHex: '#dc2626',
    negativeHex: '#fde68a',
    positiveDesc: 'Bright crimson-red hydrophobic lipid layer floats on top',
    negativeDesc: 'Pale uniform dispersion without red top ring',
  },
];

interface FoodTestLog {
  id: string;
  sampleName: string;
  reagentName: string;
  positive: boolean;
  resultText: string;
  colorHex: string;
}

export const BioEnzymesBioTestsModule: React.FC<BioModuleProps> = ({ onToast }) => {
  const [benchMode, setBenchMode] = useState<'enzymes' | 'foodtests'>('enzymes');

  // Enzyme kinetics state
  const [enzymeId, setEnzymeId] = useState<EnzymeId>('amylase');
  const [tempC, setTempC] = useState<number>(37);
  const [ph, setPh] = useState<number>(6.8);
  const [substrateM, setSubstrateM] = useState<number>(1.0);
  const [compInhibitor, setCompInhibitor] = useState<boolean>(false);
  const [nonCompInhibitor, setNonCompInhibitor] = useState<boolean>(false);
  const [curveAxis, setCurveAxis] = useState<'temp' | 'ph' | 'substrate'>('temp');
  const [playing, setPlaying] = useState<boolean>(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Food wet-bench state
  const [sampleId, setSampleId] = useState<FoodSampleId>('potato');
  const [reagentId, setReagentId] = useState<ReagentId>('iodine');
  const [assayPhase, setAssayPhase] = useState<'idle' | 'reacting' | 'done'>('idle');
  const [testLogs, setTestLogs] = useState<FoodTestLog[]>([]);

  const enzyme = useMemo(
    () => ENZYME_SPECS.find((e) => e.id === enzymeId) || ENZYME_SPECS[0],
    [enzymeId]
  );

  const kinetics = useMemo(
    () => computeEnzymeRate(enzyme, tempC, ph, substrateM, compInhibitor, nonCompInhibitor),
    [enzyme, tempC, ph, substrateM, compInhibitor, nonCompInhibitor]
  );

  // Animated 2D molecular collision canvas
  useEffect(() => {
    if (benchMode !== 'enzymes') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dpr = getSafeDpr();
    const w = 440;
    const h = 230;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deterministic particles
    const enzymes = Array.from({ length: 6 }, (_, i) => ({
      x: 55 + ((i * 68) % 330),
      y: 48 + ((i * 53) % 135),
      vx: (i % 2 === 0 ? 1 : -1) * 0.45,
      vy: (i % 3 === 0 ? -1 : 1) * 0.4,
      rot: i * 0.9,
    }));

    const subCount = Math.max(4, Math.min(24, Math.round(substrateM * 12)));
    const substrates = Array.from({ length: subCount }, (_, i) => ({
      x: 24 + ((i * 41) % 390),
      y: 22 + ((i * 37) % 186),
      vx: ((i % 3) - 1) * 0.9 || 0.7,
      vy: ((i % 2) === 0 ? 1 : -1) * 0.85,
      isProduct: false,
      flash: 0,
    }));

    const inhibitors = [
      ...(compInhibitor
        ? Array.from({ length: 4 }, (_, i) => ({
            x: 40 + i * 95,
            y: 45 + (i % 2) * 110,
            vx: 0.75,
            vy: -0.65,
            kind: 'comp' as const,
          }))
        : []),
      ...(nonCompInhibitor
        ? Array.from({ length: 3 }, (_, i) => ({
            x: 75 + i * 115,
            y: 160 - (i % 2) * 90,
            vx: -0.6,
            vy: 0.7,
            kind: 'noncomp' as const,
          }))
        : []),
    ];

    let tick = 0;
    const render = () => {
      if (playing) tick += 1;
      const speedScale = Math.max(0.2, 0.35 + (tempC / 37) * 0.9);
      const conversionProb = kinetics.rate / 2600;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);

      // Subtle thermal tint
      if (tempC >= enzyme.denatureTempC) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
        ctx.fillRect(0, 0, w, h);
      } else if (tempC < 12) {
        ctx.fillStyle = 'rgba(59, 130, 246, 0.07)';
        ctx.fillRect(0, 0, w, h);
      }

      // Draw substrates & products
      substrates.forEach((s) => {
        if (playing) {
          s.x += s.vx * speedScale;
          s.y += s.vy * speedScale;
          if (s.x < 12 || s.x > w - 12) s.vx *= -1;
          if (s.y < 12 || s.y > h - 12) s.vy *= -1;
          if (!s.isProduct && !kinetics.denatured && Math.random() < conversionProb) {
            s.isProduct = true;
            s.flash = 16;
          } else if (s.isProduct && Math.random() < 0.008) {
            // Replenish fresh substrate smoothly
            s.isProduct = false;
          }
        }
        if (s.flash > 0) s.flash -= 1;

        if (!s.isProduct) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Cleaved dimer product
          ctx.fillStyle = s.flash > 0 ? '#10b981' : '#059669';
          ctx.beginPath();
          ctx.arc(s.x - 4, s.y, 3.8, 0, Math.PI * 2);
          ctx.arc(s.x + 4, s.y, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw inhibitors
      inhibitors.forEach((inh) => {
        if (playing) {
          inh.x += inh.vx * speedScale;
          inh.y += inh.vy * speedScale;
          if (inh.x < 14 || inh.x > w - 14) inh.vx *= -1;
          if (inh.y < 14 || inh.y > h - 14) inh.vy *= -1;
        }
        ctx.fillStyle = inh.kind === 'comp' ? '#9333ea' : '#be123c';
        ctx.fillRect(inh.x - 5, inh.y - 5, 10, 10);
      });

      // Draw enzymes (Pac-Man notched active site if folded, or unfolded ribbon if denatured)
      enzymes.forEach((ez, idx) => {
        if (playing) {
          ez.x += ez.vx * (speedScale * 0.55);
          ez.y += ez.vy * (speedScale * 0.55);
          ez.rot += 0.015;
          if (ez.x < 24 || ez.x > w - 24) ez.vx *= -1;
          if (ez.y < 24 || ez.y > h - 24) ez.vy *= -1;
        }
        ctx.save();
        ctx.translate(ez.x, ez.y);
        ctx.rotate(ez.rot);

        if (kinetics.denatured) {
          // Denatured unfolded polypeptide squiggle
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-16, -6);
          ctx.bezierCurveTo(-4, -18, 6, 16, 18, -4);
          ctx.stroke();
        } else {
          const allostericWarp = nonCompInhibitor && idx % 2 === 0;
          ctx.fillStyle = enzyme.color;
          ctx.beginPath();
          ctx.arc(0, 0, 15, allostericWarp ? 0.15 : 0.45, Math.PI * 2 - (allostericWarp ? 0.15 : 0.45));
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();
          if (allostericWarp) {
            ctx.fillStyle = '#be123c';
            ctx.fillRect(-17, -4, 7, 8);
          }
        }
        ctx.restore();
      });

      // Legend footer strip
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.fillRect(8, h - 24, w - 16, 18);
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = '#334155';
      ctx.fillText(
        kinetics.denatured
          ? 'DENATURED: Active site unfolded — 0 catalytic turnover'
          : `Enzyme (${enzyme.name})  |  ● Substrate  |  ●● Cleaved Product`,
        14,
        h - 11
      );

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [benchMode, enzyme, kinetics, playing, substrateM, tempC, compInhibitor, nonCompInhibitor]);

  // SVG response curve points
  const curvePoints = useMemo(() => {
    const pts: { xVal: number; rate: number }[] = [];
    if (curveAxis === 'temp') {
      for (let t = 0; t <= 80; t += 4) {
        pts.push({
          xVal: t,
          rate: computeEnzymeRate(enzyme, t, ph, substrateM, compInhibitor, nonCompInhibitor).rate,
        });
      }
    } else if (curveAxis === 'ph') {
      for (let p = 1; p <= 12; p += 0.5) {
        pts.push({
          xVal: p,
          rate: computeEnzymeRate(enzyme, tempC, p, substrateM, compInhibitor, nonCompInhibitor).rate,
        });
      }
    } else {
      for (let s = 0.05; s <= 2.0; s += 0.1) {
        pts.push({
          xVal: s,
          rate: computeEnzymeRate(enzyme, tempC, ph, s, compInhibitor, nonCompInhibitor).rate,
        });
      }
    }
    return pts;
  }, [curveAxis, enzyme, tempC, ph, substrateM, compInhibitor, nonCompInhibitor]);

  const currentSample = useMemo(
    () => FOOD_SAMPLES.find((f) => f.id === sampleId) || FOOD_SAMPLES[0],
    [sampleId]
  );
  const currentReagent = useMemo(
    () => REAGENTS.find((r) => r.id === reagentId) || REAGENTS[0],
    [reagentId]
  );

  const isCurrentPositive = useMemo(() => {
    if (reagentId === 'benedict') return currentSample.reducingSugar;
    if (reagentId === 'iodine') return currentSample.starch;
    if (reagentId === 'biuret') return currentSample.protein;
    return currentSample.lipid;
  }, [currentSample, reagentId]);

  const runFoodAssay = () => {
    setAssayPhase('reacting');
    window.setTimeout(() => {
      setAssayPhase('done');
      const colorHex = isCurrentPositive
        ? currentReagent.positiveHex
        : currentReagent.negativeHex;
      const resultText = isCurrentPositive
        ? currentReagent.positiveDesc
        : currentReagent.negativeDesc;
      setTestLogs((prev) => [
        {
          id: `${Date.now()}`,
          sampleName: currentSample.name,
          reagentName: currentReagent.name,
          positive: isCurrentPositive,
          resultText,
          colorHex,
        },
        ...prev.slice(0, 7),
      ]);
      onToast(
        `${currentSample.name} + ${currentReagent.target}: ${
          isCurrentPositive ? 'POSITIVE' : 'Negative'
        }`
      );
    }, 550);
  };

  return (
    <section className="labsec rl-page">
      <div className="wrap wrap--page">
        <header className="sec-head">
          <p className="kicker">
            <span className="kicker__n">03B</span>Biochemistry · Enzyme Kinetics &amp; Food Assays
          </p>
          <h2>Enzyme reaction rates &amp; macromolecule bench</h2>
          <p className="lead">
            Simulate enzyme catalysis across temperature, pH, substrate saturation, and inhibitors, or run colorimetric Benedict’s, Iodine, Biuret, and Sudan III wet-bench tests.
          </p>
        </header>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="seg" role="tablist" aria-label="Biochemistry Lab tools">
            <button
              type="button"
              role="tab"
              aria-selected={benchMode === 'enzymes'}
              onClick={() => setBenchMode('enzymes')}
              className={`min-h-[42px] gap-1.5 ${benchMode === 'enzymes' ? 'is-on' : ''}`}
            >
              <Sparkles className="ico" />
              <span>Enzyme Kinetics Simulator</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={benchMode === 'foodtests'}
              onClick={() => setBenchMode('foodtests')}
              className={`min-h-[42px] gap-1.5 ${benchMode === 'foodtests' ? 'is-on' : ''}`}
            >
              <TestTube2 className="ico" />
              <span>Macromolecule Food Tests</span>
            </button>
          </div>
        </div>

        {/* SUB-BENCH 1: ENZYME KINETICS */}
        {benchMode === 'enzymes' && (
          <div className="lab__frame">
            <div id="lab-root" className="lab" style={{ height: 'auto', minHeight: 580 }}>
              <div className="lab-bar">
                <div className="lab-bar-l">
                  <div className="lab-title">
                    <b>{enzyme.name}</b>
                    <span>
                      {enzyme.substrate} → {enzyme.product} · Opt {enzyme.optTempC}°C / pH{' '}
                      {enzyme.optPh.toFixed(1)}
                    </span>
                  </div>
                </div>
                <div className="lab-bar-r">
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className={`lab-btn lab-primary flex min-h-[42px] items-center gap-1.5 ${
                      playing ? 'is-stop' : ''
                    }`}
                  >
                    {playing ? <Pause className="ico" /> : <Play className="ico" />}
                    {playing ? 'Pause Collisions' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTempC(enzyme.optTempC);
                      setPh(enzyme.optPh);
                      setSubstrateM(1.0);
                      setCompInhibitor(false);
                      setNonCompInhibitor(false);
                    }}
                    className="lab-btn flex min-h-[42px] items-center gap-1.5"
                  >
                    <RotateCcw className="ico" />
                    Optimal Preset
                  </button>
                </div>
              </div>

              <div className="lab-main">
                {/* Left Sidebar: Enzyme Select & Sliders */}
                <aside className="lab-palette">
                  <h4>Select Enzyme</h4>
                  <div className="grid gap-1.5">
                    {ENZYME_SPECS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          setEnzymeId(sp.id);
                          setTempC(sp.optTempC);
                          setPh(sp.optPh);
                        }}
                        className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs transition ${
                          enzymeId === sp.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                            : 'border-[var(--line)] bg-white text-[var(--ink-2)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{sp.name}</span>
                          <span className="font-mono text-[10px]">pH {sp.optPh}</span>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="note mt-3 space-y-3">
                    <label className="hw-slider">
                      <span>
                        <span>Temperature</span>
                        <em className="tabular-nums">{tempC} °C</em>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={80}
                        value={tempC}
                        onChange={(e) => setTempC(Number(e.target.value))}
                      />
                    </label>

                    <label className="hw-slider">
                      <span>
                        <span>Buffer pH</span>
                        <em className="tabular-nums">{ph.toFixed(1)}</em>
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={12}
                        step={0.2}
                        value={ph}
                        onChange={(e) => setPh(Number(e.target.value))}
                      />
                    </label>

                    <label className="hw-slider">
                      <span>
                        <span>[Substrate]</span>
                        <em className="tabular-nums">{substrateM.toFixed(2)} M</em>
                      </span>
                      <input
                        type="range"
                        min={0.1}
                        max={2.0}
                        step={0.1}
                        value={substrateM}
                        onChange={(e) => setSubstrateM(Number(e.target.value))}
                      />
                    </label>
                  </div>

                  <h4 className="mt-3">Inhibition Toggles</h4>
                  <div className="grid gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCompInhibitor((v) => !v)}
                      className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        compInhibitor
                          ? 'border-purple-500 bg-purple-50 text-purple-900'
                          : 'border-[var(--line)] bg-white text-[var(--ink-2)]'
                      }`}
                    >
                      {compInhibitor ? '✓ Competitive Inhibitor (+Km)' : '+ Add Competitive Inhibitor'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setNonCompInhibitor((v) => !v)}
                      className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        nonCompInhibitor
                          ? 'border-rose-500 bg-rose-50 text-rose-900'
                          : 'border-[var(--line)] bg-white text-[var(--ink-2)]'
                      }`}
                    >
                      {nonCompInhibitor
                        ? '✓ Non-Competitive Inhibitor (↓Vmax)'
                        : '+ Add Non-Competitive Inhibitor'}
                    </button>
                  </div>
                </aside>

                {/* Center Stage: Live Particle Box & Response Curve */}
                <div className="lab-canvas-wrap flex flex-col gap-3 p-4">
                  <div className="overflow-hidden rounded-xl border border-[var(--line)] bg-white p-2">
                    <canvas
                      ref={canvasRef}
                      className="h-auto w-full rounded-lg"
                      style={{ maxHeight: 240 }}
                    />
                  </div>

                  {/* Interactive Curve Panel */}
                  <div className="rounded-xl border border-[var(--line)] bg-white p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--ink)]">
                        Kinetics Response Curve
                      </span>
                      <div className="lab-seg">
                        {[
                          { id: 'temp' as const, label: 'vs Temp' },
                          { id: 'ph' as const, label: 'vs pH' },
                          { id: 'substrate' as const, label: 'vs [S]' },
                        ].map((ax) => (
                          <button
                            key={ax.id}
                            type="button"
                            onClick={() => setCurveAxis(ax.id)}
                            className={`lab-tool-btn ${curveAxis === ax.id ? 'is-on' : ''}`}
                          >
                            {ax.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <svg viewBox="0 0 360 130" className="h-auto w-full">
                      <line x1={32} y1={108} x2={346} y2={108} stroke="#cbd5e1" strokeWidth={1.2} />
                      <line x1={32} y1={12} x2={32} y2={108} stroke="#cbd5e1" strokeWidth={1.2} />
                      {(() => {
                        const minX = curveAxis === 'temp' ? 0 : curveAxis === 'ph' ? 1 : 0.05;
                        const maxX = curveAxis === 'temp' ? 80 : curveAxis === 'ph' ? 12 : 2.0;
                        const mapX = (v: number) => 34 + ((v - minX) / (maxX - minX)) * 308;
                        const mapY = (r: number) => 106 - Math.min(1, r / 120) * 88;
                        const d = curvePoints
                          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.xVal).toFixed(1)} ${mapY(pt.rate).toFixed(1)}`)
                          .join(' ');
                        const curX =
                          curveAxis === 'temp' ? tempC : curveAxis === 'ph' ? ph : substrateM;
                        return (
                          <>
                            <path d={d} fill="none" stroke={enzyme.color} strokeWidth={2.5} />
                            <circle
                              cx={mapX(curX)}
                              cy={mapY(kinetics.rate)}
                              r={5.5}
                              fill={kinetics.denatured ? '#ef4444' : enzyme.color}
                              stroke="#ffffff"
                              strokeWidth={2}
                            />
                          </>
                        );
                      })()}
                      <text x={188} y={124} textAnchor="middle" fontSize="9.5" fill="#64748b">
                        {curveAxis === 'temp'
                          ? 'Temperature (0–80 °C)'
                          : curveAxis === 'ph'
                            ? 'pH (1.0–12.0)'
                            : 'Substrate Concentration [S] (M)'}
                      </text>
                    </svg>
                  </div>
                </div>

                {/* Right Inspector */}
                <aside className="lab-inspector">
                  <div className="lab-inspector-h">
                    <h4>Reaction Telemetry</h4>
                    <span className="chip-mono">{kinetics.rate.toFixed(1)} U/s</span>
                  </div>
                  <div className="lab-inspector-body space-y-3">
                    <dl className="tiles">
                      <div className="tile">
                        <dt>State</dt>
                        <dd style={{ color: kinetics.denatured ? '#dc2626' : '#059669' }}>
                          {kinetics.denatured ? 'Denatured' : 'Active'}
                        </dd>
                      </div>
                      <div className="tile">
                        <dt>Thermal Factor</dt>
                        <dd>{Math.round(kinetics.tempFactor * 100)}%</dd>
                      </div>
                      <div className="tile">
                        <dt>pH Activity</dt>
                        <dd>{Math.round(kinetics.phFactor * 100)}%</dd>
                      </div>
                    </dl>
                    <div className="fact">
                      <strong>Mechanism Note:</strong>{' '}
                      {kinetics.denatured
                        ? `Above ${enzyme.denatureTempC}°C or far outside pH ${enzyme.optPh}, hydrogen & ionic bonds stabilizing tertiary folding rupture.`
                        : compInhibitor
                          ? 'Competitive inhibitors block the active site—increasing [S] helps outcompete them.'
                          : nonCompInhibitor
                            ? 'Non-competitive allosteric binding distorts the active site regardless of [S].'
                            : `${enzyme.source} catalyzes ${enzyme.substrate} optimally near ${enzyme.optTempC}°C and pH ${enzyme.optPh}.`}
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        )}

        {/* SUB-BENCH 2: MACROMOLECULE FOOD TESTS */}
        {benchMode === 'foodtests' && (
          <div className="lab__frame">
            <div id="lab-root" className="lab" style={{ height: 'auto', minHeight: 540 }}>
              <div className="lab-bar">
                <div className="lab-bar-l">
                  <div className="lab-title">
                    <b>{currentSample.name}</b>
                    <span>Reagent: {currentReagent.name}</span>
                  </div>
                </div>
                <div className="lab-bar-r">
                  <button
                    type="button"
                    onClick={runFoodAssay}
                    disabled={assayPhase === 'reacting'}
                    className="lab-btn lab-primary flex min-h-[42px] items-center gap-1.5"
                  >
                    <FlaskConical className="ico" />
                    {assayPhase === 'reacting' ? 'Reacting…' : 'Run Wet-Bench Assay'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssayPhase('idle');
                      setTestLogs([]);
                    }}
                    className="lab-btn flex min-h-[42px] items-center gap-1.5"
                  >
                    <RotateCcw className="ico" />
                    Clear Rack
                  </button>
                </div>
              </div>

              <div className="lab-main">
                {/* Left rack: Samples & Reagents */}
                <aside className="lab-palette">
                  <h4>1. Select Food Sample</h4>
                  <div className="grid gap-1.5">
                    {FOOD_SAMPLES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setSampleId(f.id);
                          setAssayPhase('idle');
                        }}
                        className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs transition ${
                          sampleId === f.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                            : 'border-[var(--line)] bg-white text-[var(--ink-2)]'
                        }`}
                      >
                        {f.name}
                      </button>
                    ))}
                  </div>

                  <h4 className="mt-3">2. Add Reagent</h4>
                  <div className="grid gap-1.5">
                    {REAGENTS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setReagentId(r.id);
                          setAssayPhase('idle');
                        }}
                        className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs transition ${
                          reagentId === r.id
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                            : 'border-[var(--line)] bg-white text-[var(--ink-2)]'
                        }`}
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                </aside>

                {/* Center Stage: Animated SVG Test Tube & Water Bath */}
                <div className="lab-canvas-wrap flex flex-col items-center justify-center gap-4 p-6">
                  <svg viewBox="0 0 260 230" className="h-56 w-auto">
                    {/* Optional water bath beaker when Benedict's heating is active */}
                    {currentReagent.requiresHeat && (
                      <g>
                        <rect
                          x={45}
                          y={88}
                          width={170}
                          height={120}
                          rx={10}
                          fill="#e0f2fe"
                          fillOpacity={0.55}
                          stroke="#38bdf8"
                          strokeWidth={2}
                        />
                        <text x={130} y={200} textAnchor="middle" fontSize="10" fill="#0369a1" fontWeight="600">
                          85 °C Water Bath
                        </text>
                      </g>
                    )}

                    {/* Test Tube Glass */}
                    <path
                      d="M 102 32 L 102 162 C 102 184, 158 184, 158 162 L 158 32"
                      fill="#ffffff"
                      stroke="#64748b"
                      strokeWidth={3}
                    />
                    <ellipse cx={130} cy={32} rx={32} ry={6} fill="#f1f5f9" stroke="#64748b" strokeWidth={2.5} />

                    {/* Solution color */}
                    {(() => {
                      const fillHex =
                        assayPhase === 'done'
                          ? isCurrentPositive
                            ? currentReagent.positiveHex
                            : currentReagent.negativeHex
                          : assayPhase === 'reacting'
                            ? currentReagent.startHex
                            : '#f8fafc';
                      return (
                        <>
                          <path
                            d="M 105 92 L 105 161 C 105 180, 155 180, 155 161 L 155 92 Z"
                            fill={fillHex}
                            opacity={assayPhase === 'idle' ? 0.45 : 0.92}
                          />
                          {/* Top Sudan III ring highlight if positive lipid */}
                          {assayPhase === 'done' && reagentId === 'sudan3' && isCurrentPositive && (
                            <rect x={105} y={88} width={50} height={14} fill="#dc2626" rx={3} />
                          )}
                        </>
                      );
                    })()}
                  </svg>

                  <div className="max-w-md rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-center">
                    {assayPhase === 'idle' && (
                      <p className="text-xs text-[var(--ink-2)]">
                        Ready: <strong>{currentSample.name}</strong> +{' '}
                        <strong>{currentReagent.name}</strong>. Press{' '}
                        <em>Run Wet-Bench Assay</em> to observe reaction.
                      </p>
                    )}
                    {assayPhase === 'reacting' && (
                      <p className="text-xs font-semibold text-[var(--accent)]">
                        Mixing reagent{currentReagent.requiresHeat ? ' & heating in 85°C bath' : ''}…
                      </p>
                    )}
                    {assayPhase === 'done' && (
                      <p className="text-xs font-semibold text-[var(--ink)]">
                        <span
                          className="mr-2 inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase text-white"
                          style={{
                            backgroundColor: isCurrentPositive ? '#059669' : '#64748b',
                          }}
                        >
                          {isCurrentPositive ? 'Positive' : 'Negative'}
                        </span>
                        {isCurrentPositive
                          ? currentReagent.positiveDesc
                          : currentReagent.negativeDesc}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right Inspector: Lab Notebook Table */}
                <aside className="lab-inspector">
                  <div className="lab-inspector-h">
                    <h4>Wet-Bench Log</h4>
                    <span className="chip-mono">{testLogs.length} runs</span>
                  </div>
                  <div className="lab-inspector-body space-y-2">
                    {testLogs.length === 0 ? (
                      <p className="text-xs text-[var(--ink-3)]">
                        Run assays on food extracts to record qualitative biochemical results here.
                      </p>
                    ) : (
                      testLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-lg border border-[var(--line)] bg-white p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-[var(--ink)]">{log.sampleName}</strong>
                            <span
                              className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                              style={{ backgroundColor: log.colorHex }}
                            >
                              {log.positive ? '+ POS' : '− NEG'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--ink-3)]">
                            {log.reagentName}
                          </p>
                          <p className="mt-1 text-[11px] text-[var(--ink-2)]">{log.resultText}</p>
                        </div>
                      ))
                    )}
                  </div>
                </aside>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   3. BIOICONS SCIENTIFIC VECTOR REFERENCE STRIP
   Inspired by duerrsimon/bioicons — pure inline SVG, 0 external network calls
   ═══════════════════════════════════════════════════════════════════════════ */

type BioIconCat = 'all' | 'organelles' | 'micro' | 'physiology' | 'lab';

interface BioIconItem {
  id: string;
  name: string;
  category: Exclude<BioIconCat, 'all'>;
  scale: string;
  note: string;
  svgInner: string;
}

const BIOICON_ITEMS: BioIconItem[] = [
  {
    id: 'mitochondrion',
    name: 'Mitochondrion',
    category: 'organelles',
    scale: '0.5–2.0 µm',
    note: 'Double-membrane organelle with folded inner cristae generating ATP via oxidative phosphorylation.',
    svgInner:
      '<ellipse cx="32" cy="32" rx="24" ry="13" fill="#fecaca" stroke="#dc2626" stroke-width="2.5"/><path d="M14 32c3-7 6 7 9 0s6 7 9 0 6 7 9 0 5 5 8 0" fill="none" stroke="#991b1b" stroke-width="2.2" stroke-linecap="round"/>',
  },
  {
    id: 'chloroplast',
    name: 'Chloroplast',
    category: 'organelles',
    scale: '4–6 µm',
    note: 'Plant & algal plastid housing stacked thylakoid grana where chlorophyll captures photons.',
    svgInner:
      '<ellipse cx="32" cy="32" rx="24" ry="14" fill="#bbf7d0" stroke="#15803d" stroke-width="2.5"/><rect x="16" y="25" width="8" height="14" rx="2" fill="#16a34a"/><rect x="28" y="23" width="8" height="18" rx="2" fill="#16a34a"/><rect x="40" y="26" width="8" height="12" rx="2" fill="#16a34a"/>',
  },
  {
    id: 'nucleus',
    name: 'Eukaryotic Nucleus',
    category: 'organelles',
    scale: '5–10 µm',
    note: 'Nuclear envelope perforated by nuclear pores surrounding chromatin and dense nucleolus.',
    svgInner:
      '<circle cx="32" cy="32" r="21" fill="#dbeafe" stroke="#2563eb" stroke-width="2.5" stroke-dasharray="10 3"/><circle cx="34" cy="30" r="7" fill="#1d4ed8"/><path d="M20 38q8-4 14 2t10-4" fill="none" stroke="#3b82f6" stroke-width="2"/>',
  },
  {
    id: 'dna',
    name: 'DNA Double Helix',
    category: 'micro',
    scale: '2 nm wide',
    note: 'Antiparallel sugar-phosphate backbones joined by A=T and G≡C hydrogen-bonded base pairs.',
    svgInner:
      '<path d="M20 10c18 10-18 22 0 32s18 12 0 12" fill="none" stroke="#2563eb" stroke-width="2.6"/><path d="M44 10c-18 10 18 22 0 32s-18 12 0 12" fill="none" stroke="#e11d48" stroke-width="2.6"/><line x1="23" y1="18" x2="41" y2="18" stroke="#64748b" stroke-width="2"/><line x1="23" y1="32" x2="41" y2="32" stroke="#64748b" stroke-width="2"/><line x1="23" y1="46" x2="41" y2="46" stroke="#64748b" stroke-width="2"/>',
  },
  {
    id: 'phage',
    name: 'Bacteriophage T4',
    category: 'micro',
    scale: '200 nm',
    note: 'Icosahedral DNA capsid head, contractile tail sheath, baseplate, and host-attaching tail fibers.',
    svgInner:
      '<polygon points="32,8 44,16 44,28 32,35 20,28 20,16" fill="#c7d2fe" stroke="#4338ca" stroke-width="2.2"/><rect x="29" y="35" width="6" height="12" fill="#6366f1"/><path d="M29 47L16 56M35 47L48 56M29 47L21 57M35 47L43 57" stroke="#4338ca" stroke-width="2" stroke-linecap="round"/>',
  },
  {
    id: 'plasmid',
    name: 'Circular Plasmid',
    category: 'micro',
    scale: '2–10 kb',
    note: 'Extrachromosomal circular bacterial DNA carrying antibiotic resistance or recombinant inserts.',
    svgInner:
      '<circle cx="32" cy="32" r="19" fill="none" stroke="#94a3b8" stroke-width="5"/><path d="M32 13a19 19 0 0 1 17 11" fill="none" stroke="#16a34a" stroke-width="6"/><path d="M32 51a19 19 0 0 1-17-11" fill="none" stroke="#ea580c" stroke-width="6"/>',
  },
  {
    id: 'antibody',
    name: 'IgG Antibody',
    category: 'physiology',
    scale: '10 nm',
    note: 'Y-shaped immunoglobulin with heavy and light chains; variable Fab tips bind specific antigens.',
    svgInner:
      '<path d="M32 54V32L16 14M32 32L48 14" fill="none" stroke="#0284c7" stroke-width="4.5" stroke-linecap="round"/><path d="M22 21L13 11M42 21L51 11" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>',
  },
  {
    id: 'neuron',
    name: 'Multipolar Neuron',
    category: 'physiology',
    scale: '100 µm soma',
    note: 'Dendritic soma integrates graded potentials before firing all-or-none myelinated axon spikes.',
    svgInner:
      '<circle cx="20" cy="32" r="9" fill="#fde047" stroke="#ca8a04" stroke-width="2.2"/><path d="M12 25L6 18M11 32H4M12 39L6 46M29 32H58" stroke="#ca8a04" stroke-width="2.4" stroke-linecap="round"/><rect x="33" y="28" width="9" height="8" rx="3" fill="#fef08a" stroke="#ca8a04" stroke-width="1.6"/><rect x="45" y="28" width="9" height="8" rx="3" fill="#fef08a" stroke="#ca8a04" stroke-width="1.6"/>',
  },
  {
    id: 'rbc',
    name: 'Erythrocyte (RBC)',
    category: 'physiology',
    scale: '7.5 µm',
    note: 'Anucleate biconcave disc packed with hemoglobin for high-efficiency O₂ / CO₂ transport.',
    svgInner:
      '<circle cx="32" cy="32" r="20" fill="#ef4444" stroke="#991b1b" stroke-width="2.2"/><ellipse cx="32" cy="32" rx="10" ry="8" fill="#fca5a5" opacity="0.65"/>',
  },
  {
    id: 'flask',
    name: 'Erlenmeyer Flask',
    category: 'lab',
    scale: '250 mL',
    note: 'Conical neck reduces evaporative loss and enables swirl mixing of culture media & buffers.',
    svgInner:
      '<path d="M26 10h12v12l14 28a4 4 0 0 1-3.6 5.8H15.6A4 4 0 0 1 12 50l14-28V10z" fill="#e0f2fe" stroke="#0284c7" stroke-width="2.3"/><path d="M17 42h30l5 8H12z" fill="#38bdf8" opacity="0.75"/>',
  },
  {
    id: 'pipette',
    name: 'Micropipette',
    category: 'lab',
    scale: '10–1000 µL',
    note: 'Air-displacement precision pipettor for dispensing microliter enzyme and PCR reagent volumes.',
    svgInner:
      '<rect x="27" y="8" width="10" height="26" rx="3" fill="#cbd5e1" stroke="#334155" stroke-width="2"/><polygon points="29,34 35,34 33,54 31,54" fill="#93c5fd" stroke="#2563eb" stroke-width="1.8"/><line x1="25" y1="8" x2="39" y2="8" stroke="#1e293b" stroke-width="3"/>',
  },
];

export const BioIconsReferenceStrip: React.FC<BioModuleProps> = ({ onToast }) => {
  const [cat, setCat] = useState<BioIconCat>('all');
  const [query, setQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string>('mitochondrion');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleIcons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BIOICON_ITEMS.filter((item) => {
      if (cat !== 'all' && item.category !== cat) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.note.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [cat, query]);

  const activeIcon = useMemo(
    () => BIOICON_ITEMS.find((i) => i.id === selectedId) || BIOICON_ITEMS[0],
    [selectedId]
  );

  const copySvg = async (item: BioIconItem) => {
    const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${item.svgInner}</svg>`;
    try {
      await navigator.clipboard?.writeText(markup);
      setCopiedId(item.id);
      onToast(`Copied ${item.name} BioIcon SVG`);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1600);
    } catch {
      onToast(`${item.name} vector selected`);
    }
  };

  return (
    <div className="frost mt-8 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
        <div>
          <p className="kicker">Open-Science Vector Atlas · BioIcons Library</p>
          <h3 className="mt-1 font-[var(--serif)] text-xl font-semibold text-[var(--ink)]">
            Scientific BioIcons &amp; Scale Reference
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-3)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter BioIcons…"
              aria-label="Filter BioIcons"
              className="min-h-[38px] rounded-lg border border-[var(--line-2)] bg-white pl-8 pr-3 text-xs text-[var(--ink)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="seg" role="group" aria-label="BioIcons categories">
            {[
              { id: 'all' as const, label: 'All' },
              { id: 'organelles' as const, label: 'Organelles' },
              { id: 'micro' as const, label: 'Micro & DNA' },
              { id: 'physiology' as const, label: 'Physiology' },
              { id: 'lab' as const, label: 'Wet Lab' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={cat === c.id ? 'is-on' : ''}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
        {visibleIcons.map((item) => {
          const isSelected = item.id === activeIcon.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`flex min-h-[92px] flex-col items-center justify-center rounded-xl border p-2.5 text-center transition ${
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--line)] bg-white hover:border-[var(--line-2)]'
              }`}
            >
              <svg
                viewBox="0 0 64 64"
                className="h-11 w-11"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: item.svgInner }}
              />
              <span className="mt-1.5 text-[11px] font-semibold leading-tight text-[var(--ink)]">
                {item.name}
              </span>
              <span className="font-mono text-[9.5px] text-[var(--ink-3)]">{item.scale}</span>
            </button>
          );
        })}
      </div>

      {/* Selected BioIcon Card */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <svg
            viewBox="0 0 64 64"
            className="h-12 w-12 shrink-0"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: activeIcon.svgInner }}
          />
          <div>
            <div className="flex items-center gap-2">
              <strong className="text-sm text-[var(--ink)]">{activeIcon.name}</strong>
              <span className="chip-mono">{activeIcon.scale}</span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--ink-2)]">{activeIcon.note}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => copySvg(activeIcon)}
          className="btn btn--sm min-h-[40px] gap-1.5"
        >
          {copiedId === activeIcon.id ? <Check className="ico" /> : <Copy className="ico" />}
          <span>{copiedId === activeIcon.id ? 'SVG Copied' : 'Copy SVG'}</span>
        </button>
      </div>
    </div>
  );
};
