// 100% offline multi-subject problem solver (no network, no eval).
// Solves Physics, Chemistry, Biology, Computer Science, Geography, Economics, and English problems step-by-step.

export interface SubjectSolveResult {
  handled: boolean;
  subjectId: string;
  title: string;
  answer: string;
  formula?: string;
  steps: string[];
}

function fmt(n: number): string {
  if (!Number.isFinite(n)) return 'Undefined';
  if (Math.abs(n) < 1e-11) return '0';
  if (Math.abs(n) >= 1e6 || (Math.abs(n) > 0 && Math.abs(n) < 1e-4)) {
    return n.toExponential(4);
  }
  const rounded = Math.round(n * 1e6) / 1e6;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function extractLabeledNumber(q: string, labels: string[]): number | null {
  for (const label of labels) {
    // e.g. "mass = 5 kg", "mass of 5 kg", "mass is 5", "m: 5", "5 kg" handled separately
    const rx = new RegExp(
      `\\b${label}\\b\\s*(?:=|is|of|:)?\\s*(-?\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?)`,
      'i'
    );
    const m = q.match(rx);
    if (m) return parseFloat(m[1]);
  }
  return null;
}

function extractUnitNumber(q: string, units: string[]): number | null {
  for (const u of units) {
    const rx = new RegExp(`(-?\\d+(?:\\.\\d+)?)\\s*${u}(?:\\b|\\s|$|\\.|,)`, 'i');
    const m = q.match(rx);
    if (m) return parseFloat(m[1]);
  }
  return null;
}

// ============================================================
// 1. CHEMISTRY: FULL 118-ELEMENT PERIODIC TABLE + STOICHIOMETRY
// ============================================================

interface ElementInfo {
  z: number;
  sym: string;
  name: string;
  mass: number;
  category: string;
}

// Compact [Z, Symbol, Name, Standard Atomic Mass, Category]
const ELEMENTS_RAW: Array<[number, string, string, number, string]> = [
  [1, 'H', 'Hydrogen', 1.008, 'Nonmetal'],
  [2, 'He', 'Helium', 4.0026, 'Noble gas'],
  [3, 'Li', 'Lithium', 6.94, 'Alkali metal'],
  [4, 'Be', 'Beryllium', 9.0122, 'Alkaline earth metal'],
  [5, 'B', 'Boron', 10.81, 'Metalloid'],
  [6, 'C', 'Carbon', 12.011, 'Nonmetal'],
  [7, 'N', 'Nitrogen', 14.007, 'Nonmetal'],
  [8, 'O', 'Oxygen', 15.999, 'Nonmetal'],
  [9, 'F', 'Fluorine', 18.998, 'Halogen'],
  [10, 'Ne', 'Neon', 20.18, 'Noble gas'],
  [11, 'Na', 'Sodium', 22.99, 'Alkali metal'],
  [12, 'Mg', 'Magnesium', 24.305, 'Alkaline earth metal'],
  [13, 'Al', 'Aluminium', 26.982, 'Post-transition metal'],
  [14, 'Si', 'Silicon', 28.085, 'Metalloid'],
  [15, 'P', 'Phosphorus', 30.974, 'Nonmetal'],
  [16, 'S', 'Sulfur', 32.06, 'Nonmetal'],
  [17, 'Cl', 'Chlorine', 35.45, 'Halogen'],
  [18, 'Ar', 'Argon', 39.948, 'Noble gas'],
  [19, 'K', 'Potassium', 39.098, 'Alkali metal'],
  [20, 'Ca', 'Calcium', 40.078, 'Alkaline earth metal'],
  [21, 'Sc', 'Scandium', 44.956, 'Transition metal'],
  [22, 'Ti', 'Titanium', 47.867, 'Transition metal'],
  [23, 'V', 'Vanadium', 50.942, 'Transition metal'],
  [24, 'Cr', 'Chromium', 51.996, 'Transition metal'],
  [25, 'Mn', 'Manganese', 54.938, 'Transition metal'],
  [26, 'Fe', 'Iron', 55.845, 'Transition metal'],
  [27, 'Co', 'Cobalt', 58.933, 'Transition metal'],
  [28, 'Ni', 'Nickel', 58.693, 'Transition metal'],
  [29, 'Cu', 'Copper', 63.546, 'Transition metal'],
  [30, 'Zn', 'Zinc', 65.38, 'Transition metal'],
  [31, 'Ga', 'Gallium', 69.723, 'Post-transition metal'],
  [32, 'Ge', 'Germanium', 72.63, 'Metalloid'],
  [33, 'As', 'Arsenic', 74.922, 'Metalloid'],
  [34, 'Se', 'Selenium', 78.971, 'Nonmetal'],
  [35, 'Br', 'Bromine', 79.904, 'Halogen'],
  [36, 'Kr', 'Krypton', 83.798, 'Noble gas'],
  [37, 'Rb', 'Rubidium', 85.468, 'Alkali metal'],
  [38, 'Sr', 'Strontium', 87.62, 'Alkaline earth metal'],
  [39, 'Y', 'Yttrium', 88.906, 'Transition metal'],
  [40, 'Zr', 'Zirconium', 91.224, 'Transition metal'],
  [41, 'Nb', 'Niobium', 92.906, 'Transition metal'],
  [42, 'Mo', 'Molybdenum', 95.95, 'Transition metal'],
  [43, 'Tc', 'Technetium', 98, 'Transition metal'],
  [44, 'Ru', 'Ruthenium', 101.07, 'Transition metal'],
  [45, 'Rh', 'Rhodium', 102.91, 'Transition metal'],
  [46, 'Pd', 'Palladium', 106.42, 'Transition metal'],
  [47, 'Ag', 'Silver', 107.87, 'Transition metal'],
  [48, 'Cd', 'Cadmium', 112.41, 'Transition metal'],
  [49, 'In', 'Indium', 114.82, 'Post-transition metal'],
  [50, 'Sn', 'Tin', 118.71, 'Post-transition metal'],
  [51, 'Sb', 'Antimony', 121.76, 'Metalloid'],
  [52, 'Te', 'Tellurium', 127.6, 'Metalloid'],
  [53, 'I', 'Iodine', 126.9, 'Halogen'],
  [54, 'Xe', 'Xenon', 131.29, 'Noble gas'],
  [55, 'Cs', 'Cesium', 132.91, 'Alkali metal'],
  [56, 'Ba', 'Barium', 137.33, 'Alkaline earth metal'],
  [57, 'La', 'Lanthanum', 138.91, 'Lanthanide'],
  [58, 'Ce', 'Cerium', 140.12, 'Lanthanide'],
  [59, 'Pr', 'Praseodymium', 140.91, 'Lanthanide'],
  [60, 'Nd', 'Neodymium', 144.24, 'Lanthanide'],
  [61, 'Pm', 'Promethium', 145, 'Lanthanide'],
  [62, 'Sm', 'Samarium', 150.36, 'Lanthanide'],
  [63, 'Eu', 'Europium', 151.96, 'Lanthanide'],
  [64, 'Gd', 'Gadolinium', 157.25, 'Lanthanide'],
  [65, 'Tb', 'Terbium', 158.93, 'Lanthanide'],
  [66, 'Dy', 'Dysprosium', 162.5, 'Lanthanide'],
  [67, 'Ho', 'Holmium', 164.93, 'Lanthanide'],
  [68, 'Er', 'Erbium', 167.26, 'Lanthanide'],
  [69, 'Tm', 'Thulium', 168.93, 'Lanthanide'],
  [70, 'Yb', 'Ytterbium', 173.05, 'Lanthanide'],
  [71, 'Lu', 'Lutetium', 174.97, 'Lanthanide'],
  [72, 'Hf', 'Hafnium', 178.49, 'Transition metal'],
  [73, 'Ta', 'Tantalum', 180.95, 'Transition metal'],
  [74, 'W', 'Tungsten', 183.84, 'Transition metal'],
  [75, 'Re', 'Rhenium', 186.21, 'Transition metal'],
  [76, 'Os', 'Osmium', 190.23, 'Transition metal'],
  [77, 'Ir', 'Iridium', 192.22, 'Transition metal'],
  [78, 'Pt', 'Platinum', 195.08, 'Transition metal'],
  [79, 'Au', 'Gold', 196.97, 'Transition metal'],
  [80, 'Hg', 'Mercury', 200.59, 'Transition metal'],
  [81, 'Tl', 'Thallium', 204.38, 'Post-transition metal'],
  [82, 'Pb', 'Lead', 207.2, 'Post-transition metal'],
  [83, 'Bi', 'Bismuth', 208.98, 'Post-transition metal'],
  [84, 'Po', 'Polonium', 209, 'Post-transition metal'],
  [85, 'At', 'Astatine', 210, 'Metalloid'],
  [86, 'Rn', 'Radon', 222, 'Noble gas'],
  [87, 'Fr', 'Francium', 223, 'Alkali metal'],
  [88, 'Ra', 'Radium', 226, 'Alkaline earth metal'],
  [89, 'Ac', 'Actinium', 227, 'Actinide'],
  [90, 'Th', 'Thorium', 232.04, 'Actinide'],
  [91, 'Pa', 'Protactinium', 231.04, 'Actinide'],
  [92, 'U', 'Uranium', 238.03, 'Actinide'],
  [93, 'Np', 'Neptunium', 237, 'Actinide'],
  [94, 'Pu', 'Plutonium', 244, 'Actinide'],
  [95, 'Am', 'Americium', 243, 'Actinide'],
  [96, 'Cm', 'Curium', 247, 'Actinide'],
  [97, 'Bk', 'Berkelium', 247, 'Actinide'],
  [98, 'Cf', 'Californium', 251, 'Actinide'],
  [99, 'Es', 'Einsteinium', 252, 'Actinide'],
  [100, 'Fm', 'Fermium', 257, 'Actinide'],
  [101, 'Md', 'Mendelevium', 258, 'Actinide'],
  [102, 'No', 'Nobelium', 259, 'Actinide'],
  [103, 'Lr', 'Lawrencium', 266, 'Actinide'],
  [104, 'Rf', 'Rutherfordium', 267, 'Transition metal'],
  [105, 'Db', 'Dubnium', 268, 'Transition metal'],
  [106, 'Sg', 'Seaborgium', 269, 'Transition metal'],
  [107, 'Bh', 'Bohrium', 270, 'Transition metal'],
  [108, 'Hs', 'Hassium', 277, 'Transition metal'],
  [109, 'Mt', 'Meitnerium', 278, 'Transition metal'],
  [110, 'Ds', 'Darmstadtium', 281, 'Transition metal'],
  [111, 'Rg', 'Roentgenium', 282, 'Transition metal'],
  [112, 'Cn', 'Copernicium', 285, 'Transition metal'],
  [113, 'Nh', 'Nihonium', 286, 'Post-transition metal'],
  [114, 'Fl', 'Flerovium', 289, 'Post-transition metal'],
  [115, 'Mc', 'Moscovium', 290, 'Post-transition metal'],
  [116, 'Lv', 'Livermorium', 293, 'Post-transition metal'],
  [117, 'Ts', 'Tennessine', 294, 'Halogen'],
  [118, 'Og', 'Oganesson', 294, 'Noble gas'],
];

const ELEMENTS: ElementInfo[] = ELEMENTS_RAW.map(([z, sym, name, mass, category]) => ({
  z,
  sym,
  name,
  mass,
  category,
}));

const ELEMENT_BY_SYM = new Map(ELEMENTS.map((e) => [e.sym, e]));
const ELEMENT_BY_NAME = new Map(ELEMENTS.map((e) => [e.name.toLowerCase(), e]));

function parseChemicalFormula(formula: string): Map<string, number> | null {
  const clean = formula
    .replace(/₀/g, '0')
    .replace(/₁/g, '1')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/₄/g, '4')
    .replace(/₅/g, '5')
    .replace(/₆/g, '6')
    .replace(/₇/g, '7')
    .replace(/₈/g, '8')
    .replace(/₉/g, '9')
    .trim();
  if (!clean || !/^[A-Za-z0-9()]+$/.test(clean)) return null;

  let pos = 0;
  function readCount(): number {
    const rest = clean.slice(pos);
    const m = rest.match(/^\d+/);
    if (!m) return 1;
    pos += m[0].length;
    return parseInt(m[0], 10);
  }

  function parseGroup(): Map<string, number> {
    const counts = new Map<string, number>();
    while (pos < clean.length) {
      const ch = clean[pos];
      if (ch === ')') break;
      if (ch === '(') {
        pos++;
        const inner = parseGroup();
        if (clean[pos] !== ')') throw new Error('Unmatched (');
        pos++;
        const mult = readCount();
        for (const [el, c] of inner) {
          counts.set(el, (counts.get(el) || 0) + c * mult);
        }
      } else if (ch >= 'A' && ch <= 'Z') {
        let sym = ch;
        pos++;
        if (pos < clean.length && clean[pos] >= 'a' && clean[pos] <= 'z') {
          sym += clean[pos];
          pos++;
        }
        if (!ELEMENT_BY_SYM.has(sym)) throw new Error(`Unknown element ${sym}`);
        const cnt = readCount();
        counts.set(sym, (counts.get(sym) || 0) + cnt);
      } else {
        throw new Error('Unexpected character');
      }
    }
    return counts;
  }

  try {
    const result = parseGroup();
    if (pos !== clean.length || result.size === 0) return null;
    return result;
  } catch {
    return null;
  }
}

function calcMolarMass(formula: string): { total: number; breakdown: string[] } | null {
  const counts = parseChemicalFormula(formula);
  if (!counts) return null;
  let total = 0;
  const breakdown: string[] = [];
  for (const [sym, count] of counts) {
    const el = ELEMENT_BY_SYM.get(sym)!;
    const part = el.mass * count;
    total += part;
    breakdown.push(`${sym} (${el.name}): ${count} × ${el.mass} = ${fmt(part)} g/mol`);
  }
  return { total, breakdown };
}

function tryChemistrySolver(query: string): SubjectSolveResult | null {
  const q = query.trim();
  const lower = q.toLowerCase();

  // Element lookup by atomic number, name, or symbol
  const elemNumMatch = lower.match(/\b(?:atomic\s+number|element\s*(?:#|number)?)\s*(?:is|of|=)?\s*(\d{1,3})\b/);
  if (elemNumMatch && !lower.includes('proton') && !lower.includes('mole')) {
    const z = parseInt(elemNumMatch[1], 10);
    const el = ELEMENTS.find((e) => e.z === z);
    if (el) {
      return {
        handled: true,
        subjectId: 'che',
        title: `Element #${el.z}: ${el.name} (${el.sym})`,
        answer: `${el.name} (${el.sym}) — Atomic Number ${el.z}, Atomic Mass ${el.mass} u, Category: ${el.category}`,
        steps: [
          `Protons = ${el.z}, Electrons (neutral atom) = ${el.z}`,
          `Approx. Neutrons = ${Math.round(el.mass) - el.z}`,
          `Category: ${el.category}`,
        ],
      };
    }
  }

  const elemPropMatch = lower.match(
    /\b(?:atomic\s+number|atomic\s+mass|mass\s+number|symbol|valency|electrons?|protons?|neutrons?|element\s+info)\s+(?:of|for)\s+([a-z]+)\b/
  );
  if (elemPropMatch) {
    const token = elemPropMatch[1];
    const el =
      ELEMENT_BY_NAME.get(token) ||
      ELEMENTS.find((e) => e.sym.toLowerCase() === token);
    if (el) {
      const neutrons = Math.round(el.mass) - el.z;
      return {
        handled: true,
        subjectId: 'che',
        title: `Periodic Table: ${el.name} (${el.sym})`,
        answer: `Atomic Number (Z) = ${el.z}, Atomic Mass = ${el.mass} u, Neutrons ≈ ${neutrons} (${el.category})`,
        steps: [
          `Symbol: ${el.sym}, Atomic Number Z = ${el.z}`,
          `Standard Atomic Mass ≈ ${el.mass} g/mol`,
          `In neutral atom: ${el.z} protons, ${el.z} electrons, ~${neutrons} neutrons`,
        ],
      };
    }
  }

  // Molar mass / molecular mass of formula
  const molarMatch = q.match(
    /(?:molar|molecular|formula)\s*(?:mass|weight)\s+(?:of\s+)?([A-Za-z0-9()₀-₉]+)/i
  );
  if (molarMatch) {
    const formula = molarMatch[1];
    const res = calcMolarMass(formula);
    if (res) {
      return {
        handled: true,
        subjectId: 'che',
        title: `Molar Mass of ${formula}`,
        answer: `${fmt(res.total)} g/mol`,
        formula: 'Molar Mass = Σ (atoms of element × atomic mass)',
        steps: [...res.breakdown, `Total Molar Mass = ${fmt(res.total)} g/mol`],
      };
    }
  }

  // Moles from mass & formula: "moles in 36 g of H2O" / "number of moles of 44g CO2"
  const molesInMatch = q.match(
    /\b(?:moles?|molecules?)\s+(?:in|of)\s+(\d+(?:\.\d+)?)\s*(?:g|grams?)\s+(?:of\s+)?([A-Za-z0-9()₀-₉]+)/i
  );
  if (molesInMatch) {
    const massG = parseFloat(molesInMatch[1]);
    const formula = molesInMatch[2];
    const res = calcMolarMass(formula);
    if (res && res.total > 0) {
      const moles = massG / res.total;
      const particles = moles * 6.02214e23;
      return {
        handled: true,
        subjectId: 'che',
        title: `Mole Calculation (${formula})`,
        answer: `${fmt(moles)} moles (${fmt(particles)} molecules/particles)`,
        formula: 'n = given mass (g) / molar mass (g/mol)',
        steps: [
          `Molar mass of ${formula} = ${fmt(res.total)} g/mol`,
          `n = ${massG} / ${fmt(res.total)} = ${fmt(moles)} mol`,
          `Particles = n × 6.022 × 10²³ = ${fmt(particles)}`,
        ],
      };
    }
  }

  // Mass from moles: "mass of 2.5 moles of CO2"
  const massFromMoles = q.match(
    /\bmass\s+(?:of\s+)?(\d+(?:\.\d+)?)\s*moles?\s+(?:of\s+)?([A-Za-z0-9()₀-₉]+)/i
  );
  if (massFromMoles) {
    const n = parseFloat(massFromMoles[1]);
    const formula = massFromMoles[2];
    const res = calcMolarMass(formula);
    if (res) {
      const grams = n * res.total;
      return {
        handled: true,
        subjectId: 'che',
        title: `Mass from Moles (${formula})`,
        answer: `${fmt(grams)} g`,
        formula: 'Mass = n × Molar Mass',
        steps: [
          `Molar mass of ${formula} = ${fmt(res.total)} g/mol`,
          `Mass = ${n} × ${fmt(res.total)} = ${fmt(grams)} g`,
        ],
      };
    }
  }

  // pH / pOH calculation
  const phMatch = lower.match(/\bph\b.*?(?:\[h\+\]|h\+|concentration)\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?(?:e[+-]?\d+)?|\d+\s*\*?\s*10\^-?\d+)/i);
  if (phMatch) {
    let hStr = phMatch[1].replace(/\s+/g, '');
    const powM = hStr.match(/^(\d+(?:\.\d+)?)\*?10\^(-?\d+)$/);
    const conc = powM ? parseFloat(powM[1]) * Math.pow(10, parseInt(powM[2], 10)) : parseFloat(hStr);
    if (conc > 0) {
      const ph = -Math.log10(conc);
      const poh = 14 - ph;
      const nature = ph < 6.99 ? 'Acidic' : ph > 7.01 ? 'Basic (Alkaline)' : 'Neutral';
      return {
        handled: true,
        subjectId: 'che',
        title: 'pH & pOH Calculator',
        answer: `pH = ${fmt(ph)} (${nature}), pOH = ${fmt(poh)}`,
        formula: 'pH = −log₁₀[H⁺]   |   pH + pOH = 14',
        steps: [
          `[H⁺] = ${fmt(conc)} M`,
          `pH = −log₁₀(${fmt(conc)}) = ${fmt(ph)}`,
          `pOH = 14 − ${fmt(ph)} = ${fmt(poh)}`,
        ],
      };
    }
  }

  // Molarity: M = moles / volume(L)
  if (lower.includes('molarity') || (lower.includes('moles') && lower.includes('volume'))) {
    const n = extractLabeledNumber(lower, ['moles', 'mol', 'n']) ?? extractUnitNumber(lower, ['moles?', 'mol']);
    let vol = extractLabeledNumber(lower, ['volume', 'v']);
    if (vol === null) vol = extractUnitNumber(lower, ['liters?', 'litres?', 'l']);
    if (vol === null) {
      const ml = extractUnitNumber(lower, ['ml', 'milliliters?']);
      if (ml !== null) vol = ml / 1000;
    } else if (/\b\d+(?:\.\d+)?\s*ml\b/i.test(lower)) {
      vol /= 1000;
    }
    if (n !== null && vol !== null && vol > 0) {
      const M = n / vol;
      return {
        handled: true,
        subjectId: 'che',
        title: 'Molarity Solver',
        answer: `Molarity M = ${fmt(M)} mol/L`,
        formula: 'M = moles of solute (n) / Volume of solution in Liters (V)',
        steps: [`n = ${n} mol, V = ${fmt(vol)} L`, `M = ${n} / ${fmt(vol)} = ${fmt(M)} M`],
      };
    }
  }

  // Ideal Gas Law PV = nRT (R = 0.082057 L·atm/(mol·K))
  if (lower.includes('ideal gas') || lower.includes('pv=nrt') || lower.includes('pv = nrt')) {
    const R = 0.082057;
    const P = extractLabeledNumber(lower, ['pressure', 'p']) ?? extractUnitNumber(lower, ['atm']);
    const V = extractLabeledNumber(lower, ['volume', 'v']) ?? extractUnitNumber(lower, ['l', 'liters?']);
    const n = extractLabeledNumber(lower, ['moles', 'n']) ?? extractUnitNumber(lower, ['mol', 'moles?']);
    let T = extractLabeledNumber(lower, ['temp', 'temperature', 't']) ?? extractUnitNumber(lower, ['k', 'kelvin']);
    if (T !== null && /\b\d+(?:\.\d+)?\s*°?\s*c\b/i.test(lower)) T += 273.15;

    if (P === null && V !== null && n !== null && T !== null && V > 0) {
      const ans = (n * R * T) / V;
      return {
        handled: true,
        subjectId: 'che',
        title: 'Ideal Gas Law (Pressure)',
        answer: `P = ${fmt(ans)} atm`,
        formula: 'PV = nRT   (R = 0.0821 L·atm/mol·K)',
        steps: [`P = (${n} × 0.08206 × ${T}) / ${V} = ${fmt(ans)} atm`],
      };
    }
    if (V === null && P !== null && n !== null && T !== null && P > 0) {
      const ans = (n * R * T) / P;
      return {
        handled: true,
        subjectId: 'che',
        title: 'Ideal Gas Law (Volume)',
        answer: `V = ${fmt(ans)} L`,
        formula: 'PV = nRT   (R = 0.0821 L·atm/mol·K)',
        steps: [`V = (${n} × 0.08206 × ${T}) / ${P} = ${fmt(ans)} L`],
      };
    }
    if (n === null && P !== null && V !== null && T !== null && T > 0) {
      const ans = (P * V) / (R * T);
      return {
        handled: true,
        subjectId: 'che',
        title: 'Ideal Gas Law (Moles)',
        answer: `n = ${fmt(ans)} moles`,
        formula: 'PV = nRT   (R = 0.0821 L·atm/mol·K)',
        steps: [`n = (${P} × ${V}) / (0.08206 × ${T}) = ${fmt(ans)} mol`],
      };
    }
    if (T === null && P !== null && V !== null && n !== null && n > 0) {
      const ans = (P * V) / (n * R);
      return {
        handled: true,
        subjectId: 'che',
        title: 'Ideal Gas Law (Temperature)',
        answer: `T = ${fmt(ans)} K (${fmt(ans - 273.15)} °C)`,
        formula: 'PV = nRT   (R = 0.0821 L·atm/mol·K)',
        steps: [`T = (${P} × ${V}) / (${n} × 0.08206) = ${fmt(ans)} K`],
      };
    }
  }

  // Dilution equation M1V1 = M2V2 (e.g. "M1=2 M, V1=50 mL, V2=200 mL find M2")
  if (/\b(dilution|dilute|m1\s*=|m1v1)\b/.test(lower)) {
    const m1 = extractLabeledNumber(lower, ['m1', 'initial molarity']);
    const v1 = extractLabeledNumber(lower, ['v1', 'initial volume']);
    const m2 = extractLabeledNumber(lower, ['m2', 'final molarity']);
    const v2 = extractLabeledNumber(lower, ['v2', 'final volume']);
    if (m2 === null && m1 !== null && v1 !== null && v2 !== null && v2 !== 0) {
      const ans = (m1 * v1) / v2;
      return {
        handled: true,
        subjectId: 'che',
        title: 'Solution Dilution Solver',
        answer: `Final Molarity M₂ = ${fmt(ans)} M`,
        formula: 'M₁ × V₁ = M₂ × V₂',
        steps: [`M₂ = (${m1} × ${v1}) / ${v2} = ${fmt(ans)} M`],
      };
    }
    if (v2 === null && m1 !== null && v1 !== null && m2 !== null && m2 !== 0) {
      const ans = (m1 * v1) / m2;
      return {
        handled: true,
        subjectId: 'che',
        title: 'Solution Dilution Solver',
        answer: `Final Volume V₂ = ${fmt(ans)} (same volume units as V₁)`,
        formula: 'M₁ × V₁ = M₂ × V₂',
        steps: [`V₂ = (${m1} × ${v1}) / ${m2} = ${fmt(ans)}`],
      };
    }
  }

  // Boyle's Law P1V1 = P2V2
  if (/\b(boyle|p1\s*=|p1v1)\b/.test(lower)) {
    const p1 = extractLabeledNumber(lower, ['p1']);
    const v1 = extractLabeledNumber(lower, ['v1']);
    const p2 = extractLabeledNumber(lower, ['p2']);
    const v2 = extractLabeledNumber(lower, ['v2']);
    if (p2 === null && p1 !== null && v1 !== null && v2 !== null && v2 !== 0) {
      const ans = (p1 * v1) / v2;
      return {
        handled: true,
        subjectId: 'che',
        title: "Boyle's Law (Pressure)",
        answer: `P₂ = ${fmt(ans)}`,
        formula: 'P₁ × V₁ = P₂ × V₂ (at constant T and n)',
        steps: [`P₂ = (${p1} × ${v1}) / ${v2} = ${fmt(ans)}`],
      };
    }
    if (v2 === null && p1 !== null && v1 !== null && p2 !== null && p2 !== 0) {
      const ans = (p1 * v1) / p2;
      return {
        handled: true,
        subjectId: 'che',
        title: "Boyle's Law (Volume)",
        answer: `V₂ = ${fmt(ans)}`,
        formula: 'P₁ × V₁ = P₂ × V₂ (at constant T and n)',
        steps: [`V₂ = (${p1} × ${v1}) / ${p2} = ${fmt(ans)}`],
      };
    }
  }

  // Chemical Reaction Equation Checker & Classifier: e.g. "balance 2H2 + O2 -> 2H2O"
  const rxnTerm = '(?:\\d+\\s*)?[A-Z][A-Za-z0-9()₀-₉]*';
  const rxnSide = `${rxnTerm}(?:\\s*\\+\\s*${rxnTerm})*`;
  const rxnMatch = q.match(new RegExp(`(${rxnSide})\\s*(?:->|→|=>)\\s*(${rxnSide})`));
  if (rxnMatch) {
    const countSide = (side: string): { terms: string[]; atoms: Map<string, number> } | null => {
      const terms = side.split('+').map((t) => t.trim()).filter(Boolean);
      if (terms.length === 0) return null;
      const atoms = new Map<string, number>();
      for (const term of terms) {
        const m = term.match(/^(\d+)?\s*([A-Za-z0-9()₀-₉]+)$/);
        if (!m) return null;
        const coeff = m[1] ? parseInt(m[1], 10) : 1;
        const parsed = parseChemicalFormula(m[2]);
        if (!parsed) return null;
        for (const [el, cnt] of parsed.entries()) {
          atoms.set(el, (atoms.get(el) || 0) + coeff * cnt);
        }
      }
      return { terms, atoms };
    };

    const left = countSide(rxnMatch[1]);
    const right = countSide(rxnMatch[2]);
    if (left && right) {
      const allElems = Array.from(new Set([...left.atoms.keys(), ...right.atoms.keys()]));
      const mismatches: string[] = [];
      const tally: string[] = [];
      for (const el of allElems) {
        const l = left.atoms.get(el) || 0;
        const r = right.atoms.get(el) || 0;
        tally.push(`${el}: ${l} left vs ${r} right`);
        if (l !== r) mismatches.push(`${el} (${l} ≠ ${r})`);
      }

      let rxnType = 'Chemical Reaction';
      if (left.terms.length >= 2 && right.terms.length === 1) rxnType = 'Combination (Synthesis) Reaction';
      else if (left.terms.length === 1 && right.terms.length >= 2) rxnType = 'Decomposition Reaction';
      else if (/\bO2\b|\bO₂\b/.test(rxnMatch[1]) && /\bCO2\b|\bCO₂\b/.test(rxnMatch[2]) && /\bH2O\b|\bH₂O\b/.test(rxnMatch[2])) {
        rxnType = 'Combustion Reaction';
      } else if (left.terms.length === 2 && right.terms.length === 2) {
        rxnType = /\bH2O\b|\bH₂O\b/.test(rxnMatch[2])
          ? 'Acid-Base Neutralization / Double Displacement'
          : 'Displacement Reaction';
      }

      const balanced = mismatches.length === 0;
      return {
        handled: true,
        subjectId: 'che',
        title: `${rxnType} Check`,
        answer: balanced
          ? `Balanced ${rxnType.toLowerCase()}! Atom counts match on both sides.`
          : `Unbalanced ${rxnType.toLowerCase()} — atom mismatch on ${mismatches.join(', ')}.`,
        formula: `${rxnMatch[1].trim()} → ${rxnMatch[2].trim()}`,
        steps: [
          `Atom count comparison: ${tally.join(' | ')}`,
          balanced
            ? 'Law of Conservation of Mass satisfied: total atoms on reactants = products.'
            : 'Adjust front stoichiometric coefficients (never change subscripts) until both sides match.',
        ],
      };
    }
  }

  return null;
}

// ============================================================
// 2. PHYSICS: MECHANICS, KINEMATICS, ENERGY, ELECTRICITY, WAVES, HEAT
// ============================================================

function tryPhysicsSolver(query: string): SubjectSolveResult | null {
  const lower = query.toLowerCase().trim();

  // Resistors in series or parallel: "resistors 4, 6, 12 in parallel"
  const resMatch = lower.match(/(series|parallel).*?resistan.*?(?:of|are|:)?\s*([\d.,\s]+)|(?:resistors?|resistances?)\s*(?:of|:)?\s*([\d.,\s]+).*?\b(series|parallel)\b/);
  if (resMatch) {
    const mode = (resMatch[1] || resMatch[4]).toLowerCase();
    const nums = (resMatch[2] || resMatch[3])
      .split(/[,\s]+/)
      .map((s) => parseFloat(s))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length >= 2) {
      if (mode === 'series') {
        const total = nums.reduce((a, b) => a + b, 0);
        return {
          handled: true,
          subjectId: 'phy',
          title: 'Series Resistance',
          answer: `Equivalent Resistance R_eq = ${fmt(total)} Ω`,
          formula: 'R_eq = R₁ + R₂ + ...',
          steps: [`R_eq = ${nums.join(' + ')} = ${fmt(total)} Ω`],
        };
      }
      const invSum = nums.reduce((a, r) => a + 1 / r, 0);
      const total = 1 / invSum;
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Parallel Resistance',
        answer: `Equivalent Resistance R_eq = ${fmt(total)} Ω`,
        formula: '1/R_eq = 1/R₁ + 1/R₂ + ...',
        steps: [
          `1/R_eq = ${nums.map((r) => `1/${r}`).join(' + ')} = ${fmt(invSum)}`,
          `R_eq = 1 / ${fmt(invSum)} = ${fmt(total)} Ω`,
        ],
      };
    }
  }

  // Ohm's Law: V = I * R
  if (/\b(ohm|voltage|current|resistance)\b/.test(lower)) {
    const V = extractLabeledNumber(lower, ['voltage', 'potential difference', 'v']) ?? extractUnitNumber(lower, ['volts?', 'v']);
    const I = extractLabeledNumber(lower, ['current', 'i']) ?? extractUnitNumber(lower, ['amps?', 'amperes?', 'a']);
    const R = extractLabeledNumber(lower, ['resistance', 'r']) ?? extractUnitNumber(lower, ['ohms?', 'Ω']);

    if (V === null && I !== null && R !== null) {
      const ans = I * R;
      const p = ans * I;
      return {
        handled: true,
        subjectId: 'phy',
        title: "Ohm's Law (Voltage)",
        answer: `Voltage V = ${fmt(ans)} V (Power P = ${fmt(p)} W)`,
        formula: 'V = I × R   |   P = V × I',
        steps: [`V = ${I} A × ${R} Ω = ${fmt(ans)} V`, `Power P = ${fmt(ans)} × ${I} = ${fmt(p)} W`],
      };
    }
    if (I === null && V !== null && R !== null && R !== 0) {
      const ans = V / R;
      const p = V * ans;
      return {
        handled: true,
        subjectId: 'phy',
        title: "Ohm's Law (Current)",
        answer: `Current I = ${fmt(ans)} A (Power P = ${fmt(p)} W)`,
        formula: 'I = V / R   |   P = V × I',
        steps: [`I = ${V} V / ${R} Ω = ${fmt(ans)} A`, `Power P = ${V} × ${fmt(ans)} = ${fmt(p)} W`],
      };
    }
    if (R === null && V !== null && I !== null && I !== 0) {
      const ans = V / I;
      return {
        handled: true,
        subjectId: 'phy',
        title: "Ohm's Law (Resistance)",
        answer: `Resistance R = ${fmt(ans)} Ω`,
        formula: 'R = V / I',
        steps: [`R = ${V} V / ${I} A = ${fmt(ans)} Ω`],
      };
    }
  }

  // Newton's 2nd Law: F = m * a
  if (/\b(force|newton|acceleration)\b/.test(lower) && /\b(mass|kg|acceleration|force|newtons?)\b/.test(lower)) {
    const F = extractLabeledNumber(lower, ['force', 'f']) ?? extractUnitNumber(lower, ['newtons?', 'n']);
    const m = extractLabeledNumber(lower, ['mass', 'm']) ?? extractUnitNumber(lower, ['kg', 'kilograms?']);
    const a = extractLabeledNumber(lower, ['acceleration', 'acc', 'a']) ?? extractUnitNumber(lower, ['m/s\\^2', 'm/s²', 'm/s2']);

    if (F === null && m !== null && a !== null) {
      return {
        handled: true,
        subjectId: 'phy',
        title: "Newton's Second Law (Force)",
        answer: `Force F = ${fmt(m * a)} N`,
        formula: 'F = m × a',
        steps: [`F = ${m} kg × ${a} m/s² = ${fmt(m * a)} N`],
      };
    }
    if (a === null && F !== null && m !== null && m !== 0) {
      return {
        handled: true,
        subjectId: 'phy',
        title: "Newton's Second Law (Acceleration)",
        answer: `Acceleration a = ${fmt(F / m)} m/s²`,
        formula: 'a = F / m',
        steps: [`a = ${F} N / ${m} kg = ${fmt(F / m)} m/s²`],
      };
    }
    if (m === null && F !== null && a !== null && a !== 0) {
      return {
        handled: true,
        subjectId: 'phy',
        title: "Newton's Second Law (Mass)",
        answer: `Mass m = ${fmt(F / a)} kg`,
        formula: 'm = F / a',
        steps: [`m = ${F} N / ${a} m/s² = ${fmt(F / a)} kg`],
      };
    }
  }

  // Kinematics (u, a, t -> v, s)
  if (/\b(kinematics|velocity|displacement|initial velocity|u\s*=)\b/.test(lower)) {
    const u = extractLabeledNumber(lower, ['initial velocity', 'u']);
    const a = extractLabeledNumber(lower, ['acceleration', 'a']) ?? extractUnitNumber(lower, ['m/s\\^2', 'm/s²', 'm/s2']);
    const t = extractLabeledNumber(lower, ['time', 't']) ?? extractUnitNumber(lower, ['s', 'sec', 'seconds?']);
    if (u !== null && a !== null && t !== null) {
      const v = u + a * t;
      const s = u * t + 0.5 * a * t * t;
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Kinematics Equations Solver',
        answer: `Final velocity v = ${fmt(v)} m/s, Displacement s = ${fmt(s)} m`,
        formula: 'v = u + at   |   s = ut + ½at²',
        steps: [
          `Given u = ${u} m/s, a = ${a} m/s², t = ${t} s`,
          `v = ${u} + (${a})(${t}) = ${fmt(v)} m/s`,
          `s = (${u})(${t}) + 0.5(${a})(${t})² = ${fmt(s)} m`,
        ],
      };
    }
  }

  // Kinetic Energy & Potential Energy
  if (/\bkinetic\s+energy\b/.test(lower)) {
    const m = extractLabeledNumber(lower, ['mass', 'm']) ?? extractUnitNumber(lower, ['kg']);
    const v = extractLabeledNumber(lower, ['velocity', 'speed', 'v']) ?? extractUnitNumber(lower, ['m/s']);
    if (m !== null && v !== null) {
      const ke = 0.5 * m * v * v;
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Kinetic Energy',
        answer: `KE = ${fmt(ke)} J`,
        formula: 'KE = ½mv²',
        steps: [`KE = 0.5 × ${m} kg × (${v} m/s)² = ${fmt(ke)} J`],
      };
    }
  }

  if (/\bpotential\s+energy\b/.test(lower)) {
    const m = extractLabeledNumber(lower, ['mass', 'm']) ?? extractUnitNumber(lower, ['kg']);
    const h = extractLabeledNumber(lower, ['height', 'h']) ?? extractUnitNumber(lower, ['m', 'meters?']);
    const g = extractLabeledNumber(lower, ['gravity', 'g']) ?? 9.8;
    if (m !== null && h !== null) {
      const pe = m * g * h;
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Gravitational Potential Energy',
        answer: `PE = ${fmt(pe)} J (using g = ${g} m/s²)`,
        formula: 'PE = mgh',
        steps: [`PE = ${m} × ${g} × ${h} = ${fmt(pe)} J`],
      };
    }
  }

  // Momentum p = m * v
  if (/\bmomentum\b/.test(lower)) {
    const m = extractLabeledNumber(lower, ['mass', 'm']) ?? extractUnitNumber(lower, ['kg']);
    const v = extractLabeledNumber(lower, ['velocity', 'speed', 'v']) ?? extractUnitNumber(lower, ['m/s']);
    if (m !== null && v !== null) {
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Linear Momentum',
        answer: `p = ${fmt(m * v)} kg·m/s`,
        formula: 'p = m × v',
        steps: [`p = ${m} kg × ${v} m/s = ${fmt(m * v)} kg·m/s`],
      };
    }
  }

  // Density = mass / volume
  if (/\bdensity\b/.test(lower)) {
    const m = extractLabeledNumber(lower, ['mass', 'm']) ?? extractUnitNumber(lower, ['kg', 'g']);
    const v = extractLabeledNumber(lower, ['volume', 'v']) ?? extractUnitNumber(lower, ['m\\^3', 'cm\\^3', 'l']);
    if (m !== null && v !== null && v !== 0) {
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Density Calculation',
        answer: `Density ρ = ${fmt(m / v)} (mass/volume units)`,
        formula: 'ρ = m / V',
        steps: [`ρ = ${m} / ${v} = ${fmt(m / v)}`],
      };
    }
  }

  // Wave Speed v = f * lambda
  if (/\b(wavelength|frequency|wave speed)\b/.test(lower)) {
    const f = extractLabeledNumber(lower, ['frequency', 'f']) ?? extractUnitNumber(lower, ['hz', 'hertz']);
    const lam = extractLabeledNumber(lower, ['wavelength', 'lambda', 'λ']) ?? extractUnitNumber(lower, ['m', 'meters?']);
    const v = extractLabeledNumber(lower, ['speed', 'velocity', 'v']) ?? extractUnitNumber(lower, ['m/s']);
    if (v === null && f !== null && lam !== null) {
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Wave Speed',
        answer: `Wave speed v = ${fmt(f * lam)} m/s`,
        formula: 'v = f × λ',
        steps: [`v = ${f} Hz × ${lam} m = ${fmt(f * lam)} m/s`],
      };
    }
    if (lam === null && v !== null && f !== null && f !== 0) {
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Wavelength',
        answer: `Wavelength λ = ${fmt(v / f)} m`,
        formula: 'λ = v / f',
        steps: [`λ = ${v} / ${f} = ${fmt(v / f)} m`],
      };
    }
  }

  // Speed / Distance / Time
  if (/\b(speed|distance|time)\b/.test(lower) && !lower.includes('convert')) {
    const d = extractLabeledNumber(lower, ['distance', 'd']) ?? extractUnitNumber(lower, ['km', 'm', 'miles?']);
    const t = extractLabeledNumber(lower, ['time', 't']) ?? extractUnitNumber(lower, ['hours?', 'hrs?', 'h', 's', 'sec', 'min']);
    const s = extractLabeledNumber(lower, ['speed', 'velocity', 'v']) ?? extractUnitNumber(lower, ['km/h', 'm/s', 'mph']);
    if (s === null && d !== null && t !== null && t !== 0) {
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Speed Calculation',
        answer: `Speed = ${fmt(d / t)} (distance/time)`,
        formula: 'Speed = Distance / Time',
        steps: [`Speed = ${d} / ${t} = ${fmt(d / t)}`],
      };
    }
    if (d === null && s !== null && t !== null) {
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Distance Calculation',
        answer: `Distance = ${fmt(s * t)}`,
        formula: 'Distance = Speed × Time',
        steps: [`Distance = ${s} × ${t} = ${fmt(s * t)}`],
      };
    }
    if (t === null && d !== null && s !== null && s !== 0) {
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Time Calculation',
        answer: `Time = ${fmt(d / s)}`,
        formula: 'Time = Distance / Speed',
        steps: [`Time = ${d} / ${s} = ${fmt(d / s)}`],
      };
    }
  }

  // Work & Power: W = F * d * cos(theta), P = W / t
  if (/\b(work|power)\b/.test(lower) && /\b(force|distance|displacement|time|joules?|watts?)\b/.test(lower)) {
    const F = extractLabeledNumber(lower, ['force', 'f']) ?? extractUnitNumber(lower, ['newtons?', 'n']);
    const d = extractLabeledNumber(lower, ['distance', 'displacement', 'd', 's']) ?? extractUnitNumber(lower, ['meters?', 'm']);
    const t = extractLabeledNumber(lower, ['time', 't']) ?? extractUnitNumber(lower, ['s', 'sec', 'seconds?']);
    const deg = extractLabeledNumber(lower, ['angle', 'theta', 'θ']) ?? 0;
    const W_given = extractLabeledNumber(lower, ['work', 'w']) ?? extractUnitNumber(lower, ['joules?', 'j']);

    if (F !== null && d !== null) {
      const w = F * d * Math.cos((deg * Math.PI) / 180);
      const p = t && t > 0 ? w / t : null;
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Work & Power Solver',
        answer: p !== null ? `Work W = ${fmt(w)} J, Power P = ${fmt(p)} W` : `Work W = ${fmt(w)} J`,
        formula: 'W = F · d · cosθ   |   P = W / t',
        steps: [
          `W = ${F} N × ${d} m${deg !== 0 ? ` × cos(${deg}°)` : ''} = ${fmt(w)} J`,
          ...(p !== null ? [`P = ${fmt(w)} J / ${t} s = ${fmt(p)} W`] : []),
        ],
      };
    }
    if (W_given !== null && t !== null && t > 0) {
      const p = W_given / t;
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Mechanical Power Solver',
        answer: `Power P = ${fmt(p)} W`,
        formula: 'P = W / t',
        steps: [`P = ${W_given} J / ${t} s = ${fmt(p)} W`],
      };
    }
  }

  // Specific Heat Capacity Q = m * c * deltaT
  if (/\b(specific\s+heat|calorimetry|heat\s+required|q\s*=\s*mc)\b/.test(lower)) {
    const m = extractLabeledNumber(lower, ['mass', 'm']) ?? extractUnitNumber(lower, ['kg']);
    const c = extractLabeledNumber(lower, ['c', 'specific heat']) ?? (lower.includes('water') ? 4184 : null);
    let dt = extractLabeledNumber(lower, ['dt', 'delta t', 'temperature change']);
    if (dt === null) {
      const rangeM = lower.match(/from\s*(-?\d+(?:\.\d+)?)\s*(?:°?c|k)?\s*to\s*(-?\d+(?:\.\d+)?)/);
      if (rangeM) dt = Math.abs(parseFloat(rangeM[2]) - parseFloat(rangeM[1]));
    }
    if (m !== null && c !== null && dt !== null) {
      const Q = m * c * dt;
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Specific Heat Capacity (Calorimetry)',
        answer: `Heat Q = ${fmt(Q)} J (${fmt(Q / 1000)} kJ)`,
        formula: 'Q = m · c · ΔT',
        steps: [
          `Given m = ${m} kg, c = ${c} J/(kg·K), ΔT = ${dt} K`,
          `Q = ${m} × ${c} × ${dt} = ${fmt(Q)} J`,
        ],
      };
    }
  }

  // Pressure: P = F / A or Hydrostatic P = rho * g * h
  if (/\bpressure\b/.test(lower) && !lower.includes('ideal gas') && !lower.includes('boyle')) {
    const F = extractLabeledNumber(lower, ['force', 'f']) ?? extractUnitNumber(lower, ['newtons?', 'n']);
    const A = extractLabeledNumber(lower, ['area', 'a']) ?? extractUnitNumber(lower, ['m\\^2', 'm²', 'm2']);
    if (F !== null && A !== null && A !== 0) {
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Pressure Calculation',
        answer: `Pressure P = ${fmt(F / A)} Pa`,
        formula: 'P = F / A',
        steps: [`P = ${F} N / ${A} m² = ${fmt(F / A)} Pa`],
      };
    }
    const h = extractLabeledNumber(lower, ['depth', 'height', 'h']) ?? extractUnitNumber(lower, ['m', 'meters?']);
    const rho = extractLabeledNumber(lower, ['density', 'rho', 'ρ']) ?? (lower.includes('water') ? 1000 : null);
    const g = extractLabeledNumber(lower, ['gravity', 'g']) ?? 9.8;
    if (h !== null && rho !== null) {
      const P = rho * g * h;
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Hydrostatic Fluid Pressure',
        answer: `Gauge Pressure P = ${fmt(P)} Pa (${fmt(P / 1000)} kPa)`,
        formula: 'P = ρ · g · h',
        steps: [`P = ${rho} kg/m³ × ${g} m/s² × ${h} m = ${fmt(P)} Pa`],
      };
    }
  }

  // Simple Pendulum Period T = 2*pi*sqrt(L/g)
  if (/\bpendulum\b/.test(lower)) {
    const L = extractLabeledNumber(lower, ['length', 'l']) ?? extractUnitNumber(lower, ['m', 'meters?']);
    const g = extractLabeledNumber(lower, ['gravity', 'g']) ?? 9.8;
    if (L !== null && L > 0 && g > 0) {
      const T = 2 * Math.PI * Math.sqrt(L / g);
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Simple Pendulum Period',
        answer: `Period T = ${fmt(T)} s (Frequency f = ${fmt(1 / T)} Hz)`,
        formula: 'T = 2π√(L / g)   |   f = 1 / T',
        steps: [`T = 2π × √(${L} / ${g}) = ${fmt(T)} s`],
      };
    }
  }

  // Half-Life Radioactive Decay: N = N0 * (1/2)^(t / tHalf)
  if (/\bhalf[- ]?life\b/.test(lower)) {
    const n0 = extractLabeledNumber(lower, ['initial', 'n0', 'start', 'mass']) ?? extractUnitNumber(lower, ['g', 'kg', 'mg']);
    const tHalf = extractLabeledNumber(lower, ['half-life', 'half life', 't1/2']);
    const t = extractLabeledNumber(lower, ['after', 'time', 'elapsed', 't']);
    if (n0 !== null && tHalf !== null && t !== null && tHalf > 0) {
      const cycles = t / tHalf;
      const rem = n0 * Math.pow(0.5, cycles);
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Radioactive Half-Life Decay',
        answer: `Remaining = ${fmt(rem)} (after ${fmt(cycles)} half-lives)`,
        formula: 'N(t) = N₀ · (½)^(t / t½)',
        steps: [
          `Number of half-lives n = ${t} / ${tHalf} = ${fmt(cycles)}`,
          `Remaining = ${n0} × (0.5)^${fmt(cycles)} = ${fmt(rem)}`,
        ],
      };
    }
  }

  // Transformer Vp / Vs = Np / Ns
  if (/\btransformer\b/.test(lower)) {
    const vp = extractLabeledNumber(lower, ['vp', 'primary voltage']);
    const vs = extractLabeledNumber(lower, ['vs', 'secondary voltage']);
    const np = extractLabeledNumber(lower, ['np', 'primary turns']);
    const ns = extractLabeledNumber(lower, ['ns', 'secondary turns']);
    if (vs === null && vp !== null && np !== null && ns !== null && np !== 0) {
      const ans = vp * (ns / np);
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Transformer Voltage Solver',
        answer: `Secondary Voltage V_s = ${fmt(ans)} V`,
        formula: 'V_s / V_p = N_s / N_p',
        steps: [`V_s = ${vp} × (${ns} / ${np}) = ${fmt(ans)} V`],
      };
    }
    if (vp === null && vs !== null && np !== null && ns !== null && ns !== 0) {
      const ans = vs * (np / ns);
      return {
        handled: true,
        subjectId: 'phy',
        title: 'Transformer Voltage Solver',
        answer: `Primary Voltage V_p = ${fmt(ans)} V`,
        formula: 'V_p / V_s = N_p / N_s',
        steps: [`V_p = ${vs} × (${np} / ${ns}) = ${fmt(ans)} V`],
      };
    }
  }

  // Mirror / Thin Lens equation: 1/f = 1/v + 1/u (mirror) or 1/f = 1/v - 1/u (lens)
  if (/\b(mirror|lens)\b/.test(lower) && /\bfocal\b|\bu\s*=|\bf\s*=/.test(lower)) {
    const isLens = lower.includes('lens');
    const f = extractLabeledNumber(lower, ['focal length', 'f']);
    const u = extractLabeledNumber(lower, ['object distance', 'u']);
    const v = extractLabeledNumber(lower, ['image distance', 'v']);
    if (v === null && f !== null && u !== null && f !== 0 && u !== 0) {
      const invV = isLens ? 1 / f + 1 / u : 1 / f - 1 / u;
      if (Math.abs(invV) > 1e-9) {
        const ansV = 1 / invV;
        const mag = isLens ? ansV / u : -ansV / u;
        return {
          handled: true,
          subjectId: 'phy',
          title: isLens ? 'Thin Lens Equation' : 'Spherical Mirror Equation',
          answer: `Image distance v = ${fmt(ansV)}, Magnification m = ${fmt(mag)}`,
          formula: isLens ? '1/f = 1/v − 1/u   |   m = v/u' : '1/f = 1/v + 1/u   |   m = −v/u',
          steps: [
            `Given f = ${f}, u = ${u}`,
            `1/v = ${fmt(invV)} ⇒ v = ${fmt(ansV)}`,
            `Magnification m = ${fmt(mag)}`,
          ],
        };
      }
    }
  }

  return null;
}

// ============================================================
// 3. BIOLOGY: GENETICS CROSS, DNA/RNA TRANSCRIPTION & TRANSLATION, 10% LAW
// ============================================================

const CODON_TABLE: Record<string, string> = {
  AUG: 'Met (Start)',
  UUU: 'Phe', UUC: 'Phe', UUA: 'Leu', UUG: 'Leu',
  CUU: 'Leu', CUC: 'Leu', CUA: 'Leu', CUG: 'Leu',
  AUU: 'Ile', AUC: 'Ile', AUA: 'Ile',
  GUU: 'Val', GUC: 'Val', GUA: 'Val', GUG: 'Val',
  UCU: 'Ser', UCC: 'Ser', UCA: 'Ser', UCG: 'Ser',
  CCU: 'Pro', CCC: 'Pro', CCA: 'Pro', CCG: 'Pro',
  ACU: 'Thr', ACC: 'Thr', ACA: 'Thr', ACG: 'Thr',
  GCU: 'Ala', GCC: 'Ala', GCA: 'Ala', GCG: 'Ala',
  UAU: 'Tyr', UAC: 'Tyr', UAA: 'Stop', UAG: 'Stop',
  CAU: 'His', CAC: 'His', CAA: 'Gln', CAG: 'Gln',
  AAU: 'Asn', AAC: 'Asn', AAA: 'Lys', AAG: 'Lys',
  GAU: 'Asp', GAC: 'Asp', GAA: 'Glu', GAG: 'Glu',
  UGU: 'Cys', UGC: 'Cys', UGA: 'Stop', UGG: 'Trp',
  CGU: 'Arg', CGC: 'Arg', CGA: 'Arg', CGG: 'Arg',
  AGU: 'Ser', AGC: 'Ser', AGA: 'Arg', AGG: 'Arg',
  GGU: 'Gly', GGC: 'Gly', GGA: 'Gly', GGG: 'Gly',
};

function tryBiologySolver(query: string): SubjectSolveResult | null {
  const q = query.trim();
  const lower = q.toLowerCase();

  // DNA complement / RNA transcription / translation
  if (/\b(dna|mrna|rna|transcribe|translate|complement|codon)\b/.test(lower)) {
    const seqMatch = q.match(/\b([ATCGU]{4,})\b/i);
    if (seqMatch) {
      const seq = seqMatch[1].toUpperCase();
      const dnaCompMap: Record<string, string> = { A: 'T', T: 'A', C: 'G', G: 'C', U: 'A' };
      const rnaCompMap: Record<string, string> = { A: 'U', T: 'A', C: 'G', G: 'C', U: 'A' };

      const dnaComp = seq.split('').map((b) => dnaCompMap[b] || b).join('');
      const mrna = seq.includes('U') ? seq : seq.split('').map((b) => rnaCompMap[b] || b).join('');
      const codons: string[] = [];
      for (let i = 0; i + 2 < mrna.length; i += 3) {
        const c = mrna.slice(i, i + 3);
        codons.push(`${c}(${CODON_TABLE[c] || '?'})`);
      }

      return {
        handled: true,
        subjectId: 'bio',
        title: 'DNA / mRNA Sequence Solver',
        answer: lower.includes('transcribe')
          ? `mRNA: 3'→5'/5'→3' ${mrna}`
          : `DNA Complement: ${dnaComp}  |  mRNA Transcript: ${mrna}`,
        formula: 'Base pairing: A↔T (or A↔U in RNA), G↔C',
        steps: [
          `Input strand: ${seq}`,
          `Complementary DNA: ${dnaComp}`,
          `mRNA transcript: ${mrna}`,
          ...(codons.length > 0 ? [`Amino acid codons: ${codons.join(' → ')}`] : []),
        ],
      };
    }
  }

  // Mendelian monohybrid cross: e.g. "cross Tt x Tt" or "punnett square Rr x rr"
  const crossMatch = q.match(/\b(?:cross|punnett(?:\s+square)?)\s+([A-Za-z]{2})\s*(?:x|×|and)\s*([A-Za-z]{2})\b/i);
  if (crossMatch) {
    const p1 = crossMatch[1];
    const p2 = crossMatch[2];
    const normalizePair = (a: string, b: string) => {
      // Dominant uppercase comes first
      if (a === a.toLowerCase() && b === b.toUpperCase()) return b + a;
      return a + b;
    };
    const outcomes = [
      normalizePair(p1[0], p2[0]),
      normalizePair(p1[0], p2[1]),
      normalizePair(p1[1], p2[0]),
      normalizePair(p1[1], p2[1]),
    ];
    const counts = new Map<string, number>();
    for (const g of outcomes) counts.set(g, (counts.get(g) || 0) + 1);
    const ratio = Array.from(counts.entries())
      .map(([g, c]) => `${g}: ${c}/4 (${c * 25}%)`)
      .join(', ');
    const dominantCount = outcomes.filter((g) => g[0] === g[0].toUpperCase()).length;
    const recessiveCount = 4 - dominantCount;

    return {
      handled: true,
      subjectId: 'bio',
      title: `Mendelian Cross (${p1} × ${p2})`,
      answer: `Genotypes: ${ratio}  |  Phenotype: ${dominantCount} Dominant : ${recessiveCount} Recessive`,
      steps: [
        `Parent 1 gametes: ${p1[0]}, ${p1[1]}  |  Parent 2 gametes: ${p2[0]}, ${p2[1]}`,
        `Punnett Grid: [${outcomes[0]}, ${outcomes[1]}] / [${outcomes[2]}, ${outcomes[3]}]`,
        `Genotype breakdown: ${ratio}`,
      ],
    };
  }

  // 10% trophic energy law
  if (/\b(trophic|10%|ten percent|producer|herbivore|carnivore)\b/.test(lower)) {
    const eMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:j|joules|kcal)/i);
    if (eMatch) {
      const e0 = parseFloat(eMatch[1]);
      return {
        handled: true,
        subjectId: 'bio',
        title: '10% Ecological Energy Transfer',
        answer: `Level 1: ${fmt(e0)} → Level 2: ${fmt(e0 * 0.1)} → Level 3: ${fmt(e0 * 0.01)} → Level 4: ${fmt(e0 * 0.001)}`,
        formula: "Lindeman's 10% Law: Only 10% of energy passes to the next trophic level",
        steps: [
          `Producers (T1): ${fmt(e0)}`,
          `Primary consumers (T2): ${fmt(e0 * 0.1)} (10%)`,
          `Secondary consumers (T3): ${fmt(e0 * 0.01)} (1%)`,
          `Tertiary consumers (T4): ${fmt(e0 * 0.001)} (0.1%)`,
        ],
      };
    }
  }

  // Microscope Magnification: M = Image / Actual
  if (/\bmagnification\b/.test(lower) && (/\bimage\b/.test(lower) || /\bactual\b/.test(lower))) {
    const img = extractLabeledNumber(lower, ['image', 'image size']);
    const act = extractLabeledNumber(lower, ['actual', 'actual size', 'real']);
    const mag = extractLabeledNumber(lower, ['magnification', 'mag', 'm']);
    if (mag === null && img !== null && act !== null && act > 0) {
      return {
        handled: true,
        subjectId: 'bio',
        title: 'Microscope Magnification',
        answer: `Magnification M = ${fmt(img / act)}×`,
        formula: 'M = Image Size / Actual Size',
        steps: [`M = ${img} / ${act} = ${fmt(img / act)}×`],
      };
    }
    if (act === null && img !== null && mag !== null && mag > 0) {
      return {
        handled: true,
        subjectId: 'bio',
        title: 'Actual Specimen Size',
        answer: `Actual Size = ${fmt(img / mag)} (same units as image)`,
        formula: 'Actual Size = Image Size / Magnification',
        steps: [`Actual Size = ${img} / ${mag} = ${fmt(img / mag)}`],
      };
    }
  }

  // Hardy-Weinberg Equilibrium: q2 = ..., q = ..., p = ...
  if (/\bhardy[- ]?weinberg\b/.test(lower) || /\bq\^2\b|\bq2\b/.test(lower)) {
    let q2 = extractLabeledNumber(lower, ['q\\^2', 'q2', 'recessive']);
    if (q2 !== null && q2 > 1 && q2 <= 100) q2 /= 100;
    const qDirect = extractLabeledNumber(lower, ['q']);
    const q = q2 !== null && q2 >= 0 && q2 <= 1 ? Math.sqrt(q2) : qDirect !== null && qDirect >= 0 && qDirect <= 1 ? qDirect : null;
    if (q !== null) {
      const p = 1 - q;
      return {
        handled: true,
        subjectId: 'bio',
        title: 'Hardy-Weinberg Equilibrium',
        answer: `p = ${fmt(p)}, q = ${fmt(q)} | Homozygous dom (p²) = ${fmt(p * p * 100)}%, Carriers (2pq) = ${fmt(2 * p * q * 100)}%, Recessive (q²) = ${fmt(q * q * 100)}%`,
        formula: 'p + q = 1   |   p² + 2pq + q² = 1',
        steps: [
          `q = ${fmt(q)}, so dominant allele frequency p = 1 − q = ${fmt(p)}`,
          `p² = ${fmt(p * p)}, 2pq = ${fmt(2 * p * q)}, q² = ${fmt(q * q)}`,
        ],
      };
    }
  }

  // Cardiac Output: CO = HR * SV
  if (/\bcardiac\s+output\b|\bstroke\s+volume\b/.test(lower)) {
    const hr = extractLabeledNumber(lower, ['heart rate', 'hr', 'bpm']);
    const sv = extractLabeledNumber(lower, ['stroke volume', 'sv']);
    if (hr !== null && sv !== null) {
      const co = hr * sv;
      return {
        handled: true,
        subjectId: 'bio',
        title: 'Cardiac Output',
        answer: `Cardiac Output = ${fmt(co)} mL/min (${fmt(co / 1000)} L/min)`,
        formula: 'CO = Heart Rate (HR) × Stroke Volume (SV)',
        steps: [`CO = ${hr} beats/min × ${sv} mL/beat = ${fmt(co)} mL/min`],
      };
    }
  }

  return null;
}

// ============================================================
// 4. COMPUTER SCIENCE: NUMBER BASES, LOGIC GATES, TWOS COMPLEMENT
// ============================================================

function tryCsSolver(query: string): SubjectSolveResult | null {
  const lower = query.toLowerCase().trim();

  // Base conversions: binary, decimal, hex, octal
  const baseMatch = lower.match(
    /\b(?:convert\s+)?([0-9a-f]+)\s*(binary|bin|decimal|dec|hexadecimal|hex|octal|oct)\s+(?:to|in|into)\s+(binary|bin|decimal|dec|hexadecimal|hex|octal|oct)\b/
  );
  if (baseMatch) {
    const valStr = baseMatch[1];
    const norm = (b: string) =>
      b.startsWith('bin') ? 2 : b.startsWith('dec') ? 10 : b.startsWith('hex') ? 16 : 8;
    const fromBase = norm(baseMatch[2]);
    const toBase = norm(baseMatch[3]);
    const valid =
      (fromBase === 2 && /^[01]+$/.test(valStr)) ||
      (fromBase === 8 && /^[0-7]+$/.test(valStr)) ||
      (fromBase === 10 && /^[0-9]+$/.test(valStr)) ||
      (fromBase === 16 && /^[0-9a-f]+$/i.test(valStr));
    if (valid) {
      const dec = parseInt(valStr, fromBase);
      const out = dec.toString(toBase).toUpperCase();
      return {
        handled: true,
        subjectId: 'cs',
        title: `Base-${fromBase} to Base-${toBase} Conversion`,
        answer: `${valStr.toUpperCase()} (base ${fromBase}) = ${out} (base ${toBase})`,
        steps: [
          `Decimal value: ${dec}`,
          `Binary: ${dec.toString(2)}  |  Octal: ${dec.toString(8)}  |  Hex: ${dec.toString(16).toUpperCase()}`,
        ],
      };
    }
  }

  // Two's complement of binary number
  const twosMatch = lower.match(/two'?s?\s+complement\s+(?:of\s+)?([01]{2,16})\b/);
  if (twosMatch) {
    const bits = twosMatch[1];
    const ones = bits.split('').map((b) => (b === '0' ? '1' : '0')).join('');
    const num = (parseInt(ones, 2) + 1) & ((1 << bits.length) - 1);
    const twos = num.toString(2).padStart(bits.length, '0');
    return {
      handled: true,
      subjectId: 'cs',
      title: "Two's Complement",
      answer: `${twos}`,
      steps: [
        `Original binary: ${bits}`,
        `1's complement (invert bits): ${ones}`,
        `Add 1 ⇒ 2's complement: ${twos}`,
      ],
    };
  }

  // Logic gate evaluation: "1 XOR 0", "truth table of NAND"
  const gateEval = lower.match(/\b([01])\s+(and|or|nand|nor|xor|xnor)\s+([01])\b/);
  if (gateEval) {
    const a = gateEval[1] === '1';
    const b = gateEval[3] === '1';
    const op = gateEval[2].toUpperCase();
    const res =
      op === 'AND' ? a && b
      : op === 'OR' ? a || b
      : op === 'NAND' ? !(a && b)
      : op === 'NOR' ? !(a || b)
      : op === 'XOR' ? a !== b
      : a === b;
    return {
      handled: true,
      subjectId: 'cs',
      title: `Logic Gate (${op})`,
      answer: `${gateEval[1]} ${op} ${gateEval[3]} = ${res ? 1 : 0}`,
      steps: [`Evaluated boolean gate ${op} on A=${gateEval[1]}, B=${gateEval[3]} → ${res ? 1 : 0}`],
    };
  }

  return null;
}

// ============================================================
// 5. GEOGRAPHY & ECONOMICS SOLVERS
// ============================================================

function tryGeoEconSolver(query: string): SubjectSolveResult | null {
  const lower = query.toLowerCase().trim();

  // Longitude to time difference: 15 deg = 1 hr (4 min per 1 deg)
  const longMatch = lower.match(/longitude.*?(\d+(?:\.\d+)?)\s*°?\s*([ew]).*?(\d+(?:\.\d+)?)\s*°?\s*([ew])/);
  if (longMatch) {
    const d1 = parseFloat(longMatch[1]) * (longMatch[2] === 'w' ? -1 : 1);
    const d2 = parseFloat(longMatch[3]) * (longMatch[4] === 'w' ? -1 : 1);
    const diffDeg = Math.abs(d2 - d1);
    const totalMin = diffDeg * 4;
    const hrs = Math.floor(totalMin / 60);
    const mins = Math.round(totalMin % 60);
    return {
      handled: true,
      subjectId: 'geo',
      title: 'Longitude & Local Time Difference',
      answer: `${hrs} hours ${mins} minutes (${fmt(totalMin)} minutes)`,
      formula: 'Earth rotates 360° in 24h ⇒ 15° = 1 hour (4 min per 1°)',
      steps: [
        `Angular separation = ${fmt(diffDeg)}°`,
        `Time difference = ${fmt(diffDeg)} × 4 min = ${fmt(totalMin)} minutes (${hrs}h ${mins}m)`,
      ],
    };
  }

  // GDP expenditure approach: C, I, G, X, M
  if (/\bgdp\b/.test(lower)) {
    const c = extractLabeledNumber(lower, ['c', 'consumption']);
    const inv = extractLabeledNumber(lower, ['i', 'investment']);
    const g = extractLabeledNumber(lower, ['g', 'government']);
    const x = extractLabeledNumber(lower, ['x', 'exports?']) ?? 0;
    const m = extractLabeledNumber(lower, ['m', 'imports?']) ?? 0;
    if (c !== null && inv !== null && g !== null) {
      const gdp = c + inv + g + (x - m);
      return {
        handled: true,
        subjectId: 'eco',
        title: 'Gross Domestic Product (GDP)',
        answer: `GDP = ${fmt(gdp)}`,
        formula: 'GDP = C + I + G + (X − M)',
        steps: [
          `Net Exports (X − M) = ${x} − ${m} = ${fmt(x - m)}`,
          `GDP = ${c} + ${inv} + ${g} + ${fmt(x - m)} = ${fmt(gdp)}`,
        ],
      };
    }
  }

  return null;
}

export function solveSubjectProblem(query: string): SubjectSolveResult | null {
  return (
    tryChemistrySolver(query) ||
    tryPhysicsSolver(query) ||
    tryBiologySolver(query) ||
    tryCsSolver(query) ||
    tryGeoEconSolver(query)
  );
}
