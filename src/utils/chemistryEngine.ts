// 100% Offline Quantitative Stoichiometry & Virtual Chemistry Lab Engine

export type VesselKind = 'beaker' | 'flask' | 'burette' | 'cylinder' | 'weighboat';

export type IndicatorId = 'phenolphthalein' | 'bromothymol' | 'methyl_orange';

export interface ChemicalSpeciesMeta {
  id: string;
  formula: string;
  name: string;
  phase: 'aq' | 's' | 'l' | 'g';
  molarMass: number; // g/mol
  colorHex?: string; // visual tint for dissolved ions or solid precipitates
  opacity?: number;
}

export interface StockReagent {
  id: string;
  name: string;
  formula: string;
  category: 'solution' | 'solid' | 'indicator';
  description: string;
  molarity?: number; // mol/L for solutions
  molarMass: number; // g/mol
  densityGPerMl?: number; // g/mL for solutions
  // Moles of dissociated base species per 1 mole of reagent (or per 1 L if solution)
  ionRatio: Record<string, number>;
  indicatorId?: IndicatorId;
  swatchHex: string;
  hiddenFromStockroom?: boolean;
}

export interface LabVessel {
  id: string;
  label: string;
  kind: VesselKind;
  capacityMl: number;
  tareGrams: number;
  waterMl: number;
  // Moles of each base species currently inside the vessel
  speciesMoles: Record<string, number>;
  indicators: IndicatorId[];
  temperatureC: number;
  lastReactionNotes: string[];
  gasEvolvedMoles: Record<string, number>;
}

export interface StoichiometryChallenge {
  id: string;
  title: string;
  equation: string;
  goal: string;
  hint: string;
  answerLabel: string;
  answerUnit: string;
  expectedValue: number;
  tolerance: number;
  setup: () => {
    vessels: LabVessel[];
    extraReagents: StockReagent[];
    activeVesselId: string;
  };
}

export const SPECIES_CATALOG: Record<string, ChemicalSpeciesMeta> = {
  H2O: { id: 'H2O', formula: 'H₂O', name: 'Water', phase: 'l', molarMass: 18.015 },
  H_plus: { id: 'H_plus', formula: 'H⁺', name: 'Hydronium / Acid', phase: 'aq', molarMass: 1.008 },
  OH_minus: { id: 'OH_minus', formula: 'OH⁻', name: 'Hydroxide', phase: 'aq', molarMass: 17.008 },
  Na_plus: { id: 'Na_plus', formula: 'Na⁺', name: 'Sodium Ion', phase: 'aq', molarMass: 22.99 },
  K_plus: { id: 'K_plus', formula: 'K⁺', name: 'Potassium Ion', phase: 'aq', molarMass: 39.098 },
  Cl_minus: { id: 'Cl_minus', formula: 'Cl⁻', name: 'Chloride Ion', phase: 'aq', molarMass: 35.45 },
  NO3_minus: { id: 'NO3_minus', formula: 'NO₃⁻', name: 'Nitrate Ion', phase: 'aq', molarMass: 62.004 },
  SO4_2minus: { id: 'SO4_2minus', formula: 'SO₄²⁻', name: 'Sulfate Ion', phase: 'aq', molarMass: 96.06 },
  CH3COOH: { id: 'CH3COOH', formula: 'CH₃COOH', name: 'Acetic Acid', phase: 'aq', molarMass: 60.052 },
  CH3COO_minus: { id: 'CH3COO_minus', formula: 'CH₃COO⁻', name: 'Acetate Ion', phase: 'aq', molarMass: 59.044 },
  HP_minus: { id: 'HP_minus', formula: 'HC₈H₄O₄⁻', name: 'Hydrogen Phthalate (KHP)', phase: 'aq', molarMass: 165.12 },
  P_2minus: { id: 'P_2minus', formula: 'C₈H₄O₄²⁻', name: 'Phthalate Ion', phase: 'aq', molarMass: 164.11 },
  Ag_plus: { id: 'Ag_plus', formula: 'Ag⁺', name: 'Silver(I) Ion', phase: 'aq', molarMass: 107.87 },
  Cu_2plus: { id: 'Cu_2plus', formula: 'Cu²⁺', name: 'Copper(II) Ion', phase: 'aq', molarMass: 63.546, colorHex: '#0284c7' },
  Fe_3plus: { id: 'Fe_3plus', formula: 'Fe³⁺', name: 'Iron(III) Ion', phase: 'aq', molarMass: 55.845, colorHex: '#d97706' },
  Ba_2plus: { id: 'Ba_2plus', formula: 'Ba²⁺', name: 'Barium Ion', phase: 'aq', molarMass: 137.33 },
  Pb_2plus: { id: 'Pb_2plus', formula: 'Pb²⁺', name: 'Lead(II) Ion', phase: 'aq', molarMass: 207.2 },
  I_minus: { id: 'I_minus', formula: 'I⁻', name: 'Iodide Ion', phase: 'aq', molarMass: 126.9 },
  CrO4_2minus: { id: 'CrO4_2minus', formula: 'CrO₄²⁻', name: 'Chromate Ion', phase: 'aq', molarMass: 115.99, colorHex: '#eab308' },
  CO3_2minus: { id: 'CO3_2minus', formula: 'CO₃²⁻', name: 'Carbonate Ion', phase: 'aq', molarMass: 60.009 },
  Ca_2plus: { id: 'Ca_2plus', formula: 'Ca²⁺', name: 'Calcium Ion', phase: 'aq', molarMass: 40.078 },
  NH3: { id: 'NH3', formula: 'NH₃', name: 'Ammonia (aq)', phase: 'aq', molarMass: 17.031 },
  CuNH3_4: { id: 'CuNH3_4', formula: '[Cu(NH₃)₄]²⁺', name: 'Tetraamminecopper(II)', phase: 'aq', molarMass: 131.67, colorHex: '#1d4ed8' },
  Zn_2plus: { id: 'Zn_2plus', formula: 'Zn²⁺', name: 'Zinc Ion', phase: 'aq', molarMass: 65.38 },
  Mg_2plus: { id: 'Mg_2plus', formula: 'Mg²⁺', name: 'Magnesium Ion', phase: 'aq', molarMass: 24.305 },
  C6H12O6: { id: 'C6H12O6', formula: 'C₆H₁₂O₆', name: 'Glucose', phase: 'aq', molarMass: 180.156 },

  // Solid reactants & precipitates
  Zn_s: { id: 'Zn_s', formula: 'Zn(s)', name: 'Zinc Granules', phase: 's', molarMass: 65.38, colorHex: '#64748b' },
  Mg_s: { id: 'Mg_s', formula: 'Mg(s)', name: 'Magnesium Ribbon', phase: 's', molarMass: 24.305, colorHex: '#94a3b8' },
  Cu_s: { id: 'Cu_s', formula: 'Cu(s)', name: 'Copper Metal Deposit', phase: 's', molarMass: 63.546, colorHex: '#b45309' },
  CaCO3_s: { id: 'CaCO3_s', formula: 'CaCO₃(s)', name: 'Calcium Carbonate', phase: 's', molarMass: 100.09, colorHex: '#f1f5f9' },
  AgCl_s: { id: 'AgCl_s', formula: 'AgCl(s)', name: 'Silver Chloride Precipitate', phase: 's', molarMass: 143.32, colorHex: '#f8fafc' },
  Ag2CrO4_s: { id: 'Ag2CrO4_s', formula: 'Ag₂CrO₄(s)', name: 'Silver Chromate Precipitate', phase: 's', molarMass: 331.73, colorHex: '#b91c1c' },
  BaSO4_s: { id: 'BaSO4_s', formula: 'BaSO₄(s)', name: 'Barium Sulfate Precipitate', phase: 's', molarMass: 233.39, colorHex: '#f8fafc' },
  PbI2_s: { id: 'PbI2_s', formula: 'PbI₂(s)', name: 'Lead(II) Iodide Precipitate', phase: 's', molarMass: 461.01, colorHex: '#facc15' },
  CuOH2_s: { id: 'CuOH2_s', formula: 'Cu(OH)₂(s)', name: 'Copper(II) Hydroxide', phase: 's', molarMass: 97.561, colorHex: '#38bdf8' },
  FeOH3_s: { id: 'FeOH3_s', formula: 'Fe(OH)₃(s)', name: 'Iron(III) Hydroxide', phase: 's', molarMass: 106.87, colorHex: '#9a3412' },

  // Gases
  CO2_g: { id: 'CO2_g', formula: 'CO₂(g)', name: 'Carbon Dioxide Gas', phase: 'g', molarMass: 44.009 },
  H2_g: { id: 'H2_g', formula: 'H₂(g)', name: 'Hydrogen Gas', phase: 'g', molarMass: 2.016 },
};

export const STOCKROOM_REAGENTS: StockReagent[] = [
  // Solutions
  {
    id: 'sol-water',
    name: 'Distilled Water',
    formula: 'H₂O(l)',
    category: 'solution',
    description: 'Deionized water solvent for dilution & rinsing',
    molarity: 55.5,
    molarMass: 18.015,
    densityGPerMl: 1.0,
    ionRatio: {},
    swatchHex: '#bae6fd',
  },
  {
    id: 'sol-hcl-1m',
    name: '1.00 M Hydrochloric Acid',
    formula: 'HCl(aq)',
    category: 'solution',
    description: 'Strong monoprotic acid standard',
    molarity: 1.0,
    molarMass: 36.46,
    densityGPerMl: 1.018,
    ionRatio: { H_plus: 1, Cl_minus: 1 },
    swatchHex: '#e0f2fe',
  },
  {
    id: 'sol-h2so4-05m',
    name: '0.50 M Sulfuric Acid',
    formula: 'H₂SO₄(aq)',
    category: 'solution',
    description: 'Diprotic acid source of H⁺ and SO₄²⁻',
    molarity: 0.5,
    molarMass: 98.08,
    densityGPerMl: 1.031,
    ionRatio: { H_plus: 2, SO4_2minus: 1 },
    swatchHex: '#e0f2fe',
  },
  {
    id: 'sol-ch3cooh-1m',
    name: '1.00 M Acetic Acid',
    formula: 'CH₃COOH(aq)',
    category: 'solution',
    description: 'Weak monoprotic acid (Ka = 1.8×10⁻⁵)',
    molarity: 1.0,
    molarMass: 60.05,
    densityGPerMl: 1.008,
    ionRatio: { CH3COOH: 1 },
    swatchHex: '#f1f5f9',
  },
  {
    id: 'sol-naoh-1m',
    name: '1.00 M Sodium Hydroxide',
    formula: 'NaOH(aq)',
    category: 'solution',
    description: 'Strong base titrant standard',
    molarity: 1.0,
    molarMass: 40.0,
    densityGPerMl: 1.042,
    ionRatio: { Na_plus: 1, OH_minus: 1 },
    swatchHex: '#e2e8f0',
  },
  {
    id: 'sol-agno3-05m',
    name: '0.50 M Silver Nitrate',
    formula: 'AgNO₃(aq)',
    category: 'solution',
    description: 'Precipitates Cl⁻ as AgCl(s) & CrO₄²⁻ as Ag₂CrO₄(s)',
    molarity: 0.5,
    molarMass: 169.87,
    densityGPerMl: 1.07,
    ionRatio: { Ag_plus: 1, NO3_minus: 1 },
    swatchHex: '#cbd5e1',
  },
  {
    id: 'sol-nacl-05m',
    name: '0.50 M Sodium Chloride',
    formula: 'NaCl(aq)',
    category: 'solution',
    description: 'Aqueous chloride ion reagent',
    molarity: 0.5,
    molarMass: 58.44,
    densityGPerMl: 1.02,
    ionRatio: { Na_plus: 1, Cl_minus: 1 },
    swatchHex: '#e0f2fe',
  },
  {
    id: 'sol-cuso4-05m',
    name: '0.50 M Copper(II) Sulfate',
    formula: 'CuSO₄(aq)',
    category: 'solution',
    description: 'Vivid sky-blue Cu²⁺(aq) solution',
    molarity: 0.5,
    molarMass: 159.61,
    densityGPerMl: 1.078,
    ionRatio: { Cu_2plus: 1, SO4_2minus: 1 },
    swatchHex: '#0284c7',
  },
  {
    id: 'sol-fecl3-05m',
    name: '0.50 M Iron(III) Chloride',
    formula: 'FeCl₃(aq)',
    category: 'solution',
    description: 'Amber Fe³⁺ solution; forms rust Fe(OH)₃ with base',
    molarity: 0.5,
    molarMass: 162.2,
    densityGPerMl: 1.065,
    ionRatio: { Fe_3plus: 1, Cl_minus: 3 },
    swatchHex: '#d97706',
  },
  {
    id: 'sol-bacl2-05m',
    name: '0.50 M Barium Chloride',
    formula: 'BaCl₂(aq)',
    category: 'solution',
    description: 'Precipitates sulfate ions as BaSO₄(s)',
    molarity: 0.5,
    molarMass: 208.23,
    densityGPerMl: 1.09,
    ionRatio: { Ba_2plus: 1, Cl_minus: 2 },
    swatchHex: '#e2e8f0',
  },
  {
    id: 'sol-na2so4-05m',
    name: '0.50 M Sodium Sulfate',
    formula: 'Na₂SO₄(aq)',
    category: 'solution',
    description: 'Aqueous sulfate ion source',
    molarity: 0.5,
    molarMass: 142.04,
    densityGPerMl: 1.06,
    ionRatio: { Na_plus: 2, SO4_2minus: 1 },
    swatchHex: '#e0f2fe',
  },
  {
    id: 'sol-pbno3-05m',
    name: '0.50 M Lead(II) Nitrate',
    formula: 'Pb(NO₃)₂(aq)',
    category: 'solution',
    description: 'Forms golden PbI₂(s) precipitate with I⁻',
    molarity: 0.5,
    molarMass: 331.2,
    densityGPerMl: 1.14,
    ionRatio: { Pb_2plus: 1, NO3_minus: 2 },
    swatchHex: '#f1f5f9',
  },
  {
    id: 'sol-ki-05m',
    name: '0.50 M Potassium Iodide',
    formula: 'KI(aq)',
    category: 'solution',
    description: 'Aqueous iodide reagent',
    molarity: 0.5,
    molarMass: 166.0,
    densityGPerMl: 1.06,
    ionRatio: { K_plus: 1, I_minus: 1 },
    swatchHex: '#f8fafc',
  },
  {
    id: 'sol-k2cro4-05m',
    name: '0.50 M Potassium Chromate',
    formula: 'K₂CrO₄(aq)',
    category: 'solution',
    description: 'Yellow chromate reagent / Mohr indicator',
    molarity: 0.5,
    molarMass: 194.19,
    densityGPerMl: 1.07,
    ionRatio: { K_plus: 2, CrO4_2minus: 1 },
    swatchHex: '#facc15',
  },
  {
    id: 'sol-nh3-1m',
    name: '1.00 M Ammonia',
    formula: 'NH₃(aq)',
    category: 'solution',
    description: 'Weak base; forms deep blue [Cu(NH₃)₄]²⁺ complex',
    molarity: 1.0,
    molarMass: 17.03,
    densityGPerMl: 0.992,
    ionRatio: { NH3: 1 },
    swatchHex: '#e2e8f0',
  },

  // Solids
  {
    id: 'sld-khp',
    name: 'KHP Primary Standard',
    formula: 'KHC₈H₄O₄(s)',
    category: 'solid',
    description: 'Monoprotic solid acid standard (204.22 g/mol)',
    molarMass: 204.22,
    ionRatio: { K_plus: 1, HP_minus: 1 },
    swatchHex: '#f8fafc',
  },
  {
    id: 'sld-na2co3',
    name: 'Sodium Carbonate',
    formula: 'Na₂CO₃(s)',
    category: 'solid',
    description: 'Reacts with acids releasing CO₂(g) bubbles (105.99 g/mol)',
    molarMass: 105.99,
    ionRatio: { Na_plus: 2, CO3_2minus: 1 },
    swatchHex: '#f1f5f9',
  },
  {
    id: 'sld-cuso4',
    name: 'Copper(II) Sulfate Hydrate',
    formula: 'CuSO₄·5H₂O(s)',
    category: 'solid',
    description: 'Blue crystalline hydrate (249.68 g/mol)',
    molarMass: 249.68,
    ionRatio: { Cu_2plus: 1, SO4_2minus: 1 },
    swatchHex: '#0284c7',
  },
  {
    id: 'sld-nacl',
    name: 'Sodium Chloride',
    formula: 'NaCl(s)',
    category: 'solid',
    description: 'Soluble halide salt (58.44 g/mol)',
    molarMass: 58.44,
    ionRatio: { Na_plus: 1, Cl_minus: 1 },
    swatchHex: '#ffffff',
  },
  {
    id: 'sld-naoh',
    name: 'Sodium Hydroxide Pellets',
    formula: 'NaOH(s)',
    category: 'solid',
    description: 'Strong solid base; exothermic dissolution (40.00 g/mol)',
    molarMass: 40.0,
    ionRatio: { Na_plus: 1, OH_minus: 1 },
    swatchHex: '#f8fafc',
  },
  {
    id: 'sld-zn',
    name: 'Zinc Granules',
    formula: 'Zn(s)',
    category: 'solid',
    description: 'Reactive metal: displaces H₂(g) or Cu(s) (65.38 g/mol)',
    molarMass: 65.38,
    ionRatio: { Zn_s: 1 },
    swatchHex: '#64748b',
  },
  {
    id: 'sld-mg',
    name: 'Magnesium Ribbon',
    formula: 'Mg(s)',
    category: 'solid',
    description: 'Reactive metal: brisk H₂(g) evolution in acid (24.31 g/mol)',
    molarMass: 24.305,
    ionRatio: { Mg_s: 1 },
    swatchHex: '#94a3b8',
  },
  {
    id: 'sld-caco3',
    name: 'Calcium Carbonate',
    formula: 'CaCO₃(s)',
    category: 'solid',
    description: 'Insoluble carbonate; dissolves in acid with CO₂(g) (100.09 g/mol)',
    molarMass: 100.09,
    ionRatio: { CaCO3_s: 1 },
    swatchHex: '#f1f5f9',
  },

  // Acid-Base Indicators
  {
    id: 'ind-phen',
    name: 'Phenolphthalein',
    formula: 'In(aq)',
    category: 'indicator',
    description: 'Colorless (pH < 8.2) → Vivid Magenta (pH ≥ 8.2)',
    molarMass: 318.32,
    ionRatio: {},
    indicatorId: 'phenolphthalein',
    swatchHex: '#ec4899',
  },
  {
    id: 'ind-btb',
    name: 'Bromothymol Blue',
    formula: 'BTB(aq)',
    category: 'indicator',
    description: 'Yellow (< 6.0) · Green (6.0–7.6) · Blue (> 7.6)',
    molarMass: 624.38,
    ionRatio: {},
    indicatorId: 'bromothymol',
    swatchHex: '#10b981',
  },
  {
    id: 'ind-mo',
    name: 'Methyl Orange',
    formula: 'MO(aq)',
    category: 'indicator',
    description: 'Red (< 3.1) · Orange (3.1–4.4) · Yellow (> 4.4)',
    molarMass: 327.33,
    ionRatio: {},
    indicatorId: 'methyl_orange',
    swatchHex: '#f97316',
  },
];

export const VESSEL_TEMPLATES: Array<{
  kind: VesselKind;
  label: string;
  capacityMl: number;
  tareGrams: number;
}> = [
  { kind: 'beaker', label: '250 mL Beaker', capacityMl: 250, tareGrams: 112.4 },
  { kind: 'flask', label: '250 mL Erlenmeyer Flask', capacityMl: 250, tareGrams: 124.8 },
  { kind: 'burette', label: '50 mL Burette', capacityMl: 50, tareGrams: 46.2 },
  { kind: 'cylinder', label: '100 mL Graduated Cylinder', capacityMl: 100, tareGrams: 78.5 },
  { kind: 'weighboat', label: 'Weighing Boat', capacityMl: 30, tareGrams: 2.15 },
];

export function createVessel(
  kind: VesselKind,
  label: string,
  capacityMl?: number
): LabVessel {
  const tpl = VESSEL_TEMPLATES.find((v) => v.kind === kind) || VESSEL_TEMPLATES[0];
  return {
    id: `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    kind,
    capacityMl: capacityMl ?? tpl.capacityMl,
    tareGrams: tpl.tareGrams,
    waterMl: 0,
    speciesMoles: {},
    indicators: [],
    temperatureC: 22.0,
    lastReactionNotes: [],
    gasEvolvedMoles: {},
  };
}

function addMol(map: Record<string, number>, key: string, delta: number) {
  if (Math.abs(delta) < 1e-12) return;
  const next = (map[key] || 0) + delta;
  if (next <= 1e-10) {
    delete map[key];
  } else {
    map[key] = next;
  }
}

export function reactVesselContents(vessel: LabVessel, extraDeltaHKJ = 0): LabVessel {
  const m: Record<string, number> = { ...vessel.speciesMoles };
  const gases: Record<string, number> = { ...vessel.gasEvolvedMoles };
  const notes: string[] = [];
  let heatReleasedKJ = extraDeltaHKJ;

  // 1. Dissolve CaCO3(s) with H+ -> Ca2+ + H2O + CO2(g)
  if ((m.CaCO3_s || 0) > 1e-8 && (m.H_plus || 0) > 1e-8) {
    const rxn = Math.min(m.CaCO3_s, m.H_plus / 2);
    addMol(m, 'CaCO3_s', -rxn);
    addMol(m, 'H_plus', -2 * rxn);
    addMol(m, 'Ca_2plus', rxn);
    addMol(gases, 'CO2_g', rxn);
    heatReleasedKJ += rxn * 18.0;
    notes.push(`CaCO₃(s) + 2H⁺ → Ca²⁺ + H₂O + CO₂(g)↑ (${(rxn * 1000).toFixed(2)} mmol)`);
  }

  // 2. Aqueous Carbonate CO3^2- + 2H+ -> H2O + CO2(g)
  if ((m.CO3_2minus || 0) > 1e-8 && (m.H_plus || 0) > 1e-8) {
    const rxn = Math.min(m.CO3_2minus, m.H_plus / 2);
    addMol(m, 'CO3_2minus', -rxn);
    addMol(m, 'H_plus', -2 * rxn);
    addMol(gases, 'CO2_g', rxn);
    heatReleasedKJ += rxn * 21.0;
    notes.push(`CO₃²⁻ + 2H⁺ → H₂O + CO₂(g)↑ (${(rxn * 1000).toFixed(2)} mmol)`);
  }

  // 3. Strong Acid–Strong Base Neutralization: H+ + OH- -> H2O (ΔH = -55.8 kJ/mol)
  if ((m.H_plus || 0) > 1e-8 && (m.OH_minus || 0) > 1e-8) {
    const rxn = Math.min(m.H_plus, m.OH_minus);
    addMol(m, 'H_plus', -rxn);
    addMol(m, 'OH_minus', -rxn);
    heatReleasedKJ += rxn * 55.8;
    notes.push(`H⁺ + OH⁻ → H₂O (${(rxn * 1000).toFixed(2)} mmol neutralized)`);
  }

  // 4. Weak Acids + Strong Base: KHP (HP-) & Acetic Acid (CH3COOH)
  if ((m.HP_minus || 0) > 1e-8 && (m.OH_minus || 0) > 1e-8) {
    const rxn = Math.min(m.HP_minus, m.OH_minus);
    addMol(m, 'HP_minus', -rxn);
    addMol(m, 'OH_minus', -rxn);
    addMol(m, 'P_2minus', rxn);
    heatReleasedKJ += rxn * 54.0;
    notes.push(`HC₈H₄O₄⁻ + OH⁻ → C₈H₄O₄²⁻ + H₂O (${(rxn * 1000).toFixed(2)} mmol)`);
  }

  if ((m.CH3COOH || 0) > 1e-8 && (m.OH_minus || 0) > 1e-8) {
    const rxn = Math.min(m.CH3COOH, m.OH_minus);
    addMol(m, 'CH3COOH', -rxn);
    addMol(m, 'OH_minus', -rxn);
    addMol(m, 'CH3COO_minus', rxn);
    heatReleasedKJ += rxn * 55.2;
    notes.push(`CH₃COOH + OH⁻ → CH₃COO⁻ + H₂O (${(rxn * 1000).toFixed(2)} mmol)`);
  }

  // 5. Reactive Metals with Acid: Mg(s), Zn(s) + 2H+ -> M2+ + H2(g)
  if ((m.Mg_s || 0) > 1e-8 && (m.H_plus || 0) > 1e-8) {
    const rxn = Math.min(m.Mg_s, m.H_plus / 2);
    addMol(m, 'Mg_s', -rxn);
    addMol(m, 'H_plus', -2 * rxn);
    addMol(m, 'Mg_2plus', rxn);
    addMol(gases, 'H2_g', rxn);
    heatReleasedKJ += rxn * 467.0;
    notes.push(`Mg(s) + 2H⁺ → Mg²⁺ + H₂(g)↑ (${(rxn * 1000).toFixed(2)} mmol)`);
  }

  if ((m.Zn_s || 0) > 1e-8 && (m.H_plus || 0) > 1e-8) {
    const rxn = Math.min(m.Zn_s, m.H_plus / 2);
    addMol(m, 'Zn_s', -rxn);
    addMol(m, 'H_plus', -2 * rxn);
    addMol(m, 'Zn_2plus', rxn);
    addMol(gases, 'H2_g', rxn);
    heatReleasedKJ += rxn * 154.0;
    notes.push(`Zn(s) + 2H⁺ → Zn²⁺ + H₂(g)↑ (${(rxn * 1000).toFixed(2)} mmol)`);
  }

  // 6. Single Displacement: Zn(s) + Cu2+ -> Zn2+ + Cu(s)
  if ((m.Zn_s || 0) > 1e-8 && (m.Cu_2plus || 0) > 1e-8) {
    const rxn = Math.min(m.Zn_s, m.Cu_2plus);
    addMol(m, 'Zn_s', -rxn);
    addMol(m, 'Cu_2plus', -rxn);
    addMol(m, 'Zn_2plus', rxn);
    addMol(m, 'Cu_s', rxn);
    heatReleasedKJ += rxn * 218.0;
    notes.push(`Zn(s) + Cu²⁺ → Zn²⁺ + Cu(s)↓ (${(rxn * 1000).toFixed(2)} mmol)`);
  }

  // 7. Complexation: Cu2+ + 4NH3 -> [Cu(NH3)4]2+
  if ((m.Cu_2plus || 0) > 1e-8 && (m.NH3 || 0) > 1e-8) {
    const rxn = Math.min(m.Cu_2plus, m.NH3 / 4);
    if (rxn > 1e-7) {
      addMol(m, 'Cu_2plus', -rxn);
      addMol(m, 'NH3', -4 * rxn);
      addMol(m, 'CuNH3_4', rxn);
      notes.push(`Cu²⁺ + 4NH₃ → [Cu(NH₃)₄]²⁺ deep blue complex`);
    }
  }

  // 8. Precipitation Reactions
  // Ag+ + Cl- -> AgCl(s)
  if ((m.Ag_plus || 0) > 1e-8 && (m.Cl_minus || 0) > 1e-8) {
    const rxn = Math.min(m.Ag_plus, m.Cl_minus);
    addMol(m, 'Ag_plus', -rxn);
    addMol(m, 'Cl_minus', -rxn);
    addMol(m, 'AgCl_s', rxn);
    notes.push(`Ag⁺ + Cl⁻ → AgCl(s)↓ (${(rxn * SPECIES_CATALOG.AgCl_s.molarMass).toFixed(3)} g)`);
  }

  // 2Ag+ + CrO4^2- -> Ag2CrO4(s) (occurs after Cl- is consumed!)
  if ((m.Ag_plus || 0) > 1e-8 && (m.CrO4_2minus || 0) > 1e-8) {
    const rxn = Math.min(m.Ag_plus / 2, m.CrO4_2minus);
    addMol(m, 'Ag_plus', -2 * rxn);
    addMol(m, 'CrO4_2minus', -rxn);
    addMol(m, 'Ag2CrO4_s', rxn);
    notes.push(`2Ag⁺ + CrO₄²⁻ → Ag₂CrO₄(s)↓ brick-red (${(rxn * SPECIES_CATALOG.Ag2CrO4_s.molarMass).toFixed(3)} g)`);
  }

  // Ba2+ + SO4^2- -> BaSO4(s)
  if ((m.Ba_2plus || 0) > 1e-8 && (m.SO4_2minus || 0) > 1e-8) {
    const rxn = Math.min(m.Ba_2plus, m.SO4_2minus);
    addMol(m, 'Ba_2plus', -rxn);
    addMol(m, 'SO4_2minus', -rxn);
    addMol(m, 'BaSO4_s', rxn);
    notes.push(`Ba²⁺ + SO₄²⁻ → BaSO₄(s)↓ (${(rxn * SPECIES_CATALOG.BaSO4_s.molarMass).toFixed(3)} g)`);
  }

  // Pb2+ + 2I- -> PbI2(s)
  if ((m.Pb_2plus || 0) > 1e-8 && (m.I_minus || 0) > 1e-8) {
    const rxn = Math.min(m.Pb_2plus, m.I_minus / 2);
    addMol(m, 'Pb_2plus', -rxn);
    addMol(m, 'I_minus', -2 * rxn);
    addMol(m, 'PbI2_s', rxn);
    notes.push(`Pb²⁺ + 2I⁻ → PbI₂(s)↓ golden (${(rxn * SPECIES_CATALOG.PbI2_s.molarMass).toFixed(3)} g)`);
  }

  // Cu2+ + 2OH- -> Cu(OH)2(s)
  if ((m.Cu_2plus || 0) > 1e-8 && (m.OH_minus || 0) > 1e-8) {
    const rxn = Math.min(m.Cu_2plus, m.OH_minus / 2);
    addMol(m, 'Cu_2plus', -rxn);
    addMol(m, 'OH_minus', -2 * rxn);
    addMol(m, 'CuOH2_s', rxn);
    notes.push(`Cu²⁺ + 2OH⁻ → Cu(OH)₂(s)↓ blue (${(rxn * SPECIES_CATALOG.CuOH2_s.molarMass).toFixed(3)} g)`);
  }

  // Fe3+ + 3OH- -> Fe(OH)3(s)
  if ((m.Fe_3plus || 0) > 1e-8 && (m.OH_minus || 0) > 1e-8) {
    const rxn = Math.min(m.Fe_3plus, m.OH_minus / 3);
    addMol(m, 'Fe_3plus', -rxn);
    addMol(m, 'OH_minus', -3 * rxn);
    addMol(m, 'FeOH3_s', rxn);
    notes.push(`Fe³⁺ + 3OH⁻ → Fe(OH)₃(s)↓ rust (${(rxn * SPECIES_CATALOG.FeOH3_s.molarMass).toFixed(3)} g)`);
  }

  // Compute temperature rise q = m * c * ΔT
  const totalSolnMassG = Math.max(1, vessel.waterMl);
  const deltaT = (heatReleasedKJ * 1000) / (totalSolnMassG * 4.184);
  const nextTemp = Math.min(99.5, Math.max(4.0, +(vessel.temperatureC + deltaT).toFixed(2)));

  return {
    ...vessel,
    speciesMoles: m,
    gasEvolvedMoles: gases,
    temperatureC: nextTemp,
    lastReactionNotes: notes.length > 0 ? notes : vessel.lastReactionNotes,
  };
}

export function addReagentToVessel(
  vessel: LabVessel,
  reagent: StockReagent,
  amount: number // mL for solutions, g for solids, ignored (drop) for indicator
): LabVessel {
  if (reagent.category === 'indicator' && reagent.indicatorId) {
    if (vessel.indicators.includes(reagent.indicatorId)) return vessel;
    return {
      ...vessel,
      indicators: [...vessel.indicators, reagent.indicatorId],
    };
  }

  if (amount <= 0) return vessel;

  const nextSpecies = { ...vessel.speciesMoles };
  let nextWaterMl = vessel.waterMl;
  let extraHeatKJ = 0;

  if (reagent.category === 'solution') {
    const addMl = Math.min(amount, Math.max(0, vessel.capacityMl - vessel.waterMl));
    if (addMl <= 0) return vessel;
    nextWaterMl += addMl;
    const liters = addMl / 1000;
    const molFactor = (reagent.molarity || 0) * liters;
    for (const [spId, ratio] of Object.entries(reagent.ionRatio)) {
      addMol(nextSpecies, spId, molFactor * ratio);
    }
  } else if (reagent.category === 'solid') {
    const moles = amount / reagent.molarMass;
    for (const [spId, ratio] of Object.entries(reagent.ionRatio)) {
      addMol(nextSpecies, spId, moles * ratio);
    }
    if (reagent.id === 'sld-naoh') {
      // NaOH(s) enthalpy of solution ~ -44.5 kJ/mol
      extraHeatKJ += moles * 44.5;
    }
  }

  return reactVesselContents(
    {
      ...vessel,
      waterMl: +nextWaterMl.toFixed(3),
      speciesMoles: nextSpecies,
    },
    extraHeatKJ
  );
}

export function transferBetweenVessels(
  source: LabVessel,
  dest: LabVessel,
  pourMl: number
): { source: LabVessel; dest: LabVessel; pouredMl: number } {
  if (source.id === dest.id || source.waterMl <= 0 || pourMl <= 0) {
    return { source, dest, pouredMl: 0 };
  }

  const roomLeft = Math.max(0, dest.capacityMl - dest.waterMl);
  const actualPour = Math.min(pourMl, source.waterMl, roomLeft);
  if (actualPour <= 0) {
    return { source, dest, pouredMl: 0 };
  }

  const frac = actualPour / source.waterMl;
  const nextSrcSpecies = { ...source.speciesMoles };
  const nextDstSpecies = { ...dest.speciesMoles };

  for (const [spId, moles] of Object.entries(source.speciesMoles)) {
    const meta = SPECIES_CATALOG[spId];
    // Solids stay settled unless pouring slurry? In virtual lab, aqueous ions & dissolved molecules pour cleanly
    if (meta?.phase === 's') continue;
    const move = moles * frac;
    addMol(nextSrcSpecies, spId, -move);
    addMol(nextDstSpecies, spId, move);
  }

  const mergedIndicators = Array.from(new Set([...dest.indicators, ...source.indicators]));
  const totalVol = dest.waterMl + actualPour;
  const blendedTemp =
    totalVol > 0
      ? +((dest.temperatureC * dest.waterMl + source.temperatureC * actualPour) / totalVol).toFixed(2)
      : dest.temperatureC;

  const updatedSource: LabVessel = {
    ...source,
    waterMl: +Math.max(0, source.waterMl - actualPour).toFixed(3),
    speciesMoles: nextSrcSpecies,
  };

  const updatedDest = reactVesselContents({
    ...dest,
    waterMl: +totalVol.toFixed(3),
    speciesMoles: nextDstSpecies,
    indicators: mergedIndicators,
    temperatureC: blendedTemp,
  });

  return { source: updatedSource, dest: updatedDest, pouredMl: actualPour };
}

export function computeVesselMetrics(vessel: LabVessel) {
  const liters = vessel.waterMl / 1000;
  const m = vessel.speciesMoles;

  // pH Calculation
  let pH = 7.0;
  if (vessel.waterMl > 0) {
    const hStrong = (m.H_plus || 0) / liters;
    const ohStrong = (m.OH_minus || 0) / liters;
    if (hStrong > 1e-6) {
      pH = -Math.log10(Math.max(1e-14, hStrong));
    } else if (ohStrong > 1e-6) {
      pH = 14 + Math.log10(Math.max(1e-14, ohStrong));
    } else if ((m.CH3COOH || 0) > 1e-7 && (m.CH3COO_minus || 0) > 1e-7) {
      // Buffer pKa(CH3COOH) = 4.74
      pH = 4.74 + Math.log10(m.CH3COO_minus / m.CH3COOH);
    } else if ((m.CH3COOH || 0) > 1e-7) {
      const c = m.CH3COOH / liters;
      const ka = 1.8e-5;
      pH = -Math.log10(Math.sqrt(ka * c));
    } else if ((m.CH3COO_minus || 0) > 1e-7) {
      const c = m.CH3COO_minus / liters;
      const kb = 1e-14 / 1.8e-5;
      pH = 14 + Math.log10(Math.sqrt(kb * c));
    } else if ((m.HP_minus || 0) > 1e-7 && (m.P_2minus || 0) > 1e-7) {
      // KHP pKa2 = 5.41
      pH = 5.41 + Math.log10(m.P_2minus / m.HP_minus);
    } else if ((m.HP_minus || 0) > 1e-7) {
      const c = m.HP_minus / liters;
      const ka2 = 3.9e-6;
      pH = -Math.log10(Math.sqrt(ka2 * c));
    } else if ((m.P_2minus || 0) > 1e-7) {
      const c = m.P_2minus / liters;
      const kb = 1e-14 / 3.9e-6;
      pH = 14 + Math.log10(Math.sqrt(kb * c));
    } else if ((m.NH3 || 0) > 1e-7) {
      const c = m.NH3 / liters;
      const kb = 1.8e-5;
      pH = 14 + Math.log10(Math.sqrt(kb * c));
    } else if ((m.CO3_2minus || 0) > 1e-7) {
      const c = m.CO3_2minus / liters;
      const kb = 2.1e-4;
      pH = 14 + Math.log10(Math.sqrt(kb * c));
    }
  }
  pH = Math.min(14.0, Math.max(0.0, +pH.toFixed(2)));

  // Mass Calculations
  let dissolvedSolidGrams = 0;
  let precipitateGrams = 0;
  const precipitates: Array<{ id: string; formula: string; grams: number; colorHex: string }> = [];

  for (const [spId, moles] of Object.entries(m)) {
    const meta = SPECIES_CATALOG[spId];
    if (!meta || moles <= 1e-9) continue;
    const g = moles * meta.molarMass;
    if (meta.phase === 's') {
      precipitateGrams += g;
      precipitates.push({
        id: spId,
        formula: meta.formula,
        grams: g,
        colorHex: meta.colorHex || '#e2e8f0',
      });
    } else {
      dissolvedSolidGrams += g;
    }
  }

  const waterMassG = vessel.waterMl * 1.0;
  const contentsMassG = waterMassG + dissolvedSolidGrams + precipitateGrams;
  const totalBalanceMassG = vessel.tareGrams + contentsMassG;

  // Solution Visual Color (ions + indicators)
  let liquidColor = 'rgba(186, 230, 253, 0.55)'; // clear water tint
  if ((m.CuNH3_4 || 0) > 1e-5 && vessel.waterMl > 0) {
    const intensity = Math.min(0.92, 0.35 + ((m.CuNH3_4 / liters) * 4));
    liquidColor = `rgba(29, 78, 216, ${intensity.toFixed(2)})`;
  } else if ((m.Cu_2plus || 0) > 1e-5 && vessel.waterMl > 0) {
    const intensity = Math.min(0.85, 0.25 + (m.Cu_2plus / liters) * 1.15);
    liquidColor = `rgba(2, 132, 199, ${intensity.toFixed(2)})`;
  } else if ((m.Fe_3plus || 0) > 1e-5 && vessel.waterMl > 0) {
    const intensity = Math.min(0.85, 0.28 + (m.Fe_3plus / liters) * 1.2);
    liquidColor = `rgba(217, 119, 6, ${intensity.toFixed(2)})`;
  } else if ((m.CrO4_2minus || 0) > 1e-5 && vessel.waterMl > 0) {
    const intensity = Math.min(0.85, 0.35 + (m.CrO4_2minus / liters) * 1.3);
    liquidColor = `rgba(250, 204, 21, ${intensity.toFixed(2)})`;
  } else if (vessel.indicators.length > 0 && vessel.waterMl > 0) {
    if (vessel.indicators.includes('phenolphthalein')) {
      if (pH >= 9.6) liquidColor = 'rgba(219, 39, 119, 0.78)';
      else if (pH >= 8.2) liquidColor = 'rgba(244, 114, 182, 0.45)';
    } else if (vessel.indicators.includes('bromothymol')) {
      if (pH < 6.0) liquidColor = 'rgba(250, 204, 21, 0.72)';
      else if (pH <= 7.6) liquidColor = 'rgba(16, 185, 129, 0.72)';
      else liquidColor = 'rgba(37, 99, 235, 0.75)';
    } else if (vessel.indicators.includes('methyl_orange')) {
      if (pH < 3.1) liquidColor = 'rgba(220, 38, 38, 0.75)';
      else if (pH <= 4.4) liquidColor = 'rgba(249, 115, 22, 0.75)';
      else liquidColor = 'rgba(250, 204, 21, 0.72)';
    }
  }

  return {
    pH,
    contentsMassG,
    precipitateGrams,
    totalBalanceMassG,
    precipitates,
    liquidColor,
    hasGasBubbles: Object.keys(vessel.gasEvolvedMoles).length > 0,
  };
}

export const STOICHIOMETRY_CHALLENGES: StoichiometryChallenge[] = [
  {
    id: 'chal-titration-hcl',
    title: '01. Unknown HCl Concentration by Titration',
    equation: 'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)',
    goal: 'Titrate the 25.0 mL Unknown HCl sample in the flask with 1.00 M NaOH (via the Burette) and Phenolphthalein indicator to reach the pale-pink endpoint (pH ≈ 8.2), then calculate the Unknown HCl molarity.',
    hint: 'At the 1:1 equivalence point, M_HCl × V_HCl = M_NaOH × V_NaOH. Try dispensing small 0.5 mL / 0.1 mL increments near the endpoint!',
    answerLabel: 'Unknown [HCl]',
    answerUnit: 'mol/L (M)',
    expectedValue: 0.48,
    tolerance: 0.03,
    setup: () => {
      const flask: LabVessel = {
        ...createVessel('flask', 'Unknown HCl Flask', 250),
        waterMl: 25.0,
        speciesMoles: {
          H_plus: 0.012, // 0.480 M * 0.025 L
          Cl_minus: 0.012,
        },
        indicators: [],
      };
      const burette: LabVessel = {
        ...createVessel('burette', '1.00 M NaOH Burette', 50),
        waterMl: 50.0,
        speciesMoles: {
          Na_plus: 0.05,
          OH_minus: 0.05,
        },
        indicators: [],
      };
      return {
        vessels: [flask, burette],
        extraReagents: [],
        activeVesselId: flask.id,
      };
    },
  },
  {
    id: 'chal-limiting-pbi2',
    title: '02. Limiting Reagent: Lead(II) Iodide Precipitation',
    equation: 'Pb(NO₃)₂(aq) + 2KI(aq) → PbI₂(s)↓ + 2KNO₃(aq)',
    goal: 'Pour the 20.0 mL 0.50 M Pb(NO₃)₂ and 30.0 mL 0.50 M KI solutions into a single beaker to form golden PbI₂(s). Determine the theoretical mass of PbI₂(s) precipitate formed.',
    hint: 'n(Pb²⁺) = 0.020 × 0.50 = 10.0 mmol; n(I⁻) = 0.030 × 0.50 = 15.0 mmol. Notice the 1:2 stoichiometry: I⁻ is limiting! Mass = 7.5 mmol × 461.01 g/mol.',
    answerLabel: 'Mass of PbI₂(s)',
    answerUnit: 'g',
    expectedValue: 3.458,
    tolerance: 0.1,
    setup: () => {
      const b1: LabVessel = {
        ...createVessel('beaker', 'Beaker A (Pb(NO₃)₂)', 250),
        waterMl: 20.0,
        speciesMoles: { Pb_2plus: 0.01, NO3_minus: 0.02 },
      };
      const b2: LabVessel = {
        ...createVessel('beaker', 'Beaker B (KI)', 250),
        waterMl: 30.0,
        speciesMoles: { K_plus: 0.015, I_minus: 0.015 },
      };
      return {
        vessels: [b1, b2],
        extraReagents: [],
        activeVesselId: b1.id,
      };
    },
  },
  {
    id: 'chal-khp-standard',
    title: '03. Standardizing Unknown NaOH Using Solid KHP',
    equation: 'KHC₈H₄O₄(aq) + NaOH(aq) → KNaC₈H₄O₄(aq) + H₂O(l)',
    goal: 'Dissolve 2.042 g of solid KHP (0.0100 mol) in 50 mL water, add Phenolphthalein, and titrate with the Unknown NaOH Burette until pink to find the Unknown NaOH molarity.',
    hint: 'Moles KHP = 2.042 g / 204.22 g/mol = 0.0100 mol. At equivalence, M_NaOH = 0.0100 mol / V_NaOH(L).',
    answerLabel: 'Unknown [NaOH]',
    answerUnit: 'mol/L (M)',
    expectedValue: 0.625,
    tolerance: 0.035,
    setup: () => {
      const flask: LabVessel = {
        ...createVessel('flask', 'KHP Standardization Flask', 250),
        waterMl: 50.0,
        speciesMoles: { K_plus: 0.01, HP_minus: 0.01 },
        indicators: ['phenolphthalein'],
      };
      const burette: LabVessel = {
        ...createVessel('burette', 'Unknown NaOH Burette', 50),
        waterMl: 50.0,
        speciesMoles: { Na_plus: 0.03125, OH_minus: 0.03125 }, // 0.625 M
      };
      return {
        vessels: [flask, burette],
        extraReagents: [],
        activeVesselId: flask.id,
      };
    },
  },
  {
    id: 'chal-zinc-cuso4',
    title: '04. Single Displacement & Copper Yield (Zn + CuSO₄)',
    equation: 'Zn(s) + CuSO₄(aq) → ZnSO₄(aq) + Cu(s)↓',
    goal: 'Add 1.308 g of Zinc granules (0.0200 mol) to the 50.0 mL 0.50 M CuSO₄ solution (0.0250 mol). Observe the copper deposit and determine the grams of Cu(s) produced.',
    hint: 'Between 0.0200 mol Zn and 0.0250 mol Cu²⁺, Zinc is limiting (0.0200 mol). Mass Cu = 0.0200 mol × 63.546 g/mol.',
    answerLabel: 'Mass of Cu(s) Yield',
    answerUnit: 'g',
    expectedValue: 1.271,
    tolerance: 0.05,
    setup: () => {
      const beaker: LabVessel = {
        ...createVessel('beaker', '0.50 M CuSO₄ Beaker', 250),
        waterMl: 50.0,
        speciesMoles: { Cu_2plus: 0.025, SO4_2minus: 0.025 },
      };
      return {
        vessels: [beaker],
        extraReagents: [],
        activeVesselId: beaker.id,
      };
    },
  },
];
