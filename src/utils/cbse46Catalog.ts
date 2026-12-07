// Complete 46 CBSE Chemistry Virtual Labs Catalog (Class 9, Class 10, Class 11, Class 12)

export type CbseClassLevel = 'Class 9' | 'Class 10' | 'Class 11' | 'Class 12';

export type CbseEngineKind =
  | 'titration'
  | 'salts'
  | 'flame'
  | 'ph'
  | 'stoich'
  | 'kinetics'
  | 'electrochem'
  | 'thermo'
  | 'equilibrium'
  | 'chromatography'
  | 'organic'
  | 'reaction_tube';

export interface CbseLabDef {
  num: number; // 1..46
  id: string;
  classLevel: CbseClassLevel;
  category: string;
  title: string;
  aim: string;
  equation: string;
  engineKind: CbseEngineKind;
  presetKey: string;
}

export interface ReactionStepVisual {
  label: string;
  buttonText: string;
  liquidHex: string;
  solidHex?: string;
  solidLabel?: string;
  gasHex?: string;
  bubbles?: boolean;
  flameHex?: string;
  tyndallBeam?: boolean;
  magnetAttracts?: boolean;
  litmusChange?: string;
  splintResult?: string;
  tempC?: number;
  massG?: number;
  pH?: number;
  observation: string;
  inference: string;
}

export interface ReactionTubeExperiment {
  id: string;
  apparatus: 'beaker' | 'tube' | 'calorimeter' | 'melting';
  vesselLabel: string;
  steps: ReactionStepVisual[];
  mpBpData?: Array<{ tMin: number; tempC: number; state: string }>;
}

export const CBSE_46_LABS: CbseLabDef[] = [
  // ================= CLASS 9 (8 LABS) =================
  {
    num: 1,
    id: 'cbse-01-mixtures',
    classLevel: 'Class 9',
    category: 'Matter & Mixtures',
    title: 'True Solution, Suspension & Colloid',
    aim: 'Prepare a true solution (NaCl), suspension (chalk), and colloid (starch) in water and distinguish by transparency, filtration, and Tyndall laser beam.',
    equation: 'Physical dispersion: True (<1 nm) · Colloid (1–1000 nm) · Suspension (>1000 nm)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-mixtures',
  },
  {
    num: 2,
    id: 'cbse-02-fe-s',
    classLevel: 'Class 9',
    category: 'Mixtures vs Compounds',
    title: 'Mixture vs Compound (Iron + Sulphur)',
    aim: 'Distinguish a mechanical mixture of Fe + S from heated compound FeS using a magnet, CS₂ solvent, and dilute acid.',
    equation: 'Fe(s) + S(s) —Δ→ FeS(s);  FeS + 2HCl → FeCl₂ + H₂S(g)↑',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-fe-s',
  },
  {
    num: 3,
    id: 'cbse-03-fe-cuso4',
    classLevel: 'Class 9',
    category: 'Physical & Chemical Changes',
    title: 'Iron Nail in Copper(II) Sulfate',
    aim: 'Observe single displacement when an iron nail is immersed in aqueous blue CuSO₄.',
    equation: 'Fe(s) + CuSO₄(aq) → FeSO₄(aq) + Cu(s)↓',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-fe-cuso4',
  },
  {
    num: 4,
    id: 'cbse-04-mg-burn',
    classLevel: 'Class 9',
    category: 'Physical & Chemical Changes',
    title: 'Burning Magnesium Ribbon in Air',
    aim: 'Burn magnesium ribbon in air to form MgO ash and test aqueous solution with red litmus.',
    equation: '2Mg(s) + O₂(g) → 2MgO(s);  MgO + H₂O → Mg(OH)₂(aq)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-mg-burn',
  },
  {
    num: 5,
    id: 'cbse-05-zn-h2so4',
    classLevel: 'Class 9',
    category: 'Physical & Chemical Changes',
    title: 'Zinc + Dilute Sulfuric Acid (H₂ Gas)',
    aim: 'React zinc granules with dil. H₂SO₄ and confirm evolved H₂ gas using a burning splint.',
    equation: 'Zn(s) + H₂SO₄(aq) → ZnSO₄(aq) + H₂(g)↑',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-zn-h2so4',
  },
  {
    num: 6,
    id: 'cbse-06-cuso4-heat',
    classLevel: 'Class 9',
    category: 'Physical & Chemical Changes',
    title: 'Heating Copper(II) Sulfate Crystals',
    aim: 'Heat blue hydrated CuSO₄·5H₂O to observe reversible dehydration to white anhydrous CuSO₄.',
    equation: 'CuSO₄·5H₂O(s) ⇌ CuSO₄(s) + 5H₂O(g)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-cuso4-heat',
  },
  {
    num: 7,
    id: 'cbse-07-mp-bp',
    classLevel: 'Class 9',
    category: 'States of Matter',
    title: 'Melting Point of Ice & Boiling Point of Water',
    aim: 'Record temperature vs time plateau during melting of ice (0 °C) and boiling of water (100 °C).',
    equation: 'H₂O(s) —0°C→ H₂O(l) —100°C→ H₂O(g) (Latent Heat Plateaus)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-mp-bp',
  },
  {
    num: 8,
    id: 'cbse-08-mass-conserve',
    classLevel: 'Class 9',
    category: 'Laws of Chemical Combination',
    title: 'Law of Conservation of Mass',
    aim: 'Verify total mass remains constant when BaCl₂ and Na₂SO₄ react inside a sealed flask on a balance.',
    equation: 'BaCl₂(aq) + Na₂SO₄(aq) → BaSO₄(s)↓ + 2NaCl(aq)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-conservation',
  },

  // ================= CLASS 10 (10 LABS) =================
  {
    num: 9,
    id: 'cbse-09-quicklime',
    classLevel: 'Class 10',
    category: 'Types of Reactions',
    title: 'Action of Water on Quicklime (Combination)',
    aim: 'Observe exothermic combination reaction between CaO and water forming slaked lime Ca(OH)₂.',
    equation: 'CaO(s) + H₂O(l) → Ca(OH)₂(aq) + Heat',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-quicklime',
  },
  {
    num: 10,
    id: 'cbse-10-feso4-heat',
    classLevel: 'Class 10',
    category: 'Types of Reactions',
    title: 'Thermal Decomposition of Ferrous Sulfate',
    aim: 'Heat green FeSO₄·7H₂O crystals and observe brown Fe₂O₃ residue with SO₂/SO₃ odor.',
    equation: '2FeSO₄(s) —Δ→ Fe₂O₃(s) + SO₂(g)↑ + SO₃(g)↑',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-feso4-heat',
  },
  {
    num: 11,
    id: 'cbse-11-pbno3-heat',
    classLevel: 'Class 10',
    category: 'Types of Reactions',
    title: 'Thermal Decomposition of Lead(II) Nitrate',
    aim: 'Heat Pb(NO₃)₂ crystals to evolve reddish-brown NO₂ fumes, O₂ gas, and yellow PbO residue.',
    equation: '2Pb(NO₃)₂(s) —Δ→ 2PbO(s) + 4NO₂(g)↑ + O₂(g)↑',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-pbno3-heat',
  },
  {
    num: 12,
    id: 'cbse-12-double-disp',
    classLevel: 'Class 10',
    category: 'Types of Reactions',
    title: 'Double Displacement (Na₂SO₄ + BaCl₂)',
    aim: 'Mix aqueous Na₂SO₄ and BaCl₂ to precipitate insoluble white BaSO₄(s).',
    equation: 'Na₂SO₄(aq) + BaCl₂(aq) → BaSO₄(s)↓ + 2NaCl(aq)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-ba-so4',
  },
  {
    num: 13,
    id: 'cbse-13-ph-samples',
    classLevel: 'Class 10',
    category: 'Acids, Bases & Salts',
    title: 'pH of Samples via Universal Indicator',
    aim: 'Determine pH of dil. HCl, NaOH, ethanoic acid, lemon juice, water, and NaHCO₃.',
    equation: 'pH = −log₁₀[H⁺]  (0–6 Acidic · 7 Neutral · 8–14 Basic)',
    engineKind: 'ph',
    presetKey: 'ph-default',
  },
  {
    num: 14,
    id: 'cbse-14-acid-props',
    classLevel: 'Class 10',
    category: 'Acids, Bases & Salts',
    title: 'Properties of Dilute HCl (Litmus, Zn, Na₂CO₃)',
    aim: 'Study reactions of HCl with litmus, zinc granules (H₂), and solid sodium carbonate (CO₂).',
    equation: 'Zn + 2HCl → ZnCl₂ + H₂↑;  Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂↑',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-acid-props',
  },
  {
    num: 15,
    id: 'cbse-15-base-props',
    classLevel: 'Class 10',
    category: 'Acids, Bases & Salts',
    title: 'Properties of NaOH (Litmus, Zn, Phenolphthalein)',
    aim: 'Study reactions of NaOH with litmus, warmed zinc granules, and phenolphthalein indicator.',
    equation: 'Zn(s) + 2NaOH(aq) —Δ→ Na₂ZnO₂(aq) + H₂(g)↑',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-base-props',
  },
  {
    num: 16,
    id: 'cbse-16-acetic',
    classLevel: 'Class 10',
    category: 'Carbon Compounds',
    title: 'Properties of Acetic Acid (CH₃COOH)',
    aim: 'Test odor, water miscibility, litmus change, and CO₂ evolution with NaHCO₃.',
    equation: 'CH₃COOH + NaHCO₃ → CH₃COONa + H₂O + CO₂(g)↑',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-acetic',
  },
  {
    num: 17,
    id: 'cbse-17-soap-water',
    classLevel: 'Class 10',
    category: 'Carbon Compounds',
    title: 'Cleansing Action of Soap in Soft vs Hard Water',
    aim: 'Compare foam length and curdy Ca²⁺/Mg²⁺ scum formation when shaking soap in soft and hard water.',
    equation: '2C₁₇H₃₅COONa + Ca²⁺ → (C₁₇H₃₅COO)₂Ca(s)↓ + 2Na⁺',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-soap',
  },
  {
    num: 18,
    id: 'cbse-18-ester-10',
    classLevel: 'Class 10',
    category: 'Carbon Compounds',
    title: 'Esterification of Ethanol & Acetic Acid',
    aim: 'Warm ethanol + acetic acid with conc. H₂SO₄ in a water bath to form sweet fruity ethyl acetate.',
    equation: 'CH₃COOH + C₂H₅OH ⇌ CH₃COOC₂H₅ + H₂O',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-ester',
  },

  // ================= CLASS 11 (14 LABS) =================
  {
    num: 19,
    id: 'cbse-19-crystallize',
    classLevel: 'Class 11',
    category: 'Purification Techniques',
    title: 'Crystallization of Impure Copper Sulfate',
    aim: 'Dissolve impure CuSO₄, hot-filter insoluble dirt, concentrate to crystallization point, and cool to pure triclinic crystals.',
    equation: 'CuSO₄(aq) + 5H₂O —cooling→ CuSO₄·5H₂O(s, blue crystals)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-crystal',
  },
  {
    num: 20,
    id: 'cbse-20-na-water',
    classLevel: 'Class 11',
    category: 's-Block Reactivity',
    title: 'Sodium Metal in Water',
    aim: 'Observe vigorous reaction of Na(s) on water with yellow flame ignition and phenolphthalein turning pink.',
    equation: '2Na(s) + 2H₂O(l) → 2NaOH(aq) + H₂(g)↑',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-na-water',
  },
  {
    num: 21,
    id: 'cbse-21-strong-weak-ph',
    classLevel: 'Class 11',
    category: 'Ionic Equilibrium',
    title: 'pH of Strong vs Weak Acid (Same Molarity)',
    aim: 'Compare pH and electrical conductivity of equimolar 0.1 M HCl vs 0.1 M CH₃COOH.',
    equation: 'HCl (α = 100%, pH ≈ 1.0) vs CH₃COOH (Ka = 1.8×10⁻⁵, pH ≈ 2.87)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-strong-weak',
  },
  {
    num: 22,
    id: 'cbse-22-common-ion',
    classLevel: 'Class 11',
    category: 'Ionic Equilibrium',
    title: 'Common-Ion Effect (CH₃COOH + CH₃COONa)',
    aim: 'Measure pH rise when sodium acetate suppresses acetic acid dissociation.',
    equation: 'CH₃COOH ⇌ H⁺ + CH₃COO⁻  (shifted left by CH₃COO⁻)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-common-ion',
  },
  {
    num: 23,
    id: 'cbse-23-eq-fesc',
    classLevel: 'Class 11',
    category: 'Chemical Equilibrium',
    title: 'Equilibrium Shift: Fe³⁺ + SCN⁻ ⇌ [Fe(SCN)]²⁺',
    aim: 'Observe blood-red complex shifts via Le Chatelier’s principle on adding FeCl₃, KSCN, or oxalic acid.',
    equation: 'Fe³⁺(aq, yellow) + SCN⁻(aq) ⇌ [Fe(SCN)]²⁺(aq, blood-red)',
    engineKind: 'equilibrium',
    presetKey: 'eq-fe-scn',
  },
  {
    num: 24,
    id: 'cbse-24-eq-cobalt',
    classLevel: 'Class 11',
    category: 'Chemical Equilibrium',
    title: 'Equilibrium Shift: [Co(H₂O)₆]²⁺ ↔ [CoCl₄]²⁻',
    aim: 'Observe pink ↔ royal-blue shift with Cl⁻ concentration and temperature (ice vs hot water bath).',
    equation: '[Co(H₂O)₆]²⁺(pink) + 4Cl⁻ + Heat ⇌ [CoCl₄]²⁻(blue) + 6H₂O',
    engineKind: 'equilibrium',
    presetKey: 'eq-cobalt',
  },
  {
    num: 25,
    id: 'cbse-25-std-oxalic',
    classLevel: 'Class 11',
    category: 'Volumetric Analysis',
    title: 'Preparation of 0.05 M Standard Oxalic Acid',
    aim: 'Accurately weigh 1.575 g oxalic acid dihydrate and make up to 250 mL in a volumetric flask.',
    equation: 'M = (1.575 g / 126.07 g·mol⁻¹) / 0.250 L = 0.0500 M',
    engineKind: 'stoich',
    presetKey: 'chal-khp-standard',
  },
  {
    num: 26,
    id: 'cbse-26-tit-oxalic',
    classLevel: 'Class 11',
    category: 'Volumetric Analysis',
    title: 'Titration: Oxalic Acid vs Unknown NaOH',
    aim: 'Determine molarity of unknown NaOH by titrating against 0.05 M standard oxalic acid using phenolphthalein.',
    equation: 'H₂C₂O₄ + 2NaOH → Na₂C₂O₄ + 2H₂O',
    engineKind: 'titration',
    presetKey: 'tit-oxalic-naoh',
  },
  {
    num: 27,
    id: 'cbse-27-tit-na2co3',
    classLevel: 'Class 11',
    category: 'Volumetric Analysis',
    title: 'Titration: Standard Na₂CO₃ vs Unknown HCl',
    aim: 'Titrate standard 0.05 M Na₂CO₃ against unknown HCl using Methyl Orange indicator.',
    equation: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂(g)',
    engineKind: 'titration',
    presetKey: 'tit-na2co3-hcl',
  },
  {
    num: 28,
    id: 'cbse-28-tit-hcl',
    classLevel: 'Class 11',
    category: 'Volumetric Analysis',
    title: 'Titration: Unknown HCl vs 0.10 M NaOH',
    aim: 'Determine exact molarity of unknown strong acid HCl using standardized NaOH.',
    equation: 'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)',
    engineKind: 'titration',
    presetKey: 'tit-hcl-naoh',
  },
  {
    num: 29,
    id: 'cbse-29-flame',
    classLevel: 'Class 11',
    category: 'Qualitative Analysis',
    title: 'Flame Test for Metal Cations',
    aim: 'Identify Na⁺, K⁺, Ca²⁺, Sr²⁺, Ba²⁺, Cu²⁺, and Li⁺ using platinum wire loop, Conc. HCl & cobalt glass.',
    equation: 'Mⁿ⁺(excited) → Mⁿ⁺(ground) + hν (Characteristic Line Spectrum)',
    engineKind: 'flame',
    presetKey: 'flame-default',
  },
  {
    num: 30,
    id: 'cbse-30-anions-a',
    classLevel: 'Class 11',
    category: 'Qualitative Salt Analysis',
    title: 'Salt Analysis: Class A Anions (CO₃²⁻)',
    aim: 'Identify volatile Class A carbonate anion via Dil. H₂SO₄ effervescence and limewater test.',
    equation: 'CO₃²⁻ + 2H⁺ → H₂O + CO₂(g)↑;  Ca(OH)₂ + CO₂ → CaCO₃(s)↓',
    engineKind: 'salts',
    presetKey: 'salt-caco3',
  },
  {
    num: 31,
    id: 'cbse-31-anions-b',
    classLevel: 'Class 11',
    category: 'Qualitative Salt Analysis',
    title: 'Salt Analysis: Class B & SO₄²⁻ Anions (Cl⁻, NO₃⁻, SO₄²⁻)',
    aim: 'Identify Cl⁻ (AgNO₃), NO₃⁻ (Conc. H₂SO₄ brown NO₂), and SO₄²⁻ (BaCl₂ insoluble white ppt).',
    equation: 'Ag⁺ + Cl⁻ → AgCl(s)↓;  Ba²⁺ + SO₄²⁻ → BaSO₄(s)↓',
    engineKind: 'salts',
    presetKey: 'salt-pbno3',
  },
  {
    num: 32,
    id: 'cbse-32-cations',
    classLevel: 'Class 11',
    category: 'Qualitative Salt Analysis',
    title: 'Unknown Inorganic Salt Identification (Cation + Anion)',
    aim: 'Perform complete wet & dry analysis on an unknown salt sample to identify both radicals.',
    equation: 'Groups 0–VI Cations (NH₄⁺, Pb²⁺, Cu²⁺, Fe³⁺, Al³⁺, Zn²⁺, Ca²⁺)',
    engineKind: 'salts',
    presetKey: 'unknown',
  },

  // ================= CLASS 12 (14 LABS) =================
  {
    num: 33,
    id: 'cbse-33-lyophilic',
    classLevel: 'Class 12',
    category: 'Surface Chemistry',
    title: 'Preparation of Lyophilic Starch Sol',
    aim: 'Prepare a stable lyophilic starch sol in boiling water and verify Tyndall effect & electrolyte resistance.',
    equation: 'Starch paste + Boiling H₂O → Stable Lyophilic Colloidal Sol',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-lyophilic',
  },
  {
    num: 34,
    id: 'cbse-34-lyophobic',
    classLevel: 'Class 12',
    category: 'Surface Chemistry',
    title: 'Preparation of Lyophobic Fe(OH)₃ Sol',
    aim: 'Hydrolyze FeCl₃ dropwise in boiling water to obtain deep red Fe(OH)₃ sol & test coagulation with NaCl.',
    equation: 'FeCl₃(aq) + 3H₂O(boiling) → Fe(OH)₃(sol) + 3HCl(aq)',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-lyophobic',
  },
  {
    num: 35,
    id: 'cbse-35-kinetics-conc',
    classLevel: 'Class 12',
    category: 'Chemical Kinetics',
    title: 'Kinetics: Na₂S₂O₃ + HCl (Concentration Effect)',
    aim: 'Measure time t for colloidal sulfur to obscure the black cross (✕) as [Na₂S₂O₃] varies; verify Rate ∝ 1/t.',
    equation: 'Na₂S₂O₃(aq) + 2HCl(aq) → 2NaCl + H₂O + SO₂↑ + S(s)↓(colloidal)',
    engineKind: 'kinetics',
    presetKey: 'kin-conc',
  },
  {
    num: 36,
    id: 'cbse-36-kinetics-temp',
    classLevel: 'Class 12',
    category: 'Chemical Kinetics',
    title: 'Kinetics: Na₂S₂O₃ + HCl (Temperature Effect)',
    aim: 'Study reaction rate doubling per ~10 °C temperature rise using the disappearing cross stopwatch.',
    equation: 'k = A·e^(−Ea/RT)  (Rate doubles roughly every +10 °C)',
    engineKind: 'kinetics',
    presetKey: 'kin-temp',
  },
  {
    num: 37,
    id: 'cbse-37-iodine-clock',
    classLevel: 'Class 12',
    category: 'Chemical Kinetics',
    title: 'Iodine Clock Reaction (H₂O₂ + I⁻)',
    aim: 'Time the sudden deep blue-black starch-triiodide color flash as iodide concentration changes.',
    equation: 'H₂O₂ + 2I⁻ + 2H⁺ → I₂ + 2H₂O;  I₂ + Starch → Blue-Black Complex',
    engineKind: 'kinetics',
    presetKey: 'kin-clock',
  },
  {
    num: 38,
    id: 'cbse-38-thermo-neut',
    classLevel: 'Class 12',
    category: 'Thermochemistry',
    title: 'Enthalpy of Neutralization (HCl + NaOH)',
    aim: 'Measure calorimeter ΔT on mixing 1.0 M HCl and 1.0 M NaOH and compute molar enthalpy of neutralization.',
    equation: 'H⁺(aq) + OH⁻(aq) → H₂O(l)   ΔH° = −57.3 kJ/mol',
    engineKind: 'thermo',
    presetKey: 'thermo-neut',
  },
  {
    num: 39,
    id: 'cbse-39-thermo-diss',
    classLevel: 'Class 12',
    category: 'Thermochemistry',
    title: 'Enthalpy of Dissolution (CuSO₄ vs KNO₃)',
    aim: 'Compare exothermic dissolution of CuSO₄(s) and endothermic cooling of KNO₃(s) in a calorimeter.',
    equation: 'KNO₃(s) + aq → K⁺ + NO₃⁻ (ΔH > 0) | CuSO₄(s) + aq → Cu²⁺ + SO₄²⁻ (ΔH < 0)',
    engineKind: 'thermo',
    presetKey: 'thermo-diss',
  },
  {
    num: 40,
    id: 'cbse-40-daniell',
    classLevel: 'Class 12',
    category: 'Electrochemistry',
    title: 'Daniell Cell EMF & Nernst Equation',
    aim: 'Vary [Zn²⁺] and [Cu²⁺] half-cell concentrations and measure E_cell across the KCl salt bridge.',
    equation: 'Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)   E°_cell = 1.100 V',
    engineKind: 'electrochem',
    presetKey: 'daniell',
  },
  {
    num: 41,
    id: 'cbse-41-chrom',
    classLevel: 'Class 12',
    category: 'Chromatography',
    title: 'Paper Chromatography & Rf Values',
    aim: 'Separate leaf chlorophyll pigments or ink dyes on Whatman filter paper and compute Rf values.',
    equation: 'Rf = Distance travelled by component / Distance travelled by solvent front',
    engineKind: 'chromatography',
    presetKey: 'chrom-leaf',
  },
  {
    num: 42,
    id: 'cbse-42-mohr-prep',
    classLevel: 'Class 12',
    category: 'Inorganic Preparations',
    title: "Preparation of Mohr's Salt Double Salt",
    aim: 'Dissolve equimolar FeSO₄·7H₂O & (NH₄)₂SO₄ with dil. H₂SO₄ and crystallize pale-green Mohr’s salt.',
    equation: 'FeSO₄·7H₂O + (NH₄)₂SO₄ → FeSO₄·(NH₄)₂SO₄·6H₂O + H₂O',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-mohr-prep',
  },
  {
    num: 43,
    id: 'cbse-43-alum-prep',
    classLevel: 'Class 12',
    category: 'Inorganic Preparations',
    title: 'Preparation of Potash Alum Crystals',
    aim: 'Combine K₂SO₄ & Al₂(SO₄)₃ solutions and cool slowly to grow octahedral colorless potash alum crystals.',
    equation: 'K₂SO₄ + Al₂(SO₄)₃·18H₂O + 6H₂O → K₂SO₄·Al₂(SO₄)₃·24H₂O',
    engineKind: 'reaction_tube',
    presetKey: 'rxn-alum-prep',
  },
  {
    num: 44,
    id: 'cbse-44-organic-fg',
    classLevel: 'Class 12',
    category: 'Organic Chemistry',
    title: 'Identification of Organic Functional Groups',
    aim: 'Run Br₂ water, Na metal, FeCl₃, Tollens’ silver mirror, Fehling’s, 2,4-DNP, NaHCO₃, and Azo dye tests.',
    equation: 'Alcohol · Phenol · Aldehyde · Ketone · Carboxylic Acid · Primary Amine',
    engineKind: 'organic',
    presetKey: 'org-default',
  },
  {
    num: 45,
    id: 'cbse-45-kmno4-oxalic',
    classLevel: 'Class 12',
    category: 'Redox Titration',
    title: 'Titration: KMnO₄ vs Standard Oxalic Acid (60 °C)',
    aim: 'Titrate warm acidified 0.05 M oxalic acid against unknown KMnO₄ until permanent pale pink endpoint.',
    equation: '2MnO₄⁻ + 5C₂O₄²⁻ + 16H⁺ —60°C→ 2Mn²⁺ + 10CO₂↑ + 8H₂O',
    engineKind: 'titration',
    presetKey: 'tit-kmno4-oxalic',
  },
  {
    num: 46,
    id: 'cbse-46-kmno4-mohr',
    classLevel: 'Class 12',
    category: 'Redox Titration',
    title: "Titration: 0.02 M KMnO₄ vs Mohr's Salt (Fe²⁺)",
    aim: "Determine molarity of unknown Mohr's salt solution by self-indicating KMnO₄ redox titration.",
    equation: 'MnO₄⁻ + 5Fe²⁺ + 8H⁺ → Mn²⁺ + 5Fe³⁺ + 4H₂O',
    engineKind: 'titration',
    presetKey: 'tit-kmno4-fe',
  },
];

// =========================================================================
// REACTION-TUBE STEP-BY-STEP EXPERIMENTS DATA (Covers 26 CBSE Apparatuses)
// =========================================================================
export const REACTION_TUBE_DATA: Record<string, ReactionTubeExperiment> = {
  'rxn-mixtures': {
    id: 'rxn-mixtures',
    apparatus: 'beaker',
    vesselLabel: 'Comparison Beaker',
    steps: [
      {
        label: '1. True Solution (NaCl + Water)',
        buttonText: 'Prepare NaCl True Solution',
        liquidHex: 'rgba(186, 230, 253, 0.45)',
        tyndallBeam: false,
        observation: 'Clear transparent solution; passes cleanly through filter paper; NO Tyndall laser path visible.',
        inference: 'Particle size < 1 nm; homogeneous & stable forever.',
      },
      {
        label: '2. Suspension (Chalk + Water)',
        buttonText: 'Prepare Chalk Suspension',
        liquidHex: 'rgba(241, 245, 249, 0.85)',
        solidHex: '#ffffff',
        solidLabel: 'Chalk settles at bottom',
        tyndallBeam: true,
        observation: 'Opaque milky dispersion; chalk residue remains on filter paper; settles rapidly on standing.',
        inference: 'Particle size > 1000 nm; heterogeneous & unstable.',
      },
      {
        label: '3. Colloid (Starch Sol)',
        buttonText: 'Prepare Starch Colloid',
        liquidHex: 'rgba(226, 232, 240, 0.72)',
        tyndallBeam: true,
        observation: 'Translucent solution; passes through filter paper without residue; strong Tyndall laser beam scatter!',
        inference: 'Particle size 1–1000 nm; stable heterogeneous colloid.',
      },
    ],
  },
  'rxn-fe-s': {
    id: 'rxn-fe-s',
    apparatus: 'tube',
    vesselLabel: 'Hard Glass Test Tube',
    steps: [
      {
        label: '1. Mechanical Mixture (Fe + S)',
        buttonText: 'Mix Fe Filings + S Powder',
        liquidHex: 'rgba(254, 240, 138, 0.35)',
        solidHex: '#71717a',
        solidLabel: 'Grey Fe specks + Yellow S',
        magnetAttracts: true,
        observation: 'Individual yellow sulfur & grey iron particles remain visible; magnet pulls out Iron filings cleanly.',
        inference: 'Physical mixture retains individual component properties.',
      },
      {
        label: '2. Test with CS₂ Solvent',
        buttonText: 'Shake Mixture with CS₂',
        liquidHex: 'rgba(254, 249, 195, 0.75)',
        solidHex: '#52525b',
        solidLabel: 'Insoluble Fe settled',
        observation: 'Yellow sulfur dissolves in CS₂ leaving iron filings behind; evaporates back to sulfur crystals.',
        inference: 'Confirms sulfur is uncombined in the mixture.',
      },
      {
        label: '3. Heat Mixture Strongly (Form FeS)',
        buttonText: 'Heat Strongly (Fe + S → FeS)',
        liquidHex: 'rgba(30, 41, 59, 0.2)',
        solidHex: '#18181b',
        solidLabel: 'Black FeS(s) fused mass',
        flameHex: '#3b82f6',
        magnetAttracts: false,
        observation: 'Mixture glows red-hot forming a uniform black FeS solid. Magnet NO LONGER attracts iron!',
        inference: 'New chemical compound Iron(II) Sulfide formed (evolves rotten-egg H₂S with HCl).',
      },
    ],
  },
  'rxn-fe-cuso4': {
    id: 'rxn-fe-cuso4',
    apparatus: 'beaker',
    vesselLabel: '250 mL Beaker',
    steps: [
      {
        label: '1. Clean Iron Nail in CuSO₄(aq)',
        buttonText: 'Dip Iron Nail in CuSO₄',
        liquidHex: 'rgba(2, 132, 199, 0.72)',
        solidHex: '#64748b',
        solidLabel: 'Silvery Iron Nail',
        observation: 'Solution is vivid sky-blue; clean iron nail immersed.',
        inference: 'Initial state before displacement.',
      },
      {
        label: '2. After 20 Minutes',
        buttonText: 'Wait 20 Minutes (Observe Shift)',
        liquidHex: 'rgba(134, 239, 172, 0.62)',
        solidHex: '#b45309',
        solidLabel: 'Reddish-Brown Cu coating',
        observation: 'Blue CuSO₄ fades to pale green FeSO₄; reddish-brown Cu(s) deposits directly onto the nail!',
        inference: 'Iron is more reactive than Copper and displaces Cu²⁺ ions.',
      },
    ],
  },
  'rxn-mg-burn': {
    id: 'rxn-mg-burn',
    apparatus: 'tube',
    vesselLabel: 'Watch Glass & Burner',
    steps: [
      {
        label: '1. Hold Clean Mg Ribbon in Flame',
        buttonText: 'Ignite Mg Ribbon',
        liquidHex: 'rgba(241, 245, 249, 0.25)',
        solidHex: '#ffffff',
        solidLabel: 'White MgO(s) Ash',
        flameHex: '#ffffff',
        observation: 'Magnesium burns with a dazzling white flame, leaving fluffy white MgO ash in watch glass.',
        inference: 'Synthesis oxidation: 2Mg + O₂ → 2MgO.',
      },
      {
        label: '2. Dissolve Ash & Test Red Litmus',
        buttonText: 'Add Water + Red Litmus',
        liquidHex: 'rgba(226, 232, 240, 0.55)',
        litmusChange: 'Red Litmus turns BLUE',
        pH: 10.2,
        observation: 'MgO partially dissolves forming Mg(OH)₂; red litmus paper turns distinctly BLUE.',
        inference: 'Metallic oxides form basic (alkaline) solutions.',
      },
    ],
  },
  'rxn-zn-h2so4': {
    id: 'rxn-zn-h2so4',
    apparatus: 'tube',
    vesselLabel: 'Conical Reaction Flask',
    steps: [
      {
        label: '1. Drop Zn Granules into Dil. H₂SO₄',
        buttonText: 'Add Zn + Dil. H₂SO₄',
        liquidHex: 'rgba(186, 230, 253, 0.45)',
        solidHex: '#64748b',
        solidLabel: 'Zn granules effervescing',
        bubbles: true,
        tempC: 34.5,
        observation: 'Brisk effervescence of a colorless, odorless gas; flask becomes noticeably warm.',
        inference: 'Active metal displaces hydrogen from dilute acid.',
      },
      {
        label: '2. Burning Splint Test',
        buttonText: 'Bring Burning Splint to Mouth',
        liquidHex: 'rgba(186, 230, 253, 0.45)',
        bubbles: true,
        splintResult: 'Burns with sharp "POP!" sound',
        observation: 'Gas ignites immediately with a characteristic squeaky POP sound!',
        inference: 'Hydrogen gas (H₂) confirmed.',
      },
    ],
  },
  'rxn-cuso4-heat': {
    id: 'rxn-cuso4-heat',
    apparatus: 'tube',
    vesselLabel: 'Dry Boiling Tube',
    steps: [
      {
        label: '1. Heat Blue CuSO₄·5H₂O Crystals',
        buttonText: 'Heat Blue Crystals',
        liquidHex: 'rgba(186, 230, 253, 0.25)',
        solidHex: '#f8fafc',
        solidLabel: 'White Anhydrous CuSO₄',
        flameHex: '#3b82f6',
        observation: 'Blue crystals turn crumbly white; tiny water droplets condense near cool mouth of boiling tube.',
        inference: 'Loss of 5 molecules of water of crystallization.',
      },
      {
        label: '2. Cool & Add 3 Drops of Water',
        buttonText: 'Add Drops of Water',
        liquidHex: 'rgba(2, 132, 199, 0.65)',
        solidHex: '#0284c7',
        solidLabel: 'Re-hydrated Blue CuSO₄·5H₂O',
        tempC: 31.0,
        observation: 'White powder instantly turns vivid sky-blue again with gentle warmth released!',
        inference: 'Reversible hydration (used as chemical moisture test).',
      },
    ],
  },
  'rxn-mp-bp': {
    id: 'rxn-mp-bp',
    apparatus: 'melting',
    vesselLabel: 'Calibrated Heating Beaker',
    steps: [
      {
        label: '1. Crushed Ice Melting Stage',
        buttonText: 'Observe Melting Plateau (0 °C)',
        liquidHex: 'rgba(186, 230, 253, 0.72)',
        solidHex: '#e0f2fe',
        solidLabel: 'Crushed Pure Ice',
        tempC: 0.0,
        observation: 'Thermometer remains steady at 0.0 °C until every last ice crystal melts.',
        inference: 'Melting point of pure ice = 0.0 °C (latent heat of fusion).',
      },
      {
        label: '2. Heating Liquid Water',
        buttonText: 'Heat Water to Boil (100 °C)',
        liquidHex: 'rgba(186, 230, 253, 0.55)',
        bubbles: true,
        flameHex: '#3b82f6',
        tempC: 100.0,
        observation: 'Vigorous rolling boil; thermometer stays locked at 100.0 °C while steam escapes.',
        inference: 'Boiling point of pure water = 100.0 °C at 1 atm.',
      },
    ],
    mpBpData: [
      { tMin: 0, tempC: -4, state: 'Solid Ice' },
      { tMin: 2, tempC: 0, state: 'Ice + Water (Melting)' },
      { tMin: 4, tempC: 0, state: 'Ice + Water (Plateau)' },
      { tMin: 6, tempC: 28, state: 'Liquid Water' },
      { tMin: 8, tempC: 66, state: 'Warming Water' },
      { tMin: 10, tempC: 100, state: 'Boiling Plateau' },
      { tMin: 12, tempC: 100, state: 'Boiling + Steam' },
    ],
  },
  'rxn-conservation': {
    id: 'rxn-conservation',
    apparatus: 'beaker',
    vesselLabel: 'Corked Conical Flask + Ignition Tube',
    steps: [
      {
        label: '1. Weigh Reactants Before Mixing',
        buttonText: 'Place on Digital Balance',
        liquidHex: 'rgba(186, 230, 253, 0.45)',
        massG: 162.45,
        observation: 'Corked flask with separate BaCl₂ & Na₂SO₄ weighs exactly 162.450 g.',
        inference: 'Initial mass m₁ recorded.',
      },
      {
        label: '2. Tilt Flask to Mix & Re-weigh',
        buttonText: 'Tilt & Mix Solutions',
        liquidHex: 'rgba(226, 232, 240, 0.65)',
        solidHex: '#ffffff',
        solidLabel: 'White BaSO₄(s) Precipitate',
        massG: 162.45,
        observation: 'Dense white BaSO₄(s) precipitates immediately; sealed balance still reads 162.450 g!',
        inference: 'Δm = 0.000 g — Law of Conservation of Mass verified.',
      },
    ],
  },
  'rxn-quicklime': {
    id: 'rxn-quicklime',
    apparatus: 'beaker',
    vesselLabel: 'Hard Glass Beaker',
    steps: [
      {
        label: '1. Pour Water Slowly onto Quicklime (CaO)',
        buttonText: 'Add Water to Quicklime',
        liquidHex: 'rgba(241, 245, 249, 0.78)',
        solidHex: '#f8fafc',
        solidLabel: 'Slaked Lime Ca(OH)₂ suspension',
        bubbles: true,
        tempC: 68.4,
        pH: 12.4,
        litmusChange: 'Red Litmus turns Deep BLUE',
        observation: 'Hissing sound, steam vapor, beaker heats sharply to 68.4 °C, forming milky Ca(OH)₂.',
        inference: 'Strongly exothermic combination reaction; limewater is basic.',
      },
    ],
  },
  'rxn-feso4-heat': {
    id: 'rxn-feso4-heat',
    apparatus: 'tube',
    vesselLabel: 'Dry Boiling Tube',
    steps: [
      {
        label: '1. Gentle Heating (Dehydration)',
        buttonText: 'Warm Gently',
        liquidHex: 'rgba(186, 230, 253, 0.2)',
        solidHex: '#f8fafc',
        solidLabel: 'White Anhydrous FeSO₄',
        flameHex: '#3b82f6',
        observation: 'Light green crystals lose water of crystallization and turn dirty white.',
        inference: 'FeSO₄·7H₂O → FeSO₄ + 7H₂O.',
      },
      {
        label: '2. Strong Heating (Decomposition)',
        buttonText: 'Heat Strongly',
        liquidHex: 'rgba(241, 245, 249, 0.15)',
        solidHex: '#7c2d12',
        solidLabel: 'Reddish-Brown Fe₂O₃(s)',
        gasHex: 'rgba(226, 232, 240, 0.55)',
        flameHex: '#3b82f6',
        observation: 'Sharp burning-sulfur smell (SO₂ + SO₃) evolves; reddish-brown Fe₂O₃ powder remains.',
        inference: 'Thermal decomposition of ferrous sulfate.',
      },
    ],
  },
  'rxn-pbno3-heat': {
    id: 'rxn-pbno3-heat',
    apparatus: 'tube',
    vesselLabel: 'Dry Boiling Tube',
    steps: [
      {
        label: '1. Heat Lead(II) Nitrate Strongly',
        buttonText: 'Heat Pb(NO₃)₂ Crystals',
        liquidHex: 'rgba(254, 243, 199, 0.25)',
        solidHex: '#facc15',
        solidLabel: 'Yellow PbO (Litharge) residue',
        gasHex: 'rgba(194, 65, 12, 0.65)',
        flameHex: '#3b82f6',
        splintResult: 'Glowing splint rekindles (O₂ present!)',
        observation: 'Crackling sound; dense reddish-brown NO₂ fumes fill the tube leaving yellow PbO residue.',
        inference: 'Thermal decomposition releasing NO₂(g) and O₂(g).',
      },
    ],
  },
  'rxn-ba-so4': {
    id: 'rxn-ba-so4',
    apparatus: 'tube',
    vesselLabel: 'Reaction Test Tube',
    steps: [
      {
        label: '1. Mix Na₂SO₄(aq) + BaCl₂(aq)',
        buttonText: 'Pour BaCl₂ into Na₂SO₄',
        liquidHex: 'rgba(226, 232, 240, 0.65)',
        solidHex: '#ffffff',
        solidLabel: 'Curdy White BaSO₄(s)',
        observation: 'Instant heavy white precipitate of barium sulfate forms via ion exchange.',
        inference: 'Double displacement precipitation reaction.',
      },
    ],
  },
  'rxn-acid-props': {
    id: 'rxn-acid-props',
    apparatus: 'tube',
    vesselLabel: 'HCl Test Tube',
    steps: [
      {
        label: '1. Test with Litmus Solution',
        buttonText: 'Test Litmus (HCl)',
        liquidHex: 'rgba(239, 68, 68, 0.72)',
        litmusChange: 'Blue Litmus turns RED',
        pH: 1.1,
        observation: 'Blue litmus turns bright red immediately; red litmus remains red.',
        inference: 'HCl is strongly acidic.',
      },
      {
        label: '2. React with Zinc Granules',
        buttonText: 'Add Zn Granules',
        liquidHex: 'rgba(186, 230, 253, 0.5)',
        solidHex: '#64748b',
        solidLabel: 'Zn metal fizzing',
        bubbles: true,
        splintResult: 'Burns with POP sound (H₂)',
        observation: 'Colorless bubbles rise briskly and pop on ignition.',
        inference: 'Acids liberate H₂ gas with active metals.',
      },
      {
        label: '3. React with Solid Na₂CO₃',
        buttonText: 'Add Solid Na₂CO₃',
        liquidHex: 'rgba(186, 230, 253, 0.5)',
        bubbles: true,
        observation: 'Brisk effervescence of CO₂ turns clear limewater milky!',
        inference: 'Acids liberate CO₂ with metal carbonates.',
      },
    ],
  },
  'rxn-base-props': {
    id: 'rxn-base-props',
    apparatus: 'tube',
    vesselLabel: 'NaOH Test Tube',
    steps: [
      {
        label: '1. Test with Litmus & Phenolphthalein',
        buttonText: 'Test Litmus + Phenolphthalein',
        liquidHex: 'rgba(219, 39, 119, 0.78)',
        litmusChange: 'Red Litmus turns BLUE',
        pH: 13.0,
        observation: 'Red litmus turns blue; phenolphthalein turns vivid deep magenta-pink!',
        inference: 'NaOH is a strong alkali.',
      },
      {
        label: '2. Warm with Zinc Granules',
        buttonText: 'Warm NaOH + Zn',
        liquidHex: 'rgba(186, 230, 253, 0.45)',
        solidHex: '#64748b',
        solidLabel: 'Zn dissolving on heating',
        bubbles: true,
        flameHex: '#3b82f6',
        splintResult: 'H₂ burns with POP sound',
        observation: 'On warming, Zn reacts forming soluble sodium zincate + H₂ gas!',
        inference: 'Amphoteric Zn dissolves in strong hot alkali.',
      },
    ],
  },
  'rxn-acetic': {
    id: 'rxn-acetic',
    apparatus: 'tube',
    vesselLabel: 'Acetic Acid Test Tube',
    steps: [
      {
        label: '1. Odor, Water Solubility & Litmus',
        buttonText: 'Mix with Water + Litmus',
        liquidHex: 'rgba(249, 115, 22, 0.65)',
        litmusChange: 'Blue Litmus turns RED',
        pH: 3.1,
        observation: 'Pungent vinegar smell; completely miscible with water; turns blue litmus red.',
        inference: 'Weak monocarboxylic organic acid.',
      },
      {
        label: '2. Add Pinch of NaHCO₃',
        buttonText: 'Add NaHCO₃ Powder',
        liquidHex: 'rgba(186, 230, 253, 0.5)',
        bubbles: true,
        observation: 'Brisk effervescence of CO₂ gas turning limewater milky!',
        inference: 'Distinguishes carboxylic acids from alcohols & phenols.',
      },
    ],
  },
  'rxn-soap': {
    id: 'rxn-soap',
    apparatus: 'tube',
    vesselLabel: 'Shaking Tube Comparison',
    steps: [
      {
        label: '1. Shake Soap in Soft Water',
        buttonText: 'Shake in Soft Water',
        liquidHex: 'rgba(241, 245, 249, 0.78)',
        bubbles: true,
        observation: 'Produces rich, tall (7 cm) persistent lather foam with zero scum.',
        inference: 'No interfering Ca²⁺/Mg²⁺ ions; excellent cleansing.',
      },
      {
        label: '2. Shake Soap in Hard Water (Ca²⁺/Mg²⁺)',
        buttonText: 'Shake in Hard Water',
        liquidHex: 'rgba(226, 232, 240, 0.7)',
        solidHex: '#ffffff',
        solidLabel: 'Curdy white Calcium Stearate Scum',
        observation: 'Almost zero foam! Insoluble white curdy precipitate (scum) floats & settles.',
        inference: 'Ca²⁺/Mg²⁺ precipitate soap anions reducing cleansing power.',
      },
    ],
  },
  'rxn-ester': {
    id: 'rxn-ester',
    apparatus: 'tube',
    vesselLabel: 'Water-Bath Reaction Tube',
    steps: [
      {
        label: '1. Heat Ethanol + CH₃COOH + Conc. H₂SO₄',
        buttonText: 'Heat in 65 °C Water Bath',
        liquidHex: 'rgba(254, 249, 195, 0.62)',
        flameHex: '#3b82f6',
        tempC: 65.0,
        observation: 'Reactants condense smoothly in presence of dehydrating Conc. H₂SO₄.',
        inference: 'Fischer esterification equilibrium pushed forward.',
      },
      {
        label: '2. Pour into Aqueous Na₂CO₃',
        buttonText: 'Quench in Na₂CO₃ Beaker',
        liquidHex: 'rgba(254, 240, 138, 0.52)',
        bubbles: true,
        observation: 'Pleasant sweet fruity pineapple-pear aroma of Ethyl Acetate (CH₃COOC₂H₅) rises!',
        inference: 'Ester formed cleanly.',
      },
    ],
  },
  'rxn-crystal': {
    id: 'rxn-crystal',
    apparatus: 'beaker',
    vesselLabel: 'Crystallization Dish',
    steps: [
      {
        label: '1. Dissolve Impure CuSO₄ & Hot-Filter',
        buttonText: 'Dissolve & Hot Filter',
        liquidHex: 'rgba(2, 132, 199, 0.78)',
        flameHex: '#3b82f6',
        tempC: 85.0,
        observation: 'Insoluble sandy impurities trapped on filter paper; deep blue saturated filtrate collected.',
        inference: 'Hot filtration isolates dissolved Cu²⁺.',
      },
      {
        label: '2. Cool Slowly in Cold Water Bath',
        buttonText: 'Cool & Grow Crystals',
        liquidHex: 'rgba(56, 189, 248, 0.45)',
        solidHex: '#0369a1',
        solidLabel: 'Pure Blue Triclinic CuSO₄·5H₂O Crystals',
        tempC: 16.0,
        observation: 'Sharp, sparkling deep-blue triclinic crystals separate cleanly!',
        inference: 'Solubility drops sharply on cooling leaving soluble impurities in mother liquor.',
      },
    ],
  },
  'rxn-na-water': {
    id: 'rxn-na-water',
    apparatus: 'beaker',
    vesselLabel: 'Water Trough + Phenolphthalein',
    steps: [
      {
        label: '1. Drop Small Piece of Sodium Metal',
        buttonText: 'Drop Na(s) into Water',
        liquidHex: 'rgba(219, 39, 119, 0.76)',
        flameHex: '#f59e0b',
        bubbles: true,
        pH: 13.4,
        tempC: 54.0,
        observation: 'Sodium melts into a silvery sphere darting violently across water, ignites with GOLDEN YELLOW flame, and turns phenolphthalein vivid pink!',
        inference: 'Exothermic H₂ evolution + alkaline NaOH formation.',
      },
    ],
  },
  'rxn-strong-weak': {
    id: 'rxn-strong-weak',
    apparatus: 'tube',
    vesselLabel: '0.10 M Acid Comparison Tube',
    steps: [
      {
        label: '1. Test 0.10 M HCl (Strong Acid)',
        buttonText: 'Test 0.10 M HCl',
        liquidHex: 'rgba(220, 38, 38, 0.78)',
        pH: 1.0,
        observation: 'Universal indicator turns Cherry Red (pH = 1.00); conductivity lamp glows brightly.',
        inference: '100% ionized: [H⁺] = 0.10 M.',
      },
      {
        label: '2. Test 0.10 M CH₃COOH (Weak Acid)',
        buttonText: 'Test 0.10 M CH₃COOH',
        liquidHex: 'rgba(249, 115, 22, 0.78)',
        pH: 2.87,
        observation: 'Universal indicator turns Orange (pH = 2.87); conductivity lamp glows dimly.',
        inference: 'Partially ionized (~1.3%): [H⁺] ≈ 1.34×10⁻³ M.',
      },
    ],
  },
  'rxn-common-ion': {
    id: 'rxn-common-ion',
    apparatus: 'beaker',
    vesselLabel: 'Buffer Equilibrium Beaker',
    steps: [
      {
        label: '1. Initial 0.10 M CH₃COOH + Methyl Orange',
        buttonText: 'Measure Pure 0.1 M CH₃COOH',
        liquidHex: 'rgba(239, 68, 68, 0.74)',
        pH: 2.87,
        observation: 'Acidic pH = 2.87; Methyl Orange indicator shows Red-Orange.',
        inference: 'Initial weak acid dissociation equilibrium.',
      },
      {
        label: '2. Add 0.10 mol Sodium Acetate (CH₃COONa)',
        buttonText: 'Add CH₃COONa (Common Ion)',
        liquidHex: 'rgba(250, 204, 21, 0.75)',
        pH: 4.74,
        observation: 'pH jumps from 2.87 → 4.74 and indicator shifts from Red to Yellow!',
        inference: 'Common CH₃COO⁻ ion shifts equilibrium left, suppressing [H⁺].',
      },
    ],
  },
  'rxn-lyophilic': {
    id: 'rxn-lyophilic',
    apparatus: 'beaker',
    vesselLabel: 'Starch Colloid Beaker',
    steps: [
      {
        label: '1. Pour Starch Paste into Boiling Water',
        buttonText: 'Boil & Disperse Starch',
        liquidHex: 'rgba(226, 232, 240, 0.76)',
        tyndallBeam: true,
        tempC: 96.0,
        observation: 'Translucent opalescent Starch Sol passes filter paper and scatters Tyndall beam cleanly.',
        inference: 'Reversible water-loving (lyophilic) sol resists precipitation with NaCl.',
      },
    ],
  },
  'rxn-lyophobic': {
    id: 'rxn-lyophobic',
    apparatus: 'beaker',
    vesselLabel: 'Boiling Hydrolysis Flask',
    steps: [
      {
        label: '1. Add FeCl₃ Dropwise to Boiling Water',
        buttonText: 'Hydrolyze FeCl₃ in Boiling H₂O',
        liquidHex: 'rgba(153, 27, 27, 0.85)',
        tyndallBeam: true,
        tempC: 99.0,
        observation: 'Deep wine-red transparent Fe(OH)₃ sol forms without sediment; shows crisp Tyndall cone.',
        inference: 'Lyophobic positively charged Fe(OH)₃ colloidal sol.',
      },
      {
        label: '2. Add Few Drops of NaCl Electrolyte',
        buttonText: 'Add NaCl (Test Coagulation)',
        liquidHex: 'rgba(254, 243, 199, 0.45)',
        solidHex: '#7c2d12',
        solidLabel: 'Coagulated Fe(OH)₃ Floc',
        observation: 'Cl⁻ ions immediately neutralize positive sol particles, precipitating reddish-brown floc!',
        inference: 'Lyophobic sols coagulate irreversibly with electrolytes.',
      },
    ],
  },
  'rxn-mohr-prep': {
    id: 'rxn-mohr-prep',
    apparatus: 'beaker',
    vesselLabel: 'Crystallization Dish',
    steps: [
      {
        label: '1. Dissolve FeSO₄ + (NH₄)₂SO₄ + Dil. H₂SO₄',
        buttonText: 'Dissolve & Concentrate',
        liquidHex: 'rgba(134, 239, 172, 0.65)',
        flameHex: '#3b82f6',
        tempC: 75.0,
        observation: 'Dil. H₂SO₄ prevents Fe²⁺ hydrolysis; pale-green clear solution concentrated to crystallization point.',
        inference: 'Equimolar double salt mixture prepared.',
      },
      {
        label: '2. Chill in Ice Bath',
        buttonText: 'Chill & Isolate Crystals',
        liquidHex: 'rgba(187, 247, 208, 0.4)',
        solidHex: '#4ade80',
        solidLabel: "Monoclinic Pale-Green Mohr's Salt Crystals",
        tempC: 10.0,
        observation: 'Lustrous pale-green monoclinic crystals of FeSO₄·(NH₄)₂SO₄·6H₂O separate.',
        inference: 'Air-stable primary standard for KMnO₄ redox titration.',
      },
    ],
  },
  'rxn-alum-prep': {
    id: 'rxn-alum-prep',
    apparatus: 'beaker',
    vesselLabel: 'Crystallization Dish',
    steps: [
      {
        label: '1. Mix K₂SO₄ + Al₂(SO₄)₃ & Concentrate',
        buttonText: 'Heat & Concentrate',
        liquidHex: 'rgba(186, 230, 253, 0.5)',
        flameHex: '#3b82f6',
        tempC: 78.0,
        observation: 'Clear colorless solution concentrated until crystal film forms on glass rod.',
        inference: 'Saturation reached.',
      },
      {
        label: '2. Cool Slowly',
        buttonText: 'Cool & Grow Alum Crystals',
        liquidHex: 'rgba(186, 230, 253, 0.35)',
        solidHex: '#ffffff',
        solidLabel: 'Colorless Octahedral Potash Alum',
        tempC: 12.0,
        observation: 'Transparent, sharp octahedral crystals of K₂SO₄·Al₂(SO₄)₃·24H₂O form!',
        inference: 'Pure double salt isolated.',
      },
    ],
  },
};

// =========================================================================
// ORGANIC FUNCTIONAL GROUP TESTS (CBSE Class 12 #44)
// =========================================================================
export type OrganicGroupKey =
  | 'unsaturation'
  | 'alcohol'
  | 'phenol'
  | 'aldehyde'
  | 'ketone'
  | 'carboxylic'
  | 'amine';

export interface OrganicSampleDef {
  id: string;
  name: string;
  formula: string;
  group: OrganicGroupKey;
  groupLabel: string;
}

export const ORGANIC_SAMPLES: OrganicSampleDef[] = [
  { id: 'org-alkene', name: 'Cyclohexene / Alkene', formula: 'C₆H₁₀', group: 'unsaturation', groupLabel: 'Unsaturation (C=C)' },
  { id: 'org-ethanol', name: 'Ethanol', formula: 'C₂H₅OH', group: 'alcohol', groupLabel: 'Alcohol (-OH)' },
  { id: 'org-phenol', name: 'Phenol', formula: 'C₆H₅OH', group: 'phenol', groupLabel: 'Phenolic (-OH)' },
  { id: 'org-benzaldehyde', name: 'Acetaldehyde', formula: 'CH₃CHO', group: 'aldehyde', groupLabel: 'Aldehyde (-CHO)' },
  { id: 'org-acetone', name: 'Propanone (Acetone)', formula: 'CH₃COCH₃', group: 'ketone', groupLabel: 'Ketone (>C=O)' },
  { id: 'org-acetic', name: 'Acetic Acid', formula: 'CH₃COOH', group: 'carboxylic', groupLabel: 'Carboxylic (-COOH)' },
  { id: 'org-aniline', name: 'Aniline', formula: 'C₆H₅NH₂', group: 'amine', groupLabel: 'Primary Amine (-NH₂)' },
];

export type OrganicReagentId =
  | 'bromine'
  | 'sodium'
  | 'fecl3'
  | 'dnp24'
  | 'tollens'
  | 'nahco3'
  | 'azo';

export const ORGANIC_REAGENTS: Array<{ id: OrganicReagentId; label: string; target: string }> = [
  { id: 'bromine', label: 'Bromine Water (Br₂/H₂O)', target: 'Unsaturation / Phenol' },
  { id: 'sodium', label: 'Dry Sodium Metal (Na)', target: 'Alcohol / Phenol / Acid' },
  { id: 'fecl3', label: 'Neutral FeCl₃(aq)', target: 'Phenolic -OH (Violet!)' },
  { id: 'dnp24', label: '2,4-DNP Reagent', target: 'Carbonyls (Aldehyde & Ketone)' },
  { id: 'tollens', label: "Tollens' Reagent + Warm", target: 'Aldehyde Silver Mirror!' },
  { id: 'nahco3', label: 'Aqueous NaHCO₃', target: 'Carboxylic Acid (CO₂ fizz)' },
  { id: 'azo', label: 'NaNO₂/HCl + β-Naphthol', target: 'Primary Aromatic Amine (Scarlet Dye)' },
];

export function evaluateOrganicTest(
  sample: OrganicSampleDef,
  reagent: OrganicReagentId
): { liquidHex: string; solidHex: string | null; bubbles: boolean; mirror: boolean; observation: string; inference: string } {
  if (reagent === 'bromine') {
    if (sample.group === 'unsaturation') {
      return { liquidHex: 'rgba(226, 232, 240, 0.4)', solidHex: null, bubbles: false, mirror: false, observation: 'Orange-brown color of Bromine water DECOLORIZES instantly!', inference: 'Unsaturated C=C / C≡C bond present.' };
    }
    if (sample.group === 'phenol' || sample.group === 'amine') {
      return { liquidHex: 'rgba(254, 249, 195, 0.45)', solidHex: '#ffffff', bubbles: false, mirror: false, observation: 'Bromine water decolorizes forming dense white 2,4,6-tribromo precipitate!', inference: 'Activated aromatic ring (-OH or -NH₂).' };
    }
    return { liquidHex: 'rgba(217, 119, 6, 0.78)', solidHex: null, bubbles: false, mirror: false, observation: 'Orange-brown Bromine color persists unchanged.', inference: 'Unsaturation absent.' };
  }
  if (reagent === 'sodium') {
    if (sample.group === 'alcohol' || sample.group === 'phenol' || sample.group === 'carboxylic') {
      return { liquidHex: 'rgba(186, 230, 253, 0.45)', solidHex: null, bubbles: true, mirror: false, observation: 'Brisk effervescence of H₂(g) bubbles as active -OH hydrogen is displaced.', inference: 'Active -OH group (Alcohol / Phenol / Acid) indicated.' };
    }
    return { liquidHex: 'rgba(226, 232, 240, 0.4)', solidHex: null, bubbles: false, mirror: false, observation: 'No H₂ gas effervescence.', inference: 'Active acidic/alcoholic -OH absent.' };
  }
  if (reagent === 'fecl3') {
    if (sample.group === 'phenol') {
      return { liquidHex: 'rgba(109, 40, 217, 0.88)', solidHex: null, bubbles: false, mirror: false, observation: 'Intense deep VIOLET-PURPLE coloration appears immediately!', inference: 'Phenolic -OH group CONFIRMED!' };
    }
    return { liquidHex: 'rgba(253, 224, 71, 0.55)', solidHex: null, bubbles: false, mirror: false, observation: 'Pale yellow solution remains; no violet color.', inference: 'Phenolic -OH absent.' };
  }
  if (reagent === 'dnp24') {
    if (sample.group === 'aldehyde' || sample.group === 'ketone') {
      return { liquidHex: 'rgba(254, 215, 170, 0.55)', solidHex: '#ea580c', bubbles: false, mirror: false, observation: 'Bright orange-yellow crystalline hydrazone precipitate forms!', inference: 'Carbonyl group (>C=O) confirmed (Aldehyde or Ketone).' };
    }
    return { liquidHex: 'rgba(253, 186, 116, 0.4)', solidHex: null, bubbles: false, mirror: false, observation: 'No orange-yellow precipitate.', inference: 'Aldehyde / Ketone absent.' };
  }
  if (reagent === 'tollens') {
    if (sample.group === 'aldehyde') {
      return { liquidHex: 'rgba(203, 213, 225, 0.45)', solidHex: '#94a3b8', bubbles: false, mirror: true, observation: 'Shining metallic SILVER MIRROR coats the inner wall of the test tube!', inference: 'Aldehyde (-CHO) CONFIRMED (distinguished from Ketone)!' };
    }
    return { liquidHex: 'rgba(203, 213, 225, 0.35)', solidHex: null, bubbles: false, mirror: false, observation: 'No silver mirror formed even on gentle warming.', inference: 'Aldehyde (-CHO) absent.' };
  }
  if (reagent === 'nahco3') {
    if (sample.group === 'carboxylic') {
      return { liquidHex: 'rgba(186, 230, 253, 0.5)', solidHex: null, bubbles: true, mirror: false, observation: 'Immediate brisk effervescence of CO₂ gas!', inference: 'Carboxylic Acid (-COOH) CONFIRMED!' };
    }
    return { liquidHex: 'rgba(186, 230, 253, 0.4)', solidHex: null, bubbles: false, mirror: false, observation: 'No CO₂ effervescence.', inference: 'Carboxylic (-COOH) absent.' };
  }
  if (reagent === 'azo') {
    if (sample.group === 'amine') {
      return { liquidHex: 'rgba(220, 38, 38, 0.85)', solidHex: '#dc2626', bubbles: false, mirror: false, observation: 'Brilliant scarlet-orange Azo Dye precipitate forms!', inference: 'Primary Aromatic Amine (-NH₂) CONFIRMED!' };
    }
    return { liquidHex: 'rgba(226, 232, 240, 0.4)', solidHex: null, bubbles: false, mirror: false, observation: 'No scarlet azo dye formed.', inference: 'Primary aromatic amine absent.' };
  }
  return { liquidHex: 'rgba(186, 230, 253, 0.4)', solidHex: null, bubbles: false, mirror: false, observation: 'No reaction.', inference: '' };
}
