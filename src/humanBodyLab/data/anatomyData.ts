export type BodySystemId =
  | 'skeletal'
  | 'muscular'
  | 'cardiovascular'
  | 'respiratory'
  | 'nervous'
  | 'digestive'
  | 'urinary'
  | 'endocrine';

export interface BodySystemInfo {
  id: BodySystemId;
  name: string;
  shortName: string;
  code: string;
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
  name: string;
  latinName: string;
  systemId: BodySystemId;
  region: 'Head & Neck' | 'Thorax' | 'Abdomen' | 'Pelvis' | 'Upper & Lower Limbs' | 'Axial Axis';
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

export const BODY_SYSTEMS: BodySystemInfo[] = [
  {
    id: 'skeletal',
    name: 'Skeletal System',
    shortName: 'Skeletal',
    code: 'SYS-SK',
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
    id: 'muscular',
    name: 'Muscular System',
    shortName: 'Muscular',
    code: 'SYS-MS',
    color: '#b84a45',
    summary:
      'Voluntary skeletal muscle groups generating joint torque, maintaining posture, stabilizing the trunk, and producing thermogenic heat via actin-myosin cross-bridges.',
    defaultLayerOrder: 2,
    keyFacts: [
      { label: 'Skeletal Muscles', value: '600+' },
      { label: 'Body Mass Share', value: '~40% adult mass' },
      { label: 'Motor Unit Fuel', value: 'ATP / Phosphagen' },
      { label: 'Resting Tone', value: 'Gamma motor loop' },
    ],
  },
  {
    id: 'cardiovascular',
    name: 'Cardiovascular System',
    shortName: 'Circulatory',
    code: 'SYS-CV',
    color: '#c92a2a',
    summary:
      'Closed double-circuit vascular network driven by the four-chambered heart, delivering oxygenated blood through systemic arteries and returning venous blood via venae cavae.',
    defaultLayerOrder: 3,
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
    color: '#d98a82',
    summary:
      'Conducting airways and alveolar gas-exchange parenchyma powered by negative-pressure expansion of the thoracic diaphragm and intercostal cage.',
    defaultLayerOrder: 4,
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
    color: '#e5b842',
    summary:
      'Central integration (cerebrum, cerebellum, brainstem, spinal cord) paired with peripheral nerve trunks conducting rapid electrochemical action potentials.',
    defaultLayerOrder: 5,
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
    color: '#c96f44',
    summary:
      'Alimentary tract and accessory glands transforming complex macromolecules into absorbable monosaccharides, amino acids, fatty acids, water, and electrolytes.',
    defaultLayerOrder: 6,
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
    color: '#8f3f4a',
    summary:
      'Retroperitoneal renal filtration and ureterovesical drainage maintaining plasma osmolarity, acid-base balance (HCO3-/H+), arterial pressure, and nitrogenous waste clearance.',
    defaultLayerOrder: 7,
    keyFacts: [
      { label: 'Nephrons / Kidney', value: '~1 million' },
      { label: 'GFR', value: '~125 mL / min' },
      { label: 'Daily Filtrate', value: '~180 L / day' },
      { label: 'Urine Output', value: '1.2–1.8 L / day' },
    ],
  },
  {
    id: 'endocrine',
    name: 'Endocrine & Lymphatic',
    shortName: 'Endocrine',
    code: 'SYS-EN',
    color: '#6b9d68',
    summary:
      'Ductless hormone glands (thyroid, adrenals) and lymphoid blood filter (spleen) coordinating basal metabolic rate, stress adaptation, and immune surveillance.',
    defaultLayerOrder: 8,
    keyFacts: [
      { label: 'Hormone Mode', value: 'Bloodstream humoral' },
      { label: 'Thyroid Output', value: 'T4 / T3 / Calcitonin' },
      { label: 'Adrenal Zones', value: 'Cortex + Medulla' },
      { label: 'Spleen Role', value: 'RBC & B/T filter' },
    ],
  },
];

export const ORGANS: OrganSpec[] = [
  // ── NERVOUS ──────────────────────────────────────────────────────────────────
  {
    id: 'cerebrum',
    tag: 'NR-01',
    name: 'Cerebrum (Left & Right Hemispheres)',
    latinName: 'Telencephalon',
    systemId: 'nervous',
    region: 'Head & Neck',
    color: '#e5b842',
    explode: [0, 0.22, 0.08],
    summary:
      'Largest division of the human brain divided into folded gyri and sulci across frontal, parietal, temporal, and occipital lobes linked by the corpus callosum.',
    metrics: [
      { label: 'Mass', value: '1,250–1,400 g' },
      { label: 'Cortex Thickness', value: '2–4 mm (6 layers)' },
      { label: 'CSF Volume', value: '~150 mL' },
      { label: 'Blood Flow', value: '~750 mL/min' },
    ],
    functions: [
      'Executive cognition, working memory, and voluntary motor initiation (precentral gyrus).',
      'Somatosensory integration, visual decoding, and auditory language processing.',
      'Contralateral hemispatial representation linked via corpus callosum commissural fibers.',
    ],
    pathwaySteps: [
      'Thalamic relay projects sensory afferents to primary cortical receiving areas.',
      'Association cortices integrate multimodal spatial, memory, and linguistic context.',
      'Corticospinal pyramidal tract descends via internal capsule to brainstem and cord.',
    ],
    bloodSupply: 'Circle of Willis — Anterior, Middle, and Posterior Cerebral Arteries.',
    innervation: 'Intrinsic CNS cortical-subcortical tracts; meningeal sensory via CN V.',
    clinicalNotes:
      'Middle cerebral artery occlusion classically produces contralateral hemiparesis and expressive/receptive aphasia.',
    quizPrompt: 'Tap the folded upper brain hemispheres responsible for cognition, vision, and voluntary motion.',
    quizHint: 'Located inside the cranial vault at the very top of the nervous system.',
  },
  {
    id: 'cerebellum',
    tag: 'NR-02',
    name: 'Cerebellum & Brainstem',
    latinName: 'Cerebellum · Truncus encephali',
    systemId: 'nervous',
    region: 'Head & Neck',
    color: '#d49f35',
    explode: [0, 0.08, -0.2],
    summary:
      'Posterior cranial fossa motor coordinator paired with midbrain, pons, and medulla oblongata governing autonomic cardiorespiratory rhythms.',
    metrics: [
      { label: 'Neuron Share', value: '>50% of all brain neurons' },
      { label: 'Purkinje Output', value: 'GABAergic inhibition' },
      { label: 'Pons-Medulla', value: 'Respiratory & HR centers' },
      { label: 'Cranial Nuclei', value: 'CN III – XII' },
    ],
    functions: [
      'Real-time error correction for smooth balance, posture, and fine limb coordination.',
      'Medullary centers regulate involuntary breathing rhythm and arterial baroreflexes.',
      'Reticular activating system maintains wakefulness and cortical arousal.',
    ],
    pathwaySteps: [
      'Spinocerebellar proprioceptive inputs report joint angle and muscle stretch.',
      'Cerebellar cortex compares intended motor copy with actual limb position.',
      'Deep cerebellar nuclei refine descending motor signals without causing paralysis.',
    ],
    bloodSupply: 'Vertebrobasilar system (SCA, AICA, PICA).',
    innervation: 'Central cranial nerve nuclei III–XII and ascending reticular projections.',
    clinicalNotes:
      'Cerebellar lesions cause ipsilateral intention tremor and dysmetria rather than weakness.',
    quizPrompt: 'Locate the posterior-inferior brain structure coordinating balance and cardiorespiratory vitals.',
    quizHint: 'Look just below the back of the cerebrum at the base of the skull.',
  },
  {
    id: 'spinal_cord',
    tag: 'NR-03',
    name: 'Spinal Cord & Nerve Plexuses',
    latinName: 'Medulla spinalis',
    systemId: 'nervous',
    region: 'Axial Axis',
    color: '#e6c24f',
    explode: [0, 0, -0.26],
    summary:
      'Cylindrical neural conduit extending from foramen magnum to L1–L2 conus medullaris, emitting brachial and lumbosacral peripheral nerve trunks.',
    metrics: [
      { label: 'Length', value: '42–45 cm' },
      { label: 'Nerve Pairs', value: '8C · 12T · 5L · 5S · 1Co' },
      { label: 'Conus Level', value: 'L1–L2 Vertebra' },
      { label: 'Reflex Latency', value: '20–40 ms monosynaptic' },
    ],
    functions: [
      'Ascending dorsal column and spinothalamic tracts relay touch, vibration, and pain.',
      'Descending corticospinal tracts activate alpha motor neurons in anterior horns.',
      'Local spinal reflex arcs execute rapid withdrawal and myotatic stretch stabilization.',
    ],
    pathwaySteps: [
      'Dorsal root ganglion conveys peripheral sensory action potentials into dorsal horn.',
      'Interneurons trigger segmental flexor/extensor reflex or ascend white funiculi.',
      'Ventral rootlets exit intervertebral foramina to innervate target skeletal muscles.',
    ],
    bloodSupply: 'Anterior spinal artery + paired posterior spinal arteries + Artery of Adamkiewicz.',
    innervation: '31 paired mixed spinal nerves forming cervical, brachial, and lumbosacral plexuses.',
    clinicalNotes:
      'Epidural space and subarachnoid cistern below L2 allow safe lumbar CSF sampling away from the cord.',
    quizPrompt: 'Identify the central vertical neural trunk running down the vertebral canal with arm and leg nerve branches.',
    quizHint: 'Switch Nervous visible or X-Ray mode to spot the bright gold cord behind the sternum.',
  },

  // ── CARDIOVASCULAR ───────────────────────────────────────────────────────────
  {
    id: 'heart',
    tag: 'CV-01',
    name: 'Heart (Four Chambers)',
    latinName: 'Cor',
    systemId: 'cardiovascular',
    region: 'Thorax',
    color: '#c92a2a',
    explode: [0, 0.04, 0.28],
    summary:
      'Conical fibromuscular pump nestled in the middle mediastinum slightly left of midline, driving pulmonary and systemic circulation via synchronized electrical depolarization.',
    metrics: [
      { label: 'Stroke Volume', value: '~70 mL / beat' },
      { label: 'Ejection Fraction', value: '55%–70%' },
      { label: 'LV Wall Thickness', value: '10–12 mm' },
      { label: 'Mass', value: '250–350 g' },
    ],
    functions: [
      'Right atrium/ventricle pump low-pressure venous blood to lungs (25/8 mmHg).',
      'Left atrium/ventricle eject oxygenated blood through aortic valve at ~120/80 mmHg.',
      'Intrinsic pacemaker (SA node -> AV node -> His-Purkinje) coordinates atrial-ventricular delay.',
    ],
    pathwaySteps: [
      'SVC & IVC deliver deoxygenated blood into Right Atrium through tricuspid valve.',
      'Right Ventricle ejects across pulmonary semilunar valve toward alveolar capillaries.',
      'Pulmonary veins return oxygenated blood into Left Atrium -> mitral valve -> Left Ventricle -> Aorta.',
    ],
    bloodSupply: 'Left & Right Coronary Arteries arising immediately from aortic sinuses.',
    innervation: 'Sympathetic cardiac nerves (T1–T4, NE beta-1) and Vagus nerve (CN X, ACh M2).',
    clinicalNotes:
      'Apex beat is normally palpable in the 5th left intercostal space along the midclavicular line.',
    quizPrompt: 'Select the four-chambered muscular pump positioned in the middle mediastinum between the lungs.',
    quizHint: 'Centered slightly left of the sternum; visibly pulses when Physiology Motion is active.',
  },
  {
    id: 'aorta_arteries',
    tag: 'CV-02',
    name: 'Aorta & Systemic Arteries',
    latinName: 'Aorta · Arteriae',
    systemId: 'cardiovascular',
    region: 'Axial Axis',
    color: '#df3737',
    explode: [-0.08, 0.04, 0.14],
    summary:
      'Thick elastic Windkessel trunk arching over the left pulmonary hilum and descending retroperitoneally to supply cranial, visceral, and limb arterial trees.',
    metrics: [
      { label: 'Root Diameter', value: '2.5–3.2 cm' },
      { label: 'Peak Velocity', value: '~1.0–1.3 m/s' },
      { label: 'Bifurcation', value: 'L4 Vertebra' },
      { label: 'Systolic/Diastolic', value: '120 / 80 mmHg' },
    ],
    functions: [
      'Elastic media stretches during systole and recoils in diastole to smooth pulsatile flow.',
      'Branches include brachiocephalic, left common carotid, left subclavian, renal, and iliac arteries.',
      'Carotid sinus baroreceptors sense stretch to stabilize systemic blood pressure.',
    ],
    pathwaySteps: [
      'Ascending aorta gives off coronary ostia above the aortic valve cusps.',
      'Aortic arch distributes cranial & upper-limb arteries before descending along spine.',
      'Abdominal aorta bifurcates at L4 into common iliac arteries supplying pelvis and legs.',
    ],
    bloodSupply: 'Vasa vasorum supplying outer tunica adventitia and media.',
    innervation: 'Sympathetic alpha-1 vasoconstrictor fibers and carotid/aortic baroreceptors.',
    clinicalNotes:
      'Elastic recoil converts intermittent ventricular ejection into continuous microvascular perfusion.',
    quizPrompt: 'Tap the bright crimson arterial tree arching above the heart and running down toward the thighs.',
    quizHint: 'Follow the thick red arch emerging vertically from the top of the heart.',
  },
  {
    id: 'vena_cava_veins',
    tag: 'CV-03',
    name: 'Venae Cavae & Venous Return',
    latinName: 'Vena cava superior et inferior',
    systemId: 'cardiovascular',
    region: 'Axial Axis',
    color: '#3469a8',
    explode: [0.1, 0.02, 0.14],
    summary:
      'Thin-walled capacitance vessels and right-sided caval trunks returning deoxygenated systemic blood from head, thorax, viscera, and extremities to the right atrium.',
    metrics: [
      { label: 'Total Blood Share', value: '~64% in veins' },
      { label: 'Central Venous P', value: '2–6 mmHg' },
      { label: 'IVC Formation', value: 'L5 Iliac Confluence' },
      { label: 'Valve Direction', value: 'Unidirectional cephalad' },
    ],
    functions: [
      'Acts as a compliant capacitance reservoir regulating cardiac preload (Frank-Starling).',
      'Superior vena cava drains head, neck, and upper limbs via brachiocephalic veins.',
      'Inferior vena cava receives hepatic, renal, and common iliac venous return.',
    ],
    pathwaySteps: [
      'Peripheral venules merge into deep paired veins aided by skeletal muscle calf pumps.',
      'Venous valves prevent retrograde backflow during standing gravity load.',
      'SVC and IVC enter superior and posterior walls of the Right Atrium.',
    ],
    bloodSupply: 'Low-pressure luminal endothelium + sparse adventitial vasa vasorum.',
    innervation: 'Sympathetic alpha-adrenergic venoconstriction mobilizes reserve volume.',
    clinicalNotes:
      'Thoracic inspiratory negative pressure accelerates caval venous return into the right heart.',
    quizPrompt: 'Find the blue venous trunks running parallel to the aorta on the right side of the midline.',
    quizHint: 'Look for the blue vascular vessels entering the right atrium from above and below.',
  },

  // ── RESPIRATORY ──────────────────────────────────────────────────────────────
  {
    id: 'trachea_bronchi',
    tag: 'RS-01',
    name: 'Larynx, Trachea & Bronchi',
    latinName: 'Larynx · Trachea · Bronchi',
    systemId: 'respiratory',
    region: 'Head & Neck',
    color: '#d99890',
    explode: [0, 0.14, 0.24],
    summary:
      'Cartilage-reinforced conducting airway lined with ciliated pseudostratified epithelium, branching at the carina (T4–T5) into right and left primary bronchi.',
    metrics: [
      { label: 'Trachea Length', value: '10–12 cm' },
      { label: 'Cartilage Rings', value: '16–20 C-shaped hyaline' },
      { label: 'Diameter', value: '1.8–2.2 cm' },
      { label: 'Anatomic Dead Space', value: '~150 mL' },
    ],
    functions: [
      'Prevents airway collapse during forceful inspiration via hyaline C-rings.',
      'Mucociliary escalator traps particulates and warms/humidifies inspired air.',
      'Laryngeal vocal folds modulate phonation and protect lower airways during swallowing.',
    ],
    pathwaySteps: [
      'Inspired air passes epiglottis and laryngeal glottis into vertical trachea.',
      'Air bifurcates at carina into wider, more vertical Right Main Bronchus and Left Main Bronchus.',
      'Conducting bronchioles narrow toward terminal respiratory bronchioles.',
    ],
    bloodSupply: 'Inferior thyroid arteries (trachea) and bronchial arteries (bronchi).',
    innervation: 'Vagus nerve (CN X) parasympathetic bronchoconstriction & sympathetic beta-2 dilation.',
    clinicalNotes:
      'Because the right main bronchus is wider and straighter, aspirated objects favor the right lung.',
    quizPrompt: 'Select the ringed midline windpipe descending from the neck and splitting into left and right branches.',
    quizHint: 'Starts in the throat and forks inside the upper chest behind the sternum.',
  },
  {
    id: 'right_lung',
    tag: 'RS-02',
    name: 'Right Lung (3 Lobes)',
    latinName: 'Pulmo dexter',
    systemId: 'respiratory',
    region: 'Thorax',
    color: '#de958d',
    explode: [-0.26, 0.04, 0.14],
    summary:
      'Spongy elastic gas-exchange organ divided by horizontal and oblique fissures into superior, middle, and inferior lobes filling the right pleural cavity.',
    metrics: [
      { label: 'Lobes', value: '3 (Sup, Mid, Inf)' },
      { label: 'Segments', value: '10 Bronchopulmonary' },
      { label: 'Share of Ventilation', value: '~55% total lung capacity' },
      { label: 'Membrane Thickness', value: '~0.5 µm alveolar' },
    ],
    functions: [
      'Diffuses O2 down partial pressure gradient (104 -> 40 mmHg) into hemoglobin.',
      'Clears volatile CO2 to regulate arterial pH via bicarbonate buffer equilibrium.',
      'Type II pneumocytes secrete pulmonary surfactant to reduce alveolar surface tension.',
    ],
    pathwaySteps: [
      'Negative intrapleural pressure expands alveolar sacs during diaphragm descent.',
      'Mixed venous blood spreads across capillary sheets surrounding ~300M total alveoli.',
      'Oxygenated blood exits via right superior and inferior pulmonary veins.',
    ],
    bloodSupply: 'Right pulmonary artery (gas exchange) + bronchial arteries (parenchyma nutrition).',
    innervation: 'Pulmonary plexus (parasympathetic CN X & sympathetic T2–T5).',
    clinicalNotes:
      'Slightly shorter vertically than the left lung due to upward dome of the underlying liver.',
    quizPrompt: 'Tap the three-lobed lung situated in the right pleural cavity (viewer’s left side).',
    quizHint: 'Remember anatomical right is on the viewer’s left when facing the body.',
  },
  {
    id: 'left_lung',
    tag: 'RS-03',
    name: 'Left Lung (2 Lobes & Cardiac Notch)',
    latinName: 'Pulmo sinister',
    systemId: 'respiratory',
    region: 'Thorax',
    color: '#d88b84',
    explode: [0.26, 0.04, 0.14],
    summary:
      'Two-lobed thoracic lung sculpted anteriorly with a medial cardiac notch and lingula accommodating the leftward apex of the heart.',
    metrics: [
      { label: 'Lobes', value: '2 (Superior & Inferior)' },
      { label: 'Segments', value: '8–10 Bronchopulmonary' },
      { label: 'Share of Ventilation', value: '~45% total lung capacity' },
      { label: 'Fissure', value: 'Single Oblique Fissure' },
    ],
    functions: [
      'Equal-partner alveolar gas exchange and pulmonary vascular resistance modulation.',
      'Converts Angiotensin I to Angiotensin II via endothelial ACE.',
      'Provides protective cushioned volume around left ventricular apex.',
    ],
    pathwaySteps: [
      'Left primary bronchus enters hilum below aortic arch.',
      'Divides into superior (including lingula) and inferior lobar bronchi.',
      'Pulmonary capillary beds equilibrate PaO2 ~100 mmHg before elastic exhalation.',
    ],
    bloodSupply: 'Left pulmonary artery + left bronchial arteries.',
    innervation: 'Pulmonary plexus; parietal pleura supplied by intercostal & phrenic nerves.',
    clinicalNotes:
      'Pleural space maintains roughly -5 cmH2O subatmospheric pressure to keep alveoli expanded.',
    quizPrompt: 'Tap the narrower, two-lobed lung on the anatomical left side featuring the cardiac notch.',
    quizHint: 'Positioned on the viewer’s right side next to the apex of the heart.',
  },
  {
    id: 'diaphragm',
    tag: 'RS-04',
    name: 'Thoracic Diaphragm',
    latinName: 'Diaphragma',
    systemId: 'respiratory',
    region: 'Thorax',
    color: '#bd6c64',
    explode: [0, -0.06, 0.22],
    summary:
      'Biphasic musculotendinous dome separating thoracic and abdominal cavities, serving as the primary skeletal muscle of quiet inspiration.',
    metrics: [
      { label: 'Quiet Excursion', value: '1–2 cm downward' },
      { label: 'Deep Excursion', value: 'Up to 10 cm' },
      { label: 'Openings (Hiatus)', value: 'Caval T8 · Esoph T10 · Aortic T12' },
      { label: 'Work of Breathing', value: '~70–75% of quiet tidal work' },
    ],
    functions: [
      'Flattening increases vertical thoracic volume, lowering intrathoracic pressure to draw air in.',
      'Generates abdominal compression during coughing, speech, and lifting.',
      'External sphincter squeeze helps reinforce lower esophageal anti-reflux barrier.',
    ],
    pathwaySteps: [
      'Medullary dorsal respiratory group fires rhythmic impulses down phrenic nerves.',
      'Peripheral muscular fibers contract toward central tendon, descending dome 1–2 cm.',
      'Passive elastic recoil of lungs & chest wall restores dome upward during quiet expiration.',
    ],
    bloodSupply: 'Superior/inferior phrenic, pericardiacophrenic, and musculophrenic arteries.',
    innervation: 'Phrenic nerves (C3, C4, C5 — "C3, 4, 5 keeps the diaphragm alive").',
    clinicalNotes:
      'Diaphragmatic irritation can refer sharp pain to the shoulder tip via shared C3–C5 dermatome.',
    quizPrompt: 'Select the wide dome-shaped muscle separating the lungs/heart above from the liver/stomach below.',
    quizHint: 'Sits directly underneath the base of both lungs.',
  },

  // ── DIGESTIVE ────────────────────────────────────────────────────────────────
  {
    id: 'liver',
    tag: 'DG-01',
    name: 'Liver & Gallbladder',
    latinName: 'Hepar · Vesica biliaris',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#8e3b2e',
    explode: [-0.26, 0.02, 0.24],
    summary:
      'Largest internal solid gland tucked beneath the right hemidiaphragm, receiving nutrient-rich portal venous blood and producing emulsifying bile stored in the gallbladder.',
    metrics: [
      { label: 'Mass', value: '1.4–1.6 kg' },
      { label: 'Dual Flow', value: '75% Portal · 25% Hepatic Art.' },
      { label: 'Bile Output', value: '600–1,000 mL / day' },
      { label: 'Lobules', value: '~50,000–100,000 hexagonal' },
    ],
    functions: [
      'Gluconeogenesis, glycogenesis, albumin synthesis, and clotting factor production.',
      'First-pass detoxification via cytochrome P450 enzymes and urea cycle.',
      'Secretes bile salts that micellize dietary lipids; concentrated inside gallbladder.',
    ],
    pathwaySteps: [
      'Hepatic portal vein delivers absorbed amino acids and sugars from intestinal capillaries.',
      'Blood percolates across sinusoids past hepatocytes into central veins -> hepatic veins -> IVC.',
      'Bile canaliculi drain into hepatic ducts -> gallbladder storage -> cystic/common bile duct.',
    ],
    bloodSupply: 'Dual: Hepatic Portal Vein (75%) + Proper Hepatic Artery (25%).',
    innervation: 'Celiac plexus (sympathetic) and vagal hepatic branches (CN X).',
    clinicalNotes:
      'Possesses remarkable regenerative capacity from remaining functional lobes after resection.',
    quizPrompt: 'Locate the large reddish-brown wedge gland tucked under the right rib cage with the green gallbladder beneath it.',
    quizHint: 'Occupies the upper right abdomen (viewer’s left side below the diaphragm).',
  },
  {
    id: 'stomach',
    tag: 'DG-02',
    name: 'Esophagus & Stomach',
    latinName: 'Oesophagus · Gaster',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#cf7450',
    explode: [0.22, 0.04, 0.25],
    summary:
      'J-shaped muscular reservoir receiving swallowed boluses via the esophagus and initiating enzymatic proteolysis in strongly acidic gastric chyme.',
    metrics: [
      { label: 'Resting / Fed Vol', value: '50 mL -> 1.5–2 L' },
      { label: 'Luminal pH', value: '1.5 – 2.0 (HCl)' },
      { label: 'Mucosa Rugae', value: 'Expandable folds' },
      { label: 'Emptying Half-Time', value: '30–90 min (mixed meal)' },
    ],
    functions: [
      'Parietal cells secrete HCl (denaturing proteins) and Intrinsic Factor (B12 absorption).',
      'Chief cells release pepsinogen; G-cells secrete endocrine gastrin.',
      'Three smooth muscle layers (oblique, circular, longitudinal) churn chyme before pyloric release.',
    ],
    pathwaySteps: [
      'Peristalsis propels bolus through lower esophageal sphincter into gastric fundus/body.',
      'Acid and pepsin fragment proteins while churning converts bolus into liquid chyme.',
      'Pyloric sphincter meters small aliquots into duodenum.',
    ],
    bloodSupply: 'Celiac trunk branches (left/right gastric, gastroepiploic, short gastric arteries).',
    innervation: 'Vagus nerve (CN X) & Celiac plexus + intrinsic Myenteric/Submucosal plexuses.',
    clinicalNotes:
      'Bicarbonate-rich mucous barrier shields gastric epithelium from autodigestion.',
    quizPrompt: 'Tap the J-shaped muscular sac positioned in the left upper abdomen beneath the diaphragm.',
    quizHint: 'Look on the viewer’s right side just below the left lung and beside the liver.',
  },
  {
    id: 'pancreas_spleen',
    tag: 'DG-03',
    name: 'Pancreas',
    latinName: 'Pancreas',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#cfa35a',
    explode: [0.06, -0.02, 0.12],
    summary:
      'Retroperitoneal dual-function gland nestled within the duodenal C-loop, uniting alkaline digestive enzyme secretion (98%) with endocrine islets of Langerhans (2%).',
    metrics: [
      { label: 'Length', value: '15–20 cm' },
      { label: 'Bicarbonate Juice', value: '1.2–1.5 L / day (pH 8)' },
      { label: 'Endocrine Cells', value: 'Alpha (Glucagon) · Beta (Insulin)' },
      { label: 'Exocrine Enzymes', value: 'Amylase · Lipase · Trypsinogen' },
    ],
    functions: [
      'Acinar cells synthesize digestive zymogens that activate inside duodenal lumen.',
      'Ductal cells release HCO3- to neutralize acidic gastric chyme.',
      'Beta and alpha islet cells maintain euglycemia (70–100 mg/dL fasting glucose).',
    ],
    pathwaySteps: [
      'Secretin triggers bicarbonate-rich fluid secretion upon acidic duodenal chyme.',
      'CCK stimulates acinar enzyme release into Main Pancreatic Duct (of Wirsung).',
      'Simultaneous portal insulin/glucagon pulses adjust hepatic glycogen storage.',
    ],
    bloodSupply: 'Splenic artery, gastroduodenal & superior mesenteric pancreaticoduodenal arcades.',
    innervation: 'Vagal parasympathetic stimulation + celiac/SMA sympathetic inhibition.',
    clinicalNotes:
      'Tucked posteriorly behind the stomach, spanning toward the splenic hilum.',
    quizPrompt: 'Identify the elongated golden retroperitoneal gland tucked horizontally behind the stomach.',
    quizHint: 'Peel/Explode Digestive organs or use X-Ray mode to inspect behind the stomach.',
  },
  {
    id: 'small_intestine',
    tag: 'DG-04',
    name: 'Small Intestine (Duodenum · Jejunum · Ileum)',
    latinName: 'Intestinum tenue',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#d88c75',
    explode: [0, -0.06, 0.3],
    summary:
      'Central coiled absorptive conduit amplified ~600-fold in surface area by plicae circulares, villi, and brush-border microvilli.',
    metrics: [
      { label: 'Length', value: '6.0–6.5 meters' },
      { label: 'Absorptive Area', value: '~30–32 m² (microvilli)' },
      { label: 'Nutrient Uptake', value: '>90% of calories' },
      { label: 'Chyle Transport', value: 'Lacteals -> Thoracic duct' },
    ],
    functions: [
      'Completes chemical breakdown using brush-border disaccharidases and enterokinase.',
      'Absorbs glucose/amino acids into portal capillaries and chylomicrons into lymphatic lacteals.',
      'Terminal ileum selectively reabsorbs vitamin B12-IF complexes and recycled bile salts.',
    ],
    pathwaySteps: [
      'Duodenum mixes chyme with pancreatic enzymes and emulsifying gallbladder bile.',
      'Jejunal villi absorb carbohydrates, amino acids, iron, and fat-soluble vitamins.',
      'Ileocecal valve controls metered entry into the large intestine.',
    ],
    bloodSupply: 'Celiac (proximal duodenum) and Superior Mesenteric Artery (SMA) arcades.',
    innervation: 'Enteric nervous system modulated by vagus & superior mesenteric ganglia.',
    clinicalNotes:
      'Segmental peristaltic contractions ensure maximal chyme contact against villous borders.',
    quizPrompt: 'Select the densely coiled central intestinal loops occupying the mid-lower abdomen.',
    quizHint: 'Framed on three sides by the wider colon below the stomach and liver.',
  },
  {
    id: 'large_intestine',
    tag: 'DG-05',
    name: 'Large Intestine (Colon)',
    latinName: 'Intestinum crassum',
    systemId: 'digestive',
    region: 'Abdomen',
    color: '#b0644a',
    explode: [0, -0.1, 0.22],
    summary:
      'U-shaped muscular frame comprising cecum, ascending, transverse, descending, and sigmoid colon that reclaims water/electrolytes and hosts symbiotic microbiota.',
    metrics: [
      { label: 'Length', value: '1.5 meters' },
      { label: 'Water Reclaimed', value: '~1.3–1.5 L / day' },
      { label: 'Microbiome', value: '~38 trillion bacteria' },
      { label: 'Vitamin Synthesis', value: 'Vitamin K · Biotin · SCFAs' },
    ],
    functions: [
      'Concentrates liquid ileal effluent into formed stool via Na+/Cl- active water recovery.',
      'Colonic flora ferment soluble dietary fiber into short-chain fatty acids (butyrate).',
      'Synthesizes absorbable Vitamin K required for hepatic clotting factors II, VII, IX, X.',
    ],
    pathwaySteps: [
      'Effluent enters right lower quadrant cecum through ileocecal valve.',
      'Haustral churning slowly moves residue up ascending and across transverse colon.',
      'Descending and sigmoid colon store dehydrated contents prior to rectal evacuation.',
    ],
    bloodSupply: 'Superior & Inferior Mesenteric Arteries linked by Marginal Artery of Drummond.',
    innervation: 'Vagus (proximal 2/3) and Pelvic splanchnic S2–S4 (distal 1/3).',
    clinicalNotes:
      'Distinguished macroscopically from small bowel by teniae coli and sacculated haustra.',
    quizPrompt: 'Tap the wide outer horseshoe-shaped bowel framing the coiled small intestine.',
    quizHint: 'Rises on the right, crosses under the liver/stomach, and descends on the left.',
  },

  // ── URINARY ──────────────────────────────────────────────────────────────────
  {
    id: 'kidneys',
    tag: 'UR-01',
    name: 'Kidneys (Left & Right)',
    latinName: 'Renes (Dexter et Sinister)',
    systemId: 'urinary',
    region: 'Abdomen',
    color: '#8f3f4a',
    explode: [0, 0.02, -0.22],
    summary:
      'Bean-shaped retroperitoneal organs flanking T12–L3 (right slightly lower under liver), filtering the entire plasma volume ~60 times daily via ~2 million nephrons.',
    metrics: [
      { label: 'Renal Blood Flow', value: '20%–25% Cardiac Output' },
      { label: 'GFR', value: '90–125 mL/min' },
      { label: 'Cortical/Medullary Osm', value: '300 -> 1,200 mOsm' },
      { label: 'Dimensions', value: '11 × 6 × 3 cm each' },
    ],
    functions: [
      'Clears urea, creatinine, uric acid, and excess electrolytes while conserving glucose/proteins.',
      'Regulates blood pressure via Renin-Angiotensin-Aldosterone System (RAAS).',
      'Secretes Erythropoietin (RBC production) and activates 1,25-(OH)2 Vitamin D.',
    ],
    pathwaySteps: [
      'Glomerular capillary tuft filters protein-free plasma across Bowman’s capsule.',
      'Proximal tubule & Loop of Henle countercurrent multiplier reclaim 99% of filtered water.',
      'Collecting ducts calibrate final urine osmolality under ADH & Aldosterone control.',
    ],
    bloodSupply: 'Direct lateral branches from Abdominal Aorta (Renal Arteries -> IVC).',
    innervation: 'Renal autonomic plexus (T10–L1 sympathetic control of afferent arterioles & renin).',
    clinicalNotes:
      'Protected posteriorly by lower 11th and 12th ribs; right kidney sits ~1–2 cm lower than left.',
    quizPrompt: 'Locate the paired bean-shaped organs resting posteriorly on either side of the lumbar spine.',
    quizHint: 'Hide Digestive or use X-Ray mode to see these deep retroperitoneal organs.',
  },
  {
    id: 'ureters_bladder',
    tag: 'UR-02',
    name: 'Ureters & Urinary Bladder',
    latinName: 'Ureteres · Vesica urinaria',
    systemId: 'urinary',
    region: 'Pelvis',
    color: '#b8766a',
    explode: [0, -0.14, 0.22],
    summary:
      'Smooth-muscle peristaltic conduits carrying urine obliquely into the distensible transitional-epithelium bladder seated inside the anterior true pelvis.',
    metrics: [
      { label: 'Ureter Length', value: '25–30 cm' },
      { label: 'Comfort Capacity', value: '350–500 mL' },
      { label: 'Micturition Trigger', value: '~250–300 mL stretch' },
      { label: 'Wall Muscle', value: 'Detrusor smooth muscle' },
    ],
    functions: [
      'Ureteral peristalsis propels urine independently of gravity into the trigone.',
      'Oblique intramural entry acts as a passive flap valve preventing vesicoureteral reflux.',
      'Umbrella urothelium maintains an impermeable osmotic barrier against toxic urine solutes.',
    ],
    pathwaySteps: [
      'Renal pelvis funnels collecting-duct urine into muscular ureters.',
      'Storage phase relaxes detrusor (sympathetic) while contracting internal sphincter.',
      'Parasympathetic pelvic splanchnic activation contracts detrusor for voiding.',
    ],
    bloodSupply: 'Renal, gonadal, and internal iliac (superior/inferior vesical) arteries.',
    innervation: 'Autonomic T11–L2 (storage) & S2–S4 pelvic nerves (voiding) + Pudendal (voluntary).',
    clinicalNotes:
      'Three physiological ureteral constrictions (UPJ, iliac brim, UVJ) are classic stone sites.',
    quizPrompt: 'Select the pelvic reservoir and narrow descending tubes draining the kidneys.',
    quizHint: 'Located low in the pelvic bowl below the intestines.',
  },

  // ── ENDOCRINE & LYMPHATIC ────────────────────────────────────────────────────
  {
    id: 'thyroid',
    tag: 'EN-01',
    name: 'Thyroid & Parathyroid Glands',
    latinName: 'Glandula thyroidea',
    systemId: 'endocrine',
    region: 'Head & Neck',
    color: '#c97482',
    explode: [0, 0.16, 0.28],
    summary:
      'Butterfly-shaped bilobed cervical endocrine gland clasping the upper trachea just inferior to the laryngeal cartilage, governing systemic basal metabolic rate.',
    metrics: [
      { label: 'Mass', value: '15–25 g' },
      { label: 'Primary Hormone', value: '90% T4 (Thyroxine)' },
      { label: 'Active Form', value: 'T3 (Triiodothyronine)' },
      { label: 'Calcium Hormone', value: 'Calcitonin + PTH' },
    ],
    functions: [
      'Upregulates Na+/K+-ATPase, mitochondrial respiration, and heat generation across tissues.',
      'Essential for perinatal CNS myelination and linear skeletal growth.',
      'Parafollicular C-cells & posterior parathyroids maintain serum Ca2+ (8.5–10.5 mg/dL).',
    ],
    pathwaySteps: [
      'Hypothalamic TRH stimulates anterior pituitary TSH release.',
      'Follicular cells trap iodide (I-) and iodinate thyroglobulin colloid.',
      'Released T4/T3 inhibit TRH/TSH via classic negative endocrine feedback.',
    ],
    bloodSupply: 'Richly perfused by Superior & Inferior Thyroid Arteries.',
    innervation: 'Cervical sympathetic ganglia (vasomotor control).',
    clinicalNotes:
      'Recurrent laryngeal nerves travel immediately posterior to thyroid lobes.',
    quizPrompt: 'Tap the small butterfly-shaped gland wrapped around the upper windpipe in the neck.',
    quizHint: 'Look at the front of the neck directly over the upper trachea.',
  },
  {
    id: 'adrenals',
    tag: 'EN-02',
    name: 'Adrenal (Suprarenal) Glands',
    latinName: 'Glandulae suprarenales',
    systemId: 'endocrine',
    region: 'Abdomen',
    color: '#d9a441',
    explode: [0, 0.14, -0.22],
    summary:
      'Paired pyramidal endocrine caps resting atop each kidney’s superior pole, uniting steroidogenesis (cortex) with sympathetic catecholamine surge (medulla).',
    metrics: [
      { label: 'Glomerulosa', value: 'Aldosterone (Salt)' },
      { label: 'Fasciculata', value: 'Cortisol (Sugar)' },
      { label: 'Reticularis', value: 'DHEA (Androgens)' },
      { label: 'Medulla', value: '80% Epi · 20% Norepi' },
    ],
    functions: [
      'Aldosterone retains renal Na+ and excretes K+ to defend extracellular blood pressure.',
      'Cortisol mobilizes glucose, modulates immune inflammation, and sensitizes vessels to NE.',
      'Chromaffin medulla acts as a specialized sympathetic ganglion firing epinephrine into blood.',
    ],
    pathwaySteps: [
      'Stress signals hypothalamus CRH -> pituitary ACTH -> cortical glucocorticoid synthesis.',
      'Low renal perfusion stimulates Angiotensin II -> zona glomerulosa aldosterone secretion.',
      'Preganglionic splanchnic ACh triggers instantaneous adrenal medullary epinephrine release.',
    ],
    bloodSupply: 'Superior, middle, and inferior suprarenal arteries (among highest per-gram flow).',
    innervation: 'Direct preganglionic thoracic splanchnic sympathetic fibers (T8–T11) to medulla.',
    clinicalNotes:
      'Medullary chromaffin cells are embryologic neural crest derivatives rather than true epithelium.',
    quizPrompt: 'Select the small triangular hormone glands perched directly atop both kidneys.',
    quizHint: 'Inspect the Urinary or Endocrine layers just above each kidney.',
  },
  {
    id: 'spleen',
    tag: 'EN-03',
    name: 'Spleen',
    latinName: 'Splen / Lien',
    systemId: 'endocrine',
    region: 'Abdomen',
    color: '#733b5c',
    explode: [0.3, 0.04, -0.04],
    summary:
      'Largest secondary lymphoid organ tucked laterally in the left upper quadrant beneath ribs 9–11, filtering senescent erythrocytes and mounting humoral immune defenses.',
    metrics: [
      { label: 'Dimensions', value: '12 × 7 × 4 cm' },
      { label: 'Mass', value: '~150 g' },
      { label: 'Platelet Reserve', value: '~1/3 body platelets' },
      { label: 'Compartments', value: 'White Pulp · Red Pulp' },
    ],
    functions: [
      'Red pulp cords cull aged RBCs (>120 days) and recycle heme iron via macrophages.',
      'White pulp PALS & lymphoid follicles prime B/T lymphocytes against blood-borne pathogens.',
      'Opsonization clearance hub for encapsulated bacteria (S. pneumoniae, H. influenzae, N. meningitidis).',
    ],
    pathwaySteps: [
      'Splenic artery branches into trabecular and central arterioles surrounded by T-cell cuffs.',
      'Open circulation forces RBCs through narrow endothelial slits (~2–3 µm) into venous sinuses.',
      'Rigid or inclusion-bearing cells are phagocytosed while flexible young RBCs pass to splenic vein.',
    ],
    bloodSupply: 'Tortuous Splenic Artery (celiac trunk) -> Splenic Vein -> Hepatic Portal Vein.',
    innervation: 'Celiac sympathetic plexus modulating smooth-muscle trabecular tone.',
    clinicalNotes:
      'Protected by ribs 9–11; rib trauma on the left lower thorax risks splenic laceration.',
    quizPrompt: 'Identify the purple lymphoid organ tucked high on the left flank behind the stomach.',
    quizHint: 'Look on the viewer’s far right side beside the upper curvature of the stomach.',
  },

  // ── SKELETAL ─────────────────────────────────────────────────────────────────
  {
    id: 'skull',
    tag: 'SK-01',
    name: 'Cranium & Mandible',
    latinName: 'Cranium · Mandibula',
    systemId: 'skeletal',
    region: 'Head & Neck',
    color: '#dcd7c9',
    explode: [0, 0.25, 0.04],
    summary:
      '22 interlocked cranial and facial bones housing the brain, special sense organs, and the hinged synovial temporomandibular jaw.',
    metrics: [
      { label: 'Neurocranium', value: '8 fused cranial bones' },
      { label: 'Viscerocranium', value: '14 facial bones' },
      { label: 'Synovial Joint', value: 'Bilateral TMJ' },
      { label: 'Primary Foramen', value: 'Foramen magnum' },
    ],
    functions: [
      'Rigid vault protects delicate cerebrum and cerebellum from blunt impact.',
      'Paranasal air sinuses lighten skull weight and resonate vocal harmonics.',
      'Mandibular ramus anchors masseter and temporalis masticatory muscles.',
    ],
    pathwaySteps: [
      'Intramembranous & endochondral ossification fuse cranial fontanelles by age 2.',
      'Fibrous sutures dissipate mechanical shock across adjacent cranial plates.',
      'TMJ articular disc glides & hinges for mastication and speech.',
    ],
    bloodSupply: 'Middle meningeal artery (internal vault) and external carotid facial branches.',
    innervation: 'Trigeminal nerve (CN V) sensory; periosteal & dura innervated richly.',
    clinicalNotes:
      'Pterion junction on lateral temple overlies anterior division of middle meningeal artery.',
    quizPrompt: 'Tap the protective bony skull housing the brain and lower jaw.',
    quizHint: 'Make Skeletal visible and select the top bony structure of the head.',
  },
  {
    id: 'rib_cage',
    tag: 'SK-02',
    name: 'Sternum & Thoracic Rib Cage',
    latinName: 'Cavea thoracis · Sternum · Costae',
    systemId: 'skeletal',
    region: 'Thorax',
    color: '#d6d1c2',
    explode: [0, 0.04, 0.22],
    summary:
      'Elastic osteocartilaginous cage formed by 12 pairs of curved ribs, costal cartilages, and midline sternum shielding the heart, lungs, and great vessels.',
    metrics: [
      { label: 'True Ribs (1–7)', value: 'Direct costal cartilage' },
      { label: 'False Ribs (8–10)', value: 'Shared costal margin' },
      { label: 'Floating Ribs (11–12)', value: 'Posterior attachment only' },
      { label: 'Sternum Parts', value: 'Manubrium · Body · Xiphoid' },
    ],
    functions: [
      'Pump-handle (AP) and bucket-handle (lateral) elevation expands thoracic volume on inspiration.',
      'Sternum retains active red bone marrow throughout adult life.',
      'Shields thoracic viscera and upper abdominal liver/spleen domes.',
    ],
    pathwaySteps: [
      'External intercostal muscles elevate ribs upward and outward during inhalation.',
      'Elastic costal cartilage twists slightly under torsional load and springs back cleanly.',
      'Sternomanubrial angle (of Louis) marks 2nd rib and T4–T5 tracheal carina landmark.',
    ],
    bloodSupply: 'Internal thoracic & posterior intercostal neurovascular bundles along subcostal grooves.',
    innervation: 'Intercostal nerves T1–T11 and subcostal nerve T12.',
    clinicalNotes:
      'Neurovascular bundle runs immediately beneath each rib’s inferior costal groove.',
    quizPrompt: 'Select the curved bony rib cage and central breastbone enclosing the chest.',
    quizHint: 'Toggle Skeletal visible and tap the curved ribs or sternum.',
  },
  {
    id: 'vertebral_column',
    tag: 'SK-03',
    name: 'Vertebral Column & Pelvis',
    latinName: 'Columna vertebralis · Pelvis',
    systemId: 'skeletal',
    region: 'Axial Axis',
    color: '#cfc9b8',
    explode: [0, -0.06, -0.18],
    summary:
      'Segmented S-curved axial pillar of 26 adult vertebral units resting atop the sacroiliac pelvic ring to transfer upper-body loads into the lower limbs.',
    metrics: [
      { label: 'Segments', value: '7C · 12T · 5L · Sacrum · Coccyx' },
      { label: 'Disc Shock Share', value: '~25% spine height' },
      { label: 'Curves', value: 'Cervical/Lumbar Lordosis' },
      { label: 'Pelvic Rim', value: 'Ilium · Ischium · Pubis' },
    ],
    functions: [
      'Transfers axial trunk weight bilaterally through sacroiliac joints to acetabular hips.',
      'Fibrocartilaginous intervertebral discs absorb axial compression during locomotion.',
      'True pelvic basin cradles urinary bladder and distal colon.',
    ],
    pathwaySteps: [
      'Nucleus pulposus hydrostatic pressure distributes compressive load onto annulus fibrosus.',
      'Facet joints guide segmental flexion, extension, and axial rotation.',
      'Sacroiliac ligaments lock pelvic ring stability during single-leg stance.',
    ],
    bloodSupply: 'Segmental vertebral, intercostal, lumbar, and internal iliac arteries.',
    innervation: 'Sinovertebral nerves and posterior primary rami.',
    clinicalNotes:
      'Lumbar vertebrae enlarge progressively downward to bear increasing gravitational load.',
    quizPrompt: 'Locate the segmented central backbone column or the flared pelvic hip bones.',
    quizHint: 'Rotate toward the back or look at the base of the trunk with Skeletal visible.',
  },
  {
    id: 'limb_bones',
    tag: 'SK-04',
    name: 'Clavicles & Appendicular Limbs',
    latinName: 'Clavicula · Humerus · Femur',
    systemId: 'skeletal',
    region: 'Upper & Lower Limbs',
    color: '#d4cebf',
    explode: [0.18, -0.02, 0.04],
    summary:
      'Long lever bones (clavicle strut, humerus, and femur) articulated by ball-and-socket glenohumeral and hip joints enabling wide reach and bipedal stride.',
    metrics: [
      { label: 'Longest Bone', value: 'Femur (~27% stature)' },
      { label: 'Shoulder Strut', value: 'S-shaped Clavicle' },
      { label: 'Marrow Type', value: 'Yellow adipose (adult shafts)' },
      { label: 'Cortical Strength', value: 'Osteon lamellar bone' },
    ],
    functions: [
      'Clavicle holds shoulder laterally free of rib cage for 360-degree humeral circumduction.',
      'Femoral neck angle (~126°) aligns lower-limb mechanical axis beneath center of mass.',
      'Tubular diaphysis maximizes bending stiffness while minimizing skeletal weight.',
    ],
    pathwaySteps: [
      'Muscular tendon pull imposes Wolff’s law mechanical strain along trabecular arches.',
      'Osteoblasts reinforce high-stress cortical trajectories along linea aspera and femoral calcar.',
      'Hyaline articular cartilage reduces joint friction below wet ice levels.',
    ],
    bloodSupply: 'Nutrient diaphyseal arteries + epiphyseal/metaphyseal anastomoses.',
    innervation: 'Periosteal sensory branches of brachial and lumbosacral plexuses.',
    clinicalNotes:
      'Clavicle is the first bone to begin ossification in utero and the most commonly fractured bone.',
    quizPrompt: 'Select the collarbone struts, upper arm humeri, or heavy thigh femurs.',
    quizHint: 'Inspect the outer shoulders or upper legs in Skeletal mode.',
  },

  // ── MUSCULAR ─────────────────────────────────────────────────────────────────
  {
    id: 'pectoralis_deltoids',
    tag: 'MS-01',
    name: 'Pectoralis Major & Deltoids',
    latinName: 'M. pectoralis major · M. deltoideus',
    systemId: 'muscular',
    region: 'Thorax',
    color: '#b84a45',
    explode: [0, 0.06, 0.34],
    summary:
      'Thick fan-shaped anterior chest prime movers paired with multipennate shoulder deltoid caps controlling arm adduction, flexion, and abduction.',
    metrics: [
      { label: 'Pec Attachment', value: 'Sternoclavicular -> Humerus' },
      { label: 'Deltoid Action', value: 'Abducts 15°–90°' },
      { label: 'Fiber Type Mix', value: 'Type I & Type IIa/IIx' },
      { label: 'Innervation', value: 'Med/Lat Pectoral & Axillary' },
    ],
    functions: [
      'Pectoralis major horizontally adducts and internally rotates the humerus during pushing.',
      'Deltoid anterior, lateral, and posterior heads orient the upper limb in 3D workspace.',
      'Clavipectoral fascia protects underlying axillary neurovascular bundle.',
    ],
    pathwaySteps: [
      'Motor neuron acetylcholine triggers sarcolemma depolarization & T-tubule Ca2+ release.',
      'Calcium binds troponin-C, exposing actin sites for myosin ATP-driven power strokes.',
      'Converging tendons transmit torque across glenohumeral joint axis.',
    ],
    bloodSupply: 'Thoracoacromial trunk and posterior circumflex humeral artery.',
    innervation: 'Medial & Lateral Pectoral nerves (C5–T1) and Axillary nerve (C5–C6).',
    clinicalNotes:
      'Superficial layer covers the rib cage anteriorly—use Explode or toggle Muscular off to see heart & lungs clearly.',
    quizPrompt: 'Tap the broad chest muscles and rounded shoulder caps.',
    quizHint: 'Enable the Muscular layer to see the outer red chest and shoulder muscles.',
  },
  {
    id: 'rectus_abdominis',
    tag: 'MS-02',
    name: 'Rectus Abdominis & Obliques',
    latinName: 'M. rectus abdominis · M. obliquus externus',
    systemId: 'muscular',
    region: 'Abdomen',
    color: '#ad433e',
    explode: [0, -0.02, 0.36],
    summary:
      'Segmented strap muscles bisected by the linea alba and flanked by layered oblique sheets forming a pressurized core cylinder around abdominal viscera.',
    metrics: [
      { label: 'Inscriptions', value: '3–4 tendinous bands' },
      { label: 'Trunk Motion', value: 'Spinal flexion & rotation' },
      { label: 'Linea Alba', value: 'Midline aponeurosis' },
      { label: 'Innervation', value: 'Thoracoabdominal T7–T12' },
    ],
    functions: [
      'Flexes lumbar spine and stabilizes pelvic tilt against spinal hyperextension.',
      'Obliques elevate intra-abdominal pressure for forced exhalation and spinal bracing.',
      'Aponeurotic rectus sheath safeguards underlying intestines without rigid bone.',
    ],
    pathwaySteps: [
      'Motor pools T7–T12 coordinate bilateral abdominal co-contraction before limb movement.',
      'Transversus abdominis tensions thoracolumbar fascia like a lifting belt.',
      'Rectus segments shorten between costal cartilages and pubic crest.',
    ],
    bloodSupply: 'Superior & Inferior Epigastric Arteries anastomosing deep to rectus muscle.',
    innervation: 'Ventral rami T7–T11 intercostal + T12 subcostal + L1 iliohypogastric.',
    clinicalNotes:
      'Segmented tendinous intersections anchor anterior rectus fascia to resist excessive stretch.',
    quizPrompt: 'Select the segmented anterior abdominal wall muscles over the midsection.',
    quizHint: 'Enable Muscular visibility and look at the front abdomen.',
  },
  {
    id: 'quadriceps_traps',
    tag: 'MS-03',
    name: 'Quadriceps & Dorsal Trapezius',
    latinName: 'M. quadriceps femoris · M. trapezius',
    systemId: 'muscular',
    region: 'Upper & Lower Limbs',
    color: '#a33c37',
    explode: [0.16, -0.06, -0.14],
    summary:
      'High-power antigravity thigh extensors combined with broad cervicothoracic trapezius sheets suspending the shoulder girdle.',
    metrics: [
      { label: 'Quad Heads', value: '4 muscles -> Patellar tendon' },
      { label: 'Trapezius Span', value: 'Occiput to T12' },
      { label: 'Peak Extension Torque', value: '>250 N·m' },
      { label: 'Accessory Nerve', value: 'CN XI (Trapezius)' },
    ],
    functions: [
      'Quadriceps absorb eccentric landing energy and extend the knee for standing and climbing.',
      'Trapezius elevates, retracts, and upwardly rotates the scapula for overhead reach.',
      'Vastus medialis stabilizes patellar tracking inside the femoral trochlear groove.',
    ],
    pathwaySteps: [
      'Femoral nerve activates all four quadriceps heads in early gait heel-strike.',
      'Patella acts as a biomechanical pulley lengthening the quadriceps moment arm.',
      'Upper/lower trapezius force-couple couples with serratus anterior to raise arm overhead.',
    ],
    bloodSupply: 'Lateral femoral circumflex / femoral artery (quads) & transverse cervical artery (traps).',
    innervation: 'Femoral nerve L2–L4 (quadriceps) and Spinal Accessory CN XI (trapezius).',
    clinicalNotes:
      'Rectus femoris is the sole biarticular quadriceps head crossing both hip and knee.',
    quizPrompt: 'Tap either the heavy anterior thigh muscles or the upper back diamond-shaped muscle.',
    quizHint: 'Look at the thighs or rotate behind the neck/shoulders with Muscular visible.',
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
