import { dbAll } from '../db/studyDb';
import type { BookItem, Flashcard, NotebookPage, Subject } from '../types';
import { KNOWLEDGE_BASE } from './knowledgeBase';
import { isAllowedAiBook } from './offlineAi';

export type QuestionFormat = 'mixed' | 'mcq' | 'short' | 'numerical';
export type QuestionDifficulty = 'standard' | 'hard';

export interface GeneratedTestQuestion {
  id: string;
  format: 'mcq' | 'short' | 'numerical';
  subjectId: string;
  question: string;
  options?: string[];
  correctIndex?: number;
  answer: string;
  explanation: string;
  sourceLabel: string;
}

export interface StudySourceCorpus {
  pages: NotebookPage[];
  textbooks: BookItem[];
  flashcards: Flashcard[];
}

function uidShort(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normQuestionKey(q: string): string {
  return q.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 72);
}

/**
 * Collects ONLY allowed study materials:
 * - Notebooks ('pages')
 * - Textbooks ('books' where kind === 'textbook')
 * - Flashcards ('flashcards')
 * NEVER reads Library PDFs or stories ('books' where kind === 'story').
 */
export async function loadAllowedTestCorpus(): Promise<StudySourceCorpus> {
  const [pages, books, flashcards] = await Promise.all([
    dbAll<NotebookPage>('pages'),
    dbAll<BookItem>('books'),
    dbAll<Flashcard>('flashcards'),
  ]);
  return {
    pages,
    textbooks: books.filter(isAllowedAiBook),
    flashcards,
  };
}

export function buildTestContextExcerpts(params: {
  corpus: StudySourceCorpus;
  subjectFilterId: string | 'all';
  focusedBookId?: string | 'all';
  topicHint?: string;
  subjects: Subject[];
}): { snippets: Array<{ label: string; subjectId: string; text: string }>; promptBlock: string } {
  const { corpus, subjectFilterId, focusedBookId = 'all', topicHint = '', subjects } = params;
  const subjName = new Map(subjects.map((s) => [s.id, s.name]));
  const hintTokens = topicHint
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scoreText = (raw: string): number => {
    if (hintTokens.length === 0) return 1;
    const low = raw.toLowerCase();
    let s = 0;
    for (const tok of hintTokens) {
      if (low.includes(tok)) s += 3;
    }
    return s;
  };

  const candidates: Array<{ score: number; label: string; subjectId: string; text: string }> = [];

  for (const b of corpus.textbooks) {
    if (!isAllowedAiBook(b)) continue;
    if (focusedBookId !== 'all' && b.id !== focusedBookId) continue;
    if (focusedBookId === 'all' && subjectFilterId !== 'all' && b.subjectId && b.subjectId !== subjectFilterId) {
      continue;
    }
    const pages = b.pageTexts && b.pageTexts.length > 0 ? b.pageTexts : b.extractedText ? [b.extractedText] : [];
    pages.forEach((pg, idx) => {
      const clean = (pg || '').trim();
      if (clean.length < 24) return;
      const sc = scoreText(`${b.title} ${clean}`);
      if (sc > 0) {
        candidates.push({
          score: sc + 1,
          label: `Textbook: ${b.title} (p.${idx + 1})`,
          subjectId: b.subjectId || 'phy',
          text: clean.slice(0, 420),
        });
      }
    });
  }

  for (const p of corpus.pages) {
    if (subjectFilterId !== 'all' && p.subjectId !== subjectFilterId) continue;
    const boxText = (p.textBoxes || []).map((tb) => tb.text).filter(Boolean).join(' ');
    const body = [p.title, p.textNote, boxText, p.ocrText].filter(Boolean).join(' ').trim();
    if (body.length < 12) continue;
    const sc = scoreText(body);
    if (sc > 0) {
      candidates.push({
        score: sc + 1.5,
        label: `Notebook: ${subjName.get(p.subjectId) || p.subjectId} (${p.title || 'Notes'})`,
        subjectId: p.subjectId,
        text: body.slice(0, 360),
      });
    }
  }

  for (const c of corpus.flashcards) {
    if (subjectFilterId !== 'all' && c.subjectId !== subjectFilterId) continue;
    const f = (c.front || '').trim();
    const bk = (c.back || '').trim();
    if (!f || !bk) continue;
    const combined = `${f} — ${bk}`;
    const sc = scoreText(combined);
    if (sc > 0) {
      candidates.push({
        score: sc + 2,
        label: `Flashcard: ${subjName.get(c.subjectId) || c.subjectId}`,
        subjectId: c.subjectId,
        text: `Q: ${f} | A: ${bk}`.slice(0, 300),
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const picked = candidates.slice(0, 12);

  const promptBlock = picked
    .slice(0, 6)
    .map((item, i) => `[${i + 1}] (${item.label}) ${item.text}`)
    .join('\n')
    .slice(0, 1400);

  return { snippets: picked, promptBlock };
}

function buildNumericalQuestion(
  subjectId: string,
  difficulty: QuestionDifficulty,
  variantOffset = 0
): GeneratedTestQuestion {
  const randInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pickVariant = (mod: number) => (variantOffset + randInt(0, mod - 1)) % mod;

  if (subjectId === 'phy') {
    const vIdx = pickVariant(8);
    if (vIdx === 0) {
      const m = randInt(2, 12);
      const a = difficulty === 'hard' ? randInt(5, 16) : randInt(2, 9);
      const f = m * a;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'phy',
        question: `A body of mass ${m} kg accelerates uniformly at ${a} m/s². Calculate the net force acting on it.`,
        answer: `${f} N`,
        explanation: `Using Newton's Second Law, F = m × a = ${m} × ${a} = ${f} N.`,
        sourceLabel: 'Physics Numerical Generator',
      };
    }
    if (vIdx === 1) {
      const current = randInt(2, 6);
      const r = randInt(2, 9);
      const v = current * r;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'phy',
        question: `A potential difference of ${v} V is applied across a resistor of ${r} Ω. Find the electric current flowing through it.`,
        answer: `${current} A`,
        explanation: `Using Ohm's Law, I = V / R = ${v} / ${r} = ${current} A.`,
        sourceLabel: 'Physics Numerical Generator',
      };
    }
    if (vIdx === 2) {
      const m = randInt(2, 8) * 2;
      const vel = difficulty === 'hard' ? randInt(4, 12) : randInt(2, 7);
      const ke = 0.5 * m * vel * vel;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'phy',
        question: `Calculate the kinetic energy of a ${m} kg object moving at ${vel} m/s.`,
        answer: `${ke} J`,
        explanation: `Using KE = ½ m v² = 0.5 × ${m} × ${vel}² = ${ke} J.`,
        sourceLabel: 'Physics Numerical Generator',
      };
    }
    if (vIdx === 3) {
      const freq = randInt(10, 60);
      const waveLen = randInt(2, 8);
      const speed = freq * waveLen;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'phy',
        question: `A wave has a frequency of ${freq} Hz and a wavelength of ${waveLen} m. Find its wave speed.`,
        answer: `${speed} m/s`,
        explanation: `Wave speed v = f × λ = ${freq} × ${waveLen} = ${speed} m/s.`,
        sourceLabel: 'Physics Numerical Generator',
      };
    }
    if (vIdx === 4) {
      const u = difficulty === 'hard' ? randInt(3, 10) : 0;
      const a = randInt(2, 6);
      const t = randInt(3, 7);
      const v = u + a * t;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'phy',
        question: `An object starts with velocity ${u} m/s and accelerates uniformly at ${a} m/s² for ${t} s. Find its final velocity.`,
        answer: `${v} m/s`,
        explanation: `Using v = u + at = ${u} + (${a} × ${t}) = ${v} m/s.`,
        sourceLabel: 'Physics Numerical Generator',
      };
    }
    if (vIdx === 5) {
      const m = randInt(2, 10);
      const h = randInt(3, 15);
      const pe = m * 10 * h;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'phy',
        question: `A ${m} kg block is lifted to a height of ${h} m above the ground (take g = 10 m/s²). Calculate its gravitational potential energy.`,
        answer: `${pe} J`,
        explanation: `Using PE = m g h = ${m} × 10 × ${h} = ${pe} J.`,
        sourceLabel: 'Physics Numerical Generator',
      };
    }
    if (vIdx === 6) {
      const force = randInt(15, 60);
      const dist = randInt(2, 9);
      const work = force * dist;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'phy',
        question: `A constant force of ${force} N pushes a crate ${dist} m along the direction of the force. How much work is done?`,
        answer: `${work} J`,
        explanation: `Work W = F × d = ${force} × ${dist} = ${work} J.`,
        sourceLabel: 'Physics Numerical Generator',
      };
    }
    const r1 = randInt(3, 12);
    const r2 = randInt(4, 15);
    const totalR = r1 + r2;
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'phy',
      question: `Two resistors of ${r1} Ω and ${r2} Ω are connected in series. Calculate their equivalent resistance.`,
      answer: `${totalR} Ω`,
      explanation: `In a series circuit, resistances add directly: R_eq = R₁ + R₂ = ${r1} + ${r2} = ${totalR} Ω.`,
      sourceLabel: 'Physics Numerical Generator',
    };
  }

  if (subjectId === 'che') {
    const vIdx = pickVariant(5);
    const compounds = [
      { formula: 'H₂O', molar: 18, detail: 'H = 1 u, O = 16 u' },
      { formula: 'CO₂', molar: 44, detail: 'C = 12 u, O = 16 u' },
      { formula: 'NaOH', molar: 40, detail: 'Na = 23 u, O = 16 u, H = 1 u' },
      { formula: 'CaCO₃', molar: 100, detail: 'Ca = 40 u, C = 12 u, O = 16 u' },
    ];
    const comp = compounds[randInt(0, compounds.length - 1)];

    if (vIdx === 0) {
      const moles = difficulty === 'hard' ? Number((randInt(15, 45) / 10).toFixed(1)) : randInt(2, 6);
      const mass = Number((moles * comp.molar).toFixed(1));
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'che',
        question: `Calculate the mass (in grams) of ${moles} moles of ${comp.formula}. (Atomic masses: ${comp.detail})`,
        answer: `${mass} g`,
        explanation: `Molar mass of ${comp.formula} = ${comp.molar} g/mol. Mass = moles × molar mass = ${moles} × ${comp.molar} = ${mass} g.`,
        sourceLabel: 'Chemistry Numerical Generator',
      };
    }
    if (vIdx === 1) {
      const moles = randInt(2, 6);
      const mass = moles * comp.molar;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'che',
        question: `How many moles are present in ${mass} g of ${comp.formula}? (${comp.detail})`,
        answer: `${moles} mol`,
        explanation: `Moles n = given mass / molar mass = ${mass} / ${comp.molar} = ${moles} mol.`,
        sourceLabel: 'Chemistry Numerical Generator',
      };
    }
    if (vIdx === 2) {
      const n = randInt(2, 8);
      const vol = randInt(1, 4);
      const molarity = Number((n / vol).toFixed(2));
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'che',
        question: `${n} moles of solute are dissolved to make ${vol} L of aqueous solution. Calculate its molarity (M).`,
        answer: `${molarity} M`,
        explanation: `Molarity M = moles of solute / volume in liters = ${n} / ${vol} = ${molarity} M.`,
        sourceLabel: 'Chemistry Numerical Generator',
      };
    }
    if (vIdx === 3) {
      const c1 = randInt(2, 6);
      const v1 = randInt(10, 40) * 5;
      const v2 = v1 * 2;
      const c2 = Number(((c1 * v1) / v2).toFixed(2));
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'che',
        question: `A ${v1} mL solution of concentration ${c1} M is diluted with water to a total volume of ${v2} mL. Find the final molarity.`,
        answer: `${c2} M`,
        explanation: `Using the dilution equation M₁V₁ = M₂V₂: (${c1})(${v1}) = M₂(${v2}), so M₂ = ${c2} M.`,
        sourceLabel: 'Chemistry Numerical Generator',
      };
    }
    const exp = randInt(1, 6);
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'che',
      question: `An aqueous solution has [H⁺] = 10⁻${exp} mol/L. What is its pH value?`,
      answer: `${exp}`,
      explanation: `Using pH = −log₁₀[H⁺] = −log₁₀(10⁻${exp}) = ${exp}.`,
      sourceLabel: 'Chemistry Numerical Generator',
    };
  }

  if (subjectId === 'bio') {
    const vIdx = pickVariant(3);
    if (vIdx === 0) {
      const eye = [5, 10, 15][randInt(0, 2)];
      const obj = [10, 40, 100][randInt(0, 2)];
      const total = eye * obj;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'bio',
        question: `A microscope has an eyepiece lens of ${eye}× and an objective lens of ${obj}×. What is the total magnification?`,
        answer: `${total}×`,
        explanation: `Total magnification = eyepiece × objective = ${eye} × ${obj} = ${total}×.`,
        sourceLabel: 'Biology Numerical Generator',
      };
    }
    if (vIdx === 1) {
      const parentChrom = [16, 24, 38, 46][randInt(0, 3)];
      const gameteChrom = parentChrom / 2;
      return {
        id: uidShort(),
        format: 'numerical',
        subjectId: 'bio',
        question: `An organism has ${parentChrom} chromosomes in its body (diploid) cells. How many chromosomes will each gamete have after meiosis?`,
        answer: `${gameteChrom}`,
        explanation: `Meiosis halves the diploid (2n) chromosome number to haploid (n): ${parentChrom} / 2 = ${gameteChrom} chromosomes.`,
        sourceLabel: 'Biology Numerical Generator',
      };
    }
    const grassEnergy = randInt(1, 5) * 1000;
    const secondary = grassEnergy * 0.01;
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'bio',
      question: `Producers in a food chain capture ${grassEnergy} J of energy. Using the 10% energy law, how much energy reaches the secondary consumer (3rd trophic level)?`,
      answer: `${secondary} J`,
      explanation: `Primary consumer receives 10% (${grassEnergy * 0.1} J); secondary consumer receives 10% of that = ${secondary} J.`,
      sourceLabel: 'Biology Numerical Generator',
    };
  }

  if (subjectId === 'cs') {
    const num = randInt(9, 45);
    const bin = num.toString(2);
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'cs',
      question: `Convert the binary number ${bin}₂ into its decimal (base-10) equivalent.`,
      answer: `${num}`,
      explanation: `Expanding ${bin}₂ by powers of 2 gives decimal ${num}.`,
      sourceLabel: 'CS Numerical Generator',
    };
  }

  // Maths numerical (6 distinct problem families)
  const mIdx = pickVariant(6);
  if (mIdx === 0 || (difficulty === 'hard' && mIdx === 5)) {
    const r1 = randInt(1, 6);
    const r2 = randInt(2, 8);
    const b = -(r1 + r2);
    const c = r1 * r2;
    const roots = [r1, r2].sort((x, y) => x - y).join(' and ');
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'mat',
      question: `Solve the quadratic equation: x² ${b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`}x + ${c} = 0`,
      answer: `x = ${roots}`,
      explanation: `Factoring gives (x - ${r1})(x - ${r2}) = 0, so the roots are x = ${r1} and x = ${r2}.`,
      sourceLabel: 'Maths Numerical Generator',
    };
  }
  if (mIdx === 1) {
    const coeff = randInt(2, 7);
    const power = randInt(2, 4);
    const cConst = randInt(3, 12);
    const newCoeff = coeff * power;
    const newPow = power - 1;
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'mat',
      question: `Find the derivative dy/dx of y = ${coeff}x^${power} + ${cConst}x.`,
      answer: `${newCoeff}x^${newPow} + ${cConst}`,
      explanation: `Applying the power rule d/dx(ax^n) = a·n·x^(n-1): dy/dx = ${newCoeff}x^${newPow} + ${cConst}.`,
      sourceLabel: 'Maths Numerical Generator',
    };
  }
  if (mIdx === 2) {
    const triples: Array<[number, number, number]> = [
      [3, 4, 5],
      [6, 8, 10],
      [5, 12, 13],
      [9, 12, 15],
      [8, 15, 17],
    ];
    const [a, b, c] = triples[randInt(0, triples.length - 1)];
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'mat',
      question: `A right-angled triangle has legs of length ${a} cm and ${b} cm. Calculate the hypotenuse.`,
      answer: `${c} cm`,
      explanation: `By Pythagoras' Theorem: c = √(${a}² + ${b}²) = √(${a * a + b * b}) = ${c} cm.`,
      sourceLabel: 'Maths Numerical Generator',
    };
  }
  if (mIdx === 3) {
    const first = randInt(2, 9);
    const diff = randInt(3, 7);
    const n = randInt(6, 12);
    const nth = first + (n - 1) * diff;
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'mat',
      question: `In the arithmetic progression ${first}, ${first + diff}, ${first + 2 * diff}, ..., find the ${n}th term.`,
      answer: `${nth}`,
      explanation: `Using aₙ = a + (n − 1)d = ${first} + (${n} − 1)×${diff} = ${nth}.`,
      sourceLabel: 'Maths Numerical Generator',
    };
  }
  if (mIdx === 4) {
    const k = randInt(1, 3) * 3;
    const upper = randInt(2, 4);
    const val = (k / 3) * upper * upper * upper;
    return {
      id: uidShort(),
      format: 'numerical',
      subjectId: 'mat',
      question: `Evaluate the definite integral: ∫₀^${upper} ${k}x² dx`,
      answer: `${val}`,
      explanation: `Antiderivative of ${k}x² is ${k / 3}x³. Evaluating from 0 to ${upper} gives ${k / 3}(${upper}³) − 0 = ${val}.`,
      sourceLabel: 'Maths Numerical Generator',
    };
  }
  const xAns = randInt(3, 11);
  const coef = randInt(2, 6);
  const shift = randInt(4, 15);
  const rhs = coef * xAns + shift;
  return {
    id: uidShort(),
    format: 'numerical',
    subjectId: 'mat',
    question: `Solve for x: ${coef}x + ${shift} = ${rhs}`,
    answer: `x = ${xAns}`,
    explanation: `Subtract ${shift} to get ${coef}x = ${rhs - shift}, then divide by ${coef}: x = ${xAns}.`,
    sourceLabel: 'Maths Numerical Generator',
  };
}

function getSubjectDistractors(subjectId: string, correctTerm: string, corpus: StudySourceCorpus): string[] {
  const pool: string[] = [];
  for (const c of corpus.flashcards) {
    if (c.subjectId === subjectId && c.back?.trim() && c.back.trim().length <= 80) {
      pool.push(c.back.trim());
    }
  }
  for (const kb of KNOWLEDGE_BASE) {
    if (kb.subjectId === subjectId) {
      pool.push(kb.topic);
      for (const kw of kb.keywords) {
        if (kw.length >= 4) pool.push(kw);
      }
    }
  }
  const cleanCorrect = correctTerm.toLowerCase();
  const unique = shuffleArray(
    Array.from(new Set(pool)).filter((p) => p.toLowerCase() !== cleanCorrect)
  );
  return unique.slice(0, 3);
}

/**
 * Builds high-quality practice questions from Notebooks, Textbooks,
 * Flashcards, Curriculum KB, and numerical generators (never Library PDFs).
 * Supports deduplication via `excludeQuestions` so "+ Add More Questions" appends unique questions.
 */
export function generateDeterministicQuestions(params: {
  corpus: StudySourceCorpus;
  subjectFilterId: string | 'all';
  focusedBookId?: string | 'all';
  topicHint?: string;
  format: QuestionFormat;
  count: number;
  difficulty: QuestionDifficulty;
  subjects: Subject[];
  excludeQuestions?: string[];
}): GeneratedTestQuestion[] {
  const {
    corpus,
    subjectFilterId,
    focusedBookId = 'all',
    topicHint = '',
    format,
    count,
    difficulty,
    subjects,
    excludeQuestions = [],
  } = params;

  const usedKeys = new Set<string>(excludeQuestions.map(normQuestionKey));
  const out: GeneratedTestQuestion[] = [];

  const pushUnique = (q: GeneratedTestQuestion): boolean => {
    const key = normQuestionKey(q.question);
    if (!key || usedKeys.has(key)) return false;
    usedKeys.add(key);
    out.push(q);
    return true;
  };

  const { snippets } = buildTestContextExcerpts({
    corpus,
    subjectFilterId,
    focusedBookId,
    topicHint,
    subjects,
  });

  const hintLow = topicHint.trim().toLowerCase();

  // 1. Convert matching Flashcards into MCQ or Short Answer questions
  const eligibleCards = corpus.flashcards.filter((c) => {
    if (subjectFilterId !== 'all' && c.subjectId !== subjectFilterId) return false;
    if (!c.front?.trim() || !c.back?.trim()) return false;
    if (!hintLow) return true;
    return `${c.front} ${c.back}`.toLowerCase().includes(hintLow);
  });

  const allCardBacks = corpus.flashcards
    .map((c) => c.back?.trim())
    .filter((b): b is string => Boolean(b && b.length >= 4 && b.length <= 140));

  for (const card of shuffleArray(eligibleCards)) {
    if (out.length >= count) break;
    const wantMcq = format === 'mcq' || (format === 'mixed' && out.length % 2 === 0);

    if (wantMcq) {
      const distractors = shuffleArray(
        allCardBacks.filter((b) => b !== card.back.trim())
      ).slice(0, 3);
      if (distractors.length < 3) {
        for (const sd of getSubjectDistractors(card.subjectId, card.back, corpus)) {
          if (distractors.length >= 3) break;
          if (!distractors.includes(sd)) distractors.push(sd);
        }
      }
      const fallbackDistractors = [
        'Proportional to inverse cube of distance',
        'Remains constant only at absolute zero',
        'Independent of medium and boundary conditions',
      ];
      while (distractors.length < 3) {
        distractors.push(fallbackDistractors[distractors.length]);
      }
      const choices = shuffleArray([card.back.trim().slice(0, 140), ...distractors.slice(0, 3)]);
      const correctIndex = choices.indexOf(card.back.trim().slice(0, 140));
      pushUnique({
        id: uidShort(),
        format: 'mcq',
        subjectId: card.subjectId,
        question: card.front.trim(),
        options: choices,
        correctIndex,
        answer: card.back.trim(),
        explanation: `From your Flashcard: ${card.back.trim()}`,
        sourceLabel: 'Flashcards',
      });
    } else if (format !== 'numerical') {
      pushUnique({
        id: uidShort(),
        format: 'short',
        subjectId: card.subjectId,
        question: card.front.trim(),
        answer: card.back.trim(),
        explanation: 'Direct concept from your saved Flashcard.',
        sourceLabel: 'Flashcards',
      });
    }
  }

  // 2. Build questions from Notebook & Textbook snippets
  for (const item of shuffleArray(snippets)) {
    if (out.length >= count) break;
    if (item.label.startsWith('Flashcard:')) continue;

    const sentences = item.text
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 25 && s.length <= 220);

    const bestSentence =
      sentences.find((s) => /\b(is|are|states|relates|equals|defined|causes|means|produces)\b/i.test(s)) ||
      sentences[0];

    if (!bestSentence) continue;

    if (format !== 'numerical') {
      const words = bestSentence.split(/\s+/);
      const keyWord =
        words.find((w) => /^[A-Za-z]{5,}$/.test(w) && !/^(because|through|between|against|without|which|where|these|those)$/i.test(w)) ||
        words[Math.floor(words.length / 2)];
      const cleanKey = keyWord.replace(/[^A-Za-z0-9²³+-]/g, '');

      if ((format === 'mcq' || (format === 'mixed' && out.length % 2 === 0)) && cleanKey.length >= 4) {
        const blanked = bestSentence.replace(keyWord, '________');
        const subjectDists = getSubjectDistractors(item.subjectId, cleanKey, corpus);
        const opts = shuffleArray(
          [cleanKey, ...subjectDists, 'proportionality', 'magnitude', 'equilibrium'].filter(
            (v, idx, a) => a.indexOf(v) === idx
          )
        ).slice(0, 4);
        if (!opts.includes(cleanKey)) opts[0] = cleanKey;
        const shuffled = shuffleArray(opts);
        pushUnique({
          id: uidShort(),
          format: 'mcq',
          subjectId: item.subjectId,
          question: `Complete the key concept: "${blanked}"`,
          options: shuffled,
          correctIndex: shuffled.indexOf(cleanKey),
          answer: cleanKey,
          explanation: bestSentence,
          sourceLabel: item.label,
        });
      } else {
        pushUnique({
          id: uidShort(),
          format: 'short',
          subjectId: item.subjectId,
          question: `Explain the concept: "${bestSentence.slice(0, 120)}${bestSentence.length > 120 ? '...' : ''}"`,
          answer: bestSentence,
          explanation: 'Key takeaway from your study material.',
          sourceLabel: item.label,
        });
      }
    }
  }

  // 3. Numerical questions if requested or part of Mixed
  const numCap =
    format === 'numerical'
      ? count
      : format === 'mixed'
        ? Math.max(2, Math.ceil(count * 0.35))
        : 0;

  const numericalSubjectPool =
    subjectFilterId !== 'all'
      ? [subjectFilterId]
      : subjects
          .map((s) => s.id)
          .filter((id) => ['mat', 'phy', 'che', 'bio', 'cs'].includes(id));
  const numPool = numericalSubjectPool.length > 0 ? numericalSubjectPool : ['mat', 'phy', 'che'];

  let numericalAdded = 0;
  let numericalAttempts = 0;
  while (out.length < count && numericalAdded < numCap && numericalAttempts < Math.max(24, count * 4)) {
    numericalAttempts++;
    const numSubj = numPool[numericalAttempts % numPool.length];
    const q = buildNumericalQuestion(numSubj, difficulty, numericalAttempts);
    if (pushUnique(q)) {
      numericalAdded++;
    }
  }

  // 4. Fill remaining slots from offline Curriculum Knowledge Base respecting subject filter & topic hint
  const kbPool = shuffleArray(
    KNOWLEDGE_BASE.filter((k) => {
      if (subjectFilterId !== 'all' && k.subjectId !== subjectFilterId) return false;
      if (!hintLow) return true;
      return `${k.topic} ${k.summary} ${k.keywords.join(' ')}`.toLowerCase().includes(hintLow);
    })
  );

  for (const entry of kbPool) {
    if (out.length >= count) break;
    if (format === 'numerical') break;
    const isMcq = format === 'mcq' || (format === 'mixed' && out.length % 2 === 0);
    if (isMcq) {
      const sameSubjTopics = KNOWLEDGE_BASE.filter(
        (o) => o.id !== entry.id && o.subjectId === entry.subjectId
      ).map((o) => o.topic);
      const anyTopics = KNOWLEDGE_BASE.filter((o) => o.id !== entry.id).map((o) => o.topic);
      const distractors = shuffleArray(
        sameSubjTopics.length >= 3 ? sameSubjTopics : anyTopics
      ).slice(0, 3);
      const opts = shuffleArray([entry.topic, ...distractors]);
      pushUnique({
        id: uidShort(),
        format: 'mcq',
        subjectId: entry.subjectId,
        question: `Which concept is described here? "${entry.summary.slice(0, 180)}${entry.summary.length > 180 ? '...' : ''}"`,
        options: opts,
        correctIndex: opts.indexOf(entry.topic),
        answer: entry.topic,
        explanation: `${entry.topic}: ${entry.summary}${entry.formula ? ` Formula: ${entry.formula}` : ''}`,
        sourceLabel: `Curriculum · ${entry.topic}`,
      });
    } else {
      pushUnique({
        id: uidShort(),
        format: 'short',
        subjectId: entry.subjectId,
        question:
          difficulty === 'hard' && entry.commonMistake
            ? `Explain ${entry.topic}, state its rule/formula if any, and note one common mistake to avoid.`
            : `State and explain: ${entry.topic}${entry.formula ? ' (include the formula)' : ''}.`,
        answer: `${entry.summary}${entry.formula ? `\nFormula: ${entry.formula}` : ''}`,
        explanation:
          entry.commonMistake || (entry.example ? `Example: ${entry.example}` : entry.summary),
        sourceLabel: `Curriculum · ${entry.topic}`,
      });
    }
  }

  // 5. Fallback numerical fill if user requested 15-20 pure numericals or all KB items matched
  let extraAttempts = 0;
  while (out.length < count && extraAttempts < 30) {
    extraAttempts++;
    const numSubj = numPool[extraAttempts % numPool.length];
    const q = buildNumericalQuestion(numSubj, difficulty, extraAttempts + 10);
    pushUnique(q);
  }

  return out.slice(0, count);
}

export async function generateOfflineTestQuestions(params: {
  subjectFilterId: string | 'all';
  focusedBookId?: string | 'all';
  topicHint?: string;
  format: QuestionFormat;
  count: number;
  difficulty: QuestionDifficulty;
  subjects: Subject[];
  excludeQuestions?: string[];
}): Promise<{
  questions: GeneratedTestQuestion[];
  engineLabel: string;
}> {
  const corpus = await loadAllowedTestCorpus();
  const questions = generateDeterministicQuestions({
    corpus,
    ...params,
  });
  return {
    questions,
    engineLabel: 'Novi AI · Offline Test Builder',
  };
}

/**
 * Parses text formatted as JSON arrays or Q/A/Options blocks into structured questions.
 */
export function parseLlmGeneratedQuestions(
  raw: string,
  defaultSubjectId: string,
  requestedFormat: QuestionFormat,
  sourceLabel = 'Novi AI'
): GeneratedTestQuestion[] {
  const cleanedRaw = raw.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  const jsonStart = cleanedRaw.indexOf('[');
  const jsonEnd = cleanedRaw.lastIndexOf(']');
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    try {
      const arr = JSON.parse(cleanedRaw.slice(jsonStart, jsonEnd + 1)) as Array<{
        question?: string;
        options?: string[];
        correctIndex?: number;
        answer?: string;
        explanation?: string;
      }>;
      if (Array.isArray(arr) && arr.length > 0) {
        const mapped: GeneratedTestQuestion[] = [];
        for (const item of arr) {
          const qText = (item.question || '').trim();
          if (qText.length < 6) continue;
          const opts = Array.isArray(item.options)
            ? item.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 4)
            : [];
          const hasOpts = opts.length >= 2;
          const idx =
            hasOpts && typeof item.correctIndex === 'number'
              ? Math.max(0, Math.min(opts.length - 1, item.correctIndex))
              : hasOpts
                ? 0
                : undefined;
          const ans =
            (item.answer && String(item.answer).trim()) ||
            (hasOpts && idx !== undefined ? opts[idx] : 'See explanation below.');
          mapped.push({
            id: uidShort(),
            format: hasOpts
              ? 'mcq'
              : requestedFormat === 'numerical'
                ? 'numerical'
                : 'short',
            subjectId: defaultSubjectId,
            question: qText,
            options: hasOpts ? opts : undefined,
            correctIndex: idx,
            answer: ans,
            explanation: (item.explanation && String(item.explanation).trim()) || ans,
            sourceLabel,
          });
        }
        if (mapped.length > 0) return mapped;
      }
    } catch {
      // Fall through to text block parser
    }
  }

  const blocks = cleanedRaw
    .split(/\n(?=(?:Q\d+|Question\s*\d+|\d+[.)]))/i)
    .map((b) => b.trim())
    .filter((b) => b.length > 15);

  const parsed: GeneratedTestQuestion[] = [];
  for (const blk of blocks) {
    const lines = blk.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    const qLine = lines[0].replace(/^(?:Q\d+[:.)]?|Question\s*\d+[:.)]?|\d+[.)])\s*/i, '').trim();
    if (!qLine || qLine.length < 8) continue;

    const optionLines: string[] = [];
    let answerLine = '';
    let explanationLine = '';

    for (let i = 1; i < lines.length; i++) {
      const ln = lines[i];
      if (/^[A-D][.)]\s+/i.test(ln)) {
        optionLines.push(ln.replace(/^[A-D][.)]\s+/i, '').trim());
      } else if (/^(?:Answer|Ans)\s*[:\-]/i.test(ln)) {
        answerLine = ln.replace(/^(?:Answer|Ans)\s*[:\-]\s*/i, '').trim();
      } else if (/^(?:Explanation|Reason)\s*[:\-]/i.test(ln)) {
        explanationLine = ln.replace(/^(?:Explanation|Reason)\s*[:\-]\s*/i, '').trim();
      }
    }

    let correctIndex: number | undefined;
    if (optionLines.length >= 2) {
      const letterMatch = /^([A-D])\b/i.exec(answerLine);
      if (letterMatch) {
        const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
        if (idx >= 0 && idx < optionLines.length) correctIndex = idx;
      }
      if (correctIndex === undefined) {
        const exactIdx = optionLines.findIndex(
          (o) => o.toLowerCase() === answerLine.toLowerCase()
        );
        correctIndex = exactIdx >= 0 ? exactIdx : 0;
      }
      if (!answerLine) {
        answerLine = optionLines[correctIndex];
      }
    }

    parsed.push({
      id: uidShort(),
      format:
        optionLines.length >= 2
          ? 'mcq'
          : requestedFormat === 'numerical'
            ? 'numerical'
            : 'short',
      subjectId: defaultSubjectId,
      question: qLine,
      options: optionLines.length >= 2 ? optionLines.slice(0, 4) : undefined,
      correctIndex,
      answer: answerLine || 'See explanation below.',
      explanation: explanationLine || answerLine || 'Generated from your study sources.',
      sourceLabel,
    });
  }

  return parsed;
}
