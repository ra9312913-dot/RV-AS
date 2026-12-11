import { PERIODIC_ELEMENTS, type ElementCategory, type PeriodicElement } from './periodicTableData';
import { RICH_ELEMENT_BY_Z } from './periodicTableRichData';
import type { LabVivaItem } from './newLabsShared';

export type PeriodBlock = 's' | 'p' | 'd' | 'f';

export interface EnrichedElement extends PeriodicElement {
  block: PeriodBlock;
  radiusPm: number;
  covalentPm?: number;
  vdwPm?: number;
  ionicPm?: string;
  ieKjMol: number;
  ieSeries: number[];
  eaKjMol: number;
  oxStates: string;
  meltK: number | null;
  boilK: number | null;
  density?: number;
  thermalCond?: number;
  molarHeat?: number;
  atomicVol?: number;
  shells: number[];
  lattice?: string;
  latticeAng?: number;
  cpkHex?: string;
  phase: string;
  catLabel: string;
  appearance?: string;
  discoveredBy?: string;
  uses: string;
}

const OX_STATES: Partial<Record<ElementCategory, string>> = {
  alkali: '+1',
  alkaline: '+2',
  halogen: '-1, +1, +3, +5, +7',
  noble: '0 (+2, +4, +6 heavy)',
  transition: '+2, +3 (variable)',
  lanthanide: '+3 (+2, +4)',
  actinide: '+3, +4, +5, +6',
};

function getBlock(el: PeriodicElement): PeriodBlock {
  if (el.cat === 'lanthanide' || el.cat === 'actinide') return 'f';
  if (el.z === 2) return 's';
  if (el.group <= 2) return 's';
  if (el.group >= 13) return 'p';
  return 'd';
}

export const ENRICHED_ELEMENTS: EnrichedElement[] = PERIODIC_ELEMENTS.map((el) => {
  const rich = RICH_ELEMENT_BY_Z[el.z];
  const block = (rich?.block as PeriodBlock) || getBlock(el);
  const p = el.period <= 7 ? el.period : el.period - 2;
  const g = el.group;

  const fallbackRadius = Math.round(
    block === 's'
      ? 110 + p * 23 - g * 18
      : block === 'p'
      ? 145 + p * 12 - g * 3.5
      : block === 'd'
      ? 128 + p * 6 - (g - 3) * 1.4
      : 178 - (el.z % 15) * 1.2
  );
  const fallbackIe = Math.round(
    block === 's'
      ? 620 - p * 35 + g * 80
      : block === 'p'
      ? 720 - p * 35 + (g - 13) * 155
      : block === 'd'
      ? 700 + (g - 3) * 20
      : 580 + (el.z % 14) * 3
  );

  const ieSeries = rich?.ieSeries && rich.ieSeries.length > 0 ? rich.ieSeries : [fallbackIe];
  const ieKjMol = Math.round(ieSeries[0] || fallbackIe);
  const radiusPm = Math.max(25, Math.round(rich?.radiusPm || rich?.covalentPm || fallbackRadius));
  const eaKjMol =
    rich?.eaKjMol !== undefined
      ? rich.eaKjMol
      : el.cat === 'noble'
      ? 0
      : 35;

  return {
    ...el,
    en: rich?.en ?? el.en,
    block,
    radiusPm,
    covalentPm: rich?.covalentPm,
    vdwPm: rich?.vdwPm,
    ionicPm: rich?.ionicPm,
    ieKjMol,
    ieSeries,
    eaKjMol,
    oxStates:
      rich?.oxStates ||
      OX_STATES[el.cat] ||
      (el.group === 14 ? '-4, +2, +4' : el.group === 15 ? '-3, +3, +5' : el.group === 16 ? '-2, +4, +6' : '+3'),
    meltK: rich?.meltK ?? null,
    boilK: rich?.boilK ?? null,
    density: rich?.density,
    thermalCond: rich?.thermalCond,
    molarHeat: rich?.molarHeat,
    atomicVol: rich?.atomicVol,
    shells: rich?.shells || [],
    lattice: rich?.lattice,
    latticeAng: rich?.latticeAng,
    cpkHex: rich?.cpkHex,
    phase: rich?.phase || 'Solid',
    catLabel: rich?.catLabel || el.cat,
    appearance: rich?.appearance,
    discoveredBy: rich?.discoveredBy,
    uses: rich?.summary || `${el.name} (${el.cat}) used in inorganic & materials chemistry.`,
  };
});

// =========================================================================
// 3D MOLECULE LIBRARY (24 Core NCERT Inorganic & Organic Molecules)
// =========================================================================
export interface Atom3D {
  el: string;
  pos: [number, number, number];
  charge?: number;
}

export interface Bond3D {
  a: number;
  b: number;
  order?: 1 | 2 | 3;
}

export interface Molecule3DDef {
  id: string;
  formula: string;
  name: string;
  hybridisation: string;
  geometry: string;
  bondAngle: string;
  dipoleDebye: number;
  dipoleVec?: [number, number, number];
  bp: number; // bonding pairs around center
  lp: number; // lone pairs around center
  lonePairDirs?: Array<{ atomIdx: number; dir: [number, number, number] }>;
  atoms: Atom3D[];
  bonds: Bond3D[];
}

export const ATOM_VISUALS: Record<string, { color: string; r: number; vdw: number }> = {
  H: { color: '#f1f5f9', r: 0.27, vdw: 0.62 },
  C: { color: '#334155', r: 0.44, vdw: 0.92 },
  N: { color: '#2563eb', r: 0.42, vdw: 0.86 },
  O: { color: '#dc2626', r: 0.40, vdw: 0.84 },
  F: { color: '#22c55e', r: 0.36, vdw: 0.78 },
  Cl: { color: '#16a34a', r: 0.48, vdw: 0.98 },
  Br: { color: '#991b1b', r: 0.52, vdw: 1.04 },
  S: { color: '#eab308', r: 0.50, vdw: 1.00 },
  P: { color: '#f97316', r: 0.48, vdw: 0.98 },
  B: { color: '#ec4899', r: 0.43, vdw: 0.90 },
  Be: { color: '#65a30d', r: 0.40, vdw: 0.85 },
  Xe: { color: '#0891b2', r: 0.55, vdw: 1.10 },
};

const T = 1.05;
const tD = T / Math.sqrt(3);

export const MOLECULE_LIBRARY: Molecule3DDef[] = [
  {
    id: 'ch4',
    formula: 'CH₄',
    name: 'Methane',
    hybridisation: 'sp³',
    geometry: 'Tetrahedral',
    bondAngle: '109.5°',
    dipoleDebye: 0,
    bp: 4,
    lp: 0,
    atoms: [
      { el: 'C', pos: [0, 0, 0] },
      { el: 'H', pos: [tD, tD, tD] },
      { el: 'H', pos: [tD, -tD, -tD] },
      { el: 'H', pos: [-tD, tD, -tD] },
      { el: 'H', pos: [-tD, -tD, tD] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 0, b: 3 }, { a: 0, b: 4 }],
  },
  {
    id: 'nh3',
    formula: 'NH₃',
    name: 'Ammonia',
    hybridisation: 'sp³',
    geometry: 'Trigonal Pyramidal',
    bondAngle: '107.0°',
    dipoleDebye: 1.47,
    dipoleVec: [0, 1.4, 0],
    bp: 3,
    lp: 1,
    lonePairDirs: [{ atomIdx: 0, dir: [0, 1, 0] }],
    atoms: [
      { el: 'N', pos: [0, 0.25, 0] },
      { el: 'H', pos: [0.94, -0.32, 0] },
      { el: 'H', pos: [-0.47, -0.32, 0.81] },
      { el: 'H', pos: [-0.47, -0.32, -0.81] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 0, b: 3 }],
  },
  {
    id: 'h2o',
    formula: 'H₂O',
    name: 'Water',
    hybridisation: 'sp³',
    geometry: 'Bent / V-shape',
    bondAngle: '104.5°',
    dipoleDebye: 1.85,
    dipoleVec: [0, 1.5, 0],
    bp: 2,
    lp: 2,
    lonePairDirs: [
      { atomIdx: 0, dir: [0, 0.72, 0.69] },
      { atomIdx: 0, dir: [0, 0.72, -0.69] },
    ],
    atoms: [
      { el: 'O', pos: [0, 0.22, 0] },
      { el: 'H', pos: [0.76, -0.40, 0] },
      { el: 'H', pos: [-0.76, -0.40, 0] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }],
  },
  {
    id: 'co2',
    formula: 'CO₂',
    name: 'Carbon Dioxide',
    hybridisation: 'sp',
    geometry: 'Linear',
    bondAngle: '180°',
    dipoleDebye: 0,
    bp: 2,
    lp: 0,
    atoms: [
      { el: 'C', pos: [0, 0, 0] },
      { el: 'O', pos: [-1.18, 0, 0] },
      { el: 'O', pos: [1.18, 0, 0] },
    ],
    bonds: [{ a: 0, b: 1, order: 2 }, { a: 0, b: 2, order: 2 }],
    lonePairDirs: [
      { atomIdx: 1, dir: [-0.6, 0.8, 0] },
      { atomIdx: 1, dir: [-0.6, -0.8, 0] },
      { atomIdx: 2, dir: [0.6, 0.8, 0] },
      { atomIdx: 2, dir: [0.6, -0.8, 0] },
    ],
  },
  {
    id: 'bf3',
    formula: 'BF₃',
    name: 'Boron Trifluoride',
    hybridisation: 'sp²',
    geometry: 'Trigonal Planar',
    bondAngle: '120°',
    dipoleDebye: 0,
    bp: 3,
    lp: 0,
    atoms: [
      { el: 'B', pos: [0, 0, 0] },
      { el: 'F', pos: [0, 1.22, 0] },
      { el: 'F', pos: [1.06, -0.61, 0] },
      { el: 'F', pos: [-1.06, -0.61, 0] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 0, b: 3 }],
  },
  {
    id: 'pcl5',
    formula: 'PCl₅',
    name: 'Phosphorus Pentachloride',
    hybridisation: 'sp³d',
    geometry: 'Trigonal Bipyramidal',
    bondAngle: '90°, 120°',
    dipoleDebye: 0,
    bp: 5,
    lp: 0,
    atoms: [
      { el: 'P', pos: [0, 0, 0] },
      { el: 'Cl', pos: [0, 1.38, 0] },
      { el: 'Cl', pos: [0, -1.38, 0] },
      { el: 'Cl', pos: [1.28, 0, 0] },
      { el: 'Cl', pos: [-0.64, 0, 1.11] },
      { el: 'Cl', pos: [-0.64, 0, -1.11] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 0, b: 3 }, { a: 0, b: 4 }, { a: 0, b: 5 }],
  },
  {
    id: 'sf6',
    formula: 'SF₆',
    name: 'Sulfur Hexafluoride',
    hybridisation: 'sp³d²',
    geometry: 'Octahedral',
    bondAngle: '90°',
    dipoleDebye: 0,
    bp: 6,
    lp: 0,
    atoms: [
      { el: 'S', pos: [0, 0, 0] },
      { el: 'F', pos: [1.28, 0, 0] },
      { el: 'F', pos: [-1.28, 0, 0] },
      { el: 'F', pos: [0, 1.28, 0] },
      { el: 'F', pos: [0, -1.28, 0] },
      { el: 'F', pos: [0, 0, 1.28] },
      { el: 'F', pos: [0, 0, -1.28] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 0, b: 3 }, { a: 0, b: 4 }, { a: 0, b: 5 }, { a: 0, b: 6 }],
  },
  {
    id: 'xef4',
    formula: 'XeF₄',
    name: 'Xenon Tetrafluoride',
    hybridisation: 'sp³d²',
    geometry: 'Square Planar',
    bondAngle: '90°',
    dipoleDebye: 0,
    bp: 4,
    lp: 2,
    lonePairDirs: [
      { atomIdx: 0, dir: [0, 1, 0] },
      { atomIdx: 0, dir: [0, -1, 0] },
    ],
    atoms: [
      { el: 'Xe', pos: [0, 0, 0] },
      { el: 'F', pos: [1.25, 0, 0] },
      { el: 'F', pos: [-1.25, 0, 0] },
      { el: 'F', pos: [0, 0, 1.25] },
      { el: 'F', pos: [0, 0, -1.25] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 0, b: 3 }, { a: 0, b: 4 }],
  },
  {
    id: 'c2h4',
    formula: 'C₂H₄',
    name: 'Ethene (Ethylene)',
    hybridisation: 'sp²',
    geometry: 'Planar Alkene',
    bondAngle: '120°',
    dipoleDebye: 0,
    bp: 3,
    lp: 0,
    atoms: [
      { el: 'C', pos: [-0.67, 0, 0] },
      { el: 'C', pos: [0.67, 0, 0] },
      { el: 'H', pos: [-1.22, 0.92, 0] },
      { el: 'H', pos: [-1.22, -0.92, 0] },
      { el: 'H', pos: [1.22, 0.92, 0] },
      { el: 'H', pos: [1.22, -0.92, 0] },
    ],
    bonds: [{ a: 0, b: 1, order: 2 }, { a: 0, b: 2 }, { a: 0, b: 3 }, { a: 1, b: 4 }, { a: 1, b: 5 }],
  },
  {
    id: 'c2h2',
    formula: 'C₂H₂',
    name: 'Ethyne (Acetylene)',
    hybridisation: 'sp',
    geometry: 'Linear Alkyne',
    bondAngle: '180°',
    dipoleDebye: 0,
    bp: 2,
    lp: 0,
    atoms: [
      { el: 'C', pos: [-0.60, 0, 0] },
      { el: 'C', pos: [0.60, 0, 0] },
      { el: 'H', pos: [-1.62, 0, 0] },
      { el: 'H', pos: [1.62, 0, 0] },
    ],
    bonds: [{ a: 0, b: 1, order: 3 }, { a: 0, b: 2 }, { a: 1, b: 3 }],
  },
  {
    id: 'c2h6',
    formula: 'C₂H₆',
    name: 'Ethane (Staggered)',
    hybridisation: 'sp³',
    geometry: 'Tetrahedral C–C',
    bondAngle: '109.5°',
    dipoleDebye: 0,
    bp: 4,
    lp: 0,
    atoms: [
      { el: 'C', pos: [-0.75, 0, 0] },
      { el: 'C', pos: [0.75, 0, 0] },
      { el: 'H', pos: [-1.15, 0.94, 0] },
      { el: 'H', pos: [-1.15, -0.47, 0.81] },
      { el: 'H', pos: [-1.15, -0.47, -0.81] },
      { el: 'H', pos: [1.15, -0.94, 0] },
      { el: 'H', pos: [1.15, 0.47, 0.81] },
      { el: 'H', pos: [1.15, 0.47, -0.81] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 0, b: 3 }, { a: 0, b: 4 }, { a: 1, b: 5 }, { a: 1, b: 6 }, { a: 1, b: 7 }],
  },
  {
    id: 'benzene',
    formula: 'C₆H₆',
    name: 'Benzene',
    hybridisation: 'sp² (delocalised π)',
    geometry: 'Planar Hexagonal Aromatic',
    bondAngle: '120°',
    dipoleDebye: 0,
    bp: 3,
    lp: 0,
    atoms: [
      ...Array.from({ length: 6 }, (_, i) => {
        const th = (i * Math.PI) / 3;
        return { el: 'C', pos: [1.38 * Math.cos(th), 1.38 * Math.sin(th), 0] as [number, number, number] };
      }),
      ...Array.from({ length: 6 }, (_, i) => {
        const th = (i * Math.PI) / 3;
        return { el: 'H', pos: [2.36 * Math.cos(th), 2.36 * Math.sin(th), 0] as [number, number, number] };
      }),
    ],
    bonds: [
      { a: 0, b: 1, order: 2 }, { a: 1, b: 2, order: 1 }, { a: 2, b: 3, order: 2 },
      { a: 3, b: 4, order: 1 }, { a: 4, b: 5, order: 2 }, { a: 5, b: 0, order: 1 },
      { a: 0, b: 6 }, { a: 1, b: 7 }, { a: 2, b: 8 }, { a: 3, b: 9 }, { a: 4, b: 10 }, { a: 5, b: 11 },
    ],
  },
  {
    id: 'ethanol',
    formula: 'C₂H₅OH',
    name: 'Ethanol',
    hybridisation: 'sp³ (C & O)',
    geometry: 'Tetrahedral / Bent -OH',
    bondAngle: '109.5° / 104.5°',
    dipoleDebye: 1.69,
    dipoleVec: [1.2, 1.1, 0],
    bp: 4,
    lp: 2,
    lonePairDirs: [
      { atomIdx: 2, dir: [0.3, 0.7, 0.65] },
      { atomIdx: 2, dir: [0.3, 0.7, -0.65] },
    ],
    atoms: [
      { el: 'C', pos: [-1.15, -0.25, 0] },
      { el: 'C', pos: [0.22, 0.36, 0] },
      { el: 'O', pos: [1.22, -0.58, 0] },
      { el: 'H', pos: [2.05, -0.14, 0] },
      { el: 'H', pos: [-1.15, -1.28, 0] },
      { el: 'H', pos: [-1.68, 0.14, 0.84] },
      { el: 'H', pos: [-1.68, 0.14, -0.84] },
      { el: 'H', pos: [0.34, 1.0, 0.84] },
      { el: 'H', pos: [0.34, 1.0, -0.84] },
    ],
    bonds: [
      { a: 0, b: 1 }, { a: 1, b: 2 }, { a: 2, b: 3 },
      { a: 0, b: 4 }, { a: 0, b: 5 }, { a: 0, b: 6 },
      { a: 1, b: 7 }, { a: 1, b: 8 },
    ],
  },
  {
    id: 'acetone',
    formula: 'CH₃COCH₃',
    name: 'Propanone (Acetone)',
    hybridisation: 'sp² (C=O), sp³ (CH₃)',
    geometry: 'Trigonal Planar Carbonyl',
    bondAngle: '120° / 109.5°',
    dipoleDebye: 2.88,
    dipoleVec: [0, 1.7, 0],
    bp: 3,
    lp: 2,
    lonePairDirs: [
      { atomIdx: 1, dir: [0.7, 0.7, 0] },
      { atomIdx: 1, dir: [-0.7, 0.7, 0] },
    ],
    atoms: [
      { el: 'C', pos: [0, -0.1, 0] },
      { el: 'O', pos: [0, 1.18, 0] },
      { el: 'C', pos: [-1.28, -0.82, 0] },
      { el: 'C', pos: [1.28, -0.82, 0] },
      { el: 'H', pos: [-2.12, -0.18, 0] },
      { el: 'H', pos: [-1.32, -1.45, 0.82] },
      { el: 'H', pos: [-1.32, -1.45, -0.82] },
      { el: 'H', pos: [2.12, -0.18, 0] },
      { el: 'H', pos: [1.32, -1.45, 0.82] },
      { el: 'H', pos: [1.32, -1.45, -0.82] },
    ],
    bonds: [
      { a: 0, b: 1, order: 2 }, { a: 0, b: 2 }, { a: 0, b: 3 },
      { a: 2, b: 4 }, { a: 2, b: 5 }, { a: 2, b: 6 },
      { a: 3, b: 7 }, { a: 3, b: 8 }, { a: 3, b: 9 },
    ],
  },
  {
    id: 'acetic',
    formula: 'CH₃COOH',
    name: 'Ethanoic Acid',
    hybridisation: 'sp² (COOH), sp³ (CH₃)',
    geometry: 'Planar Carboxyl Group',
    bondAngle: '120° / 109.5°',
    dipoleDebye: 1.74,
    dipoleVec: [0.6, 1.4, 0],
    bp: 3,
    lp: 2,
    atoms: [
      { el: 'C', pos: [-1.25, -0.15, 0] },
      { el: 'C', pos: [0.18, 0.15, 0] },
      { el: 'O', pos: [0.62, 1.32, 0] },
      { el: 'O', pos: [1.05, -0.88, 0] },
      { el: 'H', pos: [1.95, -0.58, 0] },
      { el: 'H', pos: [-1.75, 0.78, 0] },
      { el: 'H', pos: [-1.45, -0.75, 0.82] },
      { el: 'H', pos: [-1.45, -0.75, -0.82] },
    ],
    bonds: [
      { a: 0, b: 1 }, { a: 1, b: 2, order: 2 }, { a: 1, b: 3 }, { a: 3, b: 4 },
      { a: 0, b: 5 }, { a: 0, b: 6 }, { a: 0, b: 7 },
    ],
  },
  {
    id: 'ch3cl',
    formula: 'CH₃Cl',
    name: 'Chloromethane',
    hybridisation: 'sp³',
    geometry: 'Tetrahedral (Polar)',
    bondAngle: '109.5°',
    dipoleDebye: 1.87,
    dipoleVec: [0, 1.5, 0],
    bp: 4,
    lp: 0,
    atoms: [
      { el: 'C', pos: [0, -0.25, 0] },
      { el: 'Cl', pos: [0, 1.38, 0] },
      { el: 'H', pos: [0.96, -0.68, 0] },
      { el: 'H', pos: [-0.48, -0.68, 0.83] },
      { el: 'H', pos: [-0.48, -0.68, -0.83] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }, { a: 0, b: 3 }, { a: 0, b: 4 }],
  },
  {
    id: 'so2',
    formula: 'SO₂',
    name: 'Sulfur Dioxide',
    hybridisation: 'sp²',
    geometry: 'Bent (Angular)',
    bondAngle: '119.5°',
    dipoleDebye: 1.62,
    dipoleVec: [0, -1.4, 0],
    bp: 2,
    lp: 1,
    lonePairDirs: [{ atomIdx: 0, dir: [0, 1, 0] }],
    atoms: [
      { el: 'S', pos: [0, 0.25, 0] },
      { el: 'O', pos: [1.14, -0.45, 0] },
      { el: 'O', pos: [-1.14, -0.45, 0] },
    ],
    bonds: [{ a: 0, b: 1, order: 2 }, { a: 0, b: 2, order: 2 }],
  },
  {
    id: 'becl2',
    formula: 'BeCl₂',
    name: 'Beryllium Chloride',
    hybridisation: 'sp',
    geometry: 'Linear',
    bondAngle: '180°',
    dipoleDebye: 0,
    bp: 2,
    lp: 0,
    atoms: [
      { el: 'Be', pos: [0, 0, 0] },
      { el: 'Cl', pos: [-1.4, 0, 0] },
      { el: 'Cl', pos: [1.4, 0, 0] },
    ],
    bonds: [{ a: 0, b: 1 }, { a: 0, b: 2 }],
  },
];

// =========================================================================
// REACTION MECHANISMS (Step-by-step curly arrow pathways)
// =========================================================================
export interface MechanismStep {
  title: string;
  equation: string;
  note: string;
  energyLevel: number; // 0..1 relative height
  isTransition?: boolean;
  reactantLabel: string;
  centerLabel: string;
  leavingLabel: string;
  arrow1FromTo: [number, number, number, number]; // x1,y1 -> x2,y2 in 480x180 viewBox
  arrow2FromTo?: [number, number, number, number];
}

export interface MechanismDef {
  id: string;
  name: string;
  rateLaw: string;
  stereochem: string;
  steps: MechanismStep[];
}

export const MECHANISM_LIBRARY: MechanismDef[] = [
  {
    id: 'sn2',
    name: 'SN2 · Nucleophilic Substitution',
    rateLaw: 'Rate = k[R-X][Nu⁻] (2nd Order)',
    stereochem: '100% Walden Inversion',
    steps: [
      {
        title: '1. Nucleophile Backside Approach',
        equation: 'HO⁻  +  H₃C—Br  (180° opposite C—Br)',
        note: 'Strong nucleophile OH⁻ attacks the δ⁺ carbon strictly from the backside to minimize steric hindrance and electron repulsion.',
        energyLevel: 0.25,
        reactantLabel: 'HO:⁻',
        centerLabel: 'CH₃ (sp³)',
        leavingLabel: 'Br',
        arrow1FromTo: [110, 95, 215, 95],
        arrow2FromTo: [265, 95, 348, 95],
      },
      {
        title: '2. Pentacoordinate Transition State [‡]',
        equation: '[HO ··· CH₃ ··· Br]‡  (sp² planar umbrella)',
        note: 'C—OH bond forms synchronously as C—Br bond breaks. All three C—H bonds flatten into a trigonal bipyramidal transition state.',
        energyLevel: 0.85,
        isTransition: true,
        reactantLabel: 'HOδ⁻···',
        centerLabel: 'C (sp²)',
        leavingLabel: '···Brδ⁻',
        arrow1FromTo: [148, 72, 225, 86],
        arrow2FromTo: [265, 86, 338, 72],
      },
      {
        title: '3. Inverted Product & Leaving Group',
        equation: 'HO—CH₃  +  :Br⁻',
        note: 'The umbrella flips 180° (Walden inversion of configuration) as bromide ion departs into solution.',
        energyLevel: 0.14,
        reactantLabel: 'HO—',
        centerLabel: 'CH₃ (inv)',
        leavingLabel: ':Br⁻',
        arrow1FromTo: [280, 95, 360, 95],
      },
    ],
  },
  {
    id: 'sn1',
    name: 'SN1 · Carbocation Pathway',
    rateLaw: 'Rate = k[(CH₃)₃C-Br] (1st Order)',
    stereochem: 'Racemisation (~50:50 d/l)',
    steps: [
      {
        title: '1. Slow C—Br Ionisation (RDS)',
        equation: '(CH₃)₃C—Br  →  (CH₃)₃C⁺  +  Br⁻',
        note: 'Rate-determining heterolytic cleavage leaves behind a stable 3° carbocation stabilized by hyperconjugation (+I effect of 3 methyls).',
        energyLevel: 0.82,
        isTransition: true,
        reactantLabel: '(CH₃)₃C',
        centerLabel: 'C—Br',
        leavingLabel: 'Brδ⁻',
        arrow1FromTo: [265, 95, 355, 85],
      },
      {
        title: '2. Planar sp² Carbocation Intermediate',
        equation: '(CH₃)₃C⁺  (Planar 120° + empty p-orbital)',
        note: 'Planar intermediate sits in an energy valley. Solvent nucleophile H₂O can attack equally from top or bottom face.',
        energyLevel: 0.45,
        reactantLabel: 'H₂O:',
        centerLabel: 'C⁺ (sp²)',
        leavingLabel: 'Br⁻',
        arrow1FromTo: [105, 70, 225, 92],
      },
      {
        title: '3. Fast Capture & Deprotonation',
        equation: '(CH₃)₃C—OH₂⁺  →  (CH₃)₃C—OH  +  H⁺',
        note: 'Yields tert-butanol (racemic mixture if chiral carbon is used).',
        energyLevel: 0.16,
        reactantLabel: '(CH₃)₃C—',
        centerLabel: 'OH',
        leavingLabel: '+ HBr',
        arrow1FromTo: [265, 95, 345, 95],
      },
    ],
  },
  {
    id: 'addition_markov',
    name: 'Alkene + HBr (Markovnikov)',
    rateLaw: 'Rate = k[Alkene][HBr]',
    stereochem: 'H attaches to C with more H (2° C⁺)',
    steps: [
      {
        title: '1. π-Bond Protonation (Markovnikov Rule)',
        equation: 'CH₃—CH=CH₂ + H—Br  →  CH₃—C⁺H—CH₃ + Br⁻',
        note: 'Alkene π electrons attack Hδ⁺ so that the more stable 2° carbocation forms instead of unstable 1° carbocation.',
        energyLevel: 0.78,
        isTransition: true,
        reactantLabel: 'CH₃—CH=CH₂',
        centerLabel: 'H—Br',
        leavingLabel: '2° C⁺',
        arrow1FromTo: [130, 82, 232, 92],
        arrow2FromTo: [265, 92, 348, 82],
      },
      {
        title: '2. Bromide Attack on 2° Carbocation',
        equation: 'CH₃—C⁺H—CH₃  +  :Br⁻  →  CH₃—CH(Br)—CH₃',
        note: 'Major product: 2-bromopropane. (With peroxide ROOR, free-radical mechanism flips regioselectivity to 1-bromopropane!).',
        energyLevel: 0.15,
        reactantLabel: '2° C⁺',
        centerLabel: ':Br⁻',
        leavingLabel: '2-Bromo',
        arrow1FromTo: [248, 80, 145, 95],
      },
    ],
  },
  {
    id: 'addition_antimarkov',
    name: 'Alkene + HBr / Peroxide (Anti-Markovnikov)',
    rateLaw: 'Free Radical Chain (Kharasch Effect)',
    stereochem: 'Br attaches to less substituted C',
    steps: [
      {
        title: '1. Peroxide Initiation & Br• Radical',
        equation: 'RO—OR → 2 RO•  ;  RO• + HBr → ROH + Br•',
        note: 'Homolytic cleavage creates electrophilic bromine radical Br• (only observed with HBr, not HCl/HI).',
        energyLevel: 0.65,
        isTransition: true,
        reactantLabel: 'RO•',
        centerLabel: 'H—Br',
        leavingLabel: 'Br•',
        arrow1FromTo: [115, 90, 225, 90],
      },
      {
        title: '2. Addition Forming More Stable 2° Radical',
        equation: 'CH₃—CH=CH₂ + Br• → CH₃—C•H—CH₂Br',
        note: 'Br• adds to terminal CH₂ so the unpaired electron resides on the secondary carbon (more stable 2° radical).',
        energyLevel: 0.18,
        reactantLabel: '2° C•',
        centerLabel: 'CH₂Br',
        leavingLabel: '1-Bromo',
        arrow1FromTo: [140, 86, 250, 94],
      },
    ],
  },
  {
    id: 'e2',
    name: 'E2 · Bimolecular Elimination',
    rateLaw: 'Rate = k[R-X][Base⁻] (Saytzeff Rule)',
    stereochem: 'Anti-periplanar H and X',
    steps: [
      {
        title: '1. Concerted Proton Abstraction & π Formation',
        equation: 'B:⁻ + H—CH₂—CH₂—Br → BH + CH₂=CH₂ + Br⁻',
        note: 'Strong base pulls β-H while C—H electrons collapse to form C=C double bond and kick out Br⁻ in one step.',
        energyLevel: 0.80,
        isTransition: true,
        reactantLabel: 'B:⁻',
        centerLabel: 'β-H···C=C',
        leavingLabel: 'Br⁻',
        arrow1FromTo: [108, 92, 198, 92],
        arrow2FromTo: [265, 92, 355, 92],
      },
      {
        title: '2. More Substituted Alkene (Saytzeff)',
        equation: 'Major product = more substituted alkene',
        note: 'More alkyl groups stabilize the sp² alkene carbons via hyperconjugation.',
        energyLevel: 0.16,
        reactantLabel: 'BH',
        centerLabel: 'C=C',
        leavingLabel: '+ Br⁻',
        arrow1FromTo: [220, 92, 320, 92],
      },
    ],
  },
  {
    id: 'eas',
    name: 'Benzene EAS · Nitration',
    rateLaw: 'Rate = k[C₆H₆][NO₂⁺]',
    stereochem: 'Aromaticity Restored',
    steps: [
      {
        title: '1. Nitronium Attack → Arenium σ-Complex',
        equation: 'C₆H₆ + NO₂⁺ → [C₆H₆—NO₂]⁺ (slow, RDS)',
        note: 'Benzene π electrons attack NO₂⁺ forming a resonance-stabilized arenium carbocation.',
        energyLevel: 0.84,
        isTransition: true,
        reactantLabel: 'Benzene π',
        centerLabel: 'NO₂⁺',
        leavingLabel: 'σ-Complex',
        arrow1FromTo: [120, 88, 228, 92],
      },
      {
        title: '2. Fast Deprotonation Restores Aromaticity',
        equation: '[C₆H₆—NO₂]⁺ + HSO₄⁻ → C₆H₅NO₂ + H₂SO₄',
        note: 'Removal of H⁺ restores the low-energy 6π aromatic ring in Nitrobenzene.',
        energyLevel: 0.12,
        reactantLabel: 'HSO₄⁻',
        centerLabel: 'Nitrobenzene',
        leavingLabel: '+ H₂SO₄',
        arrow1FromTo: [240, 88, 348, 92],
      },
    ],
  },
];

// =========================================================================
// IUPAC NOMENCLATURE & FUNCTIONAL GROUPS
// =========================================================================
export interface IupacQuestion {
  id: string;
  formula: string;
  iupac: string;
  aliases: string[];
  chainLen: number;
  funcGroup: string;
  hint: string;
  nodes: Array<{ x: number; y: number; label: string; num?: number }>;
  edges: Array<[number, number, 1 | 2 | 3]>;
}

export const IUPAC_CHALLENGES: IupacQuestion[] = [
  {
    id: 'but2ol',
    formula: 'CH₃-CH(OH)-CH₂-CH₃',
    iupac: 'butan-2-ol',
    aliases: ['2-butanol', 'butan-2-ol'],
    chainLen: 4,
    funcGroup: 'Alcohol (-OH)',
    hint: 'Longest chain = 4 carbons (but-). Number from left so -OH gets locant 2.',
    nodes: [
      { x: 50, y: 95, label: 'CH₃', num: 1 },
      { x: 130, y: 65, label: 'CH', num: 2 },
      { x: 130, y: 120, label: 'OH' },
      { x: 210, y: 95, label: 'CH₂', num: 3 },
      { x: 290, y: 65, label: 'CH₃', num: 4 },
    ],
    edges: [[0, 1, 1], [1, 2, 1], [1, 3, 1], [3, 4, 1]],
  },
  {
    id: '2methylpropanoic',
    formula: 'CH₃-CH(CH₃)-COOH',
    iupac: '2-methylpropanoic acid',
    aliases: ['2-methylpropanoic acid', '2-methyl propanoic acid'],
    chainLen: 3,
    funcGroup: 'Carboxylic Acid (-COOH)',
    hint: '-COOH carbon is always C1. Longest chain is 3 carbons (propanoic acid), methyl at C2.',
    nodes: [
      { x: 60, y: 80, label: 'CH₃', num: 3 },
      { x: 145, y: 80, label: 'CH', num: 2 },
      { x: 145, y: 135, label: 'CH₃' },
      { x: 235, y: 80, label: 'C', num: 1 },
      { x: 235, y: 30, label: 'O' },
      { x: 310, y: 95, label: 'OH' },
    ],
    edges: [[0, 1, 1], [1, 2, 1], [1, 3, 1], [3, 4, 2], [3, 5, 1]],
  },
  {
    id: 'pent2ene',
    formula: 'CH₃-CH=CH-CH₂-CH₃',
    iupac: 'pent-2-ene',
    aliases: ['pent-2-ene', '2-pentene'],
    chainLen: 5,
    funcGroup: 'Alkene (C=C)',
    hint: '5-carbon chain (pent-); double bond begins at C2 when numbered from left.',
    nodes: [
      { x: 40, y: 90, label: 'CH₃', num: 1 },
      { x: 110, y: 65, label: 'CH', num: 2 },
      { x: 185, y: 65, label: 'CH', num: 3 },
      { x: 255, y: 90, label: 'CH₂', num: 4 },
      { x: 325, y: 65, label: 'CH₃', num: 5 },
    ],
    edges: [[0, 1, 1], [1, 2, 2], [2, 3, 1], [3, 4, 1]],
  },
  {
    id: 'propanone',
    formula: 'CH₃-CO-CH₃',
    iupac: 'propanone',
    aliases: ['propanone', 'propan-2-one', 'acetone'],
    chainLen: 3,
    funcGroup: 'Ketone (-CO-)',
    hint: '3-carbon chain with carbonyl oxygen at C2.',
    nodes: [
      { x: 75, y: 105, label: 'CH₃', num: 1 },
      { x: 175, y: 85, label: 'C', num: 2 },
      { x: 175, y: 30, label: 'O' },
      { x: 275, y: 105, label: 'CH₃', num: 3 },
    ],
    edges: [[0, 1, 1], [1, 2, 2], [1, 3, 1]],
  },
  {
    id: '2chlorobutane',
    formula: 'CH₃-CH(Cl)-CH₂-CH₃',
    iupac: '2-chlorobutane',
    aliases: ['2-chlorobutane'],
    chainLen: 4,
    funcGroup: 'Haloalkane (-Cl)',
    hint: '4 carbons (butane), chloro substituent receives lowest locant 2.',
    nodes: [
      { x: 50, y: 80, label: 'CH₃', num: 1 },
      { x: 135, y: 80, label: 'CH', num: 2 },
      { x: 135, y: 132, label: 'Cl' },
      { x: 220, y: 80, label: 'CH₂', num: 3 },
      { x: 305, y: 80, label: 'CH₃', num: 4 },
    ],
    edges: [[0, 1, 1], [1, 2, 1], [1, 3, 1], [3, 4, 1]],
  },
  {
    id: 'ethanal',
    formula: 'CH₃-CHO',
    iupac: 'ethanal',
    aliases: ['ethanal', 'acetaldehyde'],
    chainLen: 2,
    funcGroup: 'Aldehyde (-CHO)',
    hint: '2 carbons + terminal aldehyde suffix -al.',
    nodes: [
      { x: 90, y: 90, label: 'CH₃', num: 2 },
      { x: 190, y: 90, label: 'C', num: 1 },
      { x: 190, y: 35, label: 'O' },
      { x: 275, y: 100, label: 'H' },
    ],
    edges: [[0, 1, 1], [1, 2, 2], [1, 3, 1]],
  },
  {
    id: 'but1yne',
    formula: 'HC≡C-CH₂-CH₃',
    iupac: 'but-1-yne',
    aliases: ['but-1-yne', '1-butyne'],
    chainLen: 4,
    funcGroup: 'Alkyne (C≡C)',
    hint: '4 carbons with triple bond at terminal C1.',
    nodes: [
      { x: 55, y: 85, label: 'CH', num: 1 },
      { x: 145, y: 85, label: 'C', num: 2 },
      { x: 230, y: 85, label: 'CH₂', num: 3 },
      { x: 315, y: 85, label: 'CH₃', num: 4 },
    ],
    edges: [[0, 1, 3], [1, 2, 1], [2, 3, 1]],
  },
];

export const FUNCTIONAL_PRIORITY = [
  { group: 'Carboxylic Acid', formula: '-COOH', prefix: 'carboxy-', suffix: '-oic acid' },
  { group: 'Ester', formula: '-COOR', prefix: 'alkoxycarbonyl-', suffix: '-oate' },
  { group: 'Aldehyde', formula: '-CHO', prefix: 'formyl- / oxo-', suffix: '-al' },
  { group: 'Ketone', formula: '>C=O', prefix: 'oxo-', suffix: '-one' },
  { group: 'Alcohol', formula: '-OH', prefix: 'hydroxy-', suffix: '-ol' },
  { group: 'Amine', formula: '-NH₂', prefix: 'amino-', suffix: '-amine' },
  { group: 'Alkene / Alkyne', formula: 'C=C / C≡C', prefix: '—', suffix: '-ene / -yne' },
  { group: 'Haloalkane', formula: '-F, -Cl, -Br, -I', prefix: 'halo-', suffix: '—' },
];

export const ORGANIC_VIVA: Record<'builder' | 'periodic' | 'molecules' | 'mechanisms' | 'nomenclature', LabVivaItem[]> = {
  builder: [
    {
      q: 'Why does carbon always form 4 covalent bonds (tetravalency) in stable organic compounds?',
      a: 'Carbon has 4 valence electrons (2s²2p²). Sharing 4 electrons fills its octet without creating high-charge C⁴⁺ or C⁴⁻ ions — violating C=4 causes a ValencyError.',
    },
    {
      q: 'In CH₂=CH—C≡CH, why does the double bond get position 1 (But-1-en-3-yne) instead of the triple bond?',
      a: 'When numbering from either end gives identical locant sets (1,3), IUPAC priority gives the lower locant to the alkene (double bond) before the alkyne.',
    },
    {
      q: 'When does a 2D flat carbon drawing truly require a 3D spatial view?',
      a: 'Whenever a molecule has sp³ tetrahedral centers (109.5° out of plane), a chiral carbon with 4 distinct groups, lone-pair repulsion, or 3D ring puckering (cyclohexane chair).',
    },
  ],
  periodic: [
    {
      q: 'Why is the first Ionisation Enthalpy of Nitrogen (N) higher than Oxygen (O)?',
      a: 'Nitrogen has a half-filled stable 2p³ configuration, whereas removing one electron from Oxygen (2p⁴) relieves inter-electronic repulsion and leaves a stable 2p³ core.',
    },
    {
      q: 'Why does Chlorine have a more negative Electron Gain Enthalpy than Fluorine?',
      a: 'Fluorine’s tiny 2p subshell experiences strong electron-electron repulsion compared to Chlorine’s larger 3p subshell.',
    },
    {
      q: 'What is the Diagonal Relationship in the Periodic Table?',
      a: 'Pairs like Li–Mg, Be–Al, and B–Si share similar charge-to-radius ratios (polarising power) and thus exhibit closely matching chemical properties.',
    },
  ],
  molecules: [
    {
      q: 'Why is the bond angle in H₂O (104.5°) smaller than NH₃ (107°) and CH₄ (109.5°)?',
      a: 'By VSEPR theory, lp–lp > lp–bp > bp–bp repulsion. Water has two lone pairs compressing the H–O–H bond angle more strongly than Ammonia’s one lone pair.',
    },
    {
      q: 'Why does CO₂ have zero dipole moment even though C=O bonds are polar?',
      a: 'CO₂ is linear (180° sp), so the two equal and opposite C=O bond dipoles cancel completely by vector addition.',
    },
    {
      q: 'Why are axial bonds in PCl₅ longer than equatorial bonds?',
      a: 'Axial P–Cl bonds suffer 3 lp/bp repulsions at 90° from the equatorial bonds, whereas equatorial bonds suffer only 2 at 90°.',
    },
  ],
  mechanisms: [
    {
      q: 'Why does SN2 give 100% inversion whereas SN1 yields racemisation?',
      a: 'SN2 is a single concerted backside attack (180° opposite leaving group). SN1 proceeds via a flat sp² carbocation attacked equally from both faces.',
    },
    {
      q: 'What is the Kharasch (Peroxide) Effect in HBr addition to unsymmetrical alkenes?',
      a: 'In presence of peroxides (ROOR), HBr adds via a free-radical chain where Br• attacks first to generate the more stable carbocation radical (Anti-Markovnikov).',
    },
  ],
  nomenclature: [
    {
      q: 'What is the Lowest Sum Rule vs Lowest Locant Rule in IUPAC?',
      a: 'Compare locant sets position by position at the first point of difference; the set with the lower number at that position wins (e.g. -COOH is always C1).',
    },
    {
      q: 'Which has higher IUPAC priority: -OH or -CHO?',
      a: 'Aldehyde (-CHO) takes principal suffix (-al), while -OH becomes the prefix hydroxy-.',
    },
  ],
};
