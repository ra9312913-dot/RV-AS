export interface KnowledgeEntry {
  id: string;
  subjectId: string;
  topic: string;
  keywords: string[];
  summary: string;
  intuition?: string;
  derivation?: string[];
  steps?: string[];
  formula?: string;
  example?: string;
  commonMistake?: string;
}

export const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  // PHYSICS
  {
    id: 'phy-newton-1',
    subjectId: 'phy',
    topic: "Newton's First Law of Motion (Law of Inertia)",
    keywords: ['newton', 'first law', 'inertia', 'rest', 'uniform motion', 'force', 'net force'],
    summary:
      'An object keeps whatever velocity it already has—either staying at rest (v = 0) or moving in a straight line at steady speed—unless a nonzero net external force acts on it. Inertia is an object’s built-in resistance to velocity changes and depends directly on mass.',
    intuition:
      'Force is NOT needed to keep something moving—force is only needed to CHANGE motion. Things stop on Earth only because friction or air drag pushes backward.',
    steps: [
      'Sum all forces acting on the body: ΣF = F₁ + F₂ + …',
      'If ΣF = 0, acceleration a = ΣF / m = 0, so velocity stays constant (Δv = 0).',
      'Larger mass (m) means greater inertia, so a larger force is needed to change its velocity.',
    ],
    formula: 'ΣF = 0  ⇒  a = 0  and  v = constant   (Inertia ∝ mass m)',
    example:
      'If two boxes sit on frictionless ice and you apply 10 N to a 2 kg box vs a 20 kg box, the 20 kg box resists starting 10× more strongly (a = 0.5 m/s² vs 5 m/s²).',
    commonMistake:
      'Do not think an object at zero net force must be stationary—a spacecraft gliding in deep space at 10,000 m/s with engines off still obeys ΣF = 0.',
  },
  {
    id: 'phy-newton-2',
    subjectId: 'phy',
    topic: "Newton's Second Law of Motion",
    keywords: ['newton', 'second law', 'force', 'mass', 'acceleration', 'f=ma', 'momentum'],
    summary:
      'Applying a net unbalanced force changes an object’s momentum over time. For constant mass, acceleration grows directly with net force and shrinks inversely with mass: doubling force doubles acceleration, while doubling mass halves acceleration.',
    intuition:
      'Force is the "push" and mass is the "stubbornness": acceleration equals how hard you push divided by how heavy the object is (a = F_net / m).',
    steps: [
      'Find the net unbalanced force F_net along the direction of motion.',
      'Use F_net = Δp / Δt = m·(v − u) / t = m·a to relate force, mass, and acceleration.',
      'Rearrange to a = F_net / m when solving for motion, or F_net = m·a when finding force.',
    ],
    derivation: [
      'Define linear momentum as p = m·v. By Newton’s Second Law, net force is directly proportional to the rate of change of momentum: `F_net = k · (dp/dt)`.',
      'For constant mass m, differentiate or take discrete difference: `dp/dt = d(m·v)/dt = m · (dv/dt) = m · a` (or `m(v − u)/t`).',
      'Choose proportionality constant `k = 1` by defining 1 Newton as the force giving 1 kg mass an acceleration of 1 m/s² ⇒ `F_net = m · a`.',
    ],
    formula: 'F_net = m · a   |   a = F_net / m   |   F_net = Δp / Δt   (1 N = 1 kg·m/s²)',
    example:
      'Pushing a 5 kg cart with 20 N forward and 5 N friction backward gives F_net = 20 − 5 = 15 N, so a = 15 / 5 = 3 m/s².',
    commonMistake:
      'Always use NET force (ΣF), not just a single applied force—subtract opposing friction or drag first.',
  },
  {
    id: 'phy-newton-3',
    subjectId: 'phy',
    topic: "Newton's Third Law of Motion",
    keywords: ['newton', 'third law', 'action', 'reaction', 'opposite', 'rocket', 'recoil'],
    summary:
      'Forces always occur in matched interaction pairs: whenever body A exerts a force on body B, body B simultaneously exerts a force of the exact same magnitude in the exact opposite direction back on body A.',
    intuition:
      'You cannot touch a wall without the wall pushing back on your finger with equal force—the push is mutual, even when the two objects accelerate differently because of different masses.',
    steps: [
      'Identify the two interacting bodies A and B: F(A on B) = −F(B on A).',
      'Even though |F_action| = |F_reaction|, accelerations differ because a = F / m acts on each body separately.',
      'Since action and reaction act on DIFFERENT objects, they never cancel each other out on a single object.',
    ],
    formula: 'F_AB = −F_BA   ⇒   m_A·a_A = −m_B·a_B',
    example:
      'When a 60 kg skater pushes a 30 kg friend with 90 N, both feel 90 N, so the skater accelerates at 90/60 = 1.5 m/s² backward while the friend accelerates at 90/30 = 3 m/s² forward.',
    commonMistake:
      'Never cancel action and reaction forces on the same free-body diagram—they act on two separate bodies.',
  },
  {
    id: 'phy-kinematics',
    subjectId: 'phy',
    topic: 'Equations of Uniformly Accelerated Motion (Kinematics)',
    keywords: ['kinematics', 'motion', 'velocity', 'acceleration', 'displacement', 'v=u+at', 'v^2=u^2+2as', 's=ut+1/2at^2', 'suvat'],
    summary:
      'When acceleration (a) is steady, three equations link initial velocity (u), final velocity (v), acceleration (a), displacement (s), and time (t) by combining average velocity with constant rate of velocity change.',
    intuition:
      'Graphically, acceleration is the slope of a velocity–time line and displacement s = ut + ½at² is the area (rectangle + triangle) underneath that line.',
    steps: [
      'Start from acceleration definition a = (v − u)/t ⇒ Equation 1: v = u + at.',
      'Since acceleration is constant, average velocity = (u + v)/2, so displacement s = ½(u + v)t = ut + ½at² (Equation 2).',
      'Eliminate time t = (v − u)/a to get the time-free Equation 3: v² = u² + 2as.',
    ],
    derivation: [
      '**1st Equation (`v = u + at`):** Acceleration is rate of velocity change: `a = (v − u) / t` ⇒ multiply by t: `at = v − u` ⇒ `v = u + at`. (Via calculus: `∫ dv = ∫ a dt` from `u` to `v` gives `v − u = at`).',
      '**2nd Equation (`s = ut + ½at²`):** For linear velocity change, average velocity `v_avg = (u + v)/2`, so displacement `s = v_avg · t = [(u + v)/2]·t`. Substitute `v = u + at`: `s = [(u + u + at)/2]·t = (2ut + at²)/2 = ut + ½at²`.',
      '**3rd Equation (`v² = u² + 2as`):** From Equation 1, isolate time `t = (v − u)/a` and substitute into `s = [(u + v)/2]·t`: `s = [(v + u)(v − u)] / (2a) = (v² − u²) / (2a)` ⇒ `2as = v² − u²` ⇒ `v² = u² + 2as`.',
    ],
    formula: '1) v = u + at   |   2) s = ut + ½at²   |   3) v² = u² + 2as',
    example:
      'A car accelerates from u = 10 m/s at a = 2 m/s² for t = 5 s: v = 10 + 2(5) = 20 m/s, and s = 10(5) + ½(2)(25) = 75 m.',
    commonMistake:
      'These SUVAT equations ONLY hold when acceleration is constant—and remember to make deceleration negative (a < 0).',
  },
  {
    id: 'phy-gravitation',
    subjectId: 'phy',
    topic: 'Universal Law of Gravitation & Free Fall',
    keywords: ['gravity', 'gravitation', 'weight', 'mass', 'g=9.8', 'free fall', 'universal'],
    summary:
      'Every pair of masses pulls toward each other with a force proportional to both masses and inversely proportional to the square of their center-to-center distance. Setting mg = GMm/R² shows why all objects fall with the same acceleration g regardless of mass.',
    intuition:
      'Doubling your distance from a planet’s center spreads gravity out over 4× the area, cutting the pull to 1/4 (inverse-square law).',
    steps: [
      'Compute universal attraction: F = G·m₁·m₂ / r², where G = 6.674 × 10⁻¹¹ N·m²/kg².',
      'Equate gravitational pull to Newton’s 2nd law (m·g = G·M·m / R²) — notice the falling object’s mass m cancels out!',
      'This leaves surface gravitational field g = G·M / R² ≈ 9.8 m/s² on Earth.',
    ],
    derivation: [
      'Near a planet of mass `M` and radius `R`, a small falling mass `m` experiences universal gravitational force `F = G·M·m / R²`.',
      'By Newton’s Second Law, that same downward force causes acceleration `g` via `F = m·g`.',
      'Equating the two expressions: `m·g = G·M·m / R²`. Cancel `m` from both sides ⇒ `g = G·M / R²`.',
      'At altitude `h` above the surface (`r = R + h`), `g_h = G·M / (R + h)² = g / (1 + h/R)²`.',
    ],
    formula: 'F = G(m₁m₂)/r²   |   g = GM / R²   |   Weight W = m × g',
    example:
      'If you climb to a height equal to one Earth radius above the ground (r = 2R), g drops by 1/2² = 1/4, from 9.8 m/s² to 2.45 m/s².',
    commonMistake:
      'r in Newton’s law is measured from CENTER to center of the masses, never from surface to surface.',
  },
  {
    id: 'phy-energy',
    subjectId: 'phy',
    topic: 'Work, Kinetic Energy, Potential Energy & Power',
    keywords: ['work', 'energy', 'kinetic', 'potential', 'power', 'joule', 'watt', 'conservation'],
    summary:
      'Work transfers energy when a force moves an object through a displacement along the force’s direction. In a frictionless system, gravitational potential energy converts cleanly into kinetic energy while total mechanical energy stays conserved.',
    intuition:
      'Energy is like nature’s money: dropping a ball trades height-currency (PE = mgh) dollar-for-dollar into speed-currency (KE = ½mv²), and Power measures how fast you spend it.',
    steps: [
      'Work W = F·d·cosθ adds or removes energy (θ = angle between force and motion).',
      'By conservation of energy: KE_i + PE_i = KE_f + PE_f ⇒ ½mv_i² + mgh_i = ½mv_f² + mgh_f.',
      'For an object dropped from rest from height h, mgh = ½mv² ⇒ impact speed v = √(2gh).',
    ],
    derivation: [
      '**Kinetic Energy (`KE = ½mv²`):** Consider a constant net force `F` accelerating mass `m` from `u = 0` to `v` over displacement `s`: Work done `W = F · s`.',
      'Substitute `F = m·a` and solve `v² = u² + 2as` with `u = 0` to get `a·s = v² / 2`.',
      'Therefore `W = m·(a·s) = m·(v² / 2) = ½ m v²`. With nonzero initial speed `u`, `W_net = ½mv² − ½mu² = ΔKE` (Work–Energy Theorem).',
      '**Potential Energy (`PE = mgh`):** Lifting mass `m` slowly upward by height `h` requires upward force `F = mg` against gravity ⇒ `W = F · h = m·g·h`.',
    ],
    formula: 'W = F·d·cosθ   |   KE = ½mv²   |   PE = mgh   |   P = W/t = F·v',
    example:
      'A 2 kg stone dropped from h = 5 m (g = 10 m/s²) has PE = 2×10×5 = 100 J at the top, which becomes 100 J of KE at the bottom: v = √(2×10×5) = 10 m/s.',
    commonMistake:
      'Carrying a heavy bag horizontally at constant speed does ZERO mechanical work against gravity because cos(90°) = 0.',
  },
  {
    id: 'phy-ohm',
    subjectId: 'phy',
    topic: "Ohm's Law, Electric Power & Circuits",
    keywords: ['ohm', 'voltage', 'current', 'resistance', 'circuit', 'series', 'parallel', 'v=ir'],
    summary:
      'Voltage (V) acts as the electrical pressure pushing charge, resistance (R) opposes charge flow, and current (I) is the resulting flow rate. In an ohmic conductor at steady temperature, I increases linearly with V and decreases inversely with R.',
    intuition:
      'Think of water in a pipe: Voltage is pump pressure, Current is liters per second flowing, and Resistance is how narrow the pipe is.',
    steps: [
      'Apply Ohm’s Law: I = V / R (or V = I × R). Double voltage ⇒ double current; double resistance ⇒ half current.',
      'Calculate electrical power converted into heat or light using P = V·I = I²R = V²/R.',
      'Combine resistors first: Series R_eq = R₁ + R₂; Parallel 1/R_eq = 1/R₁ + 1/R₂.',
    ],
    derivation: [
      '**Series Equivalent (`R_eq = R₁ + R₂`):** In a single loop, current `I` is identical through every resistor while voltage drops add up: `V = V₁ + V₂`. Apply `V = I·R`: `I·R_eq = I·R₁ + I·R₂` ⇒ cancel `I` to get `R_eq = R₁ + R₂`.',
      '**Parallel Equivalent (`1/R_eq = 1/R₁ + 1/R₂`):** Across shared nodes, voltage `V` is identical while branch currents add up: `I = I₁ + I₂`. Apply `I = V/R`: `V/R_eq = V/R₁ + V/R₂` ⇒ cancel `V` to get `1/R_eq = 1/R₁ + 1/R₂`.',
      '**Joule Power (`P = I²R`):** Moving charge `Q = I·t` across potential `V` uses energy `E = Q·V = V·I·t`, so Power `P = E/t = V·I`. Substituting `V = I·R` gives `P = I²R`, or `I = V/R` gives `P = V²/R`.',
    ],
    formula: 'V = I × R   |   P = V·I = I²R = V²/R   |   Series: R₁+R₂   |   Parallel: 1/R = 1/R₁+1/R₂',
    example:
      'Connecting a 6 Ω resistor across a 12 V battery produces I = 12 / 6 = 2 A and dissipates power P = 12 × 2 = 24 W.',
    commonMistake:
      'Ohm’s Law only holds at constant temperature—filament bulbs heat up as current rises, increasing R.',
  },
  {
    id: 'phy-optics',
    subjectId: 'phy',
    topic: 'Reflection, Refraction & Snell’s Law',
    keywords: ['light', 'optics', 'reflection', 'refraction', 'snell', 'lens', 'mirror', 'focal'],
    summary:
      'Light changes speed when crossing between transparent materials of different refractive index (n = c / v), causing its wavefront to pivot (refract) according to Snell’s Law. Curved mirrors and thin lenses focus rays to form real or virtual images governed by the mirror/lens equation.',
    intuition:
      'Imagine a car driving diagonally from smooth pavement into thick mud: the front wheel hitting mud first slows down first, swinging the car toward the normal line.',
    steps: [
      'Refractive index n = c / v relates speed of light in vacuum (c) to speed in medium (v).',
      'Apply Snell’s Law n₁·sin(θ₁) = n₂·sin(θ₂): going from lower n to higher n bends light TOWARD the normal.',
      'Find image distance v and magnification m = h_i/h_o using the mirror/lens formula.',
    ],
    derivation: [
      '**Snell’s Law from Huygens Wavefronts:** Consider a plane wavefront of width `AB` hitting the boundary at angle `θ₁` with speed `v₁`. In time `Δt`, the upper end advances `v₁·Δt` in medium 1 while the lower end advances `v₂·Δt` in medium 2.',
      'From the two right triangles sharing boundary hypotenuse `AC`: `sin(θ₁) = (v₁·Δt) / AC` and `sin(θ₂) = (v₂·Δt) / AC`.',
      'Divide the two equations: `sin(θ₁) / sin(θ₂) = v₁ / v₂`. Since `n = c / v` (`v = c / n`), substitute `v₁ = c/n₁` and `v₂ = c/n₂` ⇒ `sin(θ₁)/sin(θ₂) = n₂/n₁` ⇒ `n₁·sin(θ₁) = n₂·sin(θ₂)`.',
    ],
    formula: 'n = c/v   |   n₁ sin(θ₁) = n₂ sin(θ₂)   |   Mirror: 1/f = 1/v + 1/u   |   Lens: 1/f = 1/v − 1/u',
    example:
      'Light enters glass (n₂ = 1.5) from air (n₁ = 1) at θ₁ = 30°: 1·sin(30°) = 1.5·sin(θ₂) ⇒ sin(θ₂) = 0.5/1.5 = 0.333 ⇒ θ₂ ≈ 19.5°.',
    commonMistake:
      'Always measure angles θ₁ and θ₂ from the perpendicular NORMAL line, never from the flat surface—and use Cartesian sign conventions for u, v, and f.',
  },
  {
    id: 'phy-waves',
    subjectId: 'phy',
    topic: 'Waves, Frequency, Wavelength & Sound',
    keywords: ['wave', 'sound', 'frequency', 'wavelength', 'hertz', 'amplitude', 'speed'],
    summary:
      'A wave transfers energy through space via repeated oscillations without carrying matter along. Wave speed depends on the medium, while frequency (f) and wavelength (λ) trade off inversely: v = f × λ.',
    intuition:
      'Every complete oscillation advances the wave by one wavelength λ in one period T = 1/f, so speed = distance/time = λ / T = f·λ.',
    steps: [
      'Period T (seconds per cycle) and frequency f (cycles per second, Hz) are reciprocals: f = 1 / T.',
      'Multiply cycles per second by meters per cycle to get wave speed: v = f × λ.',
      'If wave speed v stays fixed in a medium, doubling frequency halves the wavelength.',
    ],
    formula: 'v = f × λ   |   T = 1 / f   |   Intensity ∝ (Amplitude)²',
    example:
      'Sound traveling at v = 340 m/s with frequency f = 680 Hz has wavelength λ = v / f = 340 / 680 = 0.5 m.',
    commonMistake:
      'When a wave crosses into a new medium, its FREQUENCY f stays constant (set by the source), while speed v and wavelength λ both change.',
  },

  // CHEMISTRY
  {
    id: 'che-atom',
    subjectId: 'che',
    topic: 'Atomic Structure (Protons, Neutrons, Electrons & Isotopes)',
    keywords: ['atom', 'proton', 'neutron', 'electron', 'atomic number', 'mass number', 'isotope', 'valency'],
    summary:
      'An atom’s identity comes strictly from its proton count (Atomic Number Z), while its total nuclear mass comes from protons + neutrons (Mass Number A). Electrons occupy quantized energy shells around the nucleus and determine chemical bonding.',
    intuition:
      'Protons decide WHICH element the atom is (its ID card), neutrons stabilize the nucleus (creating isotopes), and outermost valence electrons control how it reacts.',
    steps: [
      'Read Z = number of protons (in a neutral atom, electrons = Z).',
      'Calculate neutrons N = A − Z from Mass Number A = Z + N.',
      'Fill electron shells outward using max 2n² per shell (2, 8, 18…); valency depends on electrons needed to complete the outer shell.',
    ],
    formula: 'Z = protons   |   A = Z + N   |   Net Charge = protons − electrons   |   Max e⁻ in shell n = 2n²',
    example:
      'Magnesium-24 (²⁴₁₂Mg) has Z = 12 protons, N = 24 − 12 = 12 neutrons, and electron configuration 2, 8, 2 (valency +2).',
    commonMistake:
      'Isotopes have the SAME Z (same protons and chemical reactions) but DIFFERENT A and N (different mass and physical density).',
  },
  {
    id: 'che-mole',
    subjectId: 'che',
    topic: 'The Mole Concept, Molar Mass & Stoichiometry',
    keywords: ['mole', 'avogadro', 'molar mass', 'stoichiometry', 'gram', '6.022', 'molarity'],
    summary:
      'Atoms are too tiny to weigh individually, so chemistry counts them in "moles"—packs of Avogadro’s number N_A = 6.022 × 10²³ particles. The mass in grams of 1 mole (Molar Mass M) equals the formula mass numerically.',
    intuition:
      'A mole is just a chemist’s "dozen"—except instead of 12 eggs, 1 mole means 6.022 × 10²³ atoms or molecules, letting us weigh out exact particle counts on a lab scale.',
    steps: [
      'Sum atomic masses in the chemical formula to find Molar Mass M (g/mol).',
      'Convert mass m (grams) to moles: n = m / M (or find mass m = n × M).',
      'Convert moles to particle count: Particles = n × N_A (6.022 × 10²³), or concentration M_conc = n / V(L).',
    ],
    formula: 'n = m / M   |   Particles = n × 6.022 × 10²³   |   Molarity C = n / V(L)',
    example:
      'For 9 g of H₂O: M(H₂O) = 2(1) + 16 = 18 g/mol, so n = 9 / 18 = 0.5 mol, containing 0.5 × 6.022×10²³ = 3.011 × 10²³ molecules.',
    commonMistake:
      'Never plug grams straight into balanced reaction ratios—always convert grams → moles using n = m/M first.',
  },
  {
    id: 'che-acids-bases',
    subjectId: 'che',
    topic: 'Acids, Bases, Neutralization & the pH Scale',
    keywords: ['acid', 'base', 'ph', 'neutralization', 'salt', 'litmus', 'alkali', 'hydrogen ion'],
    summary:
      'Acids donate H⁺ (forming H₃O⁺ in water) while bases supply OH⁻ or accept H⁺. The pH scale compresses wide ion concentrations logarithmically: each 1-unit drop in pH means 10× higher H⁺ concentration.',
    intuition:
      'Think of pH as a "reverse power-of-10" meter for H⁺ ions: [H⁺] = 10⁻³ M gives pH = 3 (10× more acidic than pH 4).',
    steps: [
      'Calculate acidity quantitatively using pH = −log₁₀[H⁺] (or pOH = −log₁₀[OH⁻]).',
      'In water at 25°C, ion concentrations balance via [H⁺][OH⁻] = 1.0 × 10⁻¹⁴, meaning pH + pOH = 14.',
      'Neutralization combines H⁺ and OH⁻ cleanly into water + ionic salt: Acid + Base → Salt + H₂O.',
    ],
    formula: 'pH = −log₁₀[H⁺]   |   pH + pOH = 14   |   HCl + NaOH → NaCl + H₂O',
    example:
      'A solution with [H⁺] = 10⁻² mol/L has pH = −log₁₀(10⁻²) = 2 and pOH = 14 − 2 = 12 (strong acid).',
    commonMistake:
      'Because pH is logarithmic, changing from pH 2 to pH 5 drops acidity by 10³ = 1,000 times—NOT 3 times.',
  },
  {
    id: 'che-bonding',
    subjectId: 'che',
    topic: 'Ionic vs Covalent Chemical Bonding',
    keywords: ['bond', 'ionic', 'covalent', 'electron transfer', 'sharing', 'octet', 'molecule', 'electronegativity'],
    summary:
      'Atoms bond to lower their potential energy and fill their outer valence shell (typically 8 electrons, octet rule). Large electronegativity differences (ΔEN ≳ 1.7) cause complete electron transfer (Ionic), whereas non-metals with similar pull share electron pairs (Covalent).',
    intuition:
      'Ionic bonding is one atom giving an electron away permanently (creating opposite charges that attract), while covalent bonding is two atoms holding onto the same shared electrons like a tug-of-war tie.',
    steps: [
      'Check valence electrons and electronegativity difference ΔEN = |EN_A − EN_B|.',
      'Metal + Non-metal: metal loses e⁻ (cation M⁺), non-metal gains e⁻ (anion X⁻), held by electrostatic attraction F ∝ q₁q₂/r².',
      'Non-metal + Non-metal: atoms share 1, 2, or 3 electron pairs to form single/double/triple covalent bonds.',
    ],
    formula: 'Ionic: Na → Na⁺ + e⁻,  Cl + e⁻ → Cl⁻  ⇒ NaCl   |   ΔEN = |EN_A − EN_B|',
    example:
      'Mg (2,8,2) transfers 2 electrons to two Cl atoms (2,8,7) to form Mg²⁺(Cl⁻)₂ = MgCl₂; two O atoms share 2 pairs to form O=O (O₂).',
    commonMistake:
      'Ionic compounds do NOT form discrete molecules—they form 3D crystal lattices and conduct electricity ONLY when melted or dissolved in water.',
  },
  {
    id: 'che-redox',
    subjectId: 'che',
    topic: 'Oxidation & Reduction (Redox Reactions)',
    keywords: ['oxidation', 'reduction', 'redox', 'oxidizing', 'reducing', 'oil rig', 'rust', 'oxidation state'],
    summary:
      'Redox reactions transfer electrons between species: Oxidation raises oxidation state by losing electrons, while Reduction lowers oxidation state by gaining electrons. Because electrons cannot vanish, oxidation and reduction always occur simultaneously.',
    intuition:
      'Remember OIL RIG: Oxidation Is Loss (electrons lost, oxidation number goes UP), Reduction Is Gain (electrons gained, oxidation number REDUCES down).',
    steps: [
      'Assign oxidation numbers to every element on both sides of the equation.',
      'Write the two half-reactions: species losing e⁻ is oxidized (acting as Reducing Agent); species gaining e⁻ is reduced (acting as Oxidizing Agent).',
      'Multiply half-reactions so electrons lost = electrons gained, then add them back together.',
    ],
    formula: 'Oxidation: Zn → Zn²⁺ + 2e⁻   |   Reduction: Cu²⁺ + 2e⁻ → Cu   |   Net: Zn + Cu²⁺ → Zn²⁺ + Cu',
    example:
      'In CuO + H₂ → Cu + H₂O, Cu drops from +2 to 0 (reduced = oxidizing agent), while H rises from 0 to +1 (oxidized = reducing agent).',
    commonMistake:
      'The OXIDIZING agent gets REDUCED itself (it takes electrons away from the other substance).',
  },
  {
    id: 'che-periodic',
    subjectId: 'che',
    topic: 'Modern Periodic Table Trends',
    keywords: ['periodic table', 'group', 'period', 'electronegativity', 'atomic radius', 'valence', 'ionization'],
    summary:
      'Properties repeat periodically because elements in the same vertical Group share identical valence electron counts. Across a Period (left → right), rising nuclear charge pulls electrons closer; down a Group, extra electron shells push outer electrons farther away.',
    intuition:
      'Two forces govern every trend: Effective Nuclear Charge (Z_eff = Z − shielding, pulling electrons in) and Shell Number n (pushing the atom larger).',
    steps: [
      'Across a Period (→): Z_eff increases at the same shell n ⇒ radius shrinks, ionization energy & electronegativity rise.',
      'Down a Group (↓): new electron shells n increase ⇒ radius grows, shielding increases, valence e⁻ are held more loosely.',
      'Consequently, Group 1 becomes MORE reactive down the group (easier to lose e⁻), while Group 17 becomes LESS reactive down.',
    ],
    formula: 'Z_eff ≈ Z − S (shielding)   |   Left → Right: r ↓, IE ↑, EN ↑   |   Top → Bottom: r ↑, IE ↓, EN ↓',
    example:
      'Fluorine (top-right, Z=9, high Z_eff, small radius) is the most electronegative element (EN = 3.98); Francium/Cesium (bottom-left) loses electrons most easily.',
    commonMistake:
      'Noble gases (Group 18) have the smallest reactivity and are usually omitted from electronegativity peaks—Fluorine, not Neon, is the most electronegative.',
  },

  // MATHS
  {
    id: 'mat-pythagoras',
    subjectId: 'mat',
    topic: 'Pythagoras Theorem & Right Triangles',
    keywords: ['pythagoras', 'triangle', 'hypotenuse', 'right angle', 'perpendicular', 'base'],
    summary:
      'In any right-angled triangle (one 90° angle), the square of the longest side (hypotenuse c, opposite the 90° angle) equals the sum of the squares of the two perpendicular legs (a and b).',
    intuition:
      'If you physically draw squares outward on all three sides of a right triangle, the area of the two smaller squares added together exactly equals the area of the big hypotenuse square.',
    steps: [
      'Identify the hypotenuse c (always the longest side, directly opposite the 90° corner).',
      'To find the hypotenuse: c = √(a² + b²).',
      'To find a missing leg: a = √(c² − b²) (subtract from c², never add!).',
    ],
    formula: 'a² + b² = c²   |   c = √(a² + b²)   |   a = √(c² − b²)',
    example: 'A 3-4-5 right triangle satisfies 3² + 4² = 9 + 16 = 25 = 5²; a ladder 13 m long leaning 5 m from a wall reaches √(13² − 5²) = √144 = 12 m high.',
    commonMistake:
      'Always keep c as the hypotenuse (longest side)—never add c² + a² when solving for a leg.',
  },
  {
    id: 'mat-quadratic',
    subjectId: 'mat',
    topic: 'Quadratic Equations & Discriminant',
    keywords: ['quadratic', 'roots', 'discriminant', 'parabola', 'factorization', 'ax^2+bx+c'],
    summary:
      'A quadratic equation ax² + bx + c = 0 (a ≠ 0) forms a symmetric U-shaped parabola whose x-intercepts (roots) are found by factoring, completing the square, or the quadratic formula. The discriminant Δ = b² − 4ac tells immediately how many real roots exist.',
    intuition:
      'The parabola’s turning vertex sits at x = −b/(2a), and the ±√Δ/(2a) term steps symmetrically left and right from that center to hit the x-axis.',
    steps: [
      'Rearrange every term to one side so the equation reads ax² + bx + c = 0.',
      'Compute discriminant Δ = b² − 4ac (Δ > 0 gives 2 real roots; Δ = 0 gives 1 repeated root; Δ < 0 gives complex roots).',
      'Apply x = (−b ± √Δ) / (2a), or factor directly when two numbers multiply to a·c and add to b.',
    ],
    derivation: [
      'Start with the general quadratic `ax² + bx + c = 0` (`a ≠ 0`) and divide every term by `a`: `x² + (b/a)x + c/a = 0`.',
      'Move the constant to the right side: `x² + (b/a)x = −c/a`.',
      'Complete the square on the left by adding `(b / 2a)² = b² / (4a²)` to both sides: `x² + (b/a)x + (b/2a)² = b²/(4a²) − c/a = (b² − 4ac) / (4a²)`.',
      'Rewrite the left side as a perfect square: `(x + b/(2a))² = (b² − 4ac) / (4a²)`.',
      'Take square roots of both sides: `x + b/(2a) = ±√(b² − 4ac) / (2a)` ⇒ subtract `b/(2a)` to obtain `x = (−b ± √(b² − 4ac)) / (2a)`.',
    ],
    formula: 'x = (−b ± √(b² − 4ac)) / (2a)   |   Δ = b² − 4ac   |   Sum of roots = −b/a, Product = c/a',
    example: 'For 2x² − 7x + 3 = 0: Δ = (−7)² − 4(2)(3) = 49 − 24 = 25, so x = (7 ± 5)/4 ⇒ x = 3 or x = 0.5.',
    commonMistake:
      'Don’t forget the minus sign on −b when b is already negative (if b = −7, −b = +7), and divide the ENTIRE numerator by 2a.',
  },
  {
    id: 'mat-trig',
    subjectId: 'mat',
    topic: 'Trigonometry Ratios & Identities',
    keywords: ['trigonometry', 'sin', 'cos', 'tan', 'cosec', 'sec', 'cot', 'identity', 'sohcahtoa'],
    summary:
      'Trigonometric ratios relate angles of a right triangle (and points on the unit circle) to side ratios: sinθ = Opposite/Hypotenuse, cosθ = Adjacent/Hypotenuse, and tanθ = Opposite/Adjacent = sinθ/cosθ. Squaring Pythagoras’s theorem on the unit circle gives sin²θ + cos²θ = 1.',
    intuition:
      'On a radius-1 circle at angle θ, cosθ is simply the horizontal x-coordinate and sinθ is the vertical y-coordinate—so x² + y² = 1 immediately explains why sin²θ + cos²θ = 1!',
    steps: [
      'Label Opposite (across from angle θ), Adjacent (next to θ), and Hypotenuse (opposite 90°).',
      'Use SOH-CAH-TOA: sinθ = O/H, cosθ = A/H, tanθ = O/A.',
      'Use reciprocal & Pythagorean identities: csc = 1/sin, sec = 1/cos, cot = 1/tan, and sin²θ + cos²θ = 1.',
    ],
    derivation: [
      'In a right triangle with opposite side `O`, adjacent side `A`, and hypotenuse `H`, Pythagoras gives `O² + A² = H²`.',
      'Divide both sides by `H²`: `(O/H)² + (A/H)² = 1` ⇒ **`sin²θ + cos²θ = 1`** (1st Pythagorean identity).',
      'Divide `sin²θ + cos²θ = 1` throughout by `cos²θ`: `(sinθ/cosθ)² + 1 = (1/cosθ)²` ⇒ **`tan²θ + 1 = sec²θ`**. Dividing by `sin²θ` yields **`1 + cot²θ = csc²θ`**.',
    ],
    formula: 'sin²θ + cos²θ = 1   |   1 + tan²θ = sec²θ   |   1 + cot²θ = csc²θ   |   tanθ = sinθ/cosθ',
    example: 'If a ramp rises at θ = 30° with hypotenuse length 10 m, vertical height = 10·sin(30°) = 10 × 0.5 = 5 m.',
    commonMistake:
      'Check whether your calculator/problem uses DEGREES or RADIANS (π rad = 180°), and remember sin(A + B) ≠ sin A + sin B.',
  },
  {
    id: 'mat-ap-gp',
    subjectId: 'mat',
    topic: 'Arithmetic & Geometric Progressions (AP & GP)',
    keywords: ['arithmetic progression', 'geometric progression', 'sequence', 'series', 'nth term', 'sum'],
    summary:
      'In an Arithmetic Progression (AP), each step adds a fixed common difference d (linear growth). In a Geometric Progression (GP), each step multiplies by a fixed common ratio r (exponential growth).',
    intuition:
      'Reaching term n takes (n − 1) jumps from the first term a—so AP adds d (n−1) times, while GP multiplies by r (n−1) times.',
    steps: [
      'Check whether consecutive differences (a₂ − a₁) stay constant (AP) or consecutive ratios (a₂ / a₁) stay constant (GP).',
      'AP nth term: aₙ = a + (n − 1)d; Sum Sₙ = (n/2)[2a + (n − 1)d] = (n/2)(first + last).',
      'GP nth term: aₙ = a·rⁿ⁻¹; Sum Sₙ = a(rⁿ − 1)/(r − 1) for r ≠ 1 (infinite sum S∞ = a/(1 − r) when |r| < 1).',
    ],
    derivation: [
      '**AP Sum (`Sₙ = n/2[2a + (n−1)d]`):** Write `Sₙ = a + (a + d) + … + (l − d) + l`, then reverse it: `Sₙ = l + (l − d) + … + (a + d) + a`.',
      'Add the two lines vertically: every one of the `n` pairs sums to `(a + l)` ⇒ `2Sₙ = n(a + l)`. Substitute `l = a + (n − 1)d` ⇒ `Sₙ = (n/2)[2a + (n − 1)d]`.',
      '**GP Sum (`Sₙ = a(rⁿ − 1)/(r − 1)`):** Write `Sₙ = a + ar + ar² + … + arⁿ⁻¹`, multiply by `r`: `r·Sₙ = ar + ar² + … + arⁿ`. Subtracting cancels all middle terms: `(r − 1)Sₙ = a(rⁿ − 1)` ⇒ `Sₙ = a(rⁿ − 1)/(r − 1)`.',
    ],
    formula: 'AP: aₙ = a + (n−1)d, Sₙ = (n/2)[2a + (n−1)d]   |   GP: aₙ = a·rⁿ⁻¹, Sₙ = a(rⁿ−1)/(r−1)',
    example: 'For AP 3, 7, 11, 15… (a = 3, d = 4), the 10th term is 3 + 9(4) = 39 and S₁₀ = 5(3 + 39) = 210.',
    commonMistake:
      'Remember the exponent/multiplier is (n − 1), NOT n—for the 1st term (n = 1), you take 0 steps from a.',
  },
  {
    id: 'mat-coord',
    subjectId: 'mat',
    topic: 'Coordinate Geometry (Distance, Midpoint & Slope)',
    keywords: ['coordinate', 'distance', 'midpoint', 'slope', 'gradient', 'line', 'y=mx+c'],
    summary:
      'Coordinate geometry turns geometric shapes into algebra on the (x, y) Cartesian plane. Distance applies Pythagoras’s theorem to Δx and Δy, midpoint averages coordinates, and slope m = Δy/Δx measures steepness.',
    intuition:
      'Any slanted segment between (x₁,y₁) and (x₂,y₂) is just the hypotenuse of a horizontal Δx by vertical Δy right triangle.',
    steps: [
      'Compute horizontal run Δx = x₂ − x₁ and vertical rise Δy = y₂ − y₁.',
      'Distance d = √(Δx² + Δy²), Midpoint M = ((x₁+x₂)/2, (y₁+y₂)/2), Slope m = Δy / Δx.',
      'Parallel lines share equal slope (m₁ = m₂); perpendicular lines satisfy m₁ · m₂ = −1.',
    ],
    formula: 'd = √((x₂−x₁)² + (y₂−y₁)²)   |   m = (y₂−y₁)/(x₂−x₁)   |   Line: y = mx + c   |   Perp: m₁·m₂ = −1',
    example: 'Between (1, 2) and (4, 6): Δx = 3, Δy = 4 ⇒ distance = √(3² + 4²) = 5, slope m = 4/3, midpoint = (2.5, 4).',
    commonMistake:
      'Keep point order consistent in slope: if you compute y₂ − y₁ on top, you MUST compute x₂ − x₁ (not x₁ − x₂) on bottom.',
  },
  {
    id: 'mat-mensuration',
    subjectId: 'mat',
    topic: 'Area, Perimeter & Volume Formulas',
    keywords: ['area', 'volume', 'surface area', 'circle', 'cylinder', 'cone', 'sphere', 'mensuration'],
    summary:
      'Area measures 2D surface coverage (unit²), while Volume measures 3D interior capacity (unit³). Prisms/cylinders multiply base area × height, whereas pyramids/cones pointing to an apex take exact ⅓ × base area × height.',
    intuition:
      'Any uniform column (cube, prism, cylinder) has Volume = Base Area × Height; tapering it smoothly to a single point (pyramid, cone) always cuts volume to exactly ⅓.',
    steps: [
      'Identify radius r (half of diameter d/2!) and perpendicular height h (not slant height l when computing volume).',
      'For curved/total surface area of cone/cylinder, include circular end caps only when asked for TOTAL surface area.',
      'Check units: convert cm vs m before multiplying, and scale volume by k³ if lengths scale by k.',
    ],
    formula: 'Circle: A = πr², C = 2πr | Cylinder: V = πr²h, TSA = 2πr(r+h) | Cone: V = ⅓πr²h | Sphere: V = (4/3)πr³, A = 4πr²',
    example: 'A cylinder with r = 3 cm and h = 10 cm has V = π(3²)(10) = 90π ≈ 282.74 cm³; a cone of identical r, h has exactly ⅓ that volume = 30π cm³.',
    commonMistake:
      'Never plug DIAMETER straight into πr²—halve diameter to get radius r first, and use slant height l = √(r² + h²) for cone curved surface area πrl.',
  },
  {
    id: 'mat-probability',
    subjectId: 'mat',
    topic: 'Probability & Statistics Basics',
    keywords: ['probability', 'mean', 'median', 'mode', 'dice', 'coin', 'event', 'statistics', 'variance', 'standard deviation'],
    summary:
      'Probability P(E) quantifies event likelihood between 0 (impossible) and 1 (certain). Descriptive statistics summarize center using Mean (average), Median (middle sorted value), Mode (most frequent), and spread using Variance/Standard Deviation.',
    intuition:
      'Mean balances all data values like a seesaw fulcrum (sensitive to outliers), while Median splits the sorted list cleanly in half (outlier-resistant).',
    steps: [
      'Probability: P(E) = favorable / total equally likely outcomes; complement P(not E) = 1 − P(E).',
      'Independent events: multiply P(A and B) = P(A) × P(B); mutually exclusive "OR": add P(A) + P(B).',
      'Statistics: sort data ascending first for Median; compute Mean μ = Σx/n and Std Dev σ = √(Σ(x−μ)² / n).',
    ],
    formula: 'P(E) = n(E)/n(S)   |   P(A∪B) = P(A) + P(B) − P(A∩B)   |   Mean μ = (Σx)/n   |   σ = √(Σ(x−μ)²/n)',
    example: 'Rolling an even number on a fair 6-sided die has P = 3/6 = 0.5; rolling two 6s in a row has P = (1/6)×(1/6) = 1/36.',
    commonMistake:
      'Always SORT the numbers from smallest to largest before picking the Median, and never add probabilities directly without subtracting overlap P(A∩B).',
  },

  // BIOLOGY
  {
    id: 'bio-cell',
    subjectId: 'bio',
    topic: 'Cell Structure & Key Organelles',
    keywords: ['cell', 'mitochondria', 'nucleus', 'ribosome', 'chloroplast', 'membrane', 'eukaryote', 'prokaryote', 'magnification'],
    summary:
      'Every living organism is built from cells. Eukaryotes compartmentalize jobs into membrane-bound organelles (Nucleus stores DNA, Mitochondria synthesize ATP fuel, Ribosomes translate mRNA into proteins, ER & Golgi package/ship proteins), whereas prokaryotes keep DNA free in the cytoplasm.',
    intuition:
      'Think of a eukaryotic cell as a tiny city: Nucleus = city hall/blueprints, Mitochondria = power plants, Ribosomes = factories, Membrane = selective border gate.',
    steps: [
      'Surface-area-to-volume ratio (SA/V = 6/L for a cube) limits cell size: smaller cells exchange nutrients/waste faster.',
      'DNA → mRNA (transcription in Nucleus) → Protein (translation on Ribosomes) → Golgi shipping.',
      'Under a microscope, calculate actual cell size using Actual Size = Image Size / Magnification.',
    ],
    formula: 'Magnification M = Image Size / Actual Size   |   Cube SA/V = 6 / side length',
    example:
      'A mitochondrion image measuring 15 mm under 10,000× magnification has actual size = 15 mm / 10,000 = 1.5 μm.',
    commonMistake:
      'Plant cells have BOTH chloroplasts AND mitochondria—chloroplasts make glucose in light, while mitochondria convert glucose into usable ATP day and night.',
  },
  {
    id: 'bio-photosynthesis',
    subjectId: 'bio',
    topic: 'Photosynthesis in Plants',
    keywords: ['photosynthesis', 'chlorophyll', 'chloroplast', 'glucose', 'sunlight', 'stomata', 'co2', 'calvin cycle'],
    summary:
      'Photosynthesis converts solar energy into stored chemical energy in sugar bonds. First, light-dependent reactions in thylakoid membranes split water to release O₂ and generate ATP/NADPH; second, the Calvin Cycle in the stroma uses that ATP/NADPH to reduce CO₂ into glucose (C₆H₁₂O₆).',
    intuition:
      'Plants build sugar out of thin air (CO₂) and water—sunlight is the battery charger (ATP/NADPH) that powers the chemical assembly line.',
    steps: [
      'Chlorophyll absorbs blue/red light, energizing electrons to split water: 2H₂O → 4H⁺ + 4e⁻ + O₂ (O₂ released).',
      'ATP and NADPH carry chemical energy from thylakoids into the chloroplast stroma.',
      'Calvin Cycle combines 6CO₂ with H⁺/electrons using ATP/NADPH to synthesize 1 glucose molecule (C₆H₁₂O₆).',
    ],
    formula: '6CO₂ + 6H₂O + Light Energy → C₆H₁₂O₆ + 6O₂   (Endothermic: ΔG° = +2870 kJ/mol)',
    example:
      'Raising light intensity or CO₂ speeds up the reaction rate until temperature or another limiting factor plateaus the curve.',
    commonMistake:
      'The oxygen gas (O₂) released during photosynthesis comes from splitting WATER (H₂O), NOT from splitting carbon dioxide (CO₂).',
  },
  {
    id: 'bio-respiration',
    subjectId: 'bio',
    topic: 'Cellular Respiration (Aerobic vs Anaerobic)',
    keywords: ['respiration', 'atp', 'aerobic', 'anaerobic', 'glycolysis', 'lactic acid', 'mitochondria'],
    summary:
      'Cells oxidize glucose step-by-step to trap bond energy in ATP (Adenosine Triphosphate). With oxygen (Aerobic), glucose breaks down completely in mitochondria yielding ~36–38 ATP; without oxygen (Anaerobic), glycolysis runs alone in cytoplasm for a fast burst of just 2 ATP.',
    intuition:
      'Aerobic respiration is like burning fuel cleanly in a turbo engine (maximum energy per drop); anaerobic respiration is emergency sprint power when oxygen runs short.',
    steps: [
      'Glycolysis (cytoplasm): 1 Glucose (6C) splits into 2 Pyruvate (3C) + net 2 ATP.',
      'With O₂ (mitochondria): Krebs cycle + Electron Transport Chain oxidize pyruvate fully to CO₂ + H₂O, yielding ~36–38 ATP total.',
      'Without O₂: Animals convert pyruvate → Lactic acid + 2 ATP; Yeast converts pyruvate → Ethanol + CO₂ + 2 ATP.',
    ],
    formula: 'Aerobic: C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ~38 ATP   |   Anaerobic: C₆H₁₂O₆ → 2 C₃H₆O₃ + 2 ATP',
    example:
      'Because aerobic yield is ~19× higher (38 ATP vs 2 ATP), muscles can sustain walking for hours but fatigue rapidly during an all-out 400 m sprint.',
    commonMistake:
      'Cellular respiration is NOT breathing—breathing moves air into lungs, whereas cellular respiration is the chemical breakdown of glucose inside every cell.',
  },
  {
    id: 'bio-genetics',
    subjectId: 'bio',
    topic: 'DNA, RNA & Mendelian Genetics',
    keywords: ['dna', 'rna', 'gene', 'chromosome', 'mendel', 'dominant', 'recessive', 'allele', 'punnett'],
    summary:
      'DNA stores hereditary information using complementary base pairs (A=T, G≡C) along an antiparallel double helix, while RNA transcribes codes using U instead of T. Traits follow probability laws where dominant alleles mask recessive ones in heterozygotes.',
    intuition:
      'DNA is the master recipe book kept locked in the nucleus; mRNA is a temporary photocopy carried out to ribosomes, and Punnett squares calculate genetic odds like coin flips.',
    steps: [
      'Base-pairing rule: %A = %T and %G = %C in double-stranded DNA (Chargaff’s rule: A+G = T+C).',
      'Identify parent genotypes (e.g. Tt × Tt) and split alleles into gametes (50% T, 50% t).',
      'Multiply gamete probabilities in a Punnett square: 1 TT : 2 Tt : 1 tt (genotypic) ⇒ 3 dominant : 1 recessive (phenotypic).',
    ],
    formula: 'DNA: %A = %T, %G = %C   |   Monohybrid Tt × Tt ⇒ 1:2:1 Genotype, 3:1 Phenotype',
    example:
      'If a DNA strand reads 5′-ATG-CCA-3′, its complementary DNA strand is 3′-TAC-GGT-5′ and mRNA transcript is 5′-AUG-CCA-3′.',
    commonMistake:
      'Recessive traits do NOT disappear—two carrier parents (Tt × Tt) still have a 25% (1 in 4) chance of having a homozygous recessive (tt) offspring.',
  },
  {
    id: 'bio-heart',
    subjectId: 'bio',
    topic: 'Human Circulatory System & Heart',
    keywords: ['heart', 'blood', 'artery', 'vein', 'capillary', 'circulation', 'oxygenated', 'ventricle', 'atrium', 'cardiac output'],
    summary:
      'Humans use double circulation so oxygenated and deoxygenated blood never mix: the right heart pumps low-pressure blood to the lungs (pulmonary loop) to load O₂, while the muscular left heart pumps high-pressure O₂-rich blood to the body (systemic loop).',
    intuition:
      'The heart is two side-by-side pumps in one housing: Right side = short trip to lungs; Left side = heavy-duty pump feeding head to toe.',
    steps: [
      'Deoxygenated blood enters Right Atrium → Right Ventricle → Pulmonary Artery → Lungs (drops CO₂, picks up O₂).',
      'Oxygenated blood returns via Pulmonary Vein → Left Atrium → Left Ventricle → Aorta → Body tissues.',
      'Calculate blood flow per minute via Cardiac Output = Heart Rate × Stroke Volume.',
    ],
    formula: 'Cardiac Output (CO) = Heart Rate (HR) × Stroke Volume (SV)   |   Mean Flow: V = Q / A',
    example:
      'At rest with HR = 70 beats/min and SV = 70 mL/beat, Cardiac Output = 70 × 70 = 4,900 mL/min (~4.9 L/min).',
    commonMistake:
      'Arteries carry blood AWAY from the heart (not always oxygenated!): the Pulmonary Artery carries DEOXYGENATED blood to the lungs, and the Pulmonary Vein carries OXYGENATED blood back.',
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
      'Temperature measures average molecular kinetic energy, while Heat (Q) is thermal energy flowing from hotter to cooler objects. Specific heat capacity (c) tells how much heat changes temperature (Q = mcΔT), whereas Latent Heat (Q = mL) changes phase at constant temperature.',
    intuition:
      'Adding heat either speeds molecules up (raising temperature: Q = mcΔT) OR breaks intermolecular bonds during melting/boiling without changing temperature (Q = mL).',
    steps: [
      'When temperature changes inside one phase: calculate Q = m · c · ΔT.',
      'During melting or boiling at constant temperature: calculate Q = m · L.',
      'Apply First Law ΔU = Q − W to track internal energy change from heat added (Q) minus work done (W).',
    ],
    formula: 'Q = m · c · ΔT   |   Phase change: Q = m · L   |   ΔU = Q − W',
    example:
      'Heating 2 kg of water (c = 4184 J/kg·K) from 20°C to 30°C (ΔT = 10 K) requires Q = 2 × 4184 × 10 = 83,680 J.',
    commonMistake:
      'At 0°C, ice melting into 0°C water absorbs huge latent heat (L_f = 334 kJ/kg) even though the thermometer stays at 0°C.',
  },
  {
    id: 'phy-magnetism',
    subjectId: 'phy',
    topic: 'Magnetism & Electromagnetic Induction (Faraday Law)',
    keywords: ['magnet', 'magnetic field', 'electromagnet', 'faraday', 'lenz', 'induction', 'solenoid', 'fleming'],
    summary:
      'Moving electric charges produce magnetic fields, and conversely a CHANGING magnetic flux through a coil induces an electromotive force (voltage). By Lenz’s Law, the induced current’s magnetic field always opposes the magnetic change that created it (conservation of energy).',
    intuition:
      'A stationary magnet sitting inside a wire coil produces ZERO current—nature reacts only to CHANGE in magnetic flux (ΔΦ_B / Δt).',
    steps: [
      'Magnetic flux through a loop of area A is Φ_B = B · A · cosθ.',
      'By Faraday’s Law, induced EMF ε = −N · (ΔΦ_B / Δt): faster motion or more coil turns N produces larger voltage.',
      'By Lenz’s Law (the minus sign), pushing a north pole in induces a north face pushing back against your hand.',
    ],
    formula: 'Φ_B = B·A·cosθ   |   ε = −N·(dΦ_B / dt)   |   Lorentz force: F = B·I·L·sinθ',
    example:
      'If flux through a 50-turn coil drops by 0.04 Wb in 0.2 s, induced voltage magnitude is |ε| = 50 × (0.04 / 0.2) = 10 V.',
    commonMistake:
      'Strong magnetic field alone does NOT induce current—only changing B, changing area A, or rotating angle θ (changing Φ_B) induces EMF.',
  },
  {
    id: 'phy-pressure-buoyancy',
    subjectId: 'phy',
    topic: 'Pressure, Density & Archimedes Principle',
    keywords: ['pressure', 'density', 'buoyancy', 'archimedes', 'pascal', 'fluid', 'upthrust', 'floating'],
    summary:
      'Pressure spreads normal force over surface area (P = F/A), and inside any fluid pressure increases linearly with depth (P = ρgh). Archimedes’ Principle explains floating quantitatively: upward buoyant force equals the weight of fluid displaced by the submerged volume.',
    intuition:
      'Deeper water sits under heavier water above it, so the bottom of an object always gets pushed upward slightly harder than its top gets pushed downward—that net push is buoyancy.',
    steps: [
      'Compute object density ρ_obj = m / V and compare it to fluid density ρ_fluid.',
      'Compute buoyant upthrust F_b = ρ_fluid · V_submerged · g.',
      'If ρ_obj < ρ_fluid, the object floats with fraction submerged equal to V_sub / V_total = ρ_obj / ρ_fluid.',
    ],
    derivation: [
      '**Hydrostatic Pressure (`P = P₀ + ρgh`):** Consider a vertical fluid column of cross-sectional area `A` and depth `h`. Volume `V = A·h`, so mass `m = ρ·V = ρ·A·h`.',
      'The weight pushing down on the bottom face is `W = m·g = ρ·A·h·g`, giving fluid gauge pressure `P_fluid = W / A = ρ·g·h`. Adding atmospheric pressure `P₀` on top gives `P = P₀ + ρ·g·h`.',
      '**Archimedes Buoyancy (`F_b = ρ_fluid·V_sub·g`):** For a submerged block of height `Δh = h₂ − h₁` and face area `A`, bottom pressure `P₂ = P₀ + ρgh₂` exceeds top pressure `P₁ = P₀ + ρgh₁`.',
      'Net upward force `F_b = (P₂ − P₁)·A = ρ·g·(h₂ − h₁)·A = ρ_fluid · V_sub · g`, which equals the weight of displaced fluid.',
    ],
    formula: 'P = F / A   |   Hydrostatic: P = P₀ + ρgh   |   Buoyancy: F_b = ρ_fluid · V_sub · g',
    example:
      'At 10 m depth in freshwater (ρ = 1000 kg/m³, g = 9.8 m/s²), gauge water pressure is P = 1000 × 9.8 × 10 = 98,000 Pa (~1 atm).',
    commonMistake:
      'Fluid pressure P = ρgh depends ONLY on vertical depth h and fluid density ρ—NOT on the total width or shape of the container.',
  },

  // MORE CHEMISTRY
  {
    id: 'che-reactions',
    subjectId: 'che',
    topic: 'Types of Chemical Reactions & Balancing Equations',
    keywords: ['reaction', 'combination', 'decomposition', 'displacement', 'double displacement', 'precipitation', 'balance'],
    summary:
      'Chemical reactions rearrange existing atoms into new bonds without creating or destroying any atom (Law of Conservation of Mass). Stoichiometric coefficients balance atom counts on both sides while leaving chemical subscripts untouched.',
    intuition:
      'Balancing an equation is like rearranging Lego bricks into a new model—you can only adjust how many whole molecules you take (coefficients), never change the bricks themselves (subscripts).',
    steps: [
      'Classify the pattern: Synthesis (A + B → AB), Decomposition (AB → A + B), Single Displacement (A + BC → AC + B), Double Displacement (AB + CD → AD + CB), or Combustion.',
      'Count each element on reactant (left) and product (right) sides.',
      'Adjust front coefficients (usually leaving H and O for last) until Left Atoms = Right Atoms.',
    ],
    formula: 'Conservation: Σatoms(reactants) = Σatoms(products)   |   Combustion: CₓHᵧ + O₂ → CO₂ + H₂O',
    example:
      'To balance __Fe + __O₂ → __Fe₂O₃: put 2 before Fe₂O₃, 3 before O₂, and 4 before Fe ⇒ 4Fe + 3O₂ → 2Fe₂O₃.',
    commonMistake:
      'NEVER balance an equation by changing chemical subscripts (like turning H₂O into H₂O₂)—changing subscripts changes the substance completely.',
  },
  {
    id: 'che-organic',
    subjectId: 'che',
    topic: 'Hydrocarbons & Organic Functional Groups',
    keywords: ['organic', 'alkane', 'alkene', 'alkyne', 'hydrocarbon', 'alcohol', 'carboxylic', 'iupac', 'isomer'],
    summary:
      'Carbon forms 4 covalent bonds (tetravalency) allowing long chains and rings. Homologous series share a predictable general formula differing by −CH₂− units, while attached functional groups (−OH, −CHO, −COOH) control chemical behavior.',
    intuition:
      'Every carbon needs 4 sticks (bonds). Each C=C double bond or ring replaces 2 hydrogens from the saturated alkane formula CₙH₂ₙ₊₂.',
    steps: [
      'Count the longest carbon chain (meth=1, eth=2, prop=3, but=4, pent=5, hex=6).',
      'Identify bond type: only single C−C (alkane: CₙH₂ₙ₊₂), one C=C (alkene: CₙH₂ₙ), one C≡C (alkyne: CₙH₂ₙ₋₂).',
      'Spot the functional group suffix: −OH (-ol alcohol), −CHO (-al aldehyde), −COOH (-oic acid).',
    ],
    formula: 'Alkane: CₙH₂ₙ₊₂   |   Alkene: CₙH₂ₙ   |   Alkyne: CₙH₂ₙ₋₂   |   Esterification: R−COOH + R′−OH ⇌ R−COOR′ + H₂O',
    example:
      'For n = 3 carbons: Propane is C₃H₈ (3×2+2 = 8), Propene is C₃H₆, Propyne is C₃H₄, and Propanol is C₃H₇OH.',
    commonMistake:
      'Remember alkenes and alkynes start at n = 2 carbons (Ethene C₂H₄)—there is no such molecule as "methene".',
  },

  // MORE BIOLOGY
  {
    id: 'bio-nervous',
    subjectId: 'bio',
    topic: 'Human Nervous System, Neuron & Reflex Arc',
    keywords: ['neuron', 'nerve', 'brain', 'synapse', 'reflex', 'axon', 'dendrite', 'spinal cord', 'action potential'],
    summary:
      'Neurons transmit information as fast electrical action potentials (~70 mV reversal via Na⁺/K⁺ ion channels) down an axon, then cross tiny synaptic gaps using chemical neurotransmitters. Spinal reflex arcs route urgent signals directly from sensory → relay → motor neuron for millisecond reaction.',
    intuition:
      'Inside a neuron, the message travels like an electric spark along a wire; at the synaptic gap between neurons, it switches into chemical "ferry boats" (neurotransmitters).',
    steps: [
      'Stimulus hits Receptor ⇒ sensory neuron fires an action potential (~+30 mV peak from −70 mV resting potential).',
      'At the Synapse, Ca²⁺ influx makes vesicles release neurotransmitters that diffuse across the cleft to trigger the next cell.',
      'Reflex pathway: Stimulus → Receptor → Sensory Neuron → Spinal Cord Relay → Motor Neuron → Effector.',
    ],
    formula: 'Resting Potential ≈ −70 mV   |   Action Potential Spike ≈ +30 mV   |   Speed v = distance / reflex delay',
    example:
      'Myelinated motor neurons conduct impulses up to 100 m/s because impulses jump between Nodes of Ranvier (saltatory conduction).',
    commonMistake:
      'Nerve impulses cross a SYNAPSE chemically via diffusion, NOT by electricity jumping directly across the empty gap.',
  },
  {
    id: 'bio-ecology',
    subjectId: 'bio',
    topic: 'Ecosystems, Food Chains & 10% Energy Law',
    keywords: ['ecosystem', 'food chain', 'food web', 'trophic', 'producer', 'consumer', 'decomposer', 'ecology'],
    summary:
      'Energy flows one-way through trophic levels while matter recycles endlessly. By Lindeman’s 10% Law, roughly 90% of energy at each level is lost as metabolic heat, respiration, or undigested waste—leaving only ~10% stored as biomass for the next consumer.',
    intuition:
      'Because 90% is lost at every step upward, eating 100 kg of grain supports ~10 kg of cow, which only supports ~1 kg of top carnivore—explaining why food chains rarely exceed 4–5 levels.',
    steps: [
      'Producers (level 1) fix solar energy into biomass E₁ via photosynthesis.',
      'Each step up retains ~10%: Eₙ = 0.1 × Eₙ₋₁ = E₁ × (0.1)ⁿ⁻¹.',
      'Decomposers (bacteria, fungi) break down dead organic matter at every level to return mineral nutrients.',
    ],
    formula: 'Eₙ = E₁ × (0.1)ⁿ⁻¹   |   Trophic Efficiency = (Energy at level n / Energy at level n−1) × 100%',
    example:
      'If plants capture 5,000 J, primary consumers (herbivores) get 500 J, secondary consumers get 50 J, and tertiary consumers get just 5 J.',
    commonMistake:
      'Energy CANNOT be recycled back to the sun—only chemical matter (C, N, H₂O) cycles in ecosystems, while energy flows one way and dissipates as heat.',
  },
  {
    id: 'bio-evolution',
    subjectId: 'bio',
    topic: 'Evolution, Hardy-Weinberg & Natural Selection',
    keywords: ['evolution', 'darwin', 'natural selection', 'adaptation', 'fossil', 'homologous', 'speciation', 'hardy-weinberg'],
    summary:
      'Populations carry natural genetic variation from random mutations and meiosis. Environmental selection pressures favor individuals whose traits raise survival and reproductive fitness, shifting allele frequencies over generations (quantified at non-evolving equilibrium by Hardy-Weinberg).',
    intuition:
      'Individuals do NOT evolve during their lifetime—the environment acts like a filter over many generations, making helpful alleles common in the population gene pool.',
    steps: [
      'Variation exists in a population due to random mutations and sexual recombination.',
      'Selection pressure (predators, disease, climate) increases survival/reproduction of well-adapted individuals.',
      'Track population genetics quantitatively with p + q = 1 and p² + 2pq + q² = 1.',
    ],
    formula: 'Allele frequencies: p + q = 1   |   Genotypes: p² + 2pq + q² = 1',
    example:
      'If 16% of a population has a recessive trait (q² = 0.16), then recessive allele frequency q = √0.16 = 0.4, dominant p = 0.6, and carriers 2pq = 48%.',
    commonMistake:
      'Antibiotics do NOT cause bacteria to invent resistance mutations on demand—resistant mutants already existed randomly, and antibiotics kill off the non-resistant competitors.',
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
      'Big-O measures how runtime or memory grows as input size n scales. Arrays give O(1) index access, Stacks obey LIFO (Last-In First-Out), Queues obey FIFO (First-In First-Out), Hash Tables average O(1) lookup, and Binary Search halves sorted search space each step for O(log n).',
    intuition:
      'Linear search checks every page of a dictionary one-by-one O(n); Binary Search opens straight to the middle and discards half every time O(log₂ n), finding 1 name out of 1,000,000 in just ~20 steps!',
    steps: [
      'Stack (LIFO): push/pop from top in O(1); used in function call stacks & undo history.',
      'Queue (FIFO): enqueue at back, dequeue at front in O(1); used in BFS & task scheduling.',
      'Fast sorting (Merge Sort, Quick Sort average) achieves O(n log n), far beating nested-loop O(n²) sorts like Bubble/Insertion.',
    ],
    formula: 'O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(2ⁿ)',
    example: 'With n = 1,024 items, O(n²) takes ~1,048,576 steps while O(n log n) takes ~10,240 steps and Binary Search O(log n) takes only 10 steps.',
    commonMistake:
      'Binary Search ONLY works if the array is already SORTED—running it on unsorted data fails.',
  },
  {
    id: 'cs-oop',
    subjectId: 'cs',
    topic: 'Object-Oriented Programming (4 Pillars of OOP)',
    keywords: ['oop', 'class', 'object', 'encapsulation', 'inheritance', 'polymorphism', 'abstraction', 'programming'],
    summary:
      'OOP models software around reusable Classes (blueprints) and Objects (instances) bundling data with methods. Its four pillars are Encapsulation (protecting internal state), Abstraction (exposing simple interfaces), Inheritance (extending parent behavior), and Polymorphism (one interface, many forms).',
    intuition:
      'A car’s dashboard is Abstraction (pedals + wheel hide complex engine physics), its locked hood protects parts (Encapsulation), an ElectricCar extends Car (Inheritance), and pressing "start" works differently per engine type (Polymorphism).',
    example: 'Method overriding allows Circle.area() and Square.area() to share the same Shape.area() call dynamically.',
    commonMistake:
      'Do not confuse Encapsulation (bundling + hiding raw data via private fields/getters) with Abstraction (simplifying the high-level design interface).',
  },
  {
    id: 'cs-dbms-net',
    subjectId: 'cs',
    topic: 'SQL, DBMS Normalization & OSI Network Layers',
    keywords: ['sql', 'database', 'dbms', 'primary key', 'foreign key', 'osi', 'tcp', 'ip', 'http', 'network'],
    summary:
      'Relational databases store tables linked by Primary Keys (unique non-null row IDs) and Foreign Keys (referential links across tables) normalized to eliminate duplicate data. On networks, the 7 OSI layers separate hardware signaling from Transport (reliable TCP vs fast UDP) and Application protocols (HTTP/DNS).',
    intuition:
      'TCP is like registered certified mail (numbered packets, acknowledgments, retransmission if lost); UDP is like shouting across a room (fast, minimal delay, okay for live video/gaming).',
    formula: '7 OSI Layers: Physical → Data Link → Network (IP) → Transport (TCP/UDP) → Session → Presentation → Application (HTTP)',
    commonMistake:
      'Remember SQL’s HAVING filters grouped aggregates (after GROUP BY), whereas WHERE filters individual rows BEFORE grouping.',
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
      'Earth has four concentric layers: thin solid Crust, hot convecting Mantle, liquid iron Outer Core (generating Earth’s magnetic field), and solid Inner Core. Mantle convection drives tectonic plates (convergent, divergent, transform boundaries), while Earth’s 23.5° axial tilt and differential heating drive seasons, monsoons, and winds.',
    intuition:
      'Hot mantle rock rises, spreads sideways like simmering soup, and cools—dragging Earth’s crustal plates along at centimeters per year until friction snaps as an earthquake.',
    steps: [
      'Convergent boundaries collide/subduct (forming Himalayas, ocean trenches, volcanoes); Divergent plates pull apart (mid-ocean ridges); Transform plates slide sideways (San Andreas).',
      'Atmosphere layers upward: Troposphere (all weather, clouds) → Stratosphere (ozone layer blocks UV) → Mesosphere (meteors burn) → Thermosphere → Exosphere.',
      'Earth rotates 360° in 24 hours ⇒ every 15° of longitude shifts local solar time by 1 hour (4 minutes per 1°).',
    ],
    formula: 'Longitude Time Shift = Δλ × 4 minutes/degree (15° = 1 hour East ahead, West behind)',
    example: 'At 30° E longitude, solar time is 30 × 4 = 120 minutes (2 hours) ahead of Greenwich (0° GMT).',
    commonMistake:
      'Seasons are caused by Earth’s 23.5° axial TILT changing sunlight angle—NOT because Earth gets closer to the Sun in July.',
  },

  // ECONOMICS & CIVICS
  {
    id: 'eco-demand-supply',
    subjectId: 'eco',
    topic: 'Law of Demand, Supply, GDP & Inflation',
    keywords: ['economics', 'demand', 'supply', 'equilibrium', 'gdp', 'inflation', 'monetary', 'fiscal', 'elasticity', 'constitution', 'democracy', 'rights'],
    summary:
      'Law of Demand: quantity demanded falls as price rises (ceteris paribus). Law of Supply: quantity supplied rises with price. Market equilibrium occurs where Demand = Supply. GDP = C + I + G + (X − M) measures total domestic output; Inflation is sustained general price rise controlled via central bank interest rates (monetary policy) and government tax/spending (fiscal policy).',
    intuition: 'Prices act like signals: high prices discourage buyers (lower demand) while tempting sellers to produce more (higher supply) until both meet at equilibrium.',
    formula: 'GDP = C + I + G + (X − M)',
    commonMistake: 'Do not confuse a movement ALONG the demand curve (caused by price change) with a SHIFT of the entire curve (caused by income, tastes, or substitutes).',
  },

  // DEEP DOUBT-BUSTING CONCEPTS ACROSS SUBJECTS
  {
    id: 'phy-speed-velocity',
    subjectId: 'phy',
    topic: 'Speed vs Velocity & Acceleration Intuition',
    keywords: ['speed', 'velocity', 'displacement', 'distance', 'scalar', 'vector', 'acceleration', 'average velocity'],
    summary:
      'Speed measures how fast you travel regardless of direction (scalar = distance / time). Velocity measures how fast AND in what direction your position changes (vector = displacement / time). Acceleration is the rate at which velocity changes—meaning turning a corner at constant speed IS still accelerating because direction changes.',
    intuition: 'If you run one full lap around a 400 m circular track and return to the start in 50 s, your speed is 8 m/s, but your net displacement is 0 m so your average velocity is 0 m/s.',
    steps: [
      'Identify total path length (distance) vs straight-line start-to-end change (displacement).',
      'Divide distance by time for Speed; divide displacement by time (with direction) for Velocity.',
      'Check if speed or direction changes over time: Δv / t gives Acceleration.',
    ],
    formula: 'Speed = d / t   |   Velocity v = Δx / Δt   |   Acceleration a = (v − u) / t',
    example: 'A car moving steadily at 60 km/h around a roundabout has constant speed, changing velocity, and nonzero centripetal acceleration.',
    commonMistake: 'Students often think zero acceleration means stationary. In reality, a = 0 only means constant velocity (either at rest OR moving in a straight line at steady speed).',
  },
  {
    id: 'phy-mass-weight',
    subjectId: 'phy',
    topic: 'Mass vs Weight (Why They Are Not the Same)',
    keywords: ['mass', 'weight', 'kilogram', 'newton', 'moon', 'gravity', 'compare mass weight'],
    summary:
      'Mass is the amount of matter in an object (measured in kg) and stays identical everywhere in the universe. Weight is the gravitational pull acting on that mass (a force measured in Newtons, W = m × g) and changes depending on local gravity.',
    intuition: 'Think of mass as "how much stuff" you are made of, and weight as "how hard the planet pulls down on that stuff."',
    formula: 'W = m × g   (Earth g ≈ 9.8 m/s²; Moon g ≈ 1.62 m/s²)',
    example: 'A 60 kg astronaut still has 60 kg mass on the Moon, but weighs ~588 N on Earth vs only ~97 N on the Moon.',
    commonMistake: 'Bathroom scales display kg because they are calibrated assuming Earth gravity (g = 9.8), even though the spring actually measures force (weight).',
  },
  {
    id: 'phy-circuits-series-parallel',
    subjectId: 'phy',
    topic: 'Series vs Parallel Electric Circuits',
    keywords: ['series', 'parallel', 'circuit', 'resistor', 'voltage', 'current', 'bulb', 'equivalent resistance'],
    summary:
      'In a Series circuit, components share one single path: current (I) is identical everywhere, voltage splits across components, and if one bulb breaks the entire loop goes dark. In a Parallel circuit, branches split current while sharing the exact same voltage across each branch, lowering total resistance.',
    intuition: 'Series is like a single-lane toll road (every car passes every booth, total traffic jam adds up). Parallel is like opening extra toll lanes (more paths mean less total resistance and higher total flow).',
    formula: 'Series: R_eq = R₁ + R₂ (I same, V splits)   |   Parallel: 1/R_eq = 1/R₁ + 1/R₂ (V same, I splits)',
    example: 'House lights are wired in parallel so switching off one bedroom light does not turn off the kitchen.',
    commonMistake: 'Adding another resistor in parallel DECREASES total equivalent resistance (never increases it), because you opened an extra path for current.',
  },
  {
    id: 'che-ice-floats',
    subjectId: 'che',
    topic: 'Why Ice Floats on Water (Hydrogen Bonding & Density)',
    keywords: ['ice', 'float', 'water', 'density', 'hydrogen bond', 'anomalous expansion', 'crystal lattice'],
    summary:
      'Normally solids are denser than liquids, but water is an exception due to hydrogen bonding. When water freezes below 4°C, hydrogen bonds lock H₂O molecules into an open hexagonal crystal lattice with empty space between molecules, making ice (~0.92 g/cm³) less dense than liquid water (~1.00 g/cm³).',
    intuition: 'Liquid water molecules jostle close together; freezing forces them to hold hands at arm’s length in a rigid cage, taking up ~9% more volume for the same mass.',
    formula: 'Density ρ = Mass / Volume   (ρ_ice ≈ 0.917 g/cm³ < ρ_water ≈ 1.00 g/cm³)',
    example: 'Lakes freeze from the top down in winter, insulating liquid water underneath so fish and aquatic plants survive.',
    commonMistake: 'Water reaches its maximum density at 4°C (not 0°C), which is why deep lake bottoms stay near 4°C in winter.',
  },
  {
    id: 'che-exo-endo',
    subjectId: 'che',
    topic: 'Exothermic vs Endothermic Reactions',
    keywords: ['exothermic', 'endothermic', 'enthalpy', 'heat', 'delta h', 'combustion', 'ice pack'],
    summary:
      'Exothermic reactions release thermal energy to the surroundings (ΔH < 0, surroundings get warmer) because new bonds formed are stronger than bonds broken. Endothermic reactions absorb thermal energy from surroundings (ΔH > 0, surroundings feel colder).',
    intuition: 'EXothermic = heat EXits into the room (like a campfire). ENdothermic = heat ENters the system (like a cold pack or melting ice).',
    formula: 'ΔH = H(products) − H(reactants)   |   Exothermic: ΔH < 0   |   Endothermic: ΔH > 0',
    example: 'Combustion and neutralization are exothermic; photosynthesis and instant ammonium nitrate cold packs are endothermic.',
    commonMistake: 'When touching an endothermic flask, your hand feels COLD because the reaction is pulling heat OUT of your hand.',
  },
  {
    id: 'che-stoich-limiting',
    subjectId: 'che',
    topic: 'Limiting Reagent & Reaction Yield',
    keywords: ['limiting reagent', 'excess', 'stoichiometry', 'percent yield', 'theoretical yield', 'moles'],
    summary:
      'The limiting reagent is the reactant that runs out first in a balanced chemical equation, completely stopping further product formation. The leftover reactant is in excess.',
    intuition: 'If you have 10 slices of bread and 3 slices of cheese, you can only make 3 cheese sandwiches—cheese is the limiting reagent and 4 slices of bread remain in excess.',
    steps: [
      'Write and balance the chemical equation.',
      'Convert given masses of each reactant into moles (n = mass / molar mass).',
      'Divide each reactant’s moles by its balanced coefficient; the smaller number is the limiting reagent.',
      'Use only the limiting reagent’s moles to compute product mass.',
    ],
    formula: 'Percent Yield = (Actual Yield / Theoretical Yield) × 100%',
    commonMistake: 'Never pick the limiting reagent by comparing grams directly—always convert to MOLES first and divide by the stoichiometric coefficient.',
  },
  {
    id: 'bio-osmosis-diffusion',
    subjectId: 'bio',
    topic: 'Diffusion vs Osmosis & Active Transport',
    keywords: ['osmosis', 'diffusion', 'active transport', 'semi permeable', 'hypotonic', 'hypertonic', 'isotonic', 'concentration'],
    summary:
      'Diffusion is passive movement of any particles from high to low concentration without energy. Osmosis is specifically the passive movement of WATER molecules across a selectively permeable membrane toward higher solute concentration. Active transport pumps substances against the gradient using ATP energy.',
    intuition: 'Diffusion spreads perfume across a room. Osmosis is water rushing into a salty raisin through its skin until concentrations balance.',
    example: 'In a hypotonic solution (pure water), animal red blood cells swell and may burst; plant cells become turgid because their cell wall resists bursting.',
    commonMistake: 'Osmosis ONLY moves solvent (water) through a semi-permeable membrane—never confuse it with solute molecules crossing.',
  },
  {
    id: 'bio-mitosis-meiosis',
    subjectId: 'bio',
    topic: 'Mitosis vs Meiosis (Cell Division)',
    keywords: ['mitosis', 'meiosis', 'diploid', 'haploid', 'gamete', 'crossing over', 'prophase', 'metaphase'],
    summary:
      'Mitosis is 1 division producing 2 genetically identical diploid (2n) body cells for growth, healing, and asexual reproduction. Meiosis has 2 divisions (Meiosis I & II) with crossing over, producing 4 genetically unique haploid (n) gametes (sperm/egg).',
    intuition: 'Mitosis = Photocopying an instruction manual cleanly for repair. Meiosis = Shuffling and halving chromosomes so two parents can combine without doubling DNA every generation.',
    example: 'Human body cells undergo mitosis (46 → 46 chromosomes); reproductive cells undergo meiosis (46 → 23 chromosomes).',
    commonMistake: 'DNA replicates ONLY ONCE before both mitosis and meiosis (during Interphase S-phase), NOT between Meiosis I and Meiosis II.',
  },
  {
    id: 'mat-derivatives-intuition',
    subjectId: 'mat',
    topic: 'Derivatives & Instantaneous Rate of Change',
    keywords: ['derivative', 'differentiation', 'slope', 'tangent', 'rate of change', 'power rule', 'chain rule', 'maxima', 'minima'],
    summary:
      'A derivative f′(x) measures the instantaneous rate of change—geometrically the exact slope of the tangent line touching a curve at a single point. When f′(x) = 0, a curve reaches a flat peak (local maximum), valley (minimum), or saddle point.',
    intuition: 'Average speed is total trip distance divided by hours; a derivative is what your car’s speedometer reads at ONE exact second.',
    steps: [
      'Power rule: multiply by the exponent and reduce the exponent by 1: d/dx(xⁿ) = n·xⁿ⁻¹.',
      'Derivative of a constant is 0 because constants never change.',
      'For nested functions f(g(x)), apply Chain Rule: f′(g(x)) · g′(x).',
    ],
    derivation: [
      'Start from the first-principles limit definition of the derivative: `f′(x) = lim(h→0) [f(x + h) − f(x)] / h`.',
      'For `f(x) = xⁿ` (positive integer `n`), expand `(x + h)ⁿ` using the Binomial Theorem: `xⁿ + n·xⁿ⁻¹h + [n(n−1)/2]·xⁿ⁻²h² + … + hⁿ`.',
      'Subtract `xⁿ` and divide every remaining term by `h`: `[f(x+h) − f(x)] / h = n·xⁿ⁻¹ + [n(n−1)/2]·xⁿ⁻²h + … + hⁿ⁻¹`.',
      'Take the limit `h → 0`: every term containing `h` vanishes, leaving **`d/dx(xⁿ) = n·xⁿ⁻¹`**.',
    ],
    formula: 'd/dx(xⁿ) = n·xⁿ⁻¹   |   Product: (uv)′ = u′v + uv′   |   Chain: (f∘g)′ = f′(g)·g′',
    example: 'For y = 3x² + 5x − 7, dy/dx = 6x + 5. At x = 2, the slope of the curve is 6(2) + 5 = 17.',
    commonMistake: 'Students often forget that d/dx(constant) = 0 or forget to multiply by the inner derivative when using the Chain Rule.',
  },
  {
    id: 'mat-integrals-intuition',
    subjectId: 'mat',
    topic: 'Integrals, Antiderivatives & Area Under a Curve',
    keywords: ['integral', 'integration', 'antiderivative', 'area under curve', 'definite integral', 'constant c', 'fundamental theorem'],
    summary:
      'Integration is the reverse of differentiation. An indefinite integral finds the family of antiderivatives (+ C). A definite integral ∫[a to b] f(x) dx adds infinitely thin slices to compute exact signed area between a curve and the x-axis.',
    intuition: 'If velocity v(t) is the derivative of position, then integrating velocity over time adds up every tiny instant to give total distance traveled.',
    formula: '∫ xⁿ dx = xⁿ⁺¹ / (n + 1) + C  (n ≠ −1)   |   ∫[a,b] f(x)dx = F(b) − F(a)',
    example: '∫₀³ x² dx = [x³/3]₀³ = 27/3 − 0 = 9.',
    commonMistake: 'Never forget the "+ C" constant on indefinite integrals, and remember regions BELOW the x-axis count as negative in a raw definite integral.',
  },
  {
    id: 'mat-logarithms',
    subjectId: 'mat',
    topic: 'Logarithms & Exponent Laws',
    keywords: ['logarithm', 'log', 'ln', 'exponent', 'power', 'base', 'exponential'],
    summary:
      'A logarithm answers "What exponent do I raise base b to in order to get x?": log_b(x) = y means bʸ = x. Logs turn multiplication into addition, division into subtraction, and powers into front multipliers.',
    intuition: 'Exponents grow fast (10³ = 1000); logarithms count the zeros/steps backward (log₁₀(1000) = 3).',
    formula: 'log(xy) = log x + log y   |   log(x/y) = log x − log y   |   log(xᵏ) = k·log x   |   log_b(1) = 0',
    example: 'log₂(32) = 5 because 2⁵ = 32.',
    commonMistake: 'log(x + y) does NOT equal log(x) + log(y). Only products inside a log split into a sum!',
  },
  {
    id: 'mat-linear-word',
    subjectId: 'mat',
    topic: 'Solving Equations & Algebra Balancing Method',
    keywords: ['linear equation', 'algebra', 'solve', 'variable', 'balance', 'transpose', 'unknown'],
    summary:
      'An equation states both sides have identical value. Solve for an unknown variable by undoing operations in reverse PEMDAS order while doing the exact same operation to both sides to preserve equality.',
    intuition: 'Think of an "=" sign as a balanced weighing scale—whatever weight you add, subtract, multiply, or divide on the left pan must also happen on the right pan.',
    steps: [
      'Simplify both sides (expand brackets and combine like terms).',
      'Move variable terms to one side and constant numbers to the other by adding/subtracting.',
      'Divide both sides by the variable’s coefficient to isolate x.',
    ],
    formula: 'ax + b = c  ⇒  x = (c − b) / a',
    example: 'For 3x − 4 = 11: add 4 to get 3x = 15, then divide by 3 to get x = 5.',
    commonMistake: 'When moving a negative term or multiplying across brackets like −2(x − 3), remember the negative distributes to BOTH terms: −2x + 6.',
  },
  {
    id: 'phy-momentum',
    subjectId: 'phy',
    topic: 'Momentum, Impulse & Conservation Laws',
    keywords: ['momentum', 'impulse', 'collision', 'elastic', 'inelastic', 'conservation', 'recoil'],
    summary:
      'Linear momentum p = m × v measures "mass in motion" (vector). Impulse J = F·Δt = Δp shows why extending impact time lowers peak force. In any closed system with zero net external force, total momentum before collision equals total momentum after collision.',
    intuition: 'Crumple zones and airbags do not reduce your change in momentum—they stretch Δt out over more milliseconds so the force hitting you drops dramatically.',
    derivation: [
      'During a collision between objects 1 and 2 for contact duration `Δt`, Newton’s Third Law requires `F₁₂ = −F₂₁` (equal and opposite interaction forces).',
      'By Newton’s Second Law (`F = Δp / Δt`), express each force via momentum change: `(m₁v₁ − m₁u₁)/Δt = −(m₂v₂ − m₂u₂)/Δt`.',
      'Multiply both sides by `Δt` and rearrange initial terms to one side and final terms to the other ⇒ **`m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂`**.',
    ],
    formula: 'p = m·v   |   Impulse J = F·Δt = m(v − u)   |   m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂',
    example: 'A 2 kg cart at 3 m/s (p = 6 kg·m/s) hitting and sticking to an identical stationary 2 kg cart moves off together at 1.5 m/s.',
    commonMistake: 'Momentum is ALWAYS conserved in isolated collisions, even in inelastic collisions where kinetic energy is lost as heat/sound.',
  },
  {
    id: 'bio-immunity',
    subjectId: 'bio',
    topic: 'Immune System, Antibodies & Vaccines',
    keywords: ['immune', 'antibody', 'antigen', 'vaccine', 'white blood cell', 'lymphocyte', 'memory cell', 'pathogen'],
    summary:
      'Pathogens carry surface markers called antigens. White blood cells (B-lymphocytes) make Y-shaped antibodies matching those specific antigens, while memory cells stay behind for years. Vaccines safely expose the body to weakened or harmless antigens so memory cells respond swiftly to real infection.',
    intuition: 'A vaccine is like giving your immune security guards a "Wanted" poster beforehand so they neutralize the real intruder before it can multiply.',
    example: 'Polio and tetanus vaccines build active immunity via memory B and T cells without causing the full disease.',
    commonMistake: 'Antibiotics kill BACTERIA (not viruses); vaccines prevent infections BEFORE exposure rather than acting like instant painkillers.',
  },
  {
    id: 'phy-coulomb',
    subjectId: 'phy',
    topic: "Coulomb's Law, Electric Field & Potential",
    keywords: ['coulomb', 'electrostatics', 'charge', 'electric field', 'electric potential', 'capacitance', 'capacitor', 'voltage'],
    summary:
      'Point charges exert mutual electrostatic force directly proportional to the product of charges (q₁q₂) and inversely proportional to the square of their separation (r²). Electric field E is the force per unit positive test charge, while electric potential V is potential energy per unit charge.',
    intuition:
      'Coulomb’s Law looks just like Newton’s gravity equation—except electric charges can both ATTRACT (unlike signs) and REPEL (like signs), and the electric force is vastly stronger than gravity.',
    steps: [
      'Electrostatic force magnitude: F = k·|q₁·q₂| / r² where k = 1/(4πε₀) ≈ 8.99 × 10⁹ N·m²/C².',
      'Divide force by test charge q to find Electric Field E = F / q = k·Q / r².',
      'For a capacitor storing charge Q at voltage V, Capacitance C = Q / V and stored energy U = ½CV².',
    ],
    formula: 'F = k·|q₁q₂|/r²   |   E = F/q = kQ/r²   |   V = kQ/r   |   C = Q/V',
    example:
      'Two +2 μC charges 0.3 m apart repel with F = (9×10⁹)(2×10⁻⁶)(2×10⁻⁶) / 0.3² = 0.036 / 0.09 = 0.4 N.',
    commonMistake:
      'Remember to square the distance r² for Force F and Field E, whereas Electric Potential V = kQ/r uses r (not r²) and IS a scalar with +/− signs.',
  },
  {
    id: 'phy-circular',
    subjectId: 'phy',
    topic: 'Uniform Circular Motion & Centripetal Force',
    keywords: ['circular motion', 'centripetal', 'centrifugal', 'angular velocity', 'omega', 'orbit', 'radian'],
    summary:
      'Even at constant speed v, a body moving on a circle of radius r continuously changes direction, creating inward centripetal acceleration a_c = v²/r. Maintaining this curve requires a real inward centripetal force F_c = mv²/r (gravity for orbits, friction for a car, tension for a string).',
    intuition:
      'An object wants to fly straight off along the tangent (Newton’s 1st law); centripetal force constantly pulls it sideways toward the center just enough to bend its path into a circle.',
    steps: [
      'Relate linear speed to period T or angular speed ω: v = 2πr / T = ω·r.',
      'Compute inward centripetal acceleration: a_c = v² / r = ω²·r.',
      'Set the net inward force equal to mv²/r (e.g., GMm/r² = mv²/r gives orbital speed v = √(GM/r)).',
    ],
    derivation: [
      'As an object moves along a circle of radius `r` by tiny angle `Δθ`, the position vectors form a thin triangle with arc `Δs = r·Δθ`.',
      'Since velocity `v` stays perpendicular to radius `r`, the velocity vectors `v₁` and `v₂` rotate by the same angle `Δθ`, forming a similar triangle with `|Δv| ≈ v·Δθ`.',
      'Divide by `r` and `v`: `|Δv| / v = Δs / r` ⇒ divide both sides by `Δt` as `Δt → 0`: `|Δv|/Δt = (v/r)·(Δs/Δt) = (v/r)·v` ⇒ **`a_c = v² / r`**.',
      'Multiply by mass `m` via Newton’s Second Law (`F = m·a_c`): **`F_c = m·v² / r = m·ω²·r`**.',
    ],
    formula: 'a_c = v² / r = ω²r   |   F_c = m·v² / r   |   v = 2πr / T',
    example:
      'A 2 kg ball swung at 4 m/s on a 0.8 m rope requires inward tension F_c = 2 × 4² / 0.8 = 40 N.',
    commonMistake:
      'Do NOT draw "centrifugal force" as a separate real force pulling outward in an inertial frame—feeling pushed outward is simply your own inertia trying to go straight.',
  },
  {
    id: 'phy-nuclear',
    subjectId: 'phy',
    topic: 'Radioactivity, Half-Life & Nuclear Energy',
    keywords: ['radioactivity', 'half life', 'alpha', 'beta', 'gamma', 'fission', 'fusion', 'e=mc2', 'isotope decay'],
    summary:
      'Unstable atomic nuclei decay spontaneously by emitting α (²₄He), β (fast electron/positron), or γ rays until reaching stability. Each half-life (t₁/₂) cuts remaining radioactive nuclei in half exponentially, while nuclear mass defect Δm converts into tremendous energy via E = Δm·c².',
    intuition:
      'Half-life works like repeated coin-flipping rounds: after 1 half-life 50% remains, after 2 half-lives 25% (not 0%!) remains, after 3 half-lives 12.5% remains.',
    steps: [
      'Find number of half-lives elapsed: n = t / t₁/₂.',
      'Compute remaining fraction or mass: N = N₀ · (½)ⁿ.',
      'For nuclear reactions, compute mass defect Δm = m_reactants − m_products and energy E = Δm · c².',
    ],
    formula: 'N(t) = N₀ · (½)^(t / t½)   |   Activity A = λN   |   E = Δm · c²',
    example:
      'Starting with 80 g of an isotope whose half-life is 5 years, after 15 years (n = 15/5 = 3 half-lives), remaining mass = 80 × (½)³ = 10 g.',
    commonMistake:
      'Two half-lives do NOT decay 100% of the sample—they reduce it by ½ × ½ = ¼ (25% remaining).',
  },
  {
    id: 'che-gas-laws',
    subjectId: 'che',
    topic: "Gas Laws & Ideal Gas Equation (Boyle, Charles, PV=nRT)",
    keywords: ['gas law', 'ideal gas', 'boyle', 'charles', 'pv=nrt', 'kelvin', 'pressure', 'volume', 'temperature'],
    summary:
      'Gas molecules bounce constantly against container walls. Heating makes them hit harder and faster (raising P or V), while squeezing them into smaller volume raises collision frequency (Boyle’s Law: P₁V₁ = P₂V₂). All gas behavior combines into PV = nRT.',
    intuition:
      'Pressure comes from molecule collisions against walls: double the temperature (Kelvin) ⇒ double speed energy; halve the volume ⇒ twice as many collisions per second ⇒ double pressure.',
    steps: [
      'ALWAYS convert Celsius to Kelvin first: T(K) = T(°C) + 273.15.',
      'If gas moles n stay constant between two states, use Combined Gas Law: (P₁V₁)/T₁ = (P₂V₂)/T₂.',
      'For a single state linking moles n, pressure P, volume V, and Kelvin temp T, apply Ideal Gas Law: PV = nRT.',
    ],
    derivation: [
      'Combine the three empirical gas laws: Boyle’s Law (`V ∝ 1/P` at constant `T, n`), Charles’s Law (`V ∝ T` at constant `P, n`), and Avogadro’s Law (`V ∝ n` at constant `P, T`).',
      'Joint proportionality gives `V ∝ (n·T) / P`.',
      'Introduce the Universal Gas Constant `R` (`8.314 J/mol·K` or `0.0821 L·atm/mol·K`): `V = R · (n·T) / P` ⇒ multiply by `P` to get **`PV = nRT`**.',
      'For a sealed sample (`n` constant), `PV / T = nR = constant` ⇒ **`(P₁V₁)/T₁ = (P₂V₂)/T₂`**.',
    ],
    formula: 'PV = nRT   |   Combined: (P₁V₁)/T₁ = (P₂V₂)/T₂   |   T(K) = °C + 273.15   (R = 0.0821 L·atm/mol·K = 8.314 J/mol·K)',
    example:
      'Compressing 6 L of gas at 1 atm down to 2 L at constant temperature raises pressure to P₂ = (1 × 6) / 2 = 3 atm.',
    commonMistake:
      'Using °C instead of Kelvin in Charles’s Law or PV = nRT breaks proportionality—0°C is 273.15 K, NOT zero thermal energy!',
  },
  {
    id: 'che-equilibrium',
    subjectId: 'che',
    topic: "Chemical Equilibrium & Le Chatelier's Principle",
    keywords: ['equilibrium', 'reversible', 'le chatelier', 'kc', 'kp', 'forward rate', 'reverse rate', 'catalyst'],
    summary:
      'In a closed reversible reaction, dynamic equilibrium occurs when forward reaction rate equals reverse reaction rate so concentrations stay constant. The equilibrium constant Kc = [products]^coeff / [reactants]^coeff depends ONLY on temperature; Le Chatelier’s Principle predicts how the system shifts to oppose any imposed stress.',
    intuition:
      'Like walking up a downward escalator at matching speed: both reactions are still running fast, so from the outside the concentrations look steady.',
    steps: [
      'Write Kc using only gases (g) and aqueous species (aq), omitting pure solids (s) and liquids (l).',
      'Compare Reaction Quotient Q vs Kc: if Q < Kc, reaction shifts RIGHT (more products); if Q > Kc, shifts LEFT.',
      'Le Chatelier response: adding reactant shifts right; raising pressure shifts toward fewer gas moles; raising T favors the endothermic direction.',
    ],
    formula: 'aA + bB ⇌ cC + dD   ⇒   Kc = ([C]^c [D]^d) / ([A]^a [B]^b)   |   At Equilibrium: r_fwd = r_rev',
    example:
      'For N₂(g) + 3H₂(g) ⇌ 2NH₃(g) + heat (4 gas moles → 2 gas moles): high pressure pushes toward 2 moles (more NH₃), while a catalyst speeds up reaching equilibrium without shifting Kc.',
    commonMistake:
      'At equilibrium, forward and reverse RATES are equal—product and reactant CONCENTRATIONS do NOT have to be equal, and catalysts NEVER change Kc.',
  },
  {
    id: 'che-electrochem',
    subjectId: 'che',
    topic: "Electrochemistry, Galvanic Cells & Faraday's Law",
    keywords: ['electrochemistry', 'galvanic', 'voltaic', 'electrolytic', 'anode', 'cathode', 'faraday', 'cell potential'],
    summary:
      'Galvanic cells turn spontaneous redox reactions into electrical voltage (E°cell > 0) by physically separating oxidation (Anode) and reduction (Cathode) so electrons flow through an external wire. In electrolysis, electric current I passed for time t deposits mass proportional to charge Q = I·t.',
    intuition:
      'Remember "An Ox, Red Cat": OXidation always happens at the ANode (electrons exit here) and REDuction always happens at the CAThode (electrons enter here).',
    steps: [
      'Identify the Cathode (higher standard reduction potential E°) and Anode (lower E°).',
      'Compute cell EMF: E°_cell = E°_cathode − E°_anode (spontaneous when E°_cell > 0 and ΔG° = −nFE°_cell < 0).',
      'For electrolysis calculations: Q = I × t (coulombs), moles e⁻ = Q / F (F = 96,485 C/mol), deposited mass m = (Q / (z·F)) × M.',
    ],
    formula: 'E°_cell = E°_cathode − E°_anode   |   ΔG° = −n·F·E°_cell   |   Q = I·t   |   m = (I·t·M)/(z·F)',
    example:
      'In a Zn–Cu Daniell cell, E°(Cu²⁺/Cu) = +0.34 V and E°(Zn²⁺/Zn) = −0.76 V ⇒ E°_cell = +0.34 − (−0.76) = +1.10 V.',
    commonMistake:
      'Never multiply E° values by stoichiometric balancing coefficients—voltage is an intensive property (energy per coulomb).',
  },
  {
    id: 'bio-enzymes',
    subjectId: 'bio',
    topic: 'Enzymes, Activation Energy & Reaction Rate',
    keywords: ['enzyme', 'catalyst', 'substrate', 'active site', 'activation energy', 'denature', 'lock and key', 'induced fit'],
    summary:
      'Enzymes are biological protein catalysts that accelerate biochemical reactions millions of times by binding substrates at their complementary 3D active site, stabilizing the transition state and lowering the required Activation Energy (E_a) without being consumed.',
    intuition:
      'Think of Activation Energy as a mountain barrier between reactants and products: an enzyme carves a tunnel through the mountain so molecules cross vastly faster without changing where they start or end.',
    steps: [
      'Binding step: Enzyme + Substrate ⇌ Enzyme-Substrate Complex (E + S ⇌ ES → E + P).',
      'Raising temperature speeds collisions up to optimal T (~37°C in humans); beyond that, heat breaks weak H-bonds and DENATURES the active site shape.',
      'Extreme pH shifts alter R-group charges on the active site, reducing catalysis rate.',
    ],
    formula: 'E + S ⇌ ES → E + P   |   ΔG_reaction unchanged, while E_a(catalyzed) < E_a(uncatalyzed)',
    example:
      'Salivary amylase breaks starch into maltose rapidly near pH 6.8–7.0, but stops working inside the acidic stomach (pH ~2).',
    commonMistake:
      'Enzymes do NOT "die" at high heat—proteins are chemicals, not living organisms; say they DENATURE (lose 3D active-site shape).',
  },
  {
    id: 'bio-homeostasis',
    subjectId: 'bio',
    topic: 'Homeostasis, Negative Feedback & Blood Sugar Control',
    keywords: ['homeostasis', 'negative feedback', 'insulin', 'glucagon', 'kidney', 'nephron', 'thermoregulation', 'adh'],
    summary:
      'Homeostasis maintains steady internal conditions (temperature ~37°C, blood glucose ~90 mg/dL, blood pH ~7.4, water balance) despite outer changes. Nearly all regulation uses Negative Feedback loops: any deviation from a set point triggers an opposite corrective response.',
    intuition:
      'Negative feedback works exactly like a home thermostat: if the room gets too hot, the AC turns ON to push temperature BACK DOWN toward the target.',
    steps: [
      'Receptor detects deviation from set point (e.g., high blood glucose after a meal) ⇒ signals Control Center (pancreas/hypothalamus).',
      'High glucose triggers Insulin release ⇒ liver/muscles convert glucose → glycogen (glucose drops back to normal).',
      'Low glucose triggers Glucagon release ⇒ liver breaks glycogen → glucose (glucose rises back to normal).',
    ],
    formula: 'Set Point ± Deviation → Negative Feedback Effector → Restores Equilibrium (Δ → 0)',
    example:
      'When dehydrated, the pituitary secretes more ADH, making kidney collecting ducts more permeable so water is reabsorbed back into blood.',
    commonMistake:
      '"Negative" feedback does NOT mean harmful—it means the response NEGATES (reverses) the change to stabilize the body.',
  },
  // EXPANDED HIGH-FREQUENCY PHYSICS, CHEMISTRY, BIOLOGY & MATHS TOPICS
  {
    id: 'phy-bernoulli',
    subjectId: 'phy',
    topic: "Bernoulli's Principle & Continuity Equation",
    keywords: ['bernoulli', 'fluid', 'continuity', 'pressure', 'velocity', 'airfoil', 'lift', 'venturi', 'streamline'],
    summary:
      'In steady, incompressible, non-viscous fluid flow, total mechanical energy per unit volume stays constant along a streamline. By the Continuity Equation (A₁v₁ = A₂v₂), fluid speeds up when squeezed into a narrower pipe, and by Bernoulli’s Equation that gain in kinetic energy comes directly from a drop in static pressure.',
    intuition:
      'Think of a river squeezing through a narrow canyon: water must speed up so the same volume passes every second, and pushing water faster takes pressure away from the walls—so faster flow = lower sideways pressure!',
    steps: [
      'Apply Continuity A₁·v₁ = A₂·v₂ to relate pipe cross-section area A and flow speed v.',
      'Apply Bernoulli’s energy conservation: P₁ + ½ρv₁² + ρgh₁ = P₂ + ½ρv₂² + ρgh₂.',
      'At equal height (h₁ = h₂), ΔP = P₁ − P₂ = ½ρ(v₂² − v₁²), explaining Venturi meters and lift.',
    ],
    derivation: [
      '**Continuity (`A₁v₁ = A₂v₂`):** Mass entering pipe section 1 in time `Δt` is `Δm = ρ·A₁·(v₁Δt)`, which must equal mass leaving section 2 `ρ·A₂·(v₂Δt)` for incompressible fluid (`ρ` constant) ⇒ `A₁v₁ = A₂v₂`.',
      '**Bernoulli’s Equation:** Consider fluid mass `Δm = ρ·ΔV` pushed forward from section 1 (`P₁, v₁, h₁`) to section 2 (`P₂, v₂, h₂`). Net pressure work done on the fluid is `W_net = (P₁ − P₂)·ΔV`.',
      'Equate net work to mechanical energy gain (`W_net = ΔKE + ΔPE`): `(P₁ − P₂)·ΔV = ½(ρ·ΔV)(v₂² − v₁²) + (ρ·ΔV)·g·(h₂ − h₁)`.',
      'Divide every term by `ΔV` and group subscripts 1 and 2 ⇒ **`P₁ + ½ρv₁² + ρgh₁ = P₂ + ½ρv₂² + ρgh₂` (`P + ½ρv² + ρgh = constant`)**.',
    ],
    formula: 'A₁v₁ = A₂v₂   |   P + ½ρv² + ρgh = constant',
    example: 'If air (ρ = 1.2 kg/m³) speeds up from 20 m/s beneath a wing to 40 m/s above it, ΔP = ½(1.2)(40² − 20²) = 720 Pa upward pressure difference.',
    commonMistake:
      'Bernoulli applies ONLY along a streamline for steady incompressible flow—do not say high speed "causes" low pressure in unrelated turbulent wakes without pressure gradients accelerating the flow.',
  },
  {
    id: 'phy-torque',
    subjectId: 'phy',
    topic: 'Torque, Moment of Force & Equilibrium',
    keywords: ['torque', 'moment', 'lever', 'pivot', 'fulcrum', 'rotational equilibrium', 'clockwise', 'anticlockwise'],
    summary:
      'Torque (moment of force) measures how strongly a force twists an object around a pivot point. It grows both with force magnitude and perpendicular lever arm distance r⊥ = r·sinθ. An object is in complete static equilibrium only when BOTH net force ΣF = 0 and net torque Στ = 0.',
    intuition:
      'Pushing a heavy door right next to its hinges takes huge effort (tiny r), whereas pushing gently at the outer handle (large r) swings it open effortlessly.',
    steps: [
      'Measure perpendicular distance r from pivot to the force line of action (or use τ = r·F·sinθ).',
      'Assign + sign to counterclockwise torques and − sign to clockwise torques.',
      'For rotational balance: Στ_clockwise = Στ_anticlockwise ⇒ F₁·d₁ = F₂·d₂.',
    ],
    formula: 'τ = r · F · sinθ   |   Equilibrium: ΣF = 0  and  Στ = 0',
    example: 'On a seesaw, a 400 N child sitting 1.5 m from the fulcrum balances a 300 N friend sitting at d = (400 × 1.5)/300 = 2.0 m on the opposite side.',
    commonMistake:
      'Pushing straight through the hinge gives θ = 0° (sin 0° = 0), producing ZERO torque regardless of how hard you push.',
  },
  {
    id: 'phy-shm-pendulum',
    subjectId: 'phy',
    topic: 'Simple Harmonic Motion (SHM) & Pendulum',
    keywords: ['shm', 'simple harmonic', 'pendulum', 'spring', 'hooke', 'oscillation', 'period', 'amplitude'],
    summary:
      'Simple Harmonic Motion occurs whenever a restoring force pulls an object back toward equilibrium in direct proportion to displacement (F = −kx). A pendulum’s period depends ONLY on string length L and gravity g—completely independent of bob mass!',
    intuition:
      'A heavier pendulum bob feels stronger gravity downward, but has proportionally more inertia to accelerate—so the extra mass cancels out perfectly, leaving period dependent only on √(L/g).',
    steps: [
      'Spring-mass restoring force obeys Hooke’s Law: F = −k·x, with period T = 2π√(m / k).',
      'Simple pendulum period (small angles < 15°): T = 2π√(L / g) and frequency f = 1 / T.',
      'Mechanical energy swaps continuously between kinetic (max at center) and potential (max at endpoints): E = ½kA².',
    ],
    derivation: [
      '**Spring SHM (`T = 2π√(m/k)`):** Combine Hooke’s Law `F = −k·x` with `F = m·a`: `a = −(k/m)x`. Compare to SHM defining equation `a = −ω²x` ⇒ `ω = √(k/m)` ⇒ `T = 2π / ω = 2π√(m/k)`.',
      '**Simple Pendulum (`T = 2π√(L/g)`):** At small angle `θ` (`sinθ ≈ θ = x/L`), tangential gravity pull is `F = −m·g·sinθ ≈ −m·g·(x/L)`.',
      'Divide by mass `m`: `a = −(g/L)·x`. Matching `a = −ω²x` gives `ω = √(g/L)` ⇒ **`T = 2π / ω = 2π√(L/g)`** (note bob mass `m` cancels out!).',
    ],
    formula: 'F = −k·x   |   Pendulum: T = 2π√(L / g)   |   Spring: T = 2π√(m / k)   |   E = ½kA²',
    example: 'To double a pendulum’s oscillation period T, you must quadruple (4×) its length L because T ∝ √L.',
    commonMistake:
      'Mass does NOT change a pendulum’s period, and amplitude does NOT change T for small swings—only Length L and gravity g do!',
  },
  {
    id: 'phy-doppler',
    subjectId: 'phy',
    topic: 'Doppler Effect (Moving Source & Observer)',
    keywords: ['doppler', 'siren', 'pitch', 'frequency shift', 'redshift', 'blueshift', 'moving source'],
    summary:
      'When a wave source or observer moves relative to the medium, wavefronts get bunched closer together ahead (higher observed frequency/pitch) and stretched wider behind (lower frequency/pitch). In astronomy, light from receding galaxies stretches to longer wavelengths (redshift).',
    intuition:
      'Imagine throwing tennis balls once per second while running toward a friend: each ball starts closer than the last, so your friend catches them faster than once per second!',
    steps: [
      'Identify wave speed v (sound ≈ 343 m/s), source speed v_s, and observer speed v_o.',
      'Approach INCREASES observed frequency (+ in numerator for observer approaching, − in denominator for source approaching).',
      'Recession DECREASES observed frequency (− in numerator / + in denominator).',
    ],
    formula: "f' = f · (v ± v_o) / (v ∓ v_s)   (top sign = approaching, bottom sign = moving away)",
    example: 'A 600 Hz ambulance siren moving toward a stationary listener at 34 m/s (v = 340 m/s) sounds higher: f′ = 600 × 340/(340 − 34) ≈ 666.7 Hz.',
    commonMistake:
      'Frequency shifts UP when source and listener move CLOSER—it is NOT higher only because sound is louder; even at constant speed the pitch drops suddenly right as it passes you.',
  },
  {
    id: 'phy-tir',
    subjectId: 'phy',
    topic: 'Total Internal Reflection & Optical Fibers',
    keywords: ['total internal reflection', 'critical angle', 'optical fiber', 'mirage', 'refraction', 'prism'],
    summary:
      'When light travels from a denser medium (higher n₁, e.g. glass/water) toward a rarer medium (lower n₂, air), rays bend away from the normal. Beyond the Critical Angle θ_c (where refracted angle hits 90°), 100% of light reflects cleanly inside the denser material—powering fiber-optic internet.',
    intuition:
      'Tilting a beam flatter and flatter inside glass pushes the exiting beam closer to the glass surface until it can no longer escape at all and bounces completely back inside like a perfect mirror.',
    steps: [
      'Verify BOTH conditions: (1) light starts in higher refractive index n₁ > n₂, AND (2) incident angle θ_i > θ_c.',
      'Solve Snell’s Law with θ₂ = 90° (sin 90° = 1): n₁·sin(θ_c) = n₂ ⇒ sin(θ_c) = n₂ / n₁.',
      'If θ_i > θ_c, zero light escapes and angle of reflection equals θ_i.',
    ],
    formula: 'sin(θ_c) = n₂ / n₁   (requires n₁ > n₂ and θ_i > θ_c)',
    example: 'For glass (n₁ = 1.5) in air (n₂ = 1.0): sin(θ_c) = 1 / 1.5 = 0.667 ⇒ θ_c ≈ 41.8°. Diamonds (n = 2.42) have θ_c ≈ 24.4°, trapping light to sparkle intensely.',
    commonMistake:
      'Total internal reflection NEVER happens going from air (n=1) into glass (n=1.5)—it can ONLY occur going from HIGHER n to LOWER n.',
  },
  {
    id: 'phy-transformer',
    subjectId: 'phy',
    topic: 'Transformers & High-Voltage AC Power Transmission',
    keywords: ['transformer', 'step up', 'step down', 'primary coil', 'secondary coil', 'alternating current', 'power loss'],
    summary:
      'Transformers use changing AC magnetic flux in a soft-iron core to step alternating voltage up or down via coil turns ratio (V_p/V_s = N_p/N_s). Stepping voltage way up for cross-country lines slashes current I, slashing resistive heat loss P_loss = I²R.',
    intuition:
      'Transformers cannot create free energy (Input Power V_p·I_p ≈ Output Power V_s·I_s): stepping voltage UP 10× forces current DOWN 10×, cutting wire heating losses by 10² = 100×!',
    steps: [
      'Voltage ratio follows coil turns directly: V_s / V_p = N_s / N_p.',
      'Ideal power conservation gives inverse current ratio: V_p·I_p = V_s·I_s ⇒ I_s / I_p = N_p / N_s.',
      'Wire heat loss along transmission cables equals P_loss = I² · R_cable.',
    ],
    derivation: [
      'Assume the soft-iron core guides the exact same changing magnetic flux `Φ_B` through both coils (`N_p` primary turns, `N_s` secondary turns).',
      'By Faraday’s Law, induced voltages are `V_p = N_p · |dΦ_B/dt|` and `V_s = N_s · |dΦ_B/dt|`.',
      'Divide the two equations so `|dΦ_B/dt|` cancels out ⇒ **`V_p / V_s = N_p / N_s`**.',
      'For an ideal lossless transformer, `P_in = P_out` ⇒ `V_p·I_p = V_s·I_s` ⇒ **`I_s / I_p = V_p / V_s = N_p / N_s`**.',
    ],
    formula: 'V_p / V_s = N_p / N_s = I_s / I_p   |   P_in = P_out (ideal)   |   P_loss = I²R',
    example: 'A transformer with 200 primary turns at 120 V and 1,000 secondary turns steps voltage up to V_s = 120 × (1000/200) = 600 V.',
    commonMistake:
      'Transformers DO NOT work with steady DC (like a battery), because steady current produces zero CHANGING magnetic flux in the core.',
  },
  {
    id: 'phy-photoelectric',
    subjectId: 'phy',
    topic: 'Photoelectric Effect & Quantum Photons',
    keywords: ['photoelectric', 'photon', 'planck', 'work function', 'threshold frequency', 'einstein', 'quantum'],
    summary:
      'Light arrives in discrete energy packets (photons) of energy E = h·f. Shining light on a metal ejects electrons ONLY if a single photon’s frequency exceeds the metal’s threshold f₀ (energy ≥ Work Function Φ); brighter light raises electron count, while higher frequency raises electron kinetic energy.',
    intuition:
      'Think of knocking an apple off a tree: throwing 1,000 gentle ping-pong balls (low-frequency red light, bright) won’t knock it down, but ONE fast baseball (high-frequency UV photon) pops it loose immediately!',
    steps: [
      'Compute incoming photon energy: E = h·f = h·c / λ (h = 6.626 × 10⁻³⁴ J·s).',
      'Compare E against metal Work Function Φ = h·f₀; if E < Φ, zero electrons emit regardless of brightness.',
      'Excess energy becomes max kinetic energy: KE_max = h·f − Φ = e·V_stop.',
    ],
    derivation: [
      'A single light quantum (photon) carries discrete energy `E = h·f`.',
      'When an electron absorbs one photon, a minimum threshold energy `Φ = h·f₀` (Work Function) is spent just breaking free from the metal surface.',
      'By conservation of energy, whatever energy remains becomes the electron’s maximum kinetic energy: **`KE_max = h·f − Φ = h(f − f₀)`**.',
      'Applying reverse stopping voltage `V_s` until the fastest electron stops gives `e·V_s = KE_max = h·f − Φ`.',
    ],
    formula: 'E_photon = h·f = hc/λ   |   KE_max = h·f − Φ   |   Φ = h·f₀   |   KE_max = e·V_s',
    example: 'If 5.0 eV UV photons hit zinc (Φ = 4.3 eV), emitted photoelectrons leave with max kinetic energy 5.0 − 4.3 = 0.7 eV.',
    commonMistake:
      'Increasing light INTENSITY increases the number of emitted electrons per second (photocurrent), NOT their maximum kinetic energy—only increasing FREQUENCY raises KE_max.',
  },
  {
    id: 'che-kinetics',
    subjectId: 'che',
    topic: 'Reaction Rates, Activation Energy & Catalysts',
    keywords: ['rate of reaction', 'kinetics', 'activation energy', 'catalyst', 'collision theory', 'surface area', 'rate law'],
    summary:
      'Reactions occur only when reactant molecules collide with BOTH proper orientation and kinetic energy ≥ Activation Energy (E_a). Higher temperature, concentration, pressure, surface area, or adding a catalyst speeds up reaction rate by raising effective collision frequency or lowering E_a.',
    intuition:
      'Even a tiny temperature boost (e.g. +10°C) can double reaction rate—not because molecules move twice as fast, but because exponentially MORE molecules cross the E_a threshold!',
    steps: [
      'Rate = −(1/a)Δ[A]/Δt = +(1/c)Δ[C]/Δt (or empirically Rate = k[A]^m[B]^n).',
      'Temperature boost increases rate constant k exponentially via Arrhenius equation k = A·e^(−E_a / RT).',
      'Catalysts provide an alternative lower-E_a pathway and are regenerated unchanged at the end.',
    ],
    formula: 'Rate = k[A]^m[B]^n   |   k = A · e^(−E_a / RT)   |   Catalyst lowers E_a, keeps ΔH unchanged',
    example: 'Powdered CaCO₃ fizzes violently faster in HCl than a single marble lump of the same mass because crushing multiplies exposed surface area.',
    commonMistake:
      'Reaction exponents m and n in Rate = k[A]^m[B]^n MUST come from experimental rate data—do NOT just copy coefficients from the overall balanced equation.',
  },
  {
    id: 'che-vsepr',
    subjectId: 'che',
    topic: 'VSEPR Molecular Geometry & Hybridization',
    keywords: ['vsepr', 'hybridization', 'sp3', 'sp2', 'tetrahedral', 'linear', 'trigonal planar', 'bent', 'lone pair', 'bond angle'],
    summary:
      'Valence Shell Electron Pair Repulsion (VSEPR) predicts 3D molecular shapes because electron domains (bonds + lone pairs) around a central atom repel to sit as far apart as possible. Lone pairs occupy wider space than bonding pairs, squeezing bond angles slightly smaller.',
    intuition:
      'Tie 2, 3, or 4 identical balloons together at a knot: they automatically spring into Linear (180°), Trigonal Planar (120°), or Tetrahedral (109.5°) geometry without anyone measuring!',
    steps: [
      'Draw Lewis structure and count steric domains around central atom (single/double/triple bond = 1 domain each; lone pair = 1 domain).',
      '2 domains ⇒ sp Linear (180°); 3 domains ⇒ sp² Trigonal Planar (120°); 4 domains ⇒ sp³ Tetrahedral (109.5°).',
      'Subtract lone-pair crowding (~2° per lone pair): NH₃ (1 lone pair) bends to 107°; H₂O (2 lone pairs) bends to 104.5°.',
    ],
    formula: 'Steric Number = (# σ-bonds) + (# lone pairs)   |   SN=2: sp (180°), SN=3: sp² (120°), SN=4: sp³ (109.5°)',
    example: 'CO₂ (2 double bonds, 0 lone pairs) is linear 180° (nonpolar); H₂O (2 single bonds, 2 lone pairs) is bent 104.5° (strongly polar).',
    commonMistake:
      'A double or triple bond counts as ONLY ONE electron domain in VSEPR—that is why CO₂ is linear (2 domains), not bent.',
  },
  {
    id: 'che-colligative',
    subjectId: 'che',
    topic: 'Colligative Properties (Boiling Elevation & Freezing Depression)',
    keywords: ['colligative', 'boiling point elevation', 'freezing point depression', 'osmotic pressure', 'vant hoff', 'molality'],
    summary:
      'Adding dissolved solute particles lowers a solvent’s vapor pressure—pushing its boiling point UP and its freezing point DOWN regardless of solute identity. These colligative shifts depend purely on total dissolved particle concentration multiplied by the van ’t Hoff dissociation factor i.',
    intuition:
      'Dissolved salt ions get in the way of water molecules trying to snap into a neat ice crystal (lowering freezing point so icy roads melt) AND block molecules escaping as steam (raising boiling point).',
    steps: [
      'Compute molality m = moles of solute / kg of solvent (note: kg of SOLVENT, not total solution!).',
      'Find van ’t Hoff factor i: non-electrolytes (sugar, urea) have i = 1; NaCl → Na⁺ + Cl⁻ gives i ≈ 2; CaCl₂ gives i ≈ 3.',
      'Compute shifts: ΔT_b = i·K_b·m (add to T_b°); ΔT_f = i·K_f·m (subtract from T_f°).',
    ],
    formula: 'ΔT_b = i · K_b · m   |   ΔT_f = i · K_f · m   |   Osmotic Pressure Π = i · M · R · T',
    example: 'Dissolving 1 mol NaCl (i = 2) in 1 kg water (K_f = 1.86 °C/m) lowers freezing point by ΔT_f = 2 × 1.86 × 1 = 3.72°C (freezes at −3.72°C).',
    commonMistake:
      'Always multiply by the van ’t Hoff factor i for ionic salts (1 M CaCl₂ drops freezing point ~3× as much as 1 M glucose!), and use molality (kg solvent) for ΔT_b/ΔT_f.',
  },
  {
    id: 'che-metallurgy',
    subjectId: 'che',
    topic: 'Metallurgy, Reactivity Series & Corrosion Prevention',
    keywords: ['metallurgy', 'ore', 'roasting', 'calcination', 'corrosion', 'rust', 'galvanization', 'alloy', 'reactivity series'],
    summary:
      'How a metal is extracted from ore depends on its position in the reactivity series: unreactive metals occur native, middle-reactivity sulfide/carbonate ores undergo roasting/calcination then carbon reduction, and highly reactive metals (Na, K, Ca, Al) require electrolytic reduction. Alloys and galvanization protect iron from rust.',
    intuition:
      'Reactive metals grip oxygen tightly—mild heating with carbon cannot pry oxygen away from Aluminum or Sodium, so you must force electrons back in with electricity.',
    steps: [
      'Roasting heats sulfide ores in air (2ZnS + 3O₂ → 2ZnO + 2SO₂); Calcination heats carbonate ores with limited air (ZnCO₃ → ZnO + CO₂).',
      'Reduce metal oxide using Carbon (ZnO + C → Zn + CO) or Thermite displacement (Fe₂O₃ + 2Al → 2Fe + Al₂O₃).',
      'Prevent iron rusting (Fe₂O₃·xH₂O) using Galvanization: zinc coat protects physically AND acts as a sacrificial anode even when scratched.',
    ],
    formula: 'Roasting (O₂): MS → MO + SO₂   |   Calcination (no O₂): MCO₃ → MO + CO₂   |   Thermite: Fe₂O₃ + 2Al → 2Fe + Al₂O₃',
    example: 'Steel (Iron + ~0.1–1.5% Carbon) and Brass (Copper + Zinc) are alloys engineered to improve strength and corrosion resistance.',
    commonMistake:
      'Rusting requires BOTH Oxygen AND Water together—dry air or boiled oxygen-free water alone will NOT rust iron.',
  },
  {
    id: 'bio-digestion',
    subjectId: 'bio',
    topic: 'Human Digestive System, Enzymes & Nutrient Absorption',
    keywords: ['digestion', 'digestive', 'amylase', 'pepsin', 'trypsin', 'lipase', 'bile', 'villi', 'stomach', 'small intestine'],
    summary:
      'Digestion hydrolyzes large insoluble macromolecules into absorbable monomers step-by-step across specialized pH zones: Salivary Amylase starts starch breakdown in the mouth, acidic Stomach Pepsin breaks proteins, liver Bile emulsifies fats, and Pancreatic/Intestinal enzymes finish digestion for absorption through finger-like Villi.',
    intuition:
      'Think of digestion like unzipping long LEGO chains into single bricks: Carbohydrates → Glucose, Proteins → Amino Acids, and Fats → Fatty Acids + Glycerol so they can fit across intestinal walls into blood.',
    steps: [
      'Mouth (pH ~7): Salivary Amylase converts Starch → Maltose.',
      'Stomach (HCl, pH ~2): Pepsin digests Proteins → Peptides while HCl kills microbes.',
      'Small Intestine (alkaline, pH ~8): Bile (NOT an enzyme!) emulsifies fat droplets; Amylase, Trypsin, and Lipase finish digestion; Villi maximize surface area for absorption.',
    ],
    formula: 'Starch → Maltose → Glucose   |   Protein → Peptides → Amino Acids   |   Lipids → Fatty Acids + Glycerol',
    example: 'Villi and microvilli fold the small intestine lining like a plush towel, boosting absorptive surface area over 600×.',
    commonMistake:
      'Bile contains NO digestive enzymes—it physically emulsifies large fat globules into tiny droplets so Lipase enzyme has vastly more surface area to attack.',
  },
  {
    id: 'bio-kidney',
    subjectId: 'bio',
    topic: 'Kidney Nephron, Ultrafiltration & Osmoregulation',
    keywords: ['kidney', 'nephron', 'bowman', 'glomerulus', 'ultrafiltration', 'reabsorption', 'urea', 'urine', 'osmoregulation'],
    summary:
      'Each kidney holds ~1 million nephrons that clean blood urea while conserving water, glucose, and vital ions. High pressure in the Glomerulus squeezes small molecules into Bowman’s capsule (Ultrafiltration), tubules reclaim 100% of glucose and needed water (Selective Reabsorption), and ADH tunes final urine concentration.',
    intuition:
      'Cleaning a messy drawer by dumping out everything small (ultrafiltration), immediately picking back all the valuables like glucose and most water (reabsorption), and tossing only the trash (urea) into the bin.',
    steps: [
      'Ultrafiltration: narrow efferent arteriole builds high blood pressure in glomerulus, forcing water, glucose, ions, and urea out while keeping blood cells/proteins inside.',
      'Selective Reabsorption (PCT): 100% of glucose and amino acids return to blood via active transport.',
      'Loop of Henle & Collecting Duct: ADH hormone adjusts aquaporin water channels based on blood concentration.',
    ],
    formula: 'Filtration Rate (GFR) ≈ 125 mL/min (~180 L/day filtered → ~1.5 L/day urine excreted)',
    example: 'In healthy urine, glucose and red blood cells are absent because all filtered glucose is actively reabsorbed in the proximal convoluted tubule.',
    commonMistake:
      'Glucose IS filtered into Bowman’s capsule—it only appears absent in final urine because 100% of it is selectively reabsorbed back into blood (unless blood sugar exceeds threshold in diabetes).',
  },
  {
    id: 'bio-plant-transport',
    subjectId: 'bio',
    topic: 'Plant Transport (Xylem, Phloem & Transpiration)',
    keywords: ['xylem', 'phloem', 'transpiration', 'translocation', 'stomata', 'cohesion', 'root pressure', 'vascular'],
    summary:
      'Vascular plants run two separate plumbing networks: dead hollow Xylem vessels pull water and dissolved minerals strictly UPWARD via transpiration cohesion-tension, while living Phloem sieve tubes actively pump sugars (sucrose) UP and DOWN from source leaves to sinks via translocation.',
    intuition:
      'Xylem works like a drinking straw pulled from the top by water evaporating out of leaf stomata; Phloem works like pressurized delivery pipes pushed by osmotic water pressure.',
    steps: [
      'Root hairs absorb soil water by osmosis down a water potential gradient.',
      'Water evaporation from leaf stomata (Transpiration) creates negative tension pulling an unbroken hydrogen-bonded water column up Xylem.',
      'Phloem loads sucrose using ATP at source leaves, drawing water in by osmosis to push sap toward roots/fruits (Translocation).',
    ],
    formula: 'Xylem: Root → Stem → Leaf (Unidirectional passive pull)   |   Phloem: Source ⇄ Sink (Bidirectional ATP active)',
    example: 'Warm, windy, dry conditions steepen the vapor gradient outside stomata, raising transpiration rate until stomata close to prevent wilting.',
    commonMistake:
      'Xylem transports water ONLY upward using dead lignified cells, whereas Phloem transports sugars in BOTH directions using living sieve tubes and companion cells.',
  },
  {
    id: 'bio-hormones',
    subjectId: 'bio',
    topic: 'Endocrine System & Major Hormones',
    keywords: ['hormone', 'endocrine', 'pituitary', 'thyroid', 'adrenaline', 'insulin', 'auxin', 'tropism'],
    summary:
      'Endocrine glands secrete chemical messengers (hormones) directly into the bloodstream to coordinate slower, longer-lasting body-wide responses than fast electrical nerves. Plants similarly coordinate growth toward light/gravity using plant hormones like Auxin.',
    intuition:
      'Nerves are like targeted fiber-optic phone calls (fast, millisecond, one muscle); hormones are like radio broadcasts into blood (slower, widespread, lasting minutes to days).',
    steps: [
      'Pituitary ("master gland"): secretes Growth Hormone and ADH; signals other glands.',
      'Thyroid (Thyroxine): sets metabolic rate (requires iodine); Adrenal (Adrenaline): triggers fight-or-flight (↑ heart rate, blood flow to muscles).',
      'Plants: Auxin accumulates on the shaded stem side, causing those cells to elongate faster so the shoot bends toward light (phototropism).',
    ],
    formula: 'Nervous: Fast electrical/synaptic (ms)   |   Endocrine: Blood-borne chemical (sec–days)',
    example: 'Iodine deficiency prevents thyroxine synthesis, causing the thyroid gland to swell (goiter) as the pituitary keeps signaling it.',
    commonMistake:
      'Auxin PROMOTES cell elongation in shoots, while inhibiting excess elongation on the lower side of roots (causing roots to bend downward = positive gravitropism).',
  },
  {
    id: 'mat-combinatorics',
    subjectId: 'mat',
    topic: 'Permutations, Combinations & Binomial Theorem',
    keywords: ['permutation', 'combination', 'factorial', 'ncr', 'npr', 'binomial theorem', 'pascal'],
    summary:
      'Permutations (nPr) count arrangements where ORDER MATTERS (e.g. PIN codes, race medals), while Combinations (nCr) count selections where ORDER DOES NOT MATTER (e.g. teams, committees). Binomial Theorem expands (a + b)ⁿ cleanly using nCr coefficients.',
    intuition:
      'To pick a 3-person committee (nCr), take all ordered lineups (nPr) and divide out the r! ways those same 3 people could swap seats.',
    steps: [
      'Ask first: Does swapping two selected items create a new outcome? Yes ⇒ Permutation (nPr); No ⇒ Combination (nCr).',
      'Compute nPr = n! / (n − r)! and nCr = n! / [r!(n − r)!].',
      'Binomial expansion: (a + b)ⁿ = Σ [nCk · aⁿ⁻ᵏ · bᵏ] for k = 0 to n (total n + 1 terms).',
    ],
    formula: 'nPr = n! / (n − r)!   |   nCr = n! / (r!(n − r)!)   |   (a + b)ⁿ = Σ C(n,k) aⁿ⁻ᵏ bᵏ',
    example: 'Choosing 3 students from 10: 10C3 = (10×9×8)/(3×2×1) = 120 teams; awarding 1st/2nd/3rd prizes: 10P3 = 10×9×8 = 720 outcomes.',
    commonMistake:
      'Remember 0! = 1 (not 0), so nC0 = 1 and nCn = 1; never confuse nPr (order matters) with nCr (order irrelevant).',
  },
  {
    id: 'mat-vectors',
    subjectId: 'mat',
    topic: 'Vectors, Magnitude, Dot Product & Cross Product',
    keywords: ['vector', 'magnitude', 'unit vector', 'dot product', 'cross product', 'orthogonal', 'perpendicular'],
    summary:
      'Vectors carry both magnitude and direction (e.g. v = ⟨vₓ, vᵧ, v_z⟩). The Dot Product produces a scalar measuring directional alignment (zero when perpendicular), while the Cross Product in 3D produces a perpendicular vector whose length equals the spanned parallelogram area.',
    intuition:
      'Dot product asks "How much do these two arrows point the same way?" (cosine projection); Cross product asks "How much area/spin do these two arrows create together?" (sine area).',
    steps: [
      'Magnitude |A| = √(Aₓ² + Aᵧ² + A_z²); Unit vector Â = A / |A|.',
      'Dot product: A · B = AₓBₓ + AᵧBᵧ + A_zB_z = |A||B|cosθ (A ⊥ B ⇔ A · B = 0).',
      'Cross product magnitude: |A × B| = |A||B|sinθ (parallel vectors give A × B = 0).',
    ],
    formula: '|A| = √(Aₓ² + Aᵧ² + A_z²)   |   A · B = |A||B|cosθ   |   |A × B| = |A||B|sinθ',
    example: 'For A = ⟨3, 4⟩ and B = ⟨−4, 3⟩: |A| = √(9+16) = 5, and A · B = 3(−4) + 4(3) = 0, proving they meet at 90°.',
    commonMistake:
      'Dot product returns a single NUMBER (scalar), whereas Cross product returns a VECTOR perpendicular to both inputs.',
  },
  {
    id: 'mat-limits',
    subjectId: 'mat',
    topic: 'Limits, Continuity & Indeterminate Forms (0/0)',
    keywords: ['limit', 'limits', 'continuity', 'lhopital', 'indeterminate', 'asymptote', 'approaches'],
    summary:
      'A limit lim(x→a) f(x) tracks what height f(x) approaches as x gets arbitrarily close to a—even if there is a hole at x = a itself. A function is continuous at a only when left-hand limit, right-hand limit, and f(a) all exist and match.',
    intuition:
      'Limits care about where the road is heading RIGHT NEXT to town a, even if the bridge right at point a is missing.',
    steps: [
      'Try direct substitution f(a) first; if it yields a normal finite number, that IS the limit.',
      'If substitution gives 0/0, simplify first by factoring & canceling, multiplying by the conjugate, or L’Hôpital’s Rule (differentiate top & bottom separately).',
      'Remember key trig limit: lim(x→0) sin(x)/x = 1 (with x in radians).',
    ],
    formula: 'Continuous at a ⇔ lim(x→a⁻)f = lim(x→a⁺)f = f(a)   |   lim(x→0) sin(x)/x = 1',
    example: 'Direct plug-in of x = 2 into (x² − 4)/(x − 2) gives 0/0, so factor to (x + 2)(x − 2)/(x − 2) = x + 2 ⇒ limit = 2 + 2 = 4.',
    commonMistake:
      'When using L’Hôpital’s Rule on 0/0 or ∞/∞, differentiate numerator and denominator SEPARATELY f′(x)/g′(x)—do NOT use the Quotient Rule!',
  },
  {
    id: 'phy-projectile',
    subjectId: 'phy',
    topic: 'Projectile Motion (2D Curved Trajectory)',
    keywords: ['projectile', 'trajectory', 'parabola', 'range', 'max height', 'time of flight', 'launch angle'],
    summary:
      'A projectile moves in two independent directions at once: horizontal velocity stays constant (vₓ = u·cosθ, zero horizontal acceleration ignoring air drag) while vertical motion obeys constant downward gravity g (aᵧ = −g). Combining constant horizontal speed with vertical free fall traces a parabola.',
    intuition:
      'Think of horizontal and vertical motion as two separate timers: gravity only pulls DOWN, never sideways—so a bullet fired horizontally hits flat ground at the exact same second as one dropped straight down!',
    steps: [
      'Resolve initial velocity u at angle θ into components: uₓ = u·cosθ and uᵧ = u·sinθ.',
      'Time of flight on level ground: T = 2u·sinθ / g (vertical velocity reaches 0 at peak t_peak = u·sinθ / g).',
      'Maximum height H = u²·sin²θ / (2g); Horizontal Range R = u²·sin(2θ) / g (maximum range at θ = 45°).',
    ],
    derivation: [
      'Decompose launch velocity `u` at angle `θ`: `uₓ = u·cosθ` (`aₓ = 0`) and `uᵧ = u·sinθ` (`aᵧ = −g`).',
      '**Time of Flight (`T`):** Vertical displacement `y = uᵧt − ½gt²`. Setting `y = 0` for landing gives `t(u·sinθ − ½gt) = 0` ⇒ **`T = 2u·sinθ / g`**.',
      '**Max Height (`H`):** At peak, vertical speed `vᵧ = 0`. Use `vᵧ² = uᵧ² − 2gH` ⇒ `0 = u²sin²θ − 2gH` ⇒ **`H = u²sin²θ / (2g)`**.',
      '**Horizontal Range (`R`):** Distance `R = uₓ · T = (u·cosθ)(2u·sinθ / g) = u²(2sinθ·cosθ)/g` ⇒ **`R = u²sin(2θ) / g`** (plus trajectory `y = x·tanθ − gx²/(2u²cos²θ)` by eliminating `t = x/(u·cosθ)`).',
    ],
    formula: 'uₓ = u·cosθ, uᵧ = u·sinθ   |   H = u²sin²θ/(2g)   |   T = 2u·sinθ/g   |   R = u²sin(2θ)/g',
    example:
      'Launching a ball at u = 20 m/s at θ = 45° (g = 10 m/s²) gives max range R = 20²·sin(90°)/10 = 40 m and peak height H = 400×0.5/20 = 10 m.',
    commonMistake:
      'At the very top of its flight, a projectile’s VERTICAL velocity vᵧ = 0, NOT its total velocity (horizontal speed vₓ = u·cosθ is still nonzero) and gravity g = 9.8 m/s² still acts downward!',
  },
  {
    id: 'phy-friction',
    subjectId: 'phy',
    topic: 'Friction (Static, Kinetic & Rolling Friction)',
    keywords: ['friction', 'static friction', 'kinetic friction', 'coefficient', 'normal force', 'incline', 'sliding'],
    summary:
      'Friction opposes relative sliding tendency between two touching surfaces due to microscopic roughness and intermolecular adhesion. Static friction adjusts up to a peak threshold (f_s,max = μ_s·N) to keep objects still, whereas kinetic friction during sliding stays nearly constant (f_k = μ_k·N < f_s,max).',
    intuition:
      'Once an object breaks loose and starts sliding, microscopic surface peaks skim over each other instead of locking deep into valleys—which is why pushing a heavy crate Moving is easier than getting it Started!',
    steps: [
      'Find Normal Force N perpendicular to the surface (on flat ground N = mg; on incline angle θ, N = mg·cosθ).',
      'Max static grip before slipping: f_s,max = μ_s · N.',
      'Sliding friction force: f_k = μ_k · N opposing motion direction, so net acceleration a = (F_applied − f_k) / m.',
    ],
    formula: 'f_s ≤ μ_s · N   |   f_k = μ_k · N   |   On Incline: N = m·g·cosθ,  F_parallel = m·g·sinθ',
    example:
      'A 10 kg box on a flat floor (g = 10 m/s², μ_k = 0.3) feels N = 100 N and kinetic friction f_k = 0.3 × 100 = 30 N backward.',
    commonMistake:
      'Dry sliding friction does NOT depend on surface contact area—spreading the same box across a wider face lowers pressure per cm² proportionally so total friction μN stays the same.',
  },
  {
    id: 'phy-sound-vs-light',
    subjectId: 'phy',
    topic: 'Sound Waves vs Light Waves (Mechanical vs Electromagnetic)',
    keywords: ['sound vs light', 'longitudinal', 'transverse', 'mechanical wave', 'electromagnetic', 'vacuum', 'echo'],
    summary:
      'Sound is a mechanical longitudinal wave (particle vibrations parallel to travel direction via compressions and rarefactions) that NEEDS a material medium and travels faster in solids (~5000 m/s) than gases (~343 m/s). Light is an electromagnetic transverse wave (oscillating E and B fields) that travels fastest in vacuum (c = 3×10⁸ m/s).',
    intuition:
      'You see a lightning flash instantly (~300,000,000 m/s) and hear thunder seconds later (~343 m/s) because light zips through space while sound must shove air molecules one-by-one.',
    steps: [
      'Check medium requirement: Sound CANNOT travel through vacuum; Light CAN.',
      'Check speed hierarchy: Sound fastest in Solids > Liquids > Gases; Light fastest in Vacuum > Air > Water > Glass.',
      'For echo distance d: sound travels to wall and back (2d), so 2d = v × t ⇒ d = (v × t) / 2.',
    ],
    formula: 'Echo distance: d = (v · t) / 2   |   Light in vacuum: c ≈ 3.0 × 10⁸ m/s   |   Sound in air (20°C) ≈ 343 m/s',
    example:
      'If you hear an echo from a cliff 2.0 s after clapping (v = 340 m/s), the cliff is d = (340 × 2.0)/2 = 340 m away.',
    commonMistake:
      'Never forget to divide by 2 in echo/sonar problems—the measured time t covers the round-trip out AND back!',
  },
  {
    id: 'che-states-matter',
    subjectId: 'che',
    topic: 'States of Matter & Phase Changes (Solid, Liquid, Gas, Plasma)',
    keywords: ['states of matter', 'solid', 'liquid', 'gas', 'melting', 'boiling', 'evaporation', 'sublimation', 'latent heat'],
    summary:
      'Matter’s physical state depends on the tug-of-war between intermolecular attraction pulling particles together and thermal kinetic energy shaking them apart. Solids vibrate in fixed lattices, liquids slide past neighbors with fixed volume, and gases bounce freely to fill any container.',
    intuition:
      'Heating adds kinetic jitter: first solids shake loose into flowing liquids (melting), then liquids snap free of neighbor attractions into flying gas molecules (vaporization).',
    steps: [
      'Compare kinetic energy vs attractive forces: Strongest attraction & lowest KE = Solid; Moderate = Liquid; Weakest attraction & highest KE = Gas.',
      'Boiling occurs throughout the liquid bulk at one fixed boiling point; Evaporation happens ONLY at the surface at ANY temperature below boiling.',
      'Sublimation jumps straight from Solid → Gas (e.g., dry ice CO₂, camphor, iodine).',
    ],
    formula: 'Thermal energy at phase change: Q = m · L (Temperature stays constant during melting/boiling)',
    example:
      'Sweat cooling your skin relies on evaporation: the fastest, highest-energy surface water molecules escape as vapor, lowering average kinetic energy (temperature) of what remains.',
    commonMistake:
      'Boiling and evaporation are NOT the same: evaporation cools a liquid at room temperature purely from surface molecules escaping, while boiling forms vapor bubbles inside the whole liquid at T_boil.',
  },
  {
    id: 'che-metals-nonmetals',
    subjectId: 'che',
    topic: 'Metals vs Non-Metals & Amphoteric Oxides',
    keywords: ['metal', 'nonmetal', 'metalloid', 'malleable', 'ductile', 'oxide', 'amphoteric', 'reactivity'],
    summary:
      'Metals (left/center of Periodic Table) have 1–3 valence electrons they lose easily to form positive cations, showing luster, malleability, ductility, and high electrical conductivity. Non-metals (right side) gain/share electrons to form anions or covalent bonds and form acidic oxides.',
    intuition:
      'Metals share a loose "sea of delocalized electrons" between metal cations—letting layers slide without shattering (malleable) and letting electric current flow effortlessly.',
    steps: [
      'Compare electron behavior: Metals lose e⁻ (reducing agents); Non-metals gain/share e⁻ (oxidizing agents).',
      'Check oxide nature: Metal oxides are Basic (turn red litmus blue); Non-metal oxides are Acidic (CO₂, SO₂).',
      'Spot Amphoteric exceptions (Al₂O₃, ZnO): react with BOTH strong acids and strong bases!',
    ],
    formula: 'Metal + Acid → Salt + H₂↑   |   Al₂O₃ + 6HCl → 2AlCl₃ + 3H₂O   |   Al₂O₃ + 2NaOH → 2NaAlO₂ + H₂O',
    example:
      'Exceptions to remember: Mercury (Hg) is a liquid metal at room temperature; Graphite (carbon) is a non-metal that conducts electricity; Sodium/Potassium are soft metals cut with a knife.',
    commonMistake:
      'Gold, Copper, and Silver do NOT displace H₂ gas from dilute HCl/H₂SO₄ because they sit BELOW Hydrogen in the reactivity series.',
  },
  {
    id: 'che-carbon-soap',
    subjectId: 'che',
    topic: 'Carbon Compounds (Ethanol, Ethanoic Acid, Soaps & Micelles)',
    keywords: ['ethanol', 'ethanoic acid', 'acetic acid', 'soap', 'detergent', 'micelle', 'saponification', 'esterification'],
    summary:
      'Carbon’s tetravalency and catenation (forming strong C−C chains) power millions of organic molecules. Functional groups control reactions: Ethanol oxidizes to Ethanoic Acid, acids + alcohols make sweet-smelling Esters, and Soaps clean grease by forming spherical Micelles.',
    intuition:
      'A soap molecule is double-faced: a greasy hydrocarbon tail dissolves INTO oil/dirt, while an ionic head loves water—clustering around oil droplets as micelles so water rinses grease right away!',
    steps: [
      'Oxidation: Ethanol (CH₃CH₂OH) + alkaline KMnO₄ → Ethanoic Acid (CH₃COOH).',
      'Esterification: CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ (ester) + H₂O (sweet fruity aroma).',
      'Saponification: Ester/fat + NaOH → Sodium salt of carboxylic acid (Soap) + Alcohol/Glycerol.',
    ],
    formula: 'Esterification: Acid + Alcohol ⇌ Ester + H₂O   |   Micelle: Hydrophobic tail inside oil, Hydrophilic −COO⁻Na⁺ outside water',
    example:
      'Soaps form insoluble scum with Ca²⁺/Mg²⁺ ions in hard water, whereas synthetic detergents (sulfonate salts) stay soluble and lather cleanly even in hard water.',
    commonMistake:
      'Hard water scum happens with traditional SOAPS (sodium stearate), NOT with detergents.',
  },
  {
    id: 'bio-cycles',
    subjectId: 'bio',
    topic: 'Carbon Cycle & Nitrogen Cycle (Biogeochemical Cycles)',
    keywords: ['carbon cycle', 'nitrogen cycle', 'nitrogen fixation', 'nitrification', 'denitrification', 'rhizobium', 'greenhouse'],
    summary:
      'Matter recycles continuously between living organisms and Earth’s reservoirs. Carbon cycles rapidly via Photosynthesis (CO₂ → organic sugar) and Respiration/Combustion (sugar → CO₂), while Nitrogen relies on specialized soil bacteria to convert inert N₂ gas into usable nitrates (NO₃⁻).',
    intuition:
      'Plants are surrounded by 78% N₂ gas in air, yet they cannot breathe it in—the N≡N triple bond is too strong, so soil bacteria (like Rhizobium in legume roots) "unlock" it into ammonia and nitrates first.',
    steps: [
      'Nitrogen Fixation: N₂ → NH₃/NH₄⁺ via Rhizobium bacteria, cyanobacteria, or lightning.',
      'Nitrification: Nitrosomonas/Nitrobacter oxidize NH₄⁺ → NO₂⁻ → NO₃⁻ (absorbed by plant roots).',
      'Denitrification: Pseudomonas returns NO₃⁻ → N₂ gas back to atmosphere, closing the cycle.',
    ],
    formula: 'Carbon: CO₂ + H₂O ⇄ Organic Glucose + O₂   |   Nitrogen: N₂ → NH₄⁺ → NO₂⁻ → NO₃⁻ → Proteins → N₂',
    example:
      'Farmers rotate wheat/corn with legumes (peas, beans, clover) because Rhizobium nodules inside legume roots naturally replenish soil nitrates.',
    commonMistake:
      'Plants absorb nitrogen primarily as NITRATES (NO₃⁻) or Ammonium (NH₄⁺) dissolved in soil water—NEVER directly as N₂ gas from air.',
  },
  {
    id: 'bio-eye-optics',
    subjectId: 'bio',
    topic: 'Human Eye Structure, Accommodation & Vision Defects',
    keywords: ['human eye', 'retina', 'cornea', 'iris', 'pupil', 'myopia', 'hypermetropia', 'concave lens', 'convex lens'],
    summary:
      'The eye focuses light through the curved cornea and flexible crystalline lens onto the light-sensitive retina (rods for dim light, cones for color). Ciliary muscles adjust lens thickness (accommodation) so near (25 cm) and distant (∞) objects both focus cleanly.',
    intuition:
      'Your lens gets FATTER/more curved to bend sharp diverging rays from a close book, and FLATTENS out for parallel rays from distant stars.',
    steps: [
      'Myopia (Nearsightedness): distant image focuses IN FRONT of retina (eyeball too long or lens too strong) ⇒ corrected with a diverging CONCAVE lens (negative power D < 0).',
      'Hypermetropia (Farsightedness): near image focuses BEHIND retina (eyeball too short or lens too weak) ⇒ corrected with a converging CONVEX lens (positive power D > 0).',
      'Lens Power P (Diopters) = 1 / f(meters).',
    ],
    formula: 'Lens Power P = 1 / f(m) [Diopters]   |   Myopia → Concave (−)   |   Hypermetropia → Convex (+)',
    example:
      'If a myopic person’s far point is 2 m, they need a concave lens with focal length f = −2 m, whose power is P = 1/(−2) = −0.5 D.',
    commonMistake:
      'Remember power P = 1/f requires focal length f in METERS (not centimeters!), and myopia uses CONCAVE (diverging) lenses, NOT convex.',
  },
  {
    id: 'mat-trig-values',
    subjectId: 'mat',
    topic: 'Exact Trigonometry Values Table (0°, 30°, 45°, 60°, 90°)',
    keywords: ['sin 30', 'cos 30', 'tan 45', 'trig table', 'exact values', 'special angles', 'unit circle'],
    summary:
      'Standard special angles 0°, 30°, 45°, 60°, and 90° (0, π/6, π/4, π/3, π/2 radians) appear throughout physics vectors, geometry, and calculus without calculators. Notice sinθ climbs smoothly as √0/2, √1/2, √2/2, √3/2, √4/2 while cosθ reverses the exact same sequence.',
    intuition:
      'Just memorize √(0,1,2,3,4) all divided by 2 for sin(0°,30°,45°,60°,90°)! Reverse the order for cosθ, and divide sinθ / cosθ for tanθ.',
    steps: [
      'sin: 0° = 0,  30° = 1/2,  45° = √2/2 (1/√2),  60° = √3/2,  90° = 1.',
      'cos: 0° = 1,  30° = √3/2,  45° = √2/2,  60° = 1/2,  90° = 0.',
      'tan (= sin/cos): 0° = 0,  30° = 1/√3,  45° = 1,  60° = √3,  90° = undefined.',
    ],
    formula: 'sinθ = √k / 2 (k = 0,1,2,3,4)   |   cosθ = sin(90° − θ)   |   tanθ = sinθ / cosθ',
    example: 'sin(30°) + cos(60°) = 0.5 + 0.5 = 1, and sin²(45°) + cos²(45°) = (½) + (½) = 1.',
    commonMistake:
      'Never evaluate sin(30°) in RADIANS by accident (sin(30 rad) ≈ −0.988, whereas sin(30°) = 0.5)!',
  },
  {
    id: 'mat-matrices',
    subjectId: 'mat',
    topic: 'Matrices, Determinants & Solving Linear Systems',
    keywords: ['matrix', 'matrices', 'determinant', 'inverse matrix', 'transpose', 'identity matrix', 'cramer'],
    summary:
      'A matrix is a rectangular array representing linear transformations or systems of equations. Matrix multiplication combines rows × columns (non-commutative: AB ≠ BA in general), and a square matrix has an inverse A⁻¹ if and only if its determinant det(A) ≠ 0.',
    intuition:
      'A 2×2 determinant |ad − bc| measures how much area stretches under the transformation: if det(A) = 0, the transformation squashes 2D space flat onto a line so you cannot undo it (no inverse)!',
    steps: [
      'For A = [[a, b], [c, d]], compute Determinant: det(A) = a·d − b·c.',
      'If det(A) ≠ 0, swap diagonal (a ↔ d), negate off-diagonal (−b, −c), and divide by det(A): A⁻¹ = (1/det) [[d, −b], [−c, a]].',
      'Check dimension rule for multiplying (m × n) · (n × p): inner dimensions MUST match (n = n), yielding size (m × p).',
    ],
    formula: 'det([[a,b],[c,d]]) = ad − bc   |   A⁻¹ = (1/(ad−bc)) [[d,−b],[−c,a]]   |   A · A⁻¹ = I',
    example:
      'For A = [[3, 1], [2, 4]], det(A) = 3(4) − 1(2) = 10, so A⁻¹ = 0.1 × [[4, −1], [−2, 3]].',
    commonMistake:
      'Matrix multiplication is NOT commutative: A·B usually gives a totally different matrix from B·A!',
  },
  {
    id: 'cs-python-fundamentals',
    subjectId: 'cs',
    topic: 'Python Fundamentals (Variables, Loops, Lists, Dicts & Functions)',
    keywords: ['python', 'loop', 'for loop', 'while loop', 'list', 'dictionary', 'function', 'def', 'recursion', 'indentation'],
    summary:
      'Python uses clean 4-space indentation to define blocks. Lists hold ordered mutable collections (O(1) append/index), Dictionaries store fast O(1) key-value hash mappings, for/while loops automate repetition, and def functions package reusable logic with return values.',
    intuition:
      'Think of a Python list like numbered lockers [0, 1, 2...] and a dictionary like a phonebook {"Ali": 98...} where you jump straight to a key without scanning every entry.',
    steps: [
      'Use `for x in range(start, stop)` when the iteration count is known (note: `stop` is excluded!).',
      'Use `while condition:` when repeating until a state changes (always update the loop variable to avoid infinite loops!).',
      'Define functions with `def name(params): return value` (`return` exits cleanly and hands the result back; `print()` only displays on screen).',
    ],
    formula: 'List comprehension: [x**2 for x in range(5)] → [0, 1, 4, 9, 16]   |   Dict lookup: O(1) avg',
    example:
      'Writing `def square(n): return n * n` lets you reuse `square(5) + square(3)` (= 34), whereas using `print()` inside instead of `return` returns `None`.',
    commonMistake:
      'Remember Python `range(0, 5)` produces `0, 1, 2, 3, 4` (stops BEFORE 5!), and mutating a list while looping over it directly skips elements.',
  },
  {
    id: 'bio-blood-groups',
    subjectId: 'bio',
    topic: 'Human Blood Components & ABO / Rh Blood Groups',
    keywords: ['blood', 'rbc', 'wbc', 'platelet', 'plasma', 'blood group', 'abo', 'universal donor', 'clotting'],
    summary:
      'Blood consists of liquid Plasma (~55%, carries nutrients/hormones/CO₂) and cells (~45%): Red Blood Cells (hemoglobin carries O₂), White Blood Cells (immune defense), and Platelets (seal cuts via fibrin clot). ABO compatibility depends on A/B surface antigens and matching plasma antibodies.',
    intuition:
      'Think of A and B antigens as ID badges on red cells: your immune antibodies attack ANY foreign badge you do NOT own—which is why Type O (zero A/B badges) is safely tolerated as universal red-cell donor!',
    steps: [
      'Type O has NO A or B antigens on RBCs (both anti-A & anti-B antibodies in plasma) ⇒ O− is Universal Red-Cell Donor.',
      'Type AB has BOTH A & B antigens on RBCs (neither anti-A nor anti-B antibody in plasma) ⇒ AB+ is Universal Recipient.',
      'Blood clotting cascade: Damaged tissue + Platelets → Prothrombin → Thrombin → converts soluble Fibrinogen → insoluble Fibrin mesh.',
    ],
    formula: 'O− → Universal RBC Donor (no A, B, Rh antigens)   |   AB+ → Universal Recipient (no plasma anti-A/B/Rh)',
    example:
      'Giving Type A blood to a Type B recipient causes fatal clumping (agglutination) because the recipient’s anti-A antibodies bind the incoming A antigens.',
    commonMistake:
      'Oxygen rides bound to HEMOGLOBIN inside Red Blood Cells, whereas most Carbon Dioxide travels dissolved in PLASMA as bicarbonate ions (HCO₃⁻).',
  },
  {
    id: 'phy-waves-em-spectrum',
    subjectId: 'phy',
    topic: 'Electromagnetic Spectrum (Radio Waves to Gamma Rays)',
    keywords: ['electromagnetic', 'spectrum', 'wavelength', 'gamma', 'xray', 'ultraviolet', 'infrared', 'microwave', 'radio'],
    summary:
      'All electromagnetic waves travel at c ≈ 3×10⁸ m/s in vacuum, differing only in frequency f and wavelength λ = c/f. As frequency climbs from Radio → Microwave → Infrared → Visible → UV → X-Ray → Gamma, wavelength shrinks and photon energy E = h·f climbs dramatically.',
    intuition:
      'Long lazy Radio waves carry tiny energy (harmlessly passing through us), while ultra-tight high-frequency X-rays and Gamma rays pack enough photon punch (E = hf) to ionize DNA.',
    steps: [
      'Order of INCREASING frequency & energy: Radio < Microwave < Infrared < Visible (Red→Violet) < UV < X-ray < Gamma.',
      'Order of INCREASING wavelength (longest → shortest): Gamma < X-ray < UV < Violet < Red < IR < Microwave < Radio.',
      'Relate every EM band using c = f·λ and photon energy E = h·f = hc/λ.',
    ],
    formula: 'c = f · λ (c ≈ 3 × 10⁸ m/s)   |   E = h · f = h · c / λ',
    example:
      'Blue/Violet visible light (~400 nm) has higher frequency and higher photon energy than Red light (~700 nm).',
    commonMistake:
      'High frequency means SHORT wavelength (not long wavelength!) because f and λ multiply to the fixed speed of light c.',
  },
];
