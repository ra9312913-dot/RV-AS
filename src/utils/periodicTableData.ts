// Compact 118-element IUPAC Periodic Table, Formula Parser, & Exact Algebraic Equation Balancer

export type ElementCategory =
  | 'nonmetal'
  | 'noble'
  | 'alkali'
  | 'alkaline'
  | 'metalloid'
  | 'halogen'
  | 'transition'
  | 'post-transition'
  | 'lanthanide'
  | 'actinide';

export interface PeriodicElement {
  z: number;
  sym: string;
  name: string;
  mass: number;
  group: number; // 1..18 (f-block mapped onto cols 3..17 rows 9..10)
  period: number; // 1..7 (8 = lanthanides display row, 9 = actinides display row)
  cat: ElementCategory;
  config: string;
  en?: number;
}

// Tuple format keeps bundle tiny while preserving full 118-element precision
// [Z, sym, name, mass, row, col, cat, electronConfig, electronegativity]
type ElTuple = [number, string, string, number, number, number, ElementCategory, string, number?];

const RAW_ELEMENTS: ElTuple[] = [
  [1, 'H', 'Hydrogen', 1.008, 1, 1, 'nonmetal', '1s¹', 2.2],
  [2, 'He', 'Helium', 4.0026, 1, 18, 'noble', '1s²'],
  [3, 'Li', 'Lithium', 6.94, 2, 1, 'alkali', '[He] 2s¹', 0.98],
  [4, 'Be', 'Beryllium', 9.0122, 2, 2, 'alkaline', '[He] 2s²', 1.57],
  [5, 'B', 'Boron', 10.81, 2, 13, 'metalloid', '[He] 2s² 2p¹', 2.04],
  [6, 'C', 'Carbon', 12.011, 2, 14, 'nonmetal', '[He] 2s² 2p²', 2.55],
  [7, 'N', 'Nitrogen', 14.007, 2, 15, 'nonmetal', '[He] 2s² 2p³', 3.04],
  [8, 'O', 'Oxygen', 15.999, 2, 16, 'nonmetal', '[He] 2s² 2p⁴', 3.44],
  [9, 'F', 'Fluorine', 18.998, 2, 17, 'halogen', '[He] 2s² 2p⁵', 3.98],
  [10, 'Ne', 'Neon', 20.18, 2, 18, 'noble', '[He] 2s² 2p⁶'],
  [11, 'Na', 'Sodium', 22.99, 3, 1, 'alkali', '[Ne] 3s¹', 0.93],
  [12, 'Mg', 'Magnesium', 24.305, 3, 2, 'alkaline', '[Ne] 3s²', 1.31],
  [13, 'Al', 'Aluminium', 26.982, 3, 13, 'post-transition', '[Ne] 3s² 3p¹', 1.61],
  [14, 'Si', 'Silicon', 28.085, 3, 14, 'metalloid', '[Ne] 3s² 3p²', 1.9],
  [15, 'P', 'Phosphorus', 30.974, 3, 15, 'nonmetal', '[Ne] 3s² 3p³', 2.19],
  [16, 'S', 'Sulfur', 32.06, 3, 16, 'nonmetal', '[Ne] 3s² 3p⁴', 2.58],
  [17, 'Cl', 'Chlorine', 35.45, 3, 17, 'halogen', '[Ne] 3s² 3p⁵', 3.16],
  [18, 'Ar', 'Argon', 39.948, 3, 18, 'noble', '[Ne] 3s² 3p⁶'],
  [19, 'K', 'Potassium', 39.098, 4, 1, 'alkali', '[Ar] 4s¹', 0.82],
  [20, 'Ca', 'Calcium', 40.078, 4, 2, 'alkaline', '[Ar] 4s²', 1.0],
  [21, 'Sc', 'Scandium', 44.956, 4, 3, 'transition', '[Ar] 3d¹ 4s²', 1.36],
  [22, 'Ti', 'Titanium', 47.867, 4, 4, 'transition', '[Ar] 3d² 4s²', 1.54],
  [23, 'V', 'Vanadium', 50.942, 4, 5, 'transition', '[Ar] 3d³ 4s²', 1.63],
  [24, 'Cr', 'Chromium', 51.996, 4, 6, 'transition', '[Ar] 3d⁵ 4s¹', 1.66],
  [25, 'Mn', 'Manganese', 54.938, 4, 7, 'transition', '[Ar] 3d⁵ 4s²', 1.55],
  [26, 'Fe', 'Iron', 55.845, 4, 8, 'transition', '[Ar] 3d⁶ 4s²', 1.83],
  [27, 'Co', 'Cobalt', 58.933, 4, 9, 'transition', '[Ar] 3d⁷ 4s²', 1.88],
  [28, 'Ni', 'Nickel', 58.693, 4, 10, 'transition', '[Ar] 3d⁸ 4s²', 1.91],
  [29, 'Cu', 'Copper', 63.546, 4, 11, 'transition', '[Ar] 3d¹⁰ 4s¹', 1.9],
  [30, 'Zn', 'Zinc', 65.38, 4, 12, 'transition', '[Ar] 3d¹⁰ 4s²', 1.65],
  [31, 'Ga', 'Gallium', 69.723, 4, 13, 'post-transition', '[Ar] 3d¹⁰ 4s² 4p¹', 1.81],
  [32, 'Ge', 'Germanium', 72.63, 4, 14, 'metalloid', '[Ar] 3d¹⁰ 4s² 4p²', 2.01],
  [33, 'As', 'Arsenic', 74.922, 4, 15, 'metalloid', '[Ar] 3d¹⁰ 4s² 4p³', 2.18],
  [34, 'Se', 'Selenium', 78.971, 4, 16, 'nonmetal', '[Ar] 3d¹⁰ 4s² 4p⁴', 2.55],
  [35, 'Br', 'Bromine', 79.904, 4, 17, 'halogen', '[Ar] 3d¹⁰ 4s² 4p⁵', 2.96],
  [36, 'Kr', 'Krypton', 83.798, 4, 18, 'noble', '[Ar] 3d¹⁰ 4s² 4p⁶', 3.0],
  [37, 'Rb', 'Rubidium', 85.468, 5, 1, 'alkali', '[Kr] 5s¹', 0.82],
  [38, 'Sr', 'Strontium', 87.62, 5, 2, 'alkaline', '[Kr] 5s²', 0.95],
  [39, 'Y', 'Yttrium', 88.906, 5, 3, 'transition', '[Kr] 4d¹ 5s²', 1.22],
  [40, 'Zr', 'Zirconium', 91.224, 5, 4, 'transition', '[Kr] 4d² 5s²', 1.33],
  [41, 'Nb', 'Niobium', 92.906, 5, 5, 'transition', '[Kr] 4d⁴ 5s¹', 1.6],
  [42, 'Mo', 'Molybdenum', 95.95, 5, 6, 'transition', '[Kr] 4d⁵ 5s¹', 2.16],
  [43, 'Tc', 'Technetium', 98.0, 5, 7, 'transition', '[Kr] 4d⁵ 5s²', 1.9],
  [44, 'Ru', 'Ruthenium', 101.07, 5, 8, 'transition', '[Kr] 4d⁷ 5s¹', 2.2],
  [45, 'Rh', 'Rhodium', 102.91, 5, 9, 'transition', '[Kr] 4d⁸ 5s¹', 2.28],
  [46, 'Pd', 'Palladium', 106.42, 5, 10, 'transition', '[Kr] 4d¹⁰', 2.2],
  [47, 'Ag', 'Silver', 107.87, 5, 11, 'transition', '[Kr] 4d¹⁰ 5s¹', 1.93],
  [48, 'Cd', 'Cadmium', 112.41, 5, 12, 'transition', '[Kr] 4d¹⁰ 5s²', 1.69],
  [49, 'In', 'Indium', 114.82, 5, 13, 'post-transition', '[Kr] 4d¹⁰ 5s² 5p¹', 1.78],
  [50, 'Sn', 'Tin', 118.71, 5, 14, 'post-transition', '[Kr] 4d¹⁰ 5s² 5p²', 1.96],
  [51, 'Sb', 'Antimony', 121.76, 5, 15, 'metalloid', '[Kr] 4d¹⁰ 5s² 5p³', 2.05],
  [52, 'Te', 'Tellurium', 127.6, 5, 16, 'metalloid', '[Kr] 4d¹⁰ 5s² 5p⁴', 2.1],
  [53, 'I', 'Iodine', 126.9, 5, 17, 'halogen', '[Kr] 4d¹⁰ 5s² 5p⁵', 2.66],
  [54, 'Xe', 'Xenon', 131.29, 5, 18, 'noble', '[Kr] 4d¹⁰ 5s² 5p⁶', 2.6],
  [55, 'Cs', 'Cesium', 132.91, 6, 1, 'alkali', '[Xe] 6s¹', 0.79],
  [56, 'Ba', 'Barium', 137.33, 6, 2, 'alkaline', '[Xe] 6s²', 0.89],
  [57, 'La', 'Lanthanum', 138.91, 8, 4, 'lanthanide', '[Xe] 5d¹ 6s²', 1.1],
  [58, 'Ce', 'Cerium', 140.12, 8, 5, 'lanthanide', '[Xe] 4f¹ 5d¹ 6s²', 1.12],
  [59, 'Pr', 'Praseodymium', 140.91, 8, 6, 'lanthanide', '[Xe] 4f³ 6s²', 1.13],
  [60, 'Nd', 'Neodymium', 144.24, 8, 7, 'lanthanide', '[Xe] 4f⁴ 6s²', 1.14],
  [61, 'Pm', 'Promethium', 145.0, 8, 8, 'lanthanide', '[Xe] 4f⁵ 6s²', 1.13],
  [62, 'Sm', 'Samarium', 150.36, 8, 9, 'lanthanide', '[Xe] 4f⁶ 6s²', 1.17],
  [63, 'Eu', 'Europium', 151.96, 8, 10, 'lanthanide', '[Xe] 4f⁷ 6s²', 1.2],
  [64, 'Gd', 'Gadolinium', 157.25, 8, 11, 'lanthanide', '[Xe] 4f⁷ 5d¹ 6s²', 1.2],
  [65, 'Tb', 'Terbium', 158.93, 8, 12, 'lanthanide', '[Xe] 4f⁹ 6s²', 1.2],
  [66, 'Dy', 'Dysprosium', 162.5, 8, 13, 'lanthanide', '[Xe] 4f¹⁰ 6s²', 1.22],
  [67, 'Ho', 'Holmium', 164.93, 8, 14, 'lanthanide', '[Xe] 4f¹¹ 6s²', 1.23],
  [68, 'Er', 'Erbium', 167.26, 8, 15, 'lanthanide', '[Xe] 4f¹² 6s²', 1.24],
  [69, 'Tm', 'Thulium', 168.93, 8, 16, 'lanthanide', '[Xe] 4f¹³ 6s²', 1.25],
  [70, 'Yb', 'Ytterbium', 173.05, 8, 17, 'lanthanide', '[Xe] 4f¹⁴ 6s²', 1.1],
  [71, 'Lu', 'Lutetium', 174.97, 8, 18, 'lanthanide', '[Xe] 4f¹⁴ 5d¹ 6s²', 1.27],
  [72, 'Hf', 'Hafnium', 178.49, 6, 4, 'transition', '[Xe] 4f¹⁴ 5d² 6s²', 1.3],
  [73, 'Ta', 'Tantalum', 180.95, 6, 5, 'transition', '[Xe] 4f¹⁴ 5d³ 6s²', 1.5],
  [74, 'W', 'Tungsten', 183.84, 6, 6, 'transition', '[Xe] 4f¹⁴ 5d⁴ 6s²', 2.36],
  [75, 'Re', 'Rhenium', 186.21, 6, 7, 'transition', '[Xe] 4f¹⁴ 5d⁵ 6s²', 1.9],
  [76, 'Os', 'Osmium', 190.23, 6, 8, 'transition', '[Xe] 4f¹⁴ 5d⁶ 6s²', 2.2],
  [77, 'Ir', 'Iridium', 192.22, 6, 9, 'transition', '[Xe] 4f¹⁴ 5d⁷ 6s²', 2.2],
  [78, 'Pt', 'Platinum', 195.08, 6, 10, 'transition', '[Xe] 4f¹⁴ 5d⁹ 6s¹', 2.28],
  [79, 'Au', 'Gold', 196.97, 6, 11, 'transition', '[Xe] 4f¹⁴ 5d¹⁰ 6s¹', 2.54],
  [80, 'Hg', 'Mercury', 200.59, 6, 12, 'transition', '[Xe] 4f¹⁴ 5d¹⁰ 6s²', 2.0],
  [81, 'Tl', 'Thallium', 204.38, 6, 13, 'post-transition', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p¹', 1.62],
  [82, 'Pb', 'Lead', 207.2, 6, 14, 'post-transition', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²', 2.33],
  [83, 'Bi', 'Bismuth', 208.98, 6, 15, 'post-transition', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p³', 2.02],
  [84, 'Po', 'Polonium', 209.0, 6, 16, 'metalloid', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁴', 2.0],
  [85, 'At', 'Astatine', 210.0, 6, 17, 'halogen', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁵', 2.2],
  [86, 'Rn', 'Radon', 222.0, 6, 18, 'noble', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁶'],
  [87, 'Fr', 'Francium', 223.0, 7, 1, 'alkali', '[Rn] 7s¹', 0.7],
  [88, 'Ra', 'Radium', 226.0, 7, 2, 'alkaline', '[Rn] 7s²', 0.9],
  [89, 'Ac', 'Actinium', 227.0, 9, 4, 'actinide', '[Rn] 6d¹ 7s²', 1.1],
  [90, 'Th', 'Thorium', 232.04, 9, 5, 'actinide', '[Rn] 6d² 7s²', 1.3],
  [91, 'Pa', 'Protactinium', 231.04, 9, 6, 'actinide', '[Rn] 5f² 6d¹ 7s²', 1.5],
  [92, 'U', 'Uranium', 238.03, 9, 7, 'actinide', '[Rn] 5f³ 6d¹ 7s²', 1.38],
  [93, 'Np', 'Neptunium', 237.0, 9, 8, 'actinide', '[Rn] 5f⁴ 6d¹ 7s²', 1.36],
  [94, 'Pu', 'Plutonium', 244.0, 9, 9, 'actinide', '[Rn] 5f⁶ 7s²', 1.28],
  [95, 'Am', 'Americium', 243.0, 9, 10, 'actinide', '[Rn] 5f⁷ 7s²', 1.3],
  [96, 'Cm', 'Curium', 247.0, 9, 11, 'actinide', '[Rn] 5f⁷ 6d¹ 7s²', 1.3],
  [97, 'Bk', 'Berkelium', 247.0, 9, 12, 'actinide', '[Rn] 5f⁹ 7s²', 1.3],
  [98, 'Cf', 'Californium', 251.0, 9, 13, 'actinide', '[Rn] 5f¹⁰ 7s²', 1.3],
  [99, 'Es', 'Einsteinium', 252.0, 9, 14, 'actinide', '[Rn] 5f¹¹ 7s²', 1.3],
  [100, 'Fm', 'Fermium', 257.0, 9, 15, 'actinide', '[Rn] 5f¹² 7s²', 1.3],
  [101, 'Md', 'Mendelevium', 258.0, 9, 16, 'actinide', '[Rn] 5f¹³ 7s²', 1.3],
  [102, 'No', 'Nobelium', 259.0, 9, 17, 'actinide', '[Rn] 5f¹⁴ 7s²', 1.3],
  [103, 'Lr', 'Lawrencium', 266.0, 9, 18, 'actinide', '[Rn] 5f¹⁴ 7s² 7p¹', 1.3],
  [104, 'Rf', 'Rutherfordium', 267.0, 7, 4, 'transition', '[Rn] 5f¹⁴ 6d² 7s²'],
  [105, 'Db', 'Dubnium', 268.0, 7, 5, 'transition', '[Rn] 5f¹⁴ 6d³ 7s²'],
  [106, 'Sg', 'Seaborgium', 269.0, 7, 6, 'transition', '[Rn] 5f¹⁴ 6d⁴ 7s²'],
  [107, 'Bh', 'Bohrium', 270.0, 7, 7, 'transition', '[Rn] 5f¹⁴ 6d⁵ 7s²'],
  [108, 'Hs', 'Hassium', 277.0, 7, 8, 'transition', '[Rn] 5f¹⁴ 6d⁶ 7s²'],
  [109, 'Mt', 'Meitnerium', 278.0, 7, 9, 'transition', '[Rn] 5f¹⁴ 6d⁷ 7s²'],
  [110, 'Ds', 'Darmstadtium', 281.0, 7, 10, 'transition', '[Rn] 5f¹⁴ 6d⁸ 7s²'],
  [111, 'Rg', 'Roentgenium', 282.0, 7, 11, 'transition', '[Rn] 5f¹⁴ 6d⁹ 7s²'],
  [112, 'Cn', 'Copernicium', 285.0, 7, 12, 'transition', '[Rn] 5f¹⁴ 6d¹⁰ 7s²'],
  [113, 'Nh', 'Nihonium', 286.0, 7, 13, 'post-transition', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p¹'],
  [114, 'Fl', 'Flerovium', 289.0, 7, 14, 'post-transition', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p²'],
  [115, 'Mc', 'Moscovium', 290.0, 7, 15, 'post-transition', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p³'],
  [116, 'Lv', 'Livermorium', 293.0, 7, 16, 'post-transition', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁴'],
  [117, 'Ts', 'Tennessine', 294.0, 7, 17, 'halogen', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁵'],
  [118, 'Og', 'Oganesson', 294.0, 7, 18, 'noble', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁶'],
];

export const PERIODIC_ELEMENTS: PeriodicElement[] = RAW_ELEMENTS.map((t) => ({
  z: t[0],
  sym: t[1],
  name: t[2],
  mass: t[3],
  period: t[4],
  group: t[5],
  cat: t[6],
  config: t[7],
  en: t[8],
}));

export const ELEMENT_BY_SYMBOL: Record<string, PeriodicElement> = PERIODIC_ELEMENTS.reduce(
  (acc, el) => {
    acc[el.sym] = el;
    return acc;
  },
  {} as Record<string, PeriodicElement>
);

export const CATEGORY_COLORS: Record<ElementCategory, { bg: string; label: string }> = {
  alkali: { bg: '#fecaca', label: 'Alkali Metals' },
  alkaline: { bg: '#fed7aa', label: 'Alkaline Earth' },
  transition: { bg: '#e2e8f0', label: 'Transition Metals' },
  'post-transition': { bg: '#cbd5e1', label: 'Post-Transition' },
  metalloid: { bg: '#d9f99d', label: 'Metalloids' },
  nonmetal: { bg: '#bae6fd', label: 'Reactive Nonmetals' },
  halogen: { bg: '#fef08a', label: 'Halogens' },
  noble: { bg: '#ddd6fe', label: 'Noble Gases' },
  lanthanide: { bg: '#fbcfe8', label: 'Lanthanides' },
  actinide: { bg: '#fde68a', label: 'Actinides' },
};

// Parse single chemical group (supports nested parentheses & brackets, e.g. Fe2(SO4)3 or [Cu(NH3)4]SO4)
function parseSimpleGroup(formula: string): Record<string, number> {
  const clean = formula.replace(/\[/g, '(').replace(/\]/g, ')').trim();
  const stack: Array<Record<string, number>> = [{}];
  let i = 0;

  while (i < clean.length) {
    const ch = clean[i];
    if (ch === '(') {
      stack.push({});
      i++;
    } else if (ch === ')') {
      i++;
      let numStr = '';
      while (i < clean.length && /\d/.test(clean[i])) {
        numStr += clean[i];
        i++;
      }
      const mult = numStr ? parseInt(numStr, 10) : 1;
      const top = stack.pop();
      if (!top || stack.length === 0) throw new Error('Unbalanced parentheses');
      const target = stack[stack.length - 1];
      for (const [el, cnt] of Object.entries(top)) {
        target[el] = (target[el] || 0) + cnt * mult;
      }
    } else if (/[A-Z]/.test(ch)) {
      let sym = ch;
      i++;
      while (i < clean.length && /[a-z]/.test(clean[i])) {
        sym += clean[i];
        i++;
      }
      if (!ELEMENT_BY_SYMBOL[sym]) {
        throw new Error(`Unknown element "${sym}"`);
      }
      let numStr = '';
      while (i < clean.length && /\d/.test(clean[i])) {
        numStr += clean[i];
        i++;
      }
      const cnt = numStr ? parseInt(numStr, 10) : 1;
      const target = stack[stack.length - 1];
      target[sym] = (target[sym] || 0) + cnt;
    } else if (/\s/.test(ch)) {
      i++;
    } else {
      throw new Error(`Unexpected symbol "${ch}"`);
    }
  }

  if (stack.length !== 1) throw new Error('Unbalanced parentheses');
  return stack[0];
}

// Supports hydrate dot notation like CuSO4.5H2O or FeSO4.(NH4)2SO4.6H2O
export function parseChemicalFormula(raw: string): {
  counts: Record<string, number>;
  molarMass: number;
  breakdown: Array<{ sym: string; name: string; count: number; mass: number; percent: number }>;
} {
  const parts = raw
    .trim()
    .replace(/·|\*/g, '.')
    .split('.')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) throw new Error('Enter a chemical formula');

  const total: Record<string, number> = {};
  for (const part of parts) {
    const match = /^(\d+)(.+)$/.exec(part);
    const coeff = match ? parseInt(match[1], 10) : 1;
    const body = match ? match[2] : part;
    const grp = parseSimpleGroup(body);
    for (const [el, cnt] of Object.entries(grp)) {
      total[el] = (total[el] || 0) + cnt * coeff;
    }
  }

  let molarMass = 0;
  for (const [sym, cnt] of Object.entries(total)) {
    molarMass += (ELEMENT_BY_SYMBOL[sym]?.mass || 0) * cnt;
  }
  if (molarMass <= 0) throw new Error('Empty formula');

  const breakdown = Object.entries(total).map(([sym, count]) => {
    const el = ELEMENT_BY_SYMBOL[sym];
    const mass = el.mass * count;
    return {
      sym,
      name: el.name,
      count,
      mass,
      percent: (mass / molarMass) * 100,
    };
  });

  return { counts: total, molarMass, breakdown };
}

// Exact rational arithmetic for Nullspace Chemical Equation Balancing
function gcdBig(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function lcmNum(a: number, b: number): number {
  return Math.abs(a * b) / gcdBig(a, b);
}

interface Frac {
  n: number;
  d: number;
}

function makeFrac(n: number, d = 1): Frac {
  if (d === 0) throw new Error('Division by zero');
  if (n === 0) return { n: 0, d: 1 };
  const sign = d < 0 ? -1 : 1;
  const g = gcdBig(n, d);
  return { n: (sign * n) / g, d: Math.abs(d) / g };
}

function subFrac(a: Frac, b: Frac): Frac {
  return makeFrac(a.n * b.d - b.n * a.d, a.d * b.d);
}
function mulFrac(a: Frac, b: Frac): Frac {
  return makeFrac(a.n * b.n, a.d * b.d);
}
function divFrac(a: Frac, b: Frac): Frac {
  return makeFrac(a.n * b.d, a.d * b.n);
}

export interface BalancedEquationResult {
  reactants: Array<{ formula: string; coeff: number; molarMass: number }>;
  products: Array<{ formula: string; coeff: number; molarMass: number }>;
  formatted: string;
}

export function balanceChemicalEquation(rawEq: string): BalancedEquationResult {
  const arrowSplit = rawEq.replace(/=>|==|⇌|→/g, '->').split('->');
  if (arrowSplit.length !== 2) {
    throw new Error('Use "->" or "=" between reactants and products (e.g. Fe + O2 -> Fe2O3)');
  }
  const leftSide = arrowSplit[0].trim();
  const rightSide = arrowSplit[1].trim();
  if (!leftSide || !rightSide) {
    throw new Error('Both reactants and products are required');
  }

  const splitTerms = (s: string) =>
    s
      .split(/\s+\+\s+|\+(?=[A-Z[(])/)
      .map((t) => t.trim().replace(/^\d+\s*/, ''))
      .filter(Boolean);

  const lhsTerms = splitTerms(leftSide);
  const rhsTerms = splitTerms(rightSide);
  if (lhsTerms.length === 0 || rhsTerms.length === 0) {
    throw new Error('Could not parse equation terms');
  }

  const allTerms = [...lhsTerms, ...rhsTerms];
  const parsedTerms = allTerms.map((term) => parseChemicalFormula(term));
  const elementSet = new Set<string>();
  for (const pt of parsedTerms) {
    for (const sym of Object.keys(pt.counts)) elementSet.add(sym);
  }
  const elements = Array.from(elementSet);
  const cols = allTerms.length;
  const rows = elements.length;

  const mat: Frac[][] = elements.map((el) =>
    parsedTerms.map((pt, cIdx) => {
      const sign = cIdx < lhsTerms.length ? 1 : -1;
      return makeFrac(sign * (pt.counts[el] || 0), 1);
    })
  );

  // Reduced Row Echelon Form (RREF)
  let r = 0;
  const pivotCols: number[] = [];
  for (let c = 0; c < cols && r < rows; c++) {
    let piv = r;
    while (piv < rows && mat[piv][c].n === 0) piv++;
    if (piv === rows) continue;
    [mat[r], mat[piv]] = [mat[piv], mat[r]];
    const pv = mat[r][c];
    mat[r] = mat[r].map((v) => divFrac(v, pv));
    for (let rr = 0; rr < rows; rr++) {
      if (rr !== r && mat[rr][c].n !== 0) {
        const factor = mat[rr][c];
        mat[rr] = mat[rr].map((v, cc) => subFrac(v, mulFrac(factor, mat[r][cc])));
      }
    }
    pivotCols.push(c);
    r++;
  }

  const freeCols = [];
  for (let c = 0; c < cols; c++) {
    if (!pivotCols.includes(c)) freeCols.push(c);
  }
  if (freeCols.length !== 1) {
    throw new Error(
      freeCols.length === 0
        ? 'No non-trivial stoichiometric solution found (check elements on both sides).'
        : 'Equation has multiple independent reactions; balance one reaction at a time.'
    );
  }

  const freeC = freeCols[0];
  const sol: Frac[] = Array.from({ length: cols }, () => makeFrac(0, 1));
  sol[freeC] = makeFrac(1, 1);
  pivotCols.forEach((pc, rowIdx) => {
    sol[pc] = makeFrac(-mat[rowIdx][freeC].n, mat[rowIdx][freeC].d);
  });

  let mult = 1;
  for (const f of sol) mult = lcmNum(mult, f.d);
  let ints = sol.map((f) => (f.n * mult) / f.d);
  if (ints.every((v) => v < 0)) ints = ints.map((v) => -v);
  if (ints.some((v) => v <= 0)) {
    throw new Error('Cannot balance with positive coefficients — check reactant/product formulas.');
  }

  let g = ints[0];
  for (let i = 1; i < ints.length; i++) g = gcdBig(g, ints[i]);
  ints = ints.map((v) => v / g);

  const reactants = lhsTerms.map((f, idx) => ({
    formula: f,
    coeff: ints[idx],
    molarMass: parsedTerms[idx].molarMass,
  }));
  const products = rhsTerms.map((f, idx) => ({
    formula: f,
    coeff: ints[lhsTerms.length + idx],
    molarMass: parsedTerms[lhsTerms.length + idx].molarMass,
  }));

  const fmtTerm = (t: { formula: string; coeff: number }) =>
    t.coeff === 1 ? t.formula : `${t.coeff} ${t.formula}`;
  const formatted = `${reactants.map(fmtTerm).join(' + ')} → ${products.map(fmtTerm).join(' + ')}`;

  return { reactants, products, formatted };
}

export interface VseprShapeDef {
  id: string;
  formula: string;
  name: string;
  stericNo: number;
  lonePairs: number;
  angle: string;
  hybrid: string;
  centralColor: string;
  ligandColor: string;
  centralLabel: string;
  ligandLabel: string;
  atoms: Array<[number, number, number]>; // 3D unit vectors
  lonePairDirs: Array<[number, number, number]>;
}

export const VSEPR_SHAPES: VseprShapeDef[] = [
  {
    id: 'linear',
    formula: 'BeCl₂ / CO₂',
    name: 'Linear',
    stericNo: 2,
    lonePairs: 0,
    angle: '180°',
    hybrid: 'sp',
    centralColor: '#475569',
    ligandColor: '#22c55e',
    centralLabel: 'Be',
    ligandLabel: 'Cl',
    atoms: [
      [-1, 0, 0],
      [1, 0, 0],
    ],
    lonePairDirs: [],
  },
  {
    id: 'trig-planar',
    formula: 'BF₃',
    name: 'Trigonal Planar',
    stericNo: 3,
    lonePairs: 0,
    angle: '120°',
    hybrid: 'sp²',
    centralColor: '#f59e0b',
    ligandColor: '#eab308',
    centralLabel: 'B',
    ligandLabel: 'F',
    atoms: [
      [0, -1, 0],
      [0.866, 0.5, 0],
      [-0.866, 0.5, 0],
    ],
    lonePairDirs: [],
  },
  {
    id: 'tetrahedral',
    formula: 'CH₄',
    name: 'Tetrahedral',
    stericNo: 4,
    lonePairs: 0,
    angle: '109.5°',
    hybrid: 'sp³',
    centralColor: '#334155',
    ligandColor: '#f8fafc',
    centralLabel: 'C',
    ligandLabel: 'H',
    atoms: [
      [0, -1, 0],
      [0.943, 0.333, 0],
      [-0.471, 0.333, 0.816],
      [-0.471, 0.333, -0.816],
    ],
    lonePairDirs: [],
  },
  {
    id: 'trig-pyr',
    formula: 'NH₃',
    name: 'Trigonal Pyramidal',
    stericNo: 4,
    lonePairs: 1,
    angle: '107°',
    hybrid: 'sp³',
    centralColor: '#2563eb',
    ligandColor: '#f8fafc',
    centralLabel: 'N',
    ligandLabel: 'H',
    atoms: [
      [0.943, 0.36, 0],
      [-0.471, 0.36, 0.816],
      [-0.471, 0.36, -0.816],
    ],
    lonePairDirs: [[0, -1, 0]],
  },
  {
    id: 'bent',
    formula: 'H₂O',
    name: 'Bent / V-Shaped',
    stericNo: 4,
    lonePairs: 2,
    angle: '104.5°',
    hybrid: 'sp³',
    centralColor: '#dc2626',
    ligandColor: '#f8fafc',
    centralLabel: 'O',
    ligandLabel: 'H',
    atoms: [
      [0.79, 0.61, 0],
      [-0.79, 0.61, 0],
    ],
    lonePairDirs: [
      [0, -0.7, 0.72],
      [0, -0.7, -0.72],
    ],
  },
  {
    id: 'trig-bipyr',
    formula: 'PCl₅',
    name: 'Trigonal Bipyramidal',
    stericNo: 5,
    lonePairs: 0,
    angle: '90° & 120°',
    hybrid: 'sp³d',
    centralColor: '#ea580c',
    ligandColor: '#22c55e',
    centralLabel: 'P',
    ligandLabel: 'Cl',
    atoms: [
      [0, -1, 0],
      [0, 1, 0],
      [1, 0, 0],
      [-0.5, 0, 0.866],
      [-0.5, 0, -0.866],
    ],
    lonePairDirs: [],
  },
  {
    id: 'octahedral',
    formula: 'SF₆',
    name: 'Octahedral',
    stericNo: 6,
    lonePairs: 0,
    angle: '90°',
    hybrid: 'sp³d²',
    centralColor: '#eab308',
    ligandColor: '#84cc16',
    centralLabel: 'S',
    ligandLabel: 'F',
    atoms: [
      [0, -1, 0],
      [0, 1, 0],
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 0, -1],
    ],
    lonePairDirs: [],
  },
];
