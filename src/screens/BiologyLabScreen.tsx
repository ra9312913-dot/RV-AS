import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Crosshair,
  Dna,
  Droplets,
  Eye,
  FlaskConical,
  HeartPulse,
  Microscope,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Target,
  Trash2,
} from 'lucide-react';
import '../roboticsLab/roboticsLab.css';
import { getSafeDpr } from '../utils/deviceMemory';
import { BioAnatomy2DLab } from '../components/BioAnatomy2DLab';
import {
  BioDigestiveModule,
  BioEnzymesBioTestsModule,
  BioIconsReferenceStrip,
} from '../components/BioDigestiveEnzymesLab';

const HumanBodyLabScreen = lazy(() =>
  import('./HumanBodyLabScreen').then((m) => ({ default: m.HumanBodyLabScreen }))
);

export type BioModule =
  | 'microscope'
  | 'humanbody'
  | 'digestive'
  | 'enzymes'
  | 'photosynthesis'
  | 'osmosis'
  | 'genetics';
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
  swatchHex: string;
  organelles: OrganelleInfo[];
}

const SLIDES: SlideSpec[] = [
  {
    id: 'elodea',
    title: 'Elodea Leaf Cell',
    subtitle: 'Eukaryotic Plant Cell · Living Wet Mount',
    scale100xUm: 50,
    stain: 'Unstained natural chlorophyll green',
    swatchHex: '#2f8545',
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
    swatchHex: '#2563eb',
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
    swatchHex: '#be185d',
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
    swatchHex: '#15803d',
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
    swatchHex: '#ef4444',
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
    swatchHex: '#7c3aed',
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
  const [showLegacy3D, setShowLegacy3D] = useState<boolean>(false);

  useEffect(() => {
    setModule(initialModule);
  }, [initialModule]);

  // Module 1: Compound Microscope state
  const [slideId, setSlideId] = useState<SlideId>('elodea');
  const [objective, setObjective] = useState<ObjectivePower>(40);
  const [coarseFocus, setCoarseFocus] = useState<number>(68);
  const [fineFocus, setFineFocus] = useState<number>(50);
  const [diaphragm, setDiaphragm] = useState<number>(78);
  const [selectedOrganelle, setSelectedOrganelle] = useState<OrganelleInfo | null>(
    SLIDES[0].organelles[0]
  );
  const [scopeSideTab, setScopeSideTab] = useState<'organelles' | 'notes'>('organelles');
  const [showReticle, setShowReticle] = useState<boolean>(true);
  const [quizActive, setQuizActive] = useState<boolean>(false);
  const [quizTargetId, setQuizTargetId] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState<{ hits: number; tries: number }>({ hits: 0, tries: 0 });
  const [scopeObs, setScopeObs] = useState<
    Array<{ id: number; slide: string; mag: number; focusOk: boolean; organelle: string; scaleUm: number }>
  >([]);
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
  const [photoAxis, setPhotoAxis] = useState<'light' | 'co2' | 'temp'>('light');
  const [photoPoints, setPhotoPoints] = useState<
    Array<{ id: number; light: number; co2: number; temp: number; wave: WavelengthId; rate: number }>
  >([]);
  const photoPhaseRef = useRef<number>(0);
  const [photoTick, setPhotoTick] = useState<number>(0);

  // Module 3: Osmosis state
  const [molarity, setMolarity] = useState<number>(0.3);

  // Module 4: Genetics & DNA state
  const [crossMode, setCrossMode] = useState<'mono' | 'di'>('mono');
  const [p1, setP1] = useState<[string, string]>(['T', 't']);
  const [p2, setP2] = useState<[string, string]>(['T', 't']);
  const [diP1, setDiP1] = useState<string>('TtRr');
  const [diP2, setDiP2] = useState<string>('TtRr');
  const [dnaInput, setDnaInput] = useState<string>('TAC CTT GTA GAA');
  const [dnaBaseline, setDnaBaseline] = useState<string>('TAC CTT GTA GAA');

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

      // Clean monochrome dark microscope housing well matching Robotics Lab's dark code surface
      ctx.fillStyle = '#141414';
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
      grad.addColorStop(
        0.82,
        `rgb(${Math.round(lum * 0.92)}, ${Math.round(lum * 0.92)}, ${Math.round(lum * 0.88)})`
      );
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

      if (slideId === 'elodea') {
        const cellW = radius * 1.16;
        const cellH = radius * 0.74;
        ctx.fillStyle = '#d7ecd5';
        ctx.strokeStyle = '#2d5a34';
        ctx.lineWidth = 6;
        ctx.fillRect(-cellW / 2, -cellH / 2, cellW, cellH);
        ctx.strokeRect(-cellW / 2, -cellH / 2, cellW, cellH);

        ctx.strokeStyle = 'rgba(45, 90, 52, 0.35)';
        ctx.lineWidth = 3;
        ctx.strokeRect(-cellW / 2 - cellW, -cellH / 2, cellW, cellH);
        ctx.strokeRect(cellW / 2, -cellH / 2, cellW, cellH);
        ctx.strokeRect(-cellW / 2, -cellH / 2 - cellH, cellW, cellH);
        ctx.strokeRect(-cellW / 2, cellH / 2, cellW, cellH);

        ctx.fillStyle = 'rgba(182, 226, 240, 0.62)';
        ctx.strokeStyle = '#3c8ea8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(6, 4, cellW * 0.34, cellH * 0.31, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#70608c';
        ctx.beginPath();
        ctx.arc(-cellW * 0.32, cellH * 0.24, radius * 0.085, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#372a4f';
        ctx.beginPath();
        ctx.arc(-cellW * 0.32, cellH * 0.24, radius * 0.03, 0, Math.PI * 2);
        ctx.fill();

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

        ctx.fillStyle = 'rgba(30, 64, 175, 0.28)';
        for (let i = 0; i < 24; i++) {
          const ang = i * 1.9;
          const rr = ((i * 29) % 45) / 100 + 0.14;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * radius * rr * 0.9, Math.sin(ang) * radius * rr * 0.7, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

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
        ctx.fillStyle = '#1f2937';
        ctx.beginPath();
        ctx.ellipse(0, 0, aperture, radius * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();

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
        ctx.fillStyle = '#e0e7ff';
        ctx.strokeStyle = '#4338ca';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0.14 * radius, 0.06 * radius, radius * 0.145, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#312e81';
        for (const [lx, ly] of [
          [0.1, 0.02], [0.18, 0.04], [0.14, 0.12],
        ]) {
          ctx.beginPath();
          ctx.arc(lx * radius, ly * radius, radius * 0.04, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#7c3aed';
        for (const [px, py] of [
          [0.42, -0.3], [0.46, -0.26], [-0.14, -0.05],
        ]) {
          ctx.beginPath();
          ctx.arc(px * radius, py * radius, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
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

        ctx.fillStyle = '#6d28d9';
        ctx.beginPath();
        ctx.arc(0.32 * radius, 0.2 * radius, radius * 0.05, 0, Math.PI * 2);
        ctx.arc(0.42 * radius, 0.24 * radius, radius * 0.05, 0, Math.PI * 2);
        ctx.fill();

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

      ctx.restore();
      if ('filter' in ctx) ctx.filter = 'none';

      ctx.strokeStyle = 'rgba(12, 12, 12, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();

      if (showReticle) {
        ctx.strokeStyle = 'rgba(18, 18, 18, 0.34)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.8, cy);
        ctx.lineTo(cx + radius * 0.8, cy);
        ctx.moveTo(cx, cy - radius * 0.8);
        ctx.lineTo(cx, cy + radius * 0.8);
        for (let t = -8; t <= 8; t++) {
          if (t === 0) continue;
          const off = (t / 10) * radius;
          const tk = t % 2 === 0 ? 6 : 3;
          ctx.moveTo(cx + off, cy - tk);
          ctx.lineTo(cx + off, cy + tk);
          ctx.moveTo(cx - tk, cy + off);
          ctx.lineTo(cx + tk, cy + off);
        }
        ctx.stroke();
      }

      for (const org of activeSlide.organelles) {
        const px = cx + org.rx * radius * Math.min(1.15, zoomFactor);
        const py = cy + org.ry * radius * Math.min(1.15, zoomFactor);
        const isSel = !quizActive && selectedOrganelle?.id === org.id;
        ctx.beginPath();
        ctx.arc(px, py, isSel ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? '#ff6b1a' : '#0c0c0c';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }

      ctx.restore();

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
      ctx.strokeStyle = 'rgba(255, 107, 26, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const scaleUm = Math.round(activeSlide.scale100xUm * (40 / objective));
      ctx.fillStyle = '#f2f2ef';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText(`${objective * 10}× TOTAL`, 14, 22);
      ctx.fillText(
        showReticle ? `Scale ≈ ${scaleUm} µm · 1 div = ${(scaleUm / 16).toFixed(1)} µm` : `Scale ≈ ${scaleUm} µm`,
        14,
        h - 14
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = focusErrorPx < 0.8 ? '#ff6b1a' : '#8d8d89';
      ctx.fillText(focusErrorPx < 0.8 ? 'SHARP FOCUS' : 'ADJUST FOCUS', w - 14, 22);

      ctx.restore();
    },
    [
      activeSlide,
      diaphragm,
      focusErrorPx,
      mitosisIdx,
      objective,
      quizActive,
      selectedOrganelle,
      showReticle,
      slideId,
      streamPlaying,
      turgorPct,
    ]
  );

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
      if (quizActive && quizTargetId) {
        if (best.id === quizTargetId) {
          setQuizScore((s) => ({ hits: s.hits + 1, tries: s.tries + 1 }));
          onToast(`Correct! Found ${best.name}`);
          const pool = activeSlide.organelles.filter((o) => o.id !== best.id);
          const next = pool[Math.floor(Math.random() * pool.length)] || activeSlide.organelles[0];
          setQuizTargetId(next?.id || null);
        } else {
          setQuizScore((s) => ({ ...s, tries: s.tries + 1 }));
          onToast(`That is ${best.name} — try locating the target!`);
        }
      } else {
        setScopeSideTab('organelles');
      }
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
        : 0.18;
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
    const cellMolarity = 0.3;
    const solutePotKpa = Math.round(-molarity * 2440);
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
    ].map((g) => g.split('').sort().join(''));
    const counts = { TT: 0, Tt: 0, tt: 0 };
    for (const g of boxes) {
      if (g === 'TT') counts.TT++;
      else if (g === 'tt') counts.tt++;
      else counts.Tt++;
    }
    const tall = counts.TT + counts.Tt;
    return { boxes, counts, tall, dwarf: counts.tt };
  }, [p1, p2]);

  const dihybrid = useMemo(() => {
    const getGametes = (geno: string) => {
      const a1 = geno[0] || 'T';
      const a2 = geno[1] || 't';
      const b1 = geno[2] || 'R';
      const b2 = geno[3] || 'r';
      return [a1 + b1, a1 + b2, a2 + b1, a2 + b2];
    };
    const normPair = (x: string, y: string) => (x <= y ? x + y : y + x);
    const g1 = getGametes(diP1);
    const g2 = getGametes(diP2);
    const grid: string[][] = [];
    let tallRound = 0;
    let tallWrinkled = 0;
    let dwarfRound = 0;
    let dwarfWrinkled = 0;
    for (let r = 0; r < 4; r++) {
      const row: string[] = [];
      for (let c = 0; c < 4; c++) {
        const tPair = normPair(g1[r][0], g2[c][0]);
        const rPair = normPair(g1[r][1], g2[c][1]);
        const g = tPair + rPair;
        row.push(g);
        const isTall = tPair.includes('T');
        const isRound = rPair.includes('R');
        if (isTall && isRound) tallRound++;
        else if (isTall && !isRound) tallWrinkled++;
        else if (!isTall && isRound) dwarfRound++;
        else dwarfWrinkled++;
      }
      grid.push(row);
    }
    return { g1, g2, grid, tallRound, tallWrinkled, dwarfRound, dwarfWrinkled };
  }, [diP1, diP2]);

  const dnaResult = useMemo(() => {
    const clean = dnaInput.toUpperCase().replace(/[^ATGC]/g, '').slice(0, 36);
    const baseClean = dnaBaseline.toUpperCase().replace(/[^ATGC]/g, '').slice(0, 36);
    const dnaTriplets: string[] = [];
    const mrnaTriplets: string[] = [];
    const aminoAcids: string[] = [];
    const baseAminoAcids: string[] = [];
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

      const bd = baseClean.slice(i, i + 3);
      const bm =
        bd.length === 3
          ? bd
              .split('')
              .map((b) => pairMap[b] || '?')
              .join('')
          : '';
      baseAminoAcids.push(bm ? CODON_TABLE[bm] || 'Unknown' : '');
    }
    return { clean, dnaTriplets, mrnaTriplets, aminoAcids, baseAminoAcids };
  }, [dnaBaseline, dnaInput]);

  const scaleUm = Math.round(activeSlide.scale100xUm * (40 / objective));

  return (
    <div className="rl-root flex min-h-full flex-col">
      {/* Sticky Top Header Bar — Exact Robotics Lab Monochrome Chrome */}
      <header className="top">
        <button
          type="button"
          className="brand"
          onClick={() => setModule('microscope')}
        >
          <Microscope className="ico brand__mark" aria-hidden="true" />
          <span className="brand__name">Biology Lab</span>
        </button>

        <nav className="nav" aria-label="Biology Lab modules">
          {[
            { id: 'microscope' as const, label: 'Microscope', icon: <Microscope className="ico" /> },
            { id: 'humanbody' as const, label: 'Human Anatomy 2D', icon: <HeartPulse className="ico" /> },
            { id: 'digestive' as const, label: 'Digestive & 3D Organs', icon: <Activity className="ico" /> },
            { id: 'enzymes' as const, label: 'Enzymes & BioTests', icon: <FlaskConical className="ico" /> },
            { id: 'photosynthesis' as const, label: 'Photosynthesis', icon: <Sun className="ico" /> },
            { id: 'osmosis' as const, label: 'Osmosis Lab', icon: <Droplets className="ico" /> },
            { id: 'genetics' as const, label: 'Genetics & DNA', icon: <Dna className="ico" /> },
          ].map((tab) => {
            const active = module === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setModule(tab.id)}
                aria-pressed={active}
                className={`nav__link gap-1.5 ${active ? 'is-active' : ''}`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* MODULE 0: HUMAN ANATOMY 2D (BodyVista Living Anatomy + Live Heartbeat & Optional 3D) */}
      {module === 'humanbody' && !showLegacy3D && (
        <BioAnatomy2DLab onToast={onToast} onOpen3D={() => setShowLegacy3D(true)} />
      )}

      {module === 'humanbody' && showLegacy3D && (
        <div className="flex flex-col">
          <div className="wrap wrap--page" style={{ paddingTop: 14, paddingBottom: 6, minHeight: 'auto' }}>
            <button
              type="button"
              onClick={() => setShowLegacy3D(false)}
              className="btn btn--sm"
            >
              ← Back to 2D Living Anatomy
            </button>
          </div>
          <Suspense
            fallback={
              <div className="wrap wrap--page flex items-center justify-center py-20">
                <div className="frost max-w-md p-6 text-center">
                  <p className="kicker">3D Anatomy Engine</p>
                  <p className="mt-2 font-[var(--serif)] text-lg font-semibold">
                    Loading 3D Human Anatomy Atlas…
                  </p>
                  <p className="muted mt-1 text-xs">
                    Preparing organs, procedural textures &amp; dissection engine
                  </p>
                </div>
              </div>
            }
          >
            <HumanBodyLabScreen embedded onToast={onToast} />
          </Suspense>
        </div>
      )}

      {/* MODULE 0B: DIGESTIVE TRACT & 3D ORGANS STUDIO */}
      {module === 'digestive' && <BioDigestiveModule onToast={onToast} />}

      {/* MODULE 0C: ENZYME KINETICS & MACROMOLECULE WET-BENCH TESTS */}
      {module === 'enzymes' && <BioEnzymesBioTestsModule onToast={onToast} />}

      {/* MODULE 1: COMPOUND MICROSCOPE — Exact Robotics Lab 3-Column Workbench Frame */}
      {module === 'microscope' && (
        <section className="labsec rl-page">
          <div className="wrap wrap--page">
            <header className="sec-head">
              <p className="kicker">
                <span className="kicker__n">01</span>Optical Instrumentation · Compound Light Microscope
              </p>
              <h2>Inspect stained specimens &amp; organelles</h2>
              <p className="lead">
                Select a prepared slide from the tray, dial coarse and fine focus knobs with the iris diaphragm, and tap organelles directly inside the eyepiece.
              </p>
            </header>

            <div className="lab__frame">
              <div id="lab-root" className="lab" style={{ height: 'auto', minHeight: 600 }}>
                {/* Workbench Top Control Bar */}
                <div className="lab-bar">
                  <div className="lab-bar-l">
                    <div className="lab-title">
                      <b>{activeSlide.title}</b>
                      <span>
                        {activeSlide.subtitle} · {activeSlide.stain}
                      </span>
                    </div>
                  </div>

                  <div className="lab-bar-r">
                    <div className="lab-seg" role="group" aria-label="Objective Lens">
                      {([4, 10, 40, 100] as ObjectivePower[]).map((pow) => (
                        <button
                          key={pow}
                          type="button"
                          onClick={() => setObjective(pow)}
                          className={`lab-tool-btn tabular-nums ${objective === pow ? 'is-on' : ''}`}
                        >
                          {pow}×
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowReticle((v) => !v)}
                      className={`lab-btn flex items-center gap-1.5 ${showReticle ? 'is-on' : ''}`}
                      title="Toggle ocular micrometer scale reticle"
                    >
                      <Crosshair className="ico" />
                      Grid µm
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!quizActive) {
                          const target = activeSlide.organelles[0];
                          setQuizActive(true);
                          setQuizTargetId(target?.id || null);
                          setQuizScore({ hits: 0, tries: 0 });
                          onToast(`Quiz started: Locate ${target?.name || 'organelle'}`);
                        } else {
                          setQuizActive(false);
                          setQuizTargetId(null);
                        }
                      }}
                      className={`lab-btn flex items-center gap-1.5 ${quizActive ? 'is-on' : ''}`}
                    >
                      <Target className="ico" />
                      {quizActive ? 'End Quiz' : 'Quiz'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCoarseFocus(targetCoarse);
                        setFineFocus(50);
                        onToast('Focused crisp plane');
                      }}
                      className="lab-btn lab-primary flex items-center gap-1.5"
                    >
                      <Eye className="ico" />
                      Auto Focus
                    </button>

                    {(slideId === 'elodea' || slideId === 'bacteria') && (
                      <button
                        type="button"
                        onClick={() => setStreamPlaying((v) => !v)}
                        className={`lab-btn flex items-center gap-1.5 ${streamPlaying ? 'is-on' : ''}`}
                      >
                        {streamPlaying ? <Pause className="ico" /> : <Play className="ico" />}
                        {streamPlaying ? 'Pause' : 'Play'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Workbench 3-Column Body */}
                <div className="lab-main">
                  {/* Left Palette: Prepared Slides & Optical Sliders */}
                  <aside className="lab-palette">
                    <h4>Prepared Slides (06)</h4>
                    {SLIDES.map((s) => {
                      const active = slideId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSlideId(s.id);
                            setSelectedOrganelle(s.organelles[0] || null);
                            if (quizActive) {
                              setQuizTargetId(s.organelles[0]?.id || null);
                            }
                          }}
                          className="lab-part"
                          style={
                            active
                              ? {
                                  borderColor: 'var(--accent)',
                                  background: 'var(--accent-soft)',
                                }
                              : undefined
                          }
                        >
                          <i style={{ ['--c' as string]: s.swatchHex }} />
                          <span>
                            <b>{s.title}</b>
                            <small>{s.scale100xUm} µm base</small>
                          </span>
                        </button>
                      );
                    })}

                    <h4>Optical Knobs</h4>
                    <div className="note space-y-2.5">
                      <label className="hw-slider">
                        <span>
                          <span>Coarse Focus</span>
                          <em className="tabular-nums">{coarseFocus}%</em>
                        </span>
                        <input
                          type="range"
                          min={15}
                          max={100}
                          value={coarseFocus}
                          onChange={(e) => setCoarseFocus(Number(e.target.value))}
                        />
                      </label>

                      <label className="hw-slider">
                        <span>
                          <span>Fine Focus</span>
                          <em className="tabular-nums">{fineFocus}%</em>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={fineFocus}
                          onChange={(e) => setFineFocus(Number(e.target.value))}
                        />
                      </label>

                      <label className="hw-slider">
                        <span>
                          <span>Iris Diaphragm</span>
                          <em className="tabular-nums">{diaphragm}%</em>
                        </span>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          value={diaphragm}
                          onChange={(e) => setDiaphragm(Number(e.target.value))}
                        />
                      </label>
                    </div>

                    {slideId === 'stomata' && (
                      <>
                        <h4>Stomatal Aperture</h4>
                        <div className="note space-y-1.5">
                          <label className="hw-slider">
                            <span>
                              <span>Guard Cell Turgor</span>
                              <em className="tabular-nums">{turgorPct}%</em>
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={turgorPct}
                              onChange={(e) => setTurgorPct(Number(e.target.value))}
                            />
                          </label>
                          <p>
                            {turgorPct > 55
                              ? 'Stoma OPEN: K+ influx drives endosmosis.'
                              : turgorPct < 25
                              ? 'Stoma CLOSED: Turgor loss seals pore.'
                              : 'Partial aperture transition.'}
                          </p>
                        </div>
                      </>
                    )}
                  </aside>

                  {/* Center Optical Stage */}
                  <div className="lab-stage flex flex-col items-center justify-center p-4" style={{ minHeight: 440 }}>
                    {quizActive && quizTargetId ? (
                      <div
                        className="lab-hint warn"
                        style={{ position: 'relative', top: 0, left: 0, transform: 'none', marginBottom: 12 }}
                      >
                        Find &amp; tap:{' '}
                        <strong>
                          {activeSlide.organelles.find((o) => o.id === quizTargetId)?.name || 'Organelle'}
                        </strong>{' '}
                        · Score {quizScore.hits}/{quizScore.tries}
                      </div>
                    ) : (
                      <div
                        className={`lab-hint ${focusErrorPx >= 0.8 ? 'warn' : ''}`}
                        style={{ position: 'relative', top: 0, left: 0, transform: 'none', marginBottom: 12 }}
                      >
                        {objective * 10}× Total Magnification · Scale ≈ {scaleUm} µm ·{' '}
                        {focusErrorPx < 0.8 ? 'Sharp Focus Locked' : 'Tune Focus Knobs'}
                      </div>
                    )}

                    <div className="w-full max-w-[460px] overflow-hidden rounded-2xl border border-[var(--line-2)] shadow-lg">
                      <canvas
                        ref={scopeCanvasRef}
                        onPointerDown={handleCanvasTap}
                        className="block h-[350px] w-full cursor-crosshair sm:h-[395px]"
                      />
                    </div>

                    {slideId === 'mitosis' && (
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                        {MITOSIS_STAGES.map((st, idx) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setMitosisIdx(idx)}
                            className={`btn btn--sm ${
                              mitosisIdx === idx ? 'btn--accent' : 'btn--ghost'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right Inspector Drawer */}
                  <aside className="lab-side">
                    <div className="lab-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={scopeSideTab === 'organelles'}
                        onClick={() => setScopeSideTab('organelles')}
                        className={scopeSideTab === 'organelles' ? 'on' : ''}
                      >
                        Organelles ({activeSlide.organelles.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={scopeSideTab === 'notes'}
                        onClick={() => setScopeSideTab('notes')}
                        className={scopeSideTab === 'notes' ? 'on' : ''}
                      >
                        Specimen Spec
                      </button>
                    </div>

                    <div className="lab-pane">
                      {scopeSideTab === 'organelles' ? (
                        <>
                          <p className="lab-goal">{activeSlide.title}</p>
                          <p className="lab-intro">
                            Tap any marker inside the circular eyepiece or pick an organelle chip below.
                          </p>

                          <div className="lab-drive">
                            <small>Pinned Structures</small>
                            {activeSlide.organelles.map((org) => (
                              <button
                                key={org.id}
                                type="button"
                                onClick={() => setSelectedOrganelle(org)}
                                className={selectedOrganelle?.id === org.id ? 'on' : ''}
                              >
                                {org.name}
                              </button>
                            ))}
                          </div>

                          {selectedOrganelle ? (
                            <div className="lab-pin space-y-2.5">
                              <div>
                                <b>{selectedOrganelle.name}</b>
                                <span>{activeSlide.subtitle.split('·')[0].trim()}</span>
                              </div>
                              <p>{selectedOrganelle.role}</p>
                              <div className="lab-erc warn" style={{ marginBottom: 0 }}>
                                <strong>Exam Key:</strong> {selectedOrganelle.examFact}
                              </div>
                            </div>
                          ) : (
                            <p className="lab-muted mt-3">
                              Select any organelle above to view function and exam notes.
                            </p>
                          )}

                          {slideId === 'mitosis' && (
                            <div className="lab-erc ok mt-3">
                              <strong>{MITOSIS_STAGES[mitosisIdx].label}:</strong>{' '}
                              {MITOSIS_STAGES[mitosisIdx].note}
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          <h6>Optical Calibration</h6>
                          <dl className="specs">
                            <div className="specs__row">
                              <dt>Total Power</dt>
                              <dd className="tabular-nums">{objective * 10}× (10× × {objective}×)</dd>
                            </div>
                            <div className="specs__row">
                              <dt>Scale Bar</dt>
                              <dd className="tabular-nums">≈ {scaleUm} µm across field</dd>
                            </div>
                            <div className="specs__row">
                              <dt>Staining</dt>
                              <dd>{activeSlide.stain}</dd>
                            </div>
                            <div className="specs__row">
                              <dt>Plane Target</dt>
                              <dd className="tabular-nums">Coarse {targetCoarse}% · Fine 50%</dd>
                            </div>
                          </dl>

                          <h6>Observation Log ({scopeObs.length})</h6>
                          <button
                            type="button"
                            onClick={() => {
                              setScopeObs((prev) => [
                                {
                                  id: Date.now(),
                                  slide: activeSlide.title,
                                  mag: objective * 10,
                                  focusOk: focusErrorPx < 0.8,
                                  organelle: selectedOrganelle?.name || 'General Field',
                                  scaleUm,
                                },
                                ...prev.slice(0, 9),
                              ]);
                              onToast('Microscope observation logged');
                            }}
                            className="lab-btn lab-primary mb-2.5 flex w-full items-center justify-center gap-1.5"
                          >
                            <Plus className="ico" />
                            Capture Observation
                          </button>

                          {scopeObs.length > 0 ? (
                            <div className="mb-3 space-y-1.5">
                              {scopeObs.map((obs) => (
                                <div
                                  key={obs.id}
                                  className="flex items-start justify-between gap-2 rounded-lg border border-[var(--line)] bg-white px-2.5 py-2 text-[11px]"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-[var(--ink)]">
                                      {obs.slide} · {obs.mag}×
                                    </div>
                                    <div className="truncate text-[var(--muted)]">
                                      {obs.organelle} · {obs.scaleUm} µm ·{' '}
                                      {obs.focusOk ? 'Sharp' : 'Blurry'}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setScopeObs((p) => p.filter((x) => x.id !== obs.id))}
                                    className="shrink-0 p-1 text-[var(--muted)] hover:text-red-600"
                                    aria-label="Delete observation"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="lab-muted mb-3 text-[11px]">
                              Focus specimen and tap Capture Observation to save lab notes.
                            </p>
                          )}

                          <h6>Microscopy Checklist</h6>
                          <ul className="lab-learn">
                            <li>Scan lowest 40× total magnification before shifting to 400×/1000×.</li>
                            <li>Never rack coarse knob upward blindly under 100× oil immersion.</li>
                            <li>Balance iris diaphragm contrast rather than over-exposing unstained cells.</li>
                          </ul>
                        </>
                      )}
                    </div>
                  </aside>
                </div>
              </div>
            </div>

            <BioIconsReferenceStrip onToast={onToast} />
          </div>
        </section>
      )}

      {/* MODULE 2: PHOTOSYNTHESIS — Robotics Lab Workbench + KPI Tiles */}
      {module === 'photosynthesis' && (
        <section className="labsec rl-page">
          <div className="wrap wrap--page">
            <header className="sec-head">
              <p className="kicker">
                <span className="kicker__n">03</span>Plant Physiology · Hydrilla Oxygen Assay
              </p>
              <h2>Photosynthesis &amp; limiting factors</h2>
              <p className="lead">
                Adjust irradiance intensity, dissolved bicarbonate CO₂, temperature, and spectral wavelength filter to test Blackman’s Law of Limiting Factors.
              </p>
            </header>

            <div className="lab__frame">
              <div id="lab-root" className="lab" style={{ height: 'auto', minHeight: 540 }}>
                <div className="lab-bar">
                  <div className="lab-bar-l">
                    <div className="lab-title">
                      <b>Hydrilla Funnel Rig</b>
                      <span>6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂</span>
                    </div>
                  </div>
                  <div className="lab-bar-r">
                    <div className="lab-seg" role="group" aria-label="Wavelength filter">
                      {[
                        { id: 'white' as const, label: 'White' },
                        { id: 'red' as const, label: 'Red 660' },
                        { id: 'blue' as const, label: 'Blue 450' },
                        { id: 'green' as const, label: 'Green 530' },
                      ].map((wOpt) => (
                        <button
                          key={wOpt.id}
                          type="button"
                          onClick={() => setWavelength(wOpt.id)}
                          className={`lab-tool-btn ${wavelength === wOpt.id ? 'is-on' : ''}`}
                        >
                          {wOpt.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoPoints((prev) => [
                          ...prev.slice(-14),
                          {
                            id: Date.now(),
                            light: lightPct,
                            co2: co2Level,
                            temp: tempC,
                            wave: wavelength,
                            rate: photoStats.bubblesPerMin,
                          },
                        ]);
                        onToast(`Plotted ${photoStats.bubblesPerMin} bubbles/min`);
                      }}
                      className="lab-btn flex items-center gap-1.5"
                    >
                      <Plus className="ico" />
                      Plot Point
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoPlaying((v) => !v)}
                      className={`lab-btn lab-primary flex items-center gap-1.5 ${
                        photoPlaying ? 'is-stop' : ''
                      }`}
                    >
                      {photoPlaying ? <Pause className="ico" /> : <Play className="ico" />}
                      {photoPlaying ? 'Pause Lamp' : 'Run Assay'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLightPct(75);
                        setCo2Level(0.06);
                        setTempC(28);
                        setWavelength('white');
                      }}
                      className="lab-btn flex items-center gap-1.5"
                    >
                      <RotateCcw className="ico" />
                      Reset
                    </button>
                  </div>
                </div>

                <div className="lab-main">
                  {/* Controls */}
                  <aside className="lab-palette">
                    <h4>Abiotic Inputs</h4>
                    <div className="note space-y-3">
                      <label className="hw-slider">
                        <span>
                          <span>Light Intensity</span>
                          <em className="tabular-nums">{lightPct}%</em>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={lightPct}
                          onChange={(e) => setLightPct(Number(e.target.value))}
                        />
                      </label>

                      <label className="hw-slider">
                        <span>
                          <span>Dissolved CO₂</span>
                          <em className="tabular-nums">{co2Level.toFixed(2)}%</em>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={0.1}
                          step={0.01}
                          value={co2Level}
                          onChange={(e) => setCo2Level(Number(e.target.value))}
                        />
                      </label>

                      <label className="hw-slider">
                        <span>
                          <span>Bath Temp</span>
                          <em className="tabular-nums">{tempC} °C</em>
                        </span>
                        <input
                          type="range"
                          min={5}
                          max={50}
                          value={tempC}
                          onChange={(e) => setTempC(Number(e.target.value))}
                        />
                      </label>
                    </div>

                    <h4>Spectral Absorption</h4>
                    <div className="note">
                      <p>
                        Chlorophyll a &amp; b strongly absorb <strong>blue (~450 nm)</strong> and{' '}
                        <strong>red (~660 nm)</strong> light while reflecting green photons.
                      </p>
                    </div>
                  </aside>

                  {/* Center Rig Stage */}
                  <div className="lab-stage flex flex-col items-center justify-center p-6" style={{ minHeight: 420 }}>
                    <div
                      className="lab-hint"
                      style={{ position: 'relative', top: 0, left: 0, transform: 'none', marginBottom: 12 }}
                    >
                      Spectrum: {wavelength.toUpperCase()} · {photoStats.bubblesPerMin} O₂ bubbles/min
                    </div>
                    <svg viewBox="0 0 260 230" className="mx-auto h-64 w-full max-w-[300px]">
                      <rect
                        x="45"
                        y="35"
                        width="170"
                        height="170"
                        rx="10"
                        fill="rgba(255,255,255,0.6)"
                        stroke="var(--ink-dim)"
                        strokeWidth="2.8"
                      />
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
                            : 'rgba(186,230,253,0.42)'
                        }
                      />
                      <polygon
                        points="85,180 175,180 142,108 118,108"
                        fill="rgba(255,255,255,0.52)"
                        stroke="var(--ink-dim)"
                        strokeWidth="2"
                      />
                      <rect
                        x="118"
                        y="22"
                        width="24"
                        height="86"
                        rx="10"
                        fill="rgba(255,255,255,0.65)"
                        stroke="var(--ink-dim)"
                        strokeWidth="2"
                      />
                      <path
                        d="M112,175 Q122,145 129,122 M148,175 Q138,148 131,125 M130,175 L130,118"
                        stroke="#15803d"
                        strokeWidth="4"
                        fill="none"
                        strokeLinecap="round"
                      />
                      {photoStats.bubblesPerMin > 0 &&
                        Array.from({
                          length: Math.max(1, Math.min(8, Math.ceil(photoStats.bubblesPerMin / 9))),
                        }).map((_, idx) => {
                          const progress = ((photoTick + idx * 9) % 50) / 50;
                          const by = 114 - progress * 82;
                          const bx = 127 + ((idx % 3) - 1) * 4;
                          return (
                            <circle
                              key={idx}
                              cx={bx}
                              cy={by}
                              r={3.2}
                              fill="#ffffff"
                              stroke="#ff6b1a"
                              strokeWidth="1.5"
                            />
                          );
                        })}
                    </svg>
                  </div>

                  {/* Right Telemetry Pane */}
                  <aside className="lab-side">
                    <div className="lab-tabs">
                      <button type="button" className="on">
                        Telemetry &amp; Rate
                      </button>
                    </div>
                    <div className="lab-pane space-y-4">
                      <dl className="tiles">
                        <div className="tile">
                          <dt>O₂ Evolution</dt>
                          <dd>{photoStats.bubblesPerMin} /min</dd>
                        </div>
                        <div className="tile">
                          <dt>Efficiency</dt>
                          <dd>{Math.round(photoStats.rateNorm * 100)}%</dd>
                        </div>
                      </dl>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <h6 className="m-0">Blackman Rate Curve ({photoPoints.length})</h6>
                          {photoPoints.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setPhotoPoints([])}
                              className="font-mono text-[10px] font-semibold text-[var(--muted)] hover:text-red-600"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="mb-2 flex gap-1">
                          {(
                            [
                              { id: 'light', label: 'Light' },
                              { id: 'co2', label: 'CO₂' },
                              { id: 'temp', label: 'Temp' },
                            ] as const
                          ).map((ax) => (
                            <button
                              key={ax.id}
                              type="button"
                              onClick={() => setPhotoAxis(ax.id)}
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                photoAxis === ax.id
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                                  : 'border-[var(--line)] bg-white text-[var(--muted)]'
                              }`}
                            >
                              vs {ax.label}
                            </button>
                          ))}
                        </div>
                        <div className="rounded-lg border border-[var(--line)] bg-white p-2">
                          {(() => {
                            const w = 220;
                            const h = 104;
                            const padL = 24;
                            const padR = 10;
                            const padT = 8;
                            const padB = 18;
                            const pw = w - padL - padR;
                            const ph = h - padT - padB;
                            const getX = (pt: (typeof photoPoints)[number]) => {
                              if (photoAxis === 'light') return pt.light / 100;
                              if (photoAxis === 'co2') return pt.co2 / 0.1;
                              return (pt.temp - 5) / 45;
                            };
                            const curPt = {
                              id: 0,
                              light: lightPct,
                              co2: co2Level,
                              temp: tempC,
                              wave: wavelength,
                              rate: photoStats.bubblesPerMin,
                            };
                            const sorted = [...photoPoints].sort((a, b) => getX(a) - getX(b));
                            const poly = sorted
                              .map((p) => {
                                const px = padL + getX(p) * pw;
                                const py = padT + ph - (Math.min(70, p.rate) / 70) * ph;
                                return `${px.toFixed(1)},${py.toFixed(1)}`;
                              })
                              .join(' ');
                            const cxCur = padL + getX(curPt) * pw;
                            const cyCur = padT + ph - (Math.min(70, curPt.rate) / 70) * ph;
                            return (
                              <svg viewBox={`0 0 ${w} ${h}`} className="h-28 w-full">
                                <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="#cbd5e1" strokeWidth="1" />
                                <line x1={padL} y1={padT + ph} x2={padL + pw} y2={padT + ph} stroke="#cbd5e1" strokeWidth="1" />
                                {sorted.length >= 2 && (
                                  <polyline fill="none" stroke="#ff6b1a" strokeWidth="1.8" points={poly} />
                                )}
                                {sorted.map((p) => {
                                  const px = padL + getX(p) * pw;
                                  const py = padT + ph - (Math.min(70, p.rate) / 70) * ph;
                                  return (
                                    <circle
                                      key={p.id}
                                      cx={px}
                                      cy={py}
                                      r={3}
                                      fill="#0c0c0c"
                                      stroke="#ffffff"
                                      strokeWidth="1"
                                    />
                                  );
                                })}
                                <circle
                                  cx={cxCur}
                                  cy={cyCur}
                                  r={3.8}
                                  fill="#ff6b1a"
                                  stroke="#ffffff"
                                  strokeWidth="1.2"
                                />
                                <text x="3" y="14" fontSize="8" fill="#64748b" fontFamily="monospace">
                                  70
                                </text>
                                <text x="8" y={padT + ph} fontSize="8" fill="#64748b" fontFamily="monospace">
                                  0
                                </text>
                                <text x={padL} y={h - 4} fontSize="8" fill="#64748b" fontFamily="monospace">
                                  {photoAxis === 'light' ? '0%' : photoAxis === 'co2' ? '0.00%' : '5°C'}
                                </text>
                                <text x={w - 28} y={h - 4} fontSize="8" fill="#64748b" fontFamily="monospace">
                                  {photoAxis === 'light' ? '100%' : photoAxis === 'co2' ? '0.10%' : '50°C'}
                                </text>
                              </svg>
                            );
                          })()}
                        </div>
                      </div>

                      <div>
                        <h6>Active Limiting Factor</h6>
                        <div className="lab-erc warn">{photoStats.limiting}</div>
                      </div>

                      <div>
                        <h6>Overall Reaction</h6>
                        <pre className="lab-code">
                          {`6 CO₂ + 6 H₂O\n  ──(hν + Chl)──▶\nC₆H₁₂O₆ + 6 O₂ ↑`}
                        </pre>
                      </div>
                    </div>
                  </aside>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MODULE 3: OSMOSIS & CELL TONICITY — Robotics Lab Lesson / Block Style */}
      {module === 'osmosis' && (
        <section className="lesson rl-page">
          <div className="wrap wrap--page">
            <header className="sec-head lesson__head">
              <div>
                <p className="kicker">
                  <span className="kicker__n">04</span>Membrane Transport · Water Potential
                </p>
                <h2>Osmosis &amp; cellular tonicity</h2>
                <p className="lead">
                  Compare walled plant cells against fragile animal red blood cells across hypotonic, isotonic, and hypertonic sucrose solutions.
                </p>
              </div>
              <div className="lesson__actions">
                <div className="seg" role="group" aria-label="Tonicity presets">
                  {[
                    { label: '0.0 M Hypotonic', val: 0 },
                    { label: '0.3 M Isotonic', val: 0.3 },
                    { label: '0.8 M Hypertonic', val: 0.8 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setMolarity(p.val)}
                      aria-pressed={Math.abs(molarity - p.val) < 0.03}
                      className="seg__btn"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </header>

            <div className="frost mb-6 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                <span>External Sucrose Solution Concentration</span>
                <span className="font-mono font-bold text-[var(--accent-ink)] tabular-nums">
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
                className="w-full"
              />
              <div className="flex justify-between font-mono text-[11px] text-[var(--muted)]">
                <span>0.00 M (Distilled Water)</span>
                <span>0.30 M (Isotonic)</span>
                <span>1.00 M (Hypertonic Syrup)</span>
              </div>
            </div>

            <div className="duo mb-6">
              <div className="frost flex flex-col items-center p-5 text-center">
                <p className="kicker mb-1">With Cellulose Wall</p>
                <h3 className="font-[var(--serif)] text-xl font-semibold">
                  Plant Cell: {osmosisStats.plantState}
                </h3>
                <svg viewBox="0 0 220 150" className="my-3 h-40 w-full max-w-[240px]">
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
                  <ellipse
                    cx="110"
                    cy="75"
                    rx={Math.max(18, 56 - molarity * 38)}
                    ry={Math.max(12, 34 - molarity * 22)}
                    fill="#bae6fd"
                    stroke="#0284c7"
                    strokeWidth="2"
                  />
                  {/* Water flux directional vectors */}
                  {molarity < 0.25 && (
                    <g stroke="#0284c7" strokeWidth="2.2" fill="#0284c7">
                      <line x1="8" y1="75" x2="46" y2="75" />
                      <polygon points="46,71 54,75 46,79" />
                      <line x1="212" y1="75" x2="174" y2="75" />
                      <polygon points="174,71 166,75 174,79" />
                      <text x="110" y="13" textAnchor="middle" fontSize="9" fontWeight="700" stroke="none">
                        H₂O IN (Endosmosis)
                      </text>
                    </g>
                  )}
                  {molarity > 0.35 && (
                    <g stroke="#ff6b1a" strokeWidth="2.2" fill="#ff6b1a">
                      <line x1="60" y1="75" x2="14" y2="75" />
                      <polygon points="14,71 6,75 14,79" />
                      <line x1="160" y1="75" x2="206" y2="75" />
                      <polygon points="206,71 214,75 206,79" />
                      <text x="110" y="13" textAnchor="middle" fontSize="9" fontWeight="700" stroke="none">
                        H₂O OUT (Exosmosis)
                      </text>
                    </g>
                  )}
                  {molarity >= 0.25 && molarity <= 0.35 && (
                    <text x="110" y="13" textAnchor="middle" fontSize="9" fontWeight="700" fill="#475569">
                      H₂O IN ⇄ H₂O OUT (Equilibrium)
                    </text>
                  )}
                </svg>
                <p className="text-xs leading-relaxed text-[var(--ink-dim)]">
                  {molarity < 0.25
                    ? 'Water enters vacuole by endosmosis; rigid cell wall exerts opposing Turgor Pressure preventing bursting.'
                    : molarity <= 0.35
                    ? 'Zero net water flow across tonoplast; plant cell is flaccid.'
                    : 'Water exits by exosmosis; plasma membrane pulls away from cell wall (Plasmolysis).'}
                </p>
                {molarity > 0.35 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMolarity(0.0);
                      onToast('Flushed with distilled water — deplasmolysis triggered');
                    }}
                    className="btn btn--sm btn--accent mt-3"
                  >
                    Flush with Distilled Water (0.0 M)
                  </button>
                )}
              </div>

              <div className="frost flex flex-col items-center p-5 text-center">
                <p className="kicker mb-1">No Cell Wall</p>
                <h3 className="font-[var(--serif)] text-xl font-semibold">
                  Red Blood Cell: {osmosisStats.animalState}
                </h3>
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
                  {molarity < 0.25 && (
                    <g stroke="#0284c7" strokeWidth="2.2" fill="#0284c7">
                      <line x1="16" y1="75" x2="52" y2="75" />
                      <polygon points="52,71 60,75 52,79" />
                      <line x1="204" y1="75" x2="168" y2="75" />
                      <polygon points="168,71 160,75 168,79" />
                    </g>
                  )}
                  {molarity > 0.35 && (
                    <g stroke="#ff6b1a" strokeWidth="2.2" fill="#ff6b1a">
                      <line x1="76" y1="75" x2="30" y2="75" />
                      <polygon points="30,71 22,75 30,79" />
                      <line x1="144" y1="75" x2="190" y2="75" />
                      <polygon points="190,71 198,75 190,79" />
                    </g>
                  )}
                </svg>
                <p className="text-xs leading-relaxed text-[var(--ink-dim)]">
                  {molarity < 0.18
                    ? 'Without a cell wall, rapid water influx ruptures the fragile RBC membrane (Hemolysis).'
                    : molarity <= 0.35
                    ? 'Balanced 0.9% NaCl / 0.30 M saline preserves normal biconcave surface area.'
                    : 'Water escapes outward leaving spiked shriveled edges (Crenation).'}
                </p>
              </div>
            </div>

            <dl className="tiles">
              <div className="tile">
                <dt>External Solute Ψs</dt>
                <dd>{osmosisStats.solutePotKpa} kPa</dd>
              </div>
              <div className="tile">
                <dt>Wall Turgor Ψp</dt>
                <dd style={{ color: 'var(--accent)' }}>+{osmosisStats.turgorKpa} kPa</dd>
              </div>
              <div className="tile">
                <dt>Net Water Potential Ψw</dt>
                <dd>{osmosisStats.waterPotKpa} kPa</dd>
              </div>
              <div className="tile">
                <dt>Tonicity</dt>
                <dd>{osmosisStats.tonicity}</dd>
              </div>
            </dl>
          </div>
        </section>
      )}

      {/* MODULE 4: GENETICS & DNA — Robotics Lab Block / Table / Code Reader Layout */}
      {module === 'genetics' && (
        <section className="lesson rl-page">
          <div className="wrap wrap--page">
            <header className="sec-head">
              <p className="kicker">
                <span className="kicker__n">05</span>Molecular Genetics · Inheritance &amp; Codons
              </p>
              <h2>Punnett square &amp; central dogma studio</h2>
              <p className="lead">
                Simulate Mendelian monohybrid crosses and transcribe 3′ → 5′ DNA templates directly into mRNA codons and amino acid residues.
              </p>
            </header>

            <div className="block">
              <div className="block__side">
                <div className="seg mb-3" role="group" aria-label="Cross type">
                  <button
                    type="button"
                    onClick={() => setCrossMode('mono')}
                    aria-pressed={crossMode === 'mono'}
                    className="seg__btn"
                  >
                    Monohybrid (2×2)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrossMode('di')}
                    aria-pressed={crossMode === 'di'}
                    className="seg__btn"
                  >
                    Dihybrid (4×4)
                  </button>
                </div>

                {crossMode === 'mono' ? (
                  <>
                    <h3>Mendelian Monohybrid Cross</h3>
                    <p>T = Tall Dominant allele · t = Dwarf Recessive allele.</p>

                    <div className="mt-4 space-y-3">
                      <div>
                        <div className="kicker mb-1.5">Parent 1 Genotype</div>
                        <div className="seg">
                          {(['TT', 'Tt', 'tt'] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setP1([g[0], g[1]])}
                              aria-pressed={p1.join('') === g}
                              className="seg__btn font-mono"
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="kicker mb-1.5">Parent 2 Genotype</div>
                        <div className="seg">
                          {(['TT', 'Tt', 'tt'] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setP2([g[0], g[1]])}
                              aria-pressed={p2.join('') === g}
                              className="seg__btn font-mono"
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>Mendelian Dihybrid Cross</h3>
                    <p>T/t = Tall/Dwarf · R/r = Round/Wrinkled Seed (Independent Assortment).</p>
                    <div className="mt-4 space-y-3">
                      <div>
                        <div className="kicker mb-1.5">Parent 1</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(['TtRr', 'TTRR', 'Ttrr', 'ttRr', 'ttrr'] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setDiP1(g)}
                              className={`btn btn--sm font-mono ${diP1 === g ? 'btn--accent' : 'btn--ghost'}`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="kicker mb-1.5">Parent 2</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(['TtRr', 'TTRR', 'Ttrr', 'ttRr', 'ttrr'] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setDiP2(g)}
                              className={`btn btn--sm font-mono ${diP2 === g ? 'btn--accent' : 'btn--ghost'}`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-4">
                {crossMode === 'mono' ? (
                  <>
                    <div className="table-wrap">
                      <table className="ctable text-center font-mono">
                        <thead>
                          <tr>
                            <th>Gametes (P1 \ P2)</th>
                            <th className="text-center">{p2[0]}</th>
                            <th className="text-center">{p2[1]}</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <th className="font-bold">{p1[0]}</th>
                            <td className="text-base font-bold">{punnett.boxes[0]}</td>
                            <td className="text-base font-bold">{punnett.boxes[1]}</td>
                          </tr>
                          <tr>
                            <th className="font-bold">{p1[1]}</th>
                            <td className="text-base font-bold">{punnett.boxes[2]}</td>
                            <td className="text-base font-bold">{punnett.boxes[3]}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <dl className="tiles">
                      <div className="tile">
                        <dt>Genotypic Ratio (TT : Tt : tt)</dt>
                        <dd>
                          {punnett.counts.TT * 25}% : {punnett.counts.Tt * 25}% : {punnett.counts.tt * 25}%
                        </dd>
                      </div>
                      <div className="tile">
                        <dt>Phenotypic Ratio</dt>
                        <dd style={{ color: 'var(--accent)' }}>
                          {punnett.tall} Tall : {punnett.dwarf} Dwarf
                        </dd>
                      </div>
                    </dl>
                  </>
                ) : (
                  <>
                    <div className="table-wrap">
                      <table className="ctable text-center font-mono text-xs">
                        <thead>
                          <tr>
                            <th>P1 \ P2</th>
                            {dihybrid.g2.map((gm, idx) => (
                              <th key={`${gm}-${idx}`} className="text-center font-bold">
                                {gm}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {dihybrid.grid.map((row, rIdx) => (
                            <tr key={rIdx}>
                              <th className="font-bold">{dihybrid.g1[rIdx]}</th>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="font-semibold">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <dl className="tiles">
                      <div className="tile">
                        <dt>Tall · Round</dt>
                        <dd style={{ color: 'var(--accent)' }}>{dihybrid.tallRound}/16</dd>
                      </div>
                      <div className="tile">
                        <dt>Tall · Wrinkled</dt>
                        <dd>{dihybrid.tallWrinkled}/16</dd>
                      </div>
                      <div className="tile">
                        <dt>Dwarf · Round</dt>
                        <dd>{dihybrid.dwarfRound}/16</dd>
                      </div>
                      <div className="tile">
                        <dt>Dwarf · Wrinkled</dt>
                        <dd>{dihybrid.dwarfWrinkled}/16</dd>
                      </div>
                    </dl>
                  </>
                )}
              </div>
            </div>

            <div className="block">
              <div className="block__side">
                <h3>DNA → mRNA → Polypeptide</h3>
                <p>Tap any DNA base chip on the right to simulate a point mutation against baseline, or load a preset.</p>
                <div className="mt-4 flex flex-col gap-2">
                  {DNA_PRESETS.map((pr) => (
                    <button
                      key={pr.label}
                      type="button"
                      onClick={() => {
                        setDnaInput(pr.dna);
                        setDnaBaseline(pr.dna);
                      }}
                      className="btn btn--sm justify-start"
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="code">
                  <div className="code__bar">
                    <span className="code__title">TEMPLATE DNA (3′ → 5′)</span>
                    <span className="code__lang">{dnaResult.dnaTriplets.length} CODONS</span>
                  </div>
                  <div className="p-3">
                    <input
                      type="text"
                      value={dnaInput}
                      onChange={(e) => setDnaInput(e.target.value)}
                      placeholder="e.g. TAC CTT GTA GAA"
                      className="w-full rounded-lg border border-white/15 bg-[#1d1d1d] px-3.5 py-2.5 font-mono text-sm font-bold tracking-wider text-[#f2f2ef] uppercase"
                    />
                  </div>
                </div>

                <dl className="tiles">
                  {dnaResult.dnaTriplets.map((tri, idx) => {
                    const mrna = dnaResult.mrnaTriplets[idx];
                    const aa = dnaResult.aminoAcids[idx];
                    const baseAa = dnaResult.baseAminoAcids[idx];
                    const mutType =
                      baseAa && baseAa !== aa
                        ? aa === 'STOP'
                          ? 'Nonsense STOP'
                          : 'Missense'
                        : dnaBaseline.replace(/[^ATGC]/gi, '').slice(idx * 3, idx * 3 + 3).toUpperCase() !== tri &&
                          baseAa === aa
                        ? 'Silent'
                        : null;
                    const cycleBase = (bIdx: number) => {
                      const order = ['A', 'T', 'G', 'C'];
                      const chars = dnaResult.clean.split('');
                      const absIdx = idx * 3 + bIdx;
                      const nextBase = order[(order.indexOf(chars[absIdx]) + 1) % order.length];
                      chars[absIdx] = nextBase;
                      const grouped = chars.join('').match(/.{1,3}/g)?.join(' ') || chars.join('');
                      setDnaInput(grouped);
                    };
                    return (
                      <div key={`${tri}-${idx}`} className="tile">
                        <dt className="flex flex-wrap items-center justify-between gap-1">
                          <span>mRNA {mrna}</span>
                          {mutType && (
                            <span className="font-mono text-[10px] font-bold text-[var(--accent-ink)]">
                              {mutType}
                            </span>
                          )}
                        </dt>
                        <div className="my-1.5 flex gap-1">
                          {tri.split('').map((b, bIdx) => (
                            <button
                              key={bIdx}
                              type="button"
                              onClick={() => cycleBase(bIdx)}
                              title="Tap to mutate base (A→T→G→C)"
                              className="rounded border border-[var(--line-2)] bg-white px-2 py-0.5 font-mono text-xs font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                        <dd style={{ color: 'var(--accent)' }}>{aa}</dd>
                      </div>
                    );
                  })}
                </dl>

                <p className="fact">
                  <strong>Base-Pairing Rule:</strong> During RNA transcription, DNA Adenine (A) pairs with{' '}
                  <strong>Uracil (U)</strong> instead of Thymine (T); Cytosine (C) pairs cleanly with Guanine (G).
                </p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
