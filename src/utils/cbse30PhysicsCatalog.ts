export type PhysicsClassLevel = 'Class 11' | 'Class 12';
export type PhysicsCategory =
  | 'Mechanics'
  | 'Electricity & Circuits'
  | 'Optics & Lenses'
  | 'Waves & Heat';

export type PhysicsEngineKind =
  | 'vernier'
  | 'pendulum'
  | 'ohms'
  | 'optics'
  | 'resonance';

export interface PhysicsVivaItem {
  q: string;
  a: string;
}

export interface PhysicsFormulaItem {
  symbol: string;
  equation: string;
  meaning: string;
}

export interface CbsePhysicsLabDef {
  id: string;
  num: number;
  classLevel: PhysicsClassLevel;
  category: PhysicsCategory;
  engineKind: PhysicsEngineKind;
  presetVariant?: string;
  title: string;
  aim: string;
  equation: string;
  apparatus: string[];
  procedure: string[];
  precautions: string[];
  formulaHint: string;
  viva: PhysicsVivaItem[];
}

export const PHYSICS_FORMULA_SHEET: Record<PhysicsCategory, PhysicsFormulaItem[]> = {
  Mechanics: [
    {
      symbol: 'LC (Vernier)',
      equation: 'LC = 1 MSD - 1 VSD = 1 MSD / N',
      meaning: 'Least count of a Vernier caliper with N vernier divisions (typically 0.01 cm).',
    },
    {
      symbol: 'LC (Screw Gauge)',
      equation: 'LC = Pitch / Total Circular Scale Divisions',
      meaning: 'Micrometer resolution (1 mm / 100 = 0.01 mm = 0.001 cm).',
    },
    {
      symbol: 'Total Reading',
      equation: 'TR = MSR + (VSR x LC) - (Zero Error)',
      meaning: 'Corrected linear dimension after algebraic zero error subtraction.',
    },
    {
      symbol: 'Simple Pendulum',
      equation: 'g = 4 * pi^2 * L / T^2',
      meaning: 'Acceleration due to gravity from effective length L and time period T.',
    },
    {
      symbol: 'Helical Spring',
      equation: 'k = F / delta_x = m * g / delta_x',
      meaning: 'Spring force constant k (N/m) from load vs extension slope.',
    },
  ],
  'Electricity & Circuits': [
    {
      symbol: "Ohm's Law",
      equation: 'R = V / I',
      meaning: 'Resistance in ohms from potential difference V and steady current I.',
    },
    {
      symbol: 'Resistivity',
      equation: 'rho = R * pi * r^2 / L',
      meaning: 'Specific resistance of wire material of radius r and length L.',
    },
    {
      symbol: 'Meter Bridge',
      equation: 'X = R * (100 - l) / l',
      meaning: 'Unknown resistance X balanced at null point length l (cm).',
    },
    {
      symbol: 'Half-Deflection',
      equation: 'G = R * S / (R - S)',
      meaning: 'Galvanometer internal resistance via series R and shunt S.',
    },
  ],
  'Optics & Lenses': [
    {
      symbol: 'Mirror Formula',
      equation: '1 / f = 1 / v + 1 / u => f = u * v / (u + v)',
      meaning: 'Focal length of concave/convex mirror (apply New Cartesian sign convention).',
    },
    {
      symbol: 'Thin Lens Formula',
      equation: '1 / f = 1 / v - 1 / u',
      meaning: 'Focal length of convex/concave lens for object distance u and image distance v.',
    },
    {
      symbol: 'Prism Deviation',
      equation: 'mu = sin((A + delta_m)/2) / sin(A/2)',
      meaning: 'Refractive index of glass prism of angle A and minimum deviation delta_m.',
    },
    {
      symbol: 'Spherometer / Slab',
      equation: 'mu = Real Depth / Apparent Depth',
      meaning: 'Refractive index measured with a travelling microscope.',
    },
  ],
  'Waves & Heat': [
    {
      symbol: 'Resonance Tube',
      equation: 'v = 2 * f * (l2 - l1)',
      meaning: 'Speed of sound in air at room temperature eliminating end correction.',
    },
    {
      symbol: 'End Correction',
      equation: 'e = (l2 - 3 * l1) / 2',
      meaning: 'End correction of cylindrical air column above water meniscus.',
    },
    {
      symbol: 'Sonometer Law',
      equation: 'f = (1 / 2l) * sqrt(T / m)',
      meaning: 'Fundamental frequency of stretched wire with tension T and linear mass density m.',
    },
    {
      symbol: 'Newton Cooling',
      equation: 'dT / dt = -k * (T - T0)',
      meaning: 'Rate of cooling proportional to excess temperature above surroundings T0.',
    },
  ],
};

export const CBSE_30_PHYSICS_LABS: CbsePhysicsLabDef[] = [
  // =========================================================
  // CLASS 11 PRACTICALS (1 - 15)
  // =========================================================
  {
    id: 'phy-01-vernier-sphere',
    num: 1,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'vernier',
    presetVariant: 'caliper-sphere',
    title: 'Vernier Calipers: Diameter of a Small Spherical Body',
    aim: 'To measure the diameter of a small spherical/cylindrical body using Vernier Calipers and determine its volume.',
    equation: 'D = MSR + (VSR x 0.01 cm) - ZE',
    apparatus: [
      'Vernier Calipers (LC = 0.01 cm)',
      'Steel spherical bob',
      'Magnifying glass (4x loupe)',
    ],
    procedure: [
      'Determine the Least Count (1 MSD / 10 VSD = 0.01 cm) and check Zero Error when jaws touch.',
      'Hold the sphere gently between the outer lower jaws without excessive pressure.',
      'Read Main Scale Reading (MSR) just left of the 0-mark on the Vernier scale.',
      'Inspect the 4x coincidence loupe to find the exact Vernier mark aligned with a main scale line.',
      'Repeat across 3 perpendicular diameters, apply zero error correction, and compute Volume V = (4/3)pi*r^3.',
    ],
    precautions: [
      'Avoid backlash or forced tightening of the thumb screw.',
      'Align eye perpendicular to scale graduations to prevent parallax error.',
    ],
    formulaHint: 'Corrected Diameter D = Observed Reading - (Zero Error). Radius r = D / 2.',
    viva: [
      { q: 'What is Least Count of standard Vernier Calipers?', a: '0.01 cm (0.1 mm), since 10 VSD coincide with 9 MSD.' },
      { q: 'Why do we subtract positive zero error?', a: 'Because the zero of Vernier starts ahead of 0 cm, making every reading artificially larger.' },
    ],
  },
  {
    id: 'phy-02-vernier-beaker',
    num: 2,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'vernier',
    presetVariant: 'caliper-cylinder',
    title: 'Vernier Calipers: Dimensions & Volume of a Cylinder / Beaker',
    aim: 'To measure external diameter, internal bore, and depth of a calorimeter/cylinder using Vernier Calipers.',
    equation: 'V = pi * (D / 2)^2 * h',
    apparatus: [
      'Vernier Calipers with depth rod & internal jaws',
      'Metallic cylinder specimen',
    ],
    procedure: [
      'Check Least Count and note sign + magnitude of Zero Error.',
      'Grip the cylinder horizontally between lower jaws to measure mean diameter D.',
      'Grip the cylinder lengthwise to record height h across two readings.',
      'Calculate cylindrical volume V = pi * (D/2)^2 * h.',
    ],
    precautions: [
      'Keep cylinder axis strictly perpendicular to jaw edges.',
      'Always tighten the locking screw before reading VSR.',
    ],
    formulaHint: 'Mean D and h from 3 orthogonal trials -> V = pi * (D^2 / 4) * h.',
    viva: [
      { q: 'Which part of Vernier Calipers measures internal diameter?', a: 'The upper inside jaws.' },
      { q: 'Which part measures depth of a beaker?', a: 'The thin sliding depth strip extending from the tail.' },
    ],
  },
  {
    id: 'phy-03-screw-gauge-wire',
    num: 3,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'vernier',
    presetVariant: 'screw-wire',
    title: 'Screw Gauge: Measure Diameter of a Given Resistance Wire',
    aim: 'To measure the diameter of a thin given wire (Constantan/Nichrome) using a Micrometer Screw Gauge.',
    equation: 'd = PSR + (CSR x 0.001 cm) - ZE',
    apparatus: [
      'Screw Gauge (Pitch = 1 mm, 100 divisions, LC = 0.001 cm)',
      'Constantan resistance wire',
    ],
    procedure: [
      'Determine Pitch (distance moved per full rotation = 1 mm) and Least Count (0.001 cm).',
      'Close spindle onto anvil using ratchet only; record Zero Error.',
      'Place wire gently between anvil and spindle until ratchet clicks three times.',
      'Read Pitch Scale Reading (PSR) and Circular Scale Division coinciding with datum line.',
      'Record 3 trials rotated by 90 degrees to verify circular symmetry.',
    ],
    precautions: [
      'Always rotate using the ratchet knob, never force the thimble sleeve.',
      'Rotate screw in one direction while taking a reading to eliminate backlash error.',
    ],
    formulaHint: 'Observed d = PSR(cm) + CSR x 0.001 cm. Apply signed Zero Error.',
    viva: [
      { q: 'What causes backlash error in a screw gauge?', a: 'Play/looseness between the threads of the nut and the screw when direction is reversed.' },
      { q: 'Why is the ratchet attached at the end?', a: 'To slip automatically once uniform gentle contact pressure is reached.' },
    ],
  },
  {
    id: 'phy-04-screw-gauge-sheet',
    num: 4,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'vernier',
    presetVariant: 'screw-sheet',
    title: 'Screw Gauge: Thickness & Volume of an Irregular Lamina / Sheet',
    aim: 'To measure the thickness of a given glass sheet using a Screw Gauge and compute volume.',
    equation: 'V = Area x Mean Thickness',
    apparatus: [
      'Screw Gauge (LC = 0.001 cm)',
      'Uniform glass/mica sheet',
      'Centimeter graph sheet',
    ],
    procedure: [
      'Trace sheet boundary on 1 mm graph paper and count squares for Area A.',
      'Clamp sheet edge cleanly between screw gauge anvil and spindle via ratchet.',
      'Measure thickness at 4 corners using 4x micrometer loupe and compute mean thickness t.',
    ],
    precautions: [
      'Wipe dust particles off anvil faces before recording Zero Error.',
      'Measure at well-spaced spots to check uniformity.',
    ],
    formulaHint: 'Mean Thickness t (cm) = Sum of corrected readings / n.',
    viva: [
      { q: 'How can LC of a screw gauge be decreased?', a: 'By reducing pitch or increasing number of divisions on the circular head scale.' },
    ],
  },
  {
    id: 'phy-05-spherometer-radius',
    num: 5,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'vernier',
    presetVariant: 'caliper-slab',
    title: 'Spherometer / Precision Gauge: Curvature & Sagitta Measurement',
    aim: 'To measure radius of curvature of a given spherical surface by measuring sagitta height h.',
    equation: 'R = (l^2 / 6h) + (h / 2)',
    apparatus: [
      'Precision micrometer gauge / spherometer',
      'Convex lens / watch glass',
      'Plane glass base plate',
    ],
    procedure: [
      'Record zero contact height on the flat plane glass plate.',
      'Place instrument over the curved surface and raise/lower center tip until just touching.',
      'Determine sagitta displacement h and apply R = l^2/(6h) + h/2.',
    ],
    precautions: [
      'Note exact zero reference on flat plate first.',
      'Rotate screw gently so legs do not rock on the glass.',
    ],
    formulaHint: 'Sagitta h = h_curved - h_flat. Radius R = l^2 / (6h) + h / 2.',
    viva: [
      { q: 'What is sagitta h?', a: 'The perpendicular height of the spherical cap center above the plane of the 3 outer legs.' },
    ],
  },
  {
    id: 'phy-06-simple-pendulum',
    num: 6,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'pendulum',
    presetVariant: 'earth-g',
    title: 'Simple Pendulum: Determine g by Plotting L vs T^2 Graph',
    aim: 'Using a simple pendulum, plot its L–T^2 graph and use it to find the effective length of second’s pendulum and local g.',
    equation: 'g = 4 * pi^2 * (L / T^2)',
    apparatus: [
      'Metallic bob with hook',
      'Inextensible cotton thread',
      'Split cork & clamp stand',
      'Digital stopwatch (0.1 s) & meter scale',
    ],
    procedure: [
      'Measure radius r of the bob and adjust thread length l so effective L = l + r (e.g., 70, 80, 90, 100, 110 cm).',
      'Displace bob gently by less than 8 degrees so motion remains Simple Harmonic.',
      'Start oscillations and time 20 complete oscillations cleanly.',
      'Record Time Period T = t / 20 and plot L (cm) vs T^2 (s^2).',
      'Compute acceleration due to gravity g = 4 * pi^2 * (L / T^2).',
    ],
    precautions: [
      'Keep angular amplitude small (< 10 deg) so sin(theta) ~ theta holds.',
      'Switch off nearby fans to avoid air currents perturbing the plane of oscillation.',
    ],
    formulaHint: 'Convert L from cm to meters (L_m = L_cm / 100) before computing g = 39.478 * L_m / T^2.',
    viva: [
      { q: 'What is a Second’s Pendulum?', a: 'A pendulum whose time period T is exactly 2.0 seconds (~99.3 cm on Earth).' },
      { q: 'Does Time Period depend on mass of the bob?', a: 'No, T = 2*pi*sqrt(L/g) is independent of bob mass provided air drag is negligible.' },
    ],
  },
  {
    id: 'phy-07-seconds-pendulum',
    num: 7,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'pendulum',
    presetVariant: 'seconds-pendulum',
    title: 'Simple Pendulum: Find Effective Length of Second’s Pendulum',
    aim: 'To verify the inverse-square-root law T ~ sqrt(L) and interpolate the length corresponding to T = 2.00 s (T^2 = 4.00 s^2).',
    equation: 'L_sec = g / pi^2 ~ 0.993 m',
    apparatus: [
      'Brass pendulum bob & clamp stand',
      'Precision stopwatch',
      'Meter scale',
    ],
    procedure: [
      'Record time for 20 oscillations across 5 thread lengths spanning 60 cm to 120 cm.',
      'Plot L against T^2 and verify straight line passing through the origin.',
      'Read L on the graph directly above T^2 = 4.0 s^2.',
    ],
    precautions: [
      'Count oscillations crossing the equilibrium mean mark from left to right.',
      'Avoid conical/elliptical swirling motion of the bob.',
    ],
    formulaHint: 'From mean slope L/T^2, g = 4*pi^2*(L/T^2). Length of second pendulum = g / pi^2.',
    viva: [
      { q: 'Why do we count 20 oscillations instead of 1?', a: 'Dividing reaction time error across 20 periods reduces human timing error by 20x.' },
    ],
  },
  {
    id: 'phy-08-friction-inclined',
    num: 8,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'pendulum',
    presetVariant: 'heavy-bob',
    title: 'Pendulum & Gravity: Comparative Oscillation with Different Bob Materials',
    aim: 'To investigate independence of Simple Pendulum Time Period T from bob mass/material (Brass vs Iron vs Aluminium).',
    equation: 'T = 2 * pi * sqrt(L / g)',
    apparatus: [
      'Brass, Iron, and Aluminium bobs of equal radius',
      'Thread, stand & digital timer',
    ],
    procedure: [
      'Fix effective length at L = 100 cm and time 20 oscillations for Brass bob.',
      'Swap to Iron and Aluminium bobs keeping L identical and repeat timing.',
      'Verify constancy of T and g within experimental tolerance.',
    ],
    precautions: [
      'Keep center-of-mass distance L strictly identical when swapping bobs.',
      'Start counting at zero as the bob passes equilibrium.',
    ],
    formulaHint: 'T depends solely on effective length L and g, regardless of bob density.',
    viva: [
      { q: 'Why does a heavier bob often seem more consistent?', a: 'Higher inertia reduces fractional air-resistance damping over many cycles.' },
    ],
  },
  {
    id: 'phy-09-helical-spring',
    num: 9,
    classLevel: 'Class 11',
    category: 'Mechanics',
    engineKind: 'vernier',
    presetVariant: 'caliper-wire',
    title: 'Spring Balance & Caliper: Force Constant & Pitch Measurement',
    aim: 'To measure the wire diameter and coil dimensions of a helical spring to verify Hooke’s mechanical geometry.',
    equation: 'k = (G * d^4) / (8 * N * D^3)',
    apparatus: [
      'Steel helical spring',
      'Vernier Calipers & Screw Gauge',
    ],
    procedure: [
      'Measure outer coil diameter D using Vernier Calipers.',
      'Measure wire gauge thickness d with Screw Gauge 4x loupe.',
      'Record multiple trials and compute cross-section dimensions.',
    ],
    precautions: [
      'Do not compress or deform spring coils while gripping jaws.',
    ],
    formulaHint: 'Mean wire radius r = d / 2, coil radius R = (D - d) / 2.',
    viva: [
      { q: 'What is Hooke’s Law?', a: 'Within the elastic limit, restoring force is proportional to extension: F = -kx.' },
    ],
  },
  {
    id: 'phy-10-resonance-tube-512',
    num: 10,
    classLevel: 'Class 11',
    category: 'Waves & Heat',
    engineKind: 'resonance',
    presetVariant: 'fork-512',
    title: 'Resonance Tube: Find Speed of Sound in Air at Room Temperature',
    aim: 'To find the velocity of sound in air at room temperature using a resonance tube and tuning forks.',
    equation: 'v = 2 * f * (l2 - l1)',
    apparatus: [
      'Vertical glass resonance tube with water reservoir',
      'Set of tuning forks (512 Hz, 480 Hz, 426 Hz)',
      'Rubber pad & thermometer',
    ],
    procedure: [
      'Strike the 512 Hz tuning fork gently on a rubber pad and hold it horizontally over the tube mouth.',
      'Lower the water level from the top until the first loud booming resonance occurs at length l1.',
      'Continue lowering water until the second harmonic resonance occurs near 3*l1 at length l2.',
      'Inspect the 4x water meniscus loupe and log l1, l2 into the observation table.',
      'Compute speed of sound v = 2 * f * (l2 - l1) in m/s.',
    ],
    precautions: [
      'Never strike the prong against a hard wooden bench.',
      'Keep vibrating prongs close to (not touching) the glass rim.',
    ],
    formulaHint: 'Convert l1 and l2 from cm to meters: v (m/s) = 2 * f * ((l2 - l1) / 100).',
    viva: [
      { q: 'Why do we subtract l1 from l2?', a: 'Since l1 + e = lambda/4 and l2 + e = 3*lambda/4, subtracting cancels unknown end correction e!' },
      { q: 'What kind of wave forms in the resonance air column?', a: 'A longitudinal stationary (standing) sound wave.' },
    ],
  },
  {
    id: 'phy-11-resonance-end-corr',
    num: 11,
    classLevel: 'Class 11',
    category: 'Waves & Heat',
    engineKind: 'resonance',
    presetVariant: 'fork-426',
    title: 'Resonance Column: Verify End Correction & Speed Ratio',
    aim: 'To determine the end correction e of a cylindrical resonance tube and compare frequencies across two tuning forks.',
    equation: 'e = (l2 - 3 * l1) / 2 ~ 0.3 * D',
    apparatus: [
      'Resonance tube of inner diameter D',
      '426 Hz & 384 Hz tuning forks',
    ],
    procedure: [
      'Measure first resonance l1 and second resonance l2 with a 426 Hz fork.',
      'Observe the meniscus peak loudness indicator on the digital meter.',
      'Verify l2 > 3*l1 due to antinode sitting slightly above the rim by end correction e.',
    ],
    precautions: [
      'Read lower meniscus of water column against the vertical scale.',
    ],
    formulaHint: 'e = (l2 - 3 * l1) / 2. Speed v = 2 * f * (l2 - l1) / 100.',
    viva: [
      { q: 'What does end correction e depend on?', a: 'The internal diameter D of the resonance tube (e ~ 0.3 * D).' },
    ],
  },
  {
    id: 'phy-12-sonometer-freq',
    num: 12,
    classLevel: 'Class 11',
    category: 'Waves & Heat',
    engineKind: 'resonance',
    presetVariant: 'sonometer-wire',
    title: 'Sonometer: Relation Between Frequency & Length Under Constant Tension',
    aim: 'To study the relation between frequency f and resonating length l of a given wire under constant tension (f * l = const).',
    equation: 'f = (1 / 2l) * sqrt(T / m)',
    apparatus: [
      'Hollow wooden sonometer box with steel wire',
      'Slotted weights & movable wooden bridges',
      'Paper rider & set of tuning forks',
    ],
    procedure: [
      'Hang a 2.0 kg slotted tension load (T = 19.6 N) cleanly over the pulley.',
      'Place a tiny folded V-shaped paper rider halfway between the two bridges.',
      'Strike tuning fork and touch stem to soundboard while sliding bridge until paper rider jumps off vigorously.',
      'Record resonating length l and verify f * l remains constant.',
    ],
    precautions: [
      'Keep wire free from kinks and pulley friction.',
      'Check bridge alignment strictly perpendicular to the wire.',
    ],
    formulaHint: 'Fundamental wave speed v = 2 * f * (l / 100). Verify product f * l = const.',
    viva: [
      { q: 'Why is the paper rider placed strictly at the midpoint?', a: 'In fundamental mode, maximum vibration amplitude (antinode) occurs at the midpoint.' },
    ],
  },
  {
    id: 'phy-13-sonometer-tension',
    num: 13,
    classLevel: 'Class 11',
    category: 'Waves & Heat',
    engineKind: 'resonance',
    presetVariant: 'sonometer-tension',
    title: 'Sonometer: Law of Tension Between Resonating Length & Load',
    aim: 'To study the variation of resonating length l with wire tension T for a fixed tuning fork frequency.',
    equation: 'l / sqrt(T) = constant',
    apparatus: [
      'Sonometer box with pulley & weight hanger',
      'Fixed frequency tuning fork',
      'Paper rider',
    ],
    procedure: [
      'Set load M and excite string at resonance until paper rider leaps.',
      'Increase load in steps and track lengthening of the standing wave segment.',
      'Confirm l^2 is directly proportional to tension T.',
    ],
    precautions: [
      'Tap bridge gently while approaching resonance point.',
    ],
    formulaHint: 'Verify v = 2 * f * l / 100 increases as sqrt(T).',
    viva: [
      { q: 'What are nodes and antinodes?', a: 'Nodes are points of zero displacement; antinodes are points of maximum vibration amplitude.' },
    ],
  },
  {
    id: 'phy-14-pendulum-moon',
    num: 14,
    classLevel: 'Class 11',
    category: 'Waves & Heat',
    engineKind: 'pendulum',
    presetVariant: 'high-altitude',
    title: 'Pendulum at High Altitude / Reduced Gravity Comparison',
    aim: 'To explore how reduced effective gravity g decreases oscillation frequency and lengthens Time Period T.',
    equation: 'T ~ 1 / sqrt(g)',
    apparatus: [
      'Pendulum chamber simulator',
      'Digital lap stopwatch',
    ],
    procedure: [
      'Select High-Altitude / Reduced-g environment preset.',
      'Measure 20-oscillation time across 3 lengths and compute effective g.',
      'Compare slope L/T^2 against sea-level g = 9.81 m/s^2.',
    ],
    precautions: [
      'Record at least 3 distinct lengths for reliable linear regression.',
    ],
    formulaHint: 'g = 4 * pi^2 * (L_m / T^2).',
    viva: [
      { q: 'Will a pendulum clock gain or lose time on a mountain?', a: 'It loses time (runs slower) because lower g increases T.' },
    ],
  },
  {
    id: 'phy-15-resonance-unknown-fork',
    num: 15,
    classLevel: 'Class 11',
    category: 'Waves & Heat',
    engineKind: 'resonance',
    presetVariant: 'fork-unknown',
    title: 'Resonance Tube: Determine Unknown Frequency of a Tuning Fork',
    aim: 'To determine the unknown frequency f of an unmarked tuning fork given speed of sound in air at room temperature.',
    equation: 'f = v / (2 * (l2 - l1))',
    apparatus: [
      'Resonance tube apparatus',
      'Unknown frequency tuning fork',
    ],
    procedure: [
      'Load Unknown Tuning Fork preset and adjust water column until maximum acoustic resonance peaks at l1 and l2.',
      'Compute half-wavelength lambda/2 = l2 - l1.',
      'Calculate unknown frequency f = v_air / (2 * (l2 - l1)).',
    ],
    precautions: [
      'Verify both first and second resonances lie within tube graduation limits.',
    ],
    formulaHint: 'Read room speed v (approx 343 m/s) in readout and divide by 2*(l2 - l1) in meters.',
    viva: [
      { q: 'How does temperature affect speed of sound in air?', a: 'v increases by roughly 0.61 m/s per degree Celsius rise.' },
    ],
  },

  // =========================================================
  // CLASS 12 PRACTICALS (16 - 30)
  // =========================================================
  {
    id: 'phy-16-ohms-law-constantan',
    num: 16,
    classLevel: 'Class 12',
    category: 'Electricity & Circuits',
    engineKind: 'ohms',
    presetVariant: 'ohms-constantan',
    title: "Ohm's Law: Resistance & Resistivity of a Constantan Wire",
    aim: 'To determine resistivity of a given Constantan wire by plotting a graph for potential difference (V) vs current (I).',
    equation: 'R = V / I  |  rho = R * A / L',
    apparatus: [
      '100 cm Constantan resistance wire',
      'Voltmeter (0-3 V) & Ammeter (0-1.5 A)',
      'Battery eliminator, rheostat, plug key',
    ],
    procedure: [
      'Connect voltmeter in parallel across the resistance wire and ammeter in series.',
      'Click "Close Key" to complete the circuit.',
      'Adjust the rheostat resistance incrementally and observe analog needle deflections in the 4x loupe.',
      'Log 5 readings of V and I in the observation table to plot the linear V–I graph.',
      'Compute mean R = V / I and verify against the unknown Constantan sample.',
    ],
    precautions: [
      'Open plug key between readings so Joule heating does not alter wire resistance.',
      'Ensure positive terminals of ammeter & voltmeter face battery positive.',
    ],
    formulaHint: 'R = Mean(V / I) in Ohms. Slope of V (y-axis) vs I (x-axis) directly yields R.',
    viva: [
      { q: 'Why is Constantan / Manganin preferred for standard resistors?', a: 'Because they possess high resistivity and an extremely low temperature coefficient of resistance.' },
      { q: 'Why should current not be passed continuously?', a: 'I^2Rt heating raises temperature, causing wire resistance to drift upward.' },
    ],
  },
  {
    id: 'phy-17-ohms-law-nichrome',
    num: 17,
    classLevel: 'Class 12',
    category: 'Electricity & Circuits',
    engineKind: 'ohms',
    presetVariant: 'ohms-nichrome',
    title: "Ohm's Law: Resistance per cm of a Given Nichrome Wire",
    aim: 'To determine resistance per unit length of a Nichrome coil using V–I characteristic readings.',
    equation: 'R / L = V / (I * L)',
    apparatus: [
      '100 cm Nichrome coil',
      'DC Power Supply, Rheostat, Ammeter & Voltmeter',
    ],
    procedure: [
      'Select Nichrome Wire B and close the plug key.',
      'Take 4-5 readings across low to medium currents by sweeping rheostat resistance.',
      'Check straight-line proportionality confirming Ohmic conduction.',
    ],
    precautions: [
      'Keep current modest (< 0.8 A) to prevent excessive wire heating.',
    ],
    formulaHint: 'Calculate R = V / I for each trial and take arithmetic mean.',
    viva: [
      { q: 'What does non-linearity in a V–I curve indicate?', a: 'Non-ohmic behavior or temperature-induced increase in resistance.' },
    ],
  },
  {
    id: 'phy-18-meter-bridge-unknown',
    num: 18,
    classLevel: 'Class 12',
    category: 'Electricity & Circuits',
    engineKind: 'ohms',
    presetVariant: 'bridge-unknown',
    title: 'Meter Bridge: Find Resistance of a Given Wire (Wheatstone Principle)',
    aim: 'To find the resistance of a given wire using a Meter Bridge and verify Wheatstone bridge balance.',
    equation: 'X = R * (100 - l) / l',
    apparatus: [
      '100 cm Meter Bridge with brass strips',
      'Resistance Box R, Center-zero Galvanometer G',
      'Sliding Jockey, Leclanche/DC cell, Unknown wire X',
    ],
    procedure: [
      'Switch workbench to Meter Bridge mode and close the plug key.',
      'Pick a suitable known resistance R (e.g. 5 Ohm or 10 Ohm) so null point falls near 35–65 cm.',
      'Slide the jockey along the 100 cm wire while watching the 4x Galvanometer Loupe until current is exactly 0.0 mA.',
      'Record balancing length l and compute unknown X = R * (100 - l) / l.',
    ],
    precautions: [
      'Tap jockey gently rather than scraping along the uniform wire.',
      'Adjust R so null point lies cleanly within the middle third (33–67 cm) to minimize end error.',
    ],
    formulaHint: 'X = R_known * (100 - l) / l. Notice: at l = 50 cm, X equals R_known!',
    viva: [
      { q: 'Why are connecting strips on a Meter Bridge made of thick copper/brass?', a: 'To keep their contact resistance negligible compared to the bridge wire.' },
      { q: 'Why is the null point preferred near 50 cm?', a: 'Sensitivity of Wheatstone bridge is highest and percentage length error is minimum when P ~ Q.' },
    ],
  },
  {
    id: 'phy-19-meter-bridge-series',
    num: 19,
    classLevel: 'Class 12',
    category: 'Electricity & Circuits',
    engineKind: 'ohms',
    presetVariant: 'bridge-series',
    title: 'Meter Bridge: Verify Laws of Combination of Resistances (Series)',
    aim: 'To verify the law of series combination of resistances (Rs = R1 + R2) using a Meter Bridge.',
    equation: 'Rs = R1 + R2 = R * (100 - l) / l',
    apparatus: [
      'Meter Bridge, Known Resistance Box',
      'Two series-connected resistor coils',
    ],
    procedure: [
      'Select Series Combination Coil preset in Meter Bridge mode.',
      'Set Resistance Box R = 10 Ohm and locate zero-deflection null point l.',
      'Verify calculated equivalent resistance Rs.',
    ],
    precautions: [
      'Keep leads tight under binding screws to eliminate series contact resistance.',
    ],
    formulaHint: 'Unknown Rs = R_known * (100 - l) / l.',
    viva: [
      { q: 'In series combination, which electrical quantity stays equal across both resistors?', a: 'Electric current I.' },
    ],
  },
  {
    id: 'phy-20-meter-bridge-parallel',
    num: 20,
    classLevel: 'Class 12',
    category: 'Electricity & Circuits',
    engineKind: 'ohms',
    presetVariant: 'bridge-parallel',
    title: 'Meter Bridge: Verify Laws of Combination of Resistances (Parallel)',
    aim: 'To verify the law of parallel combination of resistances (1/Rp = 1/R1 + 1/R2) using a Meter Bridge.',
    equation: 'Rp = (R1 * R2) / (R1 + R2)',
    apparatus: [
      'Meter Bridge setup, Galvanometer, Jockey',
      'Parallel resistor pair',
    ],
    procedure: [
      'Switch to Parallel Coil preset and lower R_known to 2–5 Ohm.',
      'Sweep jockey to find null point (0 deflection) in the 4x galvanometer loupe.',
      'Record multiple R_known choices and compute mean Rp.',
    ],
    precautions: [
      'Use lower R_known values since Rp is smaller than the smallest branch resistor.',
    ],
    formulaHint: 'Rp = R_known * (100 - l) / l.',
    viva: [
      { q: 'Why is equivalent parallel resistance always less than the smallest resistor?', a: 'Because additional parallel branches increase total effective cross-sectional area for current.' },
    ],
  },
  {
    id: 'phy-21-concave-mirror-uv',
    num: 21,
    classLevel: 'Class 12',
    category: 'Optics & Lenses',
    engineKind: 'optics',
    presetVariant: 'concave-mirror-15',
    title: 'Concave Mirror: Find Value of v for Different u & Determine f',
    aim: 'To find the value of image distance v for different values of object distance u in case of a concave mirror and find focal length f.',
    equation: '1 / f = 1 / v + 1 / u  =>  f = uv / (u + v)',
    apparatus: [
      'Concave spherical mirror on upright',
      'Optical bench (0-100 cm scale)',
      'Two optical needles (Object & Image pin)',
    ],
    procedure: [
      'Position object needle beyond mirror focal point (u between 20 cm and 45 cm).',
      'Slide image needle / screen along optical bench until inverted real image aligns tip-to-tip with zero parallax.',
      'Inspect the 4x Parallax Alignment Loupe to confirm both pin tips move together without separation.',
      'Record 4 pairs of (u, v) and verify mean focal length f.',
    ],
    precautions: [
      'Hold eye at least 25-30 cm behind the image needle when checking parallax.',
      'Keep principal axis horizontal and upright tips at identical height.',
    ],
    formulaHint: 'Using magnitudes: f = (u * v) / (u + v). Both u and v are negative by sign convention.',
    viva: [
      { q: 'What happens when the object moves inside F (u < f) of a concave mirror?', a: 'A virtual, erect, magnified image forms behind the mirror; it cannot be caught on a screen.' },
      { q: 'What is parallax error?', a: 'Apparent relative shift between two objects at different depths when the observer moves laterally.' },
    ],
  },
  {
    id: 'phy-22-convex-lens-uv',
    num: 22,
    classLevel: 'Class 12',
    category: 'Optics & Lenses',
    engineKind: 'optics',
    presetVariant: 'convex-lens-18',
    title: 'Convex Lens: Focal Length by Plotting u–v & 1/u–1/v Graphs',
    aim: 'To find the focal length of a convex lens by plotting graphs between u and v or between 1/u and 1/v.',
    equation: '1 / f = 1 / v - 1 / u  =>  f = (|u| * |v|) / (|u| + |v|)',
    apparatus: [
      'Thin double-convex lens (f ~ 15-20 cm)',
      'Optical bench, Object pin & Screen/Image needle',
    ],
    procedure: [
      'Select Convex Lens mode on the Optical Bench.',
      'Place luminous object pin at u > f and slide image upright until crisp focused image forms on the opposite side.',
      'Check sharpness & parallax alignment in the 4x loupe and click Record Reading.',
      'Determine f from the 1/u vs 1/v intercept graph and check your calculated f.',
    ],
    precautions: [
      'Avoid spherical aberration by masking peripheral lens aperture if needed.',
      'Ensure |u| + |v| >= 4f so a real image always forms.',
    ],
    formulaHint: 'In lens magnitudes: f = (u * v) / (u + v). Notice at u = 2f, v = 2f (m = -1).',
    viva: [
      { q: 'What is the minimum distance between a real object and its real image for a convex lens?', a: '4f (four times the focal length), occurring when u = v = 2f.' },
    ],
  },
  {
    id: 'phy-23-convex-lens-high-power',
    num: 23,
    classLevel: 'Class 12',
    category: 'Optics & Lenses',
    engineKind: 'optics',
    presetVariant: 'convex-lens-12',
    title: 'Convex Lens Power Study: Short-Focal-Length Lens & Magnification',
    aim: 'To measure optical power P = 1/f (in Dioptres) and transverse magnification m = -v/u of a short-focal-length convex lens.',
    equation: 'P = 100 / f(cm) Dioptres',
    apparatus: [
      'Short focal length convex lens (+8 D range)',
      'Optical bench with millimeter index',
    ],
    procedure: [
      'Sweep object pin between 15 cm and 36 cm to explore magnified vs diminished regimes.',
      'Record 4 trials across u < 2f and u > 2f.',
      'Compute mean f and optical power P = 100 / f.',
    ],
    precautions: [
      'Read index error carefully between upright mark and optical center.',
    ],
    formulaHint: 'First compute focal length f = (u * v) / (u + v) in cm.',
    viva: [
      { q: 'What is the SI unit of lens power?', a: 'Dioptre (D = m^-1). Convex lens has positive power.' },
    ],
  },
  {
    id: 'phy-24-concave-mirror-radius',
    num: 24,
    classLevel: 'Class 12',
    category: 'Optics & Lenses',
    engineKind: 'optics',
    presetVariant: 'concave-mirror-20',
    title: 'Concave Mirror: Center of Curvature R = 2f Verification',
    aim: 'To locate the self-conjugate point u = v = R where object and inverted image coincide at the Center of Curvature C.',
    equation: 'R = 2 * f',
    apparatus: [
      'Concave mirror (f ~ 20 cm)',
      'Optical bench & single index needle',
    ],
    procedure: [
      'Place object upright near u = 40 cm and adjust image needle until tip coincides symmetrically at v = u.',
      'Verify magnification m = -1.00 and deduce R = 2f.',
    ],
    precautions: [
      'Ensure incident rays hit the mirror pole normally at u = 2f.',
    ],
    formulaHint: 'When u = v, f = u / 2 and Center of Curvature R = u.',
    viva: [
      { q: 'Why do rays from C retrace their exact path after reflecting?', a: 'Because every ray from Center of Curvature strikes the spherical mirror normally (i = 0).' },
    ],
  },
  {
    id: 'phy-25-potentiometer-galvo',
    num: 25,
    classLevel: 'Class 12',
    category: 'Electricity & Circuits',
    engineKind: 'ohms',
    presetVariant: 'ohms-manganin',
    title: 'Manganin Wire Coil: Precision V–I & Resistivity Check',
    aim: 'To determine specific resistance of a Manganin standard coil using precision voltmeter-ammeter method.',
    equation: 'R = V / I',
    apparatus: [
      'Manganin standard wire coil',
      'Milliammeter, Precision Voltmeter, Rheostat',
    ],
    procedure: [
      'Select Manganin Coil C in Ohm’s Law workbench and close plug key.',
      'Sweep rheostat through 4 distinct load values and record readings.',
      'Evaluate mean resistance R from linear slope.',
    ],
    precautions: [
      'Tap meter glass gently if needle sticks lightly.',
    ],
    formulaHint: 'Mean R = sum(V / I) / N.',
    viva: [
      { q: 'Why is Manganin used in meter bridge wires?', a: 'Uniform resistivity and virtually zero thermal drift at lab temperatures.' },
    ],
  },
  {
    id: 'phy-26-pn-junction-check',
    num: 26,
    classLevel: 'Class 12',
    category: 'Electricity & Circuits',
    engineKind: 'ohms',
    presetVariant: 'ohms-constantan',
    title: 'Ohmic Resistor vs Rheostat Potential Divider Calibration',
    aim: 'To calibrate potential drop across an Ohmic load resistor across multiple rheostat voltage divider taps.',
    equation: 'I = E / (R_load + R_rheo)',
    apparatus: [
      'Battery eliminator, Rheostat potential divider, Ammeter, Voltmeter',
    ],
    procedure: [
      'Adjust rheostat slider smoothly from high resistance down to low resistance.',
      'Plot V vs I and confirm linear constant slope equal to load resistance R.',
    ],
    precautions: [
      'Do not drop rheostat to zero when battery is shorted without load.',
    ],
    formulaHint: 'R = V / I remains constant across all rheostat positions.',
    viva: [
      { q: 'How does a rheostat differ from a fixed resistor?', a: 'A sliding wiper varies active wire length L and thus resistance R continuously.' },
    ],
  },
  {
    id: 'phy-27-prism-focus-check',
    num: 27,
    classLevel: 'Class 12',
    category: 'Optics & Lenses',
    engineKind: 'optics',
    presetVariant: 'convex-lens-15',
    title: 'Lens Index Error & Displacement Verification',
    aim: 'To practice optical bench focusing across multiple conjugate foci (Bessel method preview) on a convex lens.',
    equation: 'f = (D^2 - d^2) / (4D)',
    apparatus: [
      'Convex lens, Illuminated cross-slit object, White screen',
    ],
    procedure: [
      'Set object-to-screen distance > 4f and locate sharp magnified and diminished conjugate images.',
      'Verify conjugate symmetry: swapping u and v leaves screen sharp!',
    ],
    precautions: [
      'Check symmetry of (u, v) pairs: if (22, 47) works, (47, 22) also focuses sharply.',
    ],
    formulaHint: 'Compute f from u*v/(u+v) across both conjugate positions.',
    viva: [
      { q: 'What is the Principle of Reversibility of Light?', a: 'A light ray retraces its exact path if its direction is reversed, explaining conjugate pairs (u, v) <-> (v, u).' },
    ],
  },
  {
    id: 'phy-28-pendulum-resonance-beats',
    num: 28,
    classLevel: 'Class 12',
    category: 'Waves & Heat',
    engineKind: 'resonance',
    presetVariant: 'fork-512',
    title: 'Acoustic Standing Waves: Harmonic Overtones in Closed Air Pipe',
    aim: 'To verify odd-harmonic resonance ratios (l1 : l2 ~ 1 : 3) in a closed-one-end air pipe.',
    equation: 'f_n = (2n - 1) * v / (4 * L)',
    apparatus: [
      'Graduated water resonance pipe',
      '512 Hz tuning fork',
    ],
    procedure: [
      'Locate fundamental antinode-at-mouth resonance length l1.',
      'Locate first overtone (3rd harmonic) resonance near 3*l1 at length l2.',
      'Observe how water meniscus acts as a displacement Node.',
    ],
    precautions: [
      'Ensure air column temperature remains steady during trials.',
    ],
    formulaHint: 'v = 2 * f * (l2 - l1) / 100.',
    viva: [
      { q: 'Why are even harmonics absent in a pipe closed at one end?', a: 'Boundary conditions require a Node at the closed end and an Antinode at the open mouth, forcing odd quarter-wavelengths.' },
    ],
  },
  {
    id: 'phy-29-caliper-wire-gauge',
    num: 29,
    classLevel: 'Class 12',
    category: 'Mechanics',
    engineKind: 'vernier',
    presetVariant: 'screw-wire',
    title: 'Precision Wire Gauge for Resistivity Determination',
    aim: 'To accurately determine cross-sectional area A = pi*r^2 of resistance wires used in Class 12 Meter Bridge practicals.',
    equation: 'A = pi * (d / 2)^2',
    apparatus: [
      'Micrometer Screw Gauge (0.001 cm)',
      'Bare Constantan / Nichrome wire sample',
    ],
    procedure: [
      'Zero-calibrate screw gauge and inspect 4x micrometer loupe.',
      'Take 4 thickness readings along the wire to detect kinks or flattening.',
      'Verify final mean wire diameter d in cm.',
    ],
    precautions: [
      'Since A ~ d^2, a 1% error in d causes 2% error in resistivity—measure carefully!',
    ],
    formulaHint: 'Mean corrected diameter d = Observed - ZeroError.',
    viva: [
      { q: 'Which quantity enters with the highest power in the resistivity formula?', a: 'Wire diameter d (squared: rho ~ d^2), making Screw Gauge precision crucial.' },
    ],
  },
  {
    id: 'phy-30-galvanometer-null-study',
    num: 30,
    classLevel: 'Class 12',
    category: 'Electricity & Circuits',
    engineKind: 'ohms',
    presetVariant: 'bridge-unknown',
    title: 'Galvanometer Null Method: Balanced Bridge Sensitivity Analysis',
    aim: 'To study galvanometer deflection sensitivity near the Wheatstone null point and compute unknown resistance X.',
    equation: 'I_g -> 0  <=>  P / Q = R / X',
    apparatus: [
      'Center-zero Galvanometer, Meter Bridge, Jockey, Resistance Box',
    ],
    procedure: [
      'Observe deflection direction flipping sign across the null cm mark.',
      'Use 4x Galvanometer Loupe to center the needle within 0.1 cm precision.',
      'Log balanced pairs (R, l) and calculate mean unknown X.',
    ],
    precautions: [
      'Tap jockey only momentarily to protect sensitive galvanometer coils.',
    ],
    formulaHint: 'X = R_known * (100 - l) / l.',
    viva: [
      { q: 'Why does galvanometer deflection reverse across the balance point?', a: 'Potential at jockey node shifts from higher than to lower than the mid-junction potential.' },
    ],
  },
];
