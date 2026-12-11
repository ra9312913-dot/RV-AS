// Comprehensive 2D Human Anatomy & Living Physiology Atlas
// Integrates BodyParts3D & HuBMAP FMA concepts (ashemag/human-atlas, ImliStack/Body-Atlas-3D)
// and OpenStax Living Anatomy physiology (FreedomIntelligence/BodyVista)

export type AnatomySystemId =
  | 'all'
  | 'cardiovascular'
  | 'respiratory'
  | 'nervous'
  | 'digestive'
  | 'urinary'
  | 'skeletal'
  | 'muscular'
  | 'endocrine'
  | 'reproductive'
  | 'integumentary';

export type AnatomyRegionId = 'whole' | 'head' | 'thorax' | 'abdomen' | 'upper' | 'lower';

export interface AnatomyQuizItem {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface FindStructureQuizItem {
  targetOrganId: string;
  title: string;
  latin: string;
  fmaId: string;
  system: Exclude<AnatomySystemId, 'all'>;
  hint: string;
}

export interface AnatomyOrgan2D {
  id: string;
  name: string;
  latinName: string;
  fmaId: string;
  system: Exclude<AnatomySystemId, 'all'>;
  region: Exclude<AnatomyRegionId, 'whole'>;
  regionLabel: string;
  organModelKey?: string;
  cx: number;
  cy: number;
  summary: string;
  physiologyRole: string;
  examFacts: string[];
  vitalsLabel: string;
  microTopicTitle: string;
  microFacts: string[];
  quiz: AnatomyQuizItem[];
}

export const ANATOMY_SYSTEM_OPTIONS: Array<{
  id: AnatomySystemId;
  label: string;
  latin: string;
  color: string;
}> = [
  { id: 'all', label: 'All Systems', latin: 'Corpus Humanum', color: '#ea580c' },
  { id: 'cardiovascular', label: 'Cardiovascular', latin: 'Systema cardiovasculare', color: '#dc2626' },
  { id: 'respiratory', label: 'Respiratory', latin: 'Systema respiratorium', color: '#0284c7' },
  { id: 'nervous', label: 'Nervous & Sensory', latin: 'Systema nervosum', color: '#ca8a04' },
  { id: 'digestive', label: 'Digestive Tract', latin: 'Systema digestorium', color: '#16a34a' },
  { id: 'urinary', label: 'Urinary System', latin: 'Systema urinarium', color: '#7c3aed' },
  { id: 'skeletal', label: 'Skeletal Frame', latin: 'Systema skeletale', color: '#94a3b8' },
  { id: 'muscular', label: 'Muscular System', latin: 'Systema musculare', color: '#b84a45' },
  { id: 'endocrine', label: 'Endocrine & Lymph', latin: 'Systema endocrinum', color: '#0d9488' },
  { id: 'reproductive', label: 'Reproductive', latin: 'Systema genitale', color: '#db2777' },
  { id: 'integumentary', label: 'Body Surface', latin: 'Integumentum', color: '#c4a484' },
];

export const ANATOMY_REGION_VIEWS: Record<
  AnatomyRegionId,
  { label: string; latin: string; viewBox: string }
> = {
  whole: { label: 'Whole Body', latin: 'Corpus totum', viewBox: '0 0 520 960' },
  head: { label: 'Head & Neck', latin: 'Caput et collum', viewBox: '160 15 200 205' },
  thorax: { label: 'Thorax', latin: 'Thorax', viewBox: '132 158 256 205' },
  abdomen: { label: 'Abdomen & Pelvis', latin: 'Abdomen et pelvis', viewBox: '135 268 250 235' },
  upper: { label: 'Upper Limbs', latin: 'Membra superiora', viewBox: '15 160 490 410' },
  lower: { label: 'Lower Limbs', latin: 'Membra inferiora', viewBox: '128 425 264 520' },
};

export const ACTIVITY_PRESETS = [
  { id: 'sleep', label: 'Deep Rest', bpm: 56, svMl: 76, bp: '108/68' },
  { id: 'rest', label: 'Resting', bpm: 72, svMl: 70, bp: '120/80' },
  { id: 'walk', label: 'Brisk Walk', bpm: 112, svMl: 86, bp: '138/82' },
  { id: 'sprint', label: 'Sprint Peak', bpm: 164, svMl: 105, bp: '164/86' },
] as const;

export const BODY_ATLAS_FIND_QUIZ: FindStructureQuizItem[] = [
  { targetOrganId: 'heart', title: 'Heart', latin: 'Cor', fmaId: 'FMA:7088', system: 'cardiovascular', hint: 'Behind the breastbone, apex tipped toward the anatomical left.' },
  { targetOrganId: 'brain', title: 'Brain', latin: 'Encephalon', fmaId: 'FMA:50801', system: 'nervous', hint: 'Encased inside the cranial cavity of the skull.' },
  { targetOrganId: 'lungs', title: 'Lungs', latin: 'Pulmones', fmaId: 'FMA:7309', system: 'respiratory', hint: 'Paired spongy lobes filling either side of the ribcage.' },
  { targetOrganId: 'liver', title: 'Liver', latin: 'Hepar', fmaId: 'FMA:7197', system: 'digestive', hint: 'Large wedge under the right ribs, just beneath the diaphragm.' },
  { targetOrganId: 'stomach', title: 'Stomach', latin: 'Gaster', fmaId: 'FMA:7148', system: 'digestive', hint: 'J-shaped muscular sac tucked under the left ribs.' },
  { targetOrganId: 'kidneys', title: 'Kidneys', latin: 'Renes', fmaId: 'FMA:7204', system: 'urinary', hint: 'Paired bean-shaped organs flanking the lumbar spine.' },
  { targetOrganId: 'bladder', title: 'Urinary Bladder', latin: 'Vesica urinaria', fmaId: 'FMA:15900', system: 'urinary', hint: 'Low in the anterior pelvis behind the pubic arch.' },
  { targetOrganId: 'spleen', title: 'Spleen', latin: 'Lien', fmaId: 'FMA:7196', system: 'endocrine', hint: 'Small lymphatic organ tucked lateral to the stomach under the left ribs.' },
  { targetOrganId: 'airway', title: 'Trachea & Larynx', latin: 'Trachea', fmaId: 'FMA:7394', system: 'respiratory', hint: 'Cartilage-ringed windpipe descending through the midline neck.' },
  { targetOrganId: 'aorta', title: 'Aorta', latin: 'Aorta', fmaId: 'FMA:3734', system: 'cardiovascular', hint: 'Arches upward out of the left ventricle before descending past the spine.' },
  { targetOrganId: 'skull', title: 'Skull & Cranium', latin: 'Cranium', fmaId: 'FMA:46565', system: 'skeletal', hint: '22 interlocking cranial and facial bones at the top of the axial skeleton.' },
  { targetOrganId: 'ribcage', title: 'Ribcage & Sternum', latin: 'Cavea thoracis', fmaId: 'FMA:7574', system: 'skeletal', hint: '12 pairs of curved ribs meeting the central breastbone.' },
  { targetOrganId: 'spine', title: 'Vertebral Column', latin: 'Columna vertebralis', fmaId: 'FMA:13478', system: 'skeletal', hint: 'Segmented column of 33 vertebrae down the posterior midline.' },
  { targetOrganId: 'pelvis', title: 'Pelvis & Sacrum', latin: 'Pelvis', fmaId: 'FMA:16585', system: 'skeletal', hint: 'Bony basin linking the lower spine to both femurs.' },
  { targetOrganId: 'femur', title: 'Femur (Lower Limb)', latin: 'Os femoris', fmaId: 'FMA:9611', system: 'skeletal', hint: 'Longest and strongest bone of the thigh.' },
  { targetOrganId: 'pancreas', title: 'Pancreas', latin: 'Pancreas', fmaId: 'FMA:7198', system: 'digestive', hint: 'Elongated gland running horizontally behind the stomach.' },
  { targetOrganId: 'gallbladder', title: 'Gallbladder', latin: 'Vesica biliaris', fmaId: 'FMA:7202', system: 'digestive', hint: 'Small green pear-shaped sac nestled under the right lobe of the liver.' },
  { targetOrganId: 'intestines', title: 'Intestines', latin: 'Intestina', fmaId: 'FMA:7200', system: 'digestive', hint: 'Coiled small intestine framed by the large colon filling the lower abdomen.' },
];

export const ORGANS_2D: AnatomyOrgan2D[] = [
  {
    id: 'heart',
    name: 'Heart (4-Chamber Pump)',
    latinName: 'Cor',
    fmaId: 'FMA:7088',
    system: 'cardiovascular',
    region: 'thorax',
    regionLabel: 'Thorax · Mediastinum',
    organModelKey: 'heart',
    cx: 274,
    cy: 250,
    summary: 'Fist-sized four-chamber myogenic pump driving pulmonary and systemic double circulation.',
    physiologyRole:
      'SA node initiates atrial systole (P wave), AV bundle delays and triggers ventricular ejection (QRS complex), followed by valve closure and diastolic filling (T wave).',
    examFacts: [
      'Double circulation keeps oxygenated (left) and deoxygenated (right) blood separate.',
      'Left ventricle myocardium is ~3x thicker than the right ventricle for systemic resistance.',
      'S1 Lub = AV (mitral/tricuspid) valve closure; S2 Dub = aortic/pulmonary semilunar closure.',
    ],
    vitalsLabel: 'SA Node Pacemaker · ~100,000 beats/day · ~5 L/min at rest',
    microTopicTitle: 'Vessel Wall & Valve Mechanics (BodyVista)',
    microFacts: [
      'Arterial and venous walls have three tunics: tunica intima, tunica media, and tunica externa.',
      'Smooth muscle in tunica media regulates vessel lumen diameter and peripheral resistance.',
      'Coronary arteries fill mainly during ventricular diastole when myocardium relaxes.',
    ],
    quiz: [
      {
        question: 'Which layer of blood vessels contains smooth muscle that regulates vessel diameter?',
        options: ['Tunica externa', 'Tunica media', 'Capillary lumen'],
        answerIndex: 1,
        explanation: 'Smooth muscle in the middle layer (tunica media) contracts or relaxes to control blood pressure.',
      },
      {
        question: 'Which wave on an ECG marks ventricular depolarization right before ejection?',
        options: ['P wave', 'QRS complex', 'T wave'],
        answerIndex: 1,
        explanation: 'The sharp QRS spike marks rapid ventricular depolarization spreading through Purkinje fibers.',
      },
    ],
  },
  {
    id: 'aorta',
    name: 'Aorta & Arterial Tree',
    latinName: 'Aorta et Arteriae',
    fmaId: 'FMA:3734',
    system: 'cardiovascular',
    region: 'thorax',
    regionLabel: 'Thorax & Abdomen · Systemic',
    cx: 264,
    cy: 222,
    summary: 'Largest elastic artery arching out of the left ventricle and branching to head, arms, viscera, and legs.',
    physiologyRole:
      'Elastic recoil (Windkessel effect) converts pulsatile left ventricular ejection into continuous systemic arterial perfusion during diastole.',
    examFacts: [
      'Three branches of the aortic arch: brachiocephalic trunk, left common carotid, left subclavian.',
      'Thoracic aorta passes through the aortic hiatus of the diaphragm at T12 to become abdominal aorta.',
      'Bifurcates at L4 into right and left common iliac arteries supplying pelvis and lower limbs.',
    ],
    vitalsLabel: 'Lumen ~2.5 cm · Peak systolic flow >1.0 m/s',
    microTopicTitle: 'Elastic vs Muscular Arteries',
    microFacts: [
      'Conducting arteries (aorta, carotids) hold dense elastin lamellae to buffer systolic pressure spikes.',
      'Distributing muscular arteries (brachial, femoral) tune regional organ blood flow.',
      'Arterioles act as primary resistance vessels governing total peripheral resistance.',
    ],
    quiz: [
      {
        question: 'Which aortic property keeps blood flowing forward even during ventricular diastole?',
        options: ['Elastic recoil of arterial wall', 'Venous one-way valves', 'Skeletal muscle pump'],
        answerIndex: 0,
        explanation: 'The elastic Windkessel distension during systole recoils during diastole to sustain diastolic pressure.',
      },
    ],
  },
  {
    id: 'veins',
    name: 'Venae Cavae & Venous Tree',
    latinName: 'Venae Cavae',
    fmaId: 'FMA:4720',
    system: 'cardiovascular',
    region: 'thorax',
    regionLabel: 'Systemic Venous Return',
    cx: 250,
    cy: 235,
    summary: 'Low-pressure capacitance network collecting deoxygenated blood into the right atrium via superior & inferior venae cavae.',
    physiologyRole:
      'One-way semilunar venous valves paired with skeletal muscle contraction and negative thoracic inspiratory pressure drive venous return.',
    examFacts: [
      'Superior vena cava drains head, neck, and upper limbs via brachiocephalic veins.',
      'Inferior vena cava ascends retroperitoneally right of the abdominal aorta to the right atrium.',
      'Veins hold ~60–65% of total blood volume at any instant (capacitance vessels).',
    ],
    vitalsLabel: 'Central Venous Pressure ~2–8 mmHg',
    microTopicTitle: 'Venous Valves & Skeletal Pump',
    microFacts: [
      'Thin tunica media and wider lumen make veins highly compliant reservoirs.',
      'Calf muscle contraction compresses deep tibial veins, driving blood upward past one-way valves.',
    ],
    quiz: [
      {
        question: 'Which vessel returns venous blood from the lower body and abdomen directly to the right atrium?',
        options: ['Pulmonary vein', 'Inferior vena cava', 'Hepatic portal vein'],
        answerIndex: 1,
        explanation: 'The inferior vena cava pierces the diaphragm at T8 and enters the posterior-inferior right atrium.',
      },
    ],
  },
  {
    id: 'lungs',
    name: 'Lungs & Bronchial Tree',
    latinName: 'Pulmones',
    fmaId: 'FMA:7309',
    system: 'respiratory',
    region: 'thorax',
    regionLabel: 'Thorax · Pleural Cavities',
    organModelKey: 'lungs',
    cx: 232,
    cy: 225,
    summary: 'Paired spongy respiratory organs housing ~300 million alveoli across 70 m² of gas-exchange surface.',
    physiologyRole:
      'Diaphragm flattening and ribcage elevation drop intrapulmonary pressure below atmospheric pressure, drawing O₂ to alveolar-capillary membranes.',
    examFacts: [
      'Right lung has 3 lobes (superior, middle, inferior); left lung has 2 lobes + cardiac notch.',
      'Right main bronchus is wider, shorter, and more vertical than the left main bronchus.',
      'Type II pneumocytes secrete pulmonary surfactant to lower alveolar surface tension.',
    ],
    vitalsLabel: 'Tidal Volume ~500 mL · Total Capacity ~5.8 L · ~20,000 breaths/day',
    microTopicTitle: 'Alveolar Gas Exchange (BodyVista)',
    microFacts: [
      'Oxygen and carbon dioxide cross the ~0.5 µm respiratory membrane down partial-pressure gradients.',
      'Most CO₂ travels in venous blood as bicarbonate (HCO₃⁻) catalyzed by carbonic anhydrase.',
      'Surfactant prevents alveolar collapse (atelectasis) at the end of expiration.',
    ],
    quiz: [
      {
        question: 'What is the direct physical driving force for alveolar O₂/CO₂ gas exchange?',
        options: ['Gas partial-pressure gradient', 'Active ATP pumping', 'Hemoglobin color'],
        answerIndex: 0,
        explanation: 'Gases passively diffuse across the thin alveolar-capillary membrane from high to low partial pressure.',
      },
      {
        question: 'Why does the left lung have two lobes instead of three?',
        options: ['Liver elevation', 'Cardiac notch for the heart', 'Spleen impression'],
        answerIndex: 1,
        explanation: 'The heart tilts into the left hemithorax, creating the cardiac notch in the left lung.',
      },
    ],
  },
  {
    id: 'airway',
    name: 'Larynx & Trachea',
    latinName: 'Larynx et Trachea',
    fmaId: 'FMA:7394',
    system: 'respiratory',
    region: 'head',
    regionLabel: 'Neck & Upper Thorax',
    organModelKey: 'larynx',
    cx: 260,
    cy: 162,
    summary: 'Cartilage-supported airway conducting air into bronchi while guarding against aspiration and generating speech.',
    physiologyRole:
      'Epiglottis seals the laryngeal inlet during swallowing; 16–20 C-shaped hyaline cartilage rings keep the trachea patent under negative inspiratory pressure.',
    examFacts: [
      'Divides at the carina (T4–T5 sternal angle) into right and left primary bronchi.',
      'Pseudostratified ciliated columnar epithelium clears mucus via the mucociliary escalator.',
      'Vocal cords span between thyroid and arytenoid cartilages.',
    ],
    vitalsLabel: 'Vocal Fold Vibration 100–250 Hz · Tracheal Length ~11 cm',
    microTopicTitle: 'Ciliated Respiratory Epithelium',
    microFacts: [
      'Goblet cells secrete sticky mucus trapping inhaled particulates and pathogens.',
      'Cilia beat upward continuously to propel mucus toward the pharynx.',
    ],
    quiz: [
      {
        question: 'Why are tracheal cartilage rings C-shaped rather than complete circles?',
        options: ['Allow posterior esophagus expansion during swallowing', 'Increase lung weight', 'Produce vocal pitch'],
        answerIndex: 0,
        explanation: 'The open posterior trachealis muscle lets the esophagus bulge forward as food boluses pass.',
      },
    ],
  },
  {
    id: 'brain',
    name: 'Brain (Encephalon)',
    latinName: 'Encephalon',
    fmaId: 'FMA:50801',
    system: 'nervous',
    region: 'head',
    regionLabel: 'Head · Cranial Cavity',
    organModelKey: 'brain',
    cx: 260,
    cy: 74,
    summary: 'Command center of ~86 billion neurons coordinating cognition, sensory maps, motor output, and autonomic life support.',
    physiologyRole:
      'Cerebral cortex integrates conscious perception and voluntary movement while cerebellum refines balance and medulla oblongata paces breathing and heart rate.',
    examFacts: [
      'Four cerebral lobes: Frontal (executive/motor), Parietal (somatosensory), Temporal (auditory/memory), Occipital (vision).',
      'Blood-brain barrier tight junctions selectively regulate molecular entry from capillaries.',
      'Receives ~15% of cardiac output and consumes ~20% of resting oxygen & glucose.',
    ],
    vitalsLabel: '~86 Billion Neurons · Mass ~1.4 kg · ~20 W Power',
    microTopicTitle: 'Chemical Synapse Transmission (BodyVista)',
    microFacts: [
      'Action potentials arriving at axon terminals open voltage-gated Ca²⁺ channels.',
      'Ca²⁺ influx triggers synaptic vesicle fusion and neurotransmitter release into the cleft.',
      'CSF circulates through lateral, third, and fourth ventricles cushioning the CNS.',
    ],
    quiz: [
      {
        question: 'Which ion influx at the presynaptic axon terminal directly triggers vesicle fusion?',
        options: ['Calcium (Ca²⁺)', 'Chloride (Cl⁻)', 'Iron (Fe²⁺)'],
        answerIndex: 0,
        explanation: 'Voltage-gated Ca²⁺ entry signals SNARE proteins to release neurotransmitter into the cleft.',
      },
      {
        question: 'Which brainstem region houses primary cardiac and respiratory rhythm centers?',
        options: ['Medulla oblongata', 'Cerebellum', 'Corpus callosum'],
        answerIndex: 0,
        explanation: 'The medulla oblongata regulates autonomic heart rate, vessel tone, and breathing drive.',
      },
    ],
  },
  {
    id: 'eyes',
    name: 'Eyes & Visual Pathway',
    latinName: 'Oculi',
    fmaId: 'FMA:54448',
    system: 'nervous',
    region: 'head',
    regionLabel: 'Head · Orbital Cavities',
    organModelKey: 'eye',
    cx: 260,
    cy: 103,
    summary: 'Paired optical spheres focusing light onto rod and cone photoreceptors via cornea, iris, and crystalline lens.',
    physiologyRole:
      'Cornea provides ~70% of refractive power while ciliary muscle alters lens curvature for accommodation; retinal ganglion axons form the optic nerve (CN II).',
    examFacts: [
      'Three globe layers: fibrous (sclera/cornea), vascular (choroid/iris), neural (retina).',
      'Fovea centralis contains densely packed cones for sharpest high-acuity color vision.',
      'Six extraocular muscles (4 recti + 2 obliques) control conjugate gaze.',
    ],
    vitalsLabel: 'Globe Diameter ~24 mm · 6 Extraocular Muscles/Eye',
    microTopicTitle: 'Photoreceptor Transduction',
    microFacts: [
      'Rods mediate dim-light scotopic vision via rhodopsin; cones mediate bright trichromatic vision.',
      'Optic disc lacks photoreceptors, forming the physiological blind spot.',
    ],
    quiz: [
      {
        question: 'Which retinal region contains only cones and provides maximum visual acuity?',
        options: ['Optic disc', 'Fovea centralis', 'Ciliary body'],
        answerIndex: 1,
        explanation: 'The fovea centralis in the macula has densely packed cones with direct 1:1 bipolar wiring.',
      },
    ],
  },
  {
    id: 'spinal_cord',
    name: 'Spinal Cord & Nerves',
    latinName: 'Medulla spinalis',
    fmaId: 'FMA:7647',
    system: 'nervous',
    region: 'thorax',
    regionLabel: 'Vertebral Canal & Periphery',
    cx: 260,
    cy: 270,
    summary: 'Conduit of 31 spinal nerve pairs linking brain circuits to limb musculature, dermatomes, and visceral plexuses.',
    physiologyRole:
      'Dorsal roots carry incoming sensory afferents while ventral roots carry outgoing somatic motor fibers; spinal reflex arcs bypass cortex for millisecond withdrawal.',
    examFacts: [
      '31 segments: 8 cervical, 12 thoracic, 5 lumbar, 5 sacral, 1 coccygeal.',
      'Ends in adults at L1–L2 as the conus medullaris; lumbar roots continue as cauda equina.',
      'Lumbar puncture is safely performed below L3–L4 to avoid cord injury.',
    ],
    vitalsLabel: '31 Spinal Nerve Pairs · Signal Speed up to 120 m/s',
    microTopicTitle: 'Saltatory Myelin Conduction',
    microFacts: [
      'Oligodendrocytes (CNS) and Schwann cells (PNS) wrap axons in insulating myelin.',
      'Action potentials jump node-to-node across Nodes of Ranvier.',
    ],
    quiz: [
      {
        question: 'Where does the adult spinal cord typically terminate as the conus medullaris?',
        options: ['L1–L2 vertebral level', 'C7 vertebral level', 'S4 vertebral level'],
        answerIndex: 0,
        explanation: 'Because the spine grows faster than the cord, the conus medullaris sits at L1–L2 in adults.',
      },
    ],
  },
  {
    id: 'liver',
    name: 'Liver (Hepar)',
    latinName: 'Hepar',
    fmaId: 'FMA:7197',
    system: 'digestive',
    region: 'abdomen',
    regionLabel: 'Abdomen · Right Upper Quadrant',
    organModelKey: 'liver',
    cx: 235,
    cy: 300,
    summary: 'Largest internal gland receiving nutrient-rich portal venous blood to metabolize carbohydrates, proteins, lipids, and toxins.',
    physiologyRole:
      'Secretes bile salts for lipid emulsification, buffers blood glucose via glycogenolysis/gluconeogenesis, synthesizes albumin & clotting factors, and converts NH₃ to urea.',
    examFacts: [
      'Dual blood supply: hepatic portal vein (~75%, nutrient-rich) + hepatic artery (~25%, O₂-rich).',
      'Bile emulsifies fat droplets physically; it contains no digestive enzymes.',
      'Capable of remarkable hepatocyte regeneration after partial resection.',
    ],
    vitalsLabel: 'Mass ~1.5 kg · >500 Metabolic Roles · ~1.4 L/min Blood Flow',
    microTopicTitle: 'Hepatic Lobule & Kupffer Cells',
    microFacts: [
      'Hexagonal lobules route mixed portal + arterial blood through sinusoids to a central vein.',
      'Resident Kupffer macrophages clear bacteria and aged erythrocytes from portal blood.',
    ],
    quiz: [
      {
        question: 'Which vessel delivers ~75% of the liver’s blood supply directly from the GI tract?',
        options: ['Hepatic portal vein', 'Inferior vena cava', 'Celiac trunk'],
        answerIndex: 0,
        explanation: 'Absorbed sugars and amino acids flow through the hepatic portal vein before systemic distribution.',
      },
    ],
  },
  {
    id: 'gallbladder',
    name: 'Gallbladder & Biliary Tree',
    latinName: 'Vesica biliaris',
    fmaId: 'FMA:7202',
    system: 'digestive',
    region: 'abdomen',
    regionLabel: 'Abdomen · Subhepatic Fossa',
    organModelKey: 'gallbladder',
    cx: 232,
    cy: 332,
    summary: 'Pear-shaped muscular sac concentrating hepatic bile up to 10x and contracting after fatty meals.',
    physiologyRole:
      'Cholecystokinin (CCK) released by duodenal I-cells triggers gallbladder contraction and Sphincter of Oddi relaxation.',
    examFacts: [
      'Connects via the cystic duct to the common hepatic duct forming the common bile duct.',
      'Joins the main pancreatic duct at the hepatopancreatic ampulla entering the duodenum.',
    ],
    vitalsLabel: 'Capacity ~50 mL Bile · Length ~8 cm',
    microTopicTitle: 'Bile Concentration & Micelles',
    microFacts: [
      'Epithelial Na⁺/Cl⁻ transport osmotically concentrates bile salts, cholesterol, and bilirubin.',
      'Amphipathic bile salts stabilize fat droplets into mixed micelles for lipase digestion.',
    ],
    quiz: [
      {
        question: 'Which gut hormone triggers gallbladder contraction in response to dietary fat?',
        options: ['Cholecystokinin (CCK)', 'Insulin', 'Aldosterone'],
        answerIndex: 0,
        explanation: 'CCK contracts the gallbladder and relaxes the hepatopancreatic sphincter to deliver bile.',
      },
    ],
  },
  {
    id: 'stomach',
    name: 'Stomach (Gaster)',
    latinName: 'Gaster',
    fmaId: 'FMA:7148',
    system: 'digestive',
    region: 'abdomen',
    regionLabel: 'Abdomen · Left Upper Quadrant',
    organModelKey: 'stomach',
    cx: 286,
    cy: 318,
    summary: 'J-shaped muscular acid-enzymatic chamber churning food boluses into acidic chyme.',
    physiologyRole:
      'Parietal cells pump HCl (pH 1.5–2.0) and intrinsic factor while chief cells release pepsinogen activated to pepsin for protein cleavage.',
    examFacts: [
      'Three smooth muscle layers (longitudinal, circular, oblique) drive vigorous mechanical mixing.',
      'Intrinsic factor is mandatory for Vitamin B₁₂ absorption in the terminal ileum.',
      'Bicarbonate-rich mucus barrier prevents autodigestion of gastric mucosa.',
    ],
    vitalsLabel: 'Gastric pH 1.5–2.2 · Distensible Capacity ~1.5 L',
    microTopicTitle: 'Gastric Gland Cell Specialization',
    microFacts: [
      'Parietal cells secrete H⁺ via H⁺/K⁺ ATPase proton pumps.',
      'G-cells in the pyloric antrum secrete gastrin to stimulate acid release.',
    ],
    quiz: [
      {
        question: 'Which stomach cell secretes HCl and intrinsic factor for Vitamin B₁₂ absorption?',
        options: ['Chief cell', 'Parietal cell', 'Goblet cell'],
        answerIndex: 1,
        explanation: 'Parietal (oxyntic) cells pump gastric HCl and produce intrinsic factor.',
      },
    ],
  },
  {
    id: 'pancreas',
    name: 'Pancreas',
    latinName: 'Pancreas',
    fmaId: 'FMA:7198',
    system: 'digestive',
    region: 'abdomen',
    regionLabel: 'Abdomen · Retroperitoneal',
    organModelKey: 'pancreas',
    cx: 266,
    cy: 336,
    summary: 'Dual exocrine-endocrine retroperitoneal gland supplying digestive enzymes and blood-glucose hormones.',
    physiologyRole:
      'Exocrine acini release trypsinogen, amylase, lipase, and HCO₃⁻ into the duodenum while endocrine Islets of Langerhans secrete insulin and glucagon.',
    examFacts: [
      'Beta cells secrete insulin (lowers blood glucose); Alpha cells secrete glucagon (raises glucose).',
      'Secretin stimulates pancreatic duct cells to pour alkaline bicarbonate to neutralize gastric chyme.',
    ],
    vitalsLabel: 'Length ~15 cm · ~1.5 L Pancreatic Juice/day',
    microTopicTitle: 'Islets of Langerhans & Acini',
    microFacts: [
      'Exocrine acini comprise ~98% of pancreatic mass; endocrine islets comprise ~2%.',
      'Enterokinase in the duodenal brush border activates trypsinogen -> trypsin.',
    ],
    quiz: [
      {
        question: 'Which hormone from pancreatic beta cells lowers blood glucose after a meal?',
        options: ['Glucagon', 'Insulin', 'Cortisol'],
        answerIndex: 1,
        explanation: 'Insulin promotes GLUT4 glucose uptake in muscle/adipose and liver glycogen storage.',
      },
    ],
  },
  {
    id: 'intestines',
    name: 'Small & Large Intestines',
    latinName: 'Intestina',
    fmaId: 'FMA:7200',
    system: 'digestive',
    region: 'abdomen',
    regionLabel: 'Abdomen · Peritoneal Frame',
    organModelKey: 'intestines',
    cx: 260,
    cy: 392,
    summary: 'Over 7 meters of absorptive coils and framing colon reclaiming nutrients, electrolytes, and water.',
    physiologyRole:
      'Small intestine (duodenum, jejunum, ileum) completes digestion and nutrient absorption via villi; large intestine reclaims water and hosts gut microbiota.',
    examFacts: [
      'Plicae circulares, villi, and apical microvilli expand absorptive surface >600x.',
      'Large intestine bears three longitudinal muscle bands (taeniae coli) and haustra.',
      'Gut microbiota synthesize Vitamin K and short-chain fatty acids.',
    ],
    vitalsLabel: 'Small Intestine ~6 m · Large Intestine ~1.5 m',
    microTopicTitle: 'Intestinal Villi & Lacteal Absorption (BodyVista)',
    microFacts: [
      'Each villus houses a capillary loop (sugars/amino acids) and a lymphatic lacteal (chylomicrons).',
      'Brush-border disaccharidases & peptidases finalize digestion right on microvilli.',
    ],
    quiz: [
      {
        question: 'Which structure inside each intestinal villus absorbs large chylomicron lipids?',
        options: ['Central lymphatic lacteal', 'Renal glomerulus', 'Hepatic artery'],
        answerIndex: 0,
        explanation: 'Large lipid chylomicrons enter permeable central lacteals before reaching thoracic duct lymph.',
      },
    ],
  },
  {
    id: 'esophagus',
    name: 'Esophagus',
    latinName: 'Oesophagus',
    fmaId: 'FMA:7131',
    system: 'digestive',
    region: 'thorax',
    regionLabel: 'Posterior Mediastinum',
    organModelKey: 'esophagus',
    cx: 260,
    cy: 215,
    summary: '25 cm fibromuscular conduit propelling swallowed food boluses from pharynx to stomach via peristalsis.',
    physiologyRole:
      'Coordinated primary peristaltic waves propel food downward regardless of gravity; lower esophageal sphincter prevents acid reflux.',
    examFacts: [
      'Upper third is skeletal muscle (voluntary swallow initiation); lower third is smooth muscle.',
      'Passes posterior to the trachea and left atrium before piercing the diaphragm at T10.',
    ],
    vitalsLabel: 'Length ~25 cm · Bolus Transit ~6–8 sec',
    microTopicTitle: 'Peristaltic Wave Mechanics',
    microFacts: [
      'Circular muscle contracts behind the bolus while longitudinal muscle shortens ahead.',
    ],
    quiz: [
      {
        question: 'At which vertebral level does the esophagus pierce the diaphragm to enter the stomach?',
        options: ['T8', 'T10', 'T12'],
        answerIndex: 1,
        explanation: 'Classic anatomy mnemonic: I Ate 10 Eggs At 12 (IVC T8, Esophagus T10, Aorta T12).',
      },
    ],
  },
  {
    id: 'kidneys',
    name: 'Kidneys & Nephrons',
    latinName: 'Renes',
    fmaId: 'FMA:7204',
    system: 'urinary',
    region: 'abdomen',
    regionLabel: 'Retroperitoneum · T12–L3',
    organModelKey: 'kidneys',
    cx: 226,
    cy: 342,
    summary: 'Paired bean-shaped filtration organs containing ~1 million nephrons each regulating blood volume, pH, and osmolality.',
    physiologyRole:
      'Filters ~180 L/day of plasma across glomerular capillaries, then reabsorbs 99% of water, glucose, and essential electrolytes along renal tubules.',
    examFacts: [
      'Right kidney sits slightly lower than left kidney due to the large right lobe of the liver.',
      'Countercurrent multiplier in Loop of Henle establishes medullary osmotic gradient.',
      'Secrete erythropoietin (RBC production) and renin (blood pressure regulation).',
    ],
    vitalsLabel: 'GFR ~125 mL/min · 180 L Filtrate/day -> ~1.5 L Urine',
    microTopicTitle: 'Nephron Ultrafiltration Unit (BodyVista)',
    microFacts: [
      'Renal corpuscle = Glomerulus + Bowman’s capsule; normal barrier blocks RBCs & albumin.',
      'ADH (Vasopressin) inserts aquaporin-2 channels into collecting ducts to conserve water.',
    ],
    quiz: [
      {
        question: 'Why does the right kidney sit slightly lower than the left kidney?',
        options: ['Presence of the right lobe of liver above it', 'Spleen position', 'Descending aorta'],
        answerIndex: 0,
        explanation: 'The large liver right lobe occupies the right upper quadrant, pushing the right kidney lower.',
      },
    ],
  },
  {
    id: 'bladder',
    name: 'Urinary Bladder & Ureters',
    latinName: 'Vesica urinaria',
    fmaId: 'FMA:15900',
    system: 'urinary',
    region: 'abdomen',
    regionLabel: 'Pelvic Cavity',
    organModelKey: 'bladder',
    cx: 260,
    cy: 472,
    summary: 'Distensible muscular pelvic reservoir lined by transitional urothelium collecting urine from both ureters.',
    physiologyRole:
      'Detrusor smooth muscle relaxes during bladder filling under sympathetic tone and contracts during micturition under parasympathetic control.',
    examFacts: [
      'Urothelium flattens and rugae unfold smoothly as volume rises from 0 to ~500 mL.',
      'Ureters enter obliquely through the detrusor wall, preventing vesicoureteral reflux.',
    ],
    vitalsLabel: 'Capacity ~400–600 mL · 2 Retroperitoneal Ureters',
    microTopicTitle: 'Transitional Urothelium',
    microFacts: [
      'Umbrella cells at the luminal surface have uroplakin plaques resisting hypertonic urine.',
    ],
    quiz: [
      {
        question: 'Which specialized epithelium allows the bladder wall to stretch without tearing?',
        options: ['Stratified squamous', 'Transitional urothelium', 'Simple ciliated'],
        answerIndex: 1,
        explanation: 'Transitional epithelium shifts from dome-shaped to flattened cells as the bladder distends.',
      },
    ],
  },
  {
    id: 'spleen',
    name: 'Spleen (Lien)',
    latinName: 'Lien',
    fmaId: 'FMA:7196',
    system: 'endocrine',
    region: 'abdomen',
    regionLabel: 'Left Upper Quadrant · Ribs 9–11',
    organModelKey: 'spleen',
    cx: 312,
    cy: 316,
    summary: 'Largest secondary lymphoid organ filtering aging erythrocytes and mounting immune defenses against blood-borne microbes.',
    physiologyRole:
      'Red pulp macrophages cull senescent RBCs and recycle heme iron while white pulp lymphoid follicles activate B and T lymphocytes.',
    examFacts: [
      'Tucked posterolateral to the stomach beneath ribs 9–11 on the left side.',
      'Stores platelets and blood monocytes ready for rapid tissue repair deployment.',
    ],
    vitalsLabel: 'Length ~11 cm · Weight ~150 g',
    microTopicTitle: 'Red Pulp vs White Pulp',
    microFacts: [
      'Red pulp contains splenic cords and sinusoids screening deformable red blood cells.',
      'White pulp forms periarteriolar lymphoid sheaths around central arterioles.',
    ],
    quiz: [
      {
        question: 'What is the main cellular function of splenic red pulp?',
        options: ['Bile secretion', 'Culling aged red blood cells and recycling iron', 'Insulin release'],
        answerIndex: 1,
        explanation: 'Macrophages in splenic red pulp engulf fragile old RBCs and salvage hemoglobin iron.',
      },
    ],
  },
  {
    id: 'endocrine',
    name: 'Endocrine Glands (Adrenals · Pituitary · Thymus)',
    latinName: 'Glandulae endocrinae',
    fmaId: 'FMA:260678',
    system: 'endocrine',
    region: 'thorax',
    regionLabel: 'Head, Mediastinum & Retroperitoneum',
    cx: 260,
    cy: 210,
    summary: 'Ductless hormone glands (pituitary, pineal, thymus, adrenals) coordinating stress, T-cell maturation, and homeostasis.',
    physiologyRole:
      'Adrenal cortex secretes cortisol and aldosterone while medulla releases epinephrine/norepinephrine; thymus educates T lymphocytes during development.',
    examFacts: [
      'Pituitary sits inside the sella turcica of the sphenoid bone below the hypothalamus.',
      'Thymus reaches peak activity in childhood before gradual fatty involution after puberty.',
    ],
    vitalsLabel: 'HPA Stress Axis · Sympathetic Catecholamines',
    microTopicTitle: 'Negative Feedback Hormonal Axes',
    microFacts: [
      'Hypothalamic releasing hormones regulate anterior pituitary tropins via hypophyseal portal vessels.',
    ],
    quiz: [
      {
        question: 'Where is the thymus located within the human body?',
        options: ['Anterior superior mediastinum behind sternum', 'Posterior fossa of skull', 'Pelvic cavity'],
        answerIndex: 0,
        explanation: 'The bilobed thymus sits behind the manubrium anterior to the great cardiac vessels.',
      },
    ],
  },
  {
    id: 'skull',
    name: 'Skull & Mandible',
    latinName: 'Cranium et Mandibula',
    fmaId: 'FMA:46565',
    system: 'skeletal',
    region: 'head',
    regionLabel: 'Head · Axial Skeleton',
    cx: 260,
    cy: 90,
    summary: '22 tightly sutured cranial and facial bones encasing the brain plus the freely hinged mandible.',
    physiologyRole:
      'Protects cerebral lobes, eyes, and inner ear labyrinths while providing strong anchor ridges for mastication and facial muscles.',
    examFacts: [
      '8 neurocranial bones (frontal, 2 parietal, 2 temporal, occipital, sphenoid, ethmoid).',
      '14 facial bones; mandible forms the only synovial joint (TMJ) in the skull.',
    ],
    vitalsLabel: '22 Bones (+6 Ear Ossicles) · Synarthrodial Sutures',
    microTopicTitle: 'Cranial Sutures & Fontanelles',
    microFacts: [
      'Fibrous sutures (coronal, sagittal, lambdoid) allow infant skull growth before ossifying.',
    ],
    quiz: [
      {
        question: 'Which bone is the only movable bone of the adult human skull?',
        options: ['Maxilla', 'Mandible', 'Zygomatic bone'],
        answerIndex: 1,
        explanation: 'The mandible articulates with the temporal bone via the temporomandibular joint.',
      },
    ],
  },
  {
    id: 'ribcage',
    name: 'Ribcage, Sternum & Clavicles',
    latinName: 'Cavea thoracis',
    fmaId: 'FMA:7574',
    system: 'skeletal',
    region: 'thorax',
    regionLabel: 'Thorax · Axial Cage',
    cx: 260,
    cy: 230,
    summary: 'Protective osteocartilaginous cage of 12 pairs of ribs, costal cartilages, sternum, and pectoral girdles.',
    physiologyRole:
      'Elevates upward and outward (“bucket-handle” & “pump-handle” motion) during inhalation while shielding heart, lungs, and great vessels.',
    examFacts: [
      'Ribs 1–7 = True ribs (attach directly to sternum); 8–10 = False; 11–12 = Floating ribs.',
      'Sternum retains active red bone marrow throughout adult life.',
    ],
    vitalsLabel: '24 Ribs + Sternum + Clavicles/Scapulae',
    microTopicTitle: 'Bucket-Handle Rib Kinematics',
    microFacts: [
      'External intercostals lift ribs outward increasing transverse thoracic diameter.',
    ],
    quiz: [
      {
        question: 'Which rib pairs are called true ribs because their cartilage joins the sternum directly?',
        options: ['Ribs 1–7', 'Ribs 8–10', 'Ribs 11–12'],
        answerIndex: 0,
        explanation: 'The upper seven rib pairs articulate directly with the sternum via individual costal cartilages.',
      },
    ],
  },
  {
    id: 'spine',
    name: 'Vertebral Column',
    latinName: 'Columna vertebralis',
    fmaId: 'FMA:13478',
    system: 'skeletal',
    region: 'thorax',
    regionLabel: 'Posterior Axial Axis',
    cx: 260,
    cy: 295,
    summary: 'S-curved articulated column of 33 vertebrae and fibrocartilaginous discs bearing trunk weight and guarding the spinal cord.',
    physiologyRole:
      'Intervertebral discs compress like hydraulic shock absorbers while four alternating sagittal curves distribute axial load over the pelvis.',
    examFacts: [
      '7 Cervical (C1 Atlas, C2 Axis) · 12 Thoracic · 5 Lumbar · 5 Fused Sacral · 4 Coccygeal.',
      'Atlas (C1) nods yes; Axis (C2 odontoid dens) pivots no.',
    ],
    vitalsLabel: '33 Embryonic -> 26 Adult Vertebral Segments',
    microTopicTitle: 'Intervertebral Disc Anatomy',
    microFacts: [
      'Fibrous outer annulus fibrosus surrounds a hydrated gel-like nucleus pulposus.',
    ],
    quiz: [
      {
        question: 'How many cervical vertebrae are present in the human neck?',
        options: ['5', '7', '12'],
        answerIndex: 1,
        explanation: 'Humans possess 7 cervical, 12 thoracic, and 5 lumbar vertebrae.',
      },
    ],
  },
  {
    id: 'pelvis',
    name: 'Pelvis & Sacrum',
    latinName: 'Pelvis et Sacrum',
    fmaId: 'FMA:16585',
    system: 'skeletal',
    region: 'abdomen',
    regionLabel: 'Pelvic Girdle',
    cx: 260,
    cy: 465,
    summary: 'Weight-transferring bony ring fusing ilium, ischium, and pubis around the central sacrum.',
    physiologyRole:
      'Transfers upper-body axial load smoothly across sacroiliac joints into both femoral heads while cradling pelvic viscera.',
    examFacts: [
      'Acetabulum forms the deep ball-and-socket cup where ilium, ischium, and pubis meet.',
      'Female pelvic inlet is wider and shallower with a wider subpubic angle (>90°).',
    ],
    vitalsLabel: 'Ilium + Ischium + Pubis + Sacrum',
    microTopicTitle: 'Pelvic Dimorphism',
    microFacts: [
      'Pubic symphysis fibrocartilage provides slight shock absorption and childbirth compliance.',
    ],
    quiz: [
      {
        question: 'Which three fused bones form each hip bone (os coxae) meeting at the acetabulum?',
        options: ['Ilium, ischium, pubis', 'Femur, tibia, fibula', 'Clavicle, sternum, scapula'],
        answerIndex: 0,
        explanation: 'Ilium, ischium, and pubis fuse during adolescence at the triradiate cartilage of the acetabulum.',
      },
    ],
  },
  {
    id: 'femur',
    name: 'Appendicular Limbs (Femur · Humerus)',
    latinName: 'Ossa membrorum',
    fmaId: 'FMA:9611',
    system: 'skeletal',
    region: 'lower',
    regionLabel: 'Upper & Lower Limbs',
    cx: 215,
    cy: 605,
    summary: 'Long lever bones of arms and legs (humerus, radius/ulna, femur, patella, tibia/fibula) engineered for reach and locomotion.',
    physiologyRole:
      'Cortical bone shafts resist bending moments while trabecular epiphyses distribute joint impact and house hematopoietic marrow.',
    examFacts: [
      'Femur represents ~26% of standing height and can withstand >1,800 kg axial compression.',
      'Fibula bears minimal weight (~10%), serving chiefly for muscle attachment and ankle stability.',
    ],
    vitalsLabel: '126 Appendicular Bones · Osteon Haversian Lamellae',
    microTopicTitle: 'Compact Bone Osteon Structure',
    microFacts: [
      'Concentric bone matrix lamellae surround central Haversian canals carrying nutrient capillaries.',
    ],
    quiz: [
      {
        question: 'Approximately what percentage of adult standing height does the femur account for?',
        options: ['~10%', '~26%', '~48%'],
        answerIndex: 1,
        explanation: 'The femur is the longest bone in the body, averaging roughly one-quarter (~26%) of height.',
      },
    ],
  },
  {
    id: 'muscles',
    name: 'Skeletal Musculature',
    latinName: 'Systema musculare',
    fmaId: 'FMA:32558',
    system: 'muscular',
    region: 'thorax',
    regionLabel: 'Whole-Body Motor Envelope',
    cx: 260,
    cy: 310,
    summary: '640+ voluntary striated muscles producing joint torque, posture, and thermogenesis via actin-myosin sliding filaments.',
    physiologyRole:
      'Motor neuron acetylcholine triggers sarcoplasmic reticulum Ca²⁺ release, enabling ATP-driven myosin heads to pull actin filaments inward.',
    examFacts: [
      'Makes up ~40% of adult body mass; prime movers (agonists) pair with opposing antagonists.',
      'Anterior view highlights pectoralis major, deltoid, rectus abdominis, quadriceps; Posterior shows trapezius, latissimus, gluteus maximus, gastrocnemius.',
    ],
    vitalsLabel: '640+ Skeletal Muscles · ATP / Phosphocreatine Energy',
    microTopicTitle: 'Sarcomere Contraction (BodyVista)',
    microFacts: [
      'Thick myosin and thin actin filaments slide past one another bringing Z-discs closer together.',
      'ATP binding to myosin heads is required for cross-bridge detachment (explaining rigor mortis).',
    ],
    quiz: [
      {
        question: 'During sarcomere contraction, which dimension stays essentially constant?',
        options: ['Distance between Z-lines', 'Length of thick myosin filaments', 'I-band width'],
        answerIndex: 1,
        explanation: 'Filaments slide without shortening; individual actin and myosin filament lengths remain unchanged.',
      },
    ],
  },
];
