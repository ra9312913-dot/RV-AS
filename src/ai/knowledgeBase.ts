export interface KnowledgeEntry {
  id: string;
  subjectId: string;
  topic: string;
  keywords: string[];
  summary: string;
  formula?: string;
  example?: string;
}

export const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  // PHYSICS
  {
    id: 'phy-newton-1',
    subjectId: 'phy',
    topic: "Newton's First Law of Motion (Law of Inertia)",
    keywords: ['newton', 'first law', 'inertia', 'rest', 'uniform motion', 'force'],
    summary:
      'An object remains at rest or moves at a constant velocity unless acted upon by a net external unbalanced force. Inertia is the tendency of an object to resist changes in its state of motion and increases with mass.',
    example: 'When a bus stops suddenly, passengers lean forward because their bodies retain forward inertia.',
  },
  {
    id: 'phy-newton-2',
    subjectId: 'phy',
    topic: "Newton's Second Law of Motion",
    keywords: ['newton', 'second law', 'force', 'mass', 'acceleration', 'f=ma', 'momentum'],
    summary:
      'The rate of change of momentum of an object is directly proportional to the applied net force and occurs in the direction of the force. For constant mass, force equals mass multiplied by acceleration.',
    formula: 'F = m × a   (or F = Δp / Δt), SI Unit: Newton (N = kg·m/s²)',
    example: 'A 5 kg mass accelerating at 2 m/s² requires F = 5 × 2 = 10 N.',
  },
  {
    id: 'phy-newton-3',
    subjectId: 'phy',
    topic: "Newton's Third Law of Motion",
    keywords: ['newton', 'third law', 'action', 'reaction', 'opposite', 'rocket', 'recoil'],
    summary:
      'For every action force, there is an equal in magnitude and opposite in direction reaction force acting on two different bodies simultaneously.',
    example: 'A rocket pushes hot exhaust gases downward (action) and the gases push the rocket upward (reaction).',
  },
  {
    id: 'phy-kinematics',
    subjectId: 'phy',
    topic: 'Equations of Uniformly Accelerated Motion (Kinematics)',
    keywords: ['kinematics', 'motion', 'velocity', 'acceleration', 'displacement', 'v=u+at', 'suvat'],
    summary:
      'Three core equations relate initial velocity (u), final velocity (v), constant acceleration (a), time (t), and displacement (s).',
    formula: '1) v = u + at   2) s = ut + ½at²   3) v² = u² + 2as',
    example: 'Starting from rest (u = 0) with a = 4 m/s² for t = 3 s: v = 12 m/s and s = ½(4)(9) = 18 m.',
  },
  {
    id: 'phy-gravitation',
    subjectId: 'phy',
    topic: 'Universal Law of Gravitation & Free Fall',
    keywords: ['gravity', 'gravitation', 'weight', 'mass', 'g=9.8', 'free fall', 'universal'],
    summary:
      'Every mass attracts every other mass with a force proportional to the product of their masses and inversely proportional to the square of the distance between their centers. Near Earth surface, g ≈ 9.8 m/s².',
    formula: 'F = G(m₁m₂)/r²   |   Weight W = m × g',
    example: 'Mass stays constant everywhere, while weight changes if local gravity g changes.',
  },
  {
    id: 'phy-energy',
    subjectId: 'phy',
    topic: 'Work, Kinetic Energy, Potential Energy & Power',
    keywords: ['work', 'energy', 'kinetic', 'potential', 'power', 'joule', 'watt', 'conservation'],
    summary:
      'Energy cannot be created or destroyed, only transformed. Mechanical energy is the sum of kinetic energy (motion) and potential energy (position). Power is the rate at which work is done.',
    formula: 'W = F·d·cosθ   |   KE = ½mv²   |   PE = mgh   |   P = W / t',
    example: 'A 2 kg ball moving at 4 m/s has KE = ½ × 2 × 4² = 16 J.',
  },
  {
    id: 'phy-ohm',
    subjectId: 'phy',
    topic: "Ohm's Law & Electric Circuits",
    keywords: ['ohm', 'voltage', 'current', 'resistance', 'circuit', 'series', 'parallel', 'v=ir'],
    summary:
      'At constant temperature, the electric current flowing through a metallic conductor is directly proportional to the potential difference across its ends.',
    formula: 'V = I × R   |   P = V × I = I²R   |   Series: R = R₁+R₂   |   Parallel: 1/R = 1/R₁+1/R₂',
    example: 'With V = 12 V and R = 4 Ω, current I = 12 / 4 = 3 A.',
  },
  {
    id: 'phy-optics',
    subjectId: 'phy',
    topic: 'Reflection, Refraction & Snell’s Law',
    keywords: ['light', 'optics', 'reflection', 'refraction', 'snell', 'lens', 'mirror', 'focal'],
    summary:
      'Reflection bounces light back with angle of incidence equal to angle of reflection. Refraction bends light across media due to speed change.',
    formula: 'n₁ sin(θ₁) = n₂ sin(θ₂)   |   Mirror: 1/f = 1/v + 1/u   |   Lens: 1/f = 1/v - 1/u',
    example: 'Light slows down moving from air (n≈1) into glass (n≈1.5), bending toward the normal.',
  },
  {
    id: 'phy-waves',
    subjectId: 'phy',
    topic: 'Waves, Frequency, Wavelength & Sound',
    keywords: ['wave', 'sound', 'frequency', 'wavelength', 'hertz', 'amplitude', 'speed'],
    summary:
      'Waves transfer energy without net transport of matter. Wave speed equals frequency multiplied by wavelength. Sound is a longitudinal mechanical wave requiring a medium.',
    formula: 'v = f × λ   |   T = 1 / f',
    example: 'A wave of frequency 50 Hz and wavelength 2 m travels at v = 100 m/s.',
  },

  // CHEMISTRY
  {
    id: 'che-atom',
    subjectId: 'che',
    topic: 'Atomic Structure (Protons, Neutrons, Electrons & Isotopes)',
    keywords: ['atom', 'proton', 'neutron', 'electron', 'atomic number', 'mass number', 'isotope', 'valency'],
    summary:
      'An atom has a dense positively charged nucleus (protons + neutrons) surrounded by negatively charged electrons in shells (K, L, M, N; max 2n²). Atomic number (Z) = protons; Mass number (A) = protons + neutrons.',
    formula: 'A = Z + N   |   Max electrons in shell n = 2n²',
    example: 'Carbon-12 and Carbon-14 are isotopes: both have 6 protons, but 6 and 8 neutrons respectively.',
  },
  {
    id: 'che-mole',
    subjectId: 'che',
    topic: 'The Mole Concept & Molar Mass',
    keywords: ['mole', 'avogadro', 'molar mass', 'stoichiometry', 'gram', '6.022'],
    summary:
      'One mole is the amount of substance containing exactly 6.022 × 10²³ elementary entities (Avogadro’s number). Molar mass in g/mol equals the atomic/molecular mass in unified atomic mass units (u).',
    formula: 'n = given mass (g) / molar mass (g/mol)   |   Particles = n × 6.022 × 10²³',
    example: 'Water (H₂O) has molar mass 2(1) + 16 = 18 g/mol, so 36 g of water equals 2 moles.',
  },
  {
    id: 'che-acids-bases',
    subjectId: 'che',
    topic: 'Acids, Bases, Salts & the pH Scale',
    keywords: ['acid', 'base', 'ph', 'neutralization', 'salt', 'litmus', 'alkali', 'hydrogen ion'],
    summary:
      'Acids release H⁺ ions in water (pH < 7, turn blue litmus red). Bases release OH⁻ ions (pH > 7, turn red litmus blue). Pure water is neutral at pH 7. Acid + Base → Salt + Water.',
    formula: 'pH = -log₁₀[H⁺]   |   HCl + NaOH → NaCl + H₂O',
    example: 'Lemon juice (citric acid) has pH ~2.2; baking soda solution has pH ~8.5.',
  },
  {
    id: 'che-bonding',
    subjectId: 'che',
    topic: 'Ionic vs Covalent Chemical Bonding',
    keywords: ['bond', 'ionic', 'covalent', 'electron transfer', 'sharing', 'octet', 'molecule'],
    summary:
      'Atoms bond to achieve a stable noble-gas outer shell (octet rule). Ionic bonds form by complete transfer of electrons (metal + non-metal). Covalent bonds form by sharing electron pairs (non-metals).',
    example: 'NaCl is ionic (Na⁺ and Cl⁻); CH₄ and H₂O have covalent bonds.',
  },
  {
    id: 'che-redox',
    subjectId: 'che',
    topic: 'Oxidation & Reduction (Redox Reactions)',
    keywords: ['oxidation', 'reduction', 'redox', 'oxidizing', 'reducing', 'oil rig', 'rust'],
    summary:
      'OIL RIG: Oxidation Is Loss of electrons (or gain of oxygen / loss of hydrogen); Reduction Is Gain of electrons (or loss of oxygen / gain of hydrogen). Both always happen together in a redox reaction.',
    example: 'In CuO + H₂ → Cu + H₂O, CuO is reduced to Cu while H₂ is oxidized to H₂O.',
  },
  {
    id: 'che-periodic',
    subjectId: 'che',
    topic: 'Modern Periodic Table Trends',
    keywords: ['periodic table', 'group', 'period', 'electronegativity', 'atomic radius', 'valence'],
    summary:
      'Elements are arranged by increasing atomic number. Across a period (left to right): atomic radius decreases, metallic character decreases, electronegativity increases. Down a group: atomic radius and metallic character increase.',
    example: 'Group 1 (alkali metals) have 1 valence electron and react vigorously with water; Group 18 are inert noble gases.',
  },

  // MATHS
  {
    id: 'mat-pythagoras',
    subjectId: 'mat',
    topic: 'Pythagoras Theorem & Right Triangles',
    keywords: ['pythagoras', 'triangle', 'hypotenuse', 'right angle', 'perpendicular', 'base'],
    summary:
      'In any right-angled triangle, the square of the hypotenuse (side opposite the 90° angle) equals the sum of the squares of the other two sides.',
    formula: 'a² + b² = c²',
    example: 'A 3-4-5 triangle works because 3² + 4² = 9 + 16 = 25 = 5².',
  },
  {
    id: 'mat-quadratic',
    subjectId: 'mat',
    topic: 'Quadratic Equations & Discriminant',
    keywords: ['quadratic', 'roots', 'discriminant', 'parabola', 'factorization', 'ax^2+bx+c'],
    summary:
      'A quadratic equation ax² + bx + c = 0 (a ≠ 0) can be solved by factoring, completing the square, or the quadratic formula. The discriminant Δ = b² - 4ac reveals root nature.',
    formula: 'x = (-b ± √(b² - 4ac)) / (2a)   |   Δ > 0: 2 real roots, Δ = 0: 1 real root, Δ < 0: complex',
    example: 'For x² - 5x + 6 = 0: (x - 2)(x - 3) = 0, so x = 2 or x = 3.',
  },
  {
    id: 'mat-trig',
    subjectId: 'mat',
    topic: 'Trigonometry Ratios & Identities',
    keywords: ['trigonometry', 'sin', 'cos', 'tan', 'cosec', 'sec', 'cot', 'identity', 'sohcahtoa'],
    summary:
      'SOH-CAH-TOA defines trigonometric ratios for an acute angle θ in a right triangle: sinθ = Opposite/Hypotenuse, cosθ = Adjacent/Hypotenuse, tanθ = Opposite/Adjacent.',
    formula: 'sin²θ + cos²θ = 1   |   1 + tan²θ = sec²θ   |   1 + cot²θ = csc²θ',
    example: 'Standard values: sin(30°) = ½, cos(60°) = ½, tan(45°) = 1, sin(90°) = 1.',
  },
  {
    id: 'mat-ap-gp',
    subjectId: 'mat',
    topic: 'Arithmetic & Geometric Progressions (AP & GP)',
    keywords: ['arithmetic progression', 'geometric progression', 'sequence', 'series', 'nth term', 'sum'],
    summary:
      'In an AP, consecutive terms have a constant common difference d. In a GP, consecutive terms have a constant common ratio r.',
    formula: 'AP: aₙ = a + (n-1)d, Sₙ = (n/2)[2a + (n-1)d]   |   GP: aₙ = a·rⁿ⁻¹, Sₙ = a(rⁿ - 1)/(r - 1)',
    example: 'For AP 3, 7, 11, 15...: a = 3, d = 4, so 10th term = 3 + 9(4) = 39.',
  },
  {
    id: 'mat-coord',
    subjectId: 'mat',
    topic: 'Coordinate Geometry (Distance, Midpoint & Slope)',
    keywords: ['coordinate', 'distance', 'midpoint', 'slope', 'gradient', 'line', 'y=mx+c'],
    summary:
      'Measures points and lines in the Cartesian (x, y) plane between two points (x₁, y₁) and (x₂, y₂).',
    formula: 'd = √((x₂-x₁)² + (y₂-y₁)²)   |   Midpoint = ((x₁+x₂)/2, (y₁+y₂)/2)   |   m = (y₂-y₁)/(x₂-x₁)',
    example: 'Distance from (0,0) to (3,4) is √(3² + 4²) = 5.',
  },
  {
    id: 'mat-mensuration',
    subjectId: 'mat',
    topic: 'Area, Perimeter & Volume Formulas',
    keywords: ['area', 'volume', 'surface area', 'circle', 'cylinder', 'cone', 'sphere', 'mensuration'],
    summary:
      'Essential 2D area and 3D volume formulas for geometry problems.',
    formula: 'Circle: A = πr², C = 2πr | Cylinder: V = πr²h | Cone: V = ⅓πr²h | Sphere: V = (4/3)πr³, A = 4πr²',
    example: 'A cylinder with r = 3 cm and h = 10 cm has volume 90π ≈ 282.74 cm³.',
  },
  {
    id: 'mat-probability',
    subjectId: 'mat',
    topic: 'Probability & Statistics Basics',
    keywords: ['probability', 'mean', 'median', 'mode', 'dice', 'coin', 'event', 'statistics'],
    summary:
      'Probability P(E) measures how likely an event is from 0 (impossible) to 1 (certain). Mean is the arithmetic average; median is the middle sorted value; mode is the most frequent value.',
    formula: 'P(E) = (Favourable outcomes) / (Total equally likely outcomes)   |   P(not E) = 1 - P(E)',
    example: 'Rolling an even number on a fair 6-sided die has P = 3/6 = 0.5.',
  },

  // BIOLOGY
  {
    id: 'bio-cell',
    subjectId: 'bio',
    topic: 'Cell Structure & Key Organelles',
    keywords: ['cell', 'mitochondria', 'nucleus', 'ribosome', 'chloroplast', 'membrane', 'eukaryote', 'prokaryote'],
    summary:
      'Cells are the basic structural and functional units of life. Eukaryotic cells contain membrane-bound organelles: Nucleus (DNA/control), Mitochondria (ATP powerhouse), Ribosomes (protein synthesis), ER & Golgi (processing/transport). Plant cells also have a cellulose cell wall, chloroplasts, and a large central vacuole.',
    example: 'Prokaryotes (bacteria) lack a true membrane-bound nucleus; eukaryotes (plants/animals) have one.',
  },
  {
    id: 'bio-photosynthesis',
    subjectId: 'bio',
    topic: 'Photosynthesis in Plants',
    keywords: ['photosynthesis', 'chlorophyll', 'chloroplast', 'glucose', 'sunlight', 'stomata', 'co2'],
    summary:
      'Green plants, algae, and some bacteria convert light energy into chemical energy (glucose) inside chloroplasts using chlorophyll. Light-dependent reactions split water and make ATP/NADPH; the Calvin cycle fixes CO₂ into sugar.',
    formula: '6CO₂ + 6H₂O + Light Energy → C₆H₁₂O₆ + 6O₂',
    example: 'Stomata on leaf undersides open to take in CO₂ and release O₂.',
  },
  {
    id: 'bio-respiration',
    subjectId: 'bio',
    topic: 'Cellular Respiration (Aerobic vs Anaerobic)',
    keywords: ['respiration', 'atp', 'aerobic', 'anaerobic', 'glycolysis', 'lactic acid', 'mitochondria'],
    summary:
      'Cells break down glucose to release usable energy (ATP). Aerobic respiration uses oxygen in mitochondria and yields ~36–38 ATP. Anaerobic respiration occurs without oxygen in cytoplasm, yielding 2 ATP plus lactic acid (muscles) or ethanol + CO₂ (yeast).',
    formula: 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + Energy (ATP)',
    example: 'During intense sprinting, muscle cells briefly use anaerobic respiration, causing lactic acid buildup.',
  },
  {
    id: 'bio-genetics',
    subjectId: 'bio',
    topic: 'DNA, RNA & Mendelian Genetics',
    keywords: ['dna', 'rna', 'gene', 'chromosome', 'mendel', 'dominant', 'recessive', 'allele', 'mitosis', 'meiosis'],
    summary:
      'DNA is a double helix storing genetic instructions using bases A-T and G-C; RNA is single-stranded with U instead of T. Mitosis produces 2 identical diploid body cells; Meiosis produces 4 genetically varied haploid gametes.',
    example: 'In Mendel’s monohybrid cross (Tt × Tt), the phenotypic ratio is 3 tall : 1 dwarf.',
  },
  {
    id: 'bio-heart',
    subjectId: 'bio',
    topic: 'Human Circulatory System & Heart',
    keywords: ['heart', 'blood', 'artery', 'vein', 'capillary', 'circulation', 'oxygenated', 'ventricle', 'atrium'],
    summary:
      'The human heart has 4 chambers: right atrium/ventricle pump deoxygenated blood to the lungs (pulmonary circulation); left atrium/ventricle pump oxygenated blood to the body (systemic circulation). Arteries carry blood away from the heart; veins return it.',
    example: 'The left ventricle has the thickest muscular wall because it pumps blood to the entire body.',
  },

  // ENGLISH
  {
    id: 'eng-tenses',
    subjectId: 'eng',
    topic: 'English Verb Tenses Overview',
    keywords: ['tense', 'present', 'past', 'future', 'continuous', 'perfect', 'grammar', 'verb'],
    summary:
      'English uses 3 main time frames (Past, Present, Future) across 4 aspects: Simple (habits/facts), Continuous (ongoing action: be + -ing), Perfect (completed relative to time: have/had + past participle), and Perfect Continuous (duration: have/had been + -ing).',
    example: 'Present Perfect: "She has finished her notes." | Past Continuous: "They were studying when it rained."',
  },
  {
    id: 'eng-voice',
    subjectId: 'eng',
    topic: 'Active vs Passive Voice',
    keywords: ['active', 'passive', 'voice', 'subject', 'object', 'participle'],
    summary:
      'In Active Voice, the subject performs the action ("The student solved the puzzle"). In Passive Voice, the receiver becomes the subject using be + past participle ("The puzzle was solved by the student"). Use active voice for directness and passive when the action matters more than the doer.',
  },
  {
    id: 'eng-figures',
    subjectId: 'eng',
    topic: 'Figures of Speech & Literary Devices',
    keywords: ['metaphor', 'simile', 'personification', 'alliteration', 'hyperbole', 'irony', 'literary'],
    summary:
      'Simile compares using "like" or "as". Metaphor states one thing IS another. Personification gives human traits to non-human objects. Alliteration repeats initial consonant sounds. Hyperbole is deliberate exaggeration.',
    example: 'Simile: "fast as lightning." Metaphor: "Time is a thief."',
  },

  // HINDI
  {
    id: 'hin-sandhi',
    subjectId: 'hin',
    topic: 'संधि (Sandhi) — प्रकार और उदाहरण',
    keywords: ['hindi', 'sandhi', 'swar', 'vyanjan', 'visarga', 'संधि', 'स्वर', 'व्यंजन'],
    summary:
      'दो निकटवर्ती वर्णों के परस्पर मेल से जो विकार (परिवर्तन) होता है, उसे संधि कहते हैं। इसके तीन मुख्य भेद हैं: (1) स्वर संधि (जैसे विद्या + आलय = विद्यालय), (2) व्यंजन संधि (जैसे सत् + जन = सज्जन), (3) विसर्ग संधि (जैसे नमः + ते = नमस्ते)।',
    example: 'सूर्य + उदय = सूर्योदय (गुण स्वर संधि)।',
  },
  {
    id: 'hin-samas',
    subjectId: 'hin',
    topic: 'समास (Samas) — मुख्य भेद',
    keywords: ['hindi', 'samas', 'tatpurush', 'dwandwa', 'bahuvrihi', 'समास', 'तत्पुरुष'],
    summary:
      'दो या दो से अधिक शब्दों के मेल से नया संक्षिप्त शब्द बनाने की प्रक्रिया समास कहलाती है। प्रमुख भेद: अव्ययीभाव (यथाशक्ति), तत्पुरुष (राजपुत्र), कर्मधारय (नीलकमल), द्विगु (चौराहा — संख्यावाची), द्वंद्व (माता-पिता), बहुव्रीहि (दशानन)।',
  },
  {
    id: 'hin-kaal',
    subjectId: 'hin',
    topic: 'काल (Tenses in Hindi)',
    keywords: ['hindi', 'kaal', 'bhoot', 'vartaman', 'bhavishya', 'काल', 'वर्तमान', 'भूतकाल'],
    summary:
      'क्रिया के जिस रूप से कार्य के होने के समय का बोध हो, उसे काल कहते हैं। इसके तीन भेद हैं: (1) वर्तमान काल (चल रहा समय — "वह पढ़ता है"), (2) भूतकाल (बीता समय — "उसने पढ़ा"), (3) भविष्यत् काल (आने वाला समय — "वह पढ़ेगा")।',
  },
  {
    id: 'hin-alankar',
    subjectId: 'hin',
    topic: 'अलंकार (Alankar — Poetic Ornaments)',
    keywords: ['alankar', 'anupraas', 'yamak', 'upma', 'rupak', 'अलंकार', 'अनुप्रास', 'उपमा'],
    summary:
      'काव्य की शोभा बढ़ाने वाले तत्वों को अलंकार कहते हैं। शब्दालंकार: अनुप्रास (एक वर्ण की आवृत्ति), यमक (एक शब्द के अलग अर्थ), श्लेष। अर्थालंकार: उपमा (तुलना "सा/सी/समान"), रूपक (अभेद आरोप), उत्प्रेक्षा ("मानो/जनु")।',
  },

  // MORE PHYSICS
  {
    id: 'phy-heat',
    subjectId: 'phy',
    topic: 'Heat, Specific Heat Capacity & Thermodynamics',
    keywords: ['heat', 'temperature', 'specific heat', 'thermodynamics', 'entropy', 'calorimetry', 'latent heat', 'q=mc'],
    summary:
      'Heat (Q) is thermal energy transferred due to temperature difference. Specific heat capacity (c) raises 1 kg of a substance by 1 K. First Law of Thermodynamics: ΔU = Q − W (conservation of energy).',
    formula: 'Q = m · c · ΔT   |   Latent Heat: Q = m · L   |   ΔU = Q − W',
    example: 'Heating 2 kg of water (c = 4184 J/kg·K) by 10 K needs Q = 2 × 4184 × 10 = 83,680 J.',
  },
  {
    id: 'phy-magnetism',
    subjectId: 'phy',
    topic: 'Magnetism & Electromagnetic Induction (Faraday Law)',
    keywords: ['magnet', 'magnetic field', 'electromagnet', 'faraday', 'lenz', 'induction', 'solenoid', 'fleming'],
    summary:
      'Moving electric charges create magnetic fields. Faraday’s Law states that a changing magnetic flux induces an electromotive force (EMF). Lenz’s Law states the induced current opposes the change producing it.',
    formula: 'ε = −dΦ_B / dt   |   Force on wire: F = B·I·L·sinθ',
    example: 'Electrical generators convert mechanical rotation into alternating current via electromagnetic induction.',
  },
  {
    id: 'phy-pressure-buoyancy',
    subjectId: 'phy',
    topic: 'Pressure, Density & Archimedes Principle',
    keywords: ['pressure', 'density', 'buoyancy', 'archimedes', 'pascal', 'fluid', 'upthrust', 'floating'],
    summary:
      'Pressure is normal force per unit area (SI unit: Pascal, Pa = N/m²). Archimedes’ Principle: a body immersed in fluid experiences an upward buoyant force equal to the weight of fluid displaced.',
    formula: 'P = F / A   |   Fluid Pressure: P = ρgh   |   Density: ρ = m / V',
    example: 'Steel ships float because their hollow shape displaces a weight of water greater than or equal to the ship’s weight.',
  },

  // MORE CHEMISTRY
  {
    id: 'che-reactions',
    subjectId: 'che',
    topic: 'Types of Chemical Reactions & Balancing Equations',
    keywords: ['reaction', 'combination', 'decomposition', 'displacement', 'double displacement', 'precipitation', 'balance'],
    summary:
      'Five major types: (1) Combination (A + B → AB), (2) Decomposition (AB → A + B), (3) Single Displacement (A + BC → AC + B), (4) Double Displacement (AB + CD → AD + CB), and (5) Combustion (Fuel + O₂ → CO₂ + H₂O). Balancing obeys Law of Conservation of Mass.',
    example: '2H₂ + O₂ → 2H₂O (combination); Zn + CuSO₄ → ZnSO₄ + Cu (displacement).',
  },
  {
    id: 'che-organic',
    subjectId: 'che',
    topic: 'Hydrocarbons & Organic Functional Groups',
    keywords: ['organic', 'alkane', 'alkene', 'alkyne', 'hydrocarbon', 'alcohol', 'carboxylic', 'iupac', 'isomer'],
    summary:
      'Hydrocarbons contain C and H: Alkanes have single bonds (CₙH₂ₙ₊₂), Alkenes have a double bond (CₙH₂ₙ), Alkynes have a triple bond (CₙH₂ₙ₋₂). Functional groups determine chemical reactivity (-OH Alcohol, -CHO Aldehyde, -COOH Carboxylic acid).',
    formula: 'Alkane: CₙH₂ₙ₊₂   |   Alkene: CₙH₂ₙ   |   Alkyne: CₙH₂ₙ₋₂',
    example: 'Methane (CH₄), Ethene (C₂H₄), Ethyne (C₂H₂), Ethanol (C₂H₅OH).',
  },

  // MORE BIOLOGY
  {
    id: 'bio-nervous',
    subjectId: 'bio',
    topic: 'Human Nervous System, Neuron & Reflex Arc',
    keywords: ['neuron', 'nerve', 'brain', 'synapse', 'reflex', 'axon', 'dendrite', 'spinal cord'],
    summary:
      'Neurons transmit electrical impulses: Dendrites receive signals, Cell body processes them, Axon conducts them away, and Synapses release chemical neurotransmitters across gaps. Reflex arcs bypass conscious brain processing via the spinal cord for fast protection.',
    example: 'Pulling your hand back from a hot pan occurs via a spinal reflex arc in milliseconds.',
  },
  {
    id: 'bio-ecology',
    subjectId: 'bio',
    topic: 'Ecosystems, Food Chains & 10% Energy Law',
    keywords: ['ecosystem', 'food chain', 'food web', 'trophic', 'producer', 'consumer', 'decomposer', 'ecology'],
    summary:
      'Producers (autotrophs) capture sunlight; consumers (herbivores, carnivores) transfer energy; decomposers recycle nutrients. By Lindeman’s 10% Law, only ~10% of stored energy passes from one trophic level to the next.',
    example: 'Grass (1000 J) → Grasshopper (100 J) → Frog (10 J) → Snake (1 J).',
  },
  {
    id: 'bio-evolution',
    subjectId: 'bio',
    topic: 'Evolution & Darwin’s Natural Selection',
    keywords: ['evolution', 'darwin', 'natural selection', 'adaptation', 'fossil', 'homologous', 'speciation'],
    summary:
      'Natural selection acts on heritable variations within populations: individuals better adapted to their environment survive and reproduce more successfully, gradually changing allele frequencies over generations.',
    example: 'Antibiotic resistance in bacteria and Darwin’s Galapagos finch beaks.',
  },

  // MORE ENGLISH
  {
    id: 'eng-parts-speech',
    subjectId: 'eng',
    topic: 'Parts of Speech & Sentence Structure',
    keywords: ['noun', 'pronoun', 'verb', 'adjective', 'adverb', 'preposition', 'conjunction', 'interjection', 'clause'],
    summary:
      'The 8 Parts of Speech: Noun (name), Pronoun (replaces noun), Verb (action/state), Adjective (modifies noun), Adverb (modifies verb/adj/adverb), Preposition (relationship/place/time), Conjunction (joins words/clauses), Interjection (exclamation).',
    example: 'Independent clause expresses a complete thought; subordinate (dependent) clause relies on a main clause.',
  },

  // COMPUTER SCIENCE
  {
    id: 'cs-ds-algo',
    subjectId: 'cs',
    topic: 'Data Structures & Big-O Time Complexity',
    keywords: ['algorithm', 'big o', 'complexity', 'array', 'linked list', 'stack', 'queue', 'tree', 'hash', 'sorting', 'binary search'],
    summary:
      'Big-O describes worst-case growth rate of runtime/space with input size n. Stack uses LIFO; Queue uses FIFO. Hash tables average O(1) lookup. Binary Search runs in O(log n) on sorted arrays. Merge Sort & Quick Sort average O(n log n).',
    formula: 'O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ)',
    example: 'Binary search cuts the search interval in half on each step, finding a target in 1,000,000 items in ~20 comparisons.',
  },
  {
    id: 'cs-oop',
    subjectId: 'cs',
    topic: 'Object-Oriented Programming (4 Pillars of OOP)',
    keywords: ['oop', 'class', 'object', 'encapsulation', 'inheritance', 'polymorphism', 'abstraction', 'programming'],
    summary:
      'OOP organizes code around objects bundling state and behavior. Four pillars: Encapsulation (hiding internal state via access modifiers), Abstraction (exposing essential interfaces), Inheritance (reusing/extending parent classes), Polymorphism (one interface, multiple implementations).',
  },
  {
    id: 'cs-dbms-net',
    subjectId: 'cs',
    topic: 'SQL, DBMS Normalization & OSI Network Layers',
    keywords: ['sql', 'database', 'dbms', 'primary key', 'foreign key', 'osi', 'tcp', 'ip', 'http', 'network'],
    summary:
      'In SQL/RDBMS, a Primary Key uniquely identifies each row; a Foreign Key links to a primary key in another table. The 7 OSI layers (Physical, Data Link, Network, Transport, Session, Presentation, Application) standardize network communication; TCP ensures reliable ordered delivery while UDP prioritizes speed.',
  },

  // HISTORY
  {
    id: 'his-revolutions',
    subjectId: 'his',
    topic: 'French Revolution & Rise of Modern Democracy',
    keywords: ['french revolution', 'history', 'bastille', 'estate', 'robespierre', 'napoleon', 'liberty', '1789'],
    summary:
      'Triggered in 1789 by fiscal crisis, heavy taxation on the Third Estate, and Enlightenment ideas. Key milestones: Storming of the Bastille (14 July 1789), Declaration of the Rights of Man, abolition of feudalism and monarchy, Reign of Terror, and eventual rise of Napoleon.',
  },
  {
    id: 'his-industrial',
    subjectId: 'his',
    topic: 'The Industrial Revolution & Modern World Wars',
    keywords: ['industrial revolution', 'world war', 'ww1', 'ww2', 'steam engine', 'treaty of versailles', 'cold war', 'independence'],
    summary:
      'Starting in 18th-century Britain, mechanization (steam engine, spinning jenny, railways) shifted economies from agrarian workshops to factories. World War I (1914–1918) redrew empires and led to the Treaty of Versailles; World War II (1939–1945) ended with the founding of the UN and the start of decolonization and the Cold War.',
  },

  // GEOGRAPHY
  {
    id: 'geo-earth-climate',
    subjectId: 'geo',
    topic: 'Earth Layers, Plate Tectonics & Atmosphere',
    keywords: ['earth', 'crust', 'mantle', 'core', 'plate tectonics', 'earthquake', 'volcano', 'atmosphere', 'troposphere', 'stratosphere', 'monsoon', 'latitude', 'longitude'],
    summary:
      'Earth’s interior consists of the thin solid Crust, viscous Mantle, liquid Outer Core, and solid iron-nickel Inner Core. Tectonic plate boundaries (convergent, divergent, transform) cause earthquakes, mountains, and volcanoes. Atmosphere layers upward: Troposphere (weather), Stratosphere (ozone layer), Mesosphere, Thermosphere, Exosphere.',
  },

  // ECONOMICS & CIVICS
  {
    id: 'eco-demand-supply',
    subjectId: 'eco',
    topic: 'Law of Demand, Supply, GDP & Inflation',
    keywords: ['economics', 'demand', 'supply', 'equilibrium', 'gdp', 'inflation', 'monetary', 'fiscal', 'elasticity', 'constitution', 'democracy', 'rights'],
    summary:
      'Law of Demand: quantity demanded falls as price rises (ceteris paribus). Law of Supply: quantity supplied rises with price. Market equilibrium occurs where Demand = Supply. GDP = C + I + G + (X − M) measures total domestic output; Inflation is sustained general price rise controlled via central bank interest rates (monetary policy) and government tax/spending (fiscal policy).',
    formula: 'GDP = C + I + G + (X − M)',
  },
];
