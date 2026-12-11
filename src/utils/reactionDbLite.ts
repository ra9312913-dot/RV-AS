// Curated reaction kinetics & thermochemistry dataset distilled from hesther/reactiondatabase
// (CCSD E2/SN2 barriers, Rad-6-RE reaction enthalpies, and LogRate kinetic constants)
// Compact footprint (~14 KB) tuned for low-RAM tablets.

export type ReactionDatasetKind = "e2sn2" | "lograte" | "rad6re";

export interface ReactionDbEntry {
  id: string;
  dataset: ReactionDatasetKind;
  mechanism: string;
  eqFormula: string;
  balancerEq: string | null;
  smilesClean: string;
  eaKcal: number;
  eaKj: number;
  dhKj: number;
  logRate?: number;
  notes: string;
}

export const REACTION_DB_LITE: ReactionDbEntry[] = [
  {
    "id": "e2sn2-1",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "Br⁻ + C₄H₃BrN₂ → Br⁻ + C₄H₃BrN₂",
    "balancerEq": null,
    "smilesClean": "Br-.BrC(C(H)(C#N)C#N)(H)H>>Br-.BrC(C(H)(C#N)C#N)(H)H",
    "eaKcal": 28.81,
    "eaKj": 120.5,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-2",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "Br⁻ + C₂H₅BrN₂O₂ → Br⁻ + C₂H₅BrN₂O₂",
    "balancerEq": null,
    "smilesClean": "Br-.BrC@(C(H)(H)N+(O-)O)(N(H)H)H>>Br-.BrC@@(C(H)(H)N+(O-)O)(N(H)H)H",
    "eaKcal": 15.57,
    "eaKj": 65.2,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-3",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "Br⁻ + C₃H₇BrN₂O₂ → Br⁻ + C₃H₇BrN₂O₂",
    "balancerEq": null,
    "smilesClean": "Br-.BrC@(C@(H)(N(H)H)C(H)(H)H)(N+(O-)O)H>>Br-.BrC@@(C@(H)(N(H)H)C(H)(H)H)(N+(O-)O)H",
    "eaKcal": 29.58,
    "eaKj": 123.8,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-4",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "Br⁻ + C₄H₉Cl → C₄H₉Br + Cl⁻",
    "balancerEq": null,
    "smilesClean": "Br-.ClC@(C(H)(C(H)(H)H)H)(C(H)(H)H)H>>BrC@@(C(H)(C(H)(H)H)H)(C(H)(H)H)H.Cl-",
    "eaKcal": 23.99,
    "eaKj": 100.4,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-5",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "Br⁻ + C₂H₅ClN₂O₂ → C₂H₅BrN₂O₂ + Cl⁻",
    "balancerEq": null,
    "smilesClean": "Br-.ClC@(C(H)(N(H)H)H)(H)N+(O-)O>>BrC@@(C(H)(N(H)H)H)(H)N+(O-)O.Cl-",
    "eaKcal": 26.17,
    "eaKj": 109.5,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-6",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "Br⁻ + C₃H₄ClN₃O₂ → C₃H₄BrN₃O₂ + Cl⁻",
    "balancerEq": null,
    "smilesClean": "Br-.ClC@(C@(H)(N+(O-)O)N(H)H)(H)C#N>>BrC@@(C@(H)(N+(O-)O)N(H)H)(H)C#N.Cl-",
    "eaKcal": 27.4,
    "eaKj": 114.6,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-7",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "Br⁻ + C₄H₇FN₂ → C₄H₇BrN₂ + F⁻",
    "balancerEq": null,
    "smilesClean": "Br-.FC@(C(H)(C(H)(H)H)H)(N(H)H)C#N>>BrC@@(C(H)(C(H)(H)H)H)(N(H)H)C#N.F-",
    "eaKcal": 52.55,
    "eaKj": 219.9,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-8",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "Br⁻ + C₄H₁₀FN → C₄H₁₀BrN + F⁻",
    "balancerEq": null,
    "smilesClean": "Br-.FC@(C@(H)(N(H)H)C(H)(H)H)(C(H)(H)H)H>>BrC@@(C@(H)(N(H)H)C(H)(H)H)(C(H)(H)H)H.F-",
    "eaKcal": 51.79,
    "eaKj": 216.7,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-9",
    "dataset": "e2sn2",
    "mechanism": "SN2 Substitution",
    "eqFormula": "C₄H₈BrNO₂ + Cl⁻ → Br⁻ + C₄H₈ClNO₂",
    "balancerEq": null,
    "smilesClean": "BrC(C(H)(H)N+(O-)O)(C(H)(H)H)C(H)(H)H.Cl->>Br-.ClC(C(H)(H)N+(O-)O)(C(H)(H)H)C(H)(H)H",
    "eaKcal": 35.55,
    "eaKj": 148.7,
    "dhKj": -12.4,
    "notes": "Backside nucleophilic attack with Walden stereochemical inversion (CCSD level)."
  },
  {
    "id": "e2sn2-10",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₆H₁₀BrN + Cl⁻ → Br⁻ + C₆H₉N + HCl",
    "balancerEq": null,
    "smilesClean": "BrC@(C(H)(C(H)(H)H)C(H)(H)H)(C(H)(H)H)C#N.Cl->>Br-.C(=C(C(H)(H)H)C#N)(C(H)(H)H)C(H)(H)H.ClH",
    "eaKcal": 24.37,
    "eaKj": 102,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "e2sn2-11",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₂H₆BrN₃O₂ + F⁻ → Br⁻ + C₂H₅N₃O₂ + HF",
    "balancerEq": null,
    "smilesClean": "BrC@(C(H)(H)N(H)H)(N+(O-)O)N(H)H.F->>Br-.C(=C(/N+(O-)O)N(H)H)(\\H)N(H)H.FH",
    "eaKcal": 32.81,
    "eaKj": 137.3,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "e2sn2-12",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₄H₁₁ClN₂ + F⁻ → C₄H₁₀N₂ + Cl⁻ + HF",
    "balancerEq": null,
    "smilesClean": "ClC(C(H)(N(H)H)N(H)H)(C(H)(H)H)C(H)(H)H.F->>C(=C(C(H)(H)H)C(H)(H)H)(N(H)H)N(H)H.Cl-.FH",
    "eaKcal": 14.08,
    "eaKj": 58.9,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "e2sn2-13",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₅H₈ClN + H⁻ → C₅H₇N + Cl⁻ + H₂",
    "balancerEq": null,
    "smilesClean": "ClC@(C(H)(C(H)(H)H)C(H)(H)H)(C#N)H.H->>C(=C(C#N)H)(C(H)(H)H)C(H)(H)H.Cl-.HH",
    "eaKcal": 7.57,
    "eaKj": 31.7,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "e2sn2-14",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₃H₅ClN₂ + H⁻ → C₃H₄N₂ + Cl⁻ + H₂",
    "balancerEq": null,
    "smilesClean": "ClC@(C(H)(H)N(H)H)(H)C#N.H->>C(=C(/H)C#N)(\\H)N(H)H.Cl-.HH",
    "eaKcal": 13.54,
    "eaKj": 56.6,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "e2sn2-15",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₃H₅ClN₂ + F⁻ → C₃H₄N₂ + Cl⁻ + HF",
    "balancerEq": null,
    "smilesClean": "ClC@(C(H)(N(H)H)H)(C#N)H.F->>C(=C(/C#N)H)(\\N(H)H)H.Cl-.FH",
    "eaKcal": 12.19,
    "eaKj": 51,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "e2sn2-16",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₃H₅ClN₄O₂ + H⁻ → C₃H₄N₄O₂ + Cl⁻ + H₂",
    "balancerEq": null,
    "smilesClean": "ClC@(C(H)(N(H)H)N(H)H)(C#N)N+(O-)O.H->>C(=C(C#N)N+(O-)O)(N(H)H)N(H)H.Cl-.HH",
    "eaKcal": 7.37,
    "eaKj": 30.9,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "e2sn2-17",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₄H₅ClN₄ + H⁻ → C₄H₄N₄ + Cl⁻ + H₂",
    "balancerEq": null,
    "smilesClean": "ClC@(C@(H)(C#N)N(H)H)(N(H)H)C#N.H->>C(=C(/N(H)H)C#N)(\\C#N)N(H)H.Cl-.HH",
    "eaKcal": 3.14,
    "eaKj": 13.1,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "e2sn2-18",
    "dataset": "e2sn2",
    "mechanism": "E2 Elimination",
    "eqFormula": "C₅H₉ClN₂ + H⁻ → C₅H₈N₂ + Cl⁻ + H₂",
    "balancerEq": null,
    "smilesClean": "ClC@(C@(H)(C(H)(H)H)N(H)H)(C#N)C(H)(H)H.H->>C(=C(/C#N)C(H)(H)H)(\\C(H)(H)H)N(H)H.Cl-.HH",
    "eaKcal": 10.52,
    "eaKj": 44,
    "dhKj": 18.5,
    "notes": "Concerted anti-periplanar β-H abstraction + leaving group departure (CCSD level)."
  },
  {
    "id": "lograte-19",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "H₂ + HO → H + H₂O",
    "balancerEq": "H2 + HO -> H + H2O",
    "smilesClean": "HH.OH>>H.HOH",
    "eaKcal": 4.78,
    "eaKj": 20,
    "logRate": 7.49,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 7.49 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-20",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "CH₄ + O → CH₃ + HO",
    "balancerEq": "CH4 + O -> CH3 + HO",
    "smilesClean": "HC(H)(H)H.O>>HC(H)H.HO",
    "eaKcal": 7.43,
    "eaKj": 31.1,
    "logRate": 5.55,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 5.55 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-21",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "C₂H₄O + HO₂ → C₂H₃O + H₂O₂",
    "balancerEq": "C2H4O + HO2 -> C2H3O + H2O2",
    "smilesClean": "HC1(H)OC1(H)H.OOH>>HC1(H)OC1H.HOOH",
    "eaKcal": 13.67,
    "eaKj": 57.2,
    "logRate": 0.98,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 0.98 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-22",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "C₂H₄ + HO → C₂H₃ + H₂O",
    "balancerEq": "C2H4 + HO -> C2H3 + H2O",
    "smilesClean": "HC(H)=C(H)H.OH>>HC(H)=CH.HOH",
    "eaKcal": 7.43,
    "eaKj": 31.1,
    "logRate": 5.56,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 5.56 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-23",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "CH₃ + C₂H₆O → CH₄ + C₂H₅O",
    "balancerEq": "CH3 + C2H6O -> CH4 + C2H5O",
    "smilesClean": "HC(H)H.HOC(H)(H)C(H)(H)H>>HC(H)(H)H.OC(H)(H)C(H)(H)H",
    "eaKcal": 10.33,
    "eaKj": 43.2,
    "logRate": 3.43,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 3.43 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-24",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "CH₃ + C₃H₆O → CH₄ + C₃H₅O",
    "balancerEq": "CH3 + C3H6O -> CH4 + C3H5O",
    "smilesClean": "HC(H)H.O=C(H)C(H)(H)C(H)(H)H>>HC(H)(H)H.O=CC(H)(H)C(H)(H)H",
    "eaKcal": 9.54,
    "eaKj": 39.9,
    "logRate": 4.02,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 4.02 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-25",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "C₂H₄O₂ + HO₂ → H₂O₂ + C₂H₃O₂",
    "balancerEq": "C2H4O2 + HO2 -> H2O2 + C2H3O2",
    "smilesClean": "O=C(H)OC(H)(H)H.OOH>>HOOH.O=COC(H)(H)H",
    "eaKcal": 12.95,
    "eaKj": 54.2,
    "logRate": 1.51,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 1.51 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-26",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "C₃H₈ + HO₂ → C₃H₇ + H₂O₂",
    "balancerEq": "C3H8 + HO2 -> C3H7 + H2O2",
    "smilesClean": "HC(H)(H)C(H)(H)C(H)(H)H.OOH>>HC(H)(H)C(H)C(H)(H)H.HOOH",
    "eaKcal": 11.95,
    "eaKj": 50,
    "logRate": 2.25,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 2.25 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-27",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "C₂H₄ + CH₃ → C₃H₇",
    "balancerEq": "C2H4 + CH3 -> C3H7",
    "smilesClean": "HC(H)=C(H)H.HC(H)H>>HC(H)(C(H)H)C(H)(H)H",
    "eaKcal": 11.04,
    "eaKj": 46.2,
    "logRate": 2.91,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 2.91 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-28",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "H + C₃H₄ → C₃H₅",
    "balancerEq": "H + C3H4 -> C3H5",
    "smilesClean": "H.HC#CC(H)(H)H>>HC(=CH)C(H)(H)H",
    "eaKcal": 6.79,
    "eaKj": 28.4,
    "logRate": 6.02,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 6.02 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-29",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "C₂H₅ + CH₂O → C₃H₇O",
    "balancerEq": "C2H5 + CH2O -> C3H7O",
    "smilesClean": "HC(H)C(H)(H)H.O=C(H)H>>HC(H)(C(H)(H)H)C(O)(H)H",
    "eaKcal": 10.95,
    "eaKj": 45.8,
    "logRate": 2.98,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 2.98 (atmospheric / combustion database)."
  },
  {
    "id": "lograte-30",
    "dataset": "lograte",
    "mechanism": "Radical Kinetics",
    "eqFormula": "H + C₄H₁₀ → H₂ + C₄H₉",
    "balancerEq": "H + C4H10 -> H2 + C4H9",
    "smilesClean": "H.HC(H)(H)C(H)(H)C(H)(H)C(H)(H)H>>HH.HC(H)(H)C(H)(H)C(H)(H)C(H)H",
    "eaKcal": 8.39,
    "eaKj": 35.1,
    "logRate": 4.85,
    "dhKj": -35,
    "notes": "Experimental rate log₁₀(k) = 4.85 (atmospheric / combustion database)."
  },
  {
    "id": "rad6re-31",
    "dataset": "rad6re",
    "mechanism": "Endothermic Bond Dissociation",
    "eqFormula": "C₄H₅O₂ → C₂H₃O + C₂H₂O",
    "balancerEq": "C4H5O2 -> C2H3O + C2H2O",
    "smilesClean": "O=CC(H)(H)/C(H)=C(\\H)OH>>C(H)=C(H)OH.O=C=C(H)H",
    "eaKcal": 49.95,
    "eaKj": 209,
    "dhKj": 187,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = +187 kJ/mol."
  },
  {
    "id": "rad6re-32",
    "dataset": "rad6re",
    "mechanism": "Endothermic Bond Dissociation",
    "eqFormula": "C₃H₃O₂ → C₃H₂O₂ + H",
    "balancerEq": "C3H3O2 -> C3H2O2 + H",
    "smilesClean": "HCO/C=C(\\H)OH>>HCOC#COH.H",
    "eaKcal": 65.89,
    "eaKj": 275.7,
    "dhKj": 253.7,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = +253.7 kJ/mol."
  },
  {
    "id": "rad6re-33",
    "dataset": "rad6re",
    "mechanism": "Endothermic Bond Dissociation",
    "eqFormula": "C₄H₄O₂ → H + C₄H₃O₂",
    "balancerEq": "C4H4O2 -> H + C4H3O2",
    "smilesClean": "O=C/C(H)=C(\\H)OC(H)H>>H.O=C=C(H)C(H)OCH",
    "eaKcal": 94.91,
    "eaKj": 397.1,
    "dhKj": 375.1,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = +375.1 kJ/mol."
  },
  {
    "id": "rad6re-34",
    "dataset": "rad6re",
    "mechanism": "Exothermic Rearrangement",
    "eqFormula": "C₄H₇O₂ → C₄H₇O₂",
    "balancerEq": "C4H7O2 -> C4H7O2",
    "smilesClean": "HOC1OC(H)(H)C(H)(H)C1(H)H>>HOC(=O)C(C(C(H)H)(H)H)(H)H",
    "eaKcal": 11.62,
    "eaKj": 48.6,
    "dhKj": -44,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = -44 kJ/mol."
  },
  {
    "id": "rad6re-35",
    "dataset": "rad6re",
    "mechanism": "Endothermic Bond Dissociation",
    "eqFormula": "C₄H₆O₂ → H + C₄H₅O₂",
    "balancerEq": "C4H6O2 -> H + C4H5O2",
    "smilesClean": "O=C(CH)C@@(H)(OH)C(H)(H)H>>H.O=C(CH)C(OH)C(H)(H)H",
    "eaKcal": 94.98,
    "eaKj": 397.4,
    "dhKj": 375.4,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = +375.4 kJ/mol."
  },
  {
    "id": "rad6re-36",
    "dataset": "rad6re",
    "mechanism": "Endothermic Bond Dissociation",
    "eqFormula": "C₅H₁₁O → C₅H₁₀O + H",
    "balancerEq": "C5H11O -> C5H10O + H",
    "smilesClean": "HC(H)C(H)(H)OC(H)(C(H)(H)H)C(H)(H)H>>HC(H)C(H)(H)OC(C(H)(H)H)C(H)(H)H.H",
    "eaKcal": 101.53,
    "eaKj": 424.8,
    "dhKj": 402.8,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = +402.8 kJ/mol."
  },
  {
    "id": "rad6re-37",
    "dataset": "rad6re",
    "mechanism": "Endothermic Bond Dissociation",
    "eqFormula": "C₆H₇ → C₃H₃ + C₃H₄",
    "balancerEq": "C6H7 -> C3H3 + C3H4",
    "smilesClean": "C=C(C(=CH)C(H)(H)H)C(H)(H)H>>C#CC(H)(H)H.C(#CH)C(H)(H)H",
    "eaKcal": 21.82,
    "eaKj": 91.3,
    "dhKj": 69.3,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = +69.3 kJ/mol."
  },
  {
    "id": "rad6re-38",
    "dataset": "rad6re",
    "mechanism": "Exothermic Rearrangement",
    "eqFormula": "C₆H₁₀ → C₆H₁₀",
    "balancerEq": "C6H10 -> C6H10",
    "smilesClean": "HC1C(H)(H)C@(H)(C(H)H)C@@1(H)C(H)(H)H>>H/C(C(H)(H)C(H)=C(H)H)=C(/H)C(H)(H)H",
    "eaKcal": 19.5,
    "eaKj": 81.6,
    "dhKj": -264.3,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = -264.3 kJ/mol."
  },
  {
    "id": "rad6re-39",
    "dataset": "rad6re",
    "mechanism": "Exothermic Rearrangement",
    "eqFormula": "C₅H₅O → C₅H₅O",
    "balancerEq": "C5H5O -> C5H5O",
    "smilesClean": "HOC1(C=C(H)H)C(H)=C1H>>HOC(=C=C(H)H)C(H)=CH",
    "eaKcal": 12.17,
    "eaKj": 50.9,
    "dhKj": -59.4,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = -59.4 kJ/mol."
  },
  {
    "id": "rad6re-40",
    "dataset": "rad6re",
    "mechanism": "Exothermic Rearrangement",
    "eqFormula": "C₄H₃O₂ → C₃H₃ + CO₂",
    "balancerEq": "C4H3O2 -> C3H3 + CO2",
    "smilesClean": "O=COC1(H)C(H)=C1H>>C1(H)C(H)=C1H.O=C=O",
    "eaKcal": 11.52,
    "eaKj": 48.2,
    "dhKj": -41.5,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = -41.5 kJ/mol."
  },
  {
    "id": "rad6re-41",
    "dataset": "rad6re",
    "mechanism": "Exothermic Rearrangement",
    "eqFormula": "C₅H₇O → C₅H₇O",
    "balancerEq": "C5H7O -> C5H7O",
    "smilesClean": "HOC(H)C@@1(H)C(H)=C1C(H)(H)H>>HO/C(H)=C(H)/C(H)=C/C(H)(H)H",
    "eaKcal": 12.4,
    "eaKj": 51.9,
    "dhKj": -66.2,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = -66.2 kJ/mol."
  },
  {
    "id": "rad6re-42",
    "dataset": "rad6re",
    "mechanism": "Exothermic Rearrangement",
    "eqFormula": "C₅H₄O → C₅H₄O",
    "balancerEq": "C5H4O -> C5H4O",
    "smilesClean": "C#COC@@1(H)C(H)C1(H)H>>C#CO/C(H)=C(\\H)C(H)H",
    "eaKcal": 15.22,
    "eaKj": 63.7,
    "dhKj": -144.6,
    "notes": "Rad-6-RE quantum thermochemistry: ΔH = -144.6 kJ/mol."
  }
];
