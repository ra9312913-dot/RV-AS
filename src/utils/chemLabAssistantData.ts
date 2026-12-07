import {
  CBSE_46_LABS,
  REACTION_TUBE_DATA,
  type CbseEngineKind,
  type CbseLabDef,
} from './cbse46Catalog';
import {
  FLAME_SALTS,
  PH_BENCH_SAMPLES,
  SALT_REAGENTS,
  SALT_SAMPLES,
  TITRATION_PRESETS,
} from './chemAiLabsData';

export interface PrereqItem {
  id: string;
  category: 'Glassware & Apparatus' | 'Reagents & Chemicals' | 'Setup & Safety';
  label: string;
  detail: string;
}

export interface ProcedureTableRow {
  stepNo: number;
  stage: string;
  instruction: string;
  apparatusAndReagent: string;
  expectedObservation: string;
  precaution: string;
}

export interface LabGuidancePack {
  key: string;
  title: string;
  equation: string;
  prerequisites: PrereqItem[];
  procedureTable: ProcedureTableRow[];
  completionCriteria: string;
  precautions: string[];
}

export interface LiveLabStateSnapshot {
  activeModule: CbseEngineKind | 'chemtools';
  activeLab?: CbseLabDef;
  activePresetKey: string;
  checkedPrereqIds: string[];
  // Titration telemetry
  titrationPresetTitle?: string;
  buretteReadingMl?: number;
  volumeAddedInTrial?: number;
  equivalenceAddedMl?: number;
  trialsCount?: number;
  isDripping?: boolean;
  titrationVerified?: boolean;
  // Salt analysis telemetry
  saltName?: string;
  saltReagentId?: string;
  saltHeated?: boolean;
  saltUnknownMode?: boolean;
  saltVerified?: boolean;
  // Flame test telemetry
  burnerAirOpen?: boolean;
  wireInFlame?: boolean;
  flameSaltName?: string;
  flameVerified?: boolean;
  // pH telemetry
  phSampleLabel?: string;
  phTestedCount?: number;
  phHasLitmus?: boolean;
}

export interface LiveCoachAdvice {
  stageLabel: string;
  nextAction: string;
  prereqDone: number;
  prereqTotal: number;
  missingPrereqs: PrereqItem[];
}

function buildTitrationPack(presetKey: string, activeLab?: CbseLabDef): LabGuidancePack {
  const tit = TITRATION_PRESETS.find((p) => p.id === presetKey) || TITRATION_PRESETS[0];
  const isRedox = tit.id.indexOf('kmno4') !== -1;
  const isOxalicHot = tit.id === 'tit-kmno4-oxalic';

  const prerequisites: PrereqItem[] = [
    {
      id: 'tit-g1',
      category: 'Glassware & Apparatus',
      label: '50 mL Borosilicate Burette + Retort Stand',
      detail: 'Clamp vertically with zero nozzle air bubble and lower meniscus at eye level.',
    },
    {
      id: 'tit-g2',
      category: 'Glassware & Apparatus',
      label: `${tit.flaskVolumeMl} mL Conical Flask & Pipette`,
      detail: `Rinse pipette only with analyte (${tit.flaskLabel}); keep flask rinsed with distilled water.`,
    },
    {
      id: 'tit-g3',
      category: 'Glassware & Apparatus',
      label: 'White Glazed Porcelain Tile',
      detail: 'Place beneath flask so subtle indicator color flash at endpoint is visible.',
    },
    {
      id: 'tit-r1',
      category: 'Reagents & Chemicals',
      label: `Burette Titrant: ${tit.buretteLabel} (${tit.buretteMolarity.toFixed(2)} M)`,
      detail: 'Rinse burette once with ~5 mL titrant, fill past 0.00 mL, then set meniscus at 0.00 mL.',
    },
    {
      id: 'tit-r2',
      category: 'Reagents & Chemicals',
      label: `Flask Analyte: ${tit.flaskLabel} (${tit.flaskVolumeMl} mL)`,
      detail: isRedox
        ? 'Acidify with half test-tube of 2 M Dil. H₂SO₄ before adding KMnO₄ (never use HCl or HNO₃).'
        : 'Transfer exact aliquot accurately with pipette touching inner flask wall cleanly.',
    },
    {
      id: 'tit-r3',
      category: 'Reagents & Chemicals',
      label: `Indicator: ${tit.indicatorName}`,
      detail: isRedox
        ? 'No external indicator needed — MnO₄⁻ acts as self-indicator.'
        : 'Add strictly 2–3 drops (excess indicator shifts endpoint pH slightly).',
    },
    {
      id: 'tit-s1',
      category: 'Setup & Safety',
      label: isOxalicHot
        ? 'Pre-heat Oxalic Acid + H₂SO₄ Flask to 60–70 °C'
        : 'Remove Funnel & Check Stopcock Seal',
      detail: isOxalicHot
        ? 'Warming overcomes activation energy of MnO₄⁻ + C₂O₄²⁻ without decomposing oxalic acid.'
        : 'Leaving funnel in burette drips stray drops during titration and corrupts volume reading.',
    },
  ];

  const procedureTable: ProcedureTableRow[] = [
    {
      stepNo: 1,
      stage: 'Prep & Rinse',
      instruction: 'Wash burette, pipette & conical flask with water; rinse burette with titrant & pipette with analyte.',
      apparatusAndReagent: `50 mL Burette, ${tit.flaskVolumeMl} mL Pipette, Distilled H₂O`,
      expectedObservation: 'Clean inner walls with zero clinging droplets.',
      precaution: 'Never rinse the conical flask with analyte solution.',
    },
    {
      stepNo: 2,
      stage: 'Fill Burette',
      instruction: `Fill burette with ${tit.buretteLabel}, flush air bubble from tip, remove funnel & note initial reading.`,
      apparatusAndReagent: `${tit.buretteMolarity.toFixed(2)} M ${tit.buretteLabel}, Funnel`,
      expectedObservation: `${isRedox ? 'Upper meniscus' : 'Lower meniscus'} aligned cleanly at 0.00 mL.`,
      precaution: 'Read meniscus strictly perpendicular at eye level to avoid parallax.',
    },
    {
      stepNo: 3,
      stage: 'Prepare Flask',
      instruction: isRedox
        ? `Pipette ${tit.flaskVolumeMl} mL ${tit.flaskLabel} into flask + add 20 mL Dil. H₂SO₄${isOxalicHot ? ' and heat to 60 °C' : ''}.`
        : `Pipette ${tit.flaskVolumeMl} mL ${tit.flaskLabel} into flask and add 2–3 drops of ${tit.indicatorName}.`,
      apparatusAndReagent: `${tit.flaskLabel}, ${tit.indicatorName}`,
      expectedObservation: isRedox ? 'Clear acidic analyte ready.' : 'Uniform pre-endpoint color.',
      precaution: isOxalicHot ? 'Do not boil oxalic acid above 75 °C.' : 'Do not blow out the last drop in pipette tip.',
    },
    {
      stepNo: 4,
      stage: 'Pilot & Fine Titration',
      instruction: 'Open stopcock (+1.0 mL increments) swirling continuously; switch to 0.05 mL dropwise as color lingers.',
      apparatusAndReagent: 'Burette stopcock + Porcelain tile',
      expectedObservation: `Persistent ${isRedox ? 'faint permanent pink (KMnO₄)' : tit.indicatorName.toLowerCase().includes('methyl') ? 'pale orange-red' : 'faint pale pink'} lasting 30 seconds.`,
      precaution: 'Wash flask inner walls with tiny squirt of distilled water near endpoint.',
    },
    {
      stepNo: 5,
      stage: 'Concordant Readings & Calculation',
      instruction: 'Record Final Burette Reading, repeat until two concordant titres agree within ±0.10 mL, and solve M₁V₁/n₁ = M₂V₂/n₂.',
      apparatusAndReagent: 'Observation Table + Calculator',
      expectedObservation: 'Two identical concordant volumes logged & molarity verified.',
      precaution: 'Verify stoichiometric coefficient ratio before finalizing molarity.',
    },
  ];

  return {
    key: `titration:${tit.id}`,
    title: activeLab?.title || tit.title,
    equation: activeLab?.equation || tit.equation,
    prerequisites,
    procedureTable,
    completionCriteria: 'Record at least 2 concordant titration trials (±0.10 mL) and verify the calculated molarity.',
    precautions: [
      'Flush air bubbles from the burette nozzle before noting initial volume.',
      'Swirl gently after every single drop once temporary color persists longer than 2 seconds.',
      isRedox
        ? 'Read the upper meniscus for dark purple KMnO₄ and never acidify with HCl (Cl⁻ gets oxidized).'
        : 'Read the lower colorless meniscus at eye level.',
    ],
  };
}

function buildSaltsPack(activeSaltId: string, activeLab?: CbseLabDef): LabGuidancePack {
  const salt = SALT_SAMPLES.find((s) => s.id === activeSaltId) || SALT_SAMPLES[0];
  const prerequisites: PrereqItem[] = [
    {
      id: 'salt-g1',
      category: 'Glassware & Apparatus',
      label: 'Clean Dry Test Tubes, Holder & Dropper',
      detail: 'Use a dry tube for dry-heating & Conc. H₂SO₄; clean tubes for wet Original Solution.',
    },
    {
      id: 'salt-g2',
      category: 'Glassware & Apparatus',
      label: 'Bunsen Burner & Glass Rod',
      detail: 'Needed to warm Class 0 NH₄⁺ / NO₃⁻ tests and prepare limewater delivery if checking CO₂.',
    },
    {
      id: 'salt-r1',
      category: 'Reagents & Chemicals',
      label: `Dry Sample Salt (${activeLab?.presetKey === 'unknown' ? 'Unknown Salt X' : salt.formula}) & Distilled Water`,
      detail: 'Dissolve a pinch in distilled water to prepare Original Solution (O.S.) for wet tests.',
    },
    {
      id: 'salt-r2',
      category: 'Reagents & Chemicals',
      label: 'Group Anion Reagents: Dil. H₂SO₄, Conc. H₂SO₄, AgNO₃, BaCl₂',
      detail: 'Always run Dil. H₂SO₄ (CO₃²⁻) before Conc. H₂SO₄ (Cl⁻, NO₃⁻).',
    },
    {
      id: 'salt-r3',
      category: 'Reagents & Chemicals',
      label: 'Cation Group Reagents: NaOH, NH₄OH, Nessler’s, KI, K₄[Fe(CN)₆]',
      detail: 'Confirm NH₄⁺, Pb²⁺, Cu²⁺, Fe³⁺, Al³⁺, Zn²⁺ or Ca²⁺ selectively.',
    },
    {
      id: 'salt-s1',
      category: 'Setup & Safety',
      label: 'Point Test Tube Mouth Away When Heating Acids',
      detail: 'Warm gently over outer flame; use test tube holder, never fingers.',
    },
  ];

  const procedureTable: ProcedureTableRow[] = [
    {
      stepNo: 1,
      stage: 'Preliminary Observation & OS',
      instruction: 'Note dry salt color/texture, then add Distilled Water (H₂O) to prepare Original Solution (O.S.).',
      apparatusAndReagent: 'Salt + H₂O in clean test tube',
      expectedObservation: 'Clear colored/colorless O.S. (or insoluble chalky suspension if Carbonate).',
      precaution: 'Never use tap water — Cl⁻/SO₄²⁻ impurities cause false positives.',
    },
    {
      stepNo: 2,
      stage: 'Class A Anion Test',
      instruction: 'Add Dil. H₂SO₄ to a pinch of dry salt and observe immediate effervescence.',
      apparatusAndReagent: 'Dry salt + Dil. H₂SO₄',
      expectedObservation: 'Brisk colorless CO₂ fizz (turns limewater milky) indicates CO₃²⁻.',
      precaution: 'Confirm CO₂ does not smell pungent before ruling out sulfite.',
    },
    {
      stepNo: 3,
      stage: 'Class B & Independent Anions',
      instruction: 'If Class A is negative, warm dry salt with Conc. H₂SO₄; also test O.S. with AgNO₃(aq) and BaCl₂(aq).',
      apparatusAndReagent: 'Conc. H₂SO₄ (+ Heat), AgNO₃, BaCl₂',
      expectedObservation: 'AgCl white curd (Cl⁻), brown NO₂ fumes (NO₃⁻), or insoluble white BaSO₄ (SO₄²⁻).',
      precaution: 'Use dry tube for Conc. H₂SO₄; heat gently away from face.',
    },
    {
      stepNo: 4,
      stage: 'Zero Group & Metal Cation Tests',
      instruction: 'Warm salt with NaOH(aq) + Nessler’s reagent for NH₄⁺; test O.S. with NH₄OH, KI & K₄[Fe(CN)₆].',
      apparatusAndReagent: 'NaOH, Nessler’s, NH₄OH, KI, K₄[Fe(CN)₆]',
      expectedObservation: 'Golden PbI₂ spangles (Pb²⁺), deep blue [Cu(NH₃)₄]²⁺ (Cu²⁺), or Prussian blue (Fe³⁺).',
      precaution: 'Perform confirmatory cation tests on fresh O.S. portions.',
    },
    {
      stepNo: 5,
      stage: 'Final Identification',
      instruction: 'Select both identified Cation and Anion and click Verify Identification.',
      apparatusAndReagent: 'Identification Panel',
      expectedObservation: 'Both acidic and basic radicals confirmed accurately.',
      precaution: 'Record ionic formula and confirmatory precipitates in Practical Record.',
    },
  ];

  return {
    key: `salts:${salt.id}`,
    title: activeLab?.title || `Salt Analysis (${salt.formula})`,
    equation: activeLab?.equation || 'Systematic Anion (Class A → Class B → SO₄²⁻) & Cation (Groups 0–VI) Scheme',
    prerequisites,
    procedureTable,
    completionCriteria: 'Confirm both the Acidic Radical (Anion) and Basic Radical (Cation) and submit verification.',
    precautions: [
      'Always test Dil. H₂SO₄ before Conc. H₂SO₄ to avoid violent effervescence.',
      'Hold heated test tubes slanted away from yourself and classmates.',
      'Use fresh distilled water Original Solution portions for each wet confirmatory reagent.',
    ],
  };
}

function buildFlamePack(saltName: string, activeLab?: CbseLabDef): LabGuidancePack {
  return {
    key: 'flame',
    title: activeLab?.title || `Flame Test (${saltName})`,
    equation: activeLab?.equation || 'Mⁿ⁺(g) + ΔE → Mⁿ⁺* → Mⁿ⁺ + hν (Characteristic Atomic Emission)',
    prerequisites: [
      {
        id: 'flm-g1',
        category: 'Glassware & Apparatus',
        label: 'Platinum Wire Loop & Watch Glass',
        detail: 'Clean loop dipped in Conc. HCl until flame shows zero yellow sodium contamination.',
      },
      {
        id: 'flm-g2',
        category: 'Glassware & Apparatus',
        label: 'Bunsen Burner with Adjustable Air Hole Collar',
        detail: 'Open air collar completely to produce a hot, non-luminous oxidizing blue cone.',
      },
      {
        id: 'flm-r1',
        category: 'Reagents & Chemicals',
        label: 'Conc. HCl (for volatile chloride paste) & Chloride Salt',
        detail: 'Metal chlorides volatilize fastest in the outer burner zone.',
      },
      {
        id: 'flm-s1',
        category: 'Setup & Safety',
        label: 'Blue Cobalt Glass Plate',
        detail: 'Filters intense 589 nm Na⁺ yellow glare so faint lilac K⁺ (766 nm) is visible.',
      },
    ],
    procedureTable: [
      {
        stepNo: 1,
        stage: 'Burner Adjustment',
        instruction: 'Open the Bunsen Burner Air Hole Collar completely until the flame becomes crisp blue.',
        apparatusAndReagent: 'Bunsen Burner Collar',
        expectedObservation: 'Hot non-luminous blue inner & outer flame cones (~1500 °C).',
        precaution: 'Never test flame colors in a luminous yellow soot flame.',
      },
      {
        stepNo: 2,
        stage: 'Prepare Paste & Clean Loop',
        instruction: 'Make a paste of the salt with Conc. HCl on a watch glass and pick a tiny bead onto the clean loop.',
        apparatusAndReagent: 'Pt wire loop + Conc. HCl + Salt paste',
        expectedObservation: 'Moist chloride bead coats tip cleanly.',
        precaution: 'Clean wire in HCl and burn until colorless before switching salts.',
      },
      {
        stepNo: 3,
        stage: 'Observe Emission',
        instruction: 'Insert the Platinum Wire into the hottest outer edge of the oxidizing flame.',
        apparatusAndReagent: 'Outer oxidizing zone of flame',
        expectedObservation: 'Distinct emission line color (Golden Yellow Na⁺, Lilac K⁺, Crimson Sr²⁺, Apple Green Ba²⁺, Peacock Cu²⁺).',
        precaution: 'Keep bare skin clear of the hot wire shaft.',
      },
      {
        stepNo: 4,
        stage: 'Cobalt Glass Filter Check',
        instruction: 'Toggle Blue Cobalt Glass on if yellow Na⁺ masks violet K⁺, then record cation wavelength.',
        apparatusAndReagent: 'Blue Cobalt Glass',
        expectedObservation: 'Yellow sodium D-line blocked; lilac potassium emission revealed.',
        precaution: 'Wait 5 seconds before resetting flame when switching unknown salts.',
      },
    ],
    completionCriteria: 'Observe the cation flame color on a non-luminous blue flame (and check cobalt glass if K⁺/Na⁺).',
    precautions: [
      'Always open the air collar before testing so flame luminosity does not mask emission.',
      'Re-clean the platinum loop in Conc. HCl between every sample.',
    ],
  };
}

function buildPhPack(activeLab?: CbseLabDef): LabGuidancePack {
  return {
    key: 'ph',
    title: activeLab?.title || 'pH & Universal Indicator Determination',
    equation: 'pH = −log₁₀[H⁺]   (0–6.5 Acidic · 7.0 Neutral · 7.5–14 Basic)',
    prerequisites: [
      {
        id: 'ph-g1',
        category: 'Glassware & Apparatus',
        label: '7 Clean Test Tubes in Rack & Glass Droppers',
        detail: 'Use a separate clean dropper per solution to prevent acid/base cross-contamination.',
      },
      {
        id: 'ph-g2',
        category: 'Glassware & Apparatus',
        label: 'Calibrated Glass pH Electrode Probe',
        detail: 'Rinse electrode tip with distilled water between sample tubes.',
      },
      {
        id: 'ph-r1',
        category: 'Reagents & Chemicals',
        label: 'Universal Indicator Solution + Red/Blue Litmus Strips',
        detail: '2 drops of universal indicator suffice per 5 mL test sample.',
      },
      {
        id: 'ph-s1',
        category: 'Setup & Safety',
        label: 'Sample Set Ready (HCl, Lemon, Ethanoic Acid, Water, NaHCO₃, NaOH)',
        detail: 'Handle 0.1 M HCl and NaOH carefully avoiding skin contact.',
      },
    ],
    procedureTable: [
      {
        stepNo: 1,
        stage: 'Select & Measure Probe pH',
        instruction: 'Select a test tube in the rack to dip the glass pH electrode and read pH.',
        apparatusAndReagent: 'Glass pH Electrode + Selected Sample',
        expectedObservation: 'LCD reads pH to 0.1 unit & classifies Acidic/Neutral/Basic.',
        precaution: 'Clean electrode virtually before moving to another tube.',
      },
      {
        stepNo: 2,
        stage: 'Add Universal Indicator',
        instruction: 'Click Add Universal Indicator (2 drops) and match tube hue against the 0–14 color scale.',
        apparatusAndReagent: 'Universal Indicator Dropper',
        expectedObservation: 'Red/Orange (strong/weak acid), Emerald Green (pH 7), Blue/Violet (base).',
        precaution: 'Observe tube against white background under even light.',
      },
      {
        stepNo: 3,
        stage: 'Verify with Litmus Strips',
        instruction: 'Dip Blue Litmus and Red Litmus papers to double-check acid vs alkaline behavior.',
        apparatusAndReagent: 'Blue & Red Litmus Strips',
        expectedObservation: 'Acids turn Blue→Red; Bases turn Red→Blue; Neutral leaves both unchanged.',
        precaution: 'Test water-soluble solutions only; dry solids do not dissociate H⁺/OH⁻.',
      },
    ],
    completionCriteria: 'Test representative acidic, neutral, and basic samples with both Universal Indicator and Litmus.',
    precautions: [
      'Never dip the same dropper into multiple reagent bottles.',
      'Rinse pH probe when moving between strong acid (HCl) and strong base (NaOH).',
    ],
  };
}

function buildReactionTubePack(presetKey: string, activeLab?: CbseLabDef): LabGuidancePack {
  const exp = REACTION_TUBE_DATA[presetKey];
  const steps = exp?.steps || [];
  const labelTitle = activeLab?.title || exp?.vesselLabel || 'Reaction Bench Experiment';
  const eq = activeLab?.equation || 'Step-by-step Physical & Chemical Transformation';

  const prerequisites: PrereqItem[] = [
    {
      id: `rt-g1-${presetKey}`,
      category: 'Glassware & Apparatus',
      label: exp?.vesselLabel || 'Clean Borosilicate Reaction Vessel',
      detail: 'Inspect glassware for dryness before thermal or moisture-sensitive experiments.',
    },
    {
      id: `rt-g2-${presetKey}`,
      category: 'Glassware & Apparatus',
      label: presetKey.indexOf('mp-bp') !== -1
        ? 'Celsius Thermometer (-10 to 110 °C), Tripod, Wire Gauze & Clamp'
        : presetKey.indexOf('conservation') !== -1
          ? 'Digital Precision Balance (0.001 g) + Corked Conical Flask + Ignition Tube'
          : presetKey.indexOf('fe-s') !== -1
            ? 'Bar Magnet + Bunsen Burner + Hard Glass Tube'
            : 'Stirring Rod, Wire Gauze & Bunsen Burner (where heating applies)',
      detail: 'Keep secondary confirmation tools (splint, litmus, thermometer) ready alongside.',
    },
    {
      id: `rt-r1-${presetKey}`,
      category: 'Reagents & Chemicals',
      label: steps.map((s) => s.buttonText).slice(0, 2).join(' · ') || 'Lab Reactants & Solvents',
      detail: 'Measure fresh dry solids and clear aqueous reagents cleanly.',
    },
    {
      id: `rt-s1-${presetKey}`,
      category: 'Setup & Safety',
      label: presetKey.indexOf('na-water') !== -1
        ? 'Use Pea-Sized Sodium with Forceps & Face Shield'
        : presetKey.indexOf('pbno3') !== -1 || presetKey.indexOf('feso4') !== -1
          ? 'Fume Extraction / Open Ventilation for SO₂ or Brown NO₂ Gases'
          : 'Follow Sequential Steps in Order & Record Observations',
      detail: 'Do not skip preliminary states before applying heat or confirmatory tests.',
    },
  ];

  const procedureTable: ProcedureTableRow[] = steps.map((st, idx) => ({
    stepNo: idx + 1,
    stage: st.label,
    instruction: `Perform "${st.buttonText}" and inspect vessel state, temperature, and secondary probes.`,
    apparatusAndReagent: `${exp?.vesselLabel || 'Vessel'}${st.flameHex ? ' + Bunsen Flame' : ''}${st.litmusChange ? ' + Litmus' : ''}${st.splintResult ? ' + Splint' : ''}`,
    expectedObservation: st.observation,
    precaution: st.flameHex
      ? 'Heat gradually and angle tube mouth away from observers.'
      : st.gasHex
        ? 'Avoid directly inhaling evolved vapors; waft gently only if needed.'
        : st.inference,
  }));

  if (procedureTable.length === 0) {
    procedureTable.push({
      stepNo: 1,
      stage: 'Observe Reactants',
      instruction: 'Load starting reactants and follow each stage button sequentially.',
      apparatusAndReagent: 'Reaction Bench',
      expectedObservation: 'Record color, precipitate, gas, and temperature shifts.',
      precaution: 'Handle acids, alkalis, and flames safely.',
    });
  }

  return {
    key: `rt:${presetKey}`,
    title: labelTitle,
    equation: eq,
    prerequisites,
    procedureTable,
    completionCriteria: `Complete all ${Math.max(1, steps.length)} reaction stage${steps.length > 1 ? 's' : ''} and confirm the final chemical inference.`,
    precautions: [
      'Execute each step sequentially from Step 1 onward so physical changes are isolated cleanly.',
      steps.some((s) => Boolean(s.flameHex))
        ? 'Clamp heated glass tubes cleanly and let hot glassware cool before washing.'
        : 'Rinse glassware with distilled water after logging final observations.',
    ],
  };
}

function buildModulePack(
  module: CbseEngineKind | 'chemtools',
  presetKey: string,
  activeLab?: CbseLabDef
): LabGuidancePack {
  if (module === 'kinetics') {
    const isTemp = presetKey === 'kin-temp';
    const isClock = presetKey === 'kin-clock';
    return {
      key: `kinetics:${presetKey}`,
      title: activeLab?.title || (isClock ? 'Iodine Clock Kinetics' : 'Na₂S₂O₃ + HCl Kinetics'),
      equation: activeLab?.equation || 'Na₂S₂O₃ + 2HCl → 2NaCl + H₂O + SO₂↑ + S(s)↓  (Rate ∝ 1/t)',
      prerequisites: [
        { id: 'kin-g1', category: 'Glassware & Apparatus', label: '250 mL Conical Flask, Stop-Watch & Porcelain Cross Tile', detail: 'View cross vertically from directly above the flask.' },
        { id: 'kin-r1', category: 'Reagents & Chemicals', label: isClock ? 'H₂O₂ + KI + Starch + Na₂S₂O₃' : '0.02–0.10 M Na₂S₂O₃ & 1.0 M HCl', detail: 'Keep total reaction volume constant across trials by adding distilled water.' },
        { id: 'kin-s1', category: 'Setup & Safety', label: isTemp ? 'Thermostatic Water Bath (25–55 °C)' : 'Same Observer Eye Angle Every Trial', detail: 'Start stopwatch the instant acid mixes with thiosulfate.' },
      ],
      procedureTable: [
        { stepNo: 1, stage: 'Set Parameter', instruction: `Choose ${isTemp ? 'temperature (°C)' : 'reactant concentration (M)'} slider setting for Trial 1.`, apparatusAndReagent: 'Control Slider', expectedObservation: 'Parameter locked before reaction start.', precaution: 'Adjust concentration/temp only while timer is stopped.' },
        { stepNo: 2, stage: 'Mix & Time', instruction: 'Start Stopwatch immediately to initiate precipitation or clock flash.', apparatusAndReagent: 'Flask + Tile + Stopwatch', expectedObservation: isClock ? 'Sudden deep blue-black flash at endpoint.' : 'Colloidal sulfur obscures black cross.', precaution: 'Swirl flask uniformly once after mixing.' },
        { stepNo: 3, stage: 'Multi-Trial Comparison', instruction: 'Repeat across 3–4 settings to verify Rate (1/t) proportionality.', apparatusAndReagent: 'Kinetics Trial Table', expectedObservation: isTemp ? 'Rate roughly doubles every +10 °C.' : 'Higher [reactant] shortens time t inversely.', precaution: 'Log each trial before clearing bench.' },
      ],
      completionCriteria: 'Complete at least 3 timed trials at different settings and verify Rate = 1/t trend.',
      precautions: ['Wash sulfur deposit off flask thoroughly with soap brush after trials.', 'Avoid inhaling faint SO₂ fumes.'],
    };
  }

  if (module === 'thermo') {
    const isDiss = presetKey === 'thermo-diss';
    return {
      key: `thermo:${presetKey}`,
      title: activeLab?.title || 'Polystyrene Cup Calorimetry',
      equation: activeLab?.equation || 'q = m · c · ΔT   |   ΔH = −q / n',
      prerequisites: [
        { id: 'thm-g1', category: 'Glassware & Apparatus', label: 'Insulated Polystyrene Calorimeter, Lid & 0.1 °C Thermometer', detail: 'Minimize heat loss to surroundings with tight insulated lid.' },
        { id: 'thm-r1', category: 'Reagents & Chemicals', label: isDiss ? 'Dry KNO₃(s) or CuSO₄(s) + 100 mL Water' : '1.0 M HCl + 1.0 M NaOH (50 mL each)', detail: 'Equilibrate starting solutions to room temperature (25.0 °C).' },
        { id: 'thm-s1', category: 'Setup & Safety', label: 'Continuous Gentle Stirring & Record Peak/Min Temperature', detail: 'Read ΔT immediately once thermometer stabilizes.' },
      ],
      procedureTable: [
        { stepNo: 1, stage: 'Record Baseline T₁', instruction: 'Verify initial calorimeter temperature T₁ ≈ 25.0 °C before mixing.', apparatusAndReagent: 'Calorimeter + Thermometer', expectedObservation: 'Stable T₁ reading on display.', precaution: 'Ensure bulb does not touch beaker bottom.' },
        { stepNo: 2, stage: 'Mix Reactants', instruction: isDiss ? 'Select solute & mass, then Dissolve Solid in calorimeter.' : 'Combine Acid & Base volumes cleanly inside insulated cup.', apparatusAndReagent: 'Calorimeter Lid + Stirrer', expectedObservation: 'Exothermic temperature rise (+ΔT) or Endothermic drop (−ΔT).', precaution: 'Close lid immediately to trap enthalpy.' },
        { stepNo: 3, stage: 'Compute ΔH', instruction: 'Record final T₂, calculate q = m·c·ΔT, and compute molar ΔH (kJ/mol).', apparatusAndReagent: 'Enthalpy Readout', expectedObservation: 'Verified molar enthalpy in kJ/mol.', precaution: 'Check negative sign for exothermic reactions.' },
      ],
      completionCriteria: 'Measure T₁ and T₂ after mixing and compute molar ΔH in kJ/mol.',
      precautions: ['Do not let thermometer touch hard glass while stirring.', 'Always distinguish q_solution from ΔH_reaction sign.'],
    };
  }

  if (module === 'electrochem') {
    return {
      key: 'electrochem',
      title: activeLab?.title || 'Daniell Cell EMF & Nernst Equation',
      equation: 'Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)   |   E_cell = 1.10 V − (0.0591/2) log([Zn²⁺]/[Cu²⁺])',
      prerequisites: [
        { id: 'el-g1', category: 'Glassware & Apparatus', label: 'Zn & Cu Electrodes, Two Half-Cell Beakers, KCl Salt Bridge & High-Impedance Voltmeter', detail: 'Sandpaper metal strips bright oxide-free before dipping.' },
        { id: 'el-r1', category: 'Reagents & Chemicals', label: 'Aqueous ZnSO₄ (0.01–2.0 M) & CuSO₄ (0.01–2.0 M) + KCl Agar Bridge', detail: 'Keep salt bridge ends fully submerged in both half-cells.' },
        { id: 'el-s1', category: 'Setup & Safety', label: 'Connect Zinc Anode (−) to Black COM & Copper Cathode (+) to Red V', detail: 'Positive voltmeter reading confirms spontaneous electron flow Zn → Cu.' },
      ],
      procedureTable: [
        { stepNo: 1, stage: 'Prepare Half-Cells', instruction: 'Set [Zn²⁺] and [Cu²⁺] molarities for both half-cells at 298 K.', apparatusAndReagent: 'Zn|ZnSO₄ & Cu|CuSO₄ Half-Cells', expectedObservation: 'Voltmeter reads open-circuit EMF near 1.100 V at 1 M.', precaution: 'Ensure salt bridge contains concentrated KCl so liquid junction potential stays ~0.' },
        { stepNo: 2, stage: 'Close Circuit & Observe Flow', instruction: 'Verify electron path (Zn anode oxidation → Cu cathode reduction) and ion migration.', apparatusAndReagent: 'Digital Voltmeter + Salt Bridge', expectedObservation: 'E_cell rises when [Cu²⁺] increases or [Zn²⁺] decreases per Nernst equation.', precaution: 'Do not short-circuit the cell.' },
      ],
      completionCriteria: 'Test at least 2 concentration ratios and observe Nernst voltage shift.',
      precautions: ['Polish Zn & Cu electrodes clean of oxide coats.', 'Keep KCl salt bridge ends submerged at all times.'],
    };
  }

  if (module === 'equilibrium') {
    const isCobalt = presetKey === 'eq-cobalt';
    return {
      key: `eq:${presetKey}`,
      title: activeLab?.title || (isCobalt ? 'Cobalt(II) Chloride Equilibrium' : 'Fe³⁺ + SCN⁻ Equilibrium'),
      equation: isCobalt
        ? '[Co(H₂O)₆]²⁺(pink) + 4Cl⁻ + Heat ⇌ [CoCl₄]²⁻(blue) + 6H₂O'
        : 'Fe³⁺(yellow) + SCN⁻ ⇌ [Fe(SCN)]²⁺(blood-red)',
      prerequisites: [
        { id: 'eq-g1', category: 'Glassware & Apparatus', label: '4 Clean Boiling Tubes + Ice & Hot Water Baths (if temperature stressed)', detail: 'Keep Tube 1 untouched as a color-comparison control.' },
        { id: 'eq-r1', category: 'Reagents & Chemicals', label: isCobalt ? 'CoCl₂(aq), Conc. HCl (Cl⁻), H₂O' : '0.002 M FeCl₃, 0.002 M KSCN, Oxalic Acid (C₂O₄²⁻ chelator)', detail: 'Use dilute solutions so deep red/blue remains translucent.' },
        { id: 'eq-s1', category: 'Setup & Safety', label: 'Change One Variable at a Time (Le Chatelier Control)', detail: 'Reset equilibrium or watch direction shift cleanly per stress.' },
      ],
      procedureTable: [
        { stepNo: 1, stage: 'Baseline Equilibrium', instruction: 'Inspect initial equilibrium color intensity.', apparatusAndReagent: 'Equilibrium Tube', expectedObservation: isCobalt ? 'Balanced violet-pink/blue tint.' : 'Moderate orange-red [Fe(SCN)]²⁺.', precaution: 'Compare against control.' },
        { stepNo: 2, stage: 'Apply Concentration / Thermal Stress', instruction: isCobalt ? 'Add Cl⁻ / Water or switch Ice vs Hot Water bath.' : 'Add Fe³⁺, SCN⁻, or complexing Oxalate/Water.', apparatusAndReagent: 'Stress Control Buttons', expectedObservation: 'Color shifts instantly opposite to applied stress per Le Chatelier.', precaution: 'Wait until color stabilizes before applying next stress.' },
      ],
      completionCriteria: 'Demonstrate both forward shift and reverse shift using stress controls.',
      precautions: ['Always keep one reference tube at equilibrium for optical comparison.'],
    };
  }

  if (module === 'chromatography') {
    return {
      key: 'chromatography',
      title: activeLab?.title || 'Paper Chromatography & Rf Values',
      equation: 'Rf = Distance travelled by Pigment Band / Distance travelled by Solvent Front',
      prerequisites: [
        { id: 'chr-g1', category: 'Glassware & Apparatus', label: 'Whatman No. 1 Filter Paper Strip, Pencil Ruler & Sealed Jar', detail: 'Always draw baseline 2 cm up using graphite PENCIL — never pen ink!' },
        { id: 'chr-r1', category: 'Reagents & Chemicals', label: 'Pigment Extract Spot (Chlorophyll / Ink) & Mobile Phase Solvent', detail: 'Spot tiny concentrated dot, dry completely, keep spot ABOVE solvent surface.' },
        { id: 'chr-s1', category: 'Setup & Safety', label: 'Cover Chamber to Saturate Vapor', detail: 'Prevents solvent evaporation off paper strip.' },
      ],
      procedureTable: [
        { stepNo: 1, stage: 'Spot & Hang Strip', instruction: 'Select Leaf Pigment or Ink Dye and start chamber development.', apparatusAndReagent: 'Chromatography Strip + Solvent Jar', expectedObservation: 'Solvent rises smoothly by capillary action.', precaution: 'Ensure origin line stays above solvent level.' },
        { stepNo: 2, stage: 'Measure Rf Values', instruction: 'Let solvent front reach top line, read distances & verify Rf = d_pigment / d_solvent.', apparatusAndReagent: 'Centimeter Scale Readout', expectedObservation: 'Distinct bands separated with 0 < Rf < 1.', precaution: 'Mark solvent front line immediately before strip dries.' },
      ],
      completionCriteria: 'Develop solvent front to completion and record Rf values for all separated bands.',
      precautions: ['Draw baseline exclusively in pencil (graphite is solvent-insoluble).', 'Stop run before solvent front touches the top paper edge.'],
    };
  }

  if (module === 'organic') {
    return {
      key: 'organic',
      title: activeLab?.title || 'Organic Functional Group Identification',
      equation: 'Systematic Qualitative Detection: Unsaturation · -OH · Phenol · -CHO · >C=O · -COOH · -NH₂',
      prerequisites: [
        { id: 'org-g1', category: 'Glassware & Apparatus', label: 'Clean Dry Ignition/Test Tubes, Water Bath (Tollens’) & Ice Bath (Azo Dye)', detail: 'Clean grease-free glassware is essential for Tollens’ silver mirror!' },
        { id: 'org-r1', category: 'Reagents & Chemicals', label: 'Br₂/H₂O, Dry Na Metal, Neutral FeCl₃, 2,4-DNP, Fresh Tollens’, NaHCO₃, NaNO₂/HCl + β-Naphthol', detail: 'Never add Na metal to wet solvent.' },
        { id: 'org-s1', category: 'Setup & Safety', label: 'Warm Gently in Water Bath — Never Direct Flame for Alcohols/Tollens’', detail: 'Wash out ammoniacal AgNO₃ residues promptly after Tollens’ test.' },
      ],
      procedureTable: [
        { stepNo: 1, stage: 'Unsaturation & Active -OH', instruction: 'Test sample with Bromine Water and dry Sodium metal (if dry).', apparatusAndReagent: 'Br₂/H₂O & Na metal', expectedObservation: 'Br₂ decolorizes (C=C / Phenol); Na evolves H₂ (-OH / -COOH).', precaution: 'Keep water completely away from Sodium metal.' },
        { stepNo: 2, stage: 'Phenols & Carboxylic Acids', instruction: 'Add Neutral FeCl₃ for violet phenol complex, and aq. NaHCO₃ for -COOH CO₂ fizz.', apparatusAndReagent: 'FeCl₃(aq) & NaHCO₃(aq)', expectedObservation: 'Violet color = Phenol; brisk CO₂ bubbles = -COOH.', precaution: 'Distinguish phenol (no NaHCO₃ fizz) from carboxylic acid.' },
        { stepNo: 3, stage: 'Carbonyls & Primary Amines', instruction: 'Run 2,4-DNP (orange ppt), warm Tollens’ (silver mirror for -CHO), and chilled Azo dye test (-NH₂).', apparatusAndReagent: '2,4-DNP, Tollens’, NaNO₂+β-Naphthol', expectedObservation: 'Silver mirror separates Aldehyde from Ketone; Scarlet dye confirms Ar-NH₂.', precaution: 'Keep diazonium mixture ice-cold (0–5 °C).' },
      ],
      completionCriteria: 'Confirm positive functional group using confirmatory reagent (and test unknown sample if enabled).',
      precautions: ['Wash away Tollens’ mixture with excess water after observation.', 'Never heat volatile ethanol near an open flame.'],
    };
  }

  // Open Stoichiometry Bench / ChemTools
  return {
    key: `stoich:${presetKey}`,
    title: activeLab?.title || 'Open Quantitative Stoichiometry & Solution Bench',
    equation: activeLab?.equation || 'M₁V₁ = M₂V₂  |  n = m / M  |  pH = −log₁₀[H⁺]  |  Limiting Reagent Balance',
    prerequisites: [
      { id: 'st-g1', category: 'Glassware & Apparatus', label: '250 mL Beaker / Conical Flask / 50 mL Burette / Cylinder / Balance', detail: 'Check vessel capacity before transferring large volumes.' },
      { id: 'st-r1', category: 'Reagents & Chemicals', label: 'Aqueous Standards (HCl, NaOH, AgNO₃, BaCl₂, CuSO₄, Pb(NO₃)₂, KI), Solids (Zn, Mg, KHP) & Indicators', detail: 'Select required solution/solid from the Stockroom tab and target vessel.' },
      { id: 'st-s1', category: 'Setup & Safety', label: 'Verify Initial Temperature (25.0 °C) & Add Indicator Before Titration', detail: 'Pour drop-by-drop when testing neutralization or precipitation stoichiometry.' },
    ],
    procedureTable: [
      { stepNo: 1, stage: 'Select Vessels & Dispense', instruction: 'Add glassware (beaker/flask/burette), select target vessel, and dispense known mL or grams.', apparatusAndReagent: 'Stockroom Reagents + Vessels', expectedObservation: 'Exact moles, total volume (mL), pH, and mass (g) update in real time.', precaution: 'Do not exceed vessel mL capacity.' },
      { stepNo: 2, stage: 'Mix / Pour Reactants', instruction: 'Use the Transfer / Pour panel (1 mL, 5 mL, 25 mL, or 0.1 mL Dropwise) to combine reactants.', apparatusAndReagent: 'Pour Transfer Controls', expectedObservation: 'Live precipitation solids (AgCl, PbI₂, BaSO₄), gas evolution (H₂, CO₂), or ΔH temperature shift.', precaution: 'Add acid-base indicator before reaching equivalence point.' },
      { stepNo: 3, stage: 'Verify Quantitative Target', instruction: 'Check pH, precipitate mass, or challenge answer once reaction finishes.', apparatusAndReagent: 'Vessel Composition Readout', expectedObservation: 'All limiting reagents consumed cleanly; final mass/molarity verified.', precaution: 'Keep track of cumulative burette volume delivered.' },
    ],
    completionCriteria: 'Dispense reactants, combine solutions/solids, and inspect final stoichiometry & equilibrium metrics.',
    precautions: [
      'Add phenolphthalein/bromothymol blue into the receiving flask before acid-base transfers.',
      'Rinse or Empty Vessel cleanly before starting a fresh dilution.',
    ],
  };
}

export function getLabGuidancePack(snapshot: LiveLabStateSnapshot): LabGuidancePack {
  const { activeModule, activeLab, activePresetKey } = snapshot;

  if (activeModule === 'titration') {
    const key = activeLab?.engineKind === 'titration' ? activeLab.presetKey : activePresetKey;
    return buildTitrationPack(key, activeLab);
  }
  if (activeModule === 'salts') {
    return buildSaltsPack(activePresetKey, activeLab);
  }
  if (activeModule === 'flame') {
    return buildFlamePack(snapshot.flameSaltName || 'Metal Salt', activeLab);
  }
  if (activeModule === 'ph') {
    return buildPhPack(activeLab);
  }
  if (activeModule === 'reaction_tube') {
    const rtKey = activeLab?.engineKind === 'reaction_tube' ? activeLab.presetKey : activePresetKey;
    return buildReactionTubePack(rtKey, activeLab);
  }
  return buildModulePack(activeModule, activePresetKey, activeLab);
}

export function evaluateLiveReactionCoach(
  snapshot: LiveLabStateSnapshot,
  pack: LabGuidancePack
): LiveCoachAdvice {
  const checkedSet = new Set(snapshot.checkedPrereqIds || []);
  const missingPrereqs = pack.prerequisites.filter((p) => !checkedSet.has(p.id));
  const prereqDone = pack.prerequisites.length - missingPrereqs.length;
  const prereqTotal = pack.prerequisites.length;

  if (snapshot.activeModule === 'titration') {
    const added = snapshot.volumeAddedInTrial ?? 0;
    const eq = snapshot.equivalenceAddedMl ?? 12.5;
    const trials = snapshot.trialsCount ?? 0;
    const diff = added - eq;

    if (snapshot.titrationVerified) {
      return {
        stageLabel: 'Experiment Verified',
        nextAction: 'Molarity check passed! You can now Save Observations to your linked Practical Record.',
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    if (added === 0 && trials === 0 && missingPrereqs.length > 0) {
      return {
        stageLabel: 'Prerequisites Pending',
        nextAction: `Verify prerequisites first (${missingPrereqs[0].label}), then start dispensing slowly with +1.0 mL or Auto Drip.`,
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    if (diff < -2.0) {
      return {
        stageLabel: 'Bulk Addition Phase',
        nextAction: `Dispense +1.0 mL increments safely (${added.toFixed(2)} mL added so far). Slow down as you approach ${(eq - 1.5).toFixed(1)} mL.`,
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    if (diff < -0.25) {
      return {
        stageLabel: 'Approaching Endpoint',
        nextAction: `Near equivalence point! Switch strictly to +0.05 mL Dropwise until permanent endpoint color appears.`,
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    if (diff <= 0.35) {
      return {
        stageLabel: 'Endpoint Reached',
        nextAction: 'Stop dripping now and click "Record Reading" to log this titre into the Concordant Table.',
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    return {
      stageLabel: 'Endpoint Overshot',
      nextAction: `Overshot by +${diff.toFixed(2)} mL. Click "Refill / Reset Trial" and switch to 0.05 mL drops earlier.`,
      prereqDone,
      prereqTotal,
      missingPrereqs,
    };
  }

  if (snapshot.activeModule === 'salts') {
    if (snapshot.saltVerified) {
      return {
        stageLabel: 'Salt Identified',
        nextAction: 'Both Cation and Anion confirmed! Sync your observations directly to a Practical Record if needed.',
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    if (snapshot.saltReagentId === 'water') {
      return {
        stageLabel: 'Step 1: Anion Screening',
        nextAction: 'Original Solution prepared. Run Dil. H₂SO₄ (Class A) first, then Conc. H₂SO₄ (+ Heat if needed) and BaCl₂/AgNO₃.',
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    if (snapshot.saltReagentId === 'conc_h2so4' && !snapshot.saltHeated) {
      return {
        stageLabel: 'Gentle Heating Recommended',
        nextAction: 'Click "Heat Tube" while testing with Conc. H₂SO₄ to reveal sluggish brown NO₂ or pungent HCl fumes.',
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    return {
      stageLabel: 'Confirmatory Analysis',
      nextAction: 'Now run specific Cation reagents (NaOH, Nessler’s, NH₄OH, KI, or K₄[Fe(CN)₆]) and submit both radicals.',
      prereqDone,
      prereqTotal,
      missingPrereqs,
    };
  }

  if (snapshot.activeModule === 'flame') {
    if (!snapshot.burnerAirOpen) {
      return {
        stageLabel: 'Burner Prerequisite Missing',
        nextAction: 'Open the Bunsen Burner Air Hole Collar first — a yellow luminous flame hides cation emission colors.',
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    if (!snapshot.wireInFlame) {
      return {
        stageLabel: 'Ready for Flame Test',
        nextAction: 'Air hole is open (blue cone). Click "Hold Loop in Flame" to excite metal ions and inspect wavelength.',
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    return {
      stageLabel: 'Emission Active',
      nextAction: 'Note the flame hue & nm peak (toggle Blue Cobalt Glass if checking K⁺ vs Na⁺), then verify or log.',
      prereqDone,
      prereqTotal,
      missingPrereqs,
    };
  }

  if (snapshot.activeModule === 'ph') {
    if ((snapshot.phTestedCount || 0) === 0) {
      return {
        stageLabel: 'Awaiting Indicator',
        nextAction: `Dip probe into ${snapshot.phSampleLabel || 'a tube'} and click "Add Universal Indicator" plus Dip Red/Blue Litmus.`,
        prereqDone,
        prereqTotal,
        missingPrereqs,
      };
    }
    return {
      stageLabel: `${snapshot.phTestedCount} Tube(s) Tested`,
      nextAction: snapshot.phHasLitmus
        ? 'Compare across remaining tubes (HCl, Lemon, Water, NaHCO₃, NaOH) to map the full pH 1–14 spectrum.'
        : 'Also dip Blue or Red Litmus strip to cross-verify acid/base color behavior.',
      prereqDone,
      prereqTotal,
      missingPrereqs,
    };
  }

  if (missingPrereqs.length > 0) {
    return {
      stageLabel: 'Checklist Ready',
      nextAction: `Tick off prerequisites (${prereqDone}/${prereqTotal} ready) or follow Step 1 of the Procedure Table to run the reaction.`,
      prereqDone,
      prereqTotal,
      missingPrereqs,
    };
  }

  return {
    stageLabel: 'All Prerequisites Verified',
    nextAction: pack.completionCriteria,
    prereqDone,
    prereqTotal,
    missingPrereqs,
  };
}

export function answerLabAssistantQuestion(
  rawQuery: string,
  pack: LabGuidancePack,
  coach: LiveCoachAdvice
): { reply: string; openProcedureTable?: boolean; switchTab?: 'coach' | 'prereq' | 'table' } {
  const q = rawQuery.trim().toLowerCase();

  // 1. Instruction table / procedure request
  if (
    /\b(table|instruction\s*table|procedure|steps?|method|protocol|guide|how\s+to\s+(?:do|perform|start|run))\b/i.test(q)
  ) {
    return {
      openProcedureTable: true,
      switchTab: 'table',
      reply: `Opened the **Student Procedure Instruction Table** (${pack.procedureTable.length} steps) for **${pack.title}**. Check all ${pack.prerequisites.length} prerequisites first, then follow Steps 1–${pack.procedureTable.length} in order.`,
    };
  }

  // 2. Prerequisites / Glassware / Chemicals needed
  if (
    /\b(prereq|pre-?req|require|need|apparatus|glassware|chemical|reagent|material|setup|before)\b/i.test(q)
  ) {
    const lines = pack.prerequisites.map((p) => `- **${p.label}** (${p.category}): ${p.detail}`);
    return {
      switchTab: 'prereq',
      reply: `**Prerequisites for ${pack.title} (${coach.prereqDone}/${coach.prereqTotal} ready):**\n${lines.join('\n')}`,
    };
  }

  // 3. Equation / Stoichiometry / Why
  if (/\b(equation|formula|balance|reaction|why|mechanism|theory|color|colour|endpoint|equivalence)\b/i.test(q)) {
    return {
      reply: `**Balanced Reaction / Principle:** \`${pack.equation}\`\n\n**Target Completion:** ${pack.completionCriteria}\n\n**Live Guidance:** ${coach.nextAction}`,
    };
  }

  // 4. Safety / Precautions / Errors
  if (/\b(safe|precaution|overshoot|overshot|mistake|error|wrong|bubble|heat|danger)\b/i.test(q)) {
    return {
      reply: `**Key Precautions & Troubleshooting:**\n${pack.precautions.map((p) => `- ${p}`).join('\n')}`,
    };
  }

  // 5. Fallback contextual reaction help
  return {
    reply: `**${coach.stageLabel}:** ${coach.nextAction}\n\n**Equation:** \`${pack.equation}\`\n*Tip: Ask for **"procedure table"** or **"prerequisites"** anytime.*`,
  };
}

export function findCbseLabById(labId?: string): CbseLabDef | undefined {
  if (!labId) return undefined;
  return CBSE_46_LABS.find((l) => l.id === labId);
}

export function getPhPresetListSize(): number {
  return PH_BENCH_SAMPLES.length + FLAME_SALTS.length + SALT_REAGENTS.length;
}
