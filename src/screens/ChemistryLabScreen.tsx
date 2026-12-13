import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Beaker,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  Droplets,
  Flame,
  FlaskConical,
  HelpCircle,
  LayoutGrid,
  Link2,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Shuffle,
  Sparkles,
  Square,
  Table2,
  TestTube2,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import type { PracticalRecord } from '../types';
import { dbAll, dbPut, uid } from '../db/studyDb';
import {
  ANION_CHOICES,
  CATION_CHOICES,
  FLAME_SALTS,
  PH_BENCH_SAMPLES,
  SALT_REAGENTS,
  SALT_SAMPLES,
  TITRATION_PRESETS,
  calculateTitrationPh,
  evaluateSaltTest,
  type FlameSaltSample,
  type IndicatorOptionId,
  type PhBenchSample,
  type SaltReactionVisual,
  type SaltReagentGroup,
  type SaltReagentId,
  type SaltSampleDef,
  type TitrationPreset,
} from '../utils/chemAiLabsData';
import {
  CBSE_46_LABS,
  type CbseClassLevel,
  type CbseEngineKind,
  type CbseLabDef,
} from '../utils/cbse46Catalog';
import { ChemStoichBench } from '../components/ChemStoichBench';
import {
  ChromatographyBench,
  ElectrochemBench,
  EquilibriumBench,
  KineticsBench,
  OrganicBench,
  ReactionTubeBench,
  ThermoBench,
} from '../components/ChemInteractiveSims';
import { ChemLabTools } from '../components/ChemLabTools';
import {
  ChemLiveAssistantPanel,
  type AssistantViewTab,
} from '../components/ChemLiveAssistantPanel';
import {
  evaluateLiveReactionCoach,
  getLabGuidancePack,
} from '../utils/chemLabAssistantData';

interface ChemistryLabScreenProps {
  initialLabId?: string;
  initialLinkedPracticalId?: string;
  onOpenPracticals?: () => void;
  onToast: (msg: string) => void;
}

interface JournalEntry {
  id: string;
  time: string;
  module: string;
  action: string;
  observation: string;
}

interface TitreTrial {
  trialNo: number;
  initialMl: number;
  finalMl: number;
  usedMl: number;
}

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

const OPEN_BENCH_ENGINES: { id: CbseEngineKind; label: string }[] = [
  { id: 'stoich', label: 'Stoichiometry' },
  { id: 'kinetics', label: 'Kinetics' },
  { id: 'electrochem', label: 'Electrochemistry' },
  { id: 'thermo', label: 'Thermochemistry' },
  { id: 'equilibrium', label: 'Equilibrium' },
  { id: 'chromatography', label: 'Chromatography' },
  { id: 'organic', label: 'Organic Tests' },
  { id: 'reaction_tube', label: 'Reaction Tubes' },
];

export const ChemistryLabScreen: React.FC<ChemistryLabScreenProps> = ({
  initialLabId,
  initialLinkedPracticalId,
  onOpenPracticals,
  onToast,
}) => {
  const [selectedLabId, setSelectedLabId] = useState<string>(initialLabId || CBSE_46_LABS[27].id);
  const [showAll46Drawer, setShowAll46Drawer] = useState<boolean>(false);
  const [classFilter, setClassFilter] = useState<'All' | CbseClassLevel>('All');
  const [labSearch, setLabSearch] = useState<string>('');

  const [activeModule, setActiveModule] = useState<CbseEngineKind | 'chemtools'>('titration');
  const [activePresetKey, setActivePresetKey] = useState<string>('tit-hcl-naoh');

  const [showAssistant, setShowAssistant] = useState<boolean>(true);
  const [assistantTab, setAssistantTab] = useState<AssistantViewTab>('coach');
  const [checkedPrereqsByLab, setCheckedPrereqsByLab] = useState<Record<string, string[]>>({});

  const [practicalsList, setPracticalsList] = useState<PracticalRecord[]>([]);
  const [linkedPracticalId, setLinkedPracticalId] = useState<string | null>(
    initialLinkedPracticalId || null
  );
  const [showLinkDrawer, setShowLinkDrawer] = useState<boolean>(false);

  const [showJournal, setShowJournal] = useState<boolean>(false);
  const [journal, setJournal] = useState<JournalEntry[]>([
    {
      id: 'j-init',
      time: nowTimeStr(),
      module: 'Virtual Lab',
      action: '46 CBSE Labs Ready',
      observation: 'Borosilicate glassware calibrated at 25.0 °C.',
    },
  ]);

  const logJournal = (module: string, action: string, observation: string) => {
    setJournal((prev) => [
      {
        id: `j_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        time: nowTimeStr(),
        module,
        action,
        observation,
      },
      ...prev.slice(0, 49),
    ]);
  };

  const activeLab: CbseLabDef | undefined = useMemo(
    () => CBSE_46_LABS.find((l) => l.id === selectedLabId),
    [selectedLabId]
  );

  const filtered46Labs = useMemo(() => {
    const q = labSearch.trim().toLowerCase();
    return CBSE_46_LABS.filter((l) => {
      if (classFilter !== 'All' && l.classLevel !== classFilter) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.aim.toLowerCase().includes(q) ||
        String(l.num).includes(q)
      );
    });
  }, [classFilter, labSearch]);

  // =========================================================
  // MODULE 1: INTERACTIVE TITRATION RIG
  // =========================================================
  const [presetId, setPresetId] = useState<string>(TITRATION_PRESETS[0].id);
  const preset: TitrationPreset = useMemo(
    () => TITRATION_PRESETS.find((p) => p.id === presetId) || TITRATION_PRESETS[0],
    [presetId]
  );

  // Core-Up Titration Preparation State (zero preloaded solution!)
  const [weighedMassG, setWeighedMassG] = useState<number>(0);
  const [flaskDiluted250, setFlaskDiluted250] = useState<boolean>(false);
  const [pipetteVolumeMl, setPipetteVolumeMl] = useState<number>(0);
  const [auxH2SO4Added, setAuxH2SO4Added] = useState<boolean>(false);
  const [flaskWarmed60C, setFlaskWarmed60C] = useState<boolean>(false);
  const [selectedIndicator, setSelectedIndicator] = useState<IndicatorOptionId>('phenolphthalein');
  const [indicatorDrops, setIndicatorDrops] = useState<number>(0);
  const [buretteRinsed, setBuretteRinsed] = useState<boolean>(false);
  const [buretteFilled, setBuretteFilled] = useState<boolean>(false);
  const [nozzleBled, setNozzleBled] = useState<boolean>(false);

  const [buretteReadingMl, setBuretteReadingMl] = useState<number>(0);
  const [trialStartMl, setTrialStartMl] = useState<number>(0);
  const [isDripping, setIsDripping] = useState<boolean>(false);
  const [stirrerOn, setStirrerOn] = useState<boolean>(false);
  const [dropActive, setDropActive] = useState<boolean>(false);
  const [titreTable, setTitreTable] = useState<TitreTrial[]>([]);
  const [titrationHint, setTitrationHint] = useState<boolean>(false);
  const [studentMolarity, setStudentMolarity] = useState<string>('');
  const [titrationCheck, setTitrationCheck] = useState<{ ok: boolean; msg: string } | null>(null);
  const dripTimerRef = useRef<number | null>(null);

  const preparedMolarity = useMemo(() => {
    if (!flaskDiluted250 || weighedMassG <= 0) return 0;
    const liters = preset.prep.volumetricFlaskMl / 1000;
    return +(weighedMassG / (preset.prep.molarMass * liters)).toFixed(4);
  }, [flaskDiluted250, weighedMassG, preset.prep]);

  const effectiveBuretteMolarity = useMemo(() => {
    if (preset.prep.prepTarget === 'burette' && preparedMolarity > 0) {
      return preparedMolarity;
    }
    return preset.buretteMolarity;
  }, [preset, preparedMolarity]);

  const effectiveAnalyteMolarity = useMemo(() => {
    if (preset.prep.prepTarget === 'flask' && preparedMolarity > 0) {
      return preparedMolarity;
    }
    return preset.hiddenAnalyteMolarity;
  }, [preset, preparedMolarity]);

  const prepStepsCompleted = useMemo(() => {
    const s1 = flaskDiluted250 && weighedMassG > 0;
    const s2 =
      pipetteVolumeMl >= preset.flaskVolumeMl &&
      (!preset.prep.requiresDilH2SO4 || auxH2SO4Added) &&
      (!preset.prep.requiresWarm60C || flaskWarmed60C);
    const s3 = indicatorDrops >= 2 || preset.prep.recommendedIndicator === 'self';
    const s4 = buretteRinsed && buretteFilled && nozzleBled;
    return [s1, s2, s3, s4];
  }, [
    flaskDiluted250,
    weighedMassG,
    pipetteVolumeMl,
    preset.flaskVolumeMl,
    preset.prep,
    auxH2SO4Added,
    flaskWarmed60C,
    indicatorDrops,
    buretteRinsed,
    buretteFilled,
    nozzleBled,
  ]);

  const isTitrationReady = prepStepsCompleted.every(Boolean);

  const equivalenceAddedMl = useMemo(() => {
    const analyteMmol = preset.flaskVolumeMl * effectiveAnalyteMolarity;
    const reqBuretteMmol = analyteMmol * preset.buretteToAnalyteRatio;
    return reqBuretteMmol / Math.max(0.001, effectiveBuretteMolarity);
  }, [preset.flaskVolumeMl, preset.buretteToAnalyteRatio, effectiveAnalyteMolarity, effectiveBuretteMolarity]);

  const volumeAddedInTrial = Math.max(0, +(buretteReadingMl - trialStartMl).toFixed(2));

  const flaskVisualColor = useMemo(() => {
    if (pipetteVolumeMl <= 0) return 'rgba(226, 232, 240, 0.14)';
    if (preset.prep.recommendedIndicator !== 'self' && indicatorDrops === 0) {
      // Without indicator drops, acid-base flask stays colorless!
      return 'rgba(226, 232, 240, 0.35)';
    }
    const diff = volumeAddedInTrial - equivalenceAddedMl;
    if (diff < -0.25) return preset.preColorHex;
    if (diff <= 0.35) return preset.endpointColorHex;
    return preset.overColorHex;
  }, [
    pipetteVolumeMl,
    preset,
    indicatorDrops,
    volumeAddedInTrial,
    equivalenceAddedMl,
  ]);

  const endpointStateText = useMemo(() => {
    if (!isTitrationReady) return 'Finish 4-Step Lab Prep First';
    if (preset.prep.recommendedIndicator !== 'self' && selectedIndicator !== preset.prep.recommendedIndicator) {
      return `Warning: Sub-optimal Indicator (${selectedIndicator})`;
    }
    const diff = volumeAddedInTrial - equivalenceAddedMl;
    if (diff < -0.25) return 'Before Equivalence';
    if (diff <= 0.35) return 'Endpoint Reached!';
    return 'Overshot Endpoint';
  }, [isTitrationReady, preset.prep.recommendedIndicator, selectedIndicator, volumeAddedInTrial, equivalenceAddedMl]);

  const titrationLivePh = useMemo(() => {
    return calculateTitrationPh(preset, volumeAddedInTrial, equivalenceAddedMl);
  }, [preset, volumeAddedInTrial, equivalenceAddedMl]);

  const meanTitreMl = useMemo(() => {
    if (titreTable.length === 0) return null;
    return +(titreTable.reduce((acc, r) => acc + r.usedMl, 0) / titreTable.length).toFixed(2);
  }, [titreTable]);

  const addTitrant = (deltaMl: number) => {
    if (!isTitrationReady) {
      onToast('Prepare standard solution, flask analyte + indicator, & fill/bleed burette first');
      return;
    }
    setBuretteReadingMl((prev) => {
      if (prev >= 50) {
        setIsDripping(false);
        onToast('Burette empty at 50.00 mL — click Next Trial to refill');
        return 50;
      }
      return Math.min(50, +(prev + deltaMl).toFixed(2));
    });
    setDropActive(true);
    window.setTimeout(() => setDropActive(false), 180);
  };

  useEffect(() => {
    if (!isDripping || activeModule !== 'titration' || !isTitrationReady) {
      if (dripTimerRef.current) clearInterval(dripTimerRef.current);
      return;
    }
    dripTimerRef.current = window.setInterval(() => {
      setBuretteReadingMl((prev) => {
        if (prev >= 50) {
          setIsDripping(false);
          return 50;
        }
        return Math.min(50, +(prev + 0.1).toFixed(2));
      });
      setDropActive((d) => !d);
    }, 140);
    return () => {
      if (dripTimerRef.current) clearInterval(dripTimerRef.current);
    };
  }, [isDripping, activeModule, isTitrationReady]);

  const handleSelectTitrationPreset = (id: string) => {
    const nextPreset = TITRATION_PRESETS.find((p) => p.id === id) || TITRATION_PRESETS[0];
    setIsDripping(false);
    setPresetId(id);
    setWeighedMassG(0);
    setFlaskDiluted250(false);
    setPipetteVolumeMl(0);
    setAuxH2SO4Added(false);
    setFlaskWarmed60C(false);
    setSelectedIndicator(nextPreset.prep.recommendedIndicator);
    setIndicatorDrops(0);
    setBuretteRinsed(false);
    setBuretteFilled(false);
    setNozzleBled(false);
    setBuretteReadingMl(0);
    setTrialStartMl(0);
    setTitreTable([]);
    setStudentMolarity('');
    setTitrationCheck(null);
    setTitrationHint(false);
  };

  const handleQuickPrepStandard = () => {
    setWeighedMassG(preset.prep.targetMassG);
    setFlaskDiluted250(true);
    setPipetteVolumeMl(preset.flaskVolumeMl);
    setAuxH2SO4Added(preset.prep.requiresDilH2SO4);
    setFlaskWarmed60C(preset.prep.requiresWarm60C);
    setSelectedIndicator(preset.prep.recommendedIndicator);
    setIndicatorDrops(2);
    setBuretteRinsed(true);
    setBuretteFilled(true);
    setNozzleBled(true);
    setBuretteReadingMl(0);
    setTrialStartMl(0);
    onToast(`Prepared exact ${preset.prep.targetMassG.toFixed(3)} g standard & primed burette at 0.00 mL`);
  };

  const handleRefillNextTrial = () => {
    if (!flaskDiluted250 || weighedMassG <= 0) {
      onToast('Weigh and prepare your 250 mL standard solution first');
      return;
    }
    setIsDripping(false);
    setPipetteVolumeMl(preset.flaskVolumeMl);
    setAuxH2SO4Added(preset.prep.requiresDilH2SO4);
    setFlaskWarmed60C(preset.prep.requiresWarm60C);
    setIndicatorDrops(2);
    setBuretteFilled(true);
    setNozzleBled(true);
    setBuretteReadingMl(0);
    setTrialStartMl(0);
    onToast('Fresh 20.0 mL aliquot pipetted & burette refilled to 0.00 mL for next trial');
  };

  const handleRecordTitre = () => {
    if (!isTitrationReady) {
      onToast('Complete all 4 solution preparation steps before recording a titration reading');
      return;
    }
    if (volumeAddedInTrial <= 0) {
      onToast('Dispense titrant into the flask before recording reading');
      return;
    }
    setIsDripping(false);
    const nextTrial: TitreTrial = {
      trialNo: titreTable.length + 1,
      initialMl: trialStartMl,
      finalMl: buretteReadingMl,
      usedMl: volumeAddedInTrial,
    };
    setTitreTable((prev) => [...prev, nextTrial]);
    logJournal(
      'Titration',
      `Trial ${nextTrial.trialNo}: ${preset.buretteLabel} (${effectiveBuretteMolarity.toFixed(3)} M) → ${preset.flaskLabel}`,
      `Used ${nextTrial.usedMl.toFixed(2)} mL (${endpointStateText})`
    );
    if (buretteReadingMl > 26) {
      setBuretteReadingMl(0);
      setTrialStartMl(0);
    } else {
      setTrialStartMl(buretteReadingMl);
    }
    onToast(`Logged Trial ${nextTrial.trialNo}: ${nextTrial.usedMl.toFixed(2)} mL`);
  };

  const handleDeleteTitre = (trialNo: number) => {
    setTitreTable((prev) =>
      prev.filter((t) => t.trialNo !== trialNo).map((t, idx) => ({ ...t, trialNo: idx + 1 }))
    );
  };

  // =========================================================
  // MODULE 2: QUALITATIVE SALT ANALYSIS (Systematic Preliminary + Anions + Group 0-VI Cations)
  // =========================================================
  const [unknownMode, setUnknownMode] = useState<boolean>(false);
  const [activeSaltId, setActiveSaltId] = useState<string>(SALT_SAMPLES[0].id);
  const [activeReagent, setActiveReagent] = useState<SaltReagentId>('water');
  const [saltStageFilter, setSaltStageFilter] = useState<'all' | SaltReagentGroup>('all');
  const [testedReagentsBySalt, setTestedReagentsBySalt] = useState<Record<string, SaltReagentId[]>>({});
  const [tubeHeated, setTubeHeated] = useState<boolean>(false);
  const [guessCation, setGuessCation] = useState<string>(CATION_CHOICES[0]);
  const [guessAnion, setGuessAnion] = useState<string>(ANION_CHOICES[1]);
  const [saltVerdict, setSaltVerdict] = useState<{ ok: boolean; msg: string } | null>(null);

  const activeSalt: SaltSampleDef = useMemo(
    () => SALT_SAMPLES.find((s) => s.id === activeSaltId) || SALT_SAMPLES[0],
    [activeSaltId]
  );

  const saltVisual: SaltReactionVisual = useMemo(
    () => evaluateSaltTest(activeSalt, activeReagent, tubeHeated),
    [activeSalt, activeReagent, tubeHeated]
  );

  const filteredSaltReagents = useMemo(
    () =>
      saltStageFilter === 'all'
        ? SALT_REAGENTS
        : SALT_REAGENTS.filter((r) => r.group === saltStageFilter),
    [saltStageFilter]
  );

  const handleRunSaltReagent = (reagentId: SaltReagentId) => {
    setActiveReagent(reagentId);
    const key = `${activeSalt.id}:${unknownMode ? 'unk' : 'kn'}`;
    setTestedReagentsBySalt((prev) => {
      const list = prev[key] || [];
      return list.includes(reagentId) ? prev : { ...prev, [key]: [...list, reagentId] };
    });
    const rMeta = SALT_REAGENTS.find((r) => r.id === reagentId);
    const res = evaluateSaltTest(activeSalt, reagentId, tubeHeated);
    logJournal(
      'Salt Analysis',
      `Tested ${unknownMode ? 'Unknown Salt' : activeSalt.formula} with ${rMeta?.formula || reagentId}${tubeHeated ? ' + Heat' : ''}`,
      res.observation
    );
  };

  const handleNewUnknownSalt = () => {
    const others = SALT_SAMPLES.filter((s) => s.id !== activeSaltId);
    const pick = others[Math.floor(Math.random() * others.length)] || SALT_SAMPLES[0];
    setUnknownMode(true);
    setActiveSaltId(pick.id);
    setActiveReagent('dry_heat');
    setTubeHeated(false);
    setSaltVerdict(null);
    logJournal('Salt Analysis', 'Generated Unknown Salt X', `Appearance: ${pick.dryAppearance}`);
    onToast('Unknown Salt X placed in watch glass — begin Preliminary Dry & Anion tests!');
  };

  // =========================================================
  // MODULE 3: FLAME TEST & BUNSEN BURNER
  // =========================================================
  const [burnerAirOpen, setBurnerAirOpen] = useState<boolean>(true);
  const [wireInFlame, setWireInFlame] = useState<boolean>(false);
  const [cobaltGlass, setCobaltGlass] = useState<boolean>(false);
  const [flameUnknownMode, setFlameUnknownMode] = useState<boolean>(false);
  const [activeFlameSaltId, setActiveFlameSaltId] = useState<string>(FLAME_SALTS[0].id);
  const [flameGuessCation, setFlameGuessCation] = useState<string>(FLAME_SALTS[0].cation);
  const [flameVerdict, setFlameVerdict] = useState<{ ok: boolean; msg: string } | null>(null);

  const activeFlameSalt: FlameSaltSample = useMemo(
    () => FLAME_SALTS.find((f) => f.id === activeFlameSaltId) || FLAME_SALTS[0],
    [activeFlameSaltId]
  );

  const handleFlameTestAction = () => {
    if (!burnerAirOpen) {
      onToast('Open the Air Hole collar first for a hot blue flame!');
      return;
    }
    setWireInFlame(true);
    logJournal(
      'Flame Test',
      `Held ${flameUnknownMode ? 'Unknown Chloride Salt' : activeFlameSalt.formula} in flame`,
      `${activeFlameSalt.flameName} (${activeFlameSalt.wavelengthNm} nm)`
    );
  };

  // =========================================================
  // MODULE 4: pH & UNIVERSAL INDICATOR RACK
  // =========================================================
  const [selectedPhId, setSelectedPhId] = useState<string>(PH_BENCH_SAMPLES[0].id);
  const [testedUniversalIds, setTestedUniversalIds] = useState<Record<string, boolean>>({});
  const [litmusStrip, setLitmusStrip] = useState<{ kind: 'blue' | 'red'; resultColor: string; label: string } | null>(null);

  const selectedPhSample: PhBenchSample = useMemo(
    () => PH_BENCH_SAMPLES.find((s) => s.id === selectedPhId) || PH_BENCH_SAMPLES[0],
    [selectedPhId]
  );

  const launchCbseLab = (lab: CbseLabDef) => {
    setIsDripping(false);
    setSelectedLabId(lab.id);
    setActiveModule(lab.engineKind);
    setActivePresetKey(lab.presetKey);
    setShowAll46Drawer(false);

    if (lab.engineKind === 'titration') {
      handleSelectTitrationPreset(lab.presetKey);
    } else if (lab.engineKind === 'salts') {
      if (lab.presetKey === 'unknown') {
        handleNewUnknownSalt();
      } else {
        setUnknownMode(false);
        setActiveSaltId(lab.presetKey);
        setActiveReagent('water');
        setTubeHeated(false);
        setSaltVerdict(null);
      }
    }

    logJournal(lab.classLevel, `Opened Lab #${String(lab.num).padStart(2, '0')}: ${lab.title}`, lab.aim);
    onToast(`Loaded #${String(lab.num).padStart(2, '0')}: ${lab.title}`);
  };

  const handleCopyJournal = async () => {
    const text = journal
      .slice()
      .reverse()
      .map((j) => `[${j.time}] (${j.module}) ${j.action} → ${j.observation}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onToast('Lab Journal copied to clipboard');
    } catch {
      onToast('Journal ready below');
    }
  };

  const expectedTitrationMolarity = preset.expectedAnswerMolarity ?? preset.hiddenAnalyteMolarity;

  // Optical Loupe meniscus scale numbers around current burette reading
  const loupeTicks = useMemo(() => {
    const base = Math.round(buretteReadingMl * 5) / 5;
    return [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6].map((d) => +(base + d).toFixed(1)).filter((v) => v >= 0 && v <= 50);
  }, [buretteReadingMl]);

  useEffect(() => {
    dbAll<PracticalRecord>('practicals')
      .then((all) => setPracticalsList(all))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialLabId) {
      const target = CBSE_46_LABS.find((l) => l.id === initialLabId);
      if (target) {
        launchCbseLab(target);
      }
    }
    if (initialLinkedPracticalId) {
      setLinkedPracticalId(initialLinkedPracticalId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLabId, initialLinkedPracticalId]);

  const linkedPractical = useMemo(
    () => practicalsList.find((p) => p.id === linkedPracticalId) || null,
    [practicalsList, linkedPracticalId]
  );

  const guidanceSnapshot = useMemo(
    () => ({
      activeModule,
      activeLab,
      activePresetKey,
      checkedPrereqIds: checkedPrereqsByLab[`${activeModule}:${activeLab?.id || activePresetKey}`] || [],
      titrationPresetTitle: preset.title,
      buretteReadingMl,
      volumeAddedInTrial,
      equivalenceAddedMl,
      trialsCount: titreTable.length,
      isDripping,
      titrationVerified: Boolean(titrationCheck?.ok),
      saltName: activeSalt.formula,
      saltReagentId: activeReagent,
      saltHeated: tubeHeated,
      saltUnknownMode: unknownMode,
      saltVerified: Boolean(saltVerdict?.ok),
      burnerAirOpen,
      wireInFlame,
      flameSaltName: activeFlameSalt.formula,
      flameVerified: Boolean(flameVerdict?.ok),
      phSampleLabel: selectedPhSample.label,
      phTestedCount: Object.keys(testedUniversalIds).length,
      phHasLitmus: Boolean(litmusStrip),
    }),
    [
      activeModule,
      activeLab,
      activePresetKey,
      checkedPrereqsByLab,
      preset.title,
      buretteReadingMl,
      volumeAddedInTrial,
      equivalenceAddedMl,
      titreTable.length,
      isDripping,
      titrationCheck,
      activeSalt.formula,
      activeReagent,
      tubeHeated,
      unknownMode,
      saltVerdict,
      burnerAirOpen,
      wireInFlame,
      activeFlameSalt.formula,
      flameVerdict,
      selectedPhSample.label,
      testedUniversalIds,
      litmusStrip,
    ]
  );

  const guidancePack = useMemo(
    () => getLabGuidancePack(guidanceSnapshot),
    [guidanceSnapshot]
  );

  const liveCoach = useMemo(
    () => evaluateLiveReactionCoach(guidanceSnapshot, guidancePack),
    [guidanceSnapshot, guidancePack]
  );

  const prereqBucketKey = `${activeModule}:${activeLab?.id || activePresetKey}`;

  const handleTogglePrereq = (id: string) => {
    setCheckedPrereqsByLab((prev) => {
      const existing = prev[prereqBucketKey] || [];
      const has = existing.indexOf(id) !== -1;
      return {
        ...prev,
        [prereqBucketKey]: has ? existing.filter((x) => x !== id) : [...existing, id],
      };
    });
  };

  const handleMarkAllPrereqs = () => {
    setCheckedPrereqsByLab((prev) => ({
      ...prev,
      [prereqBucketKey]: guidancePack.prerequisites.map((p) => p.id),
    }));
    onToast('All reaction prerequisites marked ready');
  };

  const handleResetPrereqs = () => {
    setCheckedPrereqsByLab((prev) => ({
      ...prev,
      [prereqBucketKey]: [],
    }));
  };

  const handleLinkToExistingPractical = async (rec: PracticalRecord) => {
    const updated: PracticalRecord = {
      ...rec,
      linkedChemLabId: activeLab?.id || rec.linkedChemLabId,
      updatedAt: Date.now(),
    };
    await dbPut('practicals', updated);
    setPracticalsList((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setLinkedPracticalId(updated.id);
    setShowLinkDrawer(false);
    onToast(`Linked to Practical Exp #${updated.experimentNumber}`);
  };

  const handleCreateLinkedPractical = async () => {
    const cheList = practicalsList.filter((p) => p.subjectId === 'che');
    const nextNum =
      cheList.length > 0 ? Math.max(...cheList.map((p) => p.experimentNumber)) + 1 : 1;
    const now = Date.now();
    const procText = guidancePack.procedureTable
      .map((r) => `${r.stepNo}. [${r.stage}] ${r.instruction}`)
      .join('\n');
    const apparatusText = guidancePack.prerequisites
      .filter((p) => p.category !== 'Setup & Safety')
      .map((p) => p.label)
      .join(', ');

    const newRec: PracticalRecord = {
      id: uid(),
      subjectId: 'che',
      experimentNumber: nextNum,
      title: activeLab?.title || guidancePack.title,
      date: new Date().toISOString().slice(0, 10),
      aim: activeLab?.aim || guidancePack.completionCriteria,
      apparatus: apparatusText,
      theory: activeLab?.equation || guidancePack.equation,
      procedure: procText,
      observationHeaders:
        activeModule === 'titration'
          ? ['Trial', 'Initial (mL)', 'Final (mL)', 'Volume Used (mL)']
          : ['Step / Action', 'Observation', 'Inference'],
      observationRows:
        activeModule === 'titration' && titreTable.length > 0
          ? titreTable.map((t) => ({
              cells: [
                String(t.trialNo),
                t.initialMl.toFixed(2),
                t.finalMl.toFixed(2),
                t.usedMl.toFixed(2),
              ],
            }))
          : [{ cells: ['1', journal[0]?.observation || '', ''] }],
      calculations:
        studentMolarity && activeModule === 'titration'
          ? `Student calculated molarity = ${studentMolarity} M`
          : '',
      result: titrationCheck?.ok ? titrationCheck.msg : '',
      precautions: guidancePack.precautions.map((p, i) => `${i + 1}. ${p}`).join('\n'),
      linkedChemLabId: activeLab?.id,
      sketchStrokes: [],
      attachments: [],
      createdAt: now,
      updatedAt: now,
    };
    await dbPut('practicals', newRec);
    setPracticalsList((prev) => [...prev, newRec]);
    setLinkedPracticalId(newRec.id);
    setShowLinkDrawer(false);
    onToast(`Created & Linked Chemistry Exp #${nextNum}`);
  };

  const handleSaveResultsToPractical = async () => {
    if (!linkedPractical) return;
    let nextRows = linkedPractical.observationRows;
    let nextHeaders = linkedPractical.observationHeaders;
    if (activeModule === 'titration' && titreTable.length > 0) {
      nextHeaders = ['Trial', 'Initial (mL)', 'Final (mL)', 'Volume Used (mL)'];
      nextRows = titreTable.map((t) => ({
        cells: [
          String(t.trialNo),
          t.initialMl.toFixed(2),
          t.finalMl.toFixed(2),
          t.usedMl.toFixed(2),
        ],
      }));
    } else if (journal.length > 0) {
      const recentLogs = journal
        .slice(0, 6)
        .reverse()
        .map((j) => ({ cells: [j.module, j.action, j.observation] }));
      nextHeaders = ['Module', 'Action', 'Observation'];
      nextRows = recentLogs;
    }

    const updated: PracticalRecord = {
      ...linkedPractical,
      linkedChemLabId: activeLab?.id || linkedPractical.linkedChemLabId,
      observationHeaders: nextHeaders,
      observationRows: nextRows,
      calculations:
        activeModule === 'titration' && studentMolarity
          ? `Measured titre: ${titreTable.map((t) => t.usedMl.toFixed(2)).join(', ')} mL | Molarity = ${studentMolarity} M`
          : linkedPractical.calculations,
      result:
        (titrationCheck?.ok && titrationCheck.msg) ||
        (saltVerdict?.ok && saltVerdict.msg) ||
        (flameVerdict?.ok && flameVerdict.msg) ||
        linkedPractical.result,
      updatedAt: Date.now(),
    };
    await dbPut('practicals', updated);
    setPracticalsList((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    onToast(`Saved Virtual Lab readings into Exp #${updated.experimentNumber}`);
  };

  const handleSyncProcedureToPractical = async (
    procedureText: string,
    apparatusText: string,
    precautionsText: string
  ) => {
    if (!linkedPractical) return;
    const updated: PracticalRecord = {
      ...linkedPractical,
      procedure: procedureText,
      apparatus: apparatusText,
      precautions: precautionsText,
      updatedAt: Date.now(),
    };
    await dbPut('practicals', updated);
    setPracticalsList((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    onToast(`Copied Procedure Table into Exp #${updated.experimentNumber}`);
  };

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-4">
      {/* Top Bench Toolbar */}
      <div className="slate-card flex flex-wrap items-center justify-between gap-2.5 p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAll46Drawer((v) => !v)}
            className={`flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-bold whitespace-nowrap shrink-0 ${
              showAll46Drawer ? 'slate-btn-or' : 'slate-btn-inv'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            All 46 CBSE Labs
          </button>

          {(
            [
              { id: 'titration', label: 'Titration', icon: FlaskConical },
              { id: 'salts', label: 'Salt Analysis', icon: TestTube2 },
              { id: 'flame', label: 'Flame Test', icon: Flame },
              { id: 'ph', label: 'pH Rack', icon: Droplets },
              { id: 'stoich', label: 'Open Bench', icon: Beaker },
              { id: 'chemtools', label: 'Chem Tools', icon: Calculator },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.id === 'stoich'
                ? OPEN_BENCH_ENGINES.some((e) => e.id === activeModule)
                : activeModule === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveModule(tab.id);
                  if (tab.id !== 'titration') setIsDripping(false);
                }}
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

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAssistant((v) => !v)}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
              showAssistant && assistantTab !== 'table' ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
            Lab Assistant
          </button>

          <button
            type="button"
            onClick={() => {
              if (showAssistant && assistantTab === 'table') {
                setShowAssistant(false);
              } else {
                setShowAssistant(true);
                setAssistantTab('table');
              }
            }}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
              showAssistant && assistantTab === 'table' ? 'slate-btn-or' : 'slate-btn'
            }`}
          >
            <Table2 className="h-4 w-4" />
            Procedure Table
          </button>

          <button
            type="button"
            onClick={() => setShowLinkDrawer((v) => !v)}
            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
              linkedPractical || showLinkDrawer ? 'slate-btn-inv' : 'slate-btn'
            }`}
          >
            <Link2 className="h-4 w-4" />
            {linkedPractical ? `Exp #${linkedPractical.experimentNumber}` : 'Link Practical'}
          </button>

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
      </div>

      {/* Practical Linking Banner / Drawer */}
      {(linkedPractical || showLinkDrawer) && (
        <div className="slate-card flex flex-col gap-2.5 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              {linkedPractical ? (
                <span>
                  <strong className="text-[var(--or)]">
                    Linked Practical Exp #{linkedPractical.experimentNumber}:
                  </strong>{' '}
                  <span className="font-semibold text-[var(--ink)]">{linkedPractical.title}</span>
                </span>
              ) : (
                <span className="text-[var(--mute)]">
                  Link this Virtual Lab session to an existing Practical Record or create a new one:
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {linkedPractical && (
                <button
                  type="button"
                  onClick={handleSaveResultsToPractical}
                  className="slate-btn-or flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Readings to Practical
                </button>
              )}
              {linkedPractical && onOpenPracticals && (
                <button
                  type="button"
                  onClick={onOpenPracticals}
                  className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                >
                  Open Practical Record
                </button>
              )}
              <button
                type="button"
                onClick={handleCreateLinkedPractical}
                className="slate-btn min-h-[34px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
              >
                + New Chemistry Practical Here
              </button>
              {linkedPractical && (
                <button
                  type="button"
                  onClick={() => {
                    setLinkedPracticalId(null);
                    onToast('Unlinked Practical Record');
                  }}
                  className="slate-btn min-h-[34px] rounded-xl px-2.5 text-xs text-[var(--danger)] whitespace-nowrap"
                >
                  Unlink
                </button>
              )}
            </div>
          </div>

          {showLinkDrawer && (
            <div className="grid max-h-[175px] gap-1.5 overflow-y-auto border-t border-[var(--line)] pt-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {practicalsList.map((rec) => {
                const isSel = rec.id === linkedPracticalId;
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => handleLinkToExistingPractical(rec)}
                    className={`flex flex-col items-start rounded-xl border p-2.5 text-left text-xs transition ${
                      isSel
                        ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                        : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold text-[var(--or)]">
                      {rec.subjectId.toUpperCase()} · EXP #{rec.experimentNumber}
                    </span>
                    <span className="line-clamp-1 font-semibold">{rec.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Collapsible 46 CBSE Labs Catalog Picker */}
      {showAll46Drawer && (
        <div className="slate-card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Class 9', 'Class 10', 'Class 11', 'Class 12'] as const).map((lvl) => {
                const count =
                  lvl === 'All'
                    ? CBSE_46_LABS.length
                    : CBSE_46_LABS.filter((l) => l.classLevel === lvl).length;
                const active = classFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setClassFilter(lvl)}
                    className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                      active ? 'slate-btn-inv' : 'slate-btn'
                    }`}
                  >
                    {lvl} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={labSearch}
                onChange={(e) => setLabSearch(e.target.value)}
                placeholder="Search any of 46 experiments..."
                className="slate-input min-h-[38px] w-[220px] py-1 text-xs"
              />
              <button
                type="button"
                onClick={() => setShowAll46Drawer(false)}
                className="slate-btn flex h-[38px] w-[38px] items-center justify-center rounded-xl"
                aria-label="Close catalog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid max-h-[380px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {filtered46Labs.map((lab) => {
              const isSel = lab.id === selectedLabId;
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => launchCbseLab(lab)}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
                    isSel
                      ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                      : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2 font-mono text-[11px] opacity-85">
                    <span className="font-bold text-[var(--or)]">
                      {String(lab.num).padStart(2, '0')} · {lab.classLevel}
                    </span>
                    <span className="truncate">{lab.category}</span>
                  </div>
                  <div className="text-xs font-bold leading-snug">{lab.title}</div>
                  <div className="line-clamp-2 text-[11px] opacity-75">{lab.aim}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Open Bench 8-Engine Quick Switcher */}
      {OPEN_BENCH_ENGINES.some((e) => e.id === activeModule) && (
        <div className="slate-card flex flex-wrap items-center gap-1.5 px-3 py-2">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wide text-[var(--mute)]">
            Open Bench Modules:
          </span>
          {OPEN_BENCH_ENGINES.map((eng) => {
            const active = activeModule === eng.id;
            return (
              <button
                key={eng.id}
                type="button"
                onClick={() => setActiveModule(eng.id)}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                  active ? 'slate-btn-inv' : 'slate-btn'
                }`}
              >
                {eng.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Clean Unboxed Active Experiment Header */}
      {activeLab && !showAll46Drawer && (
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--line)] px-1 pb-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--mute)]">
              <span className="font-mono font-bold text-[var(--or)]">
                Lab {String(activeLab.num).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[var(--ink)]">{activeLab.classLevel}</span>
              <span aria-hidden="true">·</span>
              <span>{activeLab.category}</span>
            </div>
            <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">{activeLab.title}</h2>
            <p className="max-w-3xl text-xs leading-relaxed text-[var(--mute)]">{activeLab.aim}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="font-mono text-xs font-semibold text-[var(--ink)]">
              {activeLab.equation}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const idx = CBSE_46_LABS.findIndex((l) => l.id === activeLab.id);
                  const prev = CBSE_46_LABS[(idx - 1 + CBSE_46_LABS.length) % CBSE_46_LABS.length];
                  launchCbseLab(prev);
                }}
                className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                title="Previous CBSE Lab"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = CBSE_46_LABS.findIndex((l) => l.id === activeLab.id);
                  const next = CBSE_46_LABS[(idx + 1) % CBSE_46_LABS.length];
                  launchCbseLab(next);
                }}
                className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                title="Next CBSE Lab"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Automated Lab Journal */}
      {showJournal && (
        <div className="slate-card flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--or)]">
              Automated Observation Journal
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
          <div className="max-h-[190px] space-y-1.5 overflow-y-auto pr-1 font-mono text-xs">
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

      {/* Live Lab Assistant + Prerequisites + Student Procedure Instruction Table */}
      {showAssistant && (
        <ChemLiveAssistantPanel
          pack={guidancePack}
          coach={liveCoach}
          activeTab={assistantTab}
          onChangeTab={setAssistantTab}
          checkedPrereqIds={checkedPrereqsByLab[prereqBucketKey] || []}
          onTogglePrereq={handleTogglePrereq}
          onMarkAllPrereqs={handleMarkAllPrereqs}
          onResetPrereqs={handleResetPrereqs}
          hasLinkedPractical={Boolean(linkedPractical)}
          onSyncProcedureToPractical={handleSyncProcedureToPractical}
          onClose={() => setShowAssistant(false)}
          onToast={onToast}
        />
      )}

      {/* ===================================================================== */}
      {/* MODULE 1: CORE-UP VOLUMETRIC TITRATION BENCH (PREP + TITRATE)         */}
      {/* ===================================================================== */}
      {activeModule === 'titration' && (
        <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={preset.id}
                onChange={(e) => handleSelectTitrationPreset(e.target.value)}
                className="slate-input min-h-[40px] flex-1 px-3 text-xs font-semibold"
              >
                {TITRATION_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRefillNextTrial}
                className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                title="Pipette fresh analyte aliquot & refill burette using your prepared standard solution"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Next Trial
              </button>
              <button
                type="button"
                onClick={() => handleSelectTitrationPreset(preset.id)}
                className="chem-stage-btn flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear Bench
              </button>
            </div>

            {/* CORE-UP 4-STEP BENCH PREPARATION STRIP */}
            <div className="rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--or)]">
                    Core-Up Solution Preparation ({prepStepsCompleted.filter(Boolean).length}/4 Ready)
                  </span>
                  <p className="text-[11px] text-[var(--chem-stage-mute)]">
                    Weigh solute, make 250 mL standard, pipette analyte + indicator, then rinse &amp; fill burette.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleQuickPrepStandard}
                  className="chem-stage-btn min-h-[34px] rounded-lg px-2.5 text-[11px] font-semibold"
                  title="Auto-weigh exact target standard & fill glassware for fast repeat practice"
                >
                  Quick-Fill Target
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {/* Step 1: Analytical Balance & 250 mL Volumetric Flask */}
                <div className="rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>1. Weigh {preset.prep.soluteFormula} → 250 mL</span>
                    <span className={prepStepsCompleted[0] ? 'text-emerald-600' : 'text-[var(--or)]'}>
                      {prepStepsCompleted[0] ? `${preparedMolarity.toFixed(4)} M ✓` : `Target ${preset.prep.targetMassG.toFixed(3)} g`}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between rounded-lg bg-slate-900 px-2.5 py-1.5 font-mono text-xs font-bold text-amber-300 tabular-nums">
                    <span>BALANCE</span>
                    <span>{weighedMassG.toFixed(3)} g</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {[
                      { lbl: '+0.01g', d: 0.01 },
                      { lbl: '+0.05g', d: 0.05 },
                      { lbl: '+0.25g', d: 0.25 },
                      { lbl: '+0.50g', d: 0.5 },
                    ].map((b) => (
                      <button
                        key={b.lbl}
                        type="button"
                        onClick={() => {
                          setFlaskDiluted250(false);
                          setWeighedMassG((m) => +(Math.min(5, m + b.d)).toFixed(3));
                        }}
                        className="slate-btn min-h-[30px] flex-1 rounded-md px-1.5 font-mono text-[10px] font-bold"
                      >
                        {b.lbl}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setWeighedMassG(0);
                        setFlaskDiluted250(false);
                      }}
                      className="slate-btn min-h-[30px] rounded-md px-2 text-[10px] font-semibold"
                    >
                      Tare
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (weighedMassG <= 0) {
                        onToast(`Weigh ${preset.prep.soluteFormula} crystals on the balance first`);
                        return;
                      }
                      setFlaskDiluted250(true);
                      const m = +(
                        weighedMassG /
                        (preset.prep.molarMass * (preset.prep.volumetricFlaskMl / 1000))
                      ).toFixed(4);
                      logJournal(
                        'Titration Prep',
                        `Prepared ${preset.prep.volumetricFlaskMl} mL ${preset.prep.soluteFormula}`,
                        `Weighed ${weighedMassG.toFixed(3)} g → ${m.toFixed(4)} M`
                      );
                      onToast(`Diluted to 250.0 mL mark: ${m.toFixed(4)} M`);
                    }}
                    className={`mt-1.5 min-h-[32px] w-full rounded-lg text-[11px] font-semibold ${
                      prepStepsCompleted[0] ? 'bg-emerald-600 text-white' : 'slate-btn-or'
                    }`}
                  >
                    {prepStepsCompleted[0] ? '250 mL Volumetric Flask Ready ✓' : 'Dissolve & Dilute to 250 mL Mark'}
                  </button>
                </div>

                {/* Step 2, 3, 4: Pipette Flask + Indicator + Rinse/Fill Burette */}
                <div className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--chem-stage-border)] bg-[var(--card)] p-2.5">
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span>2. Pipette Flask &amp; Indicator</span>
                      <span className={prepStepsCompleted[1] && prepStepsCompleted[2] ? 'text-emerald-600' : 'text-[var(--or)]'}>
                        {pipetteVolumeMl}/{preset.flaskVolumeMl} mL · {indicatorDrops} drops
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPipetteVolumeMl(preset.flaskVolumeMl)}
                        className={`min-h-[32px] flex-1 rounded-lg px-2 text-[10px] font-semibold ${
                          pipetteVolumeMl >= preset.flaskVolumeMl ? 'bg-emerald-600 text-white' : 'slate-btn'
                        }`}
                      >
                        {pipetteVolumeMl >= preset.flaskVolumeMl ? 'Pipetted 20 mL ✓' : 'Pipette 20 mL'}
                      </button>
                      {preset.prep.requiresDilH2SO4 && (
                        <button
                          type="button"
                          onClick={() => setAuxH2SO4Added(true)}
                          className={`min-h-[32px] rounded-lg px-2 text-[10px] font-semibold ${
                            auxH2SO4Added ? 'bg-emerald-600 text-white' : 'slate-btn'
                          }`}
                        >
                          {auxH2SO4Added ? '+Dil. H₂SO₄ ✓' : '+20 mL H₂SO₄'}
                        </button>
                      )}
                      {preset.prep.requiresWarm60C && (
                        <button
                          type="button"
                          onClick={() => setFlaskWarmed60C(true)}
                          className={`min-h-[32px] rounded-lg px-2 text-[10px] font-semibold ${
                            flaskWarmed60C ? 'bg-emerald-600 text-white' : 'slate-btn'
                          }`}
                        >
                          {flaskWarmed60C ? '60°C Hot ✓' : 'Heat 60°C'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Indicator select + 2 drops */}
                  <div className="flex items-center gap-1.5">
                    <select
                      value={selectedIndicator}
                      onChange={(e) => setSelectedIndicator(e.target.value as IndicatorOptionId)}
                      className="slate-input min-h-[32px] flex-1 px-2 text-[10px] font-semibold"
                    >
                      <option value="phenolphthalein">Phenolphthalein (pH 8.2–10)</option>
                      <option value="methyl_orange">Methyl Orange (pH 3.1–4.4)</option>
                      <option value="self">None (KMnO₄ Self-Indicator)</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setIndicatorDrops(2);
                        onToast(`Added 2 drops of ${selectedIndicator === 'self' ? 'Self-Indicator' : selectedIndicator.replace('_', ' ')}`);
                      }}
                      className={`min-h-[32px] rounded-lg px-2.5 text-[10px] font-semibold whitespace-nowrap ${
                        prepStepsCompleted[2] ? 'bg-emerald-600 text-white' : 'slate-btn-or'
                      }`}
                    >
                      {indicatorDrops >= 2 ? 'Added ✓' : '+2 Drops'}
                    </button>
                  </div>

                  {/* Step 4: Rinse, Fill Burette & Bleed Air Bubble */}
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                      <span>4. Burette Setup</span>
                      <span className={prepStepsCompleted[3] ? 'text-emerald-600' : 'text-[var(--or)]'}>
                        {prepStepsCompleted[3] ? 'Primed 0.00 mL ✓' : 'Empty Glass'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => setBuretteRinsed(true)}
                        className={`min-h-[32px] rounded-lg px-1.5 text-[10px] font-semibold ${
                          buretteRinsed ? 'bg-emerald-600 text-white' : 'slate-btn'
                        }`}
                      >
                        {buretteRinsed ? 'Rinsed ✓' : '1. Rinse'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!buretteRinsed) {
                            onToast('Rinse burette with titrant before filling');
                            return;
                          }
                          setBuretteFilled(true);
                          setBuretteReadingMl(0);
                          setTrialStartMl(0);
                        }}
                        className={`min-h-[32px] rounded-lg px-1.5 text-[10px] font-semibold ${
                          buretteFilled ? 'bg-emerald-600 text-white' : 'slate-btn'
                        }`}
                      >
                        {buretteFilled ? 'Filled ✓' : '2. Fill'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!buretteFilled) {
                            onToast('Fill burette above 0 mark first');
                            return;
                          }
                          setNozzleBled(true);
                          onToast('Nozzle tip air bubble removed — meniscus zeroed at 0.00 mL!');
                        }}
                        className={`min-h-[32px] rounded-lg px-1.5 text-[10px] font-semibold ${
                          nozzleBled ? 'bg-emerald-600 text-white' : 'slate-btn-or'
                        }`}
                      >
                        {nozzleBled ? 'Bled ✓' : '3. Bleed Tip'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Apparatus Stage: Retort Stand + Burette + Porcelain Tile / Optional Stirrer + Optical Loupe */}
            <div className="grid items-center gap-4 sm:grid-cols-[1fr_195px]">
              <svg viewBox="0 0 270 335" className="mx-auto h-[310px] w-full max-w-[265px] select-none drop-shadow-[0_10px_20px_rgba(0,0,0,0.22)]">
                <defs>
                  <clipPath id="burTubeClip2">
                    <rect x="118" y="20" width="20" height="145" />
                  </clipPath>
                  <clipPath id="titFlaskClip2">
                    <path d="M 116 202 L 116 224 L 80 282 Q 76 292 88 292 L 168 292 Q 180 292 176 282 L 140 224 L 140 202 Z" />
                  </clipPath>
                  <linearGradient id="steelRod" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#6b7280" />
                    <stop offset="50%" stopColor="#e5e7eb" />
                    <stop offset="100%" stopColor="#4b5563" />
                  </linearGradient>
                  <linearGradient id="burSheen" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.44)" />
                    <stop offset="30%" stopColor="rgba(255,255,255,0.05)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
                  </linearGradient>
                </defs>

                {/* Cast-Iron Retort Base & Chrome Rod */}
                <rect x="26" y="302" width="204" height="14" rx="3" fill="#3f434a" stroke="#272a2f" strokeWidth="1.2" />
                <rect x="44" y="12" width="9" height="290" rx="2" fill="url(#steelRod)" stroke="#4b5563" strokeWidth="0.6" />
                <rect x="49" y="74" width="69" height="8" rx="2" fill="#9ca3af" stroke="#6b7280" strokeWidth="0.7" />
                <circle cx="53" cy="78" r="5" fill="#4b5563" />
                <rect x="138" y="73" width="8" height="10" rx="2" fill="#4b5563" />

                {/* Burette Liquid Fill ONLY when student has filled the burette */}
                {buretteFilled && (
                  <g clipPath="url(#burTubeClip2)">
                    <rect
                      x="116"
                      y={20 + (buretteReadingMl / 50) * 145}
                      width="24"
                      height={Math.max(0, 145 - (buretteReadingMl / 50) * 145)}
                      fill={preset.buretteColorHex}
                    />
                    <ellipse cx="128" cy={20 + (buretteReadingMl / 50) * 145} rx="10" ry="2.2" fill="rgba(255,255,255,0.72)" />
                  </g>
                )}

                {/* Burette Glass Outline + Fine Graduation Ticks */}
                <path
                  d="M 118 18 L 118 165 L 125 174 L 125 194 L 131 194 L 131 174 L 138 165 L 138 18"
                  fill="url(#burSheen)"
                  stroke="var(--chem-glass-stroke)"
                  strokeWidth="1.9"
                />
                {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50].map((mark) => {
                  const y = 20 + (mark / 50) * 145;
                  const major = mark % 10 === 0;
                  return (
                    <g key={mark}>
                      <line x1="118" y1={y} x2={major ? 127 : 123} y2={y} stroke="var(--chem-glass-stroke)" strokeWidth={major ? 1.2 : 0.8} />
                      {major && (
                        <text x="112" y={y + 3} textAnchor="end" fontSize="8" fill="var(--chem-stage-mute)" className="font-mono">
                          {mark}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* PTFE Stopcock Tap */}
                <rect
                  x={isDripping || dropActive ? 125 : 114}
                  y="176"
                  width={isDripping || dropActive ? 6 : 28}
                  height={isDripping || dropActive ? 14 : 6}
                  rx="2"
                  fill="#ea580c"
                  stroke="#9a3412"
                  strokeWidth="0.6"
                />

                {/* Falling Droplet only when stopcock open/dispensing */}
                {(isDripping || dropActive) && (
                  <path
                    d="M 128 202 C 125 208, 125 213, 128 214 C 131 213, 131 208, 128 202 Z"
                    fill={preset.buretteColorHex === 'rgba(147, 51, 234, 0.90)' ? '#9333ea' : '#0284c7'}
                  />
                )}

                {/* White Glazed Porcelain Tile OR Magnetic Stirrer Base */}
                {stirrerOn ? (
                  <g>
                    <rect x="74" y="292" width="108" height="12" rx="3" fill="#2b2f36" stroke="#4b5563" strokeWidth="1.2" />
                    <circle cx="86" cy="298" r="2.5" fill="#22c55e" />
                    <circle cx="168" cy="298" r="3" fill="#9ca3af" />
                  </g>
                ) : (
                  <rect x="74" y="293" width="108" height="9" rx="2" fill="#f8fafc" stroke="#9ca3af" strokeWidth="1.2" />
                )}

                {/* Conical Flask + Solution (only visible once pipetted!) */}
                {pipetteVolumeMl > 0 && (
                  <g clipPath="url(#titFlaskClip2)">
                    <rect
                      x="70"
                      y={254 - Math.min(26, volumeAddedInTrial * 0.42)}
                      width="115"
                      height="58"
                      fill={flaskVisualColor}
                    />
                    <ellipse
                      cx="128"
                      cy={254 - Math.min(26, volumeAddedInTrial * 0.42)}
                      rx="32"
                      ry="3.6"
                      fill="rgba(255,255,255,0.45)"
                    />
                    {stirrerOn && (
                      <rect
                        x="119"
                        y="286"
                        width="18"
                        height="4"
                        rx="2"
                        fill="#ffffff"
                        stroke="#cbd5e1"
                        strokeWidth="0.6"
                        className="chem-stirbar"
                      />
                    )}
                  </g>
                )}

                <path
                  d="M 114 202 L 116 202 L 116 224 L 80 282 Q 76 292 88 292 L 168 292 Q 180 292 176 282 L 140 224 L 140 202 L 142 202"
                  fill="url(#burSheen)"
                  stroke="var(--chem-glass-stroke)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line x1="142" y1="256" x2="152" y2="256" stroke="var(--chem-glass-stroke)" strokeOpacity="0.45" strokeWidth="1" />
                <line x1="149" y1="272" x2="160" y2="272" stroke="var(--chem-glass-stroke)" strokeOpacity="0.45" strokeWidth="1" />
                <text x="128" y="329" textAnchor="middle" fontSize="9.5" fill="var(--chem-stage-ink)" className="font-semibold">
                  {pipetteVolumeMl > 0 ? preset.flaskLabel : 'Empty 250 mL Conical Flask'}
                </text>
              </svg>

              {/* Optical Meniscus Loupe (Parallax Card) + Digital Readouts */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-col items-center rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3">
                  <div className="mb-1.5 text-[10px] font-bold tracking-wider text-[var(--chem-stage-mute)]">
                    MENISCUS LOUPE (4×)
                  </div>
                  <svg viewBox="0 0 110 110" className="h-[104px] w-[104px] rounded-full border-2 border-[#4b5563] bg-[#f8fafc]">
                    <rect x="35" y="0" width="40" height="110" fill="rgba(148,163,184,0.12)" />
                    {buretteFilled ? (
                      <>
                        <rect x="35" y="55" width="40" height="55" fill={preset.buretteColorHex} />
                        <path d="M 35 50 Q 55 59 75 50 L 75 56 L 35 56 Z" fill="rgba(148,163,184,0.38)" />
                        <line x1="16" y1="55" x2="94" y2="55" stroke="#ea580c" strokeWidth="1.2" strokeDasharray="3 2" />
                        {loupeTicks.map((tk) => {
                          const offsetY = 55 + (tk - buretteReadingMl) * 44;
                          if (offsetY < 8 || offsetY > 102) return null;
                          return (
                            <g key={tk}>
                              <line x1="35" y1={offsetY} x2="50" y2={offsetY} stroke="#334155" strokeWidth="1.2" />
                              <text x="80" y={offsetY + 3} fontSize="7.5" fill="#1e293b" className="font-mono font-semibold">
                                {tk.toFixed(1)}
                              </text>
                            </g>
                          );
                        })}
                      </>
                    ) : (
                      <text x="55" y="57" textAnchor="middle" fontSize="8.5" fill="#64748b" className="font-bold">
                        EMPTY
                      </text>
                    )}
                  </svg>
                </div>

                <div className="chem-lcd p-3 text-center">
                  <div className="text-[10px] font-semibold tracking-wider text-slate-400">
                    {buretteFilled ? `BURETTE ${buretteReadingMl.toFixed(2)} mL` : 'BURETTE EMPTY'} · pH {titrationLivePh.toFixed(2)}
                  </div>
                  <div className="mt-0.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                    {volumeAddedInTrial.toFixed(2)} <span className="text-xs text-slate-400">mL</span>
                  </div>
                  <div className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold">
                    <span className="h-3 w-3 rounded-full border border-white/25" style={{ backgroundColor: flaskVisualColor }} />
                    <span>{endpointStateText}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStirrerOn((s) => !s)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition ${
                    stirrerOn
                      ? 'border border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                      : 'chem-stage-btn'
                  }`}
                >
                  Magnetic Stirrer (Opt): {stirrerOn ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
              <button
                type="button"
                onClick={() => {
                  if (!isTitrationReady) {
                    onToast('Complete all 4 prep steps (weigh solute, pipette flask, indicator, fill burette) first');
                    return;
                  }
                  setIsDripping((d) => !d);
                }}
                className={`flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap ${
                  isDripping ? 'slate-btn-or' : 'slate-btn-inv'
                } ${!isTitrationReady ? 'opacity-60' : ''}`}
              >
                {isDripping ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isDripping ? 'Close Stopcock' : 'Start Continuous Drip'}
              </button>
              {[
                { lbl: '+0.05 Drop', val: 0.05 },
                { lbl: '+0.20 mL', val: 0.2 },
                { lbl: '+1.00 mL', val: 1.0 },
                { lbl: '+5.00 mL', val: 5.0 },
              ].map((btn) => (
                <button
                  key={btn.lbl}
                  type="button"
                  onClick={() => {
                    setIsDripping(false);
                    addTitrant(btn.val);
                  }}
                  className={`chem-stage-btn min-h-[42px] rounded-xl px-3 font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                    !isTitrationReady ? 'opacity-60' : ''
                  }`}
                >
                  {btn.lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="slate-card flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold">Observation Table (Concordant Titres)</h3>
                  <p className="text-xs text-[var(--mute)]">
                    Stop at persistent endpoint color, then record your reading.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRecordTitre}
                  className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Record Reading
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-[11px] text-[var(--mute)]">
                      <th className="py-2 pr-2">Trial</th>
                      <th className="py-2 pr-2 text-right">Initial (mL)</th>
                      <th className="py-2 pr-2 text-right">Final (mL)</th>
                      <th className="py-2 pr-2 text-right">Titre (mL)</th>
                      <th className="py-2 text-right"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {titreTable.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-5 text-center font-sans text-xs text-[var(--mute)]">
                          No readings recorded yet. Finish 4-step preparation, then titrate slowly!
                        </td>
                      </tr>
                    ) : (
                      titreTable.map((row) => (
                        <tr key={row.trialNo} className="border-b border-[var(--line)]/60">
                          <td className="py-2 pr-2 font-bold">#{row.trialNo}</td>
                          <td className="py-2 pr-2 text-right">{row.initialMl.toFixed(2)}</td>
                          <td className="py-2 pr-2 text-right">{row.finalMl.toFixed(2)}</td>
                          <td className="py-2 pr-2 text-right font-bold text-[var(--or)]">
                            {row.usedMl.toFixed(2)} mL
                          </td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteTitre(row.trialNo)}
                              aria-label={`Delete Trial ${row.trialNo}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--mute)] hover:bg-[var(--card2)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {meanTitreMl !== null && (
                    <tfoot>
                      <tr className="border-t border-[var(--line)] bg-[var(--card2)]">
                        <td colSpan={3} className="py-2 px-2 font-sans text-[11px] font-semibold text-[var(--mute)]">
                          Concordant Mean ({titreTable.length} trial{titreTable.length === 1 ? '' : 's'})
                        </td>
                        <td colSpan={2} className="py-2 px-2 text-right font-bold text-[var(--ink)]">
                          {meanTitreMl.toFixed(2)} mL
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              {/* Live Physicochemical pH vs Volume Added Equivalence Curve */}
              <div className="slate-subcard p-2.5">
                <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[var(--mute)]">
                  <span>PHYSICOCHEMICAL TITRATION CURVE</span>
                  <span className="font-mono tabular-nums">
                    pH {titrationLivePh.toFixed(2)} at {volumeAddedInTrial.toFixed(2)} mL
                  </span>
                </div>
                <svg viewBox="0 0 260 88" className="h-[82px] w-full">
                  <line x1="26" y1="72" x2="248" y2="72" stroke="var(--mute)" strokeWidth="1" />
                  <line x1="26" y1="8" x2="26" y2="72" stroke="var(--mute)" strokeWidth="1" />
                  <line x1="26" y1="40" x2="248" y2="40" stroke="var(--line)" strokeDasharray="3 3" strokeWidth="0.9" />
                  {(() => {
                    const maxV = Math.max(28, Math.ceil(equivalenceAddedMl * 1.45));
                    const pts: string[] = [];
                    for (let i = 0; i <= 48; i++) {
                      const v = (i / 48) * maxV;
                      const ph = calculateTitrationPh(preset, v, equivalenceAddedMl);
                      const x = 26 + (v / maxV) * 218;
                      const y = 72 - ((ph - 0.5) / 13) * 60;
                      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
                    }
                    const curX = 26 + Math.min(1, volumeAddedInTrial / maxV) * 218;
                    const curY = 72 - ((titrationLivePh - 0.5) / 13) * 60;
                    return (
                      <>
                        <path d={pts.join(' ')} fill="none" stroke="rgba(249,115,22,0.52)" strokeWidth="1.7" />
                        <circle cx={curX} cy={curY} r="4" fill="var(--or)" stroke="#ffffff" strokeWidth="1.2" />
                      </>
                    );
                  })()}
                  <text x="138" y="84" textAnchor="middle" fontSize="8" fill="var(--mute)">Volume Added (mL)</text>
                  <text x="12" y="42" textAnchor="middle" fontSize="8" fill="var(--mute)" transform="rotate(-90 12 42)">pH</text>
                </svg>
              </div>
            </div>

            <div className="slate-card flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Calculate {preset.answerPrompt || 'Unknown Molarity'}</h3>
                <button
                  type="button"
                  onClick={() => setTitrationHint((v) => !v)}
                  className="slate-btn flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-[var(--or)]" />
                  Formula Hint
                </button>
              </div>

              {titrationHint && (
                <div className="slate-subcard p-3 text-xs leading-relaxed text-[var(--ink)]">
                  <div>{preset.hint}</div>
                  <div className="mt-1 font-mono text-[11px] font-semibold text-[var(--or)]">
                    Your prepared {preset.prep.soluteFormula}:{' '}
                    {preparedMolarity > 0 ? `${preparedMolarity.toFixed(4)} M` : 'not yet dissolved to 250 mL'}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  step="any"
                  value={studentMolarity}
                  onChange={(e) => setStudentMolarity(e.target.value)}
                  placeholder="Enter Molarity (M)"
                  className="slate-input min-h-[42px] flex-1 font-mono text-sm tabular-nums"
                />
                <span className="font-mono text-xs text-[var(--mute)]">mol/L (M)</span>
                <button
                  type="button"
                  onClick={() => {
                    const val = parseFloat(studentMolarity);
                    if (!Number.isFinite(val)) return;
                    const ok = Math.abs(val - expectedTitrationMolarity) <= 0.008;
                    setTitrationCheck({
                      ok,
                      msg: ok
                        ? `Correct! True molarity = ${expectedTitrationMolarity.toFixed(3)} M (your prepared endpoint was ${equivalenceAddedMl.toFixed(2)} mL).`
                        : `Not quite. With your ${preparedMolarity > 0 ? `${preparedMolarity.toFixed(3)} M ` : ''}standard, endpoint is at ${equivalenceAddedMl.toFixed(2)} mL; check stoichiometry.`,
                    });
                  }}
                  className="slate-btn-or flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Check Result
                </button>
              </div>

              {titrationCheck && (
                <div
                  className={`text-xs font-semibold ${
                    titrationCheck.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'
                  }`}
                >
                  {titrationCheck.msg}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODULE 2: SYSTEMATIC QUALITATIVE SALT ANALYSIS (PRELIM + ANION + 0-VI)*/}
      {/* ===================================================================== */}
      {activeModule === 'salts' && (
        <div className="grid gap-4 lg:grid-cols-[1.08fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={activeSaltId}
                  onChange={(e) => {
                    setUnknownMode(false);
                    setActiveSaltId(e.target.value);
                    setActiveReagent('water');
                    setSaltVerdict(null);
                  }}
                  disabled={unknownMode}
                  className="slate-input min-h-[40px] px-3 text-xs font-semibold"
                >
                  {SALT_SAMPLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {unknownMode
                        ? 'Unknown Salt X (Masked)'
                        : `${s.formula} — ${s.name} (${s.cationGroupLabel} / ${s.anionGroupLabel})`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleNewUnknownSalt}
                  className="slate-btn-or flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Unknown Salt X
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextHeat = !tubeHeated;
                  setTubeHeated(nextHeat);
                  const res = evaluateSaltTest(activeSalt, activeReagent, nextHeat);
                  if (nextHeat) {
                    logJournal('Salt Analysis', 'Warmed test tube over Bunsen burner', res.observation);
                  }
                }}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  tubeHeated ? 'slate-btn-or' : 'chem-stage-btn'
                }`}
              >
                <Flame className="h-4 w-4" />
                {tubeHeated ? 'Burner ON' : 'Heat Burner'}
              </button>
            </div>

            <div className="grid items-center gap-4 sm:grid-cols-[1fr_205px]">
              <svg viewBox="0 0 185 255" className="mx-auto h-[238px] w-[178px] select-none">
                <defs>
                  <clipPath id="saltTubeClip2">
                    <path d="M 65 34 L 65 168 Q 65 196 92 196 Q 119 196 119 168 L 119 34 Z" />
                  </clipPath>
                  <linearGradient id="saltTubeSheen" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.44)" />
                    <stop offset="28%" stopColor="rgba(255,255,255,0.04)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0.28)" />
                  </linearGradient>
                  <filter id="saltFlameBlur">
                    <feGaussianBlur stdDeviation="1.4" />
                  </filter>
                </defs>

                {saltVisual.gasColorHex && (
                  <g clipPath="url(#saltTubeClip2)">
                    <rect x="64" y="34" width="56" height="86" fill={saltVisual.gasColorHex} />
                  </g>
                )}

                <g clipPath="url(#saltTubeClip2)">
                  <rect x="64" y="104" width="56" height="94" fill={saltVisual.liquidHex} />
                  <ellipse cx="92" cy="104" rx="27" ry="3.5" fill="rgba(255,255,255,0.48)" />

                  {/* Ammonium NH4Cl Sublimate Ring on upper cool wall */}
                  {saltVisual.sublimateRing && (
                    <rect x="64" y="56" width="56" height="14" fill="rgba(248, 250, 252, 0.85)" />
                  )}

                  {/* Nitrate Brown Ring at Conc. H2SO4 + FeSO4 junction */}
                  {saltVisual.brownRing && (
                    <g>
                      <rect x="64" y="148" width="56" height="48" fill="rgba(254, 249, 195, 0.45)" />
                      <rect x="64" y="142" width="56" height="9" fill="#451a03" fillOpacity="0.92" />
                    </g>
                  )}

                  {saltVisual.precipitateHex && (
                    <path
                      d="M 64 172 Q 92 164 120 172 L 120 198 L 64 198 Z"
                      fill={saltVisual.precipitateHex}
                      fillOpacity="0.96"
                      stroke="rgba(15,23,42,0.22)"
                      strokeWidth="0.9"
                    />
                  )}
                  {saltVisual.bubbles && (
                    <g fill="rgba(255,255,255,0.88)" stroke="rgba(15,23,42,0.2)" strokeWidth="0.5">
                      <circle cx="80" cy="145" r="2.0" />
                      <circle cx="96" cy="130" r="2.3" />
                      <circle cx="88" cy="118" r="1.7" />
                      <circle cx="104" cy="158" r="1.8" />
                    </g>
                  )}
                </g>

                <path
                  d="M 59 34 L 65 34 L 65 168 Q 65 196 92 196 Q 119 196 119 168 L 119 34 L 125 34"
                  fill="url(#saltTubeSheen)"
                  stroke="var(--chem-glass-stroke)"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                {/* Wooden Test Tube Holder */}
                <rect x="120" y="76" width="50" height="8" rx="3" fill="#92400e" stroke="#78350f" strokeWidth="1" />

                {/* Platinum Wire Loop + Colored Flame when testing flame_pt */}
                {activeReagent === 'flame_pt' && (
                  <g>
                    <line x1="12" y1="215" x2="84" y2="215" stroke="#94a3b8" strokeWidth="2.2" />
                    <circle cx="88" cy="215" r="5" fill="none" stroke="#cbd5e1" strokeWidth="1.8" />
                    <path
                      d="M 92 198 C 76 210, 79 229, 92 236 C 105 229, 108 210, 92 198 Z"
                      fill={saltVisual.flameOverlayHex || '#2563eb'}
                      fillOpacity="0.88"
                      filter="url(#saltFlameBlur)"
                    />
                    <rect x="85" y="236" width="14" height="15" fill="#525866" />
                  </g>
                )}

                {tubeHeated && activeReagent !== 'flame_pt' && (
                  <g>
                    <path d="M 92 198 C 80 212, 82 228, 92 234 C 102 228, 104 212, 92 198 Z" fill="#2563eb" fillOpacity="0.78" filter="url(#saltFlameBlur)" />
                    <path d="M 92 206 C 86 215, 87 226, 92 229 C 97 226, 98 215, 92 206 Z" fill="#93c5fd" />
                    <rect x="85" y="234" width="14" height="16" fill="#525866" />
                  </g>
                )}
              </svg>

              <div className="flex flex-col gap-3">
                {/* Watch Glass Dish */}
                <div className="rounded-2xl border border-[var(--chem-stage-border)] bg-[var(--chem-control-bg)] p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--chem-stage-mute)]">
                    Dry Salt Watch Glass
                  </div>
                  <div className="mt-2 flex items-center gap-2.5">
                    <svg viewBox="0 0 60 28" className="h-[26px] w-[54px] shrink-0">
                      <path d="M 4 12 Q 30 28 56 12" fill="rgba(255,255,255,0.45)" stroke="var(--chem-glass-stroke)" strokeWidth="1.5" />
                      <path d="M 16 14 Q 30 4 44 14 Z" fill={activeSalt.dryColor} stroke="rgba(15,23,42,0.22)" strokeWidth="0.6" />
                    </svg>
                    <span className="font-mono text-xs font-bold text-[var(--chem-stage-ink)]">
                      {unknownMode ? 'Salt X' : activeSalt.formula}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-[var(--chem-stage-mute)]">
                    {activeSalt.dryAppearance}
                  </p>
                </div>

                {saltVisual.precipitateLabel && (
                  <div className="rounded-2xl border border-[var(--or)]/40 bg-[var(--card)] p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--or)]">
                      Key Finding
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[var(--ink)]">
                      {saltVisual.precipitateLabel}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="chem-bench-floor -mx-5 -mb-5 space-y-1 p-4 text-xs">
              <div className="text-[var(--chem-stage-ink)]">
                <strong className="text-[var(--or)]">Observation: </strong>
                {saltVisual.observation}
              </div>
              <div className="text-[var(--chem-stage-mute)]">
                <strong className="text-[var(--chem-stage-ink)]">Inference: </strong>
                {saltVisual.inference}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {/* Systematic Group Stage Tabs + Reagent Dropper Shelf */}
            <div className="slate-card flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Systematic Analytical Shelf</h3>
                <span className="font-mono text-[11px] font-semibold text-[var(--mute)] tabular-nums">
                  {(testedReagentsBySalt[`${activeSalt.id}:${unknownMode ? 'unk' : 'kn'}`] || []).length}/{SALT_REAGENTS.length} Tested
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, lbl: 'All (21)' },
                  { id: 'preliminary' as const, lbl: '1. Dry & Flame' },
                  { id: 'anions' as const, lbl: '2. Anion Bench' },
                  { id: 'cat_0_2' as const, lbl: '3. Cations 0–II' },
                  { id: 'cat_3_6' as const, lbl: '4. Cations III–VI' },
                ].map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setSaltStageFilter(grp.id)}
                    className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-semibold transition ${
                      saltStageFilter === grp.id ? 'slate-btn-or' : 'slate-btn'
                    }`}
                  >
                    {grp.lbl}
                  </button>
                ))}
              </div>

              <div className="grid max-h-[340px] grid-cols-2 gap-2 overflow-y-auto pr-0.5">
                {filteredSaltReagents.map((r) => {
                  const isSel = r.id === activeReagent;
                  const testedList = testedReagentsBySalt[`${activeSalt.id}:${unknownMode ? 'unk' : 'kn'}`] || [];
                  const wasTested = testedList.includes(r.id);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleRunSaltReagent(r.id)}
                      className={`flex min-h-[52px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                        isSel
                          ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                          : 'border-[var(--line)] bg-[var(--card2)] hover:border-[var(--or)]'
                      }`}
                    >
                      <svg viewBox="0 0 28 38" className="h-[32px] w-[24px] shrink-0" aria-hidden="true">
                        <rect x="11" y="2" width="6" height="8" rx="2" fill="#dc2626" />
                        <rect x="9" y="9" width="10" height="4" rx="1" fill="#475569" />
                        <rect x="5" y="13" width="18" height="22" rx="4" fill={r.bottleTint} stroke="currentColor" strokeWidth="1.4" className="opacity-90" />
                        <rect x="7" y="19" width="14" height="9" rx="1" fill="#ffffff" fillOpacity="0.88" />
                      </svg>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-mono text-[11px] font-bold">{r.formula}</span>
                          {wasTested && (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          )}
                        </div>
                        <div className="truncate text-[10px] opacity-80">{r.role}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="slate-card flex flex-col gap-3 p-4">
              <h3 className="text-sm font-bold">Submit Salt Identification</h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--mute)]">
                    Basic Radical (Cation)
                  </label>
                  <select
                    value={guessCation}
                    onChange={(e) => setGuessCation(e.target.value)}
                    className="slate-input min-h-[40px] w-full font-mono text-xs font-bold"
                  >
                    {CATION_CHOICES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--mute)]">
                    Acidic Radical (Anion)
                  </label>
                  <select
                    value={guessAnion}
                    onChange={(e) => setGuessAnion(e.target.value)}
                    className="slate-input min-h-[40px] w-full font-mono text-xs font-bold"
                  >
                    {ANION_CHOICES.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const ok = guessCation === activeSalt.cation && guessAnion === activeSalt.anion;
                  setSaltVerdict({
                    ok,
                    msg: ok
                      ? `Correct! Salt X is ${activeSalt.name} (${activeSalt.formula}) — ${activeSalt.cationGroupLabel} Cation & ${activeSalt.anionGroupLabel} Anion.`
                      : `Incorrect (${guessCation} & ${guessAnion}). Systematic check: test Preliminary/Anion bench then walk Cation Groups 0 → VI.`,
                  });
                  if (ok) {
                    setUnknownMode(false);
                    onToast(`Solved: ${activeSalt.formula}!`);
                  }
                }}
                className="slate-btn-or flex min-h-[42px] items-center justify-center gap-2 rounded-xl text-xs font-semibold"
              >
                <CheckCircle2 className="h-4 w-4" />
                Verify Cation &amp; Anion
              </button>

              {saltVerdict && (
                <div className={`text-xs font-semibold ${saltVerdict.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
                  {saltVerdict.msg}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODULE 3: FLAME TEST DARKROOM & ATOMIC EMISSION SPECTROSCOPE          */}
      {/* ===================================================================== */}
      {activeModule === 'flame' && (
        <div className="grid gap-4 lg:grid-cols-[1.12fr_1fr]">
          <div className="chem-stage flex flex-col justify-between gap-4 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBurnerAirOpen((o) => !o)}
                className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
                  burnerAirOpen
                    ? 'border border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                    : 'chem-stage-btn'
                }`}
              >
                <Wind className="h-4 w-4" />
                Air Collar: {burnerAirOpen ? 'Open (Roaring Blue)' : 'Closed (Yellow Safety)'}
              </button>
              <button
                type="button"
                onClick={() => setCobaltGlass((c) => !c)}
                className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold ${
                  cobaltGlass ? 'bg-indigo-700 text-white' : 'chem-stage-btn'
                }`}
              >
                {cobaltGlass ? 'Cobalt Blue Glass: ON' : 'Cobalt Blue Glass: OFF'}
              </button>
            </div>

            {/* Charcoal Grey Optical Fume-Hood Box inside Grey Bench */}
            <div className="relative flex flex-col items-center justify-center rounded-2xl border border-[var(--chem-stage-border)] bg-[#1f2227] px-3 py-4 text-slate-200">
              {cobaltGlass && (
                <div className="pointer-events-none absolute top-2 bottom-2 right-4 w-1/2 rounded-xl border border-indigo-400/45 bg-indigo-900/35" />
              )}

              <svg viewBox="0 0 250 270" className="h-[244px] w-[236px] select-none">
                <defs>
                  <linearGradient id="brassBarrel" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#525866" />
                    <stop offset="45%" stopColor="#d1d5db" />
                    <stop offset="100%" stopColor="#3f434a" />
                  </linearGradient>
                  <filter id="flameBlur">
                    <feGaussianBlur stdDeviation="2.0" />
                  </filter>
                </defs>

                {wireInFlame && burnerAirOpen && (
                  <circle
                    cx="125"
                    cy="92"
                    r="62"
                    fill={
                      cobaltGlass && activeFlameSalt.id === 'flame-na'
                        ? 'rgba(30, 58, 138, 0.22)'
                        : activeFlameSalt.glowHex
                    }
                    filter="url(#flameBlur)"
                  />
                )}

                {burnerAirOpen ? (
                  <>
                    <path
                      d="M 125 22 C 98 72, 100 136, 125 154 C 150 136, 152 72, 125 22 Z"
                      fill={
                        wireInFlame
                          ? cobaltGlass && activeFlameSalt.id === 'flame-na'
                            ? '#1e3a8a'
                            : activeFlameSalt.outerHex
                          : '#2563eb'
                      }
                      fillOpacity={wireInFlame ? 0.9 : 0.72}
                      filter="url(#flameBlur)"
                    />
                    <path
                      d="M 125 80 C 113 106, 114 140, 125 154 C 136 140, 137 106, 125 80 Z"
                      fill={wireInFlame ? activeFlameSalt.coreHex : '#60a5fa'}
                    />
                  </>
                ) : (
                  <path d="M 125 32 C 96 82, 98 138, 125 154 C 152 138, 154 82, 125 32 Z" fill="#facc15" fillOpacity="0.88" filter="url(#flameBlur)" />
                )}

                <g transform={wireInFlame ? 'translate(0, 0)' : 'translate(54, -18)'}>
                  <line x1="131" y1="98" x2="235" y2="128" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                  <circle
                    cx="125"
                    cy="96"
                    r="6.2"
                    fill={wireInFlame ? activeFlameSalt.coreHex : 'none'}
                    stroke="#f1f5f9"
                    strokeWidth="2"
                  />
                </g>

                <rect x="114" y="154" width="22" height="86" fill="url(#brassBarrel)" />
                <rect x="109" y="216" width="32" height="14" rx="2" fill="#4b5563" />
                <circle cx="125" cy="223" r="4.5" fill={burnerAirOpen ? '#111317' : '#6b7280'} />
                <path d="M 80 258 L 98 240 L 152 240 L 170 258 Z" fill="#374151" stroke="#4b5563" />
              </svg>

              {/* Visible Atomic Emission Spectroscope Strip (400-770 nm) */}
              <div className="mt-2 w-full max-w-[380px] rounded-xl border border-white/15 bg-black/75 p-2.5">
                <div className="mb-1 flex justify-between font-mono text-[10px] text-slate-400">
                  <span>400 nm</span>
                  <span>
                    {wireInFlame && burnerAirOpen
                      ? `${activeFlameSalt.flameName} · ${activeFlameSalt.wavelengthNm} nm`
                      : 'Atomic Emission Spectroscope'}
                  </span>
                  <span>770 nm</span>
                </div>
                <div
                  className="relative h-4 w-full overflow-hidden rounded"
                  style={{
                    background: 'linear-gradient(90deg, rgba(109,40,217,0.22), rgba(37,99,235,0.22), rgba(16,185,129,0.22), rgba(234,179,8,0.22), rgba(249,115,22,0.22), rgba(220,38,38,0.22))',
                  }}
                >
                  {wireInFlame && burnerAirOpen && (
                    <div
                      className="absolute top-0 bottom-0 w-1.5"
                      style={{
                        left: `${Math.min(97, Math.max(3, ((activeFlameSalt.wavelengthNm - 400) / 380) * 100))}%`,
                        backgroundColor: activeFlameSalt.outerHex,
                        boxShadow: `0 0 10px 2px ${activeFlameSalt.outerHex}`,
                      }}
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="chem-bench-floor -mx-5 -mb-5 flex flex-wrap items-center gap-2 p-4">
              <button
                type="button"
                onClick={() => {
                  setWireInFlame(false);
                  onToast('Platinum wire loop dipped in Conc. HCl & cleaned');
                }}
                className="chem-stage-btn flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                1. Clean Loop (Conc. HCl)
              </button>
              <button
                type="button"
                onClick={handleFlameTestAction}
                className="slate-btn-or flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                2. Hold Salt in Flame
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="slate-card flex flex-col gap-3 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Chloride Salt Samples</h3>
                <button
                  type="button"
                  onClick={() => {
                    const pick = FLAME_SALTS[Math.floor(Math.random() * FLAME_SALTS.length)];
                    setFlameUnknownMode(true);
                    setActiveFlameSaltId(pick.id);
                    setWireInFlame(false);
                    setFlameVerdict(null);
                    onToast('Loaded Unknown Salt — clean wire & test flame color!');
                  }}
                  className="slate-btn-or flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Unknown Flame Quiz
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {FLAME_SALTS.map((salt) => {
                  const sel = salt.id === activeFlameSalt.id;
                  return (
                    <button
                      key={salt.id}
                      type="button"
                      disabled={flameUnknownMode}
                      onClick={() => {
                        setActiveFlameSaltId(salt.id);
                        setWireInFlame(false);
                        setFlameVerdict(null);
                      }}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                        sel
                          ? 'border-[var(--or)] bg-[var(--inv)] text-[var(--invt)]'
                          : 'border-[var(--line)] bg-[var(--card2)]'
                      }`}
                    >
                      <div>
                        <div className="font-mono font-bold">
                          {flameUnknownMode ? 'Salt ?' : salt.formula}
                        </div>
                        <div className="text-[11px] opacity-80">
                          {flameUnknownMode ? 'Masked' : salt.name}
                        </div>
                      </div>
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/20"
                        style={{ backgroundColor: flameUnknownMode ? '#94a3b8' : salt.outerHex }}
                      />
                    </button>
                  );
                })}
              </div>

              {!flameUnknownMode && (
                <div className="slate-subcard p-3 text-xs leading-relaxed text-[var(--ink)]">
                  <strong className="text-[var(--or)]">{activeFlameSalt.cation} Emission: </strong>
                  {activeFlameSalt.note}
                </div>
              )}
            </div>

            {flameUnknownMode && (
              <div className="slate-card flex flex-col gap-3 p-4">
                <h3 className="text-sm font-bold">Identify Unknown Metal Cation</h3>
                <div className="flex items-center gap-2">
                  <select
                    value={flameGuessCation}
                    onChange={(e) => setFlameGuessCation(e.target.value)}
                    className="slate-input min-h-[42px] flex-1 font-mono text-sm font-bold"
                  >
                    {FLAME_SALTS.map((f) => (
                      <option key={f.id} value={f.cation}>
                        {f.cation} ({f.flameName})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const ok = flameGuessCation === activeFlameSalt.cation;
                      setFlameVerdict({
                        ok,
                        msg: ok
                          ? `Correct! Emission at ${activeFlameSalt.wavelengthNm} nm belongs to ${activeFlameSalt.cation} (${activeFlameSalt.formula}).`
                          : 'Not quite — check flame hue again with clean platinum loop.',
                      });
                      if (ok) setFlameUnknownMode(false);
                    }}
                    className="slate-btn-or min-h-[42px] rounded-xl px-4 text-xs font-semibold"
                  >
                    Check Cation
                  </button>
                </div>
                {flameVerdict && (
                  <div className={`text-xs font-semibold ${flameVerdict.ok ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>
                    {flameVerdict.msg}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODULE 4: pH & UNIVERSAL INDICATOR ACRYLIC RACK                       */}
      {/* ===================================================================== */}
      {activeModule === 'ph' && (
        <div className="flex flex-col gap-4">
          <div className="chem-stage flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[var(--chem-stage-ink)]">7-Tube Universal Indicator &amp; Litmus Rack</h3>
                <p className="text-xs text-[var(--chem-stage-mute)]">
                  Select a tube to dip the Glass pH Electrode Probe, add Universal Indicator, or test with Litmus paper.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTestedUniversalIds((prev) => ({ ...prev, [selectedPhSample.id]: true }));
                    logJournal(
                      'pH Bench',
                      `Added Universal Indicator to ${selectedPhSample.label}`,
                      `${selectedPhSample.universalName} (pH ${selectedPhSample.pH.toFixed(1)}, ${selectedPhSample.nature})`
                    );
                    onToast(`${selectedPhSample.label} turned ${selectedPhSample.universalName}`);
                  }}
                  className="slate-btn-or min-h-[40px] rounded-xl px-3.5 text-xs font-semibold"
                >
                  Add Universal Indicator
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const turnsRed = selectedPhSample.pH < 6.8;
                    setLitmusStrip({
                      kind: 'blue',
                      resultColor: turnsRed ? '#dc2626' : '#2563eb',
                      label: turnsRed ? 'Blue Litmus → RED (Acidic)' : 'Blue Litmus stays BLUE',
                    });
                  }}
                  className="chem-stage-btn min-h-[40px] rounded-xl px-3 text-xs font-semibold"
                >
                  Dip Blue Litmus
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const turnsBlue = selectedPhSample.pH > 7.2;
                    setLitmusStrip({
                      kind: 'red',
                      resultColor: turnsBlue ? '#2563eb' : '#dc2626',
                      label: turnsBlue ? 'Red Litmus → BLUE (Basic)' : 'Red Litmus stays RED',
                    });
                  }}
                  className="chem-stage-btn min-h-[40px] rounded-xl px-3 text-xs font-semibold"
                >
                  Dip Red Litmus
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, boolean> = {};
                    PH_BENCH_SAMPLES.forEach((s) => { next[s.id] = true; });
                    setTestedUniversalIds(next);
                    logJournal('pH Bench', 'Tested All 7 Tubes', 'Compared Universal Indicator spectrum across all samples');
                    onToast('Universal Indicator added to all 7 tubes');
                  }}
                  className="chem-stage-btn min-h-[40px] rounded-xl px-3 text-xs font-semibold"
                >
                  Test All 7 Tubes
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              {PH_BENCH_SAMPLES.map((s) => {
                const tested = !!testedUniversalIds[s.id];
                const isSel = s.id === selectedPhSample.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedPhId(s.id);
                      setLitmusStrip(null);
                    }}
                    className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition ${
                      isSel
                        ? 'border-[var(--or)] bg-[var(--card)] shadow-sm ring-1 ring-[var(--or)]'
                        : 'border-[var(--chem-control-border)] bg-[var(--chem-control-bg)] hover:border-[var(--or)]'
                    }`}
                  >
                    <svg viewBox="0 0 64 118" className="h-[108px] w-[58px]">
                      {/* Digital Probe Electrode inside Selected Tube */}
                      {isSel && (
                        <g>
                          <rect x="29" y="2" width="6" height="62" rx="2" fill="#6b7280" />
                          <circle cx="32" cy="64" r="4" fill="#38bdf8" stroke="#475569" strokeWidth="0.7" />
                        </g>
                      )}
                      <rect
                        x="18"
                        y="46"
                        width="28"
                        height="58"
                        rx="12"
                        fill={tested ? s.universalHex : 'rgba(186, 230, 253, 0.42)'}
                        fillOpacity={tested ? 0.9 : 1}
                      />
                      <ellipse cx="32" cy="46" rx="14" ry="2.6" fill="rgba(255,255,255,0.48)" />
                      <path
                        d="M 14 18 L 18 18 L 18 92 Q 18 104 32 104 Q 46 104 46 92 L 46 18 L 50 18"
                        fill="none"
                        stroke="var(--chem-glass-stroke)"
                        strokeWidth="1.9"
                      />
                    </svg>
                    <div className="text-xs font-bold text-[var(--chem-stage-ink)]">{s.label}</div>
                    <div className="font-mono text-[11px] text-[var(--chem-stage-mute)]">
                      {tested ? `pH ${s.pH.toFixed(1)}` : s.formula}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="chem-bench-floor -mx-5 -mb-5 grid gap-4 p-4 md:grid-cols-2">
              <div className="chem-lcd flex flex-col justify-between gap-2 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    pH Electrode · {selectedPhSample.label}
                  </span>
                  <span className="font-mono text-lg font-bold text-amber-400 tabular-nums">
                    pH {selectedPhSample.pH.toFixed(1)} · {selectedPhSample.nature}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-slate-300 tabular-nums">
                  [H⁺] = {Math.pow(10, -selectedPhSample.pH).toExponential(2)} M · [OH⁻] = {Math.pow(10, -(14 - selectedPhSample.pH)).toExponential(2)} M
                </div>
                {litmusStrip ? (
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-white">
                    <span
                      className="h-3.5 w-10 rounded-sm border border-white/25"
                      style={{ backgroundColor: litmusStrip.resultColor }}
                    />
                    <span>{litmusStrip.label}</span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400">
                    Dip Blue or Red Litmus strip to test acid-base paper response.
                  </div>
                )}
              </div>

              <div className="chem-lcd flex flex-col justify-between gap-2 p-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Universal Indicator pH 0–14 Scale
                </div>
                <div className="relative">
                  <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px] font-bold text-white">
                    {[
                      { n: '1', bg: '#dc2626' },
                      { n: '3', bg: '#f97316' },
                      { n: '5', bg: '#eab308' },
                      { n: '7', bg: '#10b981' },
                      { n: '9', bg: '#06b6d4' },
                      { n: '11', bg: '#2563eb' },
                      { n: '13', bg: '#7c3aed' },
                    ].map((c) => (
                      <div key={c.n} className="rounded-md py-1.5" style={{ backgroundColor: c.bg }}>
                        {c.n}
                      </div>
                    ))}
                  </div>
                  <div
                    className="mt-1 h-1.5 w-2.5 -translate-x-1/2 rounded-full bg-white"
                    style={{ left: `${Math.min(96, Math.max(4, (selectedPhSample.pH / 14) * 100))}%`, position: 'relative' }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODULE 5..12: STOICHIOMETRY, KINETICS, ELECTROCHEM, THERMO, EQ, ETC.  */}
      {/* ===================================================================== */}
      {activeModule === 'stoich' && (
        <ChemStoichBench onToast={onToast} onLogJournal={logJournal} />
      )}

      {activeModule === 'kinetics' && (
        <KineticsBench presetKey={activePresetKey} onToast={onToast} onLogJournal={logJournal} />
      )}

      {activeModule === 'electrochem' && (
        <ElectrochemBench presetKey={activePresetKey} onToast={onToast} onLogJournal={logJournal} />
      )}

      {activeModule === 'thermo' && (
        <ThermoBench presetKey={activePresetKey} onToast={onToast} onLogJournal={logJournal} />
      )}

      {activeModule === 'equilibrium' && (
        <EquilibriumBench presetKey={activePresetKey} onToast={onToast} onLogJournal={logJournal} />
      )}

      {activeModule === 'chromatography' && (
        <ChromatographyBench presetKey={activePresetKey} onToast={onToast} onLogJournal={logJournal} />
      )}

      {activeModule === 'organic' && (
        <OrganicBench presetKey={activePresetKey} onToast={onToast} onLogJournal={logJournal} />
      )}

      {activeModule === 'reaction_tube' && (
        <ReactionTubeBench presetKey={activePresetKey} onToast={onToast} onLogJournal={logJournal} />
      )}

      {activeModule === 'chemtools' && (
        <ChemLabTools onToast={onToast} onLogJournal={logJournal} />
      )}
    </div>
  );
};
