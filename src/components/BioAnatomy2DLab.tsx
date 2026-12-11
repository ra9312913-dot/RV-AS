import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Box,
  CheckCircle2,
  Crosshair,
  Eye,
  FlipHorizontal,
  HeartPulse,
  HelpCircle,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Search,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ACTIVITY_PRESETS,
  ANATOMY_REGION_VIEWS,
  ANATOMY_SYSTEM_OPTIONS,
  BODY_ATLAS_FIND_QUIZ,
  ORGANS_2D,
  type AnatomyOrgan2D,
  type AnatomyRegionId,
  type AnatomySystemId,
} from './BioAnatomy2DData';
import {
  BODY_ATLAS_2D_ANTERIOR,
  BODY_ATLAS_2D_POSTERIOR,
} from './bodyAtlas2DPaths';
import {
  BODY_ATLAS_FMA_CONCEPTS,
  ORGAN_SUBSTRUCTURES,
  type FmaConceptEntry,
} from './bodyAtlasFmaIndex';

interface BioAnatomy2DLabProps {
  onToast: (msg: string) => void;
  onOpen3D?: () => void;
}

type BodySex = 'male' | 'female';
type BodyOrientation = 'anterior' | 'posterior';
type MuscleOpacityMode = 'off' | 'translucent' | 'solid';
type InspectorMode = 'inspect' | 'quiz';
type QuizSubMode = 'find' | 'mcq';

const ECG_POINTS_COUNT = 96;
const ECG_W = 280;
const ECG_H = 66;
const ECG_BASE_Y = 43;

function ecgAmplitudeAtPhase(u: number): number {
  const p = ((u % 1) + 1) % 1;
  const pWave = 0.22 * Math.exp(-Math.pow((p - 0.14) / 0.032, 2));
  const qWave = -0.18 * Math.exp(-Math.pow((p - 0.255) / 0.011, 2));
  const rWave = 1.0 * Math.exp(-Math.pow((p - 0.28) / 0.012, 2));
  const sWave = -0.32 * Math.exp(-Math.pow((p - 0.305) / 0.012, 2));
  const tWave = 0.32 * Math.exp(-Math.pow((p - 0.50) / 0.055, 2));
  return pWave + qWave + rWave + sWave + tWave;
}

function phaseLabelFromU(u: number): { name: string; detail: string; color: string } {
  if (u < 0.22) {
    return {
      name: 'Atrial Systole (P)',
      detail: 'SA node fires · Atria push blood into ventricles',
      color: '#ea580c',
    };
  }
  if (u < 0.46) {
    return {
      name: 'Ventricular Ejection (QRS)',
      detail: 'S1 Lub · Ventricles contract into aorta & pulmonary trunk',
      color: '#dc2626',
    };
  }
  return {
    name: 'Diastolic Filling (T)',
    detail: 'S2 Dub · Semilunar valves close · Chambers refill',
    color: '#0284c7',
  };
}

/** Map any of the 366 FMA concepts back to the closest rich organ entry */
function mapFmaToOrganId(entry: FmaConceptEntry): string {
  const n = entry.name.toLowerCase();
  if (/heart|coronary|atrium|ventricle|mitral|tricuspid|pulmonary valve/.test(n)) return 'heart';
  if (/aorta|carotid|subclavian|brachial artery|radial artery|ulnar artery|femoral artery|popliteal artery|celiac|mesenteric|arter/.test(n)) return 'aorta';
  if (/vena cava|jugular|saphenous|femoral vein|portal vein|vein/.test(n)) return 'veins';
  if (/lung|bronch|pleur/.test(n)) return 'lungs';
  if (/trachea|larynx|epiglott|vocal|cricoid|thyroid cartilage/.test(n)) return 'airway';
  if (/brain|cerebell|pons|medulla|midbrain|hippocampus|callosum|frontal|parietal|temporal|occipital|thalamus/.test(n)) return 'brain';
  if (/eye|optic/.test(n)) return 'eyes';
  if (/spinal cord|nerve|plexus/.test(n)) return 'spinal_cord';
  if (/liver|hepatic/.test(n)) return 'liver';
  if (/gallbladder|cystic|biliar/.test(n)) return 'gallbladder';
  if (/stomach|gastric/.test(n)) return 'stomach';
  if (/pancreas/.test(n)) return 'pancreas';
  if (/intestine|duodenum|jejunum|ileum|colon|appendix|rectum/.test(n)) return 'intestines';
  if (/esophagus/.test(n)) return 'esophagus';
  if (/kidney|renal/.test(n)) return 'kidneys';
  if (/bladder|ureter|urethra/.test(n)) return 'bladder';
  if (/spleen/.test(n)) return 'spleen';
  if (/adrenal|pituitary|pineal|thymus/.test(n)) return 'endocrine';
  if (/skull|mandible|maxilla|cranium|zygomatic|nasal|hyoid/.test(n)) return 'skull';
  if (/rib|sternum|clavicle|scapula/.test(n)) return 'ribcage';
  if (/vertebra|atlas|axis|sacrum|coccyx/.test(n)) return 'spine';
  if (/pelvis|hip bone|ilium|ischium|pubis/.test(n)) return 'pelvis';
  if (/femur|patella|tibia|fibula|humerus|radius|ulna|calcaneus|talus|navicular|cuboid/.test(n)) return 'femur';
  if (entry.system === 'muscular') return 'muscles';
  if (entry.system === 'skeletal') return 'spine';
  return 'heart';
}

function mapFmaSystemToLayer(sys: string): AnatomySystemId {
  if (sys === 'cardiac' || sys === 'arterial' || sys === 'venous') return 'cardiovascular';
  if (sys === 'nervous' || sys === 'sensory') return 'nervous';
  if (sys === 'lymphatic' || sys === 'endocrine') return 'endocrine';
  if (sys === 'connective') return 'skeletal';
  if (
    sys === 'respiratory' ||
    sys === 'digestive' ||
    sys === 'urinary' ||
    sys === 'skeletal' ||
    sys === 'muscular' ||
    sys === 'reproductive' ||
    sys === 'integumentary'
  ) {
    return sys;
  }
  return 'all';
}

export const BioAnatomy2DLab: React.FC<BioAnatomy2DLabProps> = ({ onToast, onOpen3D }) => {
  const [bodySex, setBodySex] = useState<BodySex>('male');
  const [orientation, setOrientation] = useState<BodyOrientation>('anterior');
  const [selectedSystem, setSelectedSystem] = useState<AnatomySystemId>('all');
  const [region, setRegion] = useState<AnatomyRegionId>('whole');
  const [zoomMul, setZoomMul] = useState<number>(1);
  const [selectedOrganId, setSelectedOrganId] = useState<string>('heart');
  const [selectedSubIdx, setSelectedSubIdx] = useState<number>(0);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);

  // Layer toggles matching Body-Atlas-3D ergonomics
  const [muscleMode, setMuscleMode] = useState<MuscleOpacityMode>('translucent');
  const [showSkinShell, setShowSkinShell] = useState<boolean>(true);
  const [xrayRibs, setXrayRibs] = useState<boolean>(false);
  const [showCirculation, setShowCirculation] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);

  // Physiology & Heartbeat
  const [bpm, setBpm] = useState<number>(72);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [cycleUi, setCycleUi] = useState(() => phaseLabelFromU(0.28));

  // Search & FMA Pin Focus
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pinnedFma, setPinnedFma] = useState<FmaConceptEntry | null>(null);

  // Inspector & Quiz state
  const [inspectorMode, setInspectorMode] = useState<InspectorMode>('inspect');
  const [quizSubMode, setQuizSubMode] = useState<QuizSubMode>('find');
  const [findQuizIdx, setFindQuizIdx] = useState<number>(0);
  const [findQuizScore, setFindQuizScore] = useState<{ hits: number; tries: number }>({
    hits: 0,
    tries: 0,
  });
  const [findFeedback, setFindFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [mcqIndex, setMcqIndex] = useState<number>(0);
  const [mcqChoice, setMcqChoice] = useState<number | null>(null);

  // Direct DOM refs for zero-lag 60fps animation on 2-3 GB RAM tablets
  const heartGroupRef = useRef<SVGGElement | null>(null);
  const atriaGroupRef = useRef<SVGGElement | null>(null);
  const ventriclesGroupRef = useRef<SVGGElement | null>(null);
  const heartHaloRef = useRef<SVGCircleElement | null>(null);
  const mitralValveRef = useRef<SVGPathElement | null>(null);
  const lungsGroupRef = useRef<SVGGElement | null>(null);
  const diaphragmGroupRef = useRef<SVGGElement | null>(null);
  const arterialPulseRef = useRef<SVGPathElement | null>(null);
  const venousPulseRef = useRef<SVGPathElement | null>(null);
  const brainSparkRef = useRef<SVGCircleElement | null>(null);
  const ecgPolylineRef = useRef<SVGPolylineElement | null>(null);
  const ecgDotRef = useRef<SVGCircleElement | null>(null);

  const selectedOrgan: AnatomyOrgan2D = useMemo(
    () => ORGANS_2D.find((o) => o.id === selectedOrganId) || ORGANS_2D[0],
    [selectedOrganId]
  );

  const subTree = selectedOrgan.organModelKey
    ? ORGAN_SUBSTRUCTURES[selectedOrgan.organModelKey]
    : undefined;

  const paths = orientation === 'anterior' ? BODY_ATLAS_2D_ANTERIOR : BODY_ATLAS_2D_POSTERIOR;
  const isPosterior = orientation === 'posterior';
  const heartCx = isPosterior ? 248.7 : 270.6;
  const heartCy = 253.3;

  // Filtered FMA Search Results from 366 real BodyParts3D concepts
  const fmaSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return BODY_ATLAS_FMA_CONCEPTS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.fmaId.toLowerCase().includes(q) ||
        c.system.toLowerCase().includes(q)
    ).slice(0, 14);
  }, [searchQuery]);

  // Derived Physiological Metrics
  const presetMatch = ACTIVITY_PRESETS.find((p) => Math.abs(p.bpm - bpm) <= 5);
  const strokeVolumeMl = useMemo(() => {
    if (bpm <= 65) return 75;
    if (bpm <= 95) return 70;
    if (bpm <= 135) return 86;
    return 102;
  }, [bpm]);
  const cardiacOutputLMin = ((bpm * strokeVolumeMl) / 1000).toFixed(1);
  const breathsPerMin = Math.max(10, Math.round(bpm / 4.4));
  const systolicBp = Math.round(104 + (bpm - 50) * 0.52);
  const diastolicBp = Math.round(68 + (bpm - 50) * 0.16);

  // Opacity helper based on selected system layer
  const sysOpacity = (sys: Exclude<AnatomySystemId, 'all'>, base = 1) => {
    if (selectedSystem === 'all') return base;
    return selectedSystem === sys ? 1 : 0.12;
  };

  // Compute active SVG viewBox combining region preset, FMA target focus, and manual zoom
  const computedViewBox = useMemo(() => {
    let [vx, vy, vw, vh] = ANATOMY_REGION_VIEWS[region].viewBox.split(' ').map(Number);
    if (pinnedFma && region === 'whole') {
      const targetX = isPosterior ? 520 - pinnedFma.cx : pinnedFma.cx;
      const boxW = Math.max(190, Math.min(340, pinnedFma.w * 2.8 + 110));
      const boxH = boxW * (960 / 520);
      vx = Math.max(0, Math.min(520 - boxW, targetX - boxW / 2));
      vy = Math.max(0, Math.min(960 - boxH, pinnedFma.cy - boxH / 2));
      vw = boxW;
      vh = boxH;
    }
    if (zoomMul > 1) {
      const cx = vx + vw / 2;
      const cy = vy + vh / 2;
      const nw = vw / zoomMul;
      const nh = vh / zoomMul;
      vx = Math.max(0, Math.min(520 - nw, cx - nw / 2));
      vy = Math.max(0, Math.min(960 - nh, cy - nh / 2));
      vw = nw;
      vh = nh;
    }
    return `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }, [isPosterior, pinnedFma, region, zoomMul]);

  // Live 60fps Physiological Animation Loop
  const animStateRef = useRef({
    beatPhase: 0.28,
    breathPhase: 0,
    flowOffset: 0,
    lastTime: 0,
    lastUiSync: 0,
    ecgBuffer: new Array<number>(ECG_POINTS_COUNT).fill(ECG_BASE_Y),
  });

  useEffect(() => {
    let rafId = 0;

    const tick = (now: number) => {
      const st = animStateRef.current;
      if (!st.lastTime) st.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - st.lastTime) / 1000));
      st.lastTime = now;

      if (isPlaying) {
        const beatsPerSec = bpm / 60;
        const prevPhase = st.beatPhase;
        st.beatPhase = (st.beatPhase + dt * beatsPerSec) % 1;
        st.breathPhase = (st.breathPhase + dt * (beatsPerSec / 4.4)) % 1;
        st.flowOffset = (st.flowOffset + dt * (34 + bpm * 0.55)) % 240;

        if (Math.abs(st.beatPhase - prevPhase) > 0.001) {
          const amp = ecgAmplitudeAtPhase(st.beatPhase);
          const y = ECG_BASE_Y - amp * 30;
          st.ecgBuffer.shift();
          st.ecgBuffer.push(y);
        }
      }

      const u = st.beatPhase;
      const atrialKick = Math.exp(-Math.pow((u - 0.16) / 0.055, 2));
      const ventSystole = Math.exp(-Math.pow((u - 0.32) / 0.068, 2));
      const beatScale =
        1 + 0.08 * ventSystole - 0.03 * Math.exp(-Math.pow((u - 0.44) / 0.08, 2));
      const atriaScale = 1 - 0.1 * atrialKick + 0.03 * ventSystole;
      const ventScale = 1 - 0.13 * ventSystole + 0.04 * atrialKick;

      if (heartGroupRef.current) {
        heartGroupRef.current.setAttribute(
          'transform',
          `translate(${heartCx} ${heartCy}) scale(${beatScale.toFixed(4)}) translate(${-heartCx} ${-heartCy})`
        );
      }
      if (atriaGroupRef.current) {
        const ax = heartCx - 2;
        const ay = heartCy - 12;
        atriaGroupRef.current.setAttribute(
          'transform',
          `translate(${ax} ${ay}) scale(${atriaScale.toFixed(4)}) translate(${-ax} ${-ay})`
        );
      }
      if (ventriclesGroupRef.current) {
        const vx = heartCx + (isPosterior ? -3 : 3);
        const vy = heartCy + 10;
        ventriclesGroupRef.current.setAttribute(
          'transform',
          `translate(${vx} ${vy}) scale(${ventScale.toFixed(4)}) translate(${-vx} ${-vy})`
        );
      }
      if (heartHaloRef.current) {
        const haloR = 30 + ventSystole * 18;
        const haloOpacity = Math.max(0.05, ventSystole * 0.58);
        heartHaloRef.current.setAttribute('r', haloR.toFixed(1));
        heartHaloRef.current.setAttribute('opacity', haloOpacity.toFixed(3));
      }
      if (mitralValveRef.current) {
        const openGap = ventSystole > 0.35 ? 0 : 3.2;
        mitralValveRef.current.setAttribute(
          'd',
          `M ${heartCx - 9} ${heartCy - 3} L ${heartCx - 3 - openGap} ${heartCy + openGap} M ${heartCx + 9} ${heartCy - 3} L ${heartCx + 3 + openGap} ${heartCy + openGap}`
        );
      }

      // Lungs & Diaphragm expansion
      const breathWave = 0.5 - 0.5 * Math.cos(st.breathPhase * Math.PI * 2);
      const lungSx = 1 + breathWave * 0.042;
      const lungSy = 1 + breathWave * 0.035;
      if (lungsGroupRef.current) {
        lungsGroupRef.current.setAttribute(
          'transform',
          `translate(260 252) scale(${lungSx.toFixed(4)} ${lungSy.toFixed(4)}) translate(-260 -252)`
        );
      }
      if (diaphragmGroupRef.current) {
        const dy = breathWave * 5.5;
        diaphragmGroupRef.current.setAttribute('transform', `translate(0 ${dy.toFixed(2)})`);
      }

      // Arterial & Venous directional flow
      if (arterialPulseRef.current) {
        arterialPulseRef.current.setAttribute('stroke-dashoffset', (-st.flowOffset).toFixed(1));
      }
      if (venousPulseRef.current) {
        venousPulseRef.current.setAttribute('stroke-dashoffset', (st.flowOffset * 0.85).toFixed(1));
      }
      if (brainSparkRef.current) {
        const spark = 0.22 + 0.45 * Math.abs(Math.sin(now * 0.0034));
        brainSparkRef.current.setAttribute('opacity', spark.toFixed(2));
      }

      // ECG sweep update
      if (ecgPolylineRef.current) {
        const pts = st.ecgBuffer
          .map((py, idx) => `${((idx / (ECG_POINTS_COUNT - 1)) * ECG_W).toFixed(1)},${py.toFixed(1)}`)
          .join(' ');
        ecgPolylineRef.current.setAttribute('points', pts);
      }
      if (ecgDotRef.current) {
        const lastY = st.ecgBuffer[st.ecgBuffer.length - 1] ?? ECG_BASE_Y;
        ecgDotRef.current.setAttribute('cx', String(ECG_W - 2));
        ecgDotRef.current.setAttribute('cy', lastY.toFixed(1));
      }

      if (now - st.lastUiSync > 170) {
        st.lastUiSync = now;
        setCycleUi(phaseLabelFromU(u));
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [bpm, heartCx, heartCy, isPlaying, isPosterior]);

  const currentFindTarget = BODY_ATLAS_FIND_QUIZ[findQuizIdx % BODY_ATLAS_FIND_QUIZ.length];

  const handleSelectOrgan = (id: string) => {
    setPinnedFma(null);
    setSelectedOrganId(id);
    setSelectedSubIdx(0);
    setMcqChoice(null);
    setMcqIndex(0);

    // Check active "Find the Structure" challenge
    if (inspectorMode === 'quiz' && quizSubMode === 'find') {
      const ok = id === currentFindTarget.targetOrganId;
      setFindQuizScore((s) => ({
        hits: s.hits + (ok ? 1 : 0),
        tries: s.tries + 1,
      }));
      if (ok) {
        setFindFeedback({
          ok: true,
          msg: `Correct! You found ${currentFindTarget.title} (${currentFindTarget.latin}).`,
        });
        onToast(`Matched ${currentFindTarget.title}!`);
      } else {
        const picked = ORGANS_2D.find((o) => o.id === id);
        setFindFeedback({
          ok: false,
          msg: `That is ${picked?.name || id}. Look for: ${currentFindTarget.hint}`,
        });
      }
    }
  };

  const handleSelectFmaConcept = (entry: FmaConceptEntry) => {
    const mappedOrgan = mapFmaToOrganId(entry);
    const mappedSys = mapFmaSystemToLayer(entry.system);
    setPinnedFma(entry);
    setRegion('whole');
    setZoomMul(1);
    setSelectedOrganId(mappedOrgan);
    setSelectedSubIdx(0);
    if (selectedSystem !== 'all' && selectedSystem !== mappedSys) {
      setSelectedSystem('all');
    }
    if (mappedSys === 'muscular' && muscleMode === 'off') {
      setMuscleMode('translucent');
    }
    setSearchQuery('');
    onToast(`Focused ${entry.name} (${entry.fmaId})`);
  };

  const resetAtlas = () => {
    setBodySex('male');
    setOrientation('anterior');
    setSelectedSystem('all');
    setRegion('whole');
    setZoomMul(1);
    setPinnedFma(null);
    setSelectedOrganId('heart');
    setSelectedSubIdx(0);
    setMuscleMode('translucent');
    setShowSkinShell(true);
    setXrayRibs(false);
    setShowCirculation(true);
    setShowLabels(true);
    setBpm(72);
    setIsPlaying(true);
    setInspectorMode('inspect');
    setMcqChoice(null);
    setFindFeedback(null);
    onToast('Reset 2D Human Anatomy Atlas to baseline (72 BPM).');
  };

  const activeQuizList = selectedOrgan.quiz;
  const activeMcq = activeQuizList[mcqIndex % activeQuizList.length];

  const handleAnswerMcq = (idx: number) => {
    setMcqChoice(idx);
    if (idx === activeMcq.answerIndex) {
      onToast(`Correct! ${activeMcq.explanation}`);
    } else {
      onToast('Review the mechanism and micro-anatomy notes to check your answer.');
    }
  };

  const muscleOpacityVal =
    selectedSystem === 'muscular'
      ? 0.92
      : muscleMode === 'off'
      ? 0
      : muscleMode === 'translucent'
      ? 0.24
      : 0.78;

  const skinPath = bodySex === 'male' ? paths.skin_male : paths.skin_female;
  const calloutX = (x: number) => (isPosterior ? 520 - x : x);

  return (
    <section className="labsec rl-page">
      <div className="wrap wrap--page">
        <header className="sec-head">
          <p className="kicker">
            <span className="kicker__n">00</span>BodyParts3D + HuBMAP · Detailed 2D Living Human Atlas
          </p>
          <h2 style={{ textWrap: 'balance' }}>
            Detailed 2D Human Anatomy &amp; Live Heartbeat
          </h2>
          <p className="lead">
            MRI-projected male and female anatomical layers across anterior and posterior views with 366 searchable FMA concepts, 14 organ sub-structure deep dives, and live 4-chamber heartbeat synchronized to ECG Lead II.
          </p>
        </header>

        <div className="lab__frame">
          <div id="lab-root" className="lab" style={{ height: 'auto', minHeight: 680 }}>
            {/* Top Control Bar */}
            <div className="lab-bar">
              <div className="lab-bar-l">
                <div className="lab-title">
                  <b>{pinnedFma ? pinnedFma.name : selectedOrgan.name}</b>
                  <span>
                    {pinnedFma ? pinnedFma.fmaId : `${selectedOrgan.latinName} · ${selectedOrgan.fmaId}`} · {bpm} BPM
                  </span>
                </div>
              </div>

              <div className="lab-bar-r">
                {/* Male / Female Reference Toggle */}
                <div className="lab-seg" role="group" aria-label="Reference Body Sex">
                  <button
                    type="button"
                    onClick={() => setBodySex('male')}
                    className={`lab-tool-btn whitespace-nowrap shrink-0 ${bodySex === 'male' ? 'is-on' : ''}`}
                  >
                    Male
                  </button>
                  <button
                    type="button"
                    onClick={() => setBodySex('female')}
                    className={`lab-tool-btn whitespace-nowrap shrink-0 ${bodySex === 'female' ? 'is-on' : ''}`}
                  >
                    Female
                  </button>
                </div>

                {/* Anterior / Posterior Flip */}
                <button
                  type="button"
                  onClick={() => setOrientation((o) => (o === 'anterior' ? 'posterior' : 'anterior'))}
                  className={`lab-btn flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isPosterior ? 'is-on' : ''
                  }`}
                >
                  <FlipHorizontal className="ico" />
                  {isPosterior ? 'Posterior' : 'Anterior'}
                </button>

                {/* Region Presets */}
                <div className="lab-seg" role="group" aria-label="Anatomical Region Focus">
                  {(Object.keys(ANATOMY_REGION_VIEWS) as AnatomyRegionId[]).map((regId) => (
                    <button
                      key={regId}
                      type="button"
                      onClick={() => {
                        setRegion(regId);
                        setPinnedFma(null);
                      }}
                      className={`lab-tool-btn whitespace-nowrap shrink-0 ${region === regId && !pinnedFma ? 'is-on' : ''}`}
                    >
                      {regId === 'whole'
                        ? 'Whole'
                        : regId === 'head'
                        ? 'Head'
                        : regId === 'thorax'
                        ? 'Thorax'
                        : regId === 'abdomen'
                        ? 'Abdomen'
                        : regId === 'upper'
                        ? 'Arms'
                        : 'Legs'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setIsPlaying((v) => !v)}
                  className={`lab-btn lab-primary flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isPlaying ? 'is-stop' : ''
                  }`}
                >
                  {isPlaying ? <Pause className="ico" /> : <Play className="ico" />}
                  {isPlaying ? 'Pause Pulse' : 'Start Pulse'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowLabels((v) => !v)}
                  className={`lab-btn flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    showLabels ? 'is-on' : ''
                  }`}
                >
                  <Tag className="ico" />
                  Labels
                </button>

                <button
                  type="button"
                  onClick={() => setInspectorMode((m) => (m === 'quiz' ? 'inspect' : 'quiz'))}
                  className={`lab-btn flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    inspectorMode === 'quiz' ? 'is-on' : ''
                  }`}
                >
                  <HelpCircle className="ico" />
                  Quiz
                </button>

                {onOpen3D && (
                  <button
                    type="button"
                    onClick={onOpen3D}
                    className="lab-btn flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Box className="ico" />
                    3D View
                  </button>
                )}

                <button
                  type="button"
                  onClick={resetAtlas}
                  className="lab-btn flex items-center gap-1 shrink-0"
                  aria-label="Reset Anatomy Lab"
                >
                  <RotateCcw className="ico" />
                </button>
              </div>
            </div>

            {/* 3-Column Workbench */}
            <div className="lab-main">
              {/* Left Palette: FMA Search + 11 Systems + Dissection Layers + Heart Rate */}
              <aside className="lab-palette">
                {/* 366-Concept FMA Search */}
                <div className="lab-search-wrap">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--muted)]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search 366 FMA parts (e.g. aorta, femur)…"
                      className="lab-search"
                      style={{ paddingLeft: 30 }}
                      aria-label="Search FMA anatomical concepts"
                    />
                  </div>
                  {fmaSearchResults.length > 0 && (
                    <div className="mt-1.5 max-h-48 overflow-y-auto rounded-lg border border-[var(--line)] bg-[var(--paper)] p-1">
                      {fmaSearchResults.map((entry) => (
                        <button
                          key={`${entry.fmaId}-${entry.name}`}
                          type="button"
                          onClick={() => handleSelectFmaConcept(entry)}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[11.5px] hover:bg-[var(--paper-2)]"
                        >
                          <span className="truncate font-semibold text-[var(--ink)]">{entry.name}</span>
                          <span className="shrink-0 font-[var(--mono)] text-[10px] text-[var(--muted)]">
                            {entry.fmaId}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <h4>Anatomical Systems ({ANATOMY_SYSTEM_OPTIONS.length})</h4>
                {ANATOMY_SYSTEM_OPTIONS.map((sys) => {
                  const active = selectedSystem === sys.id;
                  return (
                    <button
                      key={sys.id}
                      type="button"
                      onClick={() => {
                        setSelectedSystem(sys.id);
                        setPinnedFma(null);
                        if (sys.id !== 'all') {
                          const match = ORGANS_2D.find((o) => o.system === sys.id);
                          if (match) setSelectedOrganId(match.id);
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
                      <i style={{ ['--c' as string]: sys.color }} />
                      <span>
                        <b>{sys.label}</b>
                        <small>{sys.latin}</small>
                      </span>
                    </button>
                  );
                })}

                <h4>Dissection &amp; Tissue Layers</h4>
                <div className="note space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--ink-dim)]">
                    <span className="flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5" /> Muscles
                    </span>
                    <div className="flex gap-1">
                      {(['off', 'translucent', 'solid'] as MuscleOpacityMode[]).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMuscleMode(m)}
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize border ${
                            muscleMode === m
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                              : 'border-[var(--line)] bg-[var(--paper-2)] text-[var(--muted)]'
                          }`}
                        >
                          {m === 'translucent' ? 'Fade' : m}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowSkinShell((v) => !v)}
                    className={`lab-btn flex w-full items-center justify-between text-xs ${
                      showSkinShell ? 'is-on' : ''
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Eye className="ico" /> Body Contour
                    </span>
                    <span className="font-[var(--mono)] text-[10px]">
                      {showSkinShell ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setXrayRibs((v) => !v)}
                    className={`lab-btn flex w-full items-center justify-between text-xs ${
                      xrayRibs ? 'is-on' : ''
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Crosshair className="ico" /> X-Ray Skeleton
                    </span>
                    <span className="font-[var(--mono)] text-[10px]">{xrayRibs ? 'ON' : 'OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCirculation((v) => !v)}
                    className={`lab-btn flex w-full items-center justify-between text-xs ${
                      showCirculation ? 'is-on' : ''
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Activity className="ico" /> Vascular Pulse
                    </span>
                    <span className="font-[var(--mono)] text-[10px]">
                      {showCirculation ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>

                <h4>Cardiorespiratory Pace</h4>
                <div className="note space-y-2.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    {ACTIVITY_PRESETS.map((preset) => {
                      const active = Math.abs(bpm - preset.bpm) <= 5;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setBpm(preset.bpm);
                            setIsPlaying(true);
                          }}
                          className={`rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                              : 'border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink-dim)]'
                          }`}
                        >
                          <div>{preset.label}</div>
                          <div className="font-[var(--mono)] text-[10px] tabular-nums opacity-75">
                            {preset.bpm} BPM
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <label className="hw-slider">
                    <span>
                      <span>Heart Rate</span>
                      <em className="tabular-nums">{bpm} BPM</em>
                    </span>
                    <input
                      type="range"
                      min={42}
                      max={185}
                      value={bpm}
                      onChange={(e) => setBpm(Number(e.target.value))}
                    />
                  </label>
                </div>
              </aside>

              {/* Center Interactive MRI-Projected 2D Human Anatomy Canvas */}
              <div
                className="lab-stage flex items-center justify-center p-2 sm:p-3"
                style={{ minHeight: 590 }}
              >
                <div className="relative flex h-full w-full items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-2">
                  {/* Top-left Metadata (Clean unboxed text, zero static pills) */}
                  <div className="pointer-events-none absolute left-3.5 top-3 z-10 flex items-center gap-2 text-[11px] font-medium text-[var(--ink-dim)]">
                    <HeartPulse className="h-3.5 w-3.5 text-[#dc2626]" />
                    <span className="font-semibold text-[var(--ink)]">
                      {bodySex === 'male' ? 'Male BodyParts3D' : 'Female HuBMAP'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{isPosterior ? 'Posterior' : 'Anterior'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {pinnedFma ? pinnedFma.name : ANATOMY_REGION_VIEWS[region].label}
                    </span>
                  </div>

                  {/* Top-right Zoom Controls + Hover Readout */}
                  <div className="absolute right-3 top-2.5 z-10 flex items-center gap-1.5">
                    {hoverLabel && (
                      <span className="mr-1 text-[11px] font-semibold text-[var(--ink)]">
                        {hoverLabel}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setZoomMul((z) => Math.min(2.6, Number((z + 0.35).toFixed(2))))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-2)]"
                      aria-label="Zoom In Anatomy"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomMul((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--paper-2)]"
                      aria-label="Zoom Out Anatomy"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Active Find-Structure Quiz Prompt Strip (Top center over viewport) */}
                  {inspectorMode === 'quiz' && quizSubMode === 'find' && (
                    <div
                      className="pointer-events-none absolute left-1/2 top-11 z-10 flex items-center gap-2 rounded-lg border border-[var(--accent)] bg-[var(--paper)] px-3 py-1.5 text-xs shadow-sm"
                      style={{ transform: 'translateX(-50%)' }}
                    >
                      <Crosshair className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>
                        Tap on: <strong>{currentFindTarget.title}</strong> ({currentFindTarget.latin})
                      </span>
                    </div>
                  )}

                  <svg
                    viewBox={computedViewBox}
                    className="h-full max-h-[640px] w-full max-w-[490px] select-none"
                    role="img"
                    aria-label="Detailed 2D human anatomy vector atlas projected from BodyParts3D and HuBMAP"
                  >
                    <defs>
                      <radialGradient id="skinShadeGrad" cx="50%" cy="22%" r="74%">
                        <stop offset="0%" stopColor="#efe2d2" />
                        <stop offset="100%" stopColor="#d7c2aa" />
                      </radialGradient>
                      <linearGradient id="lungTissueGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#fca5a5" />
                        <stop offset="100%" stopColor="#e11d48" />
                      </linearGradient>
                      <radialGradient id="myocardiumGrad" cx="42%" cy="35%" r="70%">
                        <stop offset="0%" stopColor="#ef4444" />
                        <stop offset="65%" stopColor="#b91c1c" />
                        <stop offset="100%" stopColor="#7f1d1d" />
                      </radialGradient>
                      <linearGradient id="liverTissueGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#991b1b" />
                        <stop offset="100%" stopColor="#6b1414" />
                      </linearGradient>
                    </defs>

                    {/* Subtle anatomical scale axes */}
                    <g opacity="0.18" stroke="#64748b" strokeWidth="0.6" strokeDasharray="3 5">
                      <line x1="260" y1="12" x2="260" y2="948" />
                      <line x1="25" y1="253" x2="495" y2="253" />
                      <line x1="25" y1="465" x2="495" y2="465" />
                    </g>

                    {/* 1. INTEGUMENTARY SKIN SHELL (BodyParts3D Male / HuBMAP Female) */}
                    {showSkinShell && (
                      <path
                        d={skinPath}
                        fill="url(#skinShadeGrad)"
                        fillRule="evenodd"
                        fillOpacity={xrayRibs ? 0.28 : selectedSystem === 'integumentary' ? 0.94 : 0.72}
                        stroke="#9b836b"
                        strokeWidth="1.2"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoverLabel('Integumentary Surface (Skin)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                    )}

                    {/* 2. AXIAL & APPENDICULAR SKELETAL SYSTEM (30+ BodyParts3D bone structures) */}
                    <g
                      opacity={xrayRibs ? 0.96 : sysOpacity('skeletal', 0.88)}
                      fillRule="evenodd"
                      stroke="#64748b"
                      strokeWidth="0.55"
                    >
                      <path
                        d={paths.lower_limb_bones}
                        fill={selectedOrganId === 'femur' ? '#fde68a' : '#e5dec9'}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('femur')}
                        onMouseEnter={() => setHoverLabel('Femur, Patella, Tibia & Fibula')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.upper_limb_bones}
                        fill={selectedOrganId === 'femur' ? '#fde68a' : '#e5dec9'}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('femur')}
                        onMouseEnter={() => setHoverLabel('Humerus, Radius, Ulna & Hand')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.pelvis}
                        fill={selectedOrganId === 'pelvis' ? '#fde68a' : '#dfd7be'}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('pelvis')}
                        onMouseEnter={() => setHoverLabel('Pelvis & Sacrum (Os coxae)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.spine}
                        fill={selectedOrganId === 'spine' ? '#fde68a' : '#e2dac2'}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('spine')}
                        onMouseEnter={() => setHoverLabel('Vertebral Column (33 Vertebrae)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.clavicle_scapula}
                        fill={selectedOrganId === 'ribcage' ? '#fde68a' : '#e5dec9'}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('ribcage')}
                        onMouseEnter={() => setHoverLabel('Clavicles & Scapulae')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.skull}
                        fill={selectedOrganId === 'skull' ? '#fde68a' : '#eae4d3'}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('skull')}
                        onMouseEnter={() => setHoverLabel('Skull & Cranium (22 Bones)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.mandible}
                        fill={selectedOrganId === 'skull' ? '#fde68a' : '#e5dec9'}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('skull')}
                        onMouseEnter={() => setHoverLabel('Mandible')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      {/* Posterior Ribcage behind thoracic viscera */}
                      {isPosterior && (
                        <path
                          d={paths.ribcage}
                          fill={selectedOrganId === 'ribcage' ? '#fde68a' : '#e8e2d0'}
                          fillOpacity={xrayRibs ? 0.92 : 0.72}
                          className="cursor-pointer"
                          onClick={() => handleSelectOrgan('ribcage')}
                          onMouseEnter={() => setHoverLabel('Thoracic Ribcage & Sternum')}
                          onMouseLeave={() => setHoverLabel(null)}
                        />
                      )}
                    </g>

                    {/* 3. DEEP VISCERA: URINARY, REPRODUCTIVE & RETROPERITONEAL GLANDS */}
                    <g opacity={sysOpacity('urinary', 0.96)} fillRule="evenodd">
                      <path
                        d={paths.right_kidney}
                        fill="#8b3d5c"
                        stroke="#4c1d3d"
                        strokeWidth="0.7"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('kidneys')}
                        onMouseEnter={() => setHoverLabel('Right Kidney (Ren dexter)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.left_kidney}
                        fill="#8b3d5c"
                        stroke="#4c1d3d"
                        strokeWidth="0.7"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('kidneys')}
                        onMouseEnter={() => setHoverLabel('Left Kidney (Ren sinister)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.ureters_bladder}
                        fill="#a855f7"
                        stroke="#581c87"
                        strokeWidth="0.65"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('bladder')}
                        onMouseEnter={() => setHoverLabel('Ureters & Urinary Bladder')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                    </g>

                    {/* Reproductive System (Male or Female Reference) */}
                    <g opacity={sysOpacity('reproductive', 0.92)} fillRule="evenodd">
                      <path
                        d={bodySex === 'male' ? paths.repro_male : paths.repro_female}
                        fill="#db7093"
                        stroke="#831843"
                        strokeWidth="0.65"
                      />
                    </g>

                    {/* 4. NERVOUS & SENSORY SYSTEM */}
                    <g opacity={sysOpacity('nervous', 0.96)} fillRule="evenodd">
                      <path
                        d={paths.spinal_cord}
                        fill="#eab308"
                        stroke="#854d0e"
                        strokeWidth="0.6"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('spinal_cord')}
                        onMouseEnter={() => setHoverLabel('Spinal Cord (Medulla spinalis)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.nerves}
                        fill="#facc15"
                        stroke="#a16207"
                        strokeWidth="0.45"
                        opacity="0.88"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('spinal_cord')}
                        onMouseEnter={() => setHoverLabel('Peripheral Nerve Plexuses')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.brain}
                        fill="#facc15"
                        stroke="#92400e"
                        strokeWidth="0.75"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('brain')}
                        onMouseEnter={() => setHoverLabel('Brain (Encephalon · 86B Neurons)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      {/* Cerebral hemisphere sulci/gyri detail inside projected brain */}
                      <path
                        d="M 260 48 L 260 112 M 234 66 Q 246 60 255 68 M 265 68 Q 274 60 286 66 M 232 82 Q 245 78 256 86 M 264 86 Q 275 78 288 82"
                        fill="none"
                        stroke="#a16207"
                        strokeWidth="1.0"
                        strokeLinecap="round"
                        opacity="0.72"
                        className="pointer-events-none"
                      />
                      <circle ref={brainSparkRef} cx="260" cy="76" r="5" fill="#fef08a" opacity="0.4" />
                      <path
                        d={paths.eyes}
                        fill="#38bdf8"
                        stroke="#0c4a6e"
                        strokeWidth="0.7"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('eyes')}
                        onMouseEnter={() => setHoverLabel('Eyes (Oculi)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                    </g>

                    {/* 5. DIGESTIVE, ENDOCRINE & LYMPHATIC SYSTEMS */}
                    <g opacity={sysOpacity('digestive', 0.96)} fillRule="evenodd">
                      <path
                        d={paths.esophagus}
                        fill="#d97706"
                        stroke="#78350f"
                        strokeWidth="0.6"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('esophagus')}
                        onMouseEnter={() => setHoverLabel('Esophagus')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.small_intestine}
                        fill="#f5b895"
                        stroke="#9a3412"
                        strokeWidth="0.65"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('intestines')}
                        onMouseEnter={() => setHoverLabel('Small Intestine (Duodenum, Jejunum, Ileum)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.large_intestine}
                        fill="#c9855a"
                        stroke="#7c2d12"
                        strokeWidth="0.7"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('intestines')}
                        onMouseEnter={() => setHoverLabel('Large Intestine (Colon & Cecum)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.pancreas}
                        fill="#fbbf24"
                        stroke="#92400e"
                        strokeWidth="0.65"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('pancreas')}
                        onMouseEnter={() => setHoverLabel('Pancreas (Exocrine & Endocrine)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.stomach}
                        fill="#f59e0b"
                        stroke="#92400e"
                        strokeWidth="0.75"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('stomach')}
                        onMouseEnter={() => setHoverLabel('Stomach (Gaster)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.liver}
                        fill="url(#liverTissueGrad)"
                        stroke="#450a0a"
                        strokeWidth="0.75"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('liver')}
                        onMouseEnter={() => setHoverLabel('Liver (Hepar)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.gallbladder}
                        fill="#16a34a"
                        stroke="#14532d"
                        strokeWidth="0.7"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('gallbladder')}
                        onMouseEnter={() => setHoverLabel('Gallbladder (Vesica biliaris)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                    </g>

                    {/* Endocrine & Lymphatic Glands */}
                    <g opacity={sysOpacity('endocrine', 0.96)} fillRule="evenodd">
                      <path
                        d={paths.spleen}
                        fill="#7e22ce"
                        stroke="#3b0764"
                        strokeWidth="0.7"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('spleen')}
                        onMouseEnter={() => setHoverLabel('Spleen (Lien)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.thymus}
                        fill="#14b8a6"
                        stroke="#134e4a"
                        strokeWidth="0.65"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('endocrine')}
                        onMouseEnter={() => setHoverLabel('Thymus')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.adrenals}
                        fill="#0d9488"
                        stroke="#115e59"
                        strokeWidth="0.65"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('endocrine')}
                        onMouseEnter={() => setHoverLabel('Pituitary, Pineal & Adrenal Glands')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                    </g>

                    {/* 6. RESPIRATORY SYSTEM (Live Breathing Lungs + Diaphragm + Larynx/Trachea) */}
                    <g opacity={sysOpacity('respiratory', 0.94)} fillRule="evenodd">
                      <path
                        d={paths.airway}
                        fill="#38bdf8"
                        stroke="#0369a1"
                        strokeWidth="0.7"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('airway')}
                        onMouseEnter={() => setHoverLabel('Larynx & Trachea')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <g
                        ref={lungsGroupRef}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('lungs')}
                        onMouseEnter={() => setHoverLabel('Lungs & Bronchial Tree')}
                        onMouseLeave={() => setHoverLabel(null)}
                      >
                        <path
                          d={paths.right_lung}
                          fill="url(#lungTissueGrad)"
                          fillOpacity="0.82"
                          stroke="#9f1239"
                          strokeWidth="0.7"
                        />
                        <path
                          d={paths.left_lung}
                          fill="url(#lungTissueGrad)"
                          fillOpacity="0.82"
                          stroke="#9f1239"
                          strokeWidth="0.7"
                        />
                      </g>
                      <g ref={diaphragmGroupRef}>
                        <path
                          d={paths.diaphragm}
                          fill="#c2410c"
                          fillOpacity="0.78"
                          stroke="#7c2d12"
                          strokeWidth="0.7"
                          className="cursor-pointer"
                          onClick={() => handleSelectOrgan('lungs')}
                          onMouseEnter={() => setHoverLabel('Respiratory Diaphragm')}
                          onMouseLeave={() => setHoverLabel(null)}
                        />
                      </g>
                    </g>

                    {/* 7. CARDIOVASCULAR NETWORK & LIVE 4-CHAMBER BEATING HEART */}
                    <g opacity={sysOpacity('cardiovascular', 0.98)} fillRule="evenodd">
                      {/* Full projected Venous & Arterial BodyParts3D trees */}
                      <path
                        d={paths.veins}
                        fill="#2563eb"
                        stroke="#1e3a8a"
                        strokeWidth="0.45"
                        opacity="0.88"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('veins')}
                        onMouseEnter={() => setHoverLabel('Systemic Venous Tree & Venae Cavae')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.arteries}
                        fill="#dc2626"
                        stroke="#7f1d1d"
                        strokeWidth="0.45"
                        opacity="0.92"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('aorta')}
                        onMouseEnter={() => setHoverLabel('Systemic Arterial Tree')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                      <path
                        d={paths.aorta}
                        fill="#ef4444"
                        stroke="#7f1d1d"
                        strokeWidth="0.7"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('aorta')}
                        onMouseEnter={() => setHoverLabel('Aortic Arch & Descending Aorta')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />

                      {/* Animated Arterial & Venous Circulation Pulse Streamlines */}
                      {showCirculation && (
                        <g className="pointer-events-none" fill="none" strokeLinecap="round">
                          <path
                            ref={arterialPulseRef}
                            d={`M ${heartCx} ${heartCy - 18} C ${heartCx} ${heartCy - 45} ${calloutX(262)} ${heartCy - 45} ${calloutX(262)} 390 M ${calloutX(262)} 390 L ${calloutX(226)} 815 M ${calloutX(262)} 390 L ${calloutX(294)} 815 M ${calloutX(258)} 195 L ${calloutX(246)} 84 M ${calloutX(264)} 195 L ${calloutX(274)} 84 M ${calloutX(250)} 200 L ${calloutX(160)} 475 M ${calloutX(270)} 200 L ${calloutX(360)} 475`}
                            stroke="#fca5a5"
                            strokeWidth="2.1"
                            strokeDasharray="6 14"
                          />
                          <path
                            ref={venousPulseRef}
                            d={`M ${calloutX(218)} 810 L ${calloutX(252)} 388 L ${calloutX(252)} ${heartCy - 12} M ${calloutX(302)} 810 L ${calloutX(252)} 388 M ${calloutX(152)} 478 L ${calloutX(248)} 208 M ${calloutX(368)} 478 L ${calloutX(256)} 208 M ${calloutX(242)} 92 L ${calloutX(252)} ${heartCy - 15}`}
                            stroke="#93c5fd"
                            strokeWidth="1.9"
                            strokeDasharray="5 15"
                          />
                        </g>
                      )}

                      {/* Live Beating 4-Chamber Heart anchored to BodyParts3D heart coordinates */}
                      <circle
                        ref={heartHaloRef}
                        cx={heartCx}
                        cy={heartCy}
                        r="32"
                        fill="none"
                        stroke="#dc2626"
                        strokeWidth="2.1"
                        opacity="0.2"
                        className="pointer-events-none"
                      />
                      <g
                        ref={heartGroupRef}
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('heart')}
                        onMouseEnter={() => setHoverLabel('Heart (4-Chamber Live Pump · Cor)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      >
                        {/* Real BodyParts3D outer heart contour */}
                        <path
                          d={paths.heart}
                          fill="url(#myocardiumGrad)"
                          stroke="#7f1d1d"
                          strokeWidth="1.0"
                        />
                        {/* Animated Right & Left Atria */}
                        <g ref={atriaGroupRef}>
                          <ellipse
                            cx={heartCx - 9}
                            cy={heartCy - 11}
                            rx="9.5"
                            ry="7.5"
                            fill="#3b82f6"
                            fillOpacity="0.72"
                            stroke="#1e3a8a"
                            strokeWidth="1"
                          />
                          <ellipse
                            cx={heartCx + 10}
                            cy={heartCy - 11}
                            rx="9.5"
                            ry="7.5"
                            fill="#ef4444"
                            fillOpacity="0.78"
                            stroke="#7f1d1d"
                            strokeWidth="1"
                          />
                        </g>
                        {/* Animated Right & Left Ventricles + Interventricular Septum */}
                        <g ref={ventriclesGroupRef}>
                          <path
                            d={`M ${heartCx - 16} ${heartCy - 2} C ${heartCx - 15} ${heartCy + 14} ${heartCx - 1} ${heartCy + 23} ${heartCx + 9} ${heartCy + 24} L ${heartCx + 2} ${heartCy - 2} Z`}
                            fill="#2563eb"
                            fillOpacity="0.46"
                          />
                          <line
                            x1={heartCx + 1}
                            y1={heartCy - 3}
                            x2={heartCx + 8}
                            y2={heartCy + 23}
                            stroke="#fecaca"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </g>
                        {/* Synchronized Tricuspid & Mitral Valve Leaflets */}
                        <path
                          ref={mitralValveRef}
                          d={`M ${heartCx - 9} ${heartCy - 3} L ${heartCx - 5} ${heartCy + 1} M ${heartCx + 9} ${heartCy - 3} L ${heartCx + 5} ${heartCy + 1}`}
                          stroke="#fef08a"
                          strokeWidth="2.0"
                          strokeLinecap="round"
                        />
                      </g>
                    </g>

                    {/* 8. ANTERIOR RIBCAGE OVERLAY */}
                    {!isPosterior && (
                      <path
                        d={paths.ribcage}
                        fill="#e8e2d0"
                        fillRule="evenodd"
                        fillOpacity={xrayRibs ? 0.88 : selectedSystem === 'skeletal' ? 0.84 : 0.34}
                        stroke="#64748b"
                        strokeWidth="0.65"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('ribcage')}
                        onMouseEnter={() => setHoverLabel('Ribcage (12 Pairs) & Sternum')}
                        onMouseLeave={() => setHoverLabel(null)}
                      />
                    )}

                    {/* 9. MUSCULAR OVERLAY (Anterior or Posterior groups) */}
                    {muscleOpacityVal > 0 && (
                      <g
                        opacity={muscleOpacityVal}
                        fillRule="evenodd"
                        stroke="#6b211f"
                        strokeWidth="0.55"
                        className="cursor-pointer"
                        onClick={() => handleSelectOrgan('muscles')}
                        onMouseEnter={() => setHoverLabel('Skeletal Musculature (640+ Muscles)')}
                        onMouseLeave={() => setHoverLabel(null)}
                      >
                        <path d={paths.muscles_head_neck} fill="#b84a45" />
                        <path
                          d={isPosterior ? paths.muscles_trunk_post : paths.muscles_trunk_ant}
                          fill="#b84a45"
                        />
                        <path d={paths.muscles_limbs} fill="#a8413d" />
                      </g>
                    )}

                    {/* 10. SELECTED ORGAN OR SEARCHED FMA CROSSHAIR RETICLE */}
                    {(() => {
                      const rx = pinnedFma
                        ? calloutX(pinnedFma.cx)
                        : calloutX(selectedOrgan.cx);
                      const ry = pinnedFma ? pinnedFma.cy : selectedOrgan.cy;
                      return (
                        <g className="pointer-events-none">
                          <circle
                            cx={rx}
                            cy={ry}
                            r="18"
                            fill="none"
                            stroke="#ff6b1a"
                            strokeWidth="2"
                            strokeDasharray="4 3"
                          />
                          <circle cx={rx} cy={ry} r="3.5" fill="#ff6b1a" />
                        </g>
                      );
                    })()}

                    {/* 11. ANATOMICAL CALLOUT LABELS */}
                    {showLabels && (
                      <g fontSize="9.5" fontFamily="ui-monospace, monospace" fontWeight="700">
                        {[
                          { id: 'brain', x: 356, y: 66, lx: 294, ly: 76, text: 'Brain' },
                          { id: 'airway', x: 118, y: 168, lx: 254, ly: 174, text: 'Trachea' },
                          { id: 'lungs', x: 112, y: 234, lx: 214, ly: 234, text: 'Lungs' },
                          { id: 'heart', x: 362, y: 248, lx: 294, ly: 252, text: 'Heart' },
                          { id: 'liver', x: 108, y: 304, lx: 212, ly: 304, text: 'Liver' },
                          { id: 'stomach', x: 366, y: 318, lx: 308, ly: 318, text: 'Stomach' },
                          { id: 'kidneys', x: 108, y: 362, lx: 220, ly: 360, text: 'Kidneys' },
                          { id: 'intestines', x: 366, y: 398, lx: 304, ly: 398, text: 'Colon' },
                          { id: 'pelvis', x: 110, y: 465, lx: 196, ly: 465, text: 'Pelvis' },
                          { id: 'femur', x: 114, y: 605, lx: 208, ly: 605, text: 'Femur' },
                        ].map((lbl) => {
                          const isSel = selectedOrganId === lbl.id;
                          const sx = calloutX(lbl.x);
                          const lx = calloutX(lbl.lx);
                          const boxX = sx - 32;
                          return (
                            <g
                              key={lbl.id}
                              className="cursor-pointer"
                              onClick={() => handleSelectOrgan(lbl.id)}
                            >
                              <line
                                x1={lx}
                                y1={lbl.ly}
                                x2={sx}
                                y2={lbl.y}
                                stroke={isSel ? '#ff6b1a' : '#64748b'}
                                strokeWidth="1.1"
                              />
                              <rect
                                x={boxX}
                                y={lbl.y - 9}
                                width="64"
                                height="18"
                                rx="5"
                                fill={isSel ? '#0c0c0c' : '#f9f9f7'}
                                stroke={isSel ? '#ff6b1a' : '#cbd5e1'}
                                strokeWidth="1"
                              />
                              <text
                                x={sx}
                                y={lbl.y + 3}
                                textAnchor="middle"
                                fill={isSel ? '#ffffff' : '#0c0c0c'}
                              >
                                {lbl.text}
                              </text>
                            </g>
                          );
                        })}
                      </g>
                    )}
                  </svg>
                </div>
              </div>

              {/* Right Inspector: Live Telemetry, Synchronized ECG, OrganUI Sub-Structures & Quizzes */}
              <aside className="lab-side">
                <div className="lab-pane space-y-3">
                  {/* Live Cardiovascular Telemetry */}
                  <dl className="tiles">
                    <div className="tile">
                      <dt>Heart Rate</dt>
                      <dd>{bpm} BPM</dd>
                    </div>
                    <div className="tile">
                      <dt>Cardiac Output</dt>
                      <dd>{cardiacOutputLMin} L/m</dd>
                    </div>
                    <div className="tile">
                      <dt>Resp. Rate</dt>
                      <dd>{breathsPerMin} /min</dd>
                    </div>
                    <div className="tile">
                      <dt>Est. BP</dt>
                      <dd>
                        {systolicBp}/{diastolicBp}
                      </dd>
                    </div>
                  </dl>

                  {/* Synchronized Live ECG Monitor Strip */}
                  <div className="overflow-hidden rounded-xl border border-[#262626] bg-[#101412] p-2.5 text-[#f2f2ef]">
                    <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold">
                      <span className="font-[var(--mono)] uppercase tracking-wider text-[#34d399]">
                        Lead II ECG · Live Sync
                      </span>
                      <span
                        className="font-[var(--mono)] text-[10px]"
                        style={{ color: cycleUi.color }}
                      >
                        {cycleUi.name}
                      </span>
                    </div>

                    <svg
                      viewBox={`0 0 ${ECG_W} ${ECG_H}`}
                      className="h-[64px] w-full rounded border border-[#1f2924] bg-[#0a0f0c]"
                    >
                      <g stroke="#1a2c22" strokeWidth="0.6">
                        {[14, 28, 42, 56].map((gy) => (
                          <line key={gy} x1="0" y1={gy} x2={ECG_W} y2={gy} />
                        ))}
                        {[40, 80, 120, 160, 200, 240].map((gx) => (
                          <line key={gx} x1={gx} y1="0" x2={gx} y2={ECG_H} />
                        ))}
                      </g>
                      <polyline
                        ref={ecgPolylineRef}
                        fill="none"
                        stroke="#22c55e"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                        points={`0,${ECG_BASE_Y} ${ECG_W},${ECG_BASE_Y}`}
                      />
                      <circle ref={ecgDotRef} cx={ECG_W - 2} cy={ECG_BASE_Y} r="3" fill="#86efac" />
                    </svg>
                    <p className="mt-1.5 text-[11px] text-[#9ca3af]">{cycleUi.detail}</p>
                  </div>

                  {/* Inspector vs Quiz Mode Segmented Switch */}
                  <div className="flex items-center gap-1 rounded-lg bg-[var(--bg2)] p-1">
                    <button
                      type="button"
                      onClick={() => setInspectorMode('inspect')}
                      className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        inspectorMode === 'inspect'
                          ? 'bg-[var(--paper)] text-[var(--ink)] shadow-sm'
                          : 'text-[var(--muted)]'
                      }`}
                    >
                      Structure Deep-Dive
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorMode('quiz')}
                      className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        inspectorMode === 'quiz'
                          ? 'bg-[var(--paper)] text-[var(--ink)] shadow-sm'
                          : 'text-[var(--muted)]'
                      }`}
                    >
                      Anatomy Quiz
                    </button>
                  </div>

                  {inspectorMode === 'quiz' ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQuizSubMode('find')}
                          className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            quizSubMode === 'find'
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                              : 'border-[var(--line)] bg-[var(--paper-2)] text-[var(--muted)]'
                          }`}
                        >
                          Find on Body (18)
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuizSubMode('mcq')}
                          className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            quizSubMode === 'mcq'
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                              : 'border-[var(--line)] bg-[var(--paper-2)] text-[var(--muted)]'
                          }`}
                        >
                          Physiology MCQ
                        </button>
                      </div>

                      {quizSubMode === 'find' ? (
                        <div className="ai-quiz space-y-2">
                          <div className="flex items-center justify-between text-[11px] font-[var(--mono)] text-[var(--muted)]">
                            <span>
                              Challenge {(findQuizIdx % BODY_ATLAS_FIND_QUIZ.length) + 1} /{' '}
                              {BODY_ATLAS_FIND_QUIZ.length}
                            </span>
                            <span className="tabular-nums">
                              Score: {findQuizScore.hits}/{findQuizScore.tries}
                            </span>
                          </div>
                          <h4>
                            Find: {currentFindTarget.title} ({currentFindTarget.latin})
                          </h4>
                          <p className="text-xs text-[var(--ink-dim)]">
                            Tap directly on the structure in the 2D anatomical figure.
                          </p>
                          <p className="rounded-md border border-[var(--line)] bg-[var(--paper-2)] p-2 text-[11.5px] text-[var(--ink-dim)]">
                            Hint: {currentFindTarget.hint}
                          </p>
                          {findFeedback && (
                            <p
                              className={`text-xs font-semibold ${
                                findFeedback.ok ? 'text-[var(--ok)]' : 'text-[var(--bad)]'
                              }`}
                            >
                              {findFeedback.msg}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setFindQuizIdx((n) => n + 1);
                              setFindFeedback(null);
                            }}
                            className="btn btn--sm w-full"
                          >
                            Next Structure Challenge
                          </button>
                        </div>
                      ) : (
                        <div className="ai-quiz">
                          <p className="ai-quiz__tag">
                            {selectedOrgan.name} · {selectedOrgan.fmaId}
                          </p>
                          <h4>{activeMcq.question}</h4>
                          <div className="ai-quiz__opts">
                            {activeMcq.options.map((opt, idx) => {
                              const answered = mcqChoice !== null;
                              const isChosen = mcqChoice === idx;
                              const isRight = idx === activeMcq.answerIndex;
                              let extraCls = '';
                              if (answered && isRight) extraCls = 'is-right';
                              else if (answered && isChosen && !isRight) extraCls = 'is-wrong';
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => handleAnswerMcq(idx)}
                                  className={`btn btn--sm ai-quiz__opt ${extraCls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {mcqChoice !== null && (
                            <p className="ai-quiz__why">
                              <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-[var(--ok)]" />
                              {activeMcq.explanation}
                            </p>
                          )}
                          {activeQuizList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setMcqIndex((n) => n + 1);
                                setMcqChoice(null);
                              }}
                              className="btn btn--sm mt-3 w-full"
                            >
                              Next Question
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Organ Identity & Physiology */}
                      <div className="note space-y-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-[var(--mono)] text-[var(--muted)]">
                            <span>{selectedOrgan.regionLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{selectedOrgan.fmaId}</span>
                            {presetMatch && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{presetMatch.label}</span>
                              </>
                            )}
                          </div>
                          <h4 className="mt-1 text-[15px] font-bold text-[var(--ink)]">
                            {selectedOrgan.name}
                          </h4>
                          <p className="text-[11px] italic text-[var(--muted)]">
                            {selectedOrgan.latinName}
                          </p>
                        </div>

                        {pinnedFma && (
                          <div className="rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] p-2 text-[11.5px] text-[var(--ink)]">
                            Focused FMA Structure: <strong>{pinnedFma.name}</strong> ({pinnedFma.fmaId})
                          </div>
                        )}

                        <p className="text-xs leading-relaxed text-[var(--ink-dim)]">
                          {selectedOrgan.summary}
                        </p>
                        <p className="rounded-lg border border-[var(--line)] bg-[var(--paper-2)] p-2 text-[11.5px] leading-relaxed text-[var(--ink)]">
                          <strong>Mechanism:</strong> {selectedOrgan.physiologyRole}
                        </p>
                      </div>

                      {/* Body-Atlas-3D / OrganUI Sub-Structure Explorer */}
                      {subTree && subTree.structures.length > 0 && (
                        <div className="note space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold text-[var(--ink)]">
                              Organ Sub-Structures ({subTree.structures.length})
                            </h4>
                            <span className="text-[10.5px] font-[var(--mono)] text-[var(--muted)]">
                              BodyParts3D
                            </span>
                          </div>
                          <div className="flex max-h-36 flex-wrap gap-1 overflow-y-auto">
                            {subTree.structures.map((sub, idx) => {
                              const active = idx === selectedSubIdx;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => setSelectedSubIdx(idx)}
                                  className={`rounded-md border px-2 py-1 text-left text-[11px] transition-colors ${
                                    active
                                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--ink)]'
                                      : 'border-[var(--line)] bg-[var(--paper-2)] text-[var(--ink-dim)]'
                                  }`}
                                >
                                  {sub.label}
                                </button>
                              );
                            })}
                          </div>
                          {subTree.structures[selectedSubIdx] && (
                            <div className="rounded-lg border border-[var(--line)] bg-[var(--paper-2)] p-2 text-[11.5px]">
                              <div className="font-semibold text-[var(--ink)]">
                                {subTree.structures[selectedSubIdx].label} ·{' '}
                                <span className="font-normal text-[var(--muted)]">
                                  {subTree.structures[selectedSubIdx].group}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[var(--ink-dim)]">
                                {subTree.structures[selectedSubIdx].description}
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Exam Takeaways */}
                      <div className="note space-y-1.5">
                        <h4 className="text-xs font-bold text-[var(--ink)]">
                          Clinical &amp; Board Takeaways
                        </h4>
                        <ul className="space-y-1 text-xs text-[var(--ink-dim)]">
                          {selectedOrgan.examFacts.map((fact) => (
                            <li key={fact}>• {fact}</li>
                          ))}
                        </ul>
                      </div>

                      {/* Micro-Anatomy OpenStax Reference */}
                      <div className="note space-y-1.5 border border-[var(--line)]">
                        <h4 className="text-xs font-bold text-[var(--ink)]">
                          {selectedOrgan.microTopicTitle}
                        </h4>
                        <ul className="space-y-1 text-[11.5px] text-[var(--ink-dim)]">
                          {selectedOrgan.microFacts.map((mf) => (
                            <li key={mf}>• {mf}</li>
                          ))}
                        </ul>
                        <p className="pt-1 font-[var(--mono)] text-[10.5px] text-[var(--muted)]">
                          {selectedOrgan.vitalsLabel}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
