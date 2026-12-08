export type BodySystemId =
  | 'integumentary'
  | 'skeletal'
  | 'articular'
  | 'muscular'
  | 'cardiovascular'
  | 'respiratory'
  | 'nervous'
  | 'digestive'
  | 'urinary'
  | 'endocrine'
  | 'lymphatic';

export interface BodySystemInfo {
  id: BodySystemId;
  name: string;
  shortName: string;
  code: string;
  fmaRoot: string;
  color: string;
  summary: string;
  defaultLayerOrder: number;
  keyFacts: Array<{ label: string; value: string }>;
}

export interface OrganMetric {
  label: string;
  value: string;
}

export interface OrganSpec {
  id: string;
  tag: string;
  fmaId: string;
  name: string;
  latinName: string;
  systemId: BodySystemId;
  region:
    | 'Head & Neck'
    | 'Thorax'
    | 'Abdomen'
    | 'Pelvis'
    | 'Upper Limb'
    | 'Lower Limb'
    | 'Axial Axis';
  color: string;
  explode: [number, number, number];
  summary: string;
  metrics: OrganMetric[];
  functions: string[];
  pathwaySteps: string[];
  bloodSupply: string;
  innervation: string;
  clinicalNotes: string;
  quizPrompt: string;
  quizHint: string;
}

export interface AtlasPreset {
  id: string;
  label: string;
  description: string;
  visibility: Record<BodySystemId, boolean>;
  xray?: boolean;
  explode?: number;
}

export const BODY_SYSTEMS: BodySystemInfo[] = [
  {
    id: 'integumentary',
    name: 'Integumentary & Surface',
    shortName: 'Surface',
    code: 'SYS-IN',
    fmaRoot: 'FMA:7163',
    color: '#9fb4c8',
    summary:
      'Cutaneous envelope (epidermis, dermis, subcutis) providing thermal regulation, barrier immunity, vitamin D synthesis, and tactile mechanoreception.',
    defaultLayerOrder: 0,
    keyFacts: [
      { label: 'Surface Area', value: '1.6–2.0 m²' },
      { label: 'Layers', value: 'Epidermis · Dermis' },
      { label: 'Mass Share', value: '~15% body weight' },
      { label: 'Sweat Glands', value: '2–4 million' },
    ],
  },
  {
    id: 'skeletal',
    name: 'Skeletal System',
    shortName: 'Skeletal',
    code: 'SYS-SK',
    fmaRoot: 'FMA:23881',
    color: '#d8d3c4',
    summary:
      'Rigid osseous framework of 206 bones providing structural support, visceral protection, mineral storage (Ca2+/PO4), and red marrow hematopoiesis.',
    defaultLayerOrder: 1,
    keyFacts: [
      { label: 'Adult Bones', value: '206' },
      { label: 'Axial Division', value: '80 bones' },
      { label: 'Appendicular', value: '126 bones' },
      { label: 'Calcium Store', value: '~99% total Ca' },
    ],
  },
  {
    id: 'articular',
    name: 'Articular & Cartilage',
    shortName: 'Joints',
    code: 'SYS-AR',
    fmaRoot: 'FMA:7490',
    color: '#93c5fd',
    summary:
      'Synovial joint capsules, hyaline articular cartilage, menisci, and fibrocartilaginous intervertebral discs absorbing compressive load and guiding low-friction motion.',
    defaultLayerOrder: 2,
    keyFacts: [
      { label: 'Friction Coeff', value: 'μ ~0.002–0.01' },
      { label: 'Major Types', value: 'Synovial · Fibrous' },
      { label: 'Matrix', value: 'Type II Collagen' },
      { label: 'Lubricant', value: 'Hyaluronic Synovia' },
    ],
  },
  {
    id: 'muscular',
    name: 'Muscular System',
    shortName: 'Muscular',
    code: 'SYS-MS',
    fmaRoot: 'FMA:32558',
    color: '#b84a45',
    summary:
      'Voluntary skeletal muscle groups generating joint torque, maintaining upright posture, stabilizing the trunk, and producing thermogenic heat via actin-myosin cross-bridges.',
    defaultLayerOrder: 3,
    keyFacts: [
      { label: 'Skeletal Muscles', value: '640+' },
      { label: 'Body Mass Share', value: '~40% adult mass' },
      { label: 'Motor Unit Fuel', value: 'ATP / Creatine-P' },
      { label: 'Resting Tone', value: 'Gamma motor loop' },
    ],
  },
  {
    id: 'cardiovascular',
    name: 'Cardiovascular System',
    shortName: 'Cardiovascular',
    code: 'SYS-CV',
    fmaRoot: 'FMA:7161',
    color: '#c92a2a',
    summary:
      'Closed double-circuit vascular network driven by the four-chambered heart, delivering oxygenated blood through systemic arteries and returning venous blood via venae cavae.',
    defaultLayerOrder: 4,
    keyFacts: [
      { label: 'Cardiac Output', value: '~5.0 L / min' },
      { label: 'Resting Rate', value: '60–100 BPM' },
      { label: 'Blood Volume', value: '4.5–5.5 L' },
      { label: 'Mean Arterial P', value: '~93 mmHg' },
    ],
  },
  {
    id: 'respiratory',
    name: 'Respiratory System',
    shortName: 'Respiratory',
    code: 'SYS-RS',
    fmaRoot: 'FMA:7158',
    color: '#d98a82',
    summary:
      'Conducting airways and alveolar gas-exchange parenchyma powered by negative-pressure expansion of the thoracic diaphragm and intercostal cage.',
    defaultLayerOrder: 5,
    keyFacts: [
      { label: 'Alveolar Area', value: '~70 m²' },
      { label: 'Tidal Volume', value: '~500 mL' },
      { label: 'Vital Capacity', value: '~4.6 L' },
      { label: 'Resting Breaths', value: '12–18 / min' },
    ],
  },
  {
    id: 'nervous',
    name: 'Nervous System',
    shortName: 'Nervous',
    code: 'SYS-NR',
    fmaRoot: 'FMA:7157',
    color: '#e5b842',
    summary:
      'Central integration (cerebrum, cerebellum, brainstem, spinal cord) paired with peripheral nerve trunks conducting rapid electrochemical action potentials.',
    defaultLayerOrder: 6,
    keyFacts: [
      { label: 'Brain Neurons', value: '~86 billion' },
      { label: 'Conduction Max', value: '120 m/s (A-alpha)' },
      { label: 'O2 Demand', value: '~20% body total' },
      { label: 'Spinal Segments', value: '31 pairs' },
    ],
  },
  {
    id: 'digestive',
    name: 'Digestive System',
    shortName: 'Digestive',
    code: 'SYS-DG',
    fmaRoot: 'FMA:7152',
    color: '#c96f44',
    summary:
      'Alimentary tract and accessory glands transforming complex macromolecules into absorbable monosaccharides, amino acids, fatty acids, water, and electrolytes.',
    defaultLayerOrder: 7,
    keyFacts: [
      { label: 'Tract Length', value: '~8.5–9 m' },
      { label: 'Gastric pH', value: '1.5 – 2.5' },
      { label: 'Portal Flow', value: '~1.1 L/min' },
      { label: 'Transit Time', value: '24–72 hours' },
    ],
  },
  {
    id: 'urinary',
    name: 'Urinary System',
    shortName: 'Urinary',
    code: 'SYS-UR',
    fmaRoot: 'FMA:7159',
    color: '#8f3f4a',
    summary:
      'Retroperitoneal renal filtration and ureterovesical drainage maintaining plasma osmolarity, acid-base balance (HCO3-/H+), arterial pressure, and nitrogenous waste clearance.',
    defaultLayerOrder: 8,
    keyFacts: [
      { label: 'Nephrons / Kidney', value: '~1 million' },
      { label: 'GFR', value: '~125 mL / min' },
      { label: 'Daily Filtrate', value: '~180 L / day' },
      { label: 'Urine Output', value: '1.2–1.8 L / day' },
    ],
  },
  {
    id: 'endocrine',
    name: 'Endocrine System',
    shortName: 'Endocrine',
    code: 'SYS-EN',
    fmaRoot: 'FMA:9668',
    color: '#d9a441',
    summary:
      'Ductless glands (pituitary, pineal, thyroid, parathyroids, adrenals) releasing systemic humoral messengers regulating metabolism, growth, electrolyte balance, and stress.',
    defaultLayerOrder: 9,
    keyFacts: [
      { label: 'Master Control', value: 'Hypothalamus-Pituitary' },
      { label: 'Thyroid Output', value: 'T4 / T3 / Calcitonin' },
      { label: 'Adrenal Zones', value: 'Cortex + Medulla' },
      { label: 'Signaling Mode', value: 'Vascular Humoral' },
    ],
  },
  {
    id: 'lymphatic',
    name: 'Lymphatic & Immune',
    shortName: 'Lymphatic',
    code: 'SYS-LY',
    fmaRoot: 'FMA:74593',
    color: '#5ca36e',
    summary:
      'Primary/secondary lymphoid organs (thymus, spleen) paired with lymphatic trunks and nodal hubs reclaiming interstitial chyle and orchestrating adaptive T/B immunity.',
    defaultLayerOrder: 10,
    keyFacts: [
      { label: 'Daily Lymph Return', value: '~2–4 L / day' },
      { label: 'Primary Hubs', value: 'Thymus · Red Marrow' },
      { label: 'Blood Filter', value: 'Splenic Red/White Pulp' },
      { label: 'Main Trunk', value: 'Thoracic Duct -> Subclavian' },
    ],
  },
];

export const ATLAS_PRESETS: AtlasPreset[] = [
  {
    id: 'visceral_core',
    label: 'Atlas Core',
    description: 'Skeleton + major internal organ systems with subtle outer shell',
    visibility: {
      integumentary: true,
      skeletal: true,
      articular: true,
      muscular: false,
      cardiovascular: true,
      respiratory: true,
      nervous: true,
      digestive: true,
      urinary: true,
      endocrine: true,
      lymphatic: true,
    },
  },
  {
    id: 'all_systems',
    label: 'All 11 Systems',
    description: 'Complete multi-layered human anatomy',
    visibility: {
      integumentary: true,
      skeletal: true,
      articular: true,
      muscular: true,
      cardiovascular: true,
      respiratory: true,
      nervous: true,
      digestive: true,
      urinary: true,
      endocrine: true,
      lymphatic: true,
    },
  },
  {
    id: 'musculoskeletal',
    label: 'Musculoskeletal',
    description: 'Bones, joints, and superficial musculature',
    visibility: {
      integumentary: false,
      skeletal: true,
      articular: true,
      muscular: true,
      cardiovascular: false,
      respiratory: false,
      nervous: false,
      digestive: false,
      urinary: false,
      endocrine: false,
      lymphatic: false,
    },
  },
  {
    id: 'cardiopulmonary',
    label: 'Cardiopulmonary',
    description: 'Heart, great vessels, airways, lungs, and thoracic cage',
    visibility: {
      integumentary: true,
      skeletal: false,
      articular: false,
      muscular: false,
      cardiovascular: true,
      respiratory: true,
      nervous: false,
      digestive: false,
      urinary: false,
      endocrine: false,
      lymphatic: false,
    },
  },
  {
    id: 'neurovascular',
    label: 'Neuro-Vascular',
    description: 'Brain, spinal cord, peripheral trunks, arteries & veins',
    visibility: {
      integumentary: true,
      skeletal: false,
      articular: false,
      muscular: false,
      cardiovascular: true,
      respiratory: false,
      nervous: true,
      digestive: false,
      urinary: false,
      endocrine: false,
      lymphatic: false,
    },
  },
  {
    id: 'viscera_only',
    label: 'Internal Viscera',
    description: 'Digestive, urinary, endocrine & lymphatic organs',
    visibility: {
      integumentary: true,
      skeletal: false,
      articular: false,
      muscular: false,
      cardiovascular: false,
      respiratory: true,
      nervous: false,
      digestive: true,
      urinary: true,
      endocrine: true,
      lymphatic: true,
    },
  },
];

export const ORGANS: OrganSpec[] = [
  // ── INTEGUMENTARY ────────────────────────────────────────────────────────────
  {
    id: 'skin_envelope',
    tag: 'IN-01',
    fmaId: 'FMA:7163',
    name: 'Cutaneous Surface Envelope',
    latinName: 'Integumentum commune',
    systemId: 'integumentary',
    region: 'Axial Axis',
    color: '#9fb4c8',
    explode: [0, 0, 0.36],
    summary:
      'Semi-translucent anatomical reference shell mapping the stratified epidermis, vascular dermis, and subcutaneous hypodermis across head, trunk, and limbs.',
    metrics: [
      { label: 'Total Area', value: '1.7–2.0 m²' },
      { label: 'Thickness', value: '0.5 mm (eyelid)–4 mm (sole)' },
      { label: 'Receptors', value: 'Meissner · Pacinian · Merkel' },
      { label: 'Pigment Cells', value: 'Basal Melanocytes' },
    ],
    functions: [
      'Physical, UV (melanin), and antimicrobial barrier shielding internal tissues.',
      'Evaporative eccrine sweating and dermal capillary shunting regulate core 37 °C.',
      'UVB photolysis converts 7-dehydrocholesterol into Vitamin D3 precursor.',
    ],
    pathwaySteps: [
      'Stratum basale stem cells divide and keratinize upward over ~28 days.',
      'Dermal papillary loops exchange heat under sympathetic vasomotor tone.',
      'Cutaneous sensory afferents encode light touch, vibration, heat, and pain.',
    ],
    bloodSupply: 'Subdermal and papillary cutaneous arterial plexuses.',
    innervation: 'Cutaneous dermatomal nerves (sympathetic cholinergic to eccrine glands).',
    clinicalNotes:
      'Toggle Surface off or use X-Ray/Ghost mode to examine deep structures without outer distortion.',
    quizPrompt: 'Select the translucent outer body surface envelope surrounding the musculoskeletal frame.',
    quizHint: 'If disabled, toggle Integumentary / Surface on or tap the outer rim.',
  },

  // ── NERVOUS ──────────────────────────────────────────────────────────────────
  {
    id: 'cerebrum',
    tag: 'NR-01',
    fmaId: 'FMA:61817',
    name: 'Cerebrum (Cortical Hemispheres)',
    latinName: 'Telencephalon',
    systemId: 'nervous',
    region: 'Head & Neck',
    color: '#e5b842',
    explode: [0, 0.25, 0.08],
    summary:
      'Largest division of the human brain folded into cortical gyri and sulci across frontal, parietal, temporal, and occipital lobes connected by the corpus callosum.',
    metrics: [
      { label: 'Mass', value: '1,250–1,400 g' },
      { label: 'Cortex Layers', value: '6 neocortical layers' },
      { label: 'CSF Volume', value: '~150 mL total CNS' },
      { label: 'Blood Flow', value: '~750 mL / min' },
    ],
    functions: [
      'Executive cognition, working memory, and voluntary motor command (precentral gyrus).',
      'Somatosensory integration, visual decoding, and auditory language comprehension.',
      'Interhemispheric integration across ~200 million corpus callosum axons.',
    ],
    pathwaySteps: [
      'Thalamic relay nuclei project sensory afferents to primary cortical gyri.',
      'Association cortices synthesize spatial, episodic memory, and linguistic context.',
      'Corticospinal pyramidal tract descends via internal capsule to brainstem and cord.',
    ],
    bloodSupply: 'Circle of Willis — Anterior, Middle, and Posterior Cerebral Arteries.',
    innervation: 'Intrinsic CNS cortico-subcortical circuits; dura sensory via CN V.',
    clinicalNotes:
      'Middle cerebral artery territory strokes classically affect contralateral face/arm motor control and language.',
    quizPrompt: 'Tap the folded upper brain hemispheres responsible for cognition, vision, and voluntary motion.',
    quizHint: 'Located inside the upper cranial vault at the very top of the nervous system.',
  },
  {
    id: 'cerebellum',
    tag: 'NR-02',
    fmaId: 'FMA:67944',
    name: 'Cerebellum & Brainstem',
    latinName: 'Cerebellum · Truncus encephali',
    systemId: 'nervous',
    region: 'Head & Neck',
    color: '#d49f35',
    explode: [0, 0.1, -0.22],
    summary:
      'Posterior cranial fossa motor coordinator paired with midbrain, pons, and medulla oblongata regulating balance, eye tracking, and cardiorespiratory rhythms.',
    metrics: [
      { label: 'Neuron Share', value: '>50% of brain neurons' },
      { label: 'Purkinje Output', value: 'GABAergic deep nuclei' },
      { label: 'Brainstem Zones', value: 'Midbrain · Pons · Medulla' },
      { label: 'Cranial Nuclei', value: 'CN III – XII' },
    ],
    functions: [
      'Real-time error correction for smooth balance, gait synergy, and limb coordination.',
      'Medullary centers sustain automatic respiration, heart rate, and blood pressure.',
      'Reticular activating system regulates sleep-wake arousal.',
    ],
    pathwaySteps: [
      'Spinocerebellar proprioceptive tracts report continuous joint angle & stretch.',
      'Cerebellar cortex compares motor efference copy against incoming sensory feedback.',
      'Dentate & interposed nuclei refine descending motor pathways smoothly.',
    ],
    bloodSupply: 'Vertebrobasilar system (SCA, AICA, PICA).',
    innervation: 'Cranial nerve nuclei III–XII and ascending reticular tracts.',
    clinicalNotes:
      'Cerebellar dysfunction causes ipsilateral intention tremor, past-pointing (dysmetria), and ataxia.',
    quizPrompt: 'Locate the posterior-inferior brain structure coordinating balance and cardiorespiratory vitals.',
    quizHint: 'Look below the occipital cerebrum at the rear base of the skull.',
  },
  {
    id: 'spinal_cord',
    tag: 'NR-03',
    fmaId: 'FMA:7647',
    name: 'Spinal Cord & Cauda Equina',
    latinName: 'Medulla spinalis · Cauda equina',
    systemId: 'nervous',
    region: 'Axial Axis',
    color: '#e6c24f',
    explode: [0, 0, -0.28],
    summary:
      'Cylindrical central neural conduit stretching from foramen magnum to L1–L2 conus medullaris, continuing inferiorly as cauda equina nerve roots.',
    metrics: [
      { label: 'Cord Length', value: '42–45 cm' },
      { label: 'Segments', value: '8C · 12T · 5L · 5S · 1Co' },
      { label: 'Conus Termination', value: 'L1–L2 Vertebra' },
      { label: 'Dorsal vs Ventral', value: 'Sensory / Motor roots' },
    ],
    functions: [
      'Ascending dorsal column & spinothalamic pathways relay discriminative touch, pain, and temperature.',
      'Descending corticospinal fibers synapse on anterior horn alpha motor neurons.',
      'Executes rapid segmental monosynaptic stretch & polysynaptic withdrawal reflexes.',
    ],
    pathwaySteps: [
      'Dorsal root ganglion conveys peripheral afferents into spinal dorsal horn.',
      'Interneurons relay reflex arcs or ascend contralateral/ipsilateral white funiculi.',
      'Ventral motor rootlets exit intervertebral foramina toward skeletal muscle.',
    ],
    bloodSupply: 'Anterior spinal artery + paired posterior spinal arteries + Artery of Adamkiewicz.',
    innervation: '31 paired mixed spinal nerves encased in pia, arachnoid, and dura mater.',
    clinicalNotes:
      'Lumbar puncture is safely performed at L3–L4 or L4–L5 below the conus medullaris.',
    quizPrompt: 'Identify the central golden vertical neural cord running down inside the vertebral canal.',
    quizHint: 'Run behind the sternum and heart along the spine axis.',
  },
  {
    id: 'peripheral_nerves',
    tag: 'NR-04',
    fmaId: 'FMA:65132',
    name: 'Brachial, Vagus & Sciatic Trunks',
    latinName: 'Plexus brachialis · N. ischiadicus',
    systemId: 'nervous',
    region: 'Upper Limb',
    color: '#ebd06b',
    explode: [0.22, -0.02, -0.1],
    summary:
      'Myelinated peripheral nerve plexuses distributing motor and cutaneous innervation down the upper arms (median/ulnar/radial), thorax (vagus), and legs (sciatic/femoral).',
    metrics: [
      { label: 'Largest Nerve', value: 'Sciatic (~2 cm wide)' },
      { label: 'Brachial Roots', value: 'C5 – T1 rami' },
      { label: 'Lumbosacral', value: 'L4 – S3 (Sciatic)' },
      { label: 'Schwann Myelin', value: 'Saltatory conduction' },
    ],
    functions: [
      'Median, ulnar, and radial trunks coordinate grip strength, wrist extension, and finger dexterity.',
      'Femoral & sciatic nerves drive hip extension, knee stability, and ankle plantar/dorsiflexion.',
      'Vagus (CN X) carries ~75% of all parasympathetic visceral fibers.',
    ],
    pathwaySteps: [
      'Anterior rami reorganize through roots -> trunks -> divisions -> cords -> terminal branches.',
      'Action potentials leap across Nodes of Ranvier up to 120 m/s.',
      'Neuromuscular junctions release acetylcholine onto nicotinic receptors.',
    ],
    bloodSupply: 'Segmental vasa nervorum along epineurial sheaths.',
    innervation: 'Somatic efferent/afferent axons + postganglionic sympathetic fibers.',
    clinicalNotes:
      'Carpal tunnel compression injures the median nerve; L4–S1 disc herniation irritates sciatic roots.',
    quizPrompt: 'Select the branching yellow peripheral nerve trunks extending down the arms and legs.',
    quizHint: 'Trace the golden nerves branching laterally from neck and pelvis into the limbs.',
  },

  // ── CARDIOVASCULAR ───────────────────────────────────────────────────────────
  {
    id: 'heart',
    tag: 'CV-01',
    fmaId: 'FMA:7088',
    name: 'Heart (Four Chambers)',
    latinName: 'Cor',
    systemId: 'cardiovascular',
    region: 'Thorax',
    color: '#c92a2a',
    explode: [0, 0.04, 0.3],
    summary:
      'Conical fibromuscular four-chamber pump in the middle mediastinum angled leftward toward the 5th intercostal apex, driving synchronized pulmonary and systemic perfusion.',
    metrics: [
      { label: 'Stroke Volume', value: '~70 mL / beat' },
      { label: 'Ejection Fraction', value: '55%–70%' },
      { label: 'LV Wall', value: '10–12 mm myocardium' },
      { label: 'Mass', value: '250–350 g' },
    ],
    functions: [
      'Right atrium & ventricle propel deoxygenated blood into low-pressure pulmonary circuit (25/8 mmHg).',
      'Left atrium & ventricle eject oxygenated blood at ~120/80 mmHg across systemic arteries.',
      'Intrinsic pacemaker (SA node -> AV node -> His-Purkinje) enforces atrioventricular delay.',
    ],
    pathwaySteps: [
      'SVC & IVC empty into Right Atrium -> tricuspid valve -> Right Ventricle.',
      'Pulmonary valve opens into pulmonary trunk -> alveolar capillaries -> pulmonary veins.',
      'Left Atrium -> bicuspid (mitral) valve -> Left Ventricle -> aortic valve -> Aorta.',
    ],
    bloodSupply: 'Left Main (LAD + LCx) and Right Coronary Arteries filling during diastole.',
    innervation: 'Cardiac autonomic plexus (T1–T4 sympathetic beta-1 & Vagus CN X M2).',
    clinicalNotes:
      'Apex impulse is palpable anteriorly at left 5th intercostal space midclavicular line.',
    quizPrompt: 'Select the four-chambered muscular pump positioned between the lungs slightly left of midline.',
    quizHint: 'Visibly beats in the middle chest when Physiology Motion is enabled.',
  },
  {
    id: 'aorta_arteries',
    tag: 'CV-02',
    fmaId: 'FMA:3734',
    name: 'Aorta & Systemic Arteries',
    latinName: 'Aorta · Arteriae',
    systemId: 'cardiovascular',
    region: 'Axial Axis',
    color: '#df3737',
    explode: [-0.09, 0.04, 0.16],
    summary:
      'Thick-walled elastic Windkessel trunk arching over the left hilum and descending anteriorly along the spine to supply cranial, visceral, and appendicular arteries.',
    metrics: [
      { label: 'Root Diameter', value: '2.5–3.2 cm' },
      { label: 'Peak Velocity', value: '1.0–1.3 m/s' },
      { label: 'Bifurcation', value: 'L4 Vertebra' },
      { label: 'Normal Pressure', value: '120 / 80 mmHg' },
    ],
    functions: [
      'Tunica media elastin stretches during systole and recoils in diastole to smooth flow.',
      'Delivers oxygen & glucose across carotid, subclavian, celiac, mesenteric, renal, and iliac trunks.',
      'Aortic arch & carotid baroreceptors stabilize beat-to-beat arterial pressure.',
    ],
    pathwaySteps: [
      'Ascending aorta issues left & right coronary ostia immediately above aortic cusps.',
      'Aortic arch branches brachiocephalic, left common carotid, and left subclavian arteries.',
      'Abdominal aorta bifurcates at L4 into common iliac -> external/internal iliac -> femoral arteries.',
    ],
    bloodSupply: 'Adventitial vasa vasorum + luminal endothelial diffusion.',
    innervation: 'Sympathetic alpha-1 arteriolar vasoconstrictor tone.',
    clinicalNotes:
      'Coarctation near ligamentum arteriosum raises upper-limb pressure while lowering femoral pulses.',
    quizPrompt: 'Tap the bright crimson systemic arterial tree arching from the top of the heart.',
    quizHint: 'Follow the thick red vessel curving upward and running down toward the thighs.',
  },
  {
    id: 'vena_cava_veins',
    tag: 'CV-03',
    fmaId: 'FMA:4720',
    name: 'Venae Cavae & Deep Veins',
    latinName: 'Vena cava superior et inferior',
    systemId: 'cardiovascular',
    region: 'Axial Axis',
    color: '#3469a8',
    explode: [0.1, 0.02, 0.16],
    summary:
      'High-compliance systemic venous capacitance network draining jugular, subclavian, hepatic, renal, and iliac/femoral veins back to the right atrium.',
    metrics: [
      { label: 'Blood Share', value: '~64% total blood' },
      { label: 'Central Venous P', value: '2–6 mmHg' },
      { label: 'IVC Origin', value: 'L5 Iliac Confluence' },
      { label: 'Flow Aid', value: 'Venous Valves + Calf Pump' },
    ],
    functions: [
      'Regulates ventricular preload (end-diastolic volume) via venous capacitance tone.',
      'SVC drains head, neck, thorax, and arms; IVC drains abdomen, pelvis, and lower limbs.',
      'One-way bicuspid intimal valves prevent hydrostatic venous reflux during standing.',
    ],
    pathwaySteps: [
      'Deep extremity venules merge into femoral, brachial, and subclavian veins.',
      'Bilateral brachiocephalic veins unite to form Superior Vena Cava.',
      'Thoracic negative inspiratory suction draws caval blood smoothly into Right Atrium.',
    ],
    bloodSupply: 'Low-pressure luminal blood + vasa vasorum in outer caval walls.',
    innervation: 'Sympathetic alpha-adrenergic venoconstriction.',
    clinicalNotes:
      'Deep vein thrombosis most frequently originates in soleal/femoral calf veins under stasis.',
    quizPrompt: 'Find the blue venous trunks draining upper and lower limbs back into the right atrium.',
    quizHint: 'Look for the blue vessels paired alongside the red aorta.',
  },
  {
    id: 'pulmonary_vessels',
    tag: 'CV-04',
    fmaId: 'FMA:8615',
    name: 'Pulmonary Trunk & Veins',
    latinName: 'Truncus pulmonalis · Venae pulmonales',
    systemId: 'cardiovascular',
    region: 'Thorax',
    color: '#5a7fc2',
    explode: [0, 0.07, 0.24],
    summary:
      'Low-resistance pulmonary vascular loop conveying deoxygenated blood from right ventricle to alveolar membranes and returning oxygen-rich blood via 4 pulmonary veins.',
    metrics: [
      { label: 'Pulm Artery P', value: '25 / 8 mmHg' },
      { label: 'Resistance', value: '~1/10th Systemic' },
      { label: 'Return Vessels', value: '4 Pulmonary Veins' },
      { label: 'Capillary Transit', value: '~0.75 sec at rest' },
    ],
    functions: [
      'Pulmonary arteries carry low-O2 venous blood rightward/leftward into lung hila.',
      'Hypoxic pulmonary vasoconstriction shunts flow away from poorly ventilated alveoli.',
      'Four pulmonary veins carry freshly oxygenated blood directly to the Left Atrium.',
    ],
    pathwaySteps: [
      'Right ventricle ejects across pulmonary valve into short pulmonary trunk.',
      'Trunk bifurcates under aortic arch into left and right pulmonary arteries.',
      'Superior and inferior pulmonary veins exit each hilum into posterior Left Atrium.',
    ],
    bloodSupply: 'Direct mixed venous & arterial pulmonary perfusate.',
    innervation: 'Autonomic pulmonary plexus (mild modulation relative to local PO2).',
    clinicalNotes:
      'Unlike systemic arteries, pulmonary arteries constrict—rather than dilate—in response to local hypoxia.',
    quizPrompt: 'Select the pulmonary vascular trunk emerging from the heart and branching into both lung hila.',
    quizHint: 'Look directly above the heart where blue-violet trunks split left and right toward the lungs.',
  },

  // ── RESPIRATORY ──────────────────────────────────────────────────────────────
  {
    id: 'nasal_pharynx',
    tag: 'RS-01',
    fmaId: 'FMA:46472',
    name: 'Nasal Cavity & Pharynx',
    latinName: 'Cavitas nasi · Pharynx',
    systemId: 'respiratory',
    region: 'Head & Neck',
    color: '#d99a98',
    explode: [0, 0.19, 0.28],
    summary:
      'Upper conducting airway conditioning inspired air across vascularized nasal conchae (turbinates) and muscular naso/oro/laryngopharynx shared with deglutition.',
    metrics: [
      { label: 'Air Warming', value: 'To ~37 °C & 100% RH' },
      { label: 'Divisions', value: 'Naso · Oro · Laryngo' },
      { label: 'Epiglottis', value: 'Elastic airway flap' },
      { label: 'Olfaction', value: 'Cribriform CN I roof' },
    ],
    functions: [
      'Nasal turbinates create turbulent airflow to humidify, warm, and filter particles >10 µm.',
      'Eustachian tube opens into nasopharynx to equalize middle-ear pressure.',
      'Epiglottis tilts posteriorly over laryngeal inlet during swallowing.',
    ],
    pathwaySteps: [
      'Inspired air sweeps past superior, middle, and inferior nasal conchae.',
      'Air descends behind soft palate through oropharynx past Waldeyer tonsillar ring.',
      'Laryngopharynx funnels air anteriorly into glottic larynx.',
    ],
    bloodSupply: 'Sphenopalatine, anterior/posterior ethmoidal, and ascending pharyngeal arteries.',
    innervation: 'CN I (smell), CN V (nasal sensation), CN IX & CN X (pharyngeal reflex).',
    clinicalNotes:
      'Kiesselbach plexus on the anterior nasal septum is the most common source of epistaxis.',
    quizPrompt: 'Tap the upper nasal-throat airway cavity positioned inside the face behind the nose.',
    quizHint: 'Look in the head/neck just above the windpipe behind the nasal bridge.',
  },
  {
    id: 'trachea_bronchi',
    tag: 'RS-02',
    fmaId: 'FMA:7394',
    name: 'Larynx, Trachea & Bronchi',
    latinName: 'Larynx · Trachea · Bronchi',
    systemId: 'respiratory',
    region: 'Thorax',
    color: '#d99890',
    explode: [0, 0.14, 0.24],
    summary:
      'Hyaline cartilage-reinforced lower conducting airway guarded by thyroid/cricoid cartilages, branching at the T4–T5 carina into primary and lobar bronchi.',
    metrics: [
      { label: 'Trachea Length', value: '10–12 cm' },
      { label: 'C-Rings', value: '16–20 hyaline hoops' },
      { label: 'Diameter', value: '1.8–2.2 cm' },
      { label: 'Dead Space', value: '~150 mL anatomic' },
    ],
    functions: [
      'C-shaped cartilage resists dynamic compression while allowing posterior esophageal expansion.',
      'Ciliated respiratory epithelium clears trapped mucus upward via mucociliary escalator.',
      'Vocal folds within larynx control pitch and cough glottic closure.',
    ],
    pathwaySteps: [
      'Air passes vocal cords and cricoid ring into vertical trachea.',
      'Bifurcates at carina into wider, more vertical Right Main Bronchus and Left Main Bronchus.',
      'Secondary lobar and tertiary segmental bronchi distribute air cleanly to alveoli.',
    ],
    bloodSupply: 'Inferior thyroid arteries (trachea) + bronchial arteries (bronchi).',
    innervation: 'Vagus CN X (recurrent/superior laryngeal & bronchoconstriction) + beta-2 dilation.',
    clinicalNotes:
      'Right main bronchus is shorter, wider, and steeper, making right-sided aspiration far more common.',
    quizPrompt: 'Select the cartilage-ringed midline windpipe splitting into right and left bronchial trees.',
    quizHint: 'Runs vertically down the front of the neck into the upper chest.',
  },
  {
    id: 'right_lung',
    tag: 'RS-03',
    fmaId: 'FMA:7309',
    name: 'Right Lung (3 Lobes)',
    latinName: 'Pulmo dexter',
    systemId: 'respiratory',
    region: 'Thorax',
    color: '#de958d',
    explode: [-0.28, 0.04, 0.15],
    summary:
      'Broad, slightly shorter three-lobed thoracic lung separated by horizontal and oblique fissures, responsible for ~55% of total alveolar gas exchange.',
    metrics: [
      { label: 'Lobes', value: 'Superior · Middle · Inferior' },
      { label: 'Segments', value: '10 Bronchopulmonary' },
      { label: 'Share of TLC', value: '~55%' },
      { label: 'Barrier', value: '~0.5 µm alveolar' },
    ],
    functions: [
      'Transfers O2 down alveolar-capillary partial pressure gradient into hemoglobin.',
      'Eliminates metabolic CO2 to keep arterial pH tightly between 7.35 and 7.45.',
      'Type II pneumocytes produce DPPC surfactant preventing end-expiratory collapse.',
    ],
    pathwaySteps: [
      'Subatmospheric intrapleural pressure draws air across alveolar ducts.',
      'Mixed venous RBCs traverse capillary sheets in ~0.75 s (~3× reserve for equilibration).',
      'Oxygenated blood exits via superior and inferior right pulmonary veins.',
    ],
    bloodSupply: 'Right pulmonary artery (gas exchange) + bronchial arteries (parenchyma).',
    innervation: 'Pulmonary autonomic plexus + intercostal/phrenic parietal pleura.',
    clinicalNotes:
      'Horizontal fissure separates right upper and middle lobes along the 4th rib anteriorly.',
    quizPrompt: 'Tap the three-lobed right lung positioned over the liver dome (viewer’s left side).',
    quizHint: 'Remember anatomical right appears on the viewer’s left side.',
  },
  {
    id: 'left_lung',
    tag: 'RS-04',
    fmaId: 'FMA:7310',
    name: 'Left Lung (2 Lobes · Cardiac Notch)',
    latinName: 'Pulmo sinister',
    systemId: 'respiratory',
    region: 'Thorax',
    color: '#d88b84',
    explode: [0.28, 0.04, 0.15],
    summary:
      'Narrower two-lobed left lung sculpted with an anterior cardiac notch and lingula to accommodate the leftward ventricular apex.',
    metrics: [
      { label: 'Lobes', value: 'Superior & Inferior' },
      { label: 'Fissure', value: 'Single Oblique' },
      { label: 'Share of TLC', value: '~45%' },
      { label: 'Special Feature', value: 'Cardiac Notch & Lingula' },
    ],
    functions: [
      'Equilibrates pulmonary capillary blood with alveolar oxygen tension.',
      'Pulmonary capillary endothelium converts Angiotensin I -> Angiotensin II via ACE.',
      'Lingular segments cushion anterior cardiac apex displacement.',
    ],
    pathwaySteps: [
      'Left main bronchus courses inferior to aortic arch into left hilum.',
      'Divides into superior (including lingula) and inferior lobar branches.',
      'Elastic parenchymal recoil drives passive quiet exhalation.',
    ],
    bloodSupply: 'Left pulmonary artery + left bronchial arteries.',
    innervation: 'Pulmonary plexus (CN X & sympathetic T2–T5).',
    clinicalNotes:
      'Tension pneumothorax shifts the trachea and mediastinum away from the collapsed pleural cavity.',
    quizPrompt: 'Tap the narrower two-lobed lung on the viewer’s right side with the anterior cardiac notch.',
    quizHint: 'Directly embraces the leftward apex of the heart.',
  },
  {
    id: 'diaphragm',
    tag: 'RS-05',
    fmaId: 'FMA:13295',
    name: 'Thoracic Diaphragm',
    latinName: 'Diaphragma',
    systemId: 'respiratory',
    region: 'Thorax',
    color: '#bd6c64',
    explode: [0, -0.06, 0.22],
    summary:
      'Domed skeletal musculotendinous partition dividing thoracic and abdominal cavities, generating ~75% of tidal inspiratory volume.',
    metrics: [
      { label: 'Quiet Excursion', value: '1–2 cm descent' },
      { label: 'Max Excursion', value: 'Up to 10 cm' },
      { label: 'Key Hiatuses', value: 'T8 IVC · T10 Esoph · T12 Aorta' },
      { label: 'Innervation', value: 'Phrenic Nerves (C3–C5)' },
    ],
    functions: [
      'Contraction flattens central tendon downward, expanding vertical thoracic volume.',
      'Elevates abdominal pressure during coughing, Valsalva, and trunk bracing.',
      'Right crus fibers encircle gastroesophageal junction as an external anti-reflux pinchcock.',
    ],
    pathwaySteps: [
      'Medullary respiratory center fires rhythmic phrenic C3–C5 impulses.',
      'Peripheral radial muscle fibers descend central tendon against abdominal compliance.',
      'Relaxation permits passive upward recoil of lungs and chest wall.',
    ],
    bloodSupply: 'Superior/inferior phrenic, pericardiacophrenic, and musculophrenic arteries.',
    innervation: 'Paired Phrenic Nerves (C3, C4, C5).',
    clinicalNotes:
      'Mnemonic for openings: "I Ate 10 Eggs At 12" (IVC at T8, Esophagus at T10, Aorta at T12).',
    quizPrompt: 'Select the curved muscular dome tucked right underneath the base of both lungs.',
    quizHint: 'Separates thorax above from the liver and stomach below.',
  },

  // ── DIGESTIVE ────────────────────────────────────────────────────────────────
  {
    id: 'esophagus',
    tag: 'DG-01',
    fmaId: 'FMA:7131',
    name: 'Esophagus',
    latinName: 'Oesophagus',
    systemId: 'digestive',
    region: 'Thorax',
    color: '#d47c5d',
    explode: [0, 0.06, 0.16],
    summary:
      'Collapsible 25 cm fibromuscular tube descending posteriorly behind the trachea through the T10 diaphragmatic hiatus to deliver food boluses to the gastric cardia.',
    metrics: [
      { label: 'Length', value: '25 cm (~C6 to T11)' },
      { label: 'Muscle Gradient', value: 'Upper Skeletal -> Lower Smooth' },
      { label: 'Transit Time', value: '6–10 seconds (solids)' },
      { label: 'Sphincters', value: 'UES & LES' },
    ],
    functions: [
      'Coordinated primary & secondary peristaltic waves propel food regardless of gravity.',
      'Lower esophageal sphincter relaxes briefly on swallow (receptive relaxation) via NO/VIP.',
      'Submucosal glands secrete protective lubricating mucin.',
    ],
    pathwaySteps: [
      'Pharyngeal swallow triggers upper esophageal sphincter relaxation at C6.',
      'Sequential muscular rings sweep bolus behind left atrium & descending trachea.',
      'High-pressure LES zone admits bolus into stomach then closes against acid reflux.',
    ],
    bloodSupply: 'Inferior thyroid, thoracic aortic esophageal branches, and left gastric artery.',
    innervation: 'Vagus nerve (CN X) & Myenteric (Auerbach) plexus.',
    clinicalNotes:
      'Three normal anatomic constrictions occur at cricopharyngeus, aortic arch/left bronchus, and LES.',
    quizPrompt: 'Tap the straight muscular swallowing tube descending behind the windpipe toward the stomach.',
    quizHint: 'Follow the salmon-colored tube running down the center chest from neck to stomach.',
  },
  {
    id: 'liver',
    tag: 'DG-02',
    fmaId: 'FMA:7197',
    name: 'Liver',
    latinName: 'Hepar',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#8e3b2e',
    explode: [-0.28, 0.02, 0.25],
    summary:
      'Largest internal solid organ occupying the right upper quadrant under the diaphragm, uniting nutrient processing, plasma protein synthesis, detoxification, and bile secretion.',
    metrics: [
      { label: 'Mass', value: '1.4–1.6 kg' },
      { label: 'Dual Blood Flow', value: '75% Portal · 25% Arterial' },
      { label: 'Bile Output', value: '600–1,000 mL / day' },
      { label: 'Functional Unit', value: 'Hexagonal Lobule (~100k)' },
    ],
    functions: [
      'Maintains blood glucose via glycogenolysis and gluconeogenesis.',
      'Synthesizes albumin, transferrin, complement, and coagulation factors.',
      'Detoxifies xenobiotics/ammonia (urea cycle) and produces lipid-emulsifying bile salts.',
    ],
    pathwaySteps: [
      'Portal triad delivers nutrient-laden venous blood + oxygenated arterial blood into sinusoids.',
      'Hepatocytes process substrates along periportal-to-pericentral metabolic zones.',
      'Kupffer macrophages clear gut-derived bacteria before blood drains via hepatic veins to IVC.',
    ],
    bloodSupply: 'Dual: Hepatic Portal Vein (75%) + Proper Hepatic Artery (25%).',
    innervation: 'Celiac plexus sympathetic fibers + hepatic vagal branches.',
    clinicalNotes:
      'Falciform ligament divides anatomical right and left lobes anteriorly.',
    quizPrompt: 'Locate the large reddish-brown wedge gland tucked beneath the right ribs.',
    quizHint: 'Occupies the upper right abdomen (viewer’s left side directly under the diaphragm).',
  },
  {
    id: 'gallbladder',
    tag: 'DG-03',
    fmaId: 'FMA:7202',
    name: 'Gallbladder & Biliary Ducts',
    latinName: 'Vesica biliaris',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#2f7842',
    explode: [-0.24, -0.02, 0.3],
    summary:
      'Pear-shaped mucosal sac nestled in the inferior cystic fossa of the liver that concentrates hepatic bile 5–10 fold and contracts under CCK after fatty meals.',
    metrics: [
      { label: 'Capacity', value: '30–50 mL' },
      { label: 'Concentration', value: '5–10× bile salts' },
      { label: 'Hormone Trigger', value: 'Cholecystokinin (CCK)' },
      { label: 'Duct Exit', value: 'Cystic -> Common Bile Duct' },
    ],
    functions: [
      'Absorbs Na+/Cl-/H2O across epithelial mucosa to concentrate stored bile.',
      'Ejects bile salts through Sphincter of Oddi to micellize dietary triglycerides.',
      'Co-operates with spiral valves of Heister inside the cystic duct.',
    ],
    pathwaySteps: [
      'Sphincter of Oddi stays closed between meals, backing hepatic bile into gallbladder.',
      'Duodenal dietary fat/amino acids trigger I-cells to release CCK.',
      'Gallbladder contracts while Sphincter of Oddi relaxes, delivering bile to 2nd duodenum.',
    ],
    bloodSupply: 'Cystic artery (usually branching from right hepatic artery in Calot triangle).',
    innervation: 'Celiac sympathetic & vagal parasympathetic fibers + humoral CCK.',
    clinicalNotes:
      'Murphy sign elicits inspiratory arrest upon palpating an inflamed gallbladder at the right costal margin.',
    quizPrompt: 'Tap the small green pear-shaped bile sac tucked beneath the underside of the liver.',
    quizHint: 'Zoom into the underside of the liver on the viewer’s left.',
  },
  {
    id: 'stomach',
    tag: 'DG-04',
    fmaId: 'FMA:7148',
    name: 'Stomach',
    latinName: 'Gaster / Ventriculus',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#cf7450',
    explode: [0.24, 0.04, 0.26],
    summary:
      'J-shaped muscular reservoir in the left upper quadrant churning ingested meals into acidic chyme via three smooth muscle layers and enzymatic pepsin/HCl.',
    metrics: [
      { label: 'Fed Volume', value: 'Up to 1.5–2.0 L' },
      { label: 'Luminal pH', value: '1.5 – 2.0' },
      { label: 'Mucosa Folds', value: 'Gastric Rugae' },
      { label: 'Gastric Emptying', value: '30–90 min (half-time)' },
    ],
    functions: [
      'Parietal cells pump H+ (HCl) and secrete Intrinsic Factor essential for B12 uptake.',
      'Chief cells release pepsinogen to initiate protein cleavage.',
      'Pyloric sphincter mechanically grinds solids to <2 mm chyme particles.',
    ],
    pathwaySteps: [
      'Vagal receptive relaxation expands gastric fundus without spike in intraluminal pressure.',
      'Antral peristaltic waves mix chyme and propel small boluses past pylorus.',
      'G-cell gastrin and ECL-cell histamine amplify parietal H+ secretion.',
    ],
    bloodSupply: 'Celiac trunk branches (left/right gastric, gastroepiploic, short gastrics).',
    innervation: 'Vagus CN X + Celiac plexus + intrinsic myenteric plexus.',
    clinicalNotes:
      'Prostaglandin-stimulated mucus and HCO3- unstirred layer prevents luminal peptic ulceration.',
    quizPrompt: 'Tap the curved J-shaped muscular digestive sac in the left upper abdomen.',
    quizHint: 'Sits on the viewer’s right side right below the diaphragm and left lung.',
  },
  {
    id: 'pancreas',
    tag: 'DG-05',
    fmaId: 'FMA:7198',
    name: 'Pancreas',
    latinName: 'Pancreas',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#cfa35a',
    explode: [0.06, -0.02, 0.14],
    summary:
      'Retroperitoneal gland spanning from duodenal C-loop head to splenic hilum tail, pairing alkaline exocrine enzymes (98%) with endocrine Islets of Langerhans (2%).',
    metrics: [
      { label: 'Length', value: '15–20 cm' },
      { label: 'Alkaline Juice', value: '1.2–1.5 L/day (pH 8)' },
      { label: 'Endocrine Cells', value: 'Alpha · Beta · Delta' },
      { label: 'Main Duct', value: 'Duct of Wirsung' },
    ],
    functions: [
      'Ductal HCO3- neutralizes gastric HCl inside duodenum to protect brush border.',
      'Acinar amylase, lipase, trypsinogen, and chymotrypsinogen digest all 3 macronutrients.',
      'Islet beta insulin & alpha glucagon maintain arterial glucose homeostasis.',
    ],
    pathwaySteps: [
      'Acidic duodenal chyme triggers secretin -> watery bicarbonate secretion.',
      'Luminal fat/peptide triggers CCK -> zymogen enzyme exocytosis activated by enterokinase.',
      'Pancreatic venous blood delivers insulin straight into the hepatic portal vein.',
    ],
    bloodSupply: 'Splenic artery + superior/inferior pancreaticoduodenal arcades.',
    innervation: 'Vagus CN X & splanchnic sympathetic fibers.',
    clinicalNotes:
      'Almost completely retroperitoneal behind the stomach except the distal tail near the spleen.',
    quizPrompt: 'Identify the elongated golden gland tucked horizontally behind the stomach.',
    quizHint: 'Use Explode or Hide Stomach to inspect the golden pancreas behind it.',
  },
  {
    id: 'small_intestine',
    tag: 'DG-06',
    fmaId: 'FMA:7200',
    name: 'Small Intestine (Duodenum · Jejunum · Ileum)',
    latinName: 'Intestinum tenue',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#d88c75',
    explode: [0, -0.06, 0.32],
    summary:
      'Six-meter coiled absorptive organ amplified ~600× in area by plicae circulares, finger-like villi, and brush-border microvilli.',
    metrics: [
      { label: 'Length', value: '6.0–6.5 m' },
      { label: 'Surface Area', value: '~30–32 m²' },
      { label: 'Absorption Share', value: '>90% dietary calories' },
      { label: 'Terminal Zone', value: 'Peyer Patches + B12' },
    ],
    functions: [
      'Jejunum absorbs monosaccharides, amino acids, iron, and folate into portal blood.',
      'Chylomicrons package long-chain fats into central villous lacteal lymphatics.',
      'Terminal ileum selectively reclaims conjugated bile salts and Vitamin B12–IF.',
    ],
    pathwaySteps: [
      'Duodenum neutralizes chyme and mixes bile with pancreatic zymogens.',
      'Segmentation contractions slosh chyme repeatedly across jejunal microvilli.',
      'Ileocecal sphincter meters residual effluent into the cecal colon.',
    ],
    bloodSupply: 'Celiac gastroduodenal & Superior Mesenteric Artery (SMA) vasa recta.',
    innervation: 'Intrinsic enteric nervous system + vagal & SMA autonomic modulation.',
    clinicalNotes:
      'Iron is predominantly absorbed in the duodenum; folate in jejunum; B12/bile salts in terminal ileum.',
    quizPrompt: 'Select the densely coiled central intestinal loops filling the mid-lower abdomen.',
    quizHint: 'Framed on three sides by the wider segmented large intestine.',
  },
  {
    id: 'large_intestine',
    tag: 'DG-07',
    fmaId: 'FMA:7201',
    name: 'Large Intestine, Colon & Appendix',
    latinName: 'Intestinum crassum · Appendix',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#b0644a',
    explode: [0, -0.1, 0.24],
    summary:
      'Wide haustrated muscular frame including cecum, vermiform appendix, ascending/transverse/descending/sigmoid colon, and rectum reclaiming fluids & electrolytes.',
    metrics: [
      { label: 'Length', value: '1.5 m' },
      { label: 'Fluid Absorbed', value: '~1.3–1.5 L / day' },
      { label: 'Microbiome', value: '~38 trillion flora' },
      { label: 'Synthesized Vit', value: 'Vitamin K · Biotin · SCFAs' },
    ],
    functions: [
      'Converts liquid ileal effluent into semi-solid stool via active Na+/water transport.',
      'Commensal anaerobes ferment fiber into butyrate feeding colonocytes.',
      'Produces Vitamin K essential for hepatic synthesis of clotting factors II, VII, IX, X.',
    ],
    pathwaySteps: [
      'Ileocecal valve empties into right lower quadrant cecum (adjacent vermiform appendix).',
      'Haustral shuttling and mass peristalsis propel contents up, across, and down colon.',
      'Sigmoid loop stores formed residue until pelvic parasympathetics trigger evacuation.',
    ],
    bloodSupply: 'SMA (cecum to proximal 2/3 transverse) & IMA (distal colon) via marginal artery.',
    innervation: 'Vagus CN X (proximal 2/3) & Pelvic splanchnics S2–S4 (distal 1/3).',
    clinicalNotes:
      'McBurney point lies one-third of the way from right ASIS to umbilicus over the appendix base.',
    quizPrompt: 'Tap the wide outer horseshoe colon frame surrounding the small intestine.',
    quizHint: 'Starts on the right lower abdomen with the small appendix and arches across below the stomach.',
  },

  // ── URINARY ──────────────────────────────────────────────────────────────────
  {
    id: 'kidneys',
    tag: 'UR-01',
    fmaId: 'FMA:7203',
    name: 'Kidneys (Left & Right)',
    latinName: 'Renes',
    systemId: 'urinary',
    region: 'Abdomen',
    color: '#8f3f4a',
    explode: [0, 0.02, -0.24],
    summary:
      'Paired bean-shaped retroperitoneal organs flanking T12–L3 (right slightly lower beneath liver), filtering ~180 L of plasma filtrate daily across ~2 million nephrons.',
    metrics: [
      { label: 'Renal Blood Flow', value: '20%–25% CO' },
      { label: 'Normal GFR', value: '90–125 mL/min' },
      { label: 'Osmotic Gradient', value: '300 -> 1,200 mOsm' },
      { label: 'Right vs Left', value: 'Right 1–2 cm lower' },
    ],
    functions: [
      'Eliminates urea, creatinine, and metabolic acids while reclaiming filtered glucose/amino acids.',
      'Defends arterial pressure via juxtaglomerular renin release (RAAS).',
      'Secretes Erythropoietin (RBC marrow stimulus) and calcitriol (active Vitamin D).',
    ],
    pathwaySteps: [
      'Afferent arteriole feeds glomerular tuft filtering plasma across 3-layer barrier.',
      'Proximal tubule reclaims 65%–70% H2O/Na+ and 100% normal glucose.',
      'Loop of Henle countercurrent multiplier & collecting duct tune final urine concentration.',
    ],
    bloodSupply: 'Renal Arteries directly off abdominal aorta -> Renal Veins -> IVC.',
    innervation: 'Renal sympathetic plexus (T10–L1) regulating GFR and renin.',
    clinicalNotes:
      'Protected posteriorly by floating ribs 11–12 and retroperitoneal perirenal fat pad.',
    quizPrompt: 'Locate the paired dark bean-shaped retroperitoneal organs flanking the lumbar spine.',
    quizHint: 'Hide Digestive layers or toggle X-Ray to spot them behind the intestines.',
  },
  {
    id: 'ureters_bladder',
    tag: 'UR-02',
    fmaId: 'FMA:15900',
    name: 'Ureters & Urinary Bladder',
    latinName: 'Ureteres · Vesica urinaria',
    systemId: 'urinary',
    region: 'Pelvis',
    color: '#b8766a',
    explode: [0, -0.14, 0.24],
    summary:
      'Peristaltic smooth-muscle conduits carrying urine from renal pelvises obliquely into the distensible detrusor bladder lined by impermeable umbrella urothelium.',
    metrics: [
      { label: 'Ureter Length', value: '25–30 cm' },
      { label: 'Comfort Capacity', value: '350–500 mL' },
      { label: 'Voiding Reflex', value: '~250–300 mL stretch' },
      { label: 'Wall Muscle', value: 'Detrusor smooth muscle' },
    ],
    functions: [
      'Peristaltic waves push urine into the bladder trigone even against gravity.',
      'Oblique intramural tunnel compresses shut during bladder filling to block reflux.',
      'Detrusor coordinates somatic/autonomic storage vs voiding cycles.',
    ],
    pathwaySteps: [
      'Calyces and renal pelvis launch rhythmic ureteral pacemaker peristalsis.',
      'Sympathetic T11–L2 relaxes detrusor & tightens internal sphincter for filling.',
      'Parasympathetic S2–S4 contracts detrusor while pudendal sphincter relaxes.',
    ],
    bloodSupply: 'Renal, gonadal, and internal iliac vesical arterial branches.',
    innervation: 'Hypogastric (sympathetic storage), Pelvic (parasympathetic voiding), Pudendal.',
    clinicalNotes:
      'Kidney stones commonly lodge at UPJ, pelvic brim (common iliac crossing), or UVJ.',
    quizPrompt: 'Select the pelvic muscular bladder and descending ureter tubes draining both kidneys.',
    quizHint: 'Located low inside the anterior pelvic bowl.',
  },

  // ── ENDOCRINE ────────────────────────────────────────────────────────────────
  {
    id: 'pituitary_pineal',
    tag: 'EN-01',
    fmaId: 'FMA:13889',
    name: 'Pituitary & Pineal Glands',
    latinName: 'Hypophysis · Glandula pinealis',
    systemId: 'endocrine',
    region: 'Head & Neck',
    color: '#e0829d',
    explode: [0, 0.14, 0.02],
    summary:
      'Pea-sized neuroendocrine hubs nestled deep beneath the brain—anterior/posterior pituitary in the sella turcica plus posterior third-ventricle melatonin-secreting pineal body.',
    metrics: [
      { label: 'Adenohypophysis', value: 'TSH · ACTH · LH · FSH · GH · PRL' },
      { label: 'Neurohypophysis', value: 'ADH & Oxytocin' },
      { label: 'Pineal Signal', value: 'Circadian Melatonin' },
      { label: 'Fossa Floor', value: 'Sphenoid Sella Turcica' },
    ],
    functions: [
      'Hypothalamic releasing hormones enter portal veins to command anterior pituitary tropins.',
      'Posterior pituitary releases hypothalamic ADH (water conservation) & oxytocin.',
      'Pinealocytes transduce suprachiasmatic light/dark rhythm into nocturnal melatonin.',
    ],
    pathwaySteps: [
      'Hypothalamic neurons secrete TRH, CRH, GnRH, GHRH into hypophyseal portal plexus.',
      'Adenohypophysis pulses systemic tropic hormones into cavernous sinus drainage.',
      'Target glands (thyroid, adrenal, gonads) exert long-loop negative feedback.',
    ],
    bloodSupply: 'Superior & inferior hypophyseal arteries (internal carotid branches).',
    innervation: 'Hypothalamohypophyseal tract & superior cervical sympathetic (to pineal).',
    clinicalNotes:
      'Pituitary sits immediately beneath the optic chiasm—macroadenomas compress crossing nasal retinal fibers causing bitemporal hemianopsia.',
    quizPrompt: 'Locate the tiny pink master endocrine gland deep beneath the center of the brain.',
    quizHint: 'Toggle X-Ray or Hide Cerebrum to look inside the base of the cranial vault.',
  },
  {
    id: 'thyroid',
    tag: 'EN-02',
    fmaId: 'FMA:9603',
    name: 'Thyroid & Parathyroid Glands',
    latinName: 'Glandula thyroidea · Parathyroideae',
    systemId: 'endocrine',
    region: 'Head & Neck',
    color: '#c97482',
    explode: [0, 0.16, 0.28],
    summary:
      'Bilobed butterfly cervical endocrine gland clasping the upper trachea just below the thyroid cartilage, paired posteriorly with four calcium-sensing parathyroids.',
    metrics: [
      { label: 'Mass', value: '15–25 g' },
      { label: 'Follicular Output', value: '90% T4 · 10% T3' },
      { label: 'C-Cells', value: 'Calcitonin' },
      { label: 'Parathyroid', value: 'PTH (raises Ca2+)' },
    ],
    functions: [
      'Thyroid hormone increases Na+/K+-ATPase turnover, cardiac beta-1 expression, and BMR.',
      'Drives perinatal CNS myelination and synergistic GH bone elongation.',
      'Chief parathyroid cells tightly maintain ionized Ca2+ via bone, renal, and Vitamin D actions.',
    ],
    pathwaySteps: [
      'Follicular NIS symporters pump plasma iodide (I-) against steep gradient.',
      'Thyroid peroxidase iodinates thyroglobulin MIT/DIT into T4 and T3 colloid.',
      'TSH-stimulated endocytosis cleaves T4/T3 into rich cervical venous drainage.',
    ],
    bloodSupply: 'Superior Thyroid (External Carotid) & Inferior Thyroid (Thyrocervical Trunk).',
    innervation: 'Cervical sympathetic vasomotor ganglia.',
    clinicalNotes:
      'Right & left recurrent laryngeal nerves ascend directly behind thyroid lobes in tracheoesophageal grooves.',
    quizPrompt: 'Tap the butterfly-shaped pink cervical gland wrapped across the upper trachea.',
    quizHint: 'Look at the anterior midline of the lower neck right below the Adam’s apple.',
  },
  {
    id: 'adrenals',
    tag: 'EN-03',
    fmaId: 'FMA:9604',
    name: 'Adrenal (Suprarenal) Glands',
    latinName: 'Glandulae suprarenales',
    systemId: 'endocrine',
    region: 'Abdomen',
    color: '#d9a441',
    explode: [0, 0.14, -0.22],
    summary:
      'Paired pyramidal endocrine glands perched atop both kidneys, uniting cholesterol-derived cortical steroid zones with neuroectodermal chromaffin catecholamine medullae.',
    metrics: [
      { label: 'Glomerulosa', value: 'Aldosterone (Mineralocorticoid)' },
      { label: 'Fasciculata', value: 'Cortisol (Glucocorticoid)' },
      { label: 'Reticularis', value: 'DHEA / Androgens' },
      { label: 'Medulla', value: '80% Epi · 20% Norepi' },
    ],
    functions: [
      'Aldosterone preserves extracellular volume by driving renal principal Na+ uptake & K+ excretion.',
      'Cortisol supports vascular catecholamine responsiveness, gluconeogenesis, and stress adaptation.',
      'Medullary chromaffin cells discharge systemic epinephrine within seconds of sympathetic stress.',
    ],
    pathwaySteps: [
      'ACTH binds fasciculata/reticularis MC2R receptors -> StAR cholesterol transport.',
      'Angiotensin II & high K+ selectively stimulate zona glomerulosa aldosterone synthase.',
      'Thoracic splanchnic preganglionic ACh triggers adrenal medullary epinephrine exocytosis.',
    ],
    bloodSupply: 'Superior, middle, and inferior suprarenal arterial network.',
    innervation: 'Direct T8–T11 preganglionic sympathetic splanchnic fibers to medulla.',
    clinicalNotes:
      'Right adrenal vein drains directly into short posterior IVC; left drains into left renal vein.',
    quizPrompt: 'Select the paired golden triangular hormone glands sitting atop both kidneys.',
    quizHint: 'Enable Urinary/Endocrine or look just above the superior poles of the kidneys.',
  },

  // ── LYMPHATIC & IMMUNE ───────────────────────────────────────────────────────
  {
    id: 'thymus',
    tag: 'LY-01',
    fmaId: 'FMA:9607',
    name: 'Thymus Gland',
    latinName: 'Thymus',
    systemId: 'lymphatic',
    region: 'Thorax',
    color: '#6fb37f',
    explode: [0, 0.09, 0.3],
    summary:
      'Bilobed primary lymphoid organ seated inside the superior anterior mediastinum right behind the sternal manubrium where bone-marrow thymocytes mature into T lymphocytes.',
    metrics: [
      { label: 'Peak Size', value: '30–40 g (Puberty)' },
      { label: 'Core Role', value: 'T-Cell Maturation & Selection' },
      { label: 'Markers', value: 'CD4+ Helper · CD8+ Cytotoxic' },
      { label: 'Self Tolerance', value: 'AIRE Negative Selection' },
    ],
    functions: [
      'Cortex performs positive MHC restriction selection; medulla purges self-reactive T clones.',
      'Generates naive CD4+ and CD8+ T-cell repertoires exported to lymph nodes & spleen.',
      'Gradually involutes into fibrofatty tissue across adulthood while preserving residual function.',
    ],
    pathwaySteps: [
      'Double-negative progenitors migrate from red bone marrow to thymic cortex.',
      'Positive & negative selection eliminate >95% of non-functional or autoreactive thymocytes.',
      'Mature single-positive naive T cells exit corticomedullary venules into blood.',
    ],
    bloodSupply: 'Internal thoracic and inferior thyroid thymic branches.',
    innervation: 'Vagal and cervical sympathetic capsular branches.',
    clinicalNotes:
      'Anterior superior mediastinal masses typically follow the "4 Ts": Thymoma, Teratoma, Thyroid, Terrible Lymphoma.',
    quizPrompt: 'Tap the bilobed green lymphoid organ resting behind the top breastbone above the heart.',
    quizHint: 'Look in the upper chest immediately anterior to the great vessels/aortic arch.',
  },
  {
    id: 'spleen',
    tag: 'LY-02',
    fmaId: 'FMA:7196',
    name: 'Spleen',
    latinName: 'Splen / Lien',
    systemId: 'lymphatic',
    region: 'Abdomen',
    color: '#733b5c',
    explode: [0.3, 0.04, -0.04],
    summary:
      'Fist-sized secondary lymphoid organ tucked laterally against left ribs 9–11, culling senescent erythrocytes and orchestrating humoral/opsonic defense against blood pathogens.',
    metrics: [
      { label: 'Dimensions', value: '12 × 7 × 4 cm' },
      { label: 'Mass', value: '~150 g' },
      { label: 'Platelets', value: '~1/3 body pool' },
      { label: 'Compartments', value: 'White Pulp · Red Pulp' },
    ],
    functions: [
      'Red pulp cords cull aged RBCs (>120 days) and salvage heme iron.',
      'White pulp T-cell PALS and B-cell follicles rapidly mount IgM/IgG against bacteremia.',
      'Essential opsonization hub for encapsulated organisms (SHiN pathogens).',
    ],
    pathwaySteps: [
      'Tortuous splenic artery enters hilum -> trabecular arteries -> central arterioles.',
      'Aged stiff RBCs fail squeezing through 2–3 µm endothelial slits and are phagocytosed.',
      'Splenic vein joins SMV behind pancreatic neck to form Hepatic Portal Vein.',
    ],
    bloodSupply: 'Splenic Artery (Celiac Trunk) -> Splenic Vein -> Portal System.',
    innervation: 'Celiac sympathetic plexus.',
    clinicalNotes:
      'Left lower rib (9–11) trauma is the leading cause of blunt solid-organ splenic rupture.',
    quizPrompt: 'Identify the purple lymphoid organ tucked high on the left flank lateral to the stomach.',
    quizHint: 'Look on the far viewer’s right flank behind the stomach.',
  },
  {
    id: 'lymph_nodes_duct',
    tag: 'LY-03',
    fmaId: 'FMA:5034',
    name: 'Thoracic Duct & Lymph Node Chains',
    latinName: 'Ductus thoracicus · Nodi lymphoidei',
    systemId: 'lymphatic',
    region: 'Axial Axis',
    color: '#4f9963',
    explode: [-0.08, -0.02, 0.06],
    summary:
      'Regional bean-shaped cervical, axillary, and inguinal nodal filters connected along the cisterna chyli and thoracic duct returning interstitial fluid & dietary chyle into venous blood.',
    metrics: [
      { label: 'Cisterna Chyli', value: 'L1–L2 Sac' },
      { label: 'Thoracic Emptying', value: 'Left Venous Angle' },
      { label: 'Nodal Count', value: '450–600 human nodes' },
      { label: 'Fluid Returned', value: '2–4 L lymph / day' },
    ],
    functions: [
      'Traps antigens in subcapsular sinus macrophages and presents to follicular B/T zones.',
      'Recovers leaked plasma albumin and interstitial edema back to left subclavian vein.',
      'Thoracic duct transports lipid-rich intestinal chylomicrons bypassing initial liver metabolism.',
    ],
    pathwaySteps: [
      'Valved lymphatic capillaries collect interstitial fluid and dendritic antigen cells.',
      'Lymph percolates sequentially through regional axillary, inguinal, and cervical nodes.',
      'Cisterna chyli ascends behind aorta as Thoracic Duct, emptying at left jugular-subclavian junction.',
    ],
    bloodSupply: 'Rich nodal hilar arterioles & high endothelial venules (HEVs) for lymphocyte homing.',
    innervation: 'Sympathetic smooth-muscle pumping along collecting lymphatic trunks.',
    clinicalNotes:
      'Enlarged painless left supraclavicular (Virchow) node alerts to abdominal thoracic duct spread.',
    quizPrompt: 'Select the green lymphatic trunk rising along the chest and its regional axillary/inguinal/neck nodes.',
    quizHint: 'Enable Lymphatic and spot the green nodal clusters in neck, armpits, and groin.',
  },

  // ── SKELETAL ─────────────────────────────────────────────────────────────────
  {
    id: 'skull',
    tag: 'SK-01',
    fmaId: 'FMA:46565',
    name: 'Cranium & Facial Vault',
    latinName: 'Cranium · Calvaria',
    systemId: 'skeletal',
    region: 'Head & Neck',
    color: '#dcd7c9',
    explode: [0, 0.27, 0.03],
    summary:
      'Interlocked neurocranial and viscerocranial plates housing the brain, orbits, nasal cavity, and auditory ossicles across shock-dissipating fibrous sutures.',
    metrics: [
      { label: 'Neurocranium', value: '8 cranial plates' },
      { label: 'Facial Bones', value: '14 bones (with mandible)' },
      { label: 'Thinnest Zone', value: 'Lateral Pterion' },
      { label: 'Base Opening', value: 'Foramen magnum' },
    ],
    functions: [
      'Protects cerebrum and cerebellum within rigid vault.',
      'Maxilla and zygomatic arches frame recessed bony orbits and upper teeth.',
      'Pneumatized paranasal sinuses lighten cranial mass and warm inspired air.',
    ],
    pathwaySteps: [
      'Flat cranial plates ossify intramembranously around dura scaffolding.',
      'Coronal, sagittal, and lambdoid sutures absorb cranial impact energy.',
      'Styloid & mastoid processes anchor cervical turning muscles.',
    ],
    bloodSupply: 'Middle meningeal artery (internal vault) + superficial temporal/facial arteries.',
    innervation: 'Trigeminal nerve (CN V) periosteal and meningeal branches.',
    clinicalNotes:
      'Pterion H-suture junction overlies anterior division of middle meningeal artery.',
    quizPrompt: 'Tap the upper cranial bony skull protecting the brain and eye sockets.',
    quizHint: 'Select the main bony cranial vault at the top of the skeleton.',
  },
  {
    id: 'mandible',
    tag: 'SK-02',
    fmaId: 'FMA:52748',
    name: 'Mandible & Dental Arcades',
    latinName: 'Mandibula · Dentes',
    systemId: 'skeletal',
    region: 'Head & Neck',
    color: '#e6e1d3',
    explode: [0, 0.18, 0.16],
    summary:
      'Largest, strongest, and only mobile bone of the face articulating at bilateral temporomandibular joints (TMJ) and bearing 32 adult enamel-crowned teeth.',
    metrics: [
      { label: 'Adult Teeth', value: '32 permanent (16 + 16)' },
      { label: 'Joint', value: 'Ginglymoarthrodial TMJ' },
      { label: 'Bite Force', value: '~700 N molar peak' },
      { label: 'Mental Foramen', value: 'CN V3 Chin Sensation' },
    ],
    functions: [
      'Elevates, depresses, and grinds food bolus via masseter, temporalis, and pterygoids.',
      'Enamel-coated upper/lower dental arches shear and triturate solid nutrients.',
      'Supports tongue base (genioglossus attachment) protecting upper airway patency.',
    ],
    pathwaySteps: [
      'Condylar process glides forward on articular eminence during wide jaw opening.',
      'Masseter & temporalis clamp molar occlusion with high mechanical advantage.',
      'Inferior alveolar nerve inside mandibular canal innervates lower teeth.',
    ],
    bloodSupply: 'Inferior alveolar artery (branch of maxillary artery).',
    innervation: 'Mandibular division of Trigeminal nerve (CN V3).',
    clinicalNotes:
      'Anterior TMJ dislocation occurs when the condylar head slips ahead of the articular tubercle.',
    quizPrompt: 'Select the lower U-shaped jawbone and white teeth arcades on the lower face.',
    quizHint: 'Zoom toward the face and tap the lower jaw or teeth.',
  },
  {
    id: 'cervical_spine',
    tag: 'SK-03',
    fmaId: 'FMA:24178',
    name: 'Cervical Spine (C1–C7)',
    latinName: 'Vertebrae cervicales',
    systemId: 'skeletal',
    region: 'Head & Neck',
    color: '#d4cebe',
    explode: [0, 0.08, -0.2],
    summary:
      'Seven agile neck vertebrae (C1 Atlas cradling occipital condyles, C2 Axis with odontoid dens, C3–C7 with transverse foramina shielding vertebral arteries).',
    metrics: [
      { label: 'Count', value: '7 Cervical (C1–C7)' },
      { label: 'Atlas–Occiput', value: 'Nodding ("Yes" 50%)' },
      { label: 'Atlantoaxial', value: 'Rotation ("No" 50%)' },
      { label: 'Unique Feature', value: 'Transverse Foramina' },
    ],
    functions: [
      'Supports ~5 kg head mass while enabling wide multi-axial gaze orientation.',
      'Foramina transversaria safely channel vertebral arteries toward basilar brain circulation.',
      'Vertebral arches protect cervical spinal cord and phrenic nerve roots.',
    ],
    pathwaySteps: [
      'Occipital condyles rock fore-and-aft inside concave C1 Atlas superior facets.',
      'C1 rotates smoothly around C2 odontoid dens held by transverse ligament.',
      'C7 vertebra prominens spinous tip serves as palpable surface landmark.',
    ],
    bloodSupply: 'Paired vertebral and ascending cervical arteries.',
    innervation: 'Recurrent meningeal sinovertebral nerves and posterior rami.',
    clinicalNotes:
      'C3–C5 roots supply the phrenic nerve—high cervical injury threatens spontaneous diaphragm ventilation.',
    quizPrompt: 'Tap the segmented bony neck column supporting the skull base.',
    quizHint: 'Inspect the upper spinal stack directly beneath the back of the head.',
  },
  {
    id: 'thoracic_lumbar_spine',
    tag: 'SK-04',
    fmaId: 'FMA:24144',
    name: 'Thoracic & Lumbar Spine (T1–L5)',
    latinName: 'Vertebrae thoracicae et lumbales',
    systemId: 'skeletal',
    region: 'Axial Axis',
    color: '#cfc9b8',
    explode: [0, 0, -0.24],
    summary:
      'Twelve rib-bearing kyphotic thoracic segments plus five massive lordotic lumbar bodies engineering an S-curved shock-absorbing weight column.',
    metrics: [
      { label: 'Segments', value: '12 Thoracic + 5 Lumbar' },
      { label: 'Curvature', value: 'Thoracic Kyphosis / Lumbar Lordosis' },
      { label: 'Lumbar Size', value: 'Largest vertebral bodies' },
      { label: 'Costal Facets', value: 'T1–T12 rib joints' },
    ],
    functions: [
      'Dissipates axial compressive shock cleanly through successive vertebral plates.',
      'Thoracic demifacets & transverse facets anchor all 12 pairs of rotating ribs.',
      'Spinal canal protects spinal cord downward to L1–L2 conus and cauda equina.',
    ],
    pathwaySteps: [
      'Compressive load transmits downward through trabecular bone & intervertebral discs.',
      'Thoracic facets permit axial rotation; sagittal lumbar facets favor flexion/extension.',
      'Supraspinous & ligamentum flavum store elastic energy during forward bending.',
    ],
    bloodSupply: 'Segmental posterior intercostal & lumbar spinal branches.',
    innervation: 'Sinovertebral nerves and medial facet dorsal rami.',
    clinicalNotes:
      'Posterolateral L4–L5 or L5–S1 disc prolapse compresses the traversing lower spinal nerve root.',
    quizPrompt: 'Select the long segmented central backbone running behind chest and abdomen.',
    quizHint: 'Rotate toward the rear or look down the midline behind the heart/intestines.',
  },
  {
    id: 'sacrum_pelvis',
    tag: 'SK-05',
    fmaId: 'FMA:9578',
    name: 'Sacrum & Pelvic Girdle',
    latinName: 'Os sacrum · Pelvis',
    systemId: 'skeletal',
    region: 'Pelvis',
    color: '#d4cebf',
    explode: [0, -0.1, -0.16],
    summary:
      'Fused triangular sacrum/coccyx wedged tightly between bilateral flared hip bones (ilium, ischium, pubis) transferring spinal loads into femoral sockets.',
    metrics: [
      { label: 'Sacral Segments', value: '5 fused vertebrae' },
      { label: 'Pelvic Bones', value: 'Ilium · Ischium · Pubis' },
      { label: 'Hip Socket', value: 'Deep Acetabulum' },
      { label: 'Anterior Joint', value: 'Pubic Symphysis' },
    ],
    functions: [
      'Links axial vertebral column cleanly to bilateral lower extremity stance.',
      'Basin cradles urinary bladder, distal sigmoid/rectum, and pelvic floor.',
      'Broad iliac crests anchor gluteal abductors & oblique abdominal core.',
    ],
    pathwaySteps: [
      'Weight travels through S1 promontory -> bilateral sacroiliac joints -> arcuate lines.',
      'Forces converge on strong superior acetabular roofs above femoral heads.',
      'Anterior pubic symphysis resists torsional spreading during walking stride.',
    ],
    bloodSupply: 'Internal & external iliac arterial anastomoses.',
    innervation: 'Lumbosacral plexus traversing anterior sacral foramina (S1–S4).',
    clinicalNotes:
      'Superior-lateral gluteal quadrant injections avoid injuring the sciatic nerve below.',
    quizPrompt: 'Tap the flared hip basin and triangular fused tailbone at the base of the spine.',
    quizHint: 'Look at the wide winged bony bowl connecting waist to both thighs.',
  },
  {
    id: 'sternum_ribs',
    tag: 'SK-06',
    fmaId: 'FMA:7485',
    name: 'Sternum & Costal Cartilage',
    latinName: 'Sternum · Cartilagines costales',
    systemId: 'skeletal',
    region: 'Thorax',
    color: '#c4cdd6',
    explode: [0, 0.04, 0.3],
    summary:
      'Midline breastbone (manubrium, body, xiphoid) linked anteriorly to true & false ribs by spring-like hyaline costal cartilage bars.',
    metrics: [
      { label: 'Regions', value: 'Manubrium · Body · Xiphoid' },
      { label: 'Angle of Louis', value: '2nd Rib & T4–T5 Carina' },
      { label: 'Marrow Role', value: 'Life-long Red Marrow' },
      { label: 'Elastic Bar', value: 'Hyaline Costal Cartilage' },
    ],
    functions: [
      'Anchors anterior chest wall and shields heart, ascending aorta, and thymus.',
      'Elastic costal cartilage twists slightly as ribs elevate, recoiling passively on exhalation.',
      'Provides sternoclavicular joint socket—the sole bony bridge uniting arms to axial torso.',
    ],
    pathwaySteps: [
      'Intercostal elevation rotates ribs up-and-out around costovertebral axes.',
      'Costal cartilages store elastic torsional energy during deep inhalation.',
      'Sternal marrow produces lifelong erythrocytes, granulocytes, and megakaryocytes.',
    ],
    bloodSupply: 'Internal thoracic (mammary) artery & sternal perforators.',
    innervation: 'Anterior cutaneous branches of intercostal nerves.',
    clinicalNotes:
      'Sternal angle of Louis aligns anatomically with 2nd costal cartilage, aortic arch transition, and tracheal carina.',
    quizPrompt: 'Select the central front chest breastbone and bluish-white costal cartilage strips.',
    quizHint: 'Runs vertically down the center front chest right ahead of the heart.',
  },
  {
    id: 'rib_cage',
    tag: 'SK-07',
    fmaId: 'FMA:7480',
    name: 'Thoracic Rib Cage (I–XII)',
    latinName: 'Costae I–XII',
    systemId: 'skeletal',
    region: 'Thorax',
    color: '#d6d1c2',
    explode: [0, 0.02, 0.2],
    summary:
      'Twelve paired curved osseous arches (true ribs 1–7, false ribs 8–10, floating ribs 11–12) shielding lungs, heart, liver, spleen, and upper kidneys.',
    metrics: [
      { label: 'True (1–7)', value: 'Direct sternal attachment' },
      { label: 'False (8–10)', value: 'Join 7th costal margin' },
      { label: 'Floating (11–12)', value: 'Shield kidneys posteriorly' },
      { label: 'Subcostal Groove', value: 'Vein · Artery · Nerve' },
    ],
    functions: [
      'Creates rigid semi-elastic thoracic bellows resisting inward atmospheric collapse.',
      'Bucket-handle outward swing widens transverse chest diameter on inspiration.',
      'Lower ribs protect upper abdominal spleen, liver, and kidneys.',
    ],
    pathwaySteps: [
      'Rib heads articulate with two thoracic vertebral bodies via radiate ligaments.',
      'Rib shafts sweep outward, downward, and anteriorly around pleural lungs.',
      'Subcostal neurovascular bundle runs tucked neatly inside inferior costal groove.',
    ],
    bloodSupply: 'Posterior & anterior intercostal arterial loops.',
    innervation: 'Intercostal nerves T1–T11 + T12 subcostal.',
    clinicalNotes:
      'Thoracentesis needles always enter immediately ABOVE a rib to spare the VAN bundle tucked underneath.',
    quizPrompt: 'Tap the curved bony ribs wrapping around the lungs and upper abdomen.',
    quizHint: 'Select any of the curved ivory bony hoops enclosing the chest cavity.',
  },
  {
    id: 'pectoral_girdle',
    tag: 'SK-08',
    fmaId: 'FMA:23217',
    name: 'Clavicles & Scapulae',
    latinName: 'Clavicula · Scapula',
    systemId: 'skeletal',
    region: 'Upper Limb',
    color: '#dad4c5',
    explode: [0.16, 0.1, -0.04],
    summary:
      'S-shaped anterior collarbone struts paired with mobile triangular posterior shoulder blades gliding smoothly across the thoracic rib wall.',
    metrics: [
      { label: 'Clavicle Joint', value: 'SC & AC Joints' },
      { label: 'Scapular Motion', value: '60° of overhead elevation' },
      { label: 'Socket', value: 'Shallow Glenoid Fossa' },
      { label: 'Ossification', value: '1st fetal bone (week 5)' },
    ],
    functions: [
      'Clavicle struts hold shoulder laterally out from rib cage for maximum 3D arm swing.',
      'Scapula glenoid socket rotates upward 1° for every 2° of humeral abduction (scapulohumeral rhythm).',
      'Acromion and coracoid processes anchor deltoid, biceps, and rotator cuff tendons.',
    ],
    pathwaySteps: [
      'Impact force along outstretched arm travels up humerus -> glenoid -> clavicle -> sternum.',
      'Serratus anterior holds medial scapular border flush against ribs.',
      'Subacromial arch provides protective ceiling over supraspinatus tendon.',
    ],
    bloodSupply: 'Suprascapular, circumflex scapular, and thoracoacromial anastomoses.',
    innervation: 'Supraclavicular (C3–C4), long thoracic, and dorsal scapular nerves.',
    clinicalNotes:
      'Middle-third clavicular junction lacks thick muscular cover and fractures most commonly on shoulder falls.',
    quizPrompt: 'Select either the S-shaped front collarbones or triangular upper-back shoulder blades.',
    quizHint: 'Look across top of the front chest shoulders or behind the upper rib cage.',
  },
  {
    id: 'upper_limb_bones',
    tag: 'SK-09',
    fmaId: 'FMA:24138',
    name: 'Humerus, Radius, Ulna & Hand',
    latinName: 'Humerus · Radius · Ulna · Manus',
    systemId: 'skeletal',
    region: 'Upper Limb',
    color: '#d4cebf',
    explode: [0.24, 0, 0.04],
    summary:
      'Articulated upper-limb bony chain: single upper arm humerus hinging onto dual parallel forearm levers (lateral thumb-side radius rotating over medial ulna) and 27 hand bones.',
    metrics: [
      { label: 'Hand Bones', value: '8 Carpal · 5 Meta · 14 Phalanges' },
      { label: 'Forearm Twist', value: 'Radius crosses Ulna (Pronation)' },
      { label: 'Elbow Hinge', value: 'Olecranon + Trochlea' },
      { label: 'Spiral Groove', value: 'Radial Nerve Path' },
    ],
    functions: [
      'Humerus gives long mechanical lever for pushing, throwing, and overhead reach.',
      'Dual radius/ulna architecture allows 170° supination-pronation forearm twist.',
      'Carpals & opposable thumb metacarpals support precision pincer and power grip.',
    ],
    pathwaySteps: [
      'Glenohumeral ball-and-socket positions hand anywhere in anterior workspace.',
      'Ulna stabilizes elbow hinge while radius pivots distally around ulnar head.',
      'Interosseous membrane transfers wrist load cleanly from radius to ulna.',
    ],
    bloodSupply: 'Profunda brachii nutrient artery + radial/ulnar/palmar arches.',
    innervation: 'Brachial plexus periosteal sensory (Axillary, Radial, Median, Ulnar).',
    clinicalNotes:
      'Midshaft humeral fractures jeopardize the radial nerve in the spiral groove causing wrist-drop.',
    quizPrompt: 'Tap the upper arm bone, dual forearm bones, or bony hand framework.',
    quizHint: 'Inspect the outer upper limbs hanging along either side.',
  },
  {
    id: 'lower_limb_bones',
    tag: 'SK-10',
    fmaId: 'FMA:24139',
    name: 'Femur, Patella, Tibia, Fibula & Foot',
    latinName: 'Femur · Patella · Tibia · Fibula · Pes',
    systemId: 'skeletal',
    region: 'Lower Limb',
    color: '#d2ccbd',
    explode: [0.16, -0.06, 0.06],
    summary:
      'Load-bearing bipedal lower extremity pillar: longest/strongest femur, sesamoid kneecap patella, weight-bearing tibia paired with lateral fibula, and arched foot.',
    metrics: [
      { label: 'Femur Ratio', value: '~27% total height' },
      { label: 'Foot Bones', value: '26 bones (3 arches)' },
      { label: 'Weight Transfer', value: 'Tibia carries ~85%' },
      { label: 'Sesamoid Lever', value: 'Patella (+30% Quad torque)' },
    ],
    functions: [
      'Femoral neck angle (~126°) aligns weight beneath center of gravity.',
      'Patella shifts quadriceps tendon away from knee axis to boost extension torque.',
      'Windlass plantar arches act as elastic springs cushioning heel-strike.',
    ],
    pathwaySteps: [
      'Femoral head transmits pelvic load through trabecular calcar femorale down diaphysis.',
      'Femoral condyles glide/roll across tibial plateau menisci.',
      'Tibia delivers body weight to talus dome -> calcaneal heel & forefoot metatarsals.',
    ],
    bloodSupply: 'Medial/lateral femoral circumflex (neck!), nutrient femoral/tibial arteries.',
    innervation: 'Femoral, obturator, and sciatic/tibial/fibular periosteal branches.',
    clinicalNotes:
      'Intracapsular femoral neck fractures risk avascular necrosis of the femoral head by disrupting retinacular vessels.',
    quizPrompt: 'Select the heavy thigh bones, kneecaps, lower leg bones, or bony feet.',
    quizHint: 'Look down along the legs from hip socket down to the ankle and foot arches.',
  },

  // ── ARTICULAR / JOINTS ───────────────────────────────────────────────────────
  {
    id: 'major_joints_cartilage',
    tag: 'AR-01',
    fmaId: 'FMA:7490',
    name: 'Major Synovial Joints & Menisci',
    latinName: 'Articulationes synoviales · Menisci',
    systemId: 'articular',
    region: 'Lower Limb',
    color: '#93c5fd',
    explode: [0.18, 0, 0.14],
    summary:
      'Glassy blue-white hyaline cartilage linings, shoulder/hip fibrocartilage labra, and shock-absorbing knee menisci + cruciate capsules.',
    metrics: [
      { label: 'Surface Coating', value: '2–5 mm Hyaline' },
      { label: 'Fluid Pressure', value: 'Weeping boundary film' },
      { label: 'Menisci Role', value: 'Deepen knee congruence' },
      { label: 'Healing Limit', value: 'Avascular chondrocytes' },
    ],
    functions: [
      'Distributes multi-times-body-weight peak joint contact stress across widened area.',
      'Proteoglycan aggrecan traps water, rebounding elastically after foot-strike.',
      'Glenoid & acetabular labra deepen ball-and-socket stability via negative suction seal.',
    ],
    pathwaySteps: [
      'Compressive loading squeezes synovial fluid across sliding articular cartilage.',
      'Meniscal wedge fibers convert vertical knee force into circumferential hoop tension.',
      'ACL/PCL + collateral ligaments constrain excess AP shear & valgus/varus tilt.',
    ],
    bloodSupply: 'Peripheral synovial capillary loop & subchondral diffusion (center avascular).',
    innervation: 'Hilton’s Law: articular capsule shares nerve supply with crossing muscles.',
    clinicalNotes:
      'Articular hyaline cartilage is aneural and avascular; joint ache arises from subchondral bone and synovium.',
    quizPrompt: 'Tap the glowing pale-blue cartilage caps inside the shoulders, hips, knees, or ankles.',
    quizHint: 'Enable Joints layer to see the glassy blue joint cushions between long bones.',
  },

  // ── MUSCULAR ─────────────────────────────────────────────────────────────────
  {
    id: 'head_neck_muscles',
    tag: 'MS-01',
    fmaId: 'FMA:9622',
    name: 'Sternocleidomastoid & Masseter',
    latinName: 'M. sternocleidomastoideus · M. masseter',
    systemId: 'muscular',
    region: 'Head & Neck',
    color: '#c2514c',
    explode: [0.12, 0.14, 0.24],
    summary:
      'Strap-like V-shaped anterior cervical rotators flanking the neck paired with thick quadrilateral masticatory masseters anchoring zygoma to mandibular angle.',
    metrics: [
      { label: 'SCM Origin', value: 'Manubrium + Clavicle -> Mastoid' },
      { label: 'SCM Dual Action', value: 'Ipsilateral tilt · Contralat turn' },
      { label: 'Masseter Nerve', value: 'CN V3 (Trigeminal)' },
      { label: 'SCM Nerve', value: 'CN XI (Spinal Accessory)' },
    ],
    functions: [
      'SCM divides each side of the neck into anterior & posterior clinical triangles.',
      'Bilateral SCM flexion pulls head forward or elevates sternum in strained breathing.',
      'Masseter generates forceful jaw elevation for molar crushing.',
    ],
    pathwaySteps: [
      'CN XI motor axons fire unilateral SCM contraction to tilt ear same side, chin opposite.',
      'CN V3 recruits masseter & temporalis together during occlusion.',
      'Investing cervical fascia bundles muscles cleanly away from carotid sheath.',
    ],
    bloodSupply: 'Occipital, superior thyroid, and transverse facial/masseteric arteries.',
    innervation: 'CN XI (SCM) + C2–C3 proprioception; CN V3 (Masseter).',
    clinicalNotes:
      'SCM forms the essential muscular roof safeguarding the internal jugular vein and common carotid.',
    quizPrompt: 'Tap the V-shaped neck strap muscles or thick jaw muscles along the cheeks.',
    quizHint: 'Enable Muscular visibility and focus on the neck or side of the jaw.',
  },
  {
    id: 'pectoralis_major',
    tag: 'MS-02',
    fmaId: 'FMA:9627',
    name: 'Pectoralis Major',
    latinName: 'M. pectoralis major',
    systemId: 'muscular',
    region: 'Thorax',
    color: '#b84a45',
    explode: [0, 0.06, 0.36],
    summary:
      'Broad fan-shaped clavicular & sternocostal anterior chest prime mover converging laterally onto the intertubercular sulcus of the humerus.',
    metrics: [
      { label: 'Heads', value: 'Clavicular · Sternocostal' },
      { label: 'Actions', value: 'Adducts · Flexes · Int Rotates' },
      { label: 'Medial Border', value: 'Deltopectoral Triangle' },
      { label: 'Innervation', value: 'Med & Lat Pectoral Nerves' },
    ],
    functions: [
      'Horizontally adducts both arms anteriorly across midline (hugging/pushing).',
      'Accessory inspiratory muscle pulling ribs upward when arms are braced.',
      'Forms anterior axillary fold enclosing axillary lymph node chain.',
    ],
    pathwaySteps: [
      'Medial/lateral pectoral cords depolarize multinucleated striated myofibers.',
      'Sarcomeres shorten via Ca2+-troponin-C thin-filament sliding.',
      'Twisted bilaminar tendon pulls lateral lip of humeral bicipital groove.',
    ],
    bloodSupply: 'Pectoral branch of thoracoacromial trunk + internal thoracic perforators.',
    innervation: 'Lateral (C5–C7) & Medial (C8–T1) Pectoral Nerves.',
    clinicalNotes:
      'Cephalic vein courses superficially along the deltopectoral groove between pectoralis major and deltoid.',
    quizPrompt: 'Tap the broad fan-shaped chest muscles covering the front upper ribs.',
    quizHint: 'Turn on Muscular layer and click the large red chest muscles.',
  },
  {
    id: 'deltoids',
    tag: 'MS-03',
    fmaId: 'FMA:32521',
    name: 'Deltoid Muscles',
    latinName: 'M. deltoideus',
    systemId: 'muscular',
    region: 'Upper Limb',
    color: '#c24d47',
    explode: [0.24, 0.08, 0.14],
    summary:
      'Multipennate triangular shoulder cap wrapping anteriorly, laterally, and posteriorly around the humeral head to power 15°–90° arm abduction.',
    metrics: [
      { label: 'Architecture', value: '3 Heads (Ant · Lat · Post)' },
      { label: 'Peak Abduction', value: '15° – 90° glenohumeral' },
      { label: 'Insertion', value: 'Deltoid Tuberosity' },
      { label: 'Nerve', value: 'Axillary Nerve (C5–C6)' },
    ],
    functions: [
      'Anterior fibers assist arm flexion; posterior fibers extend/externally rotate.',
      'Middle multipennate belly generates huge abduction torque once supraspinatus initiates 0°–15°.',
      'Protects proximal humerus and subacromial bursa laterally.',
    ],
    pathwaySteps: [
      'Supraspinatus depresses & seats humeral head into glenoid socket.',
      'Middle deltoid contracts upward-and-laterally via axillary nerve input.',
      'Rotator cuff co-contraction prevents upward humeral impingement.',
    ],
    bloodSupply: 'Posterior circumflex humeral artery + thoracoacromial deltoid branch.',
    innervation: 'Axillary Nerve (C5–C6) coursing through quadrangular space.',
    clinicalNotes:
      'Regimental badge sensory patch over lateral deltoid tests axillary nerve integrity after shoulder dislocation.',
    quizPrompt: 'Tap the rounded triangular shoulder caps hugging top of the upper arms.',
    quizHint: 'Enable Muscular and select the outer curved shoulder muscle.',
  },
  {
    id: 'arm_muscles',
    tag: 'MS-04',
    fmaId: 'FMA:37670',
    name: 'Biceps, Triceps & Forearm Flexors',
    latinName: 'M. biceps brachii · M. triceps · Antebrachium',
    systemId: 'muscular',
    region: 'Upper Limb',
    color: '#af423d',
    explode: [0.3, 0, 0.14],
    summary:
      'Opposing anterior elbow flexors/supinators (biceps brachii, brachialis) and posterior three-headed extensors (triceps) paired with forearm wrist musculature.',
    metrics: [
      { label: 'Biceps Heads', value: 'Long + Short -> Radial Tuberosity' },
      { label: 'Triceps Nerve', value: 'Radial Nerve (C6–C8)' },
      { label: 'Biceps Nerve', value: 'Musculocutaneous (C5–C6)' },
      { label: 'Key Action', value: 'Forearm Supination (when flexed)' },
    ],
    functions: [
      'Biceps acts as the strongest forearm supinator when the elbow is flexed 90°.',
      'Triceps extends the elbow against resistance during pushing/dips.',
      'Forearm compartments drive intricate wrist/finger flexion and extension.',
    ],
    pathwaySteps: [
      'Reciprocal Ia inhibitory interneurons relax triceps as biceps fires.',
      'Radial nerve excites triceps medial/lateral/long heads for forceful push.',
      'Long extrinsic forearm tendons glide inside synovial carpal flexor sheaths.',
    ],
    bloodSupply: 'Brachial, profunda brachii, radial, and ulnar arteries.',
    innervation: 'Musculocutaneous (ant arm), Radial (post arm/forearm), Median/Ulnar (ant forearm).',
    clinicalNotes:
      'Biceps reflex tests C5–C6; triceps tendon reflex tests C7 spinal integrity.',
    quizPrompt: 'Tap either the biceps/triceps of the upper arm or forearm muscle bellies.',
    quizHint: 'Toggle Muscular on and click the muscles along left or right arms.',
  },
  {
    id: 'rectus_abdominis',
    tag: 'MS-05',
    fmaId: 'FMA:9628',
    name: 'Rectus Abdominis',
    latinName: 'M. rectus abdominis',
    systemId: 'muscular',
    region: 'Abdomen',
    color: '#b54641',
    explode: [0, -0.02, 0.38],
    summary:
      'Paired vertical anterior abdominal strap muscles separated by the midline linea alba and segmented by 3–4 tendinous intersections.',
    metrics: [
      { label: 'Segments', value: '3–4 Tendinous Bands' },
      { label: 'Span', value: 'Ribs 5–7 -> Pubic Crest' },
      { label: 'Midline Seam', value: 'Linea Alba' },
      { label: 'Nerves', value: 'T7–T12 Thoracoabdominal' },
    ],
    functions: [
      'Flexes lumbar spine and prevents excessive anterior pelvic tilt.',
      'Compresses abdominal viscera during forced exhalation and parturition.',
      'Rectus sheath aponeurosis tensions core hoop stability.',
    ],
    pathwaySteps: [
      'Segmental intercostal motor branches activate paired vertical muscle bellies.',
      'Shortening brings pubic symphysis & lower ribs closer together.',
      'Tendinous inscriptions tether anterior fascial sheath against bowing.',
    ],
    bloodSupply: 'Superior & Inferior Epigastric Arteries anastomosing at umbilicus.',
    innervation: 'T7–T11 intercostal & T12 subcostal nerves.',
    clinicalNotes:
      'T10 dermatome aligns at the umbilicus; McBurney/appendiceal pain localizes near RLQ.',
    quizPrompt: 'Select the segmented central vertical "6-pack" abdominal strap muscles.',
    quizHint: 'Look at the anterior midline stomach wall with Muscular enabled.',
  },
  {
    id: 'obliques_core',
    tag: 'MS-06',
    fmaId: 'FMA:13335',
    name: 'External & Internal Obliques',
    latinName: 'M. obliquus externus et internus',
    systemId: 'muscular',
    region: 'Abdomen',
    color: '#a83d39',
    explode: [0.22, -0.02, 0.24],
    summary:
      'Diagonal lateral flank sheets ("hands-in-pockets" fiber orientation) pairing rotational torque with thoracolumbar abdominal bracing.',
    metrics: [
      { label: 'Fiber Angle', value: 'Inferomedial (Ext Obl)' },
      { label: 'Distal Border', value: 'Inguinal Ligament (Poupart)' },
      { label: 'Core Torque', value: 'Trunk Rotation + Side Bend' },
      { label: 'Deep Layer', value: 'Transversus Corset' },
    ],
    functions: [
      'Right external oblique partners with left internal oblique to twist trunk leftward.',
      'Protects lateral retroperitoneal viscera (kidneys/colon) from blunt trauma.',
      'Lower aponeurosis folds inward as the Inguinal Ligament.',
    ],
    pathwaySteps: [
      'Diagonal fibers cross obliquely across lateral waist ribs 5–12 to iliac crest.',
      'Feedforward transversus/oblique contraction stiffens spine 50 ms before limb swing.',
      'Broad anterior aponeuroses weave midline into the rectus sheath.',
    ],
    bloodSupply: 'Lower posterior intercostal, subcostal, and deep circumflex iliac arteries.',
    innervation: 'T7–T12 + L1 (Iliohypogastric & Ilioinguinal nerves).',
    clinicalNotes:
      'Semilunar line (Spigelian zone) marks the lateral edge where oblique aponeuroses meet rectus.',
    quizPrompt: 'Tap the broad lateral flank muscles framing either side of the midsection.',
    quizHint: 'Look at the side waist muscles wrapping lateral to the segmented central abs.',
  },
  {
    id: 'trapezius_lats',
    tag: 'MS-07',
    fmaId: 'FMA:9626',
    name: 'Trapezius & Latissimus Dorsi',
    latinName: 'M. trapezius · M. latissimus dorsi',
    systemId: 'muscular',
    region: 'Axial Axis',
    color: '#9e3834',
    explode: [0, 0.06, -0.28],
    summary:
      'Broad kite-shaped upper-back trapezius suspending the shoulder girdle, overlapping the expansive thoracolumbar latissimus dorsi pulling arms downward/posteriorly.',
    metrics: [
      { label: 'Trap Span', value: 'Occiput -> T12 -> Scapula' },
      { label: 'Trap Nerve', value: 'CN XI (Spinal Accessory)' },
      { label: 'Lat Nerve', value: 'Thoracodorsal (C6–C8)' },
      { label: 'Lat Action', value: 'Climbing · Pull-up Prime Mover' },
    ],
    functions: [
      'Trapezius elevates, retracts, depresses, and rotates scapula for overhead arm reach.',
      'Latissimus dorsi strongly extends, adducts, and medially rotates the humerus.',
      'Together sheath the entire superficial dorsal thorax and flank.',
    ],
    pathwaySteps: [
      'Upper/lower trapezius oppose middle fibers to tilt glenoid upward smoothly.',
      'Latissimus fires heavily during rowing, swimming, and crutch propulsion.',
      'Thoracolumbar fascia blends latissimus load into opposite gluteus maximus.',
    ],
    bloodSupply: 'Transverse cervical (trapezius) & thoracodorsal (latissimus) arteries.',
    innervation: 'CN XI (Trapezius); Thoracodorsal nerve (Latissimus).',
    clinicalNotes:
      'Triangle of Auscultation sits medial to scapula between trapezius, latissimus, and rhomboid.',
    quizPrompt: 'Rotate the model to the back and tap the broad upper/mid-back muscles.',
    quizHint: 'Switch to Posterior view with Muscular enabled to inspect the back sheets.',
  },
  {
    id: 'gluteals',
    tag: 'MS-08',
    fmaId: 'FMA:22314',
    name: 'Gluteus Maximus & Medius',
    latinName: 'M. gluteus maximus et medius',
    systemId: 'muscular',
    region: 'Pelvis',
    color: '#a33c38',
    explode: [0.14, -0.06, -0.26],
    summary:
      'Powerhouse posterior hip extensors (gluteus maximus) paired with deep abductor stabilizers (gluteus medius/minimus) preventing pelvic drop during single-leg stance.',
    metrics: [
      { label: 'Max Nerve', value: 'Inferior Gluteal (L5–S2)' },
      { label: 'Med Nerve', value: 'Superior Gluteal (L4–S1)' },
      { label: 'IT Band Link', value: '80% fibers -> Iliotibial Tract' },
      { label: 'Standing Test', value: 'Trendelenburg Sign' },
    ],
    functions: [
      'Gluteus maximus propels stair climbing, sprinting, and rising from a seated chair.',
      'Gluteus medius abducts thigh and keeps pelvis level during swing phase of gait.',
      'Tensions iliotibial tract laterally across knee joint.',
    ],
    pathwaySteps: [
      'Stance-leg gluteus medius contracts immediately upon opposite foot lift-off.',
      'Maximus extends flexed hip forcefully when torso rises from squat.',
      'Deep piriformis/rotators fine-tune femoral head centration.',
    ],
    bloodSupply: 'Superior & Inferior Gluteal Arteries (internal iliac branches).',
    innervation: 'Superior Gluteal (medius) & Inferior Gluteal (maximus) nerves.',
    clinicalNotes:
      'Superior gluteal nerve palsy causes contralateral pelvic drop (positive Trendelenburg sign).',
    quizPrompt: 'Rotate behind the pelvis and tap the heavy posterior hip/buttock muscles.',
    quizHint: 'Use Posterior preset with Muscular enabled on the back of the pelvis.',
  },
  {
    id: 'quadriceps_hamstrings',
    tag: 'MS-09',
    fmaId: 'FMA:22428',
    name: 'Quadriceps & Hamstrings',
    latinName: 'M. quadriceps femoris · Ischiocrurales',
    systemId: 'muscular',
    region: 'Lower Limb',
    color: '#ad413c',
    explode: [0.18, -0.06, 0.12],
    summary:
      'Four-headed anterior thigh knee extensors (rectus femoris + three vasti) balanced posteriorly by biceps femoris, semitendinosus, and semimembranosus.',
    metrics: [
      { label: 'Quad Nerve', value: 'Femoral Nerve (L2–L4)' },
      { label: 'Ham Nerve', value: 'Sciatic Tibial/Fibular' },
      { label: 'Peak Extension', value: '>250 N·m torque' },
      { label: 'Patellar Tendon', value: 'Inserts Tibial Tuberosity' },
    ],
    functions: [
      'Quadriceps absorb eccentric landing force and extend knee for gait/jumping.',
      'Hamstrings simultaneously extend hip and flex knee, decelerating leg swing.',
      'Vastus medialis obliquus (VMO) prevents lateral patellar subluxation.',
    ],
    pathwaySteps: [
      'Femoral nerve triggers all 4 quad heads converging on patellar tendon.',
      'Biarticular rectus femoris coordinates hip flexion with knee extension.',
      'Hamstrings originate off ischial tuberosity to balance sagittal knee shear.',
    ],
    bloodSupply: 'Femoral, profunda femoris, and lateral femoral circumflex arteries.',
    innervation: 'Femoral Nerve (anterior) & Sciatic Nerve (posterior).',
    clinicalNotes:
      'Patellar tendon tap reflex evaluates L3–L4 femoral arc.',
    quizPrompt: 'Select the large muscular bellies wrapping the front or back of the thighs.',
    quizHint: 'Enable Muscular and click the upper leg muscles.',
  },
  {
    id: 'calves_tibialis',
    tag: 'MS-10',
    fmaId: 'FMA:22541',
    name: 'Gastrocnemius, Soleus & Tibialis',
    latinName: 'M. triceps surae · M. tibialis anterior',
    systemId: 'muscular',
    region: 'Lower Limb',
    color: '#9c3b37',
    explode: [0.16, -0.1, -0.08],
    summary:
      'Posterior triceps surae calf complex (two-headed gastrocnemius + deep soleus) uniting into the Achilles tendon opposite anterior shin dorsiflexor tibialis anterior.',
    metrics: [
      { label: 'Common Tendon', value: 'Calcaneal (Achilles)' },
      { label: 'Post Nerve', value: 'Tibial Nerve (S1–S2)' },
      { label: 'Ant Nerve', value: 'Deep Fibular (L4–L5)' },
      { label: 'Vascular Role', value: 'Second Heart Calf Pump' },
    ],
    functions: [
      'Plantarflexes ankle powerfully for push-off stride, running, and tiptoe stance.',
      'Soleus venous sinusoids compress deep veins upward against gravity.',
      'Tibialis anterior lifts toes during swing phase to avoid tripping.',
    ],
    pathwaySteps: [
      'Gastrocnemius crosses knee and ankle for explosive sprint toe-off.',
      'Fatigue-resistant slow-twitch soleus maintains upright postural sway.',
      'Heel-to-toe gait rhythmically alternates tibialis dorsiflexion and calf push.',
    ],
    bloodSupply: 'Popliteal, posterior tibial, fibular, and anterior tibial arteries.',
    innervation: 'Tibial Nerve (S1–S2) & Deep Fibular Nerve (L4–L5).',
    clinicalNotes:
      'Common fibular nerve injury near the fibular neck paralyzes tibialis anterior causing foot-drop.',
    quizPrompt: 'Tap the lower-leg calf muscles or anterior shin muscles above the ankle.',
    quizHint: 'Inspect the lower legs below the knees with Muscular enabled.',
  },
];

export const SYSTEM_MAP = Object.fromEntries(BODY_SYSTEMS.map((s) => [s.id, s])) as Record<
  BodySystemId,
  BodySystemInfo
>;

export const ORGAN_MAP = Object.fromEntries(ORGANS.map((o) => [o.id, o])) as Record<
  string,
  OrganSpec
>;
