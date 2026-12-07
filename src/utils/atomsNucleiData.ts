// Physics Atoms & Nuclei Data Engine (NIST / NCERT Class 12 Class-Accurate Constants)

export interface LightAtomDef {
  z: number;
  sym: string;
  name: string;
  stableNeutrons: number[];
  isotopes: Array<{
    a: number;
    n: number;
    exactMassU: number;
    naturalPct: number;
    halfLife?: string;
    decayMode?: 'stable' | 'beta-' | 'beta+' | 'alpha';
  }>;
}

// Accurate nuclide table for Z = 1..18 (PhET Build an Atom & Isotopes standard)
export const LIGHT_ATOMS: LightAtomDef[] = [
  {
    z: 1,
    sym: 'H',
    name: 'Hydrogen',
    stableNeutrons: [0, 1],
    isotopes: [
      { a: 1, n: 0, exactMassU: 1.007825, naturalPct: 99.9885, decayMode: 'stable' },
      { a: 2, n: 1, exactMassU: 2.014102, naturalPct: 0.0115, decayMode: 'stable' },
      { a: 3, n: 2, exactMassU: 3.016049, naturalPct: 0, halfLife: '12.32 y', decayMode: 'beta-' },
    ],
  },
  {
    z: 2,
    sym: 'He',
    name: 'Helium',
    stableNeutrons: [1, 2],
    isotopes: [
      { a: 3, n: 1, exactMassU: 3.016029, naturalPct: 0.000137, decayMode: 'stable' },
      { a: 4, n: 2, exactMassU: 4.002603, naturalPct: 99.999863, decayMode: 'stable' },
    ],
  },
  {
    z: 3,
    sym: 'Li',
    name: 'Lithium',
    stableNeutrons: [3, 4],
    isotopes: [
      { a: 6, n: 3, exactMassU: 6.015123, naturalPct: 7.59, decayMode: 'stable' },
      { a: 7, n: 4, exactMassU: 7.016004, naturalPct: 92.41, decayMode: 'stable' },
    ],
  },
  {
    z: 4,
    sym: 'Be',
    name: 'Beryllium',
    stableNeutrons: [5],
    isotopes: [
      { a: 9, n: 5, exactMassU: 9.012183, naturalPct: 100, decayMode: 'stable' },
      { a: 10, n: 6, exactMassU: 10.013534, naturalPct: 0, halfLife: '1.39 My', decayMode: 'beta-' },
    ],
  },
  {
    z: 5,
    sym: 'B',
    name: 'Boron',
    stableNeutrons: [5, 6],
    isotopes: [
      { a: 10, n: 5, exactMassU: 10.012937, naturalPct: 19.9, decayMode: 'stable' },
      { a: 11, n: 6, exactMassU: 11.009305, naturalPct: 80.1, decayMode: 'stable' },
    ],
  },
  {
    z: 6,
    sym: 'C',
    name: 'Carbon',
    stableNeutrons: [6, 7],
    isotopes: [
      { a: 12, n: 6, exactMassU: 12.0, naturalPct: 98.93, decayMode: 'stable' },
      { a: 13, n: 7, exactMassU: 13.003355, naturalPct: 1.07, decayMode: 'stable' },
      { a: 14, n: 8, exactMassU: 14.003242, naturalPct: 0, halfLife: '5730 y', decayMode: 'beta-' },
    ],
  },
  {
    z: 7,
    sym: 'N',
    name: 'Nitrogen',
    stableNeutrons: [7, 8],
    isotopes: [
      { a: 14, n: 7, exactMassU: 14.003074, naturalPct: 99.636, decayMode: 'stable' },
      { a: 15, n: 8, exactMassU: 15.000109, naturalPct: 0.364, decayMode: 'stable' },
    ],
  },
  {
    z: 8,
    sym: 'O',
    name: 'Oxygen',
    stableNeutrons: [8, 9, 10],
    isotopes: [
      { a: 16, n: 8, exactMassU: 15.994915, naturalPct: 99.757, decayMode: 'stable' },
      { a: 17, n: 9, exactMassU: 16.999132, naturalPct: 0.038, decayMode: 'stable' },
      { a: 18, n: 10, exactMassU: 17.999161, naturalPct: 0.205, decayMode: 'stable' },
    ],
  },
  {
    z: 9,
    sym: 'F',
    name: 'Fluorine',
    stableNeutrons: [10],
    isotopes: [
      { a: 18, n: 9, exactMassU: 18.000938, naturalPct: 0, halfLife: '109.8 m', decayMode: 'beta+' },
      { a: 19, n: 10, exactMassU: 18.998403, naturalPct: 100, decayMode: 'stable' },
    ],
  },
  {
    z: 10,
    sym: 'Ne',
    name: 'Neon',
    stableNeutrons: [10, 11, 12],
    isotopes: [
      { a: 20, n: 10, exactMassU: 19.99244, naturalPct: 90.48, decayMode: 'stable' },
      { a: 21, n: 11, exactMassU: 20.993847, naturalPct: 0.27, decayMode: 'stable' },
      { a: 22, n: 12, exactMassU: 21.991385, naturalPct: 9.25, decayMode: 'stable' },
    ],
  },
  {
    z: 11,
    sym: 'Na',
    name: 'Sodium',
    stableNeutrons: [12],
    isotopes: [
      { a: 22, n: 11, exactMassU: 21.994437, naturalPct: 0, halfLife: '2.60 y', decayMode: 'beta+' },
      { a: 23, n: 12, exactMassU: 22.989769, naturalPct: 100, decayMode: 'stable' },
    ],
  },
  {
    z: 12,
    sym: 'Mg',
    name: 'Magnesium',
    stableNeutrons: [12, 13, 14],
    isotopes: [
      { a: 24, n: 12, exactMassU: 23.985042, naturalPct: 78.99, decayMode: 'stable' },
      { a: 25, n: 13, exactMassU: 24.985837, naturalPct: 10.0, decayMode: 'stable' },
      { a: 26, n: 14, exactMassU: 25.982593, naturalPct: 11.01, decayMode: 'stable' },
    ],
  },
  {
    z: 13,
    sym: 'Al',
    name: 'Aluminium',
    stableNeutrons: [14],
    isotopes: [{ a: 27, n: 14, exactMassU: 26.981538, naturalPct: 100, decayMode: 'stable' }],
  },
  {
    z: 14,
    sym: 'Si',
    name: 'Silicon',
    stableNeutrons: [14, 15, 16],
    isotopes: [
      { a: 28, n: 14, exactMassU: 27.976927, naturalPct: 92.23, decayMode: 'stable' },
      { a: 29, n: 15, exactMassU: 28.976495, naturalPct: 4.68, decayMode: 'stable' },
      { a: 30, n: 16, exactMassU: 29.97377, naturalPct: 3.09, decayMode: 'stable' },
    ],
  },
  {
    z: 15,
    sym: 'P',
    name: 'Phosphorus',
    stableNeutrons: [16],
    isotopes: [
      { a: 31, n: 16, exactMassU: 30.973762, naturalPct: 100, decayMode: 'stable' },
      { a: 32, n: 17, exactMassU: 31.973907, naturalPct: 0, halfLife: '14.27 d', decayMode: 'beta-' },
    ],
  },
  {
    z: 16,
    sym: 'S',
    name: 'Sulfur',
    stableNeutrons: [16, 17, 18, 20],
    isotopes: [
      { a: 32, n: 16, exactMassU: 31.972071, naturalPct: 94.99, decayMode: 'stable' },
      { a: 33, n: 17, exactMassU: 32.971459, naturalPct: 0.75, decayMode: 'stable' },
      { a: 34, n: 18, exactMassU: 33.967867, naturalPct: 4.25, decayMode: 'stable' },
    ],
  },
  {
    z: 17,
    sym: 'Cl',
    name: 'Chlorine',
    stableNeutrons: [18, 20],
    isotopes: [
      { a: 35, n: 18, exactMassU: 34.968853, naturalPct: 75.76, decayMode: 'stable' },
      { a: 37, n: 20, exactMassU: 36.965903, naturalPct: 24.24, decayMode: 'stable' },
    ],
  },
  {
    z: 18,
    sym: 'Ar',
    name: 'Argon',
    stableNeutrons: [18, 20, 22],
    isotopes: [
      { a: 36, n: 18, exactMassU: 35.967545, naturalPct: 0.334, decayMode: 'stable' },
      { a: 38, n: 20, exactMassU: 37.962732, naturalPct: 0.063, decayMode: 'stable' },
      { a: 40, n: 22, exactMassU: 39.962383, naturalPct: 99.603, decayMode: 'stable' },
    ],
  },
];

export function isNuclideStable(z: number, n: number): boolean {
  if (z <= 0) return n === 0;
  const light = LIGHT_ATOMS.find((a) => a.z === z);
  if (light) return light.stableNeutrons.includes(n);
  if (z > 82) return false;
  // Valley of beta stability approximation for Z = 19..82
  const idealN = z + 0.006 * z * z;
  return Math.abs(n - idealN) <= 2.2;
}

// Semi-empirical Bethe-Weizsäcker binding energy & mass defect in MeV (exact textbook overrides for key light nuclei)
const EXACT_BE_TABLE: Record<string, number> = {
  '1-0': 0,
  '1-1': 2.2246,
  '1-2': 8.4818,
  '2-1': 7.718,
  '2-2': 28.2957,
  '6-6': 92.1618,
  '7-7': 104.6587,
  '8-8': 127.6193,
  '26-30': 492.2595, // Fe-56 peak (~8.79 MeV/nucleon)
  '92-143': 1783.87, // U-235
  '92-146': 1801.69, // U-238
};

export interface NuclearMetrics {
  z: number;
  n: number;
  a: number;
  bindingEnergyMev: number;
  bePerNucleonMev: number;
  massDefectU: number;
  stable: boolean;
  recommendedDecay: 'Stable' | 'β⁻ Decay (n → p + e⁻ + ν̄)' | 'β⁺ Decay (p → n + e⁺ + ν)' | 'α Decay (emit ⁴He)' | 'Nucleon Drip';
}

export function calcNuclearMetrics(z: number, n: number): NuclearMetrics {
  const a = z + n;
  if (a <= 1) {
    return {
      z,
      n,
      a,
      bindingEnergyMev: 0,
      bePerNucleonMev: 0,
      massDefectU: 0,
      stable: z === 1 && n === 0,
      recommendedDecay: z === 1 && n === 0 ? 'Stable' : 'β⁻ Decay (n → p + e⁻ + ν̄)',
    };
  }

  const key = `${z}-${n}`;
  let be = EXACT_BE_TABLE[key];
  if (be === undefined) {
    // Semi-Empirical Mass Formula (MeV)
    const av = 15.75;
    const as = 17.8;
    const ac = 0.711;
    const aa = 23.7;
    const ap = 11.18;
    const delta =
      a % 2 === 1 ? 0 : z % 2 === 0 ? ap / Math.sqrt(a) : -ap / Math.sqrt(a);
    be =
      av * a -
      as * Math.pow(a, 2 / 3) -
      ac * ((z * (z - 1)) / Math.pow(a, 1 / 3)) -
      aa * (Math.pow(a - 2 * z, 2) / a) +
      delta;
    be = Math.max(0, be);
  }

  const bePerNucleonMev = a > 0 ? be / a : 0;
  const massDefectU = be / 931.494;
  const stable = isNuclideStable(z, n);

  let recommendedDecay: NuclearMetrics['recommendedDecay'] = 'Stable';
  if (!stable) {
    const idealN = z <= 20 ? z : z + 0.006 * z * z;
    if (z > 82) {
      recommendedDecay = 'α Decay (emit ⁴He)';
    } else if (n > idealN + 1.5) {
      recommendedDecay = 'β⁻ Decay (n → p + e⁻ + ν̄)';
    } else if (n < idealN - 1.5) {
      recommendedDecay = 'β⁺ Decay (p → n + e⁺ + ν)';
    } else {
      recommendedDecay = 'Nucleon Drip';
    }
  }

  return {
    z,
    n,
    a,
    bindingEnergyMev: be,
    bePerNucleonMev,
    massDefectU,
    stable,
    recommendedDecay,
  };
}

// Landmark nuclides for Binding Energy vs Mass Number A curve (NCERT Class 12 Fig 13.1)
export const BE_CURVE_POINTS: Array<{ label: string; a: number; bePerA: number }> = [
  { label: '²H', a: 2, bePerA: 1.11 },
  { label: '⁴He', a: 4, bePerA: 7.07 },
  { label: '⁶Li', a: 6, bePerA: 5.33 },
  { label: '¹²C', a: 12, bePerA: 7.68 },
  { label: '¹⁶O', a: 16, bePerA: 7.98 },
  { label: '³²S', a: 32, bePerA: 8.49 },
  { label: '⁵⁶Fe', a: 56, bePerA: 8.79 },
  { label: '⁶³Cu', a: 63, bePerA: 8.75 },
  { label: '¹⁰⁰Mo', a: 100, bePerA: 8.61 },
  { label: '¹⁴⁰Ce', a: 140, bePerA: 8.38 },
  { label: '¹⁹⁷Au', a: 197, bePerA: 7.92 },
  { label: '²³⁸U', a: 238, bePerA: 7.57 },
];

// Preset Nuclei for Build a Nucleus & Decay Lab
export interface DecayPresetNuclide {
  id: string;
  label: string;
  z: number;
  n: number;
  halfLifeLabel: string;
  halfLifeSec: number;
}

export const DECAY_PRESETS: DecayPresetNuclide[] = [
  { id: 'c14', label: '¹⁴C (Radiocarbon)', z: 6, n: 8, halfLifeLabel: '5,730 years', halfLifeSec: 5730 },
  { id: 'h3', label: '³H (Tritium)', z: 1, n: 2, halfLifeLabel: '12.32 years', halfLifeSec: 12.32 },
  { id: 'f18', label: '¹⁸F (PET Tracer)', z: 9, n: 9, halfLifeLabel: '109.8 min', halfLifeSec: 109.8 },
  { id: 'po212', label: '²¹²Po (α Emitter)', z: 84, n: 128, halfLifeLabel: '0.30 µs', halfLifeSec: 0.3 },
  { id: 'ra226', label: '²²⁶Ra (Curie Radium)', z: 88, n: 138, halfLifeLabel: '1,600 years', halfLifeSec: 1600 },
  { id: 'u238', label: '²³⁸U (Uranium)', z: 92, n: 146, halfLifeLabel: '4.47 billion y', halfLifeSec: 4470 },
];

// Rutherford Scattering Targets
export interface RutherfordTarget {
  id: string;
  sym: string;
  name: string;
  z: number;
  color: string;
}

export const RUTHERFORD_TARGETS: RutherfordTarget[] = [
  { id: 'al', sym: 'Al', name: 'Aluminium Foil', z: 13, color: '#cbd5e1' },
  { id: 'ag', sym: 'Ag', name: 'Silver Foil', z: 47, color: '#e2e8f0' },
  { id: 'au', sym: 'Au', name: 'Gold Foil (1911)', z: 79, color: '#facc15' },
];

// Distance of closest approach r_0 (fm) for head-on α-particle (z_alpha = 2)
// r0 = k * (2 * Z * e^2) / E_MeV  where k*e^2 = 1.44 MeV·fm
export function rutherfordClosestApproachFm(targetZ: number, alphaEnergyMev: number): number {
  return (1.44 * 2 * targetZ) / Math.max(0.5, alphaEnergyMev);
}

// Hydrogen Atom Spectral Series & Rydberg wavelength
export interface HydrogenTransition {
  ni: number;
  nf: number;
  deltaE: number; // eV
  wavelengthNm: number;
  seriesName: 'Lyman' | 'Balmer' | 'Paschen' | 'Brackett' | 'Pfund';
  band: 'UV' | 'Visible' | 'IR';
  hexColor: string;
}

export function wavelengthToVisibleHex(nm: number): string {
  if (nm < 380) return '#a855f7'; // UV indicator
  if (nm < 440) return '#7c3aed';
  if (nm < 490) return '#2563eb';
  if (nm < 510) return '#06b6d4';
  if (nm < 580) return '#22c55e';
  if (nm < 645) return '#f97316';
  if (nm <= 750) return '#dc2626';
  return '#991b1b'; // IR indicator
}

export function calcHydrogenTransition(ni: number, nf: number): HydrogenTransition {
  const ei = -13.6057 / (ni * ni);
  const ef = -13.6057 / (nf * nf);
  const deltaE = Math.abs(ei - ef);
  // E(eV) = 1239.84 / lambda(nm)
  const wavelengthNm = deltaE > 0 ? 1239.842 / deltaE : 0;
  const low = Math.min(ni, nf);
  const seriesName: HydrogenTransition['seriesName'] =
    low === 1 ? 'Lyman' : low === 2 ? 'Balmer' : low === 3 ? 'Paschen' : low === 4 ? 'Brackett' : 'Pfund';
  const band: HydrogenTransition['band'] =
    wavelengthNm < 380 ? 'UV' : wavelengthNm <= 750 ? 'Visible' : 'IR';

  return {
    ni,
    nf,
    deltaE,
    wavelengthNm,
    seriesName,
    band,
    hexColor: wavelengthToVisibleHex(wavelengthNm),
  };
}
