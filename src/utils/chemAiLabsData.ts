// 100% Offline ChemAI-style Interactive Virtual Chemistry Lab Modules Data & Reaction Logic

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

// --- Qualitative Salt Analysis ---
export type SaltReagentId =
  | 'water'
  | 'dil_h2so4'
  | 'conc_h2so4'
  | 'agno3'
  | 'bacl2'
  | 'naoh'
  | 'nh4oh'
  | 'nessler'
  | 'ki'
  | 'k4fecn6';

export interface SaltReagentDef {
  id: SaltReagentId;
  label: string;
  formula: string;
  role: string;
  bottleTint: string;
}

export const SALT_REAGENTS: SaltReagentDef[] = [
  { id: 'water', label: 'Distilled Water', formula: 'H₂O', role: 'Prepare Original Solution (OS)', bottleTint: '#bae6fd' },
  { id: 'dil_h2so4', label: 'Dil. Sulfuric Acid', formula: 'Dil. H₂SO₄', role: 'Group A Anion Test (CO₃²⁻)', bottleTint: '#e0f2fe' },
  { id: 'conc_h2so4', label: 'Conc. Sulfuric Acid', formula: 'Conc. H₂SO₄', role: 'Group B Anion Test (Cl⁻, NO₃⁻)', bottleTint: '#fef9c3' },
  { id: 'agno3', label: 'Silver Nitrate', formula: 'AgNO₃(aq)', role: 'Confirmatory test for Cl⁻', bottleTint: '#cbd5e1' },
  { id: 'bacl2', label: 'Barium Chloride', formula: 'BaCl₂(aq)', role: 'Confirmatory test for SO₄²⁻', bottleTint: '#e2e8f0' },
  { id: 'naoh', label: 'Sodium Hydroxide', formula: 'NaOH(aq)', role: 'Cation Group 0 / Hydroxide ppt', bottleTint: '#f1f5f9' },
  { id: 'nh4oh', label: 'Ammonium Hydroxide', formula: 'NH₄OH(aq)', role: 'Copper / Iron / Aluminium complex', bottleTint: '#dbeafe' },
  { id: 'nessler', label: "Nessler's Reagent", formula: 'K₂[HgI₄]', role: 'Specific test for NH₄⁺ (brown ppt)', bottleTint: '#fef08a' },
  { id: 'ki', label: 'Potassium Iodide', formula: 'KI(aq)', role: 'Golden spangles test for Pb²⁺', bottleTint: '#f8fafc' },
  { id: 'k4fecn6', label: 'Pot. Ferrocyanide', formula: 'K₄[Fe(CN)₆]', role: 'Fe³⁺ / Cu²⁺ / Zn²⁺ confirmatory', bottleTint: '#fde68a' },
];

export interface SaltSampleDef {
  id: string;
  formula: string;
  name: string;
  cation: string;
  anion: string;
  dryColor: string;
  dryAppearance: string;
  solubleInWater: boolean;
  solutionHex: string;
}

export const SALT_SAMPLES: SaltSampleDef[] = [
  {
    id: 'salt-nh4cl',
    formula: 'NH₄Cl',
    name: 'Ammonium Chloride',
    cation: 'NH₄⁺',
    anion: 'Cl⁻',
    dryColor: '#f8fafc',
    dryAppearance: 'White crystalline powder, odorless when cold',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
  },
  {
    id: 'salt-pbno3',
    formula: 'Pb(NO₃)₂',
    name: 'Lead(II) Nitrate',
    cation: 'Pb²⁺',
    anion: 'NO₃⁻',
    dryColor: '#f1f5f9',
    dryAppearance: 'Heavy white translucent crystals',
    solubleInWater: true,
    solutionHex: 'rgba(203, 213, 225, 0.45)',
  },
  {
    id: 'salt-cuso4',
    formula: 'CuSO₄·5H₂O',
    name: 'Copper(II) Sulfate',
    cation: 'Cu²⁺',
    anion: 'SO₄²⁻',
    dryColor: '#0284c7',
    dryAppearance: 'Bright blue crystalline salt',
    solubleInWater: true,
    solutionHex: 'rgba(2, 132, 199, 0.65)',
  },
  {
    id: 'salt-fecl3',
    formula: 'FeCl₃',
    name: 'Iron(III) Chloride',
    cation: 'Fe³⁺',
    anion: 'Cl⁻',
    dryColor: '#b45309',
    dryAppearance: 'Yellowish-brown deliquescent solid',
    solubleInWater: true,
    solutionHex: 'rgba(217, 119, 6, 0.62)',
  },
  {
    id: 'salt-caco3',
    formula: 'CaCO₃',
    name: 'Calcium Carbonate',
    cation: 'Ca²⁺',
    anion: 'CO₃²⁻',
    dryColor: '#f8fafc',
    dryAppearance: 'Fine white amorphous chalky powder',
    solubleInWater: false,
    solutionHex: 'rgba(226, 232, 240, 0.55)',
  },
  {
    id: 'salt-znso4',
    formula: 'ZnSO₄',
    name: 'Zinc Sulfate',
    cation: 'Zn²⁺',
    anion: 'SO₄²⁻',
    dryColor: '#f8fafc',
    dryAppearance: 'Colorless / white needle-like crystals',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
  },
  {
    id: 'salt-al2so4',
    formula: 'Al₂(SO₄)₃',
    name: 'Aluminium Sulfate',
    cation: 'Al³⁺',
    anion: 'SO₄²⁻',
    dryColor: '#f1f5f9',
    dryAppearance: 'White crystalline solid',
    solubleInWater: true,
    solutionHex: 'rgba(186, 230, 253, 0.45)',
  },
];

export const CATION_CHOICES = ['NH₄⁺', 'Pb²⁺', 'Cu²⁺', 'Fe³⁺', 'Ca²⁺', 'Zn²⁺', 'Al³⁺'];
export const ANION_CHOICES = ['CO₃²⁻', 'Cl⁻', 'SO₄²⁻', 'NO₃⁻'];

export interface SaltReactionVisual {
  liquidHex: string;
  precipitateHex: string | null;
  precipitateLabel: string | null;
  gasColorHex: string | null;
  bubbles: boolean;
  observation: string;
  inference: string;
}

export function evaluateSaltTest(
  salt: SaltSampleDef,
  reagent: SaltReagentId,
  heated: boolean
): SaltReactionVisual {
  if (reagent === 'water') {
    if (salt.solubleInWater) {
      return {
        liquidHex: salt.solutionHex,
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: null,
        bubbles: false,
        observation: `Salt dissolves completely forming ${salt.cation === 'Cu²⁺' ? 'a clear blue' : salt.cation === 'Fe³⁺' ? 'a pale amber-yellow' : 'a clear colorless'} Original Solution (OS).`,
        inference: salt.cation === 'Cu²⁺' || salt.cation === 'Fe³⁺' ? 'Colored transition metal ion likely present.' : 'Water-soluble salt prepared cleanly as Original Solution.',
      };
    }
    return {
      liquidHex: 'rgba(226, 232, 240, 0.45)',
      precipitateHex: '#f8fafc',
      precipitateLabel: 'Undissolved Chalky White Residue',
      gasColorHex: null,
      bubbles: false,
      observation: 'Salt remains mostly insoluble in cold water, settling as a white suspension.',
      inference: 'Carbonate (CO₃²⁻) of Ca²⁺/Ba²⁺ suspected; prepare solution in dilute acid.',
    };
  }

  if (reagent === 'dil_h2so4') {
    if (salt.anion === 'CO₃²⁻') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.5)',
        precipitateHex: '#f8fafc',
        precipitateLabel: 'Slight CaSO₄ turbidity',
        gasColorHex: null,
        bubbles: true,
        observation: 'Brisk effervescence of a colorless, odorless gas (CO₂) that turns limewater milky!',
        inference: 'Class A Anion Confirmed: Carbonate (CO₃²⁻).',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: salt.cation === 'Pb²⁺' ? '#f8fafc' : null,
      precipitateLabel: salt.cation === 'Pb²⁺' ? 'White PbSO₄(s) ppt' : null,
      gasColorHex: null,
      bubbles: false,
      observation: salt.cation === 'Pb²⁺' ? 'No gas evolved, though white PbSO₄(s) forms.' : 'No brisk effervescence or characteristic gas observed with Dil. H₂SO₄.',
      inference: 'Class A volatile anions (CO₃²⁻, S²⁻, SO₃²⁻) are absent.',
    };
  }

  if (reagent === 'conc_h2so4') {
    if (salt.anion === 'Cl⁻') {
      return {
        liquidHex: salt.solutionHex,
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: 'rgba(241, 245, 249, 0.65)',
        bubbles: true,
        observation: `${heated ? 'Vigorous' : 'Pungent'} colorless HCl gas evolves; produces dense white NH₄Cl fumes with an NH₄OH-dipped rod.`,
        inference: 'Class B Anion Indicated: Chloride (Cl⁻). Confirm with AgNO₃.',
      };
    }
    if (salt.anion === 'NO₃⁻') {
      return {
        liquidHex: 'rgba(254, 243, 199, 0.6)',
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: heated ? 'rgba(194, 65, 12, 0.55)' : 'rgba(234, 88, 12, 0.30)',
        bubbles: true,
        observation: `${heated ? 'Dense reddish-brown NO₂ fumes fill the tube!' : 'Faint brown NO₂ vapor appears (warm with Bunsen burner to intensify).'}`,
        inference: 'Class B Anion Indicated: Nitrate (NO₃⁻).',
      };
    }
    return {
      liquidHex: salt.solutionHex,
      precipitateHex: null,
      precipitateLabel: null,
      gasColorHex: null,
      bubbles: false,
      observation: 'No pungent fumes or colored vapors evolve even on gentle warming.',
      inference: 'Cl⁻, Br⁻, I⁻, NO₃⁻ absent; test for independent anion SO₄²⁻.',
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
      inference: 'Halides (Cl⁻/Br⁻/I⁻) absent.',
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
        inference: 'Sulfate (SO₄²⁻) Confirmatory Test Positive!',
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
          ? 'Pungent ammonia (NH₃) gas evolves on heating, turning moist red litmus paper BLUE!'
          : 'Faint ammonia smell; heat with the Bunsen burner to expel NH₃ gas.',
        inference: 'Group Zero Cation Indicated: Ammonium (NH₄⁺). Confirm with Nessler’s.',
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
        inference: 'Group II Cation Copper(II) (Cu²⁺) indicated.',
      };
    }
    if (salt.cation === 'Fe³⁺') {
      return {
        liquidHex: 'rgba(254, 243, 199, 0.45)',
        precipitateHex: '#9a3412',
        precipitateLabel: 'Reddish-Brown Fe(OH)₃(s)',
        gasColorHex: null,
        bubbles: false,
        observation: 'Thick reddish-brown rust-like Fe(OH)₃ precipitate forms immediately.',
        inference: 'Group III Cation Iron(III) (Fe³⁺) indicated.',
      };
    }
    if (salt.cation === 'Pb²⁺' || salt.cation === 'Zn²⁺' || salt.cation === 'Al³⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.5)',
        precipitateHex: '#f8fafc',
        precipitateLabel: `White ${salt.cation === 'Pb²⁺' ? 'Pb(OH)₂' : salt.cation === 'Zn²⁺' ? 'Zn(OH)₂' : 'Al(OH)₃'}`,
        gasColorHex: null,
        bubbles: false,
        observation: 'White amphoteric hydroxide precipitate forms; dissolves in excess NaOH.',
        inference: `${salt.cation} suspected; run specific confirmatory reagents (KI or K₄[Fe(CN)₆]).`,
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
        observation: 'Initial pale blue ppt dissolves in excess NH₄OH forming a deep royal-blue [Cu(NH₃)₄]²⁺ complex!',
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
        observation: 'Reddish-brown Fe(OH)₃ precipitate forms, insoluble in excess NH₄OH.',
        inference: 'Group III Cation Fe³⁺ Confirmed.',
      };
    }
    if (salt.cation === 'Al³⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.55)',
        precipitateHex: '#f1f5f9',
        precipitateLabel: 'Gelatinous White Al(OH)₃',
        gasColorHex: null,
        bubbles: false,
        observation: 'White gelatinous Al(OH)₃ precipitate insoluble in excess NH₄OH.',
        inference: 'Group III Cation Aluminium (Al³⁺) Confirmed.',
      };
    }
    if (salt.cation === 'Zn²⁺') {
      return {
        liquidHex: 'rgba(186, 230, 253, 0.45)',
        precipitateHex: null,
        precipitateLabel: null,
        gasColorHex: null,
        bubbles: false,
        observation: 'Initial white Zn(OH)₂ dissolves readily in excess NH₄OH forming [Zn(NH₃)₄]²⁺.',
        inference: 'Group IV Cation Zinc (Zn²⁺) indicated.',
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
        observation: 'Immediate dense reddish-brown precipitate formed with Nessler’s reagent!',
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
      inference: 'NH₄⁺ absent.',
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
          ? 'PbI₂ dissolves in hot water and recrystallizes on cooling as glittering "golden rain" spangles!'
          : 'Bright canary-yellow PbI₂(s) precipitate forms immediately!',
        inference: 'Lead(II) (Pb²⁺) Confirmatory Test Positive!',
      };
    }
    if (salt.cation === 'Cu²⁺') {
      return {
        liquidHex: 'rgba(146, 64, 14, 0.65)',
        precipitateHex: '#f8fafc',
        precipitateLabel: 'White Cu₂I₂ in brown I₂',
        gasColorHex: null,
        bubbles: false,
        observation: 'Brown iodine liberation accompanied by off-white Cu₂I₂ precipitate.',
        inference: 'Confirms oxidizing Cu²⁺ ions.',
      };
    }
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
        inference: 'Iron(III) (Fe³⁺) Confirmed!',
      };
    }
    if (salt.cation === 'Cu²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.45)',
        precipitateHex: '#7c2d12',
        precipitateLabel: 'Chocolate Brown Cu₂[Fe(CN)₆]',
        gasColorHex: null,
        bubbles: false,
        observation: 'Dense chocolate-brown precipitate of Cu₂[Fe(CN)₆] forms!',
        inference: 'Copper(II) (Cu²⁺) Confirmed!',
      };
    }
    if (salt.cation === 'Zn²⁺') {
      return {
        liquidHex: 'rgba(226, 232, 240, 0.5)',
        precipitateHex: '#e0f2fe',
        precipitateLabel: 'Bluish-White K₂Zn₃[Fe(CN)₆]₂',
        gasColorHex: null,
        bubbles: false,
        observation: 'Bluish-white precipitate insoluble in dilute acids.',
        inference: 'Zinc (Zn²⁺) Confirmed!',
      };
    }
  }

  return {
    liquidHex: salt.solutionHex,
    precipitateHex: null,
    precipitateLabel: null,
    gasColorHex: null,
    bubbles: false,
    observation: 'No characteristic precipitate or color change observed with this reagent.',
    inference: 'Proceed to the next group reagent in sequence.',
  };
}

// --- Interactive Titration Presets ---
export interface TitrationPreset {
  id: string;
  title: string;
  type: 'acid-base' | 'redox';
  equation: string;
  buretteLabel: string;
  buretteMolarity: number; // mol/L
  buretteColorHex: string;
  flaskLabel: string;
  flaskVolumeMl: number;
  hiddenAnalyteMolarity: number;
  // Stoichiometry ratio: mol(Burette) / mol(Analyte) at endpoint
  buretteToAnalyteRatio: number;
  expectedAnswerMolarity?: number;
  answerPrompt?: string;
  indicatorName: string;
  preColorHex: string;
  endpointColorHex: string;
  overColorHex: string;
  hint: string;
}

export const TITRATION_PRESETS: TitrationPreset[] = [
  {
    id: 'tit-hcl-naoh',
    title: 'Strong Acid–Strong Base: Unknown HCl vs 0.10 M NaOH',
    type: 'acid-base',
    equation: 'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)',
    buretteLabel: '0.100 M NaOH',
    buretteMolarity: 0.1,
    buretteColorHex: 'rgba(186, 230, 253, 0.65)',
    flaskLabel: '20.0 mL Unknown HCl',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.115, // Endpoint at 23.00 mL
    buretteToAnalyteRatio: 1,
    expectedAnswerMolarity: 0.115,
    answerPrompt: 'Unknown [HCl]',
    indicatorName: 'Phenolphthalein',
    preColorHex: 'rgba(203, 213, 225, 0.35)',
    endpointColorHex: 'rgba(244, 114, 182, 0.42)',
    overColorHex: 'rgba(219, 39, 119, 0.85)',
    hint: 'Endpoint is at 1:1 equivalence: M_HCl = (0.100 × V_NaOH) / 20.0.',
  },
  {
    id: 'tit-oxalic-naoh',
    title: 'Oxalic Acid (0.050 M) vs Unknown NaOH (1:2 Titration)',
    type: 'acid-base',
    equation: 'H₂C₂O₄(aq) + 2NaOH(aq) → Na₂C₂O₄(aq) + 2H₂O(l)',
    buretteLabel: '0.050 M Oxalic Acid',
    buretteMolarity: 0.05,
    buretteColorHex: 'rgba(186, 230, 253, 0.65)',
    flaskLabel: '20.0 mL Unknown NaOH',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.092, // 1.84 mmol NaOH -> needs 0.92 mmol oxalic = 18.40 mL
    buretteToAnalyteRatio: 0.5,
    expectedAnswerMolarity: 0.092,
    answerPrompt: 'Unknown [NaOH]',
    indicatorName: 'Phenolphthalein',
    preColorHex: 'rgba(219, 39, 119, 0.78)',
    endpointColorHex: 'rgba(244, 114, 182, 0.25)',
    overColorHex: 'rgba(203, 213, 225, 0.35)',
    hint: 'Oxalic acid is diprotic (H₂C₂O₄). Use 2 × M_acid × V_acid = M_NaOH × V_NaOH.',
  },
  {
    id: 'tit-kmno4-fe',
    title: "Redox Titration: 0.020 M KMnO₄ vs Unknown Mohr's Salt (Fe²⁺)",
    type: 'redox',
    equation: 'MnO₄⁻ + 5Fe²⁺ + 8H⁺ → Mn²⁺ + 5Fe³⁺ + 4H₂O',
    buretteLabel: '0.020 M KMnO₄',
    buretteMolarity: 0.02,
    buretteColorHex: 'rgba(147, 51, 234, 0.90)',
    flaskLabel: '20.0 mL Fe²⁺ + Dil. H₂SO₄',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.105, // 2.1 mmol Fe2+ needs 0.42 mmol MnO4- => 21.0 mL
    buretteToAnalyteRatio: 0.2,
    expectedAnswerMolarity: 0.105,
    answerPrompt: "Unknown [Mohr's Salt]",
    indicatorName: 'Self-Indicator (KMnO₄)',
    preColorHex: 'rgba(220, 252, 231, 0.42)',
    endpointColorHex: 'rgba(244, 114, 182, 0.48)',
    overColorHex: 'rgba(147, 51, 234, 0.85)',
    hint: 'Purple KMnO₄ acts as self-indicator! 1 mol MnO₄⁻ oxidizes 5 mol Fe²⁺: M(Fe²⁺) = 5 × M(KMnO₄) × V(KMnO₄) / 20.0.',
  },
  {
    id: 'tit-na2co3-hcl',
    title: 'Class 11: 0.050 M Standard Na₂CO₃ vs Unknown HCl (Methyl Orange)',
    type: 'acid-base',
    equation: 'Na₂CO₃(aq) + 2HCl(aq) → 2NaCl(aq) + H₂O + CO₂(g)↑',
    buretteLabel: 'Unknown HCl',
    buretteMolarity: 0.125, // 20.0 mL * 0.050 M Na2CO3 = 1.0 mmol -> needs 2.0 mmol HCl -> 16.00 mL
    buretteColorHex: 'rgba(186, 230, 253, 0.65)',
    flaskLabel: '20.0 mL 0.050 M Na₂CO₃',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.05,
    buretteToAnalyteRatio: 2,
    expectedAnswerMolarity: 0.125,
    answerPrompt: 'Unknown [HCl]',
    indicatorName: 'Methyl Orange',
    preColorHex: 'rgba(250, 204, 21, 0.78)',
    endpointColorHex: 'rgba(249, 115, 22, 0.80)',
    overColorHex: 'rgba(220, 38, 38, 0.82)',
    hint: 'Methyl Orange shifts Yellow → Red-Orange at endpoint (V = 16.00 mL). M_HCl = (2 × 0.050 × 20.0) / V_HCl.',
  },
  {
    id: 'tit-kmno4-oxalic',
    title: 'Class 12: Warm 0.050 M Oxalic Acid vs Unknown KMnO₄ (60 °C)',
    type: 'redox',
    equation: '2MnO₄⁻ + 5C₂O₄²⁻ + 16H⁺ —60°C→ 2Mn²⁺ + 10CO₂↑ + 8H₂O',
    buretteLabel: 'Unknown KMnO₄',
    buretteMolarity: 0.022, // 20.0 mL * 0.050 M oxalic = 1.0 mmol -> needs 0.40 mmol MnO4- -> 18.18 mL
    buretteColorHex: 'rgba(147, 51, 234, 0.90)',
    flaskLabel: '20.0 mL 0.050 M Oxalic (60°C)',
    flaskVolumeMl: 20.0,
    hiddenAnalyteMolarity: 0.05,
    buretteToAnalyteRatio: 0.4,
    expectedAnswerMolarity: 0.022,
    answerPrompt: 'Unknown [KMnO₄]',
    indicatorName: 'Self-Indicator (KMnO₄)',
    preColorHex: 'rgba(203, 213, 225, 0.35)',
    endpointColorHex: 'rgba(244, 114, 182, 0.48)',
    overColorHex: 'rgba(147, 51, 234, 0.88)',
    hint: '2 mol KMnO₄ react with 5 mol Oxalic Acid: M(KMnO₄) = (2/5) × (0.050 × 20.0) / V(KMnO₄).',
  },
];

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
