// 100% Offline Interactive Virtual Chemistry Lab Modules Data & Physicochemical Models
// Upgraded with Core-Up Solution Preparation + Titration-Model pH Math + Systematic Salt Analysis

export interface FlameSaltSample {
  id: string;
  formula: string;
  name: string;
  cation: string;
  flameName: string;
  wavelengthNm: number;
  coreHex: string;
  outerHex: string;
  glowHex: string;
  note: string;
}

export const FLAME_SALTS: FlameSaltSample[] = [
  {
    id: 'flame-na',
    formula: 'NaCl',
    name: 'Sodium Chloride',
    cation: 'Na⁺',
    flameName: 'Persistent Golden Yellow',
    wavelengthNm: 589,
    coreHex: '#fef08a',
    outerHex: '#f59e0b',
    glowHex: 'rgba(245, 158, 11, 0.55)',
    note: 'Intense D-line doublet emission at 589.0 / 589.6 nm.',
  },
  {
    id: 'flame-k',
    formula: 'KCl',
    name: 'Potassium Chloride',
    cation: 'K⁺',
    flameName: 'Lilac / Pale Violet',
    wavelengthNm: 766,
    coreHex: '#f5d0fe',
    outerHex: '#a855f7',
    glowHex: 'rgba(168, 85, 247, 0.50)',
    note: 'Violet-lilac flame viewed clearly through cobalt blue glass.',
  },
  {
    id: 'flame-ca',
    formula: 'CaCl₂',
    name: 'Calcium Chloride',
    cation: 'Ca²⁺',
    flameName: 'Brick Red',
    wavelengthNm: 622,
    coreHex: '#fed7aa',
    outerHex: '#ea580c',
    glowHex: 'rgba(234, 88, 12, 0.52)',
    note: 'Warm brick-red / orange-red emission from CaOH/CaCl bands.',
  },
  {
    id: 'flame-sr',
    formula: 'SrCl₂',
    name: 'Strontium Chloride',
    cation: 'Sr²⁺',
    flameName: 'Crimson Red',
    wavelengthNm: 650,
    coreHex: '#fecaca',
    outerHex: '#dc2626',
    glowHex: 'rgba(220, 38, 38, 0.58)',
    note: 'Deep crimson scarlet characteristic of strontium salts.',
  },
  {
    id: 'flame-ba',
    formula: 'BaCl₂',
    name: 'Barium Chloride',
    cation: 'Ba²⁺',
    flameName: 'Apple Green',
    wavelengthNm: 524,
    coreHex: '#d9f99d',
    outerHex: '#65a30d',
    glowHex: 'rgba(101, 163, 13, 0.52)',
    note: 'Pale yellowish-green ("apple green") emission.',
  },
  {
    id: 'flame-cu',
    formula: 'CuCl₂',
    name: 'Copper(II) Chloride',
    cation: 'Cu²⁺',
    flameName: 'Blue-Green (Peacock)',
    wavelengthNm: 515,
    coreHex: '#a5f3fc',
    outerHex: '#0d9488',
    glowHex: 'rgba(13, 148, 136, 0.58)',
    note: 'Vivid emerald-green core ringed by bright azure blue.',
  },
  {
    id: 'flame-li',
    formula: 'LiCl',
    name: 'Lithium Chloride',
    cation: 'Li⁺',
    flameName: 'Carmine Red',
    wavelengthNm: 671,
    coreHex: '#fbcfe8',
    outerHex: '#e11d48',
    glowHex: 'rgba(225, 29, 72, 0.55)',
    note: 'Bright carmine-rose line spectrum at 670.8 nm.',
  },
];

// --- Qualitative Salt Analysis (Systematic Preliminary + Anion + Group 0-VI Cation Workflow) ---
export type SaltReagentGroup = 'preliminary' | 'anions' | 'cat_0_2' | 'cat_3_6';

export type SaltReagentId =
  | 'dry_heat'
  | 'flame_pt'
  | 'water'
  | 'dil_h2so4'
  | 'conc_h2so4'
  | 'limewater'
  | 'agno3'
  | 'brown_ring'
  | 'bacl2'
  | 'naoh'
  | 'nessler'
  | 'dil_hcl_g1'
  | 'ki'
  | 'h2s_g2'
  | 'k4fecn6'
  | 'nh4oh'
  | 'h2s_g4'
  | 'nh4_2co3_g5'
  | 'k2cro4'
  | 'nh4_oxalate'
  | 'na2hpo4';

export interface SaltReagentDef {
  id: SaltReagentId;
  group: SaltReagentGroup;
  label: string;
  formula: string;
  role: string;
  bottleTint: string;
}

export const SALT_REAGENTS: SaltReagentDef[] = [
  // Preliminary Dry & Solution Prep
  { id: 'dry_heat', group: 'preliminary', label: 'Dry Heating Test', formula: 'Dry Δ Heat', role: 'Sublimate / NO₂ fumes / Decrepitation', bottleTint: '#fed7aa' },
  { id: 'flame_pt', group: 'preliminary', label: 'Pt Wire Flame Test', formula: 'Pt + Conc. HCl', role: 'Volatile chloride emission color', bottleTint: '#fde68a' },
  { id: 'water', group: 'preliminary', label: 'Prepare OS Solution', formula: 'H₂O / Dil. HCl', role: 'Prepare Original Solution (OS)', bottleTint: '#bae6fd' },

  // Anion Analysis (Dil. H₂SO₄, Conc. H₂SO₄, Independent & Confirmatory)
  { id: 'dil_h2so4', group: 'anions', label: 'Dil. Sulfuric Acid', formula: 'Dil. H₂SO₄', role: 'Class A Anion Test (CO₃²⁻ / S²⁻)', bottleTint: '#e0f2fe' },
  { id: 'limewater', group: 'anions', label: 'Limewater Gas Trap', formula: 'Ca(OH)₂(aq)', role: 'Confirms CO₂ from Carbonate', bottleTint: '#f1f5f9' },
  { id: 'conc_h2so4', group: 'anions', label: 'Conc. Sulfuric Acid', formula: 'Conc. H₂SO₄', role: 'Class B Anion Test (Cl⁻, NO₃⁻)', bottleTint: '#fef9c3' },
  { id: 'agno3', group: 'anions', label: 'Silver Nitrate', formula: 'AgNO₃(aq)', role: 'Confirmatory test for Cl⁻', bottleTint: '#cbd5e1' },
  { id: 'brown_ring', group: 'anions', label: 'Brown Ring Test', formula: 'FeSO₄ + H₂SO₄', role: 'Specific Confirmatory for NO₃⁻', bottleTint: '#bbf7d0' },
  { id: 'bacl2', group: 'anions', label: 'Barium Chloride', formula: 'BaCl₂(aq)', role: 'Confirmatory test for SO₄²⁻', bottleTint: '#e2e8f0' },

  // Cation Groups 0, I, II
  { id: 'naoh', group: 'cat_0_2', label: 'Sodium Hydroxide', formula: 'NaOH(aq)', role: 'Group 0 (NH₄⁺) & Hydroxide ppt', bottleTint: '#f1f5f9' },
  { id: 'nessler', group: 'cat_0_2', label: "Nessler's Reagent", formula: 'K₂[HgI₄]', role: 'Confirmatory for NH₄⁺ (brown ppt)', bottleTint: '#fef08a' },
  { id: 'dil_hcl_g1', group: 'cat_0_2', label: 'Group I: Dil. HCl', formula: 'Dil. HCl', role: 'Precipitates Group I PbCl₂(s)', bottleTint: '#e0f2fe' },
  { id: 'ki', group: 'cat_0_2', label: 'Potassium Iodide', formula: 'KI(aq)', role: 'Golden spangles test for Pb²⁺', bottleTint: '#f8fafc' },
  { id: 'h2s_g2', group: 'cat_0_2', label: 'Group II: H₂S + HCl', formula: 'H₂S / Dil. HCl', role: 'Black sulfide ppt for Cu²⁺ / Pb²⁺', bottleTint: '#fef3c7' },
  { id: 'k4fecn6', group: 'cat_0_2', label: 'Pot. Ferrocyanide', formula: 'K₄[Fe(CN)₆]', role: 'Fe³⁺ / Cu²⁺ / Zn²⁺ confirmatory', bottleTint: '#fde68a' },

  // Cation Groups III, IV, V, VI
  { id: 'nh4oh', group: 'cat_3_6', label: 'Group III: NH₄Cl+NH₄OH', formula: 'NH₄OH(aq)', role: 'Precipitates Fe³⁺ / Al³⁺; Cu complex', bottleTint: '#dbeafe' },
  { id: 'h2s_g4', group: 'cat_3_6', label: 'Group IV: H₂S+NH₄OH', formula: 'H₂S / NH₄OH', role: 'White ZnS ppt for Group IV Zn²⁺', bottleTint: '#fef9c3' },
  { id: 'nh4_2co3_g5', group: 'cat_3_6', label: 'Group V: (NH₄)₂CO₃', formula: '(NH₄)₂CO₃', role: 'Precipitates Ba²⁺ / Ca²⁺ carbonates', bottleTint: '#e2e8f0' },
  { id: 'k2cro4', group: 'cat_3_6', label: 'Potassium Chromate', formula: 'K₂CrO₄(aq)', role: 'Yellow BaCrO₄ ppt for Ba²⁺', bottleTint: '#fde047' },
  { id: 'nh4_oxalate', group: 'cat_3_6', label: 'Ammonium Oxalate', formula: '(NH₄)₂C₂O₄', role: 'White CaC₂O₄ ppt for Ca²⁺', bottleTint: '#f1f5f9' },
  { id: 'na2hpo4', group: 'cat_3_6', label: 'Group VI: Na₂HPO₄', formula: 'Na₂HPO₄', role: 'White crystalline MgNH₄PO₄ ppt', bottleTint: '#e0e7ff' },
];

export interface SaltSampleDef {
  id: string;
  formula: string;
  name: string;
  cation: string;
  anion: string;
  cationGroupLabel: string;
  anionGroupLabel: string;
  dryColor: string;
  dryAppearance: string;
  solubleInWater: boolean;
  solutionHex: string;
  dryHeatObs: string;
  flameHex: string | null;
  flameName: string;
}

export const SALT_SAMPLES: SaltSampleDef[] = [
  {
    id: 'salt-nh4cl',
    formula: 'NH₄Cl',
    name: 'Ammonium Chloride',
    cation: 'NH₄⁺',
    anion: 'Cl⁻',
    cationGroupLabel: 'Group 0',
    anionGroupLabel: 'Class B',
    dryColor: '#f8fafc',
    dryAppearance: 'White crystalline powder, odorless when cold',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
    dryHeatObs: 'Sublimes cleanly, depositing a dense white ring on the upper cool walls of the tube.',
    flameHex: null,
    flameName: 'No persistent flame color (sublimes)',
  },
  {
    id: 'salt-nh4co3',
    formula: '(NH₄)₂CO₃',
    name: 'Ammonium Carbonate',
    cation: 'NH₄⁺',
    anion: 'CO₃²⁻',
    cationGroupLabel: 'Group 0',
    anionGroupLabel: 'Class A',
    dryColor: '#f8fafc',
    dryAppearance: 'White crystalline lumps with faint ammoniacal odor',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
    dryHeatObs: 'Volatilizes completely with strong NH₃ + CO₂ smell, leaving zero residue.',
    flameHex: null,
    flameName: 'No characteristic metal flame color',
  },
  {
    id: 'salt-pbno3',
    formula: 'Pb(NO₃)₂',
    name: 'Lead(II) Nitrate',
    cation: 'Pb²⁺',
    anion: 'NO₃⁻',
    cationGroupLabel: 'Group I & II',
    anionGroupLabel: 'Class B',
    dryColor: '#f1f5f9',
    dryAppearance: 'Heavy white translucent crystals',
    solubleInWater: true,
    solutionHex: 'rgba(203, 213, 225, 0.45)',
    dryHeatObs: 'Crackles (decrepitates), emits reddish-brown NO₂ gas, and leaves yellow PbO residue.',
    flameHex: '#93c5fd',
    flameName: 'Pale bluish-white flash (attacks Pt wire)',
  },
  {
    id: 'salt-cuso4',
    formula: 'CuSO₄·5H₂O',
    name: 'Copper(II) Sulfate',
    cation: 'Cu²⁺',
    anion: 'SO₄²⁻',
    cationGroupLabel: 'Group II',
    anionGroupLabel: 'Independent',
    dryColor: '#0284c7',
    dryAppearance: 'Bright blue crystalline salt',
    solubleInWater: true,
    solutionHex: 'rgba(2, 132, 199, 0.65)',
    dryHeatObs: 'Loses 5H₂O condensation droplets and turns into pale white anhydrous CuSO₄ powder.',
    flameHex: '#0d9488',
    flameName: 'Peacock Blue-Green flame',
  },
  {
    id: 'salt-fecl3',
    formula: 'FeCl₃',
    name: 'Iron(III) Chloride',
    cation: 'Fe³⁺',
    anion: 'Cl⁻',
    cationGroupLabel: 'Group III',
    anionGroupLabel: 'Class B',
    dryColor: '#b45309',
    dryAppearance: 'Yellowish-brown deliquescent solid',
    solubleInWater: true,
    solutionHex: 'rgba(217, 119, 6, 0.62)',
    dryHeatObs: 'Melts in moisture and yields acidic vapors, leaving brownish Fe₂O₃ oxide scale.',
    flameHex: '#fbbf24',
    flameName: 'Transient golden sparks',
  },
  {
    id: 'salt-al2so4',
    formula: 'Al₂(SO₄)₃',
    name: 'Aluminium Sulfate',
    cation: 'Al³⁺',
    anion: 'SO₄²⁻',
    cationGroupLabel: 'Group III',
    anionGroupLabel: 'Independent',
    dryColor: '#f1f5f9',
    dryAppearance: 'White crystalline powder',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
    dryHeatObs: 'Swells slightly losing water of crystallization, leaving infusible white Al₂O₃ residue.',
    flameHex: null,
    flameName: 'No characteristic flame color',
  },
  {
    id: 'salt-znso4',
    formula: 'ZnSO₄',
    name: 'Zinc Sulfate',
    cation: 'Zn²⁺',
    anion: 'SO₄²⁻',
    cationGroupLabel: 'Group IV',
    anionGroupLabel: 'Independent',
    dryColor: '#f8fafc',
    dryAppearance: 'Colorless / white needle-like crystals',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
    dryHeatObs: 'Residue turns yellow when hot (ZnO) and reverts to white on cooling!',
    flameHex: '#a5f3fc',
    flameName: 'Faint bluish-green tinge',
  },
  {
    id: 'salt-bacl2',
    formula: 'BaCl₂',
    name: 'Barium Chloride',
    cation: 'Ba²⁺',
    anion: 'Cl⁻',
    cationGroupLabel: 'Group V',
    anionGroupLabel: 'Class B',
    dryColor: '#f8fafc',
    dryAppearance: 'White heavy tabular crystals',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
    dryHeatObs: 'Crackles slightly freeing crystal water without decomposing.',
    flameHex: '#65a30d',
    flameName: 'Grassy Apple-Green flame (524 nm)',
  },
  {
    id: 'salt-caco3',
    formula: 'CaCO₃',
    name: 'Calcium Carbonate',
    cation: 'Ca²⁺',
    anion: 'CO₃²⁻',
    cationGroupLabel: 'Group V',
    anionGroupLabel: 'Class A',
    dryColor: '#f8fafc',
    dryAppearance: 'Fine white amorphous chalky powder',
    solubleInWater: false,
    solutionHex: 'rgba(226, 232, 240, 0.55)',
    dryHeatObs: 'Evolves CO₂ above dull red heat leaving glowing white quicklime (CaO).',
    flameHex: '#ea580c',
    flameName: 'Brick-Red flame (622 nm)',
  },
  {
    id: 'salt-mgso4',
    formula: 'MgSO₄·7H₂O',
    name: 'Magnesium Sulfate',
    cation: 'Mg²⁺',
    anion: 'SO₄²⁻',
    cationGroupLabel: 'Group VI',
    anionGroupLabel: 'Independent',
    dryColor: '#f8fafc',
    dryAppearance: 'Silky white Epsom needle crystals',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
    dryHeatObs: 'Liquefies in water of crystallization and swells to white anhydrous MgSO₄.',
    flameHex: null,
    flameName: 'No characteristic flame color',
  },
];

export const CATION_CHOICES = [
  'NH₄⁺',
  'Pb²⁺',
  'Cu²⁺',
  'Fe³⁺',
  'Al³⁺',
  'Zn²⁺',
  'Ba²⁺',
  'Ca²⁺',
  'Mg²⁺',
];
export const ANION_CHOICES = ['CO₃²⁻', 'Cl⁻', 'SO₄²⁻', 'NO₃⁻'];

export interface SaltReactionVisual {
  liquidHex: string;
  precipitateHex: string | null;
  precipitateLabel: string | null;
  gasColorHex: string | null;
  brownRing?: boolean;
  sublimateRing?: boolean;
  flameOverlayHex?: string | null;
  bubbles: boolean;
  observation: string;
  inference: string;
}

export function evaluateSaltTest(
  salt: SaltSampleDef,
  reagent: SaltReagentId,
  heated: boolean
): SaltReactionVisual {
  if (reagent === 'dry_heat') {
    return {
      liquidHex: 'rgba(241, 245, 249, 0.12)',
      precipitateHex: salt.dryColor,
      precipitateLabel: 'Heated Dry Solid',
      gasColorHex: salt.anion === 'NO₃⁻' ? 'rgba(194, 65, 12, 0.52)' : null,
      sublimateRing: salt.cation === 'NH₄⁺',
      bubbles: false,
      observation: salt.dryHeatObs,
      inference:
        salt.cation === 'NH₄⁺'
          ? 'White sublimate strongly suggests Ammonium (NH₄⁺).'
          : salt.anion === 'NO₃⁻'
            ? 'Reddish-brown NO₂ gas indicates Nitrate (NO₃⁻).'
            : salt.cation === 'Zn²⁺'
              ? 'Yellow-hot / white-cold ZnO points directly to Zinc (Zn²⁺).'
              : 'Record residue color & proceed to flame / acid tests.',
    };
  }

  if (reagent === 'flame_pt') {
    return {
      liquidHex: 'rgba(15, 23, 42, 0.08)',
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      flameOverlayHex: salt.flameHex,
      bubbles: false,
      observation: salt.flameHex
        ? `Platinum loop dipped in HCl paste colors the Bunsen flame: ${salt.flameName}!`
        : `${salt.flameName} observed on platinum wire loop.`,
      inference: salt.flameHex
        ? `Flame signature points to Group V/II cation: ${salt.cation}.`
        : 'Proceed with wet Original Solution cation group separation.',
    };
  }

  if (reagent === 'water') {
    if (salt.solubleInWater) {
      return {
        liquidHex: salt.solutionHex,
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: null,
        bubbles: false,
        observation: `Salt dissolves cleanly in water forming ${salt.cation === 'Cu²⁺' ? 'a bright blue' : salt.cation === 'Fe³⁺' ? 'an amber-yellow' : 'a clear colorless'} Original Solution (OS).`,
        inference:
          salt.cation === 'Cu²⁺' || salt.cation === 'Fe³⁺'
            ? 'Colored transition metal ion present; OS ready for wet group tests.'
            : 'Clear OS prepared. Begin Class A/B Anion & Group 0–VI Cation analysis.',
      };
    }
    return {
      liquidHex: 'rgba(226, 232, 240, 0.45)',
      precipitateHex: '#f8fafc',
      precipitateLabel: 'Insoluble residue (dissolves in Dil. HCl)',
      gasColorHex: null,
      bubbles: false,
      observation:
        'Salt is insoluble in cold water; dissolving in Dil. HCl produces clear OS with CO₂ effervescence.',
      inference: 'Water-insoluble Carbonate (CO₃²⁻) indicated.',
    };
  }

  if (reagent === 'dil_h2so4') {
    if (salt.anion === 'CO₃²⁻') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.5)',
        precipitateHex: salt.cation === 'Ca²⁺' ? '#f8fafc' : null,
        precipitateLabel: salt.cation === 'Ca²⁺' ? 'Slight CaSO₄ turbidity' : null,
        gasColorHex: null,
        bubbles: true,
        observation:
          'Brisk effervescence of a colorless, odorless gas (CO₂)! Pass into Limewater Ca(OH)₂ to confirm.',
        inference: 'Class A Anion Indicated: Carbonate (CO₃²⁻).',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: salt.cation === 'Pb²⁺' || salt.cation === 'Ba²⁺' ? '#f8fafc' : null,
      precipitateLabel:
        salt.cation === 'Pb²⁺'
          ? 'White PbSO₄(s)'
          : salt.cation === 'Ba²⁺'
            ? 'White BaSO₄(s)'
            : null,
      gasColorHex: null,
      bubbles: false,
      observation:
        salt.cation === 'Pb²⁺' || salt.cation === 'Ba²⁺'
          ? `No effervescence, though insoluble white ${salt.cation === 'Pb²⁺' ? 'PbSO₄' : 'BaSO₄'} precipitates.`
          : 'No brisk effervescence or characteristic gas observed with Dil. H₂SO₄.',
      inference: 'Class A volatile anions (CO₃²⁻, S²⁻, SO₃²⁻) are absent.',
    };
  }

  if (reagent === 'limewater') {
    if (salt.anion === 'CO₃²⁻') {
      return {
        liquidHex: 'rgba(248, 250, 252, 0.92)',
        precipitateHex: '#ffffff',
        precipitateLabel: 'Milky White CaCO₃(s)',
        gasColorHex: null,
        bubbles: true,
        observation: 'Limewater turns milky white immediately due to insoluble CaCO₃ suspension!',
        inference: 'Class A Anion Confirmed: Carbonate (CO₃²⁻).',
      };
    }
    return {
      liquidHex: 'rgba(186, 230, 253, 0.35)',
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'Limewater remains completely clear (no CO₂ evolved from this salt).',
      inference: 'Carbonate (CO₃²⁻) absent.',
    };
  }

  if (reagent === 'conc_h2so4') {
    if (salt.anion === 'Cl⁻') {
      return {
        liquidHex: salt.solutionHex,
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: 'rgba(241, 245, 249, 0.72)',
        bubbles: true,
        observation: `${heated ? 'Vigorous' : 'Pungent'} colorless HCl gas evolves; forms dense white NH₄Cl fumes with an NH₄OH-dipped glass rod.`,
        inference: 'Class B Anion Indicated: Chloride (Cl⁻). Confirm with AgNO₃.',
      };
    }
    if (salt.anion === 'NO₃⁻') {
      return {
        liquidHex: 'rgba(254, 243, 199, 0.6)',
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: heated ? 'rgba(194, 65, 12, 0.62)' : 'rgba(234, 88, 12, 0.35)',
        bubbles: true,
        observation: heated
          ? 'Dense reddish-brown NO₂ fumes fill the tube strongly!'
          : 'Faint brown NO₂ vapor appears (warm with Bunsen burner or Cu turnings to intensify).',
        inference: 'Class B Anion Indicated: Nitrate (NO₃⁻). Run Brown Ring Test.',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No pungent fumes or colored vapors evolve even on gentle warming.',
      inference: 'Cl⁻, Br⁻, I⁻, NO₃⁻ absent; test independent Sulfate (SO₄²⁻) with BaCl₂.',
    };
  }

  if (reagent === 'agno3') {
    if (salt.anion === 'Cl⁻') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.6)',
        precipitateHex: '#ffffff',
        precipitateLabel: 'Curdy White AgCl(s)',
        gasColorHex: null,
        bubbles: false,
        observation: 'Thick curdy white AgCl(s) precipitate forms immediately, soluble in excess NH₄OH.',
        inference: 'Chloride (Cl⁻) Confirmatory Test Positive!',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No curdy white precipitate formed with AgNO₃.',
      inference: 'Chloride / Halides absent.',
    };
  }

  if (reagent === 'brown_ring') {
    if (salt.anion === 'NO₃⁻') {
      return {
        liquidHex: 'rgba(187, 247, 208, 0.55)',
        precipitateHex: null,
        precipitateLabel: 'Brown [Fe(H₂O)₅NO]SO₄ Ring',
        gasColorHex: null,
        brownRing: true,
        bubbles: false,
        observation:
          'A distinct dark brown nitroso-iron(II) ring forms right at the acid–aqueous junction!',
        inference: 'Nitrate (NO₃⁻) Confirmatory Test Positive!',
      };
    }
    return {
      liquidHex: 'rgba(187, 247, 208, 0.35)',
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No brown ring appears at the interface of Conc. H₂SO₄ and FeSO₄.',
      inference: 'Nitrate (NO₃⁻) absent.',
    };
  }

  if (reagent === 'bacl2') {
    if (salt.anion === 'SO₄²⁻') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.65)',
        precipitateHex: '#f8fafc',
        precipitateLabel: 'Heavy White BaSO₄(s)',
        gasColorHex: null,
        bubbles: false,
        observation: 'Dense white BaSO₄(s) precipitate forms immediately, insoluble in conc. HCl/HNO₃.',
        inference: 'Independent Anion Sulfate (SO₄²⁻) Confirmed!',
      };
    }
    if (salt.anion === 'CO₃²⁻') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.55)',
        precipitateHex: '#f8fafc',
        precipitateLabel: 'White BaCO₃(s) (Soluble in HCl)',
        gasColorHex: null,
        bubbles: false,
        observation: 'White BaCO₃ precipitate forms, unlike BaSO₄ it dissolves briskly in dil. HCl.',
        inference: 'Carbonate (not Sulfate) produces acid-soluble white BaCO₃.',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'Clear solution; no heavy white BaSO₄ precipitate formed.',
      inference: 'Sulfate (SO₄²⁻) absent.',
    };
  }

  if (reagent === 'naoh') {
    if (salt.cation === 'NH₄⁺') {
      return {
        liquidHex: 'rgba(186, 230, 253, 0.45)',
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: heated ? 'rgba(241, 245, 249, 0.55)' : null,
        bubbles: heated,
        observation: heated
          ? 'Pungent NH₃ gas evolves on heating, turning moist red litmus paper BLUE!'
          : 'Faint ammonia odor; warm over Bunsen burner to expel NH₃ gas.',
        inference: "Group Zero Cation Indicated: NH₄⁺. Confirm with Nessler's Reagent.",
      };
    }
    if (salt.cation === 'Cu²⁺') {
      return {
        liquidHex: 'rgba(186, 230, 253, 0.55)',
        precipitateHex: '#38bdf8',
        precipitateLabel: 'Pale Blue Cu(OH)₂(s)',
        gasColorHex: null,
        bubbles: false,
        observation: 'Sky-blue gelatinous Cu(OH)₂ precipitate forms, insoluble in excess NaOH.',
        inference: 'Group II Cation Cu²⁺ indicated.',
      };
    }
    if (salt.cation === 'Fe³⁺') {
      return {
        liquidHex: 'rgba(254, 243, 199, 0.45)',
        precipitateHex: '#9a3412',
        precipitateLabel: 'Reddish-Brown Fe(OH)₃(s)',
        gasColorHex: null,
        bubbles: false,
        observation: 'Rust-red Fe(OH)₃ precipitate forms immediately, insoluble in excess NaOH.',
        inference: 'Group III Cation Fe³⁺ indicated.',
      };
    }
    if (salt.cation === 'Pb²⁺' || salt.cation === 'Zn²⁺' || salt.cation === 'Al³⁺' || salt.cation === 'Mg²⁺') {
      const amphoteric = salt.cation !== 'Mg²⁺';
      return {
        liquidHex: 'rgba(226, 232, 240, 0.5)',
        precipitateHex: '#f8fafc',
        precipitateLabel: `White ${salt.cation.replace('²⁺', '').replace('³⁺', '')}(OH)ₓ(s)`,
        gasColorHex: null,
        bubbles: false,
        observation: amphoteric
          ? 'White amphoteric hydroxide forms and dissolves in excess NaOH.'
          : 'White Mg(OH)₂ precipitate forms, insoluble in excess NaOH.',
        inference: `Run Group I–VI tests to identify ${salt.cation}.`,
      };
    }
  }

  if (reagent === 'nessler') {
    if (salt.cation === 'NH₄⁺') {
      return {
        liquidHex: 'rgba(254, 240, 138, 0.55)',
        precipitateHex: '#92400e',
        precipitateLabel: 'Reddish-Brown HgO·Hg(NH₂)I',
        gasColorHex: null,
        bubbles: false,
        observation: "Immediate dense reddish-brown precipitate formed with Nessler's reagent!",
        inference: 'Group 0 Cation Ammonium (NH₄⁺) Confirmed!',
      };
    }
    return {
      liquidHex: 'rgba(254, 249, 195, 0.45)',
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No reddish-brown coloration/precipitate observed.',
      inference: 'Group 0 (NH₄⁺) absent; proceed to Group I.',
    };
  }

  if (reagent === 'dil_hcl_g1') {
    if (salt.cation === 'Pb²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.5)',
        precipitateHex: '#ffffff',
        precipitateLabel: 'White PbCl₂(s) (Soluble in Hot H₂O)',
        gasColorHex: null,
        bubbles: false,
        observation: heated
          ? 'White PbCl₂ precipitate dissolves completely in hot water and recrystallizes on cooling!'
          : 'Curdy white PbCl₂(s) precipitate forms in Group I!',
        inference: 'Group I Cation Lead(II) (Pb²⁺) Indicated — confirm with KI.',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: salt.anion === 'CO₃²⁻',
      observation: 'No white Group I chloride precipitate forms with Dil. HCl.',
      inference: 'Group I (Pb²⁺/Ag⁺) absent; proceed to Group II (H₂S in Dil. HCl).',
    };
  }

  if (reagent === 'ki') {
    if (salt.cation === 'Pb²⁺') {
      return {
        liquidHex: 'rgba(254, 240, 138, 0.55)',
        precipitateHex: '#facc15',
        precipitateLabel: 'Golden Yellow PbI₂(s) Spangles',
        gasColorHex: null,
        bubbles: false,
        observation: heated
          ? 'PbI₂ dissolves when heated and settles as glittering "golden rain" crystals on cooling!'
          : 'Bright canary-yellow PbI₂(s) precipitate forms immediately!',
        inference: 'Group I Cation Lead(II) (Pb²⁺) Confirmed!',
      };
    }
    if (salt.cation === 'Cu²⁺') {
      return {
        liquidHex: 'rgba(146, 64, 14, 0.65)',
        precipitateHex: '#f8fafc',
        precipitateLabel: 'White Cu₂I₂ in brown I₂',
        gasColorHex: null,
        bubbles: false,
        observation: 'Brown iodine liberation with off-white Cu₂I₂ precipitate.',
        inference: 'Oxidizing Cu²⁺ ions indicated.',
      };
    }
  }

  if (reagent === 'h2s_g2') {
    if (salt.cation === 'Cu²⁺' || salt.cation === 'Pb²⁺') {
      return {
        liquidHex: 'rgba(148, 163, 184, 0.35)',
        precipitateHex: '#0f172a',
        precipitateLabel: `Black ${salt.cation === 'Cu²⁺' ? 'CuS' : 'PbS'}(s) ppt`,
        gasColorHex: null,
        bubbles: false,
        observation: `Dense black ${salt.cation === 'Cu²⁺' ? 'CuS' : 'PbS'} sulfide precipitate forms in acidic medium!`,
        inference: `Group II Cation ${salt.cation} present; confirm with NH₄OH / K₄[Fe(CN)₆].`,
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No black/yellow sulfide precipitate formed in Dil. HCl + H₂S.',
      inference: 'Group II absent; proceed to Group III (NH₄Cl + NH₄OH).',
    };
  }

  if (reagent === 'k4fecn6') {
    if (salt.cation === 'Fe³⁺') {
      return {
        liquidHex: 'rgba(30, 58, 138, 0.78)',
        precipitateHex: '#1d4ed8',
        precipitateLabel: 'Prussian Blue Fe₄[Fe(CN)₆]₃',
        gasColorHex: null,
        bubbles: false,
        observation: 'Intense Prussian Blue precipitate forms immediately!',
        inference: 'Group III Cation Iron(III) (Fe³⁺) Confirmed!',
      };
    }
    if (salt.cation === 'Cu²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.45)',
        precipitateHex: '#7c2d12',
        precipitateLabel: 'Chocolate Brown Cu₂[Fe(CN)₆]',
        gasColorHex: null,
        bubbles: false,
        observation: 'Dense chocolate-brown Cu₂[Fe(CN)₆] precipitate forms!',
        inference: 'Group II Cation Copper(II) (Cu²⁺) Confirmed!',
      };
    }
    if (salt.cation === 'Zn²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.5)',
        precipitateHex: '#e0f2fe',
        precipitateLabel: 'Bluish-White K₂Zn₃[Fe(CN)₆]₂',
        gasColorHex: null,
        bubbles: false,
        observation: 'Bluish-white ferrocyanide precipitate insoluble in dilute acids.',
        inference: 'Group IV Cation Zinc (Zn²⁺) Confirmed!',
      };
    }
  }

  if (reagent === 'nh4oh') {
    if (salt.cation === 'Cu²⁺') {
      return {
        liquidHex: 'rgba(29, 78, 216, 0.88)',
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: null,
        bubbles: false,
        observation: 'Deep royal-blue [Cu(NH₃)₄]²⁺ tetraammine copper(II) complex forms!',
        inference: 'Copper(II) (Cu²⁺) Confirmed!',
      };
    }
    if (salt.cation === 'Fe³⁺') {
      return {
        liquidHex: 'rgba(254, 243, 199, 0.4)',
        precipitateHex: '#9a3412',
        precipitateLabel: 'Reddish-Brown Fe(OH)₃(s)',
        gasColorHex: null,
        bubbles: false,
        observation: 'Reddish-brown Fe(OH)₃ precipitate forms in Group III (insoluble in excess).',
        inference: 'Group III Cation Fe³⁺ Indicated — confirm with K₄[Fe(CN)₆].',
      };
    }
    if (salt.cation === 'Al³⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.55)',
        precipitateHex: '#f1f5f9',
        precipitateLabel: 'Gelatinous White Al(OH)₃',
        gasColorHex: null,
        bubbles: false,
        observation: 'Gelatinous translucent white Al(OH)₃ floats in Group III, insoluble in excess NH₄OH.',
        inference: 'Group III Cation Aluminium (Al³⁺) Confirmed!',
      };
    }
    if (salt.cation === 'Zn²⁺') {
      return {
        liquidHex: 'rgba(186, 230, 253, 0.45)',
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: null,
        bubbles: false,
        observation: 'White Zn(OH)₂ dissolves readily in excess NH₄OH forming clear [Zn(NH₃)₄]²⁺.',
        inference: 'Group III absent; proceed to Group IV (pass H₂S).',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No Group III hydroxide precipitate formed in NH₄Cl + NH₄OH.',
      inference: 'Group III (Fe³⁺, Al³⁺) absent; proceed to Group IV.',
    };
  }

  if (reagent === 'h2s_g4') {
    if (salt.cation === 'Zn²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.55)',
        precipitateHex: '#f1f5f9',
        precipitateLabel: 'Dirty-White ZnS(s) ppt',
        gasColorHex: null,
        bubbles: false,
        observation: 'Dirty-white flocculent ZnS(s) sulfide precipitates in ammoniacal medium!',
        inference: 'Group IV Cation Zinc (Zn²⁺) Indicated — confirm with K₄[Fe(CN)₆].',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No Group IV sulfide precipitate formed in NH₄OH + H₂S.',
      inference: 'Group IV absent; proceed to Group V ((NH₄)₂CO₃).',
    };
  }

  if (reagent === 'nh4_2co3_g5') {
    if (salt.cation === 'Ba²⁺' || salt.cation === 'Ca²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.55)',
        precipitateHex: '#ffffff',
        precipitateLabel: `White ${salt.cation === 'Ba²⁺' ? 'BaCO₃' : 'CaCO₃'}(s) ppt`,
        gasColorHex: null,
        bubbles: false,
        observation: `White Group V carbonate precipitate (${salt.cation === 'Ba²⁺' ? 'BaCO₃' : 'CaCO₃'}) settles cleanly!`,
        inference: `Group V Cation ${salt.cation} Indicated — separate via K₂CrO₄ vs (NH₄)₂C₂O₄.`,
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No white carbonate precipitate formed in Group V.',
      inference: 'Group V (Ba²⁺, Sr²⁺, Ca²⁺) absent; proceed to Group VI (Mg²⁺).',
    };
  }

  if (reagent === 'k2cro4') {
    if (salt.cation === 'Ba²⁺' || salt.cation === 'Pb²⁺') {
      return {
        liquidHex: 'rgba(254, 240, 138, 0.65)',
        precipitateHex: '#eab308',
        precipitateLabel: `Yellow ${salt.cation === 'Ba²⁺' ? 'BaCrO₄' : 'PbCrO₄'}(s)`,
        gasColorHex: null,
        bubbles: false,
        observation: 'Dense canary-yellow chromate precipitate forms immediately in acetic acid buffer!',
        inference: `Confirmatory Positive for ${salt.cation}!`,
      };
    }
    return {
      liquidHex: 'rgba(254, 240, 138, 0.45)',
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'Clear yellow solution; no insoluble chromate ppt.',
      inference: 'Ba²⁺ absent.',
    };
  }

  if (reagent === 'nh4_oxalate') {
    if (salt.cation === 'Ca²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.55)',
        precipitateHex: '#ffffff',
        precipitateLabel: 'White Crystalline CaC₂O₄(s)',
        gasColorHex: null,
        bubbles: false,
        observation: 'Fine white crystalline Calcium Oxalate precipitate insoluble in acetic acid!',
        inference: 'Group V Cation Calcium (Ca²⁺) Confirmed!',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No white oxalate precipitate observed.',
      inference: 'Ca²⁺ absent.',
    };
  }

  if (reagent === 'na2hpo4') {
    if (salt.cation === 'Mg²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.55)',
        precipitateHex: '#f8fafc',
        precipitateLabel: 'White Crystalline MgNH₄PO₄(s)',
        gasColorHex: null,
        bubbles: false,
        observation:
          'Scratching the inner wall with a glass rod yields white crystalline MgNH₄PO₄!',
        inference: 'Group VI Cation Magnesium (Mg²⁺) Confirmed!',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No white MgNH₄PO₄ crystalline precipitate formed.',
      inference: 'Mg²⁺ absent.',
    };
  }

  return {
    liquidHex: salt.solutionHex,
    precipitateHex: null,
    precipitateLabel: null,
    gasColorHex: null,
    bubbles: false,
    observation: 'No characteristic precipitate or color change observed with this reagent.',
    inference: 'Proceed to the next systematic group reagent.',
  };
}

// --- Interactive Core-Up Titration Presets & Physicochemical Model ---
export type IndicatorOptionId = 'phenolphthalein' | 'methyl_orange' | 'self';

export interface TitrationPrepSpec {
  prepTarget: 'burette' | 'flask';
  soluteName: string;
  soluteFormula: string;
  molarMass: number;
  targetMassG: number; // mass for 250 mL volumetric flask
  volumetricFlaskMl: number;
  requiresDilH2SO4: boolean;
  requiresWarm60C: boolean;
  recommendedIndicator: IndicatorOptionId;
}

export interface TitrationPreset {
  id: string;
  title: string;
  type: 'acid-base' | 'redox';
  equation: string;
  buretteLabel: string;
  buretteMolarity: number; // nominal mol/L
  buretteColorHex: string;
  flaskLabel: string;
  flaskVolumeMl: number;
  hiddenAnalyteMolarity: number;
  buretteToAnalyteRatio: number;
  expectedAnswerMolarity?: number;
  answerPrompt?: string;
  indicatorName: string;
  preColorHex: string;
  endpointColorHex: string;
  overColorHex: string;
  hint: string;
  prep: TitrationPrepSpec;
}

export const TITRATION_PRESETS: TitrationPreset[] = [
  {
    id: 'tit-hcl-naoh',
    title: 'Strong Acid–Strong Base: Unknown HCl vs Standard NaOH',
    type: 'acid-base',
    equation: 'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)',
    buretteLabel: 'Prepared NaOH',
    buretteMolarity: 0.1,
    buretteColorHex: 'rgba(186, 230, 253, 0.65)',
    flaskLabel: '20.0 mL Unknown HCl',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.115,
    buretteToAnalyteRatio: 1,
    expectedAnswerMolarity: 0.115,
    answerPrompt: 'Unknown [HCl]',
    indicatorName: 'Phenolphthalein',
    preColorHex: 'rgba(203, 213, 225, 0.35)',
    endpointColorHex: 'rgba(244, 114, 182, 0.45)',
    overColorHex: 'rgba(219, 39, 119, 0.85)',
    hint: 'Endpoint occurs at 1:1 equivalence: M_HCl = (M_NaOH_prepared × V_NaOH) / 20.0.',
    prep: {
      prepTarget: 'burette',
      soluteName: 'Sodium Hydroxide Pellets',
      soluteFormula: 'NaOH',
      molarMass: 40.0,
      targetMassG: 1.0, // 1.00 g / (40 * 0.25 L) = 0.100 M
      volumetricFlaskMl: 250,
      requiresDilH2SO4: false,
      requiresWarm60C: false,
      recommendedIndicator: 'phenolphthalein',
    },
  },
  {
    id: 'tit-oxalic-naoh',
    title: 'Standard Oxalic Acid vs Unknown NaOH (1:2 Titration)',
    type: 'acid-base',
    equation: 'H₂C₂O₄(aq) + 2NaOH(aq) → Na₂C₂O₄(aq) + 2H₂O(l)',
    buretteLabel: 'Prepared Oxalic Acid',
    buretteMolarity: 0.05,
    buretteColorHex: 'rgba(186, 230, 253, 0.65)',
    flaskLabel: '20.0 mL Unknown NaOH',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.092,
    buretteToAnalyteRatio: 0.5,
    expectedAnswerMolarity: 0.092,
    answerPrompt: 'Unknown [NaOH]',
    indicatorName: 'Phenolphthalein',
    preColorHex: 'rgba(219, 39, 119, 0.78)',
    endpointColorHex: 'rgba(244, 114, 182, 0.25)',
    overColorHex: 'rgba(203, 213, 225, 0.35)',
    hint: 'Oxalic acid is diprotic (H₂C₂O₄). Use 2 × M_acid_prepared × V_acid = M_NaOH × V_NaOH.',
    prep: {
      prepTarget: 'burette',
      soluteName: 'Oxalic Acid Dihydrate',
      soluteFormula: 'H₂C₂O₄·2H₂O',
      molarMass: 126.07,
      targetMassG: 1.576, // ~0.050 M in 250 mL
      volumetricFlaskMl: 250,
      requiresDilH2SO4: false,
      requiresWarm60C: false,
      recommendedIndicator: 'phenolphthalein',
    },
  },
  {
    id: 'tit-kmno4-fe',
    title: "Redox Titration: Standard KMnO₄ vs Unknown Mohr's Salt (Fe²⁺)",
    type: 'redox',
    equation: 'MnO₄⁻ + 5Fe²⁺ + 8H⁺ → Mn²⁺ + 5Fe³⁺ + 4H₂O',
    buretteLabel: 'Prepared KMnO₄',
    buretteMolarity: 0.02,
    buretteColorHex: 'rgba(147, 51, 234, 0.90)',
    flaskLabel: "20.0 mL Fe²⁺ + Dil. H₂SO₄",
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.105,
    buretteToAnalyteRatio: 0.2,
    expectedAnswerMolarity: 0.105,
    answerPrompt: "Unknown [Mohr's Salt]",
    indicatorName: 'Self-Indicator (KMnO₄)',
    preColorHex: 'rgba(220, 252, 231, 0.42)',
    endpointColorHex: 'rgba(244, 114, 182, 0.48)',
    overColorHex: 'rgba(147, 51, 234, 0.85)',
    hint: 'Purple KMnO₄ is a self-indicator in acidic H₂SO₄! M(Fe²⁺) = 5 × M(KMnO₄_prepared) × V(KMnO₄) / 20.0.',
    prep: {
      prepTarget: 'burette',
      soluteName: 'Potassium Permanganate',
      soluteFormula: 'KMnO₄',
      molarMass: 158.03,
      targetMassG: 0.79, // 0.020 M in 250 mL
      volumetricFlaskMl: 250,
      requiresDilH2SO4: true,
      requiresWarm60C: false,
      recommendedIndicator: 'self',
    },
  },
  {
    id: 'tit-na2co3-hcl',
    title: 'Class 11: Standard Na₂CO₃ (250 mL) vs Unknown HCl',
    type: 'acid-base',
    equation: 'Na₂CO₃(aq) + 2HCl(aq) → 2NaCl(aq) + H₂O + CO₂(g)↑',
    buretteLabel: 'Unknown HCl',
    buretteMolarity: 0.125,
    buretteColorHex: 'rgba(186, 230, 253, 0.65)',
    flaskLabel: '20.0 mL Standard Na₂CO₃',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.05,
    buretteToAnalyteRatio: 2,
    expectedAnswerMolarity: 0.125,
    answerPrompt: 'Unknown [HCl]',
    indicatorName: 'Methyl Orange',
    preColorHex: 'rgba(250, 204, 21, 0.78)',
    endpointColorHex: 'rgba(249, 115, 22, 0.80)',
    overColorHex: 'rgba(220, 38, 38, 0.82)',
    hint: 'Weigh Anhydrous Na₂CO₃ to prepare standard flask solution, pipette 20 mL, and titrate with Unknown HCl using Methyl Orange: M_HCl = (2 × M_Na2CO3_prepared × 20.0) / V_HCl.',
    prep: {
      prepTarget: 'flask',
      soluteName: 'Anhydrous Sodium Carbonate',
      soluteFormula: 'Na₂CO₃',
      molarMass: 105.99,
      targetMassG: 1.325, // 0.050 M in 250 mL
      volumetricFlaskMl: 250,
      requiresDilH2SO4: false,
      requiresWarm60C: false,
      recommendedIndicator: 'methyl_orange',
    },
  },
  {
    id: 'tit-kmno4-oxalic',
    title: 'Class 12: Warm Standard Oxalic Acid vs Unknown KMnO₄',
    type: 'redox',
    equation: '2MnO₄⁻ + 5C₂O₄²⁻ + 16H⁺ —60°C→ 2Mn²⁺ + 10CO₂↑ + 8H₂O',
    buretteLabel: 'Unknown KMnO₄',
    buretteMolarity: 0.022,
    buretteColorHex: 'rgba(147, 51, 234, 0.90)',
    flaskLabel: '20.0 mL Std Oxalic (60°C + H₂SO₄)',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.05,
    buretteToAnalyteRatio: 0.4,
    expectedAnswerMolarity: 0.022,
    answerPrompt: 'Unknown [KMnO₄]',
    indicatorName: 'Self-Indicator (KMnO₄)',
    preColorHex: 'rgba(203, 213, 225, 0.35)',
    endpointColorHex: 'rgba(244, 114, 182, 0.48)',
    overColorHex: 'rgba(147, 51, 234, 0.88)',
    hint: 'Add 20 mL Dil. H₂SO₄ and warm flask to 60 °C before titrating! M(KMnO₄) = (2/5) × (M_Oxalic_prepared × 20.0) / V(KMnO₄).',
    prep: {
      prepTarget: 'flask',
      soluteName: 'Oxalic Acid Dihydrate',
      soluteFormula: 'H₂C₂O₄·2H₂O',
      molarMass: 126.07,
      targetMassG: 1.576, // 0.050 M in 250 mL
      volumetricFlaskMl: 250,
      requiresDilH2SO4: true,
      requiresWarm60C: true,
      recommendedIndicator: 'self',
    },
  },
];

// Physicochemical Titration-Model pH estimator (handles Strong Acid/Base, Carbonate diprotic two-step, Oxalate buffer, & Acidic Redox)
export function calculateTitrationPh(
  preset: TitrationPreset,
  volumeAddedMl: number,
  equivalenceAddedMl: number
): number {
  const ve = Math.max(0.5, equivalenceAddedMl);
  if (preset.type === 'redox') {
    // Acidified with ~1 M Dil. H2SO4; pH stays near 0.9..1.3 while MnO4- redox potential jumps at Ve
    const delta = volumeAddedMl - ve;
    return +(0.95 + 0.35 / (1 + Math.exp(-1.8 * delta))).toFixed(2);
  }
  if (preset.id === 'tit-na2co3-hcl') {
    // Diprotic Carbonate titration: starts ~11.4 -> 1st half-buf pKa2=10.33 (Ve/2) -> 2nd eq (Ve, ~3.9) -> ~1.5
    const halfVe = ve * 0.5;
    if (volumeAddedMl < halfVe) {
      const f = volumeAddedMl / halfVe;
      return +(11.45 - f * 1.45).toFixed(2);
    }
    const step1Drop = 1.9 / (1 + Math.exp(-5.0 * (volumeAddedMl - halfVe)));
    const bufSlope = Math.max(0, volumeAddedMl - halfVe) / Math.max(1, ve - halfVe);
    const step2Drop = 3.8 / (1 + Math.exp(-5.5 * (volumeAddedMl - ve)));
    const raw = 10.0 - step1Drop - Math.min(1, bufSlope) * 1.7 - step2Drop;
    return +Math.max(1.2, Math.min(12.2, raw)).toFixed(2);
  }
  if (preset.id === 'tit-oxalic-naoh') {
    // Strong base NaOH in flask titrated with weak diprotic oxalic acid
    const delta = volumeAddedMl - ve;
    return +(12.6 - 9.4 / (1 + Math.exp(-3.1 * delta))).toFixed(2);
  }
  // Strong Acid HCl in flask titrated with Strong Base NaOH
  const delta = volumeAddedMl - ve;
  return +(1.3 + 11.2 / (1 + Math.exp(-3.4 * delta))).toFixed(2);
}

// --- pH & Universal Indicator Samples ---
export interface PhBenchSample {
  id: string;
  label: string;
  formula: string;
  pH: number;
  universalHex: string;
  universalName: string;
  nature: 'Strong Acid' | 'Weak Acid' | 'Neutral' | 'Weak Base' | 'Strong Base';
}

export const PH_BENCH_SAMPLES: PhBenchSample[] = [
  { id: 'ph-hcl', label: '0.1 M HCl', formula: 'HCl(aq)', pH: 1.0, universalHex: '#dc2626', universalName: 'Cherry Red', nature: 'Strong Acid' },
  { id: 'ph-lemon', label: 'Lemon Juice', formula: 'Citric Acid', pH: 2.4, universalHex: '#ea580c', universalName: 'Red-Orange', nature: 'Weak Acid' },
  { id: 'ph-vinegar', label: 'Vinegar', formula: 'CH₃COOH', pH: 3.1, universalHex: '#f97316', universalName: 'Orange', nature: 'Weak Acid' },
  { id: 'ph-water', label: 'Pure Water', formula: 'H₂O(l)', pH: 7.0, universalHex: '#10b981', universalName: 'Emerald Green', nature: 'Neutral' },
  { id: 'ph-soda', label: 'Baking Soda', formula: 'NaHCO₃(aq)', pH: 8.4, universalHex: '#06b6d4', universalName: 'Teal Blue', nature: 'Weak Base' },
  { id: 'ph-nh3', label: 'Ammonia', formula: 'NH₄OH(aq)', pH: 11.2, universalHex: '#2563eb', universalName: 'Deep Blue', nature: 'Weak Base' },
  { id: 'ph-naoh', label: '0.1 M NaOH', formula: 'NaOH(aq)', pH: 13.0, universalHex: '#7c3aed', universalName: 'Deep Violet', nature: 'Strong Base' },
];
