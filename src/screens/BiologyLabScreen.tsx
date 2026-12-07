import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Dna,
  Droplets,
  Eye,
  HeartPulse,
  Microscope,
  Play,
  Pause,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { getSafeDpr } from '../utils/deviceMemory';

const HumanBodyLabScreen = lazy(() =>
  import('./HumanBodyLabScreen').then((m) => ({ default: m.HumanBodyLabScreen }))
);

export type BioModule = 'microscope' | 'humanbody' | 'photosynthesis' | 'osmosis' | 'genetics';
type SlideId = 'elodea' | 'cheek' | 'mitosis' | 'stomata' | 'blood' | 'bacteria';
type ObjectivePower = 4 | 10 | 40 | 100;
type WavelengthId = 'white' | 'red' | 'blue' | 'green';

interface OrganelleInfo {
  id: string;
  name: string;
  role: string;
  examFact: string;
  rx: number; // relative to lens center (-1..1)
  ry: number;
}

interface SlideSpec {
  id: SlideId;
  title: string;
  subtitle: string;
  scale100xUm: number;
  stain: string;
  organelles: OrganelleInfo[];
}

const SLIDES: SlideSpec[] = [
  {
    id: 'elodea',
    title: 'Elodea Leaf Cell',
    subtitle: 'Eukaryotic Plant Cell · Living Wet Mount',
    scale100xUm: 50,
    stain: 'Unstained natural chlorophyll green',
    organelles: [
      {
        id: 'cellwall',
        name: 'Cellulose Cell Wall',
        role: 'Rigid outer structural layer resisting osmotic turgor pressure.',
        examFact: 'Found in plants, fungi (chitin), & bacteria (peptidoglycan) — absent in animal cells.',
        rx: -0.58,
        ry: -0.34,
      },
      {
        id: 'chloroplast',
        name: 'Chloroplast (Streaming)',
        role: 'Double-membrane plastid containing chlorophyll inside thylakoid grana for photosynthesis.',
        examFact: 'Exhibits cytoplasmic streaming (cyclosis) to optimize light capture; contains circular DNA.',
        rx: 0.34,
        ry: -0.24,
      },
      {
        id: 'vacuole',
        name: 'Central Vacuole & Tonoplast',
        role: 'Stores cell sap, water, ions & pigments; presses cytoplasm outward for turgidity.',
        examFact: 'Occupies up to 80% of mature plant cell volume; shrinks away from wall during plasmolysis.',
        rx: 0.0,
        ry: 0.06,
      },
      {
        id: 'nucleus',
        name: 'Nucleus & Nucleolus',
        role: 'Pushed near periphery by vacuole; houses linear chromosomes & directs protein synthesis.',
        examFact: 'Nucleolus assembles ribosomal RNA (rRNA) subunits.',
        rx: -0.36,
        ry: 0.25,
      },
    ],
  },
  {
    id: 'cheek',
    title: 'Human Cheek Cell',
    subtitle: 'Squamous Epithelium · Animal Cell',
    scale100xUm: 40,
    stain: 'Methylene Blue (binds nucleic acids)',
    organelles: [
      {
        id: 'membrane',
        name: 'Plasma Membrane',
        role: 'Selectively permeable phospholipid bilayer with fluid-mosaic proteins.',
        examFact: 'Lacks rigid cell wall, giving irregular flexible outlines compared to plant cells.',
        rx: 0.56,
        ry: 0.14,
      },
      {
        id: 'nucleus',
        name: 'Stained Nucleus',
        role: 'Dark methylene-blue-stained spherical control center containing diploid 46 chromosomes.',
        examFact: 'Methylene blue carries positive charge and binds strongly to negatively charged DNA.',
        rx: -0.02,
        ry: -0.04,
      },
      {
        id: 'mitochondria',
        name: 'Mitochondria',
        role: 'Double-membraned powerhouse with folded cristae generating ATP by aerobic respiration.',
        examFact: 'Semi-autonomous organelle with its own circular 70S-ribosome DNA.',
        rx: -0.34,
        ry: 0.24,
      },
      {
        id: 'cytoplasm',
        name: 'Cytoplasm & Ribosomes',
        role: 'Aqueous cytosol holding 80S ribosomes, ER, and Golgi apparatus.',
        examFact: 'Glycolysis occurs directly inside the cytosol without requiring oxygen.',
        rx: 0.26,
        ry: -0.3,
      },
    ],
  },
  {
    id: 'mitosis',
    title: 'Onion Root Mitosis',
    subtitle: 'Allium cepa Meristem · Dividing Cell',
    scale100xUm: 35,
    stain: 'Acetocarmine Chromosome Stain',
    organelles: [
      {
        id: 'chromosomes',
        name: 'Condensed Chromatids',
        role: 'Visible tightly coiled chromatin fibers segregating during somatic division.',
        examFact: 'Onion diploid count 2n = 16; sister chromatids separate at Anaphase.',
        rx: 0.0,
        ry: 0.0,
      },
      {
        id: 'spindle',
        name: 'Mitotic Spindle Fibers',
        role: 'Microtubule array anchoring kinetochores to pull chromatids to opposite poles.',
        examFact: 'In plants, spindle organizes from MTOCs without animal-style centrioles.',
        rx: -0.38,
        ry: 0.0,
      },
      {
        id: 'wall',
        name: 'Meristematic Cell Wall',
        role: 'Thin box-shaped primary cell wall awaiting cell-plate cytokinesis.',
        examFact: 'Plant cytokinesis builds a Phragmoplast / Cell Plate outward, unlike animal cleavage furrows.',
        rx: 0.52,
        ry: -0.36,
      },
    ],
  },
  {
    id: 'stomata',
    title: 'Leaf Stomata',
    subtitle: 'Lower Epidermis · Guard Cells & Pore',
    scale100xUm: 45,
    stain: 'Safranin & Fast Green',
    organelles: [
      {
        id: 'guard',
        name: 'Kidney-Shaped Guard Cells',
        role: 'Pair of specialized epidermal cells with chloroplasts regulating pore aperture.',
        examFact: 'K+ ion influx lowers water potential -> water enters by osmosis -> cells swell & bow open!',
        rx: -0.25,
        ry: 0.0,
      },
      {
        id: 'pore',
        name: 'Stomatal Pore',
        role: 'Gas exchange opening admitting CO2 for Calvin cycle while releasing O2 and water vapor.',
        examFact: 'Transpiration rate peaks when stomatal aperture widens in bright morning light.',
        rx: 0.0,
        ry: 0.0,
      },
      {
        id: 'epidermal',
        name: 'Epidermal Pavement Cells',
        role: 'Interlocking jigsaw-shaped protective surface cells lacking chloroplasts.',
        examFact: 'Covered externally by a waxy cutin cuticle to minimize uncontrolled water loss.',
        rx: 0.54,
        ry: -0.4,
      },
    ],
  },
  {
    id: 'blood',
    title: 'Human Blood Smear',
    subtitle: 'Erythrocytes, Leukocyte & Platelets',
    scale100xUm: 25,
    stain: 'Leishman / Wright Blood Stain',
    organelles: [
      {
        id: 'rbc',
        name: 'Erythrocytes (RBCs)',
        role: 'Enucleated 7.5 um biconcave discs packed with hemoglobin for O2 transport.',
        examFact: 'No nucleus or mitochondria maximizes hemoglobin capacity & avoids consuming carried O2.',
        rx: -0.34,
        ry: -0.18,
      },
      {
        id: 'wbc',
        name: 'Neutrophil (WBC)',
        role: 'Multi-lobed nucleus phagocyte engulfing bacterial invaders.',
        examFact: 'Normal count ~4,000–11,000 per uL; squeezes out of capillaries (diapedesis).',
        rx: 0.16,
        ry: 0.08,
      },
      {
        id: 'platelet',
        name: 'Thrombocytes (Platelets)',
        role: 'Small cell fragments from megakaryocytes triggering fibrin blood clotting.',
        examFact: 'Release thromboplastin which converts prothrombin -> thrombin with Ca2+.',
        rx: 0.44,
        ry: -0.3,
      },
    ],
  },
  {
    id: 'bacteria',
    title: 'Bacterial Shapes',
    subtitle: 'Prokaryotic Cocci, Bacilli & Spirilla',
    scale100xUm: 12,
    stain: 'Gram Stain (Crystal Violet / Safranin)',
    organelles: [
      {
        id: 'bacillus',
        name: 'Bacillus (Rod) + Flagellum',
        role: 'Prokaryote lacking membrane-bound nucleus; moves via rotary protein flagellum.',
        examFact: 'Contains naked circular nucleoid DNA & small extrachromosomal plasmids.',
        rx: -0.22,
        ry: -0.1,
      },
      {
        id: 'coccus',
        name: 'Diplococci (Spheres)',
        role: 'Paired Gram-positive spheres surrounded by peptidoglycan cell wall.',
        examFact: 'Gram-positive bacteria retain purple crystal violet due to thick peptidoglycan layer.',
        rx: 0.34,
        ry: 0.22,
      },
      {
        id: 'spirillum',
        name: 'Spirillum (Spiral)',
        role: 'Helical prokaryotic cells dividing by rapid binary fission.',
        examFact: '70S ribosomes (smaller than eukaryotic 80S) make bacteria selectively susceptible to antibiotics.',
        rx: -0.18,
        ry: 0.36,
      },
    ],
  },
];

const MITOSIS_STAGES = [
  { id: 'interphase', label: 'Interphase', note: 'DNA replicates (S phase); chromatin diffuse inside intact nuclear envelope.' },
  { id: 'prophase', label: 'Prophase', note: 'Chromatin condenses into sister chromatids; nucleolus & envelope break down.' },
  { id: 'metaphase', label: 'Metaphase', note: 'Chromosomes align cleanly along the equatorial metaphase plate.' },
  { id: 'anaphase', label: 'Anaphase', note: 'Centromeres split; spindle shortens to pull chromatids to opposite poles.' },
  { id: 'telophase', label: 'Telophase', note: 'Two daughter nuclei reform; central cell plate divides plant cytoplasm.' },
];

const CODON_TABLE: Record<string, string> = {
  AUG: 'Met (Start)',
  UUU: 'Phe', UUC: 'Phe', UUA: 'Leu', UUG: 'Leu',
  CUU: 'Leu', CUC: 'Leu', CUA: 'Leu', CUG: 'Leu',
  AUU: 'Ile', AUC: 'Ile', AUA: 'Ile',
  GUU: 'Val', GUC: 'Val', GUA: 'Val', GUG: 'Val',
  UCU: 'Ser', UCC: 'Ser', UCA: 'Ser', UCG: 'Ser', AGU: 'Ser', AGC: 'Ser',
  CCU: 'Pro', CCC: 'Pro', CCA: 'Pro', CCG: 'Pro',
  ACU: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr',
  GCU: 'Ala', GCC: 'Ala', GCA: 'Ala', GCG: 'Ala',
  UAU: 'Tyr', UAC: 'Tyr',
  UAA: 'STOP', UAG: 'STOP', UGA: 'STOP',
  CAU: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln',
  AAU: 'Asn', AAC: 'Asn', AAA: 'Lys', AAG: 'Lys',
  GAU: 'Asp', GAC: 'Asp', GAA: 'Glu', GAG: 'Glu',
  UGU: 'Cys', UGC: 'Cys', UGG: 'Trp',
  CGU: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg', AGA: 'Arg', AGG: 'Arg',
  GGU: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly',
};

const DNA_PRESETS: Array<{ label: string; dna: string; note: string }> = [
  {
    label: 'Normal Beta-Globin',
    dna: 'TAC CTT GTA GAA',
    note: 'Transcribed mRNA GAG -> Glutamic Acid (normal biconcave hemoglobin).',
  },
  {
    label: 'Sickle Mutation (GAG -> GTG)',
    dna: 'TAC CTT GTA CAC',
    note: 'Single base point substitution changes GAG -> GUG (Valine), causing sickle hemoglobin.',
  },
  {
    label: 'Insulin Lead + Stop',
    dna: 'TAC GGT CCA ATT',
    note: 'Begins with Start Codon AUG (Met) and ends cleanly at Stop Codon UAA.',
  },
];

export const BiologyLabScreen: React.FC<{
  onToast: (msg: string) => void;
  initialModule?: BioModule;
}> = ({ onToast, initialModule = 'microscope' }) => {
  const [module, setModule] = useState<BioModule>(initialModule);

  useEffect(() => {
    setModule(initialModule);
  }, [initialModule]);

  // Module 1: Compound Microscope state
  const [slideId, setSlideId] = useState<SlideId>('elodea');
  const [objective, setObjective] = useState<ObjectivePower>(40);
  const [coarseFocus, setCoarseFocus] = useState<number>(68);
  const [fineFocus, setFineFocus] = useState<number>(50);
  const [diaphragm, setDiaphragm] = useState<number>(78);
  const [selectedOrganelle, setSelectedOrganelle] = useState<OrganelleInfo | null>(null);
  const [mitosisIdx, setMitosisIdx] = useState<number>(2);
  const [turgorPct, setTurgorPct] = useState<number>(75);
  const [streamPlaying, setStreamPlaying] = useState<boolean>(true);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Module 2: Photosynthesis state
  const [lightPct, setLightPct] = useState<number>(70);
  const [co2Level, setCo2Level] = useState<number>(0.05);
  const [tempC, setTempC] = useState<number>(28);
  const [wavelength, setWavelength] = useState<WavelengthId>('white');
  const [photoPlaying, setPhotoPlaying] = useState<boolean>(true);
  const photoPhaseRef = useRef<number>(0);
  const [photoTick, setPhotoTick] = useState<number>(0);

  // Module 3: Osmosis state
  const [molarity, setMolarity] = useState<number>(0.3);

  // Module 4: Genetics & DNA state
  const [p1, setP1] = useState<[string, string]>(['T', 't']);
  const [p2, setP2] = useState<[string, string]>(['T', 't']);
  const [dnaInput, setDnaInput] = useState<string>('TAC CTT GTA GAA');

  const activeSlide = useMemo(
    () => SLIDES.find((s) => s.id === slideId) || SLIDES[0],
    [slideId]
  );

  // Optimal focal point depends lightly on objective
  const targetCoarse = objective === 100 ? 74 : objective === 40 ? 68 : objective === 10 ? 58 : 48;
  const focusErrorPx = useMemo(() => {
    const cErr = Math.abs(coarseFocus - targetCoarse) * 0.28;
    const fErr = Math.abs(fineFocus - 50) * 0.09;
    return Math.min(12, +(cErr + fErr).toFixed(2));
  }, [coarseFocus, fineFocus, targetCoarse]);

  // Draw Microscope Viewport
  const drawMicroscopeFrame = useCallback(
    (timeSec: number) => {
      const canvas = scopeCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;

      const dpr = getSafeDpr(1.5);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = rect.width;
      const h = rect.height;
      ctx.save();
      ctx.scale(dpr, dpr);

      // Dark eyepiece surround
      ctx.fillStyle = '#0c0c0c';
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.44;
      const zoomFactor =
        objective === 4 ? 0.56 : objective === 10 ? 0.82 : objective === 40 ? 1.15 : 1.48;
      const lightAlpha = 0.25 + (diaphragm / 100) * 0.75;

      // Clip inside circular eyepiece lens
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      // Illuminated condenser background
      const grad = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
      const lum = Math.round(215 + 38 * lightAlpha);
      grad.addColorStop(0, `rgb(${lum}, ${lum}, ${Math.max(198, lum - 6)})`);
      grad.addColorStop(0.82, `rgb(${Math.round(lum * 0.92)}, ${Math.round(lum * 0.92)}, ${Math.round(lum * 0.88)})`);
      grad.addColorStop(1, '#30302d');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      // Simulate optical blur via canvas filter when supported
      if (focusErrorPx > 0.35 && 'filter' in ctx) {
        ctx.filter = `blur(${focusErrorPx.toFixed(1)}px)`;
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(zoomFactor, zoomFactor);

      // Render chosen biological slide
      if (slideId === 'elodea') {
        const cellW = radius * 1.16;
        const cellH = radius * 0.74;
        // Cell wall outer & inner
        ctx.fillStyle = '#d7ecd5';
        ctx.strokeStyle = '#2d5a34';
        ctx.lineWidth = 6;
        ctx.fillRect(-cellW / 2, -cellH / 2, cellW, cellH);
        ctx.strokeRect(-cellW / 2, -cellH / 2, cellW, cellH);

        // Adjacent neighboring brick cells hints
        ctx.strokeStyle = 'rgba(45, 90, 52, 0.35)';
        ctx.lineWidth = 3;
        ctx.strokeRect(-cellW / 2 - cellW, -cellH / 2, cellW, cellH);
        ctx.strokeRect(cellW / 2, -cellH / 2, cellW, cellH);
        ctx.strokeRect(-cellW / 2, -cellH / 2 - cellH, cellW, cellH);
        ctx.strokeRect(-cellW / 2, cellH / 2, cellW, cellH);

        // Central Vacuole
        ctx.fillStyle = 'rgba(182, 226, 240, 0.62)';
        ctx.strokeStyle = '#3c8ea8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(6, 4, cellW * 0.34, cellH * 0.31, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Nucleus pushed against peripheral cytoplasm
        ctx.fillStyle = '#70608c';
        ctx.beginPath();
        ctx.arc(-cellW * 0.32, cellH * 0.24, radius * 0.085, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#372a4f';
        ctx.beginPath();
        ctx.arc(-cellW * 0.32, cellH * 0.24, radius * 0.03, 0, Math.PI * 2);
        ctx.fill();

        // Streaming chloroplasts orbiting perimeter
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + (streamPlaying ? timeSec * 0.42 : 0);
          const ox = Math.cos(ang) * cellW * 0.41;
          const oy = Math.sin(ang) * cellH * 0.39;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(ang + Math.PI / 2);
          ctx.fillStyle = i % 2 === 0 ? '#2f8545' : '#409e57';
          ctx.strokeStyle = '#1b542a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, 0, radius * 0.048, radius * 0.028, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (slideId === 'cheek') {
        // Organic squamous membrane outline
        ctx.fillStyle = 'rgba(147, 197, 253, 0.42)';
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.2) {
          const wobble = 1 + 0.14 * Math.sin(a * 3 + 0.6) + 0.08 * Math.cos(a * 5);
          const rx = Math.cos(a) * radius * 0.56 * wobble;
          const ry = Math.sin(a) * radius * 0.44 * wobble;
          if (a === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Granular cytoplasm speckles
        ctx.fillStyle = 'rgba(30, 64, 175, 0.28)';
        for (let i = 0; i < 24; i++) {
          const ang = i * 1.9;
          const rr = ((i * 29) % 45) / 100 + 0.14;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * radius * rr * 0.9, Math.sin(ang) * radius * rr * 0.7, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Mitochondria ovals
        ctx.fillStyle = '#ea580c';
        for (const [mx, my, rot] of [
          [-radius * 0.28, radius * 0.18, 0.5],
          [radius * 0.24, -radius * 0.22, -0.4],
          [-radius * 0.18, -radius * 0.24, 1.1],
        ]) {
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, radius * 0.055, radius * 0.026, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Dark methylene-blue nucleus
        ctx.fillStyle = '#1e3a8a';
        ctx.beginPath();
        ctx.arc(-4, -5, radius * 0.115, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(-2, -6, radius * 0.038, 0, Math.PI * 2);
        ctx.fill();
      } else if (slideId === 'mitosis') {
        const bw = radius * 0.96;
        const bh = radius * 0.88;
        ctx.fillStyle = '#fce7f3';
        ctx.strokeStyle = '#9d174d';
        ctx.lineWidth = 4;
        ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
        ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);

        const stage = MITOSIS_STAGES[mitosisIdx]?.id || 'metaphase';
        ctx.strokeStyle = '#be185d';
        ctx.lineWidth = 2.6;

        if (stage === 'interphase') {
          ctx.fillStyle = 'rgba(190, 24, 93, 0.25)';
          ctx.beginPath();
          ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (stage === 'prophase') {
          for (let i = 0; i < 6; i++) {
            const ang = i * 1.05;
            const px = Math.cos(ang) * radius * 0.1;
            const py = Math.sin(ang) * radius * 0.1;
            ctx.beginPath();
            ctx.moveTo(px - 8, py - 6);
            ctx.lineTo(px + 8, py + 6);
            ctx.moveTo(px + 8, py - 6);
            ctx.lineTo(px - 8, py + 6);
            ctx.stroke();
          }
        } else if (stage === 'metaphase') {
          // Spindle fibers
          ctx.strokeStyle = 'rgba(157, 23, 77, 0.3)';
          ctx.lineWidth = 1.2;
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(-bw * 0.4, 0);
            ctx.lineTo(0, i * 14);
            ctx.lineTo(bw * 0.4, 0);
            ctx.stroke();
          }
          ctx.strokeStyle = '#9d174d';
          ctx.lineWidth = 3;
          for (let i = -3; i <= 3; i++) {
            ctx.beginPath();
            ctx.moveTo(-8, i * 14 - 5);
            ctx.lineTo(8, i * 14 + 5);
            ctx.moveTo(8, i * 14 - 5);
            ctx.lineTo(-8, i * 14 + 5);
            ctx.stroke();
          }
        } else if (stage === 'anaphase') {
          ctx.strokeStyle = 'rgba(157, 23, 77, 0.3)';
          ctx.lineWidth = 1.2;
          for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(-bw * 0.4, 0);
            ctx.lineTo(-radius * 0.18, i * 15);
            ctx.moveTo(bw * 0.4, 0);
            ctx.lineTo(radius * 0.18, i * 15);
            ctx.stroke();
          }
          ctx.strokeStyle = '#9d174d';
          ctx.lineWidth = 3;
          for (let i = -2; i <= 2; i++) {
            const yy = i * 15;
            ctx.beginPath();
            ctx.moveTo(-radius * 0.24, yy - 6);
            ctx.lineTo(-radius * 0.14, yy);
            ctx.lineTo(-radius * 0.24, yy + 6);
            ctx.moveTo(radius * 0.24, yy - 6);
            ctx.lineTo(radius * 0.14, yy);
            ctx.lineTo(radius * 0.24, yy + 6);
            ctx.stroke();
          }
        } else {
          // Telophase + cell plate
          ctx.fillStyle = 'rgba(190, 24, 93, 0.24)';
          ctx.beginPath();
          ctx.arc(-bw * 0.24, 0, radius * 0.12, 0, Math.PI * 2);
          ctx.arc(bw * 0.24, 0, radius * 0.12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = '#15803d';
          ctx.beginPath();
          ctx.moveTo(0, -bh / 2);
          ctx.lineTo(0, bh / 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      } else if (slideId === 'stomata') {
        // Epidermal background tiles
        ctx.strokeStyle = 'rgba(22, 101, 52, 0.35)';
        ctx.lineWidth = 2;
        for (const [ex, ey] of [
          [-0.45, -0.35],
          [0.45, -0.35],
          [-0.48, 0.35],
          [0.48, 0.35],
        ]) {
          ctx.strokeRect(ex * radius - 40, ey * radius - 30, 80, 60);
        }

        const aperture = 4 + (turgorPct / 100) * 26;
        // Stomatal pore
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.ellipse(0, 0, aperture, radius * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();

        // Guard cells
        ctx.fillStyle = '#86efac';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 3;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(
            side * (aperture + 18),
            0,
            22,
            radius * 0.31,
            side * 0.14,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.stroke();
          // Chloroplasts inside guard cell
          ctx.fillStyle = '#15803d';
          for (let k = -2; k <= 2; k++) {
            ctx.beginPath();
            ctx.arc(side * (aperture + 18), k * 15, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#86efac';
        }
      } else if (slideId === 'blood') {
        const rbcs = [
          [-0.36, -0.18], [-0.24, 0.24], [-0.08, -0.32],
          [0.36, -0.16], [0.42, 0.22], [-0.46, 0.14], [0.02, 0.38],
        ];
        for (const [bx, by] of rbcs) {
          ctx.fillStyle = '#ef4444';
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx * radius, by * radius, radius * 0.085, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fecaca';
          ctx.beginPath();
          ctx.arc(bx * radius, by * radius, radius * 0.036, 0, Math.PI * 2);
          ctx.fill();
        }
        // Neutrophil WBC
        ctx.fillStyle = '#e0e7ff';
        ctx.strokeStyle = '#4338ca';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0.14 * radius, 0.06 * radius, radius * 0.145, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Multi-lobed nucleus
        ctx.fillStyle = '#312e81';
        for (const [lx, ly] of [
          [0.1, 0.02], [0.18, 0.04], [0.14, 0.12],
        ]) {
          ctx.beginPath();
          ctx.arc(lx * radius, ly * radius, radius * 0.04, 0, Math.PI * 2);
          ctx.fill();
        }
        // Platelets
        ctx.fillStyle = '#7c3aed';
        for (const [px, py] of [
          [0.42, -0.3], [0.46, -0.26], [-0.14, -0.05],
        ]) {
          ctx.beginPath();
          ctx.arc(px * radius, py * radius, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Bacteria shapes
        // Bacillus with flagellum
        ctx.save();
        ctx.translate(-0.22 * radius, -0.1 * radius);
        ctx.fillStyle = '#7c3aed';
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.14, radius * 0.048, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5b21b6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.14, 2);
        ctx.bezierCurveTo(-radius * 0.24, -12, -radius * 0.34, 14, -radius * 0.44, 0);
        ctx.stroke();
        ctx.restore();

        // Diplococci spheres
        ctx.fillStyle = '#6d28d9';
        ctx.beginPath();
        ctx.arc(0.32 * radius, 0.2 * radius, radius * 0.05, 0, Math.PI * 2);
        ctx.arc(0.42 * radius, 0.24 * radius, radius * 0.05, 0, Math.PI * 2);
        ctx.fill();

        // Spirillum
        ctx.strokeStyle = '#db2777';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = -radius * 0.34; x <= -radius * 0.02; x += 3) {
          const y = 0.35 * radius + Math.sin(x * 0.18 + (streamPlaying ? timeSec * 3 : 0)) * 7;
          if (x === -radius * 0.34) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.restore(); // un-zoom
      if ('filter' in ctx) ctx.filter = 'none';

      // Clickable calibration pointer crosshair & organelle hotspot pins
      ctx.strokeStyle = 'rgba(12, 12, 12, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();

      for (const org of activeSlide.organelles) {
        const px = cx + org.rx * radius * Math.min(1.15, zoomFactor);
        const py = cy + org.ry * radius * Math.min(1.15, zoomFactor);
        const isSel = selectedOrganelle?.id === org.id;
        ctx.beginPath();
        ctx.arc(px, py, isSel ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#ff6b1a' : '#0c0c0c';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }

      ctx.restore(); // unclip circle

      // Eyepiece optical vignette & graduated reticle ring
      const vigGrad = ctx.createRadialGradient(cx, cy, radius * 0.74, cx, cy, radius);
      vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vigGrad.addColorStop(1, 'rgba(0,0,0,0.34)');
      ctx.fillStyle = vigGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 107, 26, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Scale bar readout (bottom-left of lens)
      const scaleUm = Math.round(activeSlide.scale100xUm * (40 / objective));
      ctx.fillStyle = '#f9f9f7';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${objective * 10}× TOTAL`, 14, 22);
      ctx.fillText(`Scale ≈ ${scaleUm} µm`, 14, h - 14);
      ctx.textAlign = 'right';
      ctx.fillStyle = focusErrorPx < 0.8 ? '#ff6b1a' : '#a1a1aa';
      ctx.fillText(focusErrorPx < 0.8 ? 'SHARP FOCUS' : 'ADJUST FOCUS', w - 14, 22);

      ctx.restore();
    },
    [
      activeSlide,
      diaphragm,
      focusErrorPx,
      mitosisIdx,
      objective,
      selectedOrganelle,
      slideId,
      streamPlaying,
      turgorPct,
    ]
  );

  // Clean lightweight animation loop ONLY when Microscope or Photosynthesis needs motion
  useEffect(() => {
    if (module === 'microscope') {
      if (!streamPlaying || (slideId !== 'elodea' && slideId !== 'bacteria')) {
        drawMicroscopeFrame(0);
        return;
      }
      let raf = 0;
      const t0 = performance.now();
      const tick = (now: number) => {
        drawMicroscopeFrame((now - t0) / 1000);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }
    return undefined;
  }, [drawMicroscopeFrame, module, slideId, streamPlaying]);

  useEffect(() => {
    if (module !== 'photosynthesis' || !photoPlaying) return;
    const timer = window.setInterval(() => {
      photoPhaseRef.current = (photoPhaseRef.current + 1) % 60;
      setPhotoTick((t) => (t + 1) % 60);
    }, 180);
    return () => window.clearInterval(timer);
  }, [module, photoPlaying]);

  const handleCanvasTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = scopeCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const radius = Math.min(rect.width, rect.height) * 0.44;
    const zoomFactor =
      objective === 4 ? 0.56 : objective === 10 ? 0.82 : objective === 40 ? 1.15 : 1.48;

    let best: OrganelleInfo | null = null;
    let bestD = 32;
    for (const org of activeSlide.organelles) {
      const ox = cx + org.rx * radius * Math.min(1.15, zoomFactor);
      const oy = cy + org.ry * radius * Math.min(1.15, zoomFactor);
      const d = Math.hypot(px - ox, py - oy);
      if (d < bestD) {
        bestD = d;
        best = org;
      }
    }
    if (best) {
      setSelectedOrganelle(best);
    }
  };

  // Module 2 Calculations: Photosynthesis rate
  const photoStats = useMemo(() => {
    const colorEff =
      wavelength === 'white'
        ? 1.0
        : wavelength === 'red'
        ? 0.92
        : wavelength === 'blue'
        ? 0.86
        : 0.18; // green is mostly reflected
    const tempCurve =
      tempC > 40
        ? Math.max(0, 1 - (tempC - 40) * 0.1)
        : Math.exp(-Math.pow((tempC - 30) / 17, 2));
    const lightCap = (lightPct / (lightPct + 24)) * 1.32;
    const co2Cap = (co2Level / (co2Level + 0.032)) * 1.4;
    const rateNorm = Math.min(1, colorEff * tempCurve * Math.min(lightCap, co2Cap));
    const bubblesPerMin = Math.round(rateNorm * 68);

    let limiting = 'Balanced Optimal Zone';
    if (tempC > 40) {
      limiting = 'Rubisco Enzyme Denaturation (> 40°C)';
    } else if (wavelength === 'green') {
      limiting = 'Green Wavelength Reflected by Chlorophyll';
    } else if (lightCap < co2Cap - 0.08 && lightPct < 65) {
      limiting = 'Light Intensity';
    } else if (co2Cap < lightCap - 0.08) {
      limiting = 'CO₂ Concentration (NaHCO₃)';
    } else if (tempC < 18) {
      limiting = 'Low Temperature (Slow Enzyme Kinetics)';
    }

    return { bubblesPerMin, rateNorm, limiting };
  }, [co2Level, lightPct, tempC, wavelength]);

  // Module 3 Calculations: Osmosis & Water Potential
  const osmosisStats = useMemo(() => {
    const cellMolarity = 0.3; // Iso-osmotic physiological reference ~0.30 M sucrose / saline
    const solutePotKpa = Math.round(-molarity * 2440); // -iCRT approx kPa at 25C
    const turgorKpa =
      molarity < cellMolarity ? Math.round((cellMolarity - molarity) * 1800) : 0;
    const tonicity =
      molarity < 0.25 ? 'Hypotonic' : molarity <= 0.35 ? 'Isotonic' : 'Hypertonic';
    const plantState =
      molarity < 0.25 ? 'Turgid (Firm)' : molarity <= 0.35 ? 'Flaccid' : 'Plasmolyzed';
    const animalState =
      molarity < 0.18
        ? 'Lysis / Burst Risk'
        : molarity < 0.25
        ? 'Swollen'
        : molarity <= 0.35
        ? 'Normal Biconcave'
        : 'Crenated (Shriveled)';
    return {
      solutePotKpa,
      turgorKpa,
      waterPotKpa: solutePotKpa + turgorKpa,
      tonicity,
      plantState,
      animalState,
    };
  }, [molarity]);

  // Module 4: Punnett & Transcription
  const punnett = useMemo(() => {
    const boxes = [
      p1[0] + p2[0],
      p1[0] + p2[1],
      p1[1] + p2[0],
      p1[1] + p2[1],
    ].map((g) => g.split('').sort().join('')); // 'tT' -> 'Tt'
    const counts = { TT: 0, Tt: 0, tt: 0 };
    for (const g of boxes) {
      if (g === 'TT') counts.TT++;
      else if (g === 'tt') counts.tt++;
      else counts.Tt++;
    }
    const tall = counts.TT + counts.Tt;
    return { boxes, counts, tall, dwarf: counts.tt };
  }, [p1, p2]);

  const dnaResult = useMemo(() => {
    const clean = dnaInput.toUpperCase().replace(/[^ATGC]/g, '').slice(0, 36);
    const dnaTriplets: string[] = [];
    const mrnaTriplets: string[] = [];
    const aminoAcids: string[] = [];
    const pairMap: Record<string, string> = { A: 'U', T: 'A', G: 'C', C: 'G' };

    for (let i = 0; i + 2 < clean.length; i += 3) {
      const d = clean.slice(i, i + 3);
      const m = d
        .split('')
        .map((b) => pairMap[b] || '?')
        .join('');
      dnaTriplets.push(d);
      mrnaTriplets.push(m);
      aminoAcids.push(CODON_TABLE[m] || 'Unknown');
    }
    return { clean, dnaTriplets, mrnaTriplets, aminoAcids };
  }, [dnaInput]);

  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-8">
      {/* Top Workbench Header & Module Switcher */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--inv)] text-[var(--or)]">
            <Microscope className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif-display text-2xl italic leading-tight text-[var(--ink)]">
              Virtual Biology &amp; Anatomy Lab
            </h2>
            <p className="text-xs text-[var(--mute)]">
              Microscope · Human Body 3D · Photosynthesis · Osmosis · Genetics &amp; DNA
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'microscope' as const, label: 'Microscope', icon: <Microscope className="h-4 w-4" /> },
            { id: 'humanbody' as const, label: 'Human Body 3D', icon: <HeartPulse className="h-4 w-4" /> },
            { id: 'photosynthesis' as const, label: 'Photosynthesis', icon: <Sun className="h-4 w-4" /> },
            { id: 'osmosis' as const, label: 'Osmosis Lab', icon: <Droplets className="h-4 w-4" /> },
            { id: 'genetics' as const, label: 'Genetics & DNA', icon: <Dna className="h-4 w-4" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModule(tab.id)}
              className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                module === tab.id ? 'slate-btn-or' : 'slate-btn'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* MODULE 0: HUMAN BODY 3D (Embedded inside Biology Lab, lazy-loaded for 3 GB RAM) */}
      {module === 'humanbody' && (
        <Suspense
          fallback={
            <div className="slate-card flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
              <HeartPulse className="mb-2 h-8 w-8 animate-pulse text-[var(--or)]" />
              <p className="text-sm font-semibold text-[var(--ink)]">Loading 3D Human Anatomy Atlas...</p>
              <p className="mt-1 text-xs text-[var(--mute)]">Preparing organs, procedural textures &amp; dissection engine</p>
            </div>
          }
        >
          <HumanBodyLabScreen embedded onToast={onToast} />
        </Suspense>
      )}

      {/* MODULE 1: COMPOUND MICROSCOPE */}
      {module === 'microscope' && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Slides & Optical Controls */}
          <div className="slate-card space-y-4 p-4 lg:col-span-5">
            <div>
              <div className="mb-2 text-xs font-semibold text-[var(--mute)]">Prepared Slides (06)</div>
              <div className="grid grid-cols-2 gap-2">
                {SLIDES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSlideId(s.id);
                      setSelectedOrganelle(s.organelles[0] || null);
                    }}
                    className={`min-h-[46px] rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                      slideId === s.id ? 'slate-btn-inv' : 'slate-btn'
                    }`}
                  >
                    <div className="truncate">{s.title}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--line)] pt-3">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--mute)]">
                <span>Objective Lens (10× Eyepiece)</span>
                <span className="font-mono text-[var(--or)] tabular-nums">{objective * 10}× Total</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {([4, 10, 40, 100] as ObjectivePower[]).map((pow) => (
                  <button
                    key={pow}
                    type="button"
                    onClick={() => setObjective(pow)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold tabular-nums ${
                      objective === pow ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    {pow}×
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-[var(--line)] pt-3">
              <div>
                <div className="mb-1 flex justify-between text-xs font-medium text-[var(--ink)]">
                  <span>Coarse Focus</span>
                  <span className="font-mono tabular-nums">{coarseFocus}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={coarseFocus}
                  onChange={(e) => setCoarseFocus(Number(e.target.value))}
                  className="w-full accent-[#ff6b1a]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-medium text-[var(--ink)]">
                  <span>Fine Focus</span>
                  <span className="font-mono tabular-nums">{fineFocus}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={fineFocus}
                  onChange={(e) => setFineFocus(Number(e.target.value))}
                  className="w-full accent-[#ff6b1a]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs font-medium text-[var(--ink)]">
                  <span>Iris Diaphragm Light</span>
                  <span className="font-mono tabular-nums">{diaphragm}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={diaphragm}
                  onChange={(e) => setDiaphragm(Number(e.target.value))}
                  className="w-full accent-[#ff6b1a]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCoarseFocus(targetCoarse);
                    setFineFocus(50);
                    onToast('Focused crisp plane');
                  }}
                  className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <Eye className="h-3.5 w-3.5 text-[var(--or)]" />
                  Auto Focus
                </button>
                {(slideId === 'elodea' || slideId === 'bacteria') && (
                  <button
                    type="button"
                    onClick={() => setStreamPlaying((v) => !v)}
                    className="slate-btn flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                  >
                    {streamPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {streamPlaying ? 'Pause Streaming' : 'Play Motion'}
                  </button>
                )}
              </div>
            </div>

            {slideId === 'mitosis' && (
              <div className="border-t border-[var(--line)] pt-3">
                <div className="mb-2 text-xs font-semibold text-[var(--mute)]">Mitosis Stage</div>
                <div className="flex flex-wrap gap-1.5">
                  {MITOSIS_STAGES.map((st, idx) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setMitosisIdx(idx)}
                      className={`min-h-[36px] rounded-xl px-2.5 text-xs font-semibold ${
                        mitosisIdx === idx ? 'slate-btn-or' : 'slate-btn'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-[var(--mute)]">{MITOSIS_STAGES[mitosisIdx].note}</p>
              </div>
            )}

            {slideId === 'stomata' && (
              <div className="border-t border-[var(--line)] pt-3">
                <div className="mb-1 flex justify-between text-xs font-medium text-[var(--ink)]">
                  <span>Guard Cell Turgor Pressure</span>
                  <span className="font-mono tabular-nums">{turgorPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={turgorPct}
                  onChange={(e) => setTurgorPct(Number(e.target.value))}
                  className="w-full accent-[#ff6b1a]"
                />
                <p className="mt-1 text-xs text-[var(--mute)]">
                  {turgorPct > 55
                    ? 'Stoma OPEN: Potassium influx & water entry swell guard cells.'
                    : turgorPct < 25
                    ? 'Stoma CLOSED: Water leaves guard cells to conserve moisture.'
                    : 'Stoma PARTIAL: Transitioning aperture equilibrium.'}
                </p>
              </div>
            )}
          </div>

          {/* Right Live Eyepiece + Organelle Inspector */}
          <div className="space-y-4 lg:col-span-7">
            <div className="slate-card overflow-hidden p-3">
              <canvas
                ref={scopeCanvasRef}
                onPointerDown={handleCanvasTap}
                className="block h-[340px] w-full cursor-crosshair rounded-xl sm:h-[380px]"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--mute)]">
                <span>
                  {activeSlide.subtitle} · {activeSlide.stain}
                </span>
                <span>Tap any pin inside the lens to inspect organelle</span>
              </div>
            </div>

            <div className="slate-card space-y-3 p-4">
              <div className="flex flex-wrap gap-1.5">
                {activeSlide.organelles.map((org) => (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => setSelectedOrganelle(org)}
                    className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${
                      selectedOrganelle?.id === org.id ? 'slate-btn-inv' : 'slate-btn'
                    }`}
                  >
                    {org.name}
                  </button>
                ))}
              </div>
              {selectedOrganelle ? (
                <div className="slate-subcard space-y-1.5 p-3.5">
                  <div className="text-sm font-bold text-[var(--ink)]">{selectedOrganelle.name}</div>
                  <p className="text-xs leading-relaxed text-[var(--ink)]">{selectedOrganelle.role}</p>
                  <p className="text-xs font-medium text-[var(--or)]">
                    Exam Key: {selectedOrganelle.examFact}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[var(--mute)]">
                  Select an organelle tag above or tap directly on the black/orange dot markers inside the microscope viewport.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODULE 2: PHOTOSYNTHESIS BENCH */}
      {module === 'photosynthesis' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="slate-card space-y-4 p-4 lg:col-span-5">
            <h3 className="text-sm font-bold text-[var(--ink)]">Abiotic Parameters</h3>

            <div>
              <div className="mb-1 flex justify-between text-xs font-medium">
                <span>Lamp Light Intensity</span>
                <span className="font-mono tabular-nums">{lightPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={lightPct}
                onChange={(e) => setLightPct(Number(e.target.value))}
                className="w-full accent-[#ff6b1a]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-medium">
                <span>Dissolved CO₂ (NaHCO₃)</span>
                <span className="font-mono tabular-nums">{co2Level.toFixed(2)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.1}
                step={0.01}
                value={co2Level}
                onChange={(e) => setCo2Level(Number(e.target.value))}
                className="w-full accent-[#ff6b1a]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-medium">
                <span>Water Bath Temperature</span>
                <span className="font-mono tabular-nums">{tempC}°C</span>
              </div>
              <input
                type="range"
                min={5}
                max={50}
                value={tempC}
                onChange={(e) => setTempC(Number(e.target.value))}
                className="w-full accent-[#ff6b1a]"
              />
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold text-[var(--mute)]">Light Wavelength Filter</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'white' as const, label: 'White Full Spectrum' },
                  { id: 'red' as const, label: 'Red (660 nm)' },
                  { id: 'blue' as const, label: 'Blue (450 nm)' },
                  { id: 'green' as const, label: 'Green (530 nm)' },
                ].map((wOpt) => (
                  <button
                    key={wOpt.id}
                    type="button"
                    onClick={() => setWavelength(wOpt.id)}
                    className={`min-h-[38px] rounded-xl px-2.5 text-xs font-semibold ${
                      wavelength === wOpt.id ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    {wOpt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 border-t border-[var(--line)] pt-3">
              <button
                type="button"
                onClick={() => setPhotoPlaying((v) => !v)}
                className="slate-btn-inv flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
              >
                {photoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {photoPlaying ? 'Pause Lamp' : 'Run Experiment'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightPct(75);
                  setCo2Level(0.06);
                  setTempC(28);
                  setWavelength('white');
                }}
                className="slate-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Optimal
              </button>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="chem-stage p-5">
              <div className="grid items-center gap-4 sm:grid-cols-2">
                {/* Hydrilla Beaker & Bubble SVG */}
                <svg viewBox="0 0 260 230" className="mx-auto h-56 w-full max-w-[260px]">
                  {/* Beaker glass */}
                  <rect
                    x="45"
                    y="35"
                    width="170"
                    height="170"
                    rx="10"
                    fill="rgba(255,255,255,0.45)"
                    stroke="#47505e"
                    strokeWidth="3"
                  />
                  {/* Water fill tinted gently by wavelength */}
                  <rect
                    x="48"
                    y="62"
                    width="164"
                    height="140"
                    fill={
                      wavelength === 'red'
                        ? 'rgba(239,68,68,0.16)'
                        : wavelength === 'blue'
                        ? 'rgba(59,130,246,0.18)'
                        : wavelength === 'green'
                        ? 'rgba(34,197,94,0.18)'
                        : 'rgba(186,230,253,0.38)'
                    }
                  />
                  {/* Inverted funnel + test tube */}
                  <polygon
                    points="85,180 175,180 142,108 118,108"
                    fill="rgba(255,255,255,0.45)"
                    stroke="#47505e"
                    strokeWidth="2"
                  />
                  <rect
                    x="118"
                    y="22"
                    width="24"
                    height="86"
                    rx="10"
                    fill="rgba(255,255,255,0.55)"
                    stroke="#47505e"
                    strokeWidth="2"
                  />
                  {/* Hydrilla sprigs */}
                  <path
                    d="M112,175 Q122,145 129,122 M148,175 Q138,148 131,125 M130,175 L130,118"
                    stroke="#15803d"
                    strokeWidth="4"
                    fill="none"
                    strokeLinecap="round"
                  />
                  {/* Rising O2 Bubbles */}
                  {photoStats.bubblesPerMin > 0 &&
                    Array.from({
                      length: Math.max(1, Math.min(8, Math.ceil(photoStats.bubblesPerMin / 9))),
                    }).map((_, idx) => {
                      const progress = ((photoTick + idx * 9) % 50) / 50;
                      const by = 114 - progress * 82;
                      const bx = 127 + (idx % 3 - 1) * 4;
                      return (
                        <circle
                          key={idx}
                          cx={bx}
                          cy={by}
                          r={3.2}
                          fill="#ffffff"
                          stroke="#ff6b1a"
                          strokeWidth="1.4"
                        />
                      );
                    })}
                </svg>

                {/* Live Telemetry Readout */}
                <div className="space-y-3">
                  <div className="chem-lcd p-4">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                      O₂ Gas Evolution Rate
                    </div>
                    <div className="mt-1 font-mono text-3xl font-bold text-white tabular-nums">
                      {photoStats.bubblesPerMin}{' '}
                      <span className="text-xs font-normal text-zinc-400">bubbles/min</span>
                    </div>
                  </div>
                  <div className="slate-subcard p-3.5">
                    <div className="text-[11px] font-semibold text-[var(--mute)]">
                      Active Limiting Factor (Blackman’s Law)
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[var(--or)]">
                      <Activity className="h-4 w-4 shrink-0" />
                      {photoStats.limiting}
                    </div>
                  </div>
                  <p className="font-mono text-[11px] text-[var(--mute)]">
                    6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ (Chlorophyll + Light)
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODULE 3: OSMOSIS & CELL TONICITY */}
      {module === 'osmosis' && (
        <div className="slate-card space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
            <div className="min-w-[260px] flex-1">
              <div className="mb-1 flex justify-between text-sm font-semibold">
                <span>External Sucrose Solution Concentration</span>
                <span className="font-mono text-[var(--or)] tabular-nums">
                  {molarity.toFixed(2)} M · {osmosisStats.tonicity}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={molarity}
                onChange={(e) => setMolarity(Number(e.target.value))}
                className="w-full accent-[#ff6b1a]"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-[var(--mute)]">
                <span>0.00 M (Distilled Water)</span>
                <span>0.30 M (Isotonic)</span>
                <span>1.00 M (Hypertonic Syrup)</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { label: '0.0 M Hypotonic', val: 0 },
                { label: '0.3 M Isotonic', val: 0.3 },
                { label: '0.8 M Hypertonic', val: 0.8 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setMolarity(p.val)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold ${
                    Math.abs(molarity - p.val) < 0.03 ? 'slate-btn-or' : 'slate-btn'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Plant Cell Comparison */}
            <div className="slate-subcard flex flex-col items-center p-4 text-center">
              <div className="text-sm font-bold text-[var(--ink)]">
                Plant Cell: {osmosisStats.plantState}
              </div>
              <svg viewBox="0 0 220 150" className="my-3 h-40 w-full max-w-[240px]">
                {/* Rigid Cell Wall */}
                <rect
                  x="25"
                  y="20"
                  width="170"
                  height="110"
                  rx="12"
                  fill="#dcfce7"
                  stroke="#166534"
                  strokeWidth="6"
                />
                {/* Plasma Membrane shrinks inward during hypertonic plasmolysis */}
                <rect
                  x={25 + Math.max(4, (molarity - 0.3) * 44)}
                  y={20 + Math.max(4, (molarity - 0.3) * 32)}
                  width={Math.max(55, 170 - Math.max(4, (molarity - 0.3) * 44) * 2)}
                  height={Math.max(36, 110 - Math.max(4, (molarity - 0.3) * 32) * 2)}
                  rx="16"
                  fill="#86efac"
                  stroke="#15803d"
                  strokeWidth="2.5"
                />
                {/* Central Vacuole */}
                <ellipse
                  cx="110"
                  cy="75"
                  rx={Math.max(18, 56 - molarity * 38)}
                  ry={Math.max(12, 34 - molarity * 22)}
                  fill="#bae6fd"
                  stroke="#0284c7"
                  strokeWidth="2"
                />
              </svg>
              <p className="text-xs text-[var(--mute)]">
                {molarity < 0.25
                  ? 'Water enters vacuole by endosmosis; cell wall exerts opposing Turgor Pressure preventing bursting.'
                  : molarity <= 0.35
                  ? 'Zero net water flow across tonoplast; plant cell is flaccid.'
                  : 'Water exits by exosmosis; plasma membrane pulls away from cell wall (Plasmolysis).'}
              </p>
            </div>

            {/* Animal RBC Comparison */}
            <div className="slate-subcard flex flex-col items-center p-4 text-center">
              <div className="text-sm font-bold text-[var(--ink)]">
                Red Blood Cell: {osmosisStats.animalState}
              </div>
              <svg viewBox="0 0 220 150" className="my-3 h-40 w-full max-w-[240px]">
                <circle
                  cx="110"
                  cy="75"
                  r={molarity < 0.25 ? 52 : molarity <= 0.35 ? 42 : 28}
                  fill="#f87171"
                  stroke="#991b1b"
                  strokeWidth={molarity < 0.18 ? 2 : 3}
                  strokeDasharray={molarity < 0.18 ? '6 4' : undefined}
                />
                {molarity >= 0.2 && (
                  <circle
                    cx="110"
                    cy="75"
                    r={molarity <= 0.35 ? 16 : 9}
                    fill="#fecaca"
                    opacity="0.7"
                  />
                )}
              </svg>
              <p className="text-xs text-[var(--mute)]">
                {molarity < 0.18
                  ? 'Without a cell wall, rapid water influx ruptures the fragile RBC membrane (Hemolysis).'
                  : molarity <= 0.35
                  ? 'Balanced 0.9% NaCl / 0.30 M saline preserves normal biconcave surface area.'
                  : 'Water escapes outward leaving spiked shriveled edges (Crenation).'}
              </p>
            </div>
          </div>

          <div className="chem-lcd grid grid-cols-3 gap-3 p-4 text-center font-mono">
            <div>
              <div className="text-[11px] text-zinc-400">External Ψs</div>
              <div className="text-lg font-bold text-white tabular-nums">{osmosisStats.solutePotKpa} kPa</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Wall Turgor Ψp</div>
              <div className="text-lg font-bold text-[#ff6b1a] tabular-nums">+{osmosisStats.turgorKpa} kPa</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Net Water Potential Ψw</div>
              <div className="text-lg font-bold text-white tabular-nums">{osmosisStats.waterPotKpa} kPa</div>
            </div>
          </div>
        </div>
      )}

      {/* MODULE 4: GENETICS & DNA CODON LAB */}
      {module === 'genetics' && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Punnett Square */}
          <div className="slate-card space-y-4 p-4 lg:col-span-5">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink)]">Mendelian Monohybrid Punnett Square</h3>
              <p className="text-xs text-[var(--mute)]">T = Tall Dominant · t = Dwarf Recessive</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <span>Parent 1:</span>
                {(['TT', 'Tt', 'tt'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setP1([g[0], g[1]])}
                    className={`min-h-[34px] rounded-lg px-2.5 font-mono ${
                      p1.join('') === g ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <span>Parent 2:</span>
                {(['TT', 'Tt', 'tt'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setP2([g[0], g[1]])}
                    className={`min-h-[34px] rounded-lg px-2.5 font-mono ${
                      p2.join('') === g ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono text-sm">
              <div className="flex items-center justify-center rounded-xl bg-[var(--card2)] p-2 text-xs text-[var(--mute)]">
                P1 \ P2
              </div>
              <div className="rounded-xl bg-[var(--inv)] p-2.5 font-bold text-[var(--invt)]">{p2[0]}</div>
              <div className="rounded-xl bg-[var(--inv)] p-2.5 font-bold text-[var(--invt)]">{p2[1]}</div>

              <div className="rounded-xl bg-[var(--inv)] p-2.5 font-bold text-[var(--invt)]">{p1[0]}</div>
              <div className="slate-subcard p-2.5 font-bold">{punnett.boxes[0]}</div>
              <div className="slate-subcard p-2.5 font-bold">{punnett.boxes[1]}</div>

              <div className="rounded-xl bg-[var(--inv)] p-2.5 font-bold text-[var(--invt)]">{p1[1]}</div>
              <div className="slate-subcard p-2.5 font-bold">{punnett.boxes[2]}</div>
              <div className="slate-subcard p-2.5 font-bold">{punnett.boxes[3]}</div>
            </div>

            <div className="slate-subcard space-y-1 p-3 text-xs tabular-nums">
              <div>
                <strong>Genotypic Ratio:</strong> TT ({punnett.counts.TT * 25}%) : Tt ({punnett.counts.Tt * 25}%) : tt ({punnett.counts.tt * 25}%)
              </div>
              <div className="text-[var(--or)] font-semibold">
                <strong>Phenotypic Ratio:</strong> {punnett.tall} Tall : {punnett.dwarf} Dwarf
              </div>
            </div>
          </div>

          {/* DNA -> mRNA -> Amino Acid Bench */}
          <div className="slate-card space-y-4 p-4 lg:col-span-7">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink)]">Central Dogma: DNA → mRNA → Polypeptide</h3>
              <p className="text-xs text-[var(--mute)]">
                Enter template DNA (3′ → 5′) bases (A, T, G, C) or load a genetics case study.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DNA_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => setDnaInput(pr.dna)}
                  className="slate-btn min-h-[36px] rounded-xl px-3 text-xs font-semibold"
                >
                  {pr.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={dnaInput}
              onChange={(e) => setDnaInput(e.target.value)}
              placeholder="e.g. TAC CTT GTA GAA"
              className="slate-input w-full px-3.5 py-2.5 font-mono text-sm font-bold tracking-wider uppercase"
            />

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {dnaResult.dnaTriplets.map((tri, idx) => {
                const mrna = dnaResult.mrnaTriplets[idx];
                const aa = dnaResult.aminoAcids[idx];
                return (
                  <div key={`${tri}-${idx}`} className="slate-subcard space-y-1 p-3 font-mono">
                    <div className="text-[11px] text-[var(--mute)]">DNA: {tri}</div>
                    <div className="text-sm font-bold text-[var(--ink)]">mRNA: {mrna}</div>
                    <div className="text-xs font-bold text-[var(--or)]">{aa}</div>
                  </div>
                );
              })}
            </div>

            <div className="slate-subcard p-3 text-xs text-[var(--mute)]">
              Rule: In RNA transcription, Adenine (A) pairs with <strong>Uracil (U)</strong> instead of Thymine (T); Cytosine (C) pairs with Guanine (G).
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
