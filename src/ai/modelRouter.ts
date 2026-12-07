// Subject-Aware Dual-Model Router:
// - Maths & Science (STEM) -> SmolLM2 (compact reasoning profile for equations, derivations & formulas)
// - Languages (English, Hindi, Literature, Grammar, Writing) -> Regular Language Model

import type { Subject } from '../types';

export type ModelDomain = 'stem' | 'language';
export type RoutedModelId = 'smollm2' | 'regular';
export type SmolLm2Variant = 'SmolLM2-360M-Instruct' | 'SmolLM2-135M-Instruct';

export interface ModelRouteDecision {
  domain: ModelDomain;
  modelId: RoutedModelId;
  modelName: string;
  smolVariant?: SmolLm2Variant;
  reason: string;
  systemPrompt: string;
}

const ROUTING_PREF_KEY = 'novi_smollm2_variant_v1';

export function getPreferredSmolVariant(): SmolLm2Variant {
  try {
    const v = localStorage.getItem(ROUTING_PREF_KEY);
    if (v === 'SmolLM2-135M-Instruct' || v === 'SmolLM2-360M-Instruct') return v;
  } catch {
    // Ignore storage errors
  }
  return 'SmolLM2-360M-Instruct';
}

export function setPreferredSmolVariant(variant: SmolLm2Variant): void {
  try {
    localStorage.setItem(ROUTING_PREF_KEY, variant);
  } catch {
    // Ignore storage errors
  }
}

const STEM_SUBJECT_IDS = new Set(['phy', 'che', 'mat', 'bio', 'cs', 'sci']);
const LANGUAGE_SUBJECT_IDS = new Set(['eng', 'hin', 'san', 'fre', 'ger', 'spa', 'lit']);

const LANGUAGE_QUERY_PATTERNS =
  /\b(grammar|tense|tenses|verb|noun|pronoun|adjective|adverb|preposition|conjunction|interjection|active\s+voice|passive\s+voice|direct\s+speech|indirect\s+speech|reported\s+speech|simile|metaphor|personification|alliteration|hyperbole|irony|oxymoron|onomatopoeia|idiom|phrase|clause|synonym|antonym|essay|letter\s+writing|comprehension|poem|poetry|stanza|prose|literature|author|shakespeare|vocabulary|spell|spelling|punctuation|sandhi|samas|alankar|muhavare|paryayvachi|vilom|hindi|english)\b|[\u0900-\u097F]/i;

const STEM_QUERY_PATTERNS =
  /\b(solve|equation|formula|derive|derivation|integral|derivative|differentiate|integrate|quadratic|polynomial|algebra|trigonometry|sin|cos|tan|pythagoras|geometry|probability|variance|matrix|newton|force|velocity|acceleration|momentum|kinetic|potential|energy|ohm|voltage|current|resistance|optics|snell|refraction|lens|mirror|wave|wavelength|frequency|atom|nucleus|nuclei|proton|neutron|electron|isotope|half[- ]?life|rutherford|bohr|mole|molarity|molar|stoichiometry|acid|base|ph|titration|redox|oxidation|reduction|periodic|bond|covalent|ionic|photosynthesis|respiration|cell|mitochondria|dna|rna|genetics|punnett|heart|enzyme|osmosis|diffusion|catalyst|theorem|physics|chemistry|biology|math|maths|python|algorithm)\b|[=^√π∫∑Δ]|(?:\d+\s*[+\-*/]\s*\d+)/i;

export function classifySubjectDomain(params: {
  query: string;
  subjectFilterId: string | 'all';
  subjects: Subject[];
  inferredSubjectId?: string;
}): ModelDomain {
  const { query, subjectFilterId, subjects, inferredSubjectId } = params;

  // 1. Explicit filter check first unless the query clearly switches domain
  const explicitStemKeywords = STEM_QUERY_PATTERNS.test(query);
  const explicitLangKeywords = LANGUAGE_QUERY_PATTERNS.test(query);

  if (explicitLangKeywords && !explicitStemKeywords) {
    return 'language';
  }
  if (explicitStemKeywords && !explicitLangKeywords) {
    return 'stem';
  }

  if (subjectFilterId !== 'all') {
    if (LANGUAGE_SUBJECT_IDS.has(subjectFilterId)) return 'language';
    if (STEM_SUBJECT_IDS.has(subjectFilterId)) return 'stem';
    const subj = subjects.find((s) => s.id === subjectFilterId);
    const nameLow = (subj?.name || '').toLowerCase();
    if (/\b(english|hindi|sanskrit|french|spanish|german|language|grammar|literature)\b/.test(nameLow)) {
      return 'language';
    }
    if (/\b(math|physics|chem|bio|science|computer|coding|python)\b/.test(nameLow)) {
      return 'stem';
    }
  }

  if (inferredSubjectId) {
    if (LANGUAGE_SUBJECT_IDS.has(inferredSubjectId)) return 'language';
    if (STEM_SUBJECT_IDS.has(inferredSubjectId)) return 'stem';
  }

  if (explicitLangKeywords) return 'language';
  return 'stem';
}

/**
 * Selects SmolLM2 strictly for Maths & Science, and the Regular model for Languages.
 */
export function routeModelForQuery(params: {
  query: string;
  subjectFilterId: string | 'all';
  subjects: Subject[];
  inferredSubjectId?: string;
  smolVariant?: SmolLm2Variant;
}): ModelRouteDecision {
  const domain = classifySubjectDomain(params);
  if (domain === 'stem') {
    const smolVariant = params.smolVariant || getPreferredSmolVariant();
    return {
      domain: 'stem',
      modelId: 'smollm2',
      modelName: `${smolVariant} (Maths & Science)`,
      smolVariant,
      reason: 'Routed STEM / Maths & Science query to SmolLM2 reasoning engine',
      systemPrompt:
        '<|im_start|>system\nYou are SmolLM2 Tutor specializing in Mathematics and Science. Be exact with equations, SI units, stoichiometry, and step-by-step derivations.<|im_end|>',
    };
  }

  return {
    domain: 'language',
    modelId: 'regular',
    modelName: 'Regular Model (Languages)',
    reason: 'Routed Language / Grammar / Literature query to Regular Language model',
    systemPrompt:
      'You are the Slate Regular Language Tutor. Focus on clear grammar rules, literary nuance, bilingual Hindi/English clarity, and natural examples.',
  };
}

export interface QuickDefinitionEntry {
  term: string;
  domain: ModelDomain;
  subjectId: string;
  definition: string;
  example?: string;
  formula?: string;
}

// Fast O(1) dictionary for simple definitions when full-corpus RAG is intentionally skipped
export const QUICK_DEFINITIONS: Array<{ pattern: RegExp; entry: QuickDefinitionEntry }> = [
  // Language definitions (Regular Model)
  {
    pattern: /\bsimile\b/i,
    entry: {
      term: 'Simile',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'A figure of speech comparing two unlike things explicitly using connecting words such as **"like"** or **"as"** to create vivid imagery.',
      example: '"Her mind was sharp as a tack" or "He ran like the wind."',
    },
  },
  {
    pattern: /\bmetaphor\b/i,
    entry: {
      term: 'Metaphor',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'A direct figure of speech that states one thing **is** another (without using "like" or "as") to highlight a shared quality symbolically.',
      example: '"Time is a thief" or "The classroom was a zoo."',
    },
  },
  {
    pattern: /\bpersonification\b/i,
    entry: {
      term: 'Personification',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'A literary device that gives human qualities, emotions, or intentional actions to non-human objects, animals, or abstract ideas.',
      example: '"The wind whispered through the trees" or "Opportunity knocked at her door."',
    },
  },
  {
    pattern: /\balliteration\b/i,
    entry: {
      term: 'Alliteration',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'The deliberate repetition of the same initial consonant sound across closely connected words in a phrase or verse line.',
      example: '"Peter Piper picked a peck of pickled peppers."',
    },
  },
  {
    pattern: /\bhyperbole\b/i,
    entry: {
      term: 'Hyperbole',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'Extreme, deliberate exaggeration used for dramatic emphasis or humor, never meant to be taken literally.',
      example: '"I have told you a million times" or "This backpack weighs a ton."',
    },
  },
  {
    pattern: /\bnoun\b/i,
    entry: {
      term: 'Noun',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'A part of speech naming a person, place, physical object, living creature, quality, or abstract idea (e.g., *teacher, Delhi, oxygen, courage*).',
      example: 'Proper noun: *Newton*; Common noun: *planet*; Abstract noun: *honesty*.',
    },
  },
  {
    pattern: /\bpronoun\b/i,
    entry: {
      term: 'Pronoun',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'A word used in place of a noun or noun phrase to avoid repetition (*I, you, he, she, it, they, who, which*).',
      example: '"**She** solved the problem before **it** became difficult."',
    },
  },
  {
    pattern: /\badjective\b/i,
    entry: {
      term: 'Adjective',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'A describing word that modifies or adds detail (quality, size, number, color) to a noun or pronoun.',
      example: '"A **bright** lens", "**three** beakers", "**pure** copper."',
    },
  },
  {
    pattern: /\badverb\b/i,
    entry: {
      term: 'Adverb',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'A word that modifies a verb, adjective, or another adverb, typically answering *how, when, where,* or *to what degree*.',
      example: '"She stirred the solution **slowly**" or "The reaction finished **very** fast."',
    },
  },
  {
    pattern: /\bsynonym\b/i,
    entry: {
      term: 'Synonym',
      domain: 'language',
      subjectId: 'eng',
      definition:
        'A word or phrase with the same or nearly the same meaning as another word in the same language.',
      example: '*Rapid* and *fast*; *enormous* and *immense*.',
    },
  },
  {
    pattern: /\bantonym\b/i,
    entry: {
      term: 'Antonym',
      domain: 'language',
      subjectId: 'eng',
      definition: 'A word with the opposite meaning of another word.',
      example: '*Acidic* vs *alkaline*; *expand* vs *contract*; *ancient* vs *modern*.',
    },
  },
  {
    pattern: /\b(samas|समास)\b/i,
    entry: {
      term: 'समास (Samas)',
      domain: 'language',
      subjectId: 'hin',
      definition:
        'दो या दो से अधिक शब्दों के परस्पर मेल से नए सार्थक संक्षिप्त शब्द बनाने की प्रक्रिया को **समास** कहते हैं (जैसे *राजपुत्र* = राजा का पुत्र)।',
      example: 'मुख्य भेद: अव्ययीभाव, तत्पुरुष, कर्मधारय, द्विगु, द्वंद्व और बहुव्रीहि।',
    },
  },
  {
    pattern: /\b(alankar|अलंकार)\b/i,
    entry: {
      term: 'अलंकार (Alankar)',
      domain: 'language',
      subjectId: 'hin',
      definition:
        'काव्य की शोभा बढ़ाने वाले तत्वों को **अलंकार** कहते हैं। इसके दो मुख्य भेद हैं: **शब्दालंकार** (अनुप्रास, यमक, श्लेष) और **अर्थालंकार** (उपमा, रूपक, उत्प्रेक्षा)।',
      example: 'अनुप्रास उदाहरण: "चारु चंद्र की चंचल किरणें"।',
    },
  },
  // Quick STEM Definitions (SmolLM2)
  {
    pattern: /\bosmosis\b/i,
    entry: {
      term: 'Osmosis',
      domain: 'stem',
      subjectId: 'bio',
      definition:
        'The passive net movement of **solvent (water) molecules** across a semipermeable membrane from a region of higher water potential (dilute solution) to lower water potential (concentrated solution).',
      example: 'Raisins swelling when soaked in pure water.',
    },
  },
  {
    pattern: /\bdiffusion\b/i,
    entry: {
      term: 'Diffusion',
      domain: 'stem',
      subjectId: 'che',
      definition:
        'The spontaneous net spreading of particles from a region of **higher concentration** to **lower concentration** down a concentration gradient until equilibrium is reached.',
      example: 'Perfume scent spreading across a room or KMnO₄ dissolving through still water.',
    },
  },
  {
    pattern: /\bcatalyst\b/i,
    entry: {
      term: 'Catalyst',
      domain: 'stem',
      subjectId: 'che',
      definition:
        'A substance that **increases the rate of a chemical reaction** by offering an alternative pathway with lower activation energy ($E_a$), without being chemically consumed in the net reaction.',
      formula: 'E_a(catalyzed) < E_a(uncatalyzed), ΔH unchanged',
      example: 'MnO₂ speeding up the decomposition of H₂O₂ into water and oxygen.',
    },
  },
  {
    pattern: /\benzyme\b/i,
    entry: {
      term: 'Enzyme',
      domain: 'stem',
      subjectId: 'bio',
      definition:
        'A biological catalyst—usually a globular protein—with a specific 3D **active site** that binds substrates to lower activation energy and speed up biochemical reactions.',
      example: 'Salivary amylase breaking starch down into maltose sugar.',
    },
  },
  {
    pattern: /\bvalency\b/i,
    entry: {
      term: 'Valency',
      domain: 'stem',
      subjectId: 'che',
      definition:
        'The combining capacity of an element, measured by the number of electrons an atom loses, gains, or shares to achieve a stable noble-gas outer shell.',
      example: 'Oxygen (2, 6) gains/shares 2 electrons → Valency = 2.',
    },
  },
  {
    pattern: /\bisomer(?:s|ism)?\b/i,
    entry: {
      term: 'Isomers',
      domain: 'stem',
      subjectId: 'che',
      definition:
        'Compounds having the **identical molecular formula** but **different structural arrangements** or spatial orientations of atoms, giving distinct physical/chemical properties.',
      example: 'Butane and 2-methylpropane both have formula C₄H₁₀.',
    },
  },
  {
    pattern: /\binertia\b/i,
    entry: {
      term: 'Inertia',
      domain: 'stem',
      subjectId: 'phy',
      definition:
        'The intrinsic property of matter by which a body resists any change in its state of rest or uniform straight-line motion unless acted upon by a net external force.',
      formula: 'Inertia ∝ Mass (m)',
      example: 'Passengers leaning forward when a moving bus brakes suddenly.',
    },
  },
];

export function lookupQuickDefinition(termOrQuery: string): QuickDefinitionEntry | null {
  const clean = termOrQuery.trim();
  for (const item of QUICK_DEFINITIONS) {
    if (item.pattern.test(clean)) {
      return item.entry;
    }
  }
  return null;
}
