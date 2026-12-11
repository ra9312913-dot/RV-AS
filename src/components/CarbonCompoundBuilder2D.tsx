import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Eraser,
  Hash,
  Link2,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  Undo2,
  Wand2,
} from 'lucide-react';
import {
  analyzeChemGraph,
  autoLayoutGraph2D,
  buildPresetGraph,
  ELEMENT_VALENCE,
  getAtomBonds,
  getBondNeighbor,
  getExplicitBondSum,
  graphToMolecule3D,
  nextGraphId,
  parseCarbonPyString,
  toSubscript,
  type BuilderElement,
  type ChemGraph,
  type CompoundAnalysis,
  type GraphAtom,
} from '../utils/carbonpyEngine';
import { Molecule3DViewer, type MoleculeStyle } from './Molecule3DViewer';

type ToolMode =
  | 'interact'
  | 'add-C'
  | 'add-H'
  | 'add-O'
  | 'add-N'
  | 'add-Cl'
  | 'add-Br'
  | 'add-F'
  | 'link'
  | 'erase';

type View2DStyle = 'condensed' | 'lewis' | 'skeletal';

interface CarbonCompoundBuilder2DProps {
  onAnalysisChange?: (analysis: CompoundAnalysis, graph: ChemGraph) => void;
}

const SVG_W = 580;
const SVG_H = 310;

const PRESET_OPTIONS = [
  { id: 'methane', label: 'Base Carbon · Methane (CH₄)' },
  { id: 'ethane', label: 'Ethane (CH₃—CH₃)' },
  { id: 'ethene', label: 'Ethene (CH₂=CH₂)' },
  { id: 'ethyne', label: 'Ethyne (CH≡CH)' },
  { id: 'but2yne', label: 'But-2-yne (CH₃—C≡C—CH₃)' },
  { id: 'but1en3yne', label: 'carbonpy: But-1-en-3-yne (CH₂=CH—C≡CH)' },
  { id: 'hexatriene', label: 'Hexa-1,3,5-triene (Conjugated)' },
  { id: 'octatrienediyne', label: 'carbonpy: Octa-1,2,3-trien-5,7-diyne' },
  { id: 'isobutane', label: '2-Methylpropane (Branched)' },
  { id: 'ethanol', label: 'Ethanol (CH₃—CH₂—OH)' },
  { id: 'acetone', label: 'Propanone / Acetone (CH₃—CO—CH₃)' },
  { id: 'acetic', label: 'Ethanoic Acid (CH₃—COOH)' },
  { id: 'lactic', label: 'Lactic Acid (3D Chiral Center ★)' },
  { id: 'chlorobutane', label: '2-Chlorobutane (3D Chiral Center ★)' },
  { id: 'benzene', label: 'Benzene (C₆H₆ Aromatic Ring)' },
  { id: 'cyclohexane', label: 'Cyclohexane (C₆H₁₂ 3D Ring Pucker)' },
] as const;

const ATOM_VISUAL: Record<BuilderElement, { fill: string; stroke: string; text: string }> = {
  C: { fill: '#1e293b', stroke: '#475569', text: '#ffffff' },
  H: { fill: '#f8fafc', stroke: '#94a3b8', text: '#0f172a' },
  O: { fill: '#dc2626', stroke: '#991b1b', text: '#ffffff' },
  N: { fill: '#2563eb', stroke: '#1d4ed8', text: '#ffffff' },
  Cl: { fill: '#16a34a', stroke: '#15803d', text: '#ffffff' },
  Br: { fill: '#9a3412', stroke: '#7c2d12', text: '#ffffff' },
  F: { fill: '#65a30d', stroke: '#4d7c0f', text: '#ffffff' },
  I: { fill: '#7e22ce', stroke: '#6b21a8', text: '#ffffff' },
};

function findOpenSproutPosition(
  graph: ChemGraph,
  parent: GraphAtom,
  el: BuilderElement
): { x: number; y: number } {
  const dist = el === 'H' ? 46 : 66;
  const atomMap = new Map(graph.atoms.map((a) => [a.id, a]));
  const occupied = getAtomBonds(graph, parent.id)
    .map((b) => atomMap.get(getBondNeighbor(b, parent.id)))
    .filter((a): a is GraphAtom => Boolean(a))
    .map((a) => Math.atan2(a.y - parent.y, a.x - parent.x));

  const candidates = [
    0,
    -Math.PI / 6,
    Math.PI / 6,
    -Math.PI / 2,
    Math.PI / 2,
    (5 * Math.PI) / 6,
    (-5 * Math.PI) / 6,
    Math.PI,
    -Math.PI / 3,
    Math.PI / 3,
    (2 * Math.PI) / 3,
    (-2 * Math.PI) / 3,
  ];

  let bestAng = 0;
  let bestScore = -Infinity;
  for (const ang of candidates) {
    const cx = Math.max(36, Math.min(SVG_W - 36, parent.x + Math.cos(ang) * dist));
    const cy = Math.max(36, Math.min(SVG_H - 36, parent.y + Math.sin(ang) * dist));
    let minAngGap = Math.PI;
    for (const occ of occupied) {
      let diff = Math.abs(ang - occ);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff < minAngGap) minAngGap = diff;
    }
    let minAtomDist = 120;
    for (const other of graph.atoms) {
      if (other.id === parent.id) continue;
      const d = Math.hypot(other.x - cx, other.y - cy);
      if (d < minAtomDist) minAtomDist = d;
    }
    const edgePenalty =
      cx <= 42 || cx >= SVG_W - 42 || cy <= 42 || cy >= SVG_H - 42 ? -40 : 0;
    const score = minAngGap * 35 + Math.min(minAtomDist, 72) + edgePenalty;
    if (score > bestScore) {
      bestScore = score;
      bestAng = ang;
    }
  }

  return {
    x: Math.round(Math.max(36, Math.min(SVG_W - 36, parent.x + Math.cos(bestAng) * dist))),
    y: Math.round(Math.max(36, Math.min(SVG_H - 36, parent.y + Math.sin(bestAng) * dist))),
  };
}

export const CarbonCompoundBuilder2D: React.FC<CarbonCompoundBuilder2DProps> = ({
  onAnalysisChange,
}) => {
  const [presetId, setPresetId] = useState<string>('but1en3yne');
  const [graph, setGraph] = useState<ChemGraph>(() => buildPresetGraph('but1en3yne'));
  const [history, setHistory] = useState<ChemGraph[]>([]);
  const [tool, setTool] = useState<ToolMode>('interact');
  const [view2D, setView2D] = useState<View2DStyle>('condensed');
  const [autoH, setAutoH] = useState<boolean>(true);
  const [showNumbering, setShowNumbering] = useState<boolean>(true);
  const [selectedAtomId, setSelectedAtomId] = useState<string | null>(null);
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const [syntaxInput, setSyntaxInput] = useState<string>('CH~C-CH=CH2');
  const [parseError, setParseError] = useState<string | null>(null);

  // Contextual 3D viewer state
  const [show3D, setShow3D] = useState<boolean>(false);
  const [molStyle3D, setMolStyle3D] = useState<MoleculeStyle>('ballstick');
  const [showLonePairs3D, setShowLonePairs3D] = useState<boolean>(true);
  const [showDipole3D, setShowDipole3D] = useState<boolean>(true);
  const [showLabels3D, setShowLabels3D] = useState<boolean>(true);
  const [autoRotate3D, setAutoRotate3D] = useState<boolean>(false);

  // Dragging state
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragStateRef = useRef<{
    atomId: string;
    moved: boolean;
    startX: number;
    startY: number;
  } | null>(null);

  const analysis = useMemo(() => analyzeChemGraph(graph, autoH), [graph, autoH]);
  const molecule3D = useMemo(
    () => (show3D ? graphToMolecule3D(graph, analysis) : null),
    [show3D, graph, analysis]
  );

  useEffect(() => {
    if (analysis.carbonpySyntax && !parseError) {
      setSyntaxInput(analysis.carbonpySyntax);
    }
  }, [analysis.carbonpySyntax, parseError]);

  useEffect(() => {
    onAnalysisChange?.(analysis, graph);
  }, [analysis, graph, onAnalysisChange]);

  const commitGraph = (next: ChemGraph) => {
    setHistory((prev) => [...prev.slice(-24), graph]);
    setGraph(next);
    setParseError(null);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setGraph(prev);
    setLinkSourceId(null);
    setParseError(null);
  };

  const handleSelectPreset = (id: string) => {
    setPresetId(id);
    const next = buildPresetGraph(id);
    commitGraph(next);
    setSelectedAtomId(next.atoms[0]?.id || null);
    setLinkSourceId(null);
  };

  const handleStartFromSingleCarbon = () => {
    const base: ChemGraph = {
      atoms: [{ id: nextGraphId('c'), el: 'C', x: Math.round(SVG_W / 2), y: Math.round(SVG_H / 2) }],
      bonds: [],
    };
    commitGraph(base);
    setSelectedAtomId(base.atoms[0].id);
    setLinkSourceId(null);
    setTool('add-C');
  };

  const handleTidy2D = () => {
    commitGraph(autoLayoutGraph2D(graph, SVG_W, SVG_H));
  };

  const handleParseSyntax = () => {
    const res = parseCarbonPyString(syntaxInput);
    if (res.error && !res.graph) {
      setParseError(res.error);
      return;
    }
    if (res.graph) {
      setHistory((prev) => [...prev.slice(-24), graph]);
      setGraph(res.graph);
      setSelectedAtomId(res.graph.atoms[0]?.id || null);
      setLinkSourceId(null);
      setParseError(res.error || null);
    }
  };

  const toSvgCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: SVG_W / 2, y: SVG_H / 2 };
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: SVG_W / 2, y: SVG_H / 2 };
    return {
      x: Math.max(24, Math.min(SVG_W - 24, ((clientX - rect.left) / rect.width) * SVG_W)),
      y: Math.max(24, Math.min(SVG_H - 24, ((clientY - rect.top) / rect.height) * SVG_H)),
    };
  };

  const addAtomFromTool = (parentAtom: GraphAtom, el: BuilderElement) => {
    // Prevent exceeding valency on terminal H or halogens
    if (parentAtom.el === 'H' || parentAtom.el === 'F' || parentAtom.el === 'Cl' || parentAtom.el === 'Br' || parentAtom.el === 'I') {
      setParseError(`${parentAtom.el} has valency 1 and already forms a terminal bond.`);
      return;
    }
    const bSum = getExplicitBondSum(graph, parentAtom.id);
    if (bSum >= ELEMENT_VALENCE[parentAtom.el]) {
      setParseError(`ValencyError: ${parentAtom.el} already has ${bSum}/${ELEMENT_VALENCE[parentAtom.el]} bonds.`);
      return;
    }
    const pos = findOpenSproutPosition(graph, parentAtom, el);
    const newId = nextGraphId(el.toLowerCase());
    const next: ChemGraph = {
      atoms: [...graph.atoms, { id: newId, el, x: pos.x, y: pos.y }],
      bonds: [...graph.bonds, { id: nextGraphId('b'), a: parentAtom.id, b: newId, order: 1 }],
    };
    commitGraph(next);
    setSelectedAtomId(newId);
  };

  const handleAtomTap = (atom: GraphAtom) => {
    setSelectedAtomId(atom.id);

    if (tool === 'erase') {
      if (graph.atoms.length <= 1) {
        setParseError('Keep at least 1 base atom on the workbench.');
        return;
      }
      const next: ChemGraph = {
        atoms: graph.atoms.filter((a) => a.id !== atom.id),
        bonds: graph.bonds.filter((b) => b.a !== atom.id && b.b !== atom.id),
      };
      commitGraph(next);
      setSelectedAtomId(next.atoms[0]?.id || null);
      return;
    }

    if (tool === 'link') {
      if (!linkSourceId) {
        setLinkSourceId(atom.id);
        setParseError(null);
        return;
      }
      if (linkSourceId === atom.id) {
        setLinkSourceId(null);
        return;
      }
      const exists = graph.bonds.find(
        (b) => (b.a === linkSourceId && b.b === atom.id) || (b.a === atom.id && b.b === linkSourceId)
      );
      if (exists) {
        setParseError('Atoms are already bonded — tap the bond line to cycle Single/Double/Triple.');
        setLinkSourceId(null);
        return;
      }
      const next: ChemGraph = {
        atoms: graph.atoms,
        bonds: [...graph.bonds, { id: nextGraphId('b'), a: linkSourceId, b: atom.id, order: 1 }],
      };
      commitGraph(next);
      setLinkSourceId(null);
      return;
    }

    if (tool.startsWith('add-')) {
      const el = tool.replace('add-', '') as BuilderElement;
      addAtomFromTool(atom, el);
    }
  };

  const handleBondTap = (bondId: string) => {
    if (tool === 'erase') {
      commitGraph({
        atoms: graph.atoms,
        bonds: graph.bonds.filter((b) => b.id !== bondId),
      });
      return;
    }
    const bond = graph.bonds.find((b) => b.id === bondId);
    if (!bond) return;
    const atomA = graph.atoms.find((a) => a.id === bond.a);
    const atomB = graph.atoms.find((a) => a.id === bond.b);
    // Max possible bond order between A and B based on elemental valence caps
    const maxElCap = Math.min(
      atomA ? ELEMENT_VALENCE[atomA.el] : 3,
      atomB ? ELEMENT_VALENCE[atomB.el] : 3,
      3
    );
    const nextOrder: 1 | 2 | 3 =
      bond.order >= maxElCap ? 1 : ((bond.order + 1) as 1 | 2 | 3);

    commitGraph({
      atoms: graph.atoms,
      bonds: graph.bonds.map((b) => (b.id === bondId ? { ...b, order: nextOrder } : b)),
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    if (!drag.moved && Math.hypot(pt.x - drag.startX, pt.y - drag.startY) > 4) {
      drag.moved = true;
    }
    if (drag.moved) {
      setGraph((prev) => ({
        ...prev,
        atoms: prev.atoms.map((a) =>
          a.id === drag.atomId ? { ...a, x: Math.round(pt.x), y: Math.round(pt.y) } : a
        ),
      }));
    }
  };

  const handleSvgPointerUp = () => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    if (drag && !drag.moved) {
      const atom = graph.atoms.find((a) => a.id === drag.atomId);
      if (atom) handleAtomTap(atom);
    }
  };

  const selectedAtom = graph.atoms.find((a) => a.id === selectedAtomId) || null;
  const selectedAtomDetail = selectedAtom ? analysis.atomDetails[selectedAtom.id] : null;
  const atomMap = useMemo(() => new Map(graph.atoms.map((a) => [a.id, a])), [graph.atoms]);

  // Helper to compute display text for atom in Condensed vs Lewis vs Skeletal
  const getAtomDisplayText = (atom: GraphAtom): { text: string; hideCircle: boolean } => {
    const det = analysis.atomDetails[atom.id];
    if (view2D === 'skeletal' && atom.el === 'C') {
      return { text: '', hideCircle: true };
    }
    if (view2D === 'condensed' && (atom.el === 'C' || atom.el === 'O' || atom.el === 'N')) {
      const hTotal = (det?.implicitH || 0) + (det?.explicitH || 0);
      if (atom.el === 'C') {
        const label = hTotal === 0 ? 'C' : hTotal === 1 ? 'CH' : `CH${toSubscript(hTotal)}`;
        return { text: label, hideCircle: false };
      }
      if (atom.el === 'O') {
        const label = hTotal > 0 ? 'OH' : 'O';
        return { text: label, hideCircle: false };
      }
      if (atom.el === 'N') {
        const label = hTotal === 0 ? 'N' : hTotal === 1 ? 'NH' : `NH${toSubscript(hTotal)}`;
        return { text: label, hideCircle: false };
      }
    }
    return { text: atom.el, hideCircle: false };
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Preset + Base Carbon Row */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={presetId}
          onChange={(e) => handleSelectPreset(e.target.value)}
          className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
        >
          {PRESET_OPTIONS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleStartFromSingleCarbon}
          className="slate-btn-inv flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5 text-[var(--or)]" />
          Start from C
        </button>
        <button
          type="button"
          onClick={handleTidy2D}
          className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Wand2 className="h-3.5 w-3.5" />
          Tidy 2D
        </button>
        <button
          type="button"
          onClick={handleUndo}
          disabled={history.length === 0}
          className="chem-stage-btn flex min-h-[40px] items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-40"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo
        </button>
      </div>

      {/* Creative Atom & Bond Tool Palette */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-2">
        <button
          type="button"
          onClick={() => {
            setTool('interact');
            setLinkSourceId(null);
          }}
          className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
            tool === 'interact' ? 'slate-btn-inv' : 'chem-stage-btn'
          }`}
        >
          <MousePointerClick className="h-3.5 w-3.5" />
          Move / Cycle Bond
        </button>

        {(
          [
            { id: 'add-C', label: '+ C' },
            { id: 'add-H', label: '+ H' },
            { id: 'add-O', label: '+ O / OH' },
            { id: 'add-N', label: '+ N / NH₂' },
            { id: 'add-Cl', label: '+ Cl' },
            { id: 'add-Br', label: '+ Br' },
            { id: 'add-F', label: '+ F' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTool(t.id);
              setLinkSourceId(null);
            }}
            className={`min-h-[36px] rounded-lg px-2.5 font-mono text-xs font-bold whitespace-nowrap shrink-0 ${
              tool === t.id ? 'slate-btn-or' : 'chem-stage-btn'
            }`}
          >
            {t.label}
          </button>
        ))}

        <button
          type="button"
          onClick={() => {
            setTool('link');
            setLinkSourceId(null);
          }}
          className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
            tool === 'link' ? 'slate-btn-or' : 'chem-stage-btn'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          {linkSourceId ? 'Tap 2nd Atom' : 'Link Ring'}
        </button>

        <button
          type="button"
          onClick={() => {
            setTool('erase');
            setLinkSourceId(null);
          }}
          className={`flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
            tool === 'erase' ? 'bg-red-600 text-white' : 'chem-stage-btn'
          }`}
        >
          <Eraser className="h-3.5 w-3.5" />
          Erase
        </button>
      </div>

      {/* 2D Display Mode & Valency Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[11px] font-semibold text-[var(--mute)]">2D Style:</span>
          {(['condensed', 'lewis', 'skeletal'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setView2D(mode)}
              className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-semibold capitalize whitespace-nowrap shrink-0 ${
                view2D === mode ? 'slate-btn-inv' : 'chem-stage-btn'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoH((v) => !v)}
            className={`min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 ${
              autoH ? 'slate-btn-inv' : 'slate-btn-or'
            }`}
          >
            {autoH ? 'Auto-H: ON' : 'Manual Valency (C=4)'}
          </button>
          <button
            type="button"
            onClick={() => setShowNumbering((v) => !v)}
            className={`flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
              showNumbering ? 'slate-btn-inv' : 'chem-stage-btn'
            }`}
          >
            <Hash className="h-3 w-3" />
            C1..Cn
          </button>
        </div>
      </div>

      {/* Interactive 2D Bond Canvas */}
      <div className="relative overflow-hidden rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--card)]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
          className="h-[290px] w-full touch-none select-none sm:h-[310px]"
        >
          <defs>
            <pattern id="chemGridDots" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="12" cy="12" r="1" fill="var(--line)" opacity="0.65" />
            </pattern>
          </defs>
          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill="url(#chemGridDots)" />

          {/* Implicit Hydrogens in Lewis 2D Mode */}
          {view2D === 'lewis' &&
            autoH &&
            graph.atoms.map((atom) => {
              const det = analysis.atomDetails[atom.id];
              const imp = det?.implicitH || 0;
              if (imp <= 0) return null;
              const neighborAngles = getAtomBonds(graph, atom.id)
                .map((b) => atomMap.get(getBondNeighbor(b, atom.id)))
                .filter((a): a is GraphAtom => Boolean(a))
                .map((nb) => Math.atan2(nb.y - atom.y, nb.x - atom.x));

              let baseAng = -Math.PI / 2;
              if (neighborAngles.length === 1) {
                baseAng = neighborAngles[0] + Math.PI;
              } else if (neighborAngles.length >= 2) {
                const sx = neighborAngles.reduce((s, a) => s + Math.cos(a), 0);
                const sy = neighborAngles.reduce((s, a) => s + Math.sin(a), 0);
                baseAng = Math.atan2(-sy, -sx);
              }

              return Array.from({ length: imp }).map((_, hi) => {
                const spread = imp === 1 ? 0 : (hi - (imp - 1) / 2) * 0.78;
                const ang = baseAng + spread;
                const hx = atom.x + Math.cos(ang) * 38;
                const hy = atom.y + Math.sin(ang) * 38;
                return (
                  <g key={`imp-${atom.id}-${hi}`} className="pointer-events-none">
                    <line
                      x1={atom.x}
                      y1={atom.y}
                      x2={hx}
                      y2={hy}
                      stroke="var(--mute)"
                      strokeWidth={1.6}
                      strokeDasharray="3 2"
                    />
                    <circle cx={hx} cy={hy} r={9} fill="#f8fafc" stroke="#94a3b8" strokeWidth={1.2} />
                    <text
                      x={hx}
                      y={hy + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill="#0f172a"
                    >
                      H
                    </text>
                  </g>
                );
              });
            })}

          {/* Bonds */}
          {graph.bonds.map((bond) => {
            const a = atomMap.get(bond.a);
            const b = atomMap.get(bond.b);
            if (!a || !b) return null;
            // In condensed/skeletal modes, hide explicit C-H sticks ONLY if view2D === 'skeletal'
            const isExplicitHBond = a.el === 'H' || b.el === 'H';
            if (view2D === 'skeletal' && isExplicitHBond) return null;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            const sep = 4.6;

            return (
              <g
                key={bond.id}
                onClick={(e) => {
                  e.stopPropagation();
                  handleBondTap(bond.id);
                }}
                className="cursor-pointer"
              >
                {/* Wide invisible hit target for easy tablet touch */}
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="transparent"
                  strokeWidth={18}
                />
                {bond.order === 1 && (
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="var(--chem-stage-ink)"
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                )}
                {bond.order === 2 && (
                  <>
                    <line
                      x1={a.x + nx * (sep * 0.65)}
                      y1={a.y + ny * (sep * 0.65)}
                      x2={b.x + nx * (sep * 0.65)}
                      y2={b.y + ny * (sep * 0.65)}
                      stroke="var(--chem-stage-ink)"
                      strokeWidth={2.4}
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x - nx * (sep * 0.65)}
                      y1={a.y - ny * (sep * 0.65)}
                      x2={b.x - nx * (sep * 0.65)}
                      y2={b.y - ny * (sep * 0.65)}
                      stroke="#ff6b1a"
                      strokeWidth={2.4}
                      strokeLinecap="round"
                    />
                  </>
                )}
                {bond.order === 3 && (
                  <>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke="var(--chem-stage-ink)"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x + nx * sep}
                      y1={a.y + ny * sep}
                      x2={b.x + nx * sep}
                      y2={b.y + ny * sep}
                      stroke="#ff6b1a"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                    />
                    <line
                      x1={a.x - nx * sep}
                      y1={a.y - ny * sep}
                      x2={b.x - nx * sep}
                      y2={b.y - ny * sep}
                      stroke="#ff6b1a"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                    />
                  </>
                )}
                {/* Small bond-order badge on multiple bonds */}
                {bond.order > 1 && (
                  <g className="pointer-events-none">
                    <circle
                      cx={(a.x + b.x) / 2}
                      cy={(a.y + b.y) / 2}
                      r={8}
                      fill="var(--card)"
                      stroke="#ff6b1a"
                      strokeWidth={1.2}
                    />
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 + 3}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="800"
                      fill="#ff6b1a"
                    >
                      {bond.order === 2 ? '=' : '≡'}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Atom Nodes */}
          {graph.atoms.map((atom) => {
            if (view2D === 'skeletal' && atom.el === 'H') return null;
            const det = analysis.atomDetails[atom.id];
            const disp = getAtomDisplayText(atom);
            const vis = ATOM_VISUAL[atom.el];
            const isSel = atom.id === selectedAtomId;
            const isLinkSrc = atom.id === linkSourceId;
            const hasErr = Boolean(det?.valencyError);
            const isChiral = Boolean(det?.isChiral);
            const locant = analysis.chainNumbering[atom.id];

            const pillW = disp.text.length >= 3 ? 38 : disp.text.length === 2 ? 32 : 28;

            return (
              <g
                key={atom.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const pt = toSvgCoords(e.clientX, e.clientY);
                  dragStateRef.current = {
                    atomId: atom.id,
                    moved: false,
                    startX: pt.x,
                    startY: pt.y,
                  };
                }}
                className="cursor-grab active:cursor-grabbing"
              >
                {/* Selection / Link / Error Halo */}
                {(isSel || isLinkSrc || hasErr) && (
                  <circle
                    cx={atom.x}
                    cy={atom.y}
                    r={disp.hideCircle ? 10 : 21}
                    fill="none"
                    stroke={hasErr ? '#dc2626' : isLinkSrc ? '#0284c7' : '#ff6b1a'}
                    strokeWidth={2.2}
                    strokeDasharray={isLinkSrc ? '4 2' : undefined}
                  />
                )}

                {disp.hideCircle ? (
                  <circle
                    cx={atom.x}
                    cy={atom.y}
                    r={6.5}
                    fill={hasErr ? '#dc2626' : isChiral ? '#ff6b1a' : '#1e293b'}
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />
                ) : (
                  <>
                    <rect
                      x={atom.x - pillW / 2}
                      y={atom.y - 14}
                      width={pillW}
                      height={28}
                      rx={14}
                      fill={hasErr ? '#fee2e2' : vis.fill}
                      stroke={hasErr ? '#dc2626' : vis.stroke}
                      strokeWidth={hasErr ? 2 : 1.5}
                    />
                    <text
                      x={atom.x}
                      y={atom.y + 4.5}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="800"
                      fill={hasErr ? '#b91c1c' : vis.text}
                    >
                      {disp.text}
                    </text>
                  </>
                )}

                {/* IUPAC Chain Locant (C1..Cn) */}
                {showNumbering && locant && (
                  <text
                    x={atom.x + 15}
                    y={atom.y - 14}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="800"
                    fill="#ff6b1a"
                  >
                    C{locant}
                  </text>
                )}

                {/* Stereocenter Chiral ★ Indicator */}
                {isChiral && (
                  <g className="pointer-events-none">
                    <rect
                      x={atom.x - 16}
                      y={atom.y + 15}
                      width={32}
                      height={13}
                      rx={4}
                      fill="#ff6b1a"
                    />
                    <text
                      x={atom.x}
                      y={atom.y + 24}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="800"
                      fill="#ffffff"
                    >
                      ★3D
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Subtle canvas guide bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] bg-[var(--card2)] px-3 py-1.5 text-[11px] text-[var(--mute)]">
          <span>
            {tool === 'interact'
              ? 'Drag atoms · Tap a bond line to cycle Single (—) → Double (=) → Triple (≡)'
              : tool === 'link'
              ? linkSourceId
                ? 'Now tap a second atom to close a bond/ring between them'
                : 'Tap atom A then atom B to form a ring bond'
              : tool === 'erase'
              ? 'Tap any atom or bond to erase it'
              : `Tap any atom to attach ${tool.replace('add-', '')} at an open valence site`}
          </span>
          {selectedAtom && selectedAtomDetail && (
            <span className="font-mono font-semibold text-[var(--ink)] tabular-nums">
              {selectedAtom.el}
              {analysis.chainNumbering[selectedAtom.id]
                ? `${analysis.chainNumbering[selectedAtom.id]}`
                : ''}{' '}
              · {selectedAtomDetail.hybridization} ({selectedAtomDetail.bondAngle}) ·{' '}
              {selectedAtomDetail.explicitBondSum} explicit + {selectedAtomDetail.implicitH} H ={' '}
              {selectedAtomDetail.totalValency}/{ELEMENT_VALENCE[selectedAtom.el]}
            </span>
          )}
        </div>
      </div>

      {/* Live carbonpy Notation Bar (Parse & Build from -, =, ~, branches) */}
      <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] font-bold text-[var(--or)] whitespace-nowrap">
            carbonpy syntax:
          </span>
          <input
            type="text"
            value={syntaxInput}
            onChange={(e) => setSyntaxInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleParseSyntax();
            }}
            placeholder="e.g. CH3-CH=CH2 or CH~C-CH=CH2 or CH3-CH(CH3)-CH3"
            className="slate-input min-h-[38px] flex-1 px-3 font-mono text-xs"
          />
          <button
            type="button"
            onClick={handleParseSyntax}
            className="slate-btn-inv min-h-[38px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Build Notation
          </button>
          <button
            type="button"
            onClick={() => handleSelectPreset(presetId)}
            title="Reset preset"
            className="chem-stage-btn flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="font-mono text-[10px] text-[var(--mute)]">
          Operators: <span className="font-bold text-[var(--ink)]">-</span> single ·{' '}
          <span className="font-bold text-[var(--or)]">=</span> double ·{' '}
          <span className="font-bold text-[var(--or)]">~</span> triple ·{' '}
          <span className="font-bold text-[var(--ink)]">(branch)</span> side chain · Try{' '}
          <button
            type="button"
            onClick={() => {
              setSyntaxInput('CH3-C=CH2');
              const res = parseCarbonPyString('CH3-C=CH2');
              if (res.graph) setGraph(res.graph);
              setParseError(res.error || null);
            }}
            className="underline hover:text-[var(--or)]"
          >
            CH3-C=CH2 (ValencyError demo)
          </button>
        </div>
      </div>

      {/* Valency / Connectivity Error or Valid Status */}
      {(parseError || analysis.disconnected || analysis.valencyErrors.length > 0) && (
        <div className="flex items-start gap-2 rounded-xl border border-red-600/40 bg-[var(--danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--danger)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            {parseError ||
              (analysis.disconnected
                ? 'Disconnected fragments — use Link Ring or Erase extra fragments.'
                : analysis.valencyErrors[0]?.message)}
          </div>
        </div>
      )}

      {/* Contextual 2D -> 3D Bridge ("Implement 3D wherever 3D is needed") */}
      <div
        className={`flex flex-col gap-2 rounded-2xl border p-3 ${
          analysis.needs3D && analysis.valid
            ? 'border-[var(--or)]/40 bg-[var(--or)]/5'
            : 'border-[var(--chem-stage-border)] bg-[var(--card)]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-bold text-[var(--ink)]">
                {analysis.needs3D ? '3D Spatial Geometry Active' : '2D Planar / Linear Geometry'}
              </span>
              {analysis.tags3D.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-[var(--or)]/30 bg-[var(--card)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--or)]"
                >
                  {tag}
                </span>
              ))}
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--mute)]">{analysis.reason3D}</p>
          </div>

          <button
            type="button"
            onClick={() => setShow3D((v) => !v)}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              show3D ? 'slate-btn-inv' : 'slate-btn-or'
            }`}
          >
            <Box className="h-4 w-4" />
            {show3D ? 'Hide 3D View' : 'Inspect in 3D'}
          </button>
        </div>

        {show3D && molecule3D && (
          <div className="flex flex-col gap-2 pt-1">
            <Molecule3DViewer
              molecule={molecule3D}
              styleMode={molStyle3D}
              showLonePairs={showLonePairs3D}
              showDipole={showDipole3D}
              showAngles={showLabels3D}
              autoRotate={autoRotate3D}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMolStyle3D((s) => (s === 'ballstick' ? 'spacefill' : 'ballstick'))}
                className="slate-btn-inv min-h-[34px] rounded-lg px-2.5 text-[11px] font-semibold"
              >
                {molStyle3D === 'ballstick' ? 'Ball & Stick' : 'Space-Fill'}
              </button>
              <button
                type="button"
                onClick={() => setShowLonePairs3D((v) => !v)}
                className={`min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold ${
                  showLonePairs3D ? 'slate-btn-or' : 'chem-stage-btn'
                }`}
              >
                Lone Pairs
              </button>
              <button
                type="button"
                onClick={() => setShowDipole3D((v) => !v)}
                className={`min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold ${
                  showDipole3D ? 'slate-btn-or' : 'chem-stage-btn'
                }`}
              >
                Dipole
              </button>
              <button
                type="button"
                onClick={() => setShowLabels3D((v) => !v)}
                className={`min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold ${
                  showLabels3D ? 'slate-btn-or' : 'chem-stage-btn'
                }`}
              >
                Labels
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate3D((v) => !v)}
                className={`min-h-[34px] rounded-lg px-2.5 font-mono text-[11px] font-semibold ${
                  autoRotate3D ? 'slate-btn-inv' : 'chem-stage-btn'
                }`}
              >
                {autoRotate3D ? 'Stop Spin' : 'Auto-Rotate'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live IUPAC + Formula + DBE LCD */}
      <div className="chem-lcd p-3 text-center">
        <div className="flex items-center justify-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-400">
          {analysis.valid && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
          <span>
            {analysis.valid ? 'VALID CARBON COMPOUND · IUPAC READOUT' : 'LIVE GRAPH STATUS'}
          </span>
        </div>
        <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400">
          {analysis.iupacName}
        </div>
        {analysis.altNames.length > 0 && (
          <div className="font-mono text-[11px] text-amber-200/80">
            Also known as: {analysis.altNames.join(' / ')}
          </div>
        )}
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-300 tabular-nums">
          <span>Formula: {analysis.molecularFormula}</span>
          <span>·</span>
          <span>Mass: {analysis.molarMass} g/mol</span>
          <span>·</span>
          <span>DBE: {analysis.dbe}</span>
          <span>·</span>
          <span>{analysis.hybridSummary}</span>
        </div>
        {analysis.functionalClasses.length > 0 && (
          <div className="mt-1 font-mono text-[10px] text-slate-400">
            Class: {analysis.functionalClasses.join(' · ')}
          </div>
        )}
      </div>
    </div>
  );
};
