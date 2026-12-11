import React, { useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import type { RouteEntry } from '../types';
import {
  buildSubjectStub,
  exportObservationCsv,
  LAB_I18N,
  saveLabToPracticalRecords,
  type LabLocale,
} from '../utils/newLabsShared';
import {
  LabLocaleSwitcher,
  ObservationTableCard,
  VerifyResultCard,
  VivaAndNoviCard,
} from '../components/NewLabSharedUi';
import {
  ENRICHED_ELEMENTS,
  FUNCTIONAL_PRIORITY,
  IUPAC_CHALLENGES,
  MOLECULE_LIBRARY,
  ORGANIC_VIVA,
} from '../utils/organicChemData';
import { Molecule3DViewer, type MoleculeStyle } from '../components/Molecule3DViewer';
import { OrganicMechanismBench } from '../components/OrganicMechanismBench';
import { CarbonCompoundBuilder2D } from '../components/CarbonCompoundBuilder2D';
import { PeriodicTableUpgraded, type TrendKind } from '../components/PeriodicTableUpgraded';
import {
  BUILDER_CHALLENGES,
  type CompoundAnalysis,
} from '../utils/carbonpyEngine';

type ChemTab = 'builder' | 'periodic' | 'molecules' | 'mechanisms' | 'nomenclature';

interface OrganicChemLabScreenProps {
  onNavigate?: (route: RouteEntry) => void;
  onToast: (msg: string) => void;
}

export const OrganicChemLabScreen: React.FC<OrganicChemLabScreenProps> = ({
  onNavigate,
  onToast,
}) => {
  const [locale, setLocale] = useState<LabLocale>('en');
  const [activeTab, setActiveTab] = useState<ChemTab>('builder');
  const [builderAnalysis, setBuilderAnalysis] = useState<CompoundAnalysis | null>(null);
  const [challengeIdx, setChallengeIdx] = useState<number>(0);
  const [challengeFeedback, setChallengeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Periodic table state (synced with PeriodicTableUpgraded)
  const [selectedZ, setSelectedZ] = useState<number>(8);
  const [compareZ, setCompareZ] = useState<number>(7);
  const [periodicMeta, setPeriodicMeta] = useState<{ trend: TrendKind; label: string }>({
    trend: 'en',
    label: '3.44',
  });

  // 3D Molecules state
  const [molId, setMolId] = useState<string>('ch4');
  const [molStyle, setMolStyle] = useState<MoleculeStyle>('ballstick');
  const [showLonePairs, setShowLonePairs] = useState<boolean>(true);
  const [showDipole, setShowDipole] = useState<boolean>(true);
  const [showAngles, setShowAngles] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [compareMolId, setCompareMolId] = useState<string | null>(null);

  // Mechanisms note
  const [mechStatusNote, setMechStatusNote] = useState<string>('SN2 Nucleophilic Substitution');

  // Nomenclature state
  const [iupacIdx, setIupacIdx] = useState<number>(0);
  const [showNumbering, setShowNumbering] = useState<boolean>(true);
  const [showGroupTable, setShowGroupTable] = useState<boolean>(false);

  // Shared Observation Table + Verify
  const [rows, setRows] = useState<string[][]>([]);
  const [verifyInput, setVerifyInput] = useState<string>('');
  const [verifyFeedback, setVerifyFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [savingPractical, setSavingPractical] = useState<boolean>(false);

  const selectedEl = useMemo(
    () => ENRICHED_ELEMENTS.find((e) => e.z === selectedZ) || ENRICHED_ELEMENTS[7],
    [selectedZ]
  );
  const compareEl = useMemo(
    () => ENRICHED_ELEMENTS.find((e) => e.z === compareZ) || ENRICHED_ELEMENTS[6],
    [compareZ]
  );
  const activeMol = useMemo(
    () => MOLECULE_LIBRARY.find((m) => m.id === molId) || MOLECULE_LIBRARY[0],
    [molId]
  );
  const compareMol = useMemo(
    () => (compareMolId ? MOLECULE_LIBRARY.find((m) => m.id === compareMolId) || null : null),
    [compareMolId]
  );
  const activeIupac = IUPAC_CHALLENGES[iupacIdx % IUPAC_CHALLENGES.length];

  const handleRecord = () => {
    let nextRow: string[] = [];
    if (activeTab === 'builder') {
      if (!builderAnalysis) return;
      nextRow = [
        builderAnalysis.iupacName,
        builderAnalysis.molecularFormula,
        builderAnalysis.carbonpyUnicode || '—',
        builderAnalysis.needs3D ? builderAnalysis.tags3D[0] || '3D Active' : '2D Planar',
      ];
    } else if (activeTab === 'periodic') {
      nextRow = [
        `${selectedEl.sym} (Z=${selectedEl.z})`,
        `P${selectedEl.period}/G${selectedEl.group}`,
        selectedEl.en ? selectedEl.en.toFixed(2) : '—',
        periodicMeta.label,
      ];
    } else if (activeTab === 'molecules') {
      nextRow = [
        activeMol.formula,
        activeMol.hybridisation,
        activeMol.geometry,
        `${activeMol.bondAngle} · ${activeMol.dipoleDebye} D`,
      ];
    } else if (activeTab === 'mechanisms') {
      nextRow = [mechStatusNote.split(':')[0], 'Curly Arrow', 'Step Logged', 'NCERT'];
    } else {
      nextRow = [
        activeIupac.formula,
        activeIupac.funcGroup,
        `C${activeIupac.chainLen}`,
        activeIupac.iupac,
      ];
    }
    setRows((prev) => [...prev, nextRow]);
    onToast('Entry added to Observation Table');
  };

  const tableHeaders = useMemo(() => {
    if (activeTab === 'builder') return ['IUPAC Name', 'Formula', 'carbonpy', '3D Trigger'];
    if (activeTab === 'periodic') return ['Element', 'Pos', 'EN', 'Trend Value'];
    if (activeTab === 'molecules') return ['Formula', 'Hybrid', 'Shape', 'Angle / μ'];
    if (activeTab === 'mechanisms') return ['Mechanism', 'Type', 'Stage', 'Ref'];
    return ['Formula', 'Group', 'Chain', 'IUPAC Name'];
  }, [activeTab]);

  const handleCheckVerify = () => {
    const raw = verifyInput.trim();
    if (!raw) return;

    if (activeTab === 'periodic') {
      const norm = raw.toLowerCase();
      const ok = norm === 'n' || norm === 'nitrogen';
      setVerifyFeedback({
        ok,
        msg: ok
          ? 'Correct! Nitrogen (EN = 3.04, smaller atomic radius in Period 2) > Phosphorus (EN = 2.19).'
          : 'Not quite — Electronegativity decreases down Group 15 (N = 3.04 vs P = 2.19). Try symbol N.',
      });
      return;
    }

    if (activeTab === 'molecules') {
      const expected = parseFloat(activeMol.bondAngle);
      const val = parseFloat(raw);
      if (!Number.isFinite(val)) {
        setVerifyFeedback({ ok: false, msg: `Enter the bond angle in degrees (e.g. ${expected}).` });
        return;
      }
      const ok = Math.abs(val - expected) <= 2.0;
      setVerifyFeedback({
        ok,
        msg: ok
          ? `Verified! ${activeMol.formula} (${activeMol.geometry}) has bond angle ${activeMol.bondAngle}.`
          : `Expected ~${activeMol.bondAngle} for ${activeMol.hybridisation} (${activeMol.bp} BP, ${activeMol.lp} LP).`,
      });
      return;
    }

    if (activeTab === 'nomenclature') {
      const norm = raw.toLowerCase().replace(/\s+/g, ' ');
      const ok = activeIupac.aliases.some((a) => a.toLowerCase() === norm);
      setVerifyFeedback({
        ok,
        msg: ok
          ? `Spot on! IUPAC Name: ${activeIupac.iupac}`
          : `Check locant numbering (${activeIupac.hint}). Expected: ${activeIupac.iupac}`,
      });
      return;
    }

    const ok = raw.toLowerCase().includes('inversion') || raw.toLowerCase().includes('backside') || raw.toLowerCase().includes('carbocation');
    setVerifyFeedback({
      ok,
      msg: ok
        ? 'Verified! Key stereochemical / kinetic factor identified.'
        : 'Hint: Mention Walden inversion / backside attack (SN2) or planar carbocation (SN1).',
    });
  };

  const activeChallenge = BUILDER_CHALLENGES[challengeIdx % BUILDER_CHALLENGES.length];

  const handleCheckBuilderChallenge = () => {
    if (!builderAnalysis) return;
    if (!builderAnalysis.valid) {
      setChallengeFeedback({
        ok: false,
        msg: builderAnalysis.disconnected
          ? 'Compound has disconnected atoms — link them before checking.'
          : builderAnalysis.valencyErrors[0]?.message || 'Fix valency errors first.',
      });
      return;
    }
    if (activeChallenge.requireChiral) {
      const ok = builderAnalysis.chiralAtomIds.length > 0;
      setChallengeFeedback({
        ok,
        msg: ok
          ? `Verified! ${builderAnalysis.iupacName} contains ${builderAnalysis.chiralAtomIds.length} chiral stereocenter(s) — open 3D View to inspect!`
          : `Built ${builderAnalysis.iupacName} has no chiral carbon yet. Attach 4 DIFFERENT groups to one sp³ Carbon.`,
      });
      return;
    }
    const nameLower = builderAnalysis.iupacName.toLowerCase();
    const altLowers = builderAnalysis.altNames.map((n) => n.toLowerCase());
    const nameMatches = activeChallenge.targetNameMatch.some(
      (t) => t === nameLower || altLowers.includes(t)
    );
    const formulaMatches =
      !activeChallenge.targetFormula || builderAnalysis.molecularFormula === activeChallenge.targetFormula;
    const ok = nameMatches || (formulaMatches && activeChallenge.targetNameMatch.length === 0);
    setChallengeFeedback({
      ok,
      msg: ok
        ? `Verified! Built ${builderAnalysis.iupacName} (${builderAnalysis.molecularFormula}).`
        : `Currently built: ${builderAnalysis.iupacName} (${builderAnalysis.molecularFormula}). Hint: ${activeChallenge.hint}`,
    });
  };

  const handleSavePractical = async () => {
    setSavingPractical(true);
    try {
      await saveLabToPracticalRecords({
        subjectId: 'che',
        title: `Organic & Periodic Lab (${activeTab}): ${
          activeTab === 'builder'
            ? builderAnalysis?.iupacName || 'Carbon Compound'
            : activeTab === 'molecules'
            ? activeMol.name
            : selectedEl.name
        }`,
        aim: 'To construct carbon compounds from base bonds in 2D, inspect 3D VSEPR/chiral geometries, and verify IUPAC nomenclature.',
        apparatus: '2D Bond Compound Builder (carbonpy), 118-Element Trend Grid, Three.js 3D Molecule Viewer',
        theory: 'Carbon exhibits tetravalency and catenation forming single, double, triple bonds, chains, and rings; sp³ geometry requires 3D space.',
        procedure: '1. Construct carbon skeleton with bonds.\n2. Inspect IUPAC numbering & valency.\n3. Open 3D View for tetrahedral/chiral centers and log results.',
        headers: tableHeaders,
        rows,
        calculations:
          activeTab === 'builder' && builderAnalysis
            ? `Built: ${builderAnalysis.iupacName} (${builderAnalysis.molecularFormula}) · Mass ${builderAnalysis.molarMass} g/mol · DBE=${builderAnalysis.dbe}`
            : `Selected: ${selectedEl.sym} (EN=${selectedEl.en ?? '—'}) · Molecule: ${activeMol.formula} (${activeMol.bondAngle})`,
        result: `${rows.length} structured observations saved.`,
        precautions: 'Ensure every carbon satisfies tetravalency (4 bonds total) and apply lowest locant priority.',
      });
      onToast(LAB_I18N[locale].savedPracticalMsg);
    } finally {
      setSavingPractical(false);
    }
  };

  const handleAskNovi = () => {
    if (!onNavigate) return;
    const topic =
      activeTab === 'builder'
        ? `Carbon compound ${builderAnalysis?.iupacName || 'structure'} (${builderAnalysis?.molecularFormula || ''}, syntax ${builderAnalysis?.carbonpySyntax || ''}) — bonding, hybridisation (${builderAnalysis?.hybridSummary || ''}), and 3D geometry`
        : activeTab === 'periodic'
        ? `Periodic trend (${periodicMeta.trend}) comparing ${selectedEl.name} (${selectedEl.sym}) and ${compareEl.name}`
        : activeTab === 'molecules'
        ? `3D shape, hybridisation (${activeMol.hybridisation}), bond angle (${activeMol.bondAngle}), and dipole (${activeMol.dipoleDebye} D) of ${activeMol.name} (${activeMol.formula})`
        : activeTab === 'mechanisms'
        ? mechStatusNote
        : `IUPAC naming rules for ${activeIupac.formula} (${activeIupac.iupac})`;
    onNavigate({
      name: 'ai',
      title: 'Novi AI',
      subject: buildSubjectStub('che'),
      initialPrompt: `Explain clearly for NCERT Class 11–12 Chemistry: ${topic}. Include 1 board-exam viva question.`,
    });
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[var(--mute)]">
          <span className="font-mono font-bold text-[var(--or)]">Lab 02</span>
          <span className="mx-1.5">·</span>
          <span>Class 11–12</span>
          <span className="mx-1.5">·</span>
          <span>Structure &amp; Periodicity</span>
        </div>
        <LabLocaleSwitcher locale={locale} onChange={setLocale} />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--ink)]">
            Periodic Trends &amp; 3D Organic Chemistry Workbench
          </h1>
          <p className="mt-0.5 text-sm text-[var(--mute)]">
            Explore all 118 elements by periodic trend, rotate 3D molecules with lone pairs &amp; dipoles, and step through curly-arrow mechanisms.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--ink)]">
          EN ↑ across Period · ↓ down Group · VSEPR (lp–lp &gt; lp–bp &gt; bp–bp)
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'builder', label: 'Compound Builder (2D / 3D)' },
            { id: 'periodic', label: 'Periodic Table' },
            { id: 'molecules', label: '3D Molecules' },
            { id: 'mechanisms', label: 'Reaction Mechanisms' },
            { id: 'nomenclature', label: 'Nomenclature' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setActiveTab(tab.id);
              setVerifyFeedback(null);
            }}
            className={`min-h-[40px] rounded-full px-4 text-xs font-semibold transition whitespace-nowrap ${
              activeTab === tab.id ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid gap-4 lg:grid-cols-[1.22fr_1fr]">
        {/* LEFT STAGE */}
        <div className="chem-stage flex flex-col justify-between gap-4 p-5">
          {activeTab === 'builder' && (
            <CarbonCompoundBuilder2D
              onAnalysisChange={(nextAnalysis) => setBuilderAnalysis(nextAnalysis)}
            />
          )}

          {activeTab === 'periodic' && (
            <PeriodicTableUpgraded
              locale={locale}
              selectedZ={selectedZ}
              compareZ={compareZ}
              onSelectZ={setSelectedZ}
              onCompareZ={setCompareZ}
              onTrendMetaChange={setPeriodicMeta}
            />
          )}

          {activeTab === 'molecules' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={molId}
                  onChange={(e) => setMolId(e.target.value)}
                  className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
                >
                  {MOLECULE_LIBRARY.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.formula} · {m.name} ({m.geometry})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setCompareMolId((prev) =>
                      prev ? null : MOLECULE_LIBRARY.find((m) => m.id !== molId)?.id || 'nh3'
                    )
                  }
                  className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold ${
                    compareMolId ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  {compareMolId ? 'Close Compare' : 'Compare 2'}
                </button>
              </div>

              <Molecule3DViewer
                molecule={activeMol}
                styleMode={molStyle}
                showLonePairs={showLonePairs}
                showDipole={showDipole}
                showAngles={showAngles}
                autoRotate={autoRotate}
              />

              {/* VSEPR quick filter chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] font-semibold text-[var(--mute)]">VSEPR:</span>
                {[
                  { label: 'Linear sp (CO₂)', id: 'co2' },
                  { label: 'Trig Planar sp² (BF₃)', id: 'bf3' },
                  { label: 'Tetrahedral sp³ (CH₄)', id: 'ch4' },
                  { label: 'Pyramidal 1 LP (NH₃)', id: 'nh3' },
                  { label: 'Bent 2 LP (H₂O)', id: 'h2o' },
                  { label: 'Trig Bipyr sp³d (PCl₅)', id: 'pcl5' },
                  { label: 'Octahedral sp³d² (SF₆)', id: 'sf6' },
                ].map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setMolId(chip.id)}
                    className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold ${
                      molId === chip.id ? 'slate-btn-inv' : 'chem-stage-btn'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {compareMol && (
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-2.5 font-mono text-[11px]">
                  <div>
                    <div className="font-bold text-[var(--or)]">A: {activeMol.formula} ({activeMol.name})</div>
                    <div>{activeMol.hybridisation} · {activeMol.geometry}</div>
                    <div>Angle: {activeMol.bondAngle} · μ = {activeMol.dipoleDebye} D</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sky-600">B: {compareMol.formula}</span>
                      <select
                        value={compareMol.id}
                        onChange={(e) => setCompareMolId(e.target.value)}
                        className="rounded border border-[var(--line)] bg-[var(--bg)] px-1 text-[10px]"
                      >
                        {MOLECULE_LIBRARY.map((m) => (
                          <option key={m.id} value={m.id}>{m.formula}</option>
                        ))}
                      </select>
                    </div>
                    <div>{compareMol.hybridisation} · {compareMol.geometry}</div>
                    <div>Angle: {compareMol.bondAngle} · μ = {compareMol.dipoleDebye} D</div>
                  </div>
                </div>
              )}

              <div className="chem-lcd p-3 text-center">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  {activeMol.name.toUpperCase()} · {activeMol.bp} BP + {activeMol.lp} LP
                </div>
                <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400">
                  {activeMol.geometry} ({activeMol.bondAngle})
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-300">
                  Hybridisation: {activeMol.hybridisation} · Net Dipole μ = {activeMol.dipoleDebye.toFixed(2)} D
                </div>
              </div>

              <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
                <button
                  type="button"
                  onClick={() => setMolStyle(molStyle === 'ballstick' ? 'spacefill' : 'ballstick')}
                  className="slate-btn-inv min-h-[40px] rounded-xl px-3.5 text-xs font-semibold"
                >
                  {molStyle === 'ballstick' ? 'Ball & Stick' : 'Space-Fill'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowLonePairs((v) => !v)}
                  className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                    showLonePairs ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  Lone Pairs
                </button>
                <button
                  type="button"
                  onClick={() => setShowDipole((v) => !v)}
                  className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                    showDipole ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  Dipole Arrow
                </button>
                <button
                  type="button"
                  onClick={() => setShowAngles((v) => !v)}
                  className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                    showAngles ? 'slate-btn-or' : 'chem-stage-btn'
                  }`}
                >
                  Atom Labels
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  className={`min-h-[40px] rounded-xl px-3 font-mono text-xs font-semibold ${
                    autoRotate ? 'slate-btn-inv' : 'chem-stage-btn'
                  }`}
                >
                  {autoRotate ? 'Stop Spin' : 'Auto-Rotate'}
                </button>
              </div>
            </>
          )}

          {activeTab === 'mechanisms' && (
            <>
              <OrganicMechanismBench onSelectNote={setMechStatusNote} />
              <div className="chem-lcd p-3 text-center">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  ACTIVE MECHANISM
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-amber-400">
                  {mechStatusNote}
                </div>
              </div>
            </>
          )}

          {activeTab === 'nomenclature' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[var(--or)]">
                  Compound #{iupacIdx + 1} of {IUPAC_CHALLENGES.length} · {activeIupac.funcGroup}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowNumbering((v) => !v)}
                    className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${
                      showNumbering ? 'slate-btn-inv' : 'chem-stage-btn'
                    }`}
                  >
                    Chain Numbering
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIupacIdx((i) => (i + 1) % IUPAC_CHALLENGES.length);
                      setVerifyInput('');
                      setVerifyFeedback(null);
                    }}
                    className="slate-btn-or flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Next Compound
                  </button>
                </div>
              </div>

              {/* 2D Skeletal / Structural SVG */}
              <svg
                viewBox="0 0 360 165"
                className="w-full select-none rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)]"
              >
                {activeIupac.edges.map(([a, b, order], idx) => {
                  const p1 = activeIupac.nodes[a];
                  const p2 = activeIupac.nodes[b];
                  return (
                    <g key={idx}>
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="var(--chem-stage-ink)"
                        strokeWidth={order === 1 ? 2.6 : 2}
                      />
                      {order >= 2 && (
                        <line
                          x1={p1.x}
                          y1={p1.y + 5}
                          x2={p2.x}
                          y2={p2.y + 5}
                          stroke="#ff6b1a"
                          strokeWidth={2}
                        />
                      )}
                      {order === 3 && (
                        <line
                          x1={p1.x}
                          y1={p1.y - 5}
                          x2={p2.x}
                          y2={p2.y - 5}
                          stroke="#ff6b1a"
                          strokeWidth={2}
                        />
                      )}
                    </g>
                  );
                })}
                {activeIupac.nodes.map((n, idx) => (
                  <g key={idx}>
                    <rect
                      x={n.x - 18}
                      y={n.y - 12}
                      width="36"
                      height="24"
                      rx="7"
                      fill="var(--card)"
                      stroke="var(--line)"
                    />
                    <text
                      x={n.x}
                      y={n.y + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="var(--chem-stage-ink)"
                    >
                      {n.label}
                    </text>
                    {showNumbering && n.num && (
                      <text
                        x={n.x}
                        y={n.y - 16}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill="#ff6b1a"
                      >
                        C{n.num}
                      </text>
                    )}
                  </g>
                ))}
              </svg>

              <button
                type="button"
                onClick={() => setShowGroupTable((v) => !v)}
                className="chem-stage-btn min-h-[38px] rounded-xl px-3 text-xs font-semibold"
              >
                {showGroupTable ? 'Hide Priority Table' : 'Show IUPAC Priority Order Table'}
              </button>

              {showGroupTable && (
                <div className="overflow-x-auto rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-2.5">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead>
                      <tr className="border-b border-[var(--line)] text-[var(--mute)]">
                        <th className="py-1">Priority Group</th>
                        <th className="py-1">Formula</th>
                        <th className="py-1">Prefix</th>
                        <th className="py-1">Suffix</th>
                      </tr>
                    </thead>
                    <tbody>
                      {FUNCTIONAL_PRIORITY.map((fg) => (
                        <tr key={fg.group} className="border-b border-[var(--line)]/50">
                          <td className="py-1 font-bold">{fg.group}</td>
                          <td className="py-1">{fg.formula}</td>
                          <td className="py-1 text-[var(--mute)]">{fg.prefix}</td>
                          <td className="py-1 font-bold text-[var(--or)]">{fg.suffix}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="chem-lcd p-3 text-center">
                <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                  CONDENSED FORMULA
                </div>
                <div className="mt-0.5 font-mono text-xl font-bold text-amber-400">
                  {activeIupac.formula}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-300">
                  Longest chain = {activeIupac.chainLen} carbons · Verify IUPAC name on right →
                </div>
              </div>
            </>
          )}
        </div>

        {/* RIGHT PANEL */}
        <div className="flex flex-col gap-4">
          <ObservationTableCard
            locale={locale}
            note="Record periodic trends, 3D geometries, mechanisms, or IUPAC names."
            headers={tableHeaders}
            rows={rows}
            onRecord={handleRecord}
            onUndo={() => setRows((prev) => prev.slice(0, -1))}
            onClear={() => setRows([])}
            onExportCsv={() => exportObservationCsv(`organic-chem-${activeTab}.csv`, tableHeaders, rows)}
            onSavePractical={handleSavePractical}
            savingPractical={savingPractical}
          />

          {activeTab === 'builder' ? (
            <div className="slate-card flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--or)]">
                    Build Challenge {(challengeIdx % BUILDER_CHALLENGES.length) + 1}/{BUILDER_CHALLENGES.length}
                  </span>
                  <h3 className="text-sm font-bold text-[var(--ink)]">{activeChallenge.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setChallengeIdx((i) => (i + 1) % BUILDER_CHALLENGES.length);
                    setChallengeFeedback(null);
                  }}
                  className="slate-btn flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <Shuffle className="h-3.5 w-3.5 text-[var(--or)]" />
                  Next
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[var(--mute)]">{activeChallenge.prompt}</p>
              <div className="slate-subcard px-3 py-2 font-mono text-[11px] text-[var(--ink)]">
                Target: <span className="font-bold text-[var(--or)]">{activeChallenge.targetFormula || 'Any Chiral Carbon'}</span> · Built now:{' '}
                <span className="font-bold">{builderAnalysis?.iupacName || '—'}</span>
              </div>
              <button
                type="button"
                onClick={handleCheckBuilderChallenge}
                className="slate-btn-or min-h-[40px] w-full rounded-xl px-4 text-xs font-semibold"
              >
                Check My Built Structure
              </button>
              {challengeFeedback && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    challengeFeedback.ok
                      ? 'border-emerald-600/30 bg-emerald-500/10 text-[var(--ok)]'
                      : 'border-red-600/30 bg-[var(--danger-bg)] text-[var(--danger)]'
                  }`}
                >
                  {challengeFeedback.msg}
                </div>
              )}
            </div>
          ) : (
            <VerifyResultCard
              locale={locale}
              title={
                activeTab === 'periodic'
                  ? 'Predict: Which has higher EN, N or P?'
                  : activeTab === 'molecules'
                  ? `Verify Bond Angle of ${activeMol.formula}`
                  : activeTab === 'nomenclature'
                  ? 'Verify IUPAC Name of Structure'
                  : 'Check Mechanism Concept'
              }
              placeholder={
                activeTab === 'periodic'
                  ? 'Type element symbol (e.g. N)'
                  : activeTab === 'molecules'
                  ? 'Enter bond angle (°)'
                  : activeTab === 'nomenclature'
                  ? 'Type full IUPAC name...'
                  : 'Key term (e.g. inversion / carbocation)'
              }
              unit={activeTab === 'molecules' ? '°' : undefined}
              formulaHint={
                activeTab === 'periodic'
                  ? 'Electronegativity decreases down Group 15 as atomic radius increases.'
                  : activeTab === 'molecules'
                  ? `${activeMol.hybridisation} with ${activeMol.bp} bond pairs & ${activeMol.lp} lone pairs.`
                  : activeTab === 'nomenclature'
                  ? activeIupac.hint
                  : 'SN2 = 1-step Walden inversion; SN1 = 2-step planar carbocation.'
              }
              value={verifyInput}
              onChange={setVerifyInput}
              onCheck={handleCheckVerify}
              feedback={verifyFeedback}
            />
          )}

          <VivaAndNoviCard
            locale={locale}
            vivaItems={ORGANIC_VIVA[activeTab]}
            onAskNovi={handleAskNovi}
          />
        </div>
      </div>
    </div>
  );
};
