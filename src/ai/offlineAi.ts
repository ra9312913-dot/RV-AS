import { dbAll, dbPut } from '../db/studyDb';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';
import type { BookItem, Flashcard, NotebookPage, Subject } from '../types';
import { KNOWLEDGE_BASE, type KnowledgeEntry } from './knowledgeBase';
import { solveOfflineMath, type MathResult } from './mathSolver';
import {
  lookupQuickDefinition,
  routeModelForQuery,
  type ModelRouteDecision,
} from './modelRouter';
import {
  CHUNK_MAX_TOKENS,
  CHUNK_MIN_TOKENS,
  RELEVANCE_SCORE_CUTOFF,
  chunkDocumentWithSections,
  computeBm25Score,
  cosineSimilarity,
  detectSimpleDefinitionQuery,
  embedTextVector,
  expandTokens,
  extractTermCounts,
  hybridRankChunks,
  normalizeSuperscripts,
  stemWord,
  tokenize,
  type StudyChunk,
} from './ragEngine';
import { solveSubjectProblem, type SubjectSolveResult } from './subjectSolver';

export { stemWord, tokenize, RELEVANCE_SCORE_CUTOFF, CHUNK_MIN_TOKENS, CHUNK_MAX_TOKENS };

export interface AiCitation {
  kind: 'notebook' | 'book' | 'flashcard' | 'curriculum';
  id: string;
  title: string;
  sectionTitle?: string;
  relevanceScore?: number;
  subjectId?: string;
  page?: number;
  snippet: string;
}

export interface OfflineAiResponse {
  answer: string;
  intuition?: string;
  formula?: string;
  example?: string;
  steps?: string[];
  commonMistake?: string;
  citations: AiCitation[];
  suggestedCard?: {
    front: string;
    back: string;
    subjectId: string;
  };
  engineLabel?: string;
  routedModel?: ModelRouteDecision;
  ragSkipped?: boolean;
  ragSkipReason?: string;
  cutoffApplied?: number;
  tokensPerSec?: number;
}

export type TutorMode = 'tutor' | 'quizzer' | 'solver';

export const TUTOR_MODE_PRESETS: Array<{
  id: TutorMode;
  name: string;
  tagline: string;
}> = [
  {
    id: 'tutor',
    name: 'Study Tutor',
    tagline: 'Explains concepts & equations clearly from your notes',
  },
  {
    id: 'quizzer',
    name: 'Flashcard Quizzer',
    tagline: 'Active recall & practice from cards and notes',
  },
  {
    id: 'solver',
    name: 'STEM Solver',
    tagline: 'Step-by-step formulas, units & derivations',
  },
];

export type QueryIntent =
  | 'greeting'
  | 'summarize'
  | 'compare'
  | 'quiz'
  | 'eli5'
  | 'mistake'
  | 'example'
  | 'derive'
  | 'steps'
  | 'explain'
  | 'general';

export interface StudyRagContext {
  trimmedQuery: string;
  effectiveQuery: string;
  intent: QueryIntent;
  comparePair?: [string, string];
  tokens: string[];
  expandedTokens: string[];
  mathResult: MathResult | null;
  subjectResult: SubjectSolveResult | null;
  textbookHits: Array<{ score: number; bm25Score?: number; vectorScore?: number; cite: AiCitation }>;
  noteHits: Array<{ score: number; bm25Score?: number; vectorScore?: number; cite: AiCitation }>;
  flashcardHits: Array<{ score: number; bm25Score?: number; vectorScore?: number; cite: AiCitation }>;
  kbHits: Array<{ score: number; bm25Score?: number; vectorScore?: number; entry: KnowledgeEntry }>;
  citations: AiCitation[];
  promptContextBlock: string;
  asksAboutLibrary: boolean;
  resolvedFromHistory: boolean;
  ragSkipped: boolean;
  ragSkipReason?: string;
  definitionTerm?: string;
  cutoffApplied: number;
  filteredBelowCutoff: number;
  chunkCountIndexed: number;
  allowedRecords?: {
    pages: NotebookPage[];
    books: BookItem[];
    flashcards: Flashcard[];
    subjects: Subject[];
    subjectFilterId: string | 'all';
    focusedBookId: string | 'all';
  };
}

/**
 * STRICT SOURCE GUARD:
 * Novi AI is permitted to read ONLY Textbooks (kind === 'textbook'),
 * Notebooks ('pages'), and Flashcards ('flashcards').
 * Library PDFs and stories (kind === 'story') MUST NEVER be read.
 */
export function isAllowedAiBook(book: BookItem): boolean {
  return book.kind === 'textbook';
}

// BM25, Tokenization, Stemming & Dense Vector utilities imported from ./ragEngine above.

function detectsLibraryPdfRequest(query: string): boolean {
  return /\b(library|story\s*book|stories|novel|story\s*pdf|from\s+library)\b/i.test(query);
}

export function extractComparisonSubjects(query: string): [string, string] | undefined {
  const clean = query.trim().replace(/[?.!]+$/, '');
  const patterns: RegExp[] = [
    /(?:compare|contrast)\s+(.+?)\s+(?:and|with|to|vs\.?|versus)\s+(.+)/i,
    /(?:difference|differences|distinguish)\s+between\s+(.+?)\s+(?:and|&)\s+(.+)/i,
    /^(.+?)\s+(?:vs\.?|versus)\s+(.+)$/i,
  ];
  for (const rx of patterns) {
    const m = clean.match(rx);
    if (m && m[1].trim().length >= 2 && m[2].trim().length >= 2) {
      return [m[1].trim(), m[2].trim()];
    }
  }
  return undefined;
}

export function detectQueryIntent(query: string): {
  intent: QueryIntent;
  comparePair?: [string, string];
} {
  const q = query.trim();
  if (!q || /^(hi|hello|hey|help|namaste)\b/i.test(q)) {
    return { intent: 'greeting' };
  }
  const comparePair = extractComparisonSubjects(q);
  if (comparePair) {
    return { intent: 'compare', comparePair };
  }
  if (/\b(quiz\s+me|test\s+me|practice\s+questions?|ask\s+me\s+questions?|flashcard\s+quiz|self[- ]?test)\b/i.test(q)) {
    return { intent: 'quiz' };
  }
  if (/\b(summarize|summary|overview|recap|revision|cheat\s*sheet|key\s*points|bullet\s*points)\b/i.test(q)) {
    return { intent: 'summarize' };
  }
  if (/\b(simpler|simple\s+words|eli5|like\s+i'?m\s+\d+|easy\s+way|intuition|intuitive|layman)\b/i.test(q)) {
    return { intent: 'eli5' };
  }
  if (/\b(mistake|mistakes|pitfall|trap|confuse|exam\s+tip|watch\s+out|error)\b/i.test(q)) {
    return { intent: 'mistake' };
  }
  if (/\b(another\s+example|give\s+an?\s+example|real[- ]?world\s+example|analogy)\b/i.test(q)) {
    return { intent: 'example' };
  }
  if (/\b(deriv\w*|prove|proof|how\s+(?:is|are|was|were|do\s+we)\s+.*?(?:deriv\w*|obtain\w*|get)|where\s+does\s+.*?come\s+from)\b/i.test(q)) {
    return { intent: 'derive' };
  }
  if (/\b(step\s+by\s+step|steps|how\s+to\s+solve)\b/i.test(q)) {
    return { intent: 'steps' };
  }
  if (/^(why|how|explain|define|what\s+is|what\s+are|meaning\s+of|doubt|i\s+don'?t\s+understand)\b/i.test(q)) {
    return { intent: 'explain' };
  }
  return { intent: 'general' };
}

export function resolveFollowUpQuery(
  query: string,
  history?: Array<{ role: 'user' | 'ai'; text: string }>
): { effectiveQuery: string; resolvedFromHistory: boolean } {
  const trimmed = query.trim();
  if (!trimmed || !history || history.length === 0) {
    return { effectiveQuery: trimmed, resolvedFromHistory: false };
  }

  const tokens = tokenize(trimmed);
  const hasAnaphora =
    /\b(it|that|this|they|them|those|these|above|same|previous|earlier|what\s+if|happens\s+if)\b/i.test(
      trimmed
    );
  const looksFollowUp =
    (tokens.length <= 4 &&
      /\b(it|that|this|they|them|simpler|simple|easier|eli5|example|analogy|why|how|more|detail|formula|equation|symbols?|steps|summarize|quiz|explain|again|mistake|mistakes|tip|avoid|confuse|what about|derive|derivation|units?)\b/i.test(
        trimmed
      )) ||
    (tokens.length <= 7 && hasAnaphora);

  if (!looksFollowUp) {
    return { effectiveQuery: trimmed, resolvedFromHistory: false };
  }

  // Carry topic keywords from the most recent substantive prior turns (prefer user turns, then AI topic headers)
  const recent = history.slice(-4).reverse();
  const topicWords: string[] = [];
  for (const turn of recent) {
    const turnToks = tokenize(turn.text).slice(0, 6);
    if (turnToks.length > 0) {
      topicWords.push(...turnToks);
      if (topicWords.length >= 7) break;
    }
  }
  if (topicWords.length === 0) {
    return { effectiveQuery: trimmed, resolvedFromHistory: false };
  }
  const merged = `${trimmed} ${Array.from(new Set(topicWords)).slice(0, 5).join(' ')}`;
  return { effectiveQuery: merged, resolvedFromHistory: true };
}

function extractEmbeddedEquations(query: string): string[] {
  const results: string[] = [];
  const isMathToken = (tok: string): boolean => {
    const t = tok.trim();
    if (!t) return false;
    if (/^[+\-*/^()=]+$/.test(t)) return true;
    if (/^\d+(?:\.\d+)?$/.test(t)) return true;
    if (/^(?:\d+(?:\.\d+)?)?[a-zA-Z](?:\^\d+|[²³])?$/.test(t)) return true;
    if (/^(?:\d+(?:\.\d+)?)?(?:sin|cos|tan|csc|sec|cot|sqrt|cbrt|log|ln|abs|pi)\(?/i.test(t)) return true;
    if (/[0-9+\-*/^²³√()]/.test(t) && !/^[a-zA-Z]{4,}$/.test(t)) return true;
    return false;
  };

  const parts = query.split('=');
  for (let i = 0; i < parts.length - 1; i++) {
    const leftTokens = parts[i].trim().split(/\s+/);
    const pickedLeft: string[] = [];
    for (let j = leftTokens.length - 1; j >= 0; j--) {
      const cleaned = leftTokens[j].replace(/^[,;:?!]+|[,;:?!]+$/g, '');
      if (!isMathToken(cleaned)) break;
      pickedLeft.unshift(cleaned);
    }

    const rightTokens = parts[i + 1].trim().split(/\s+/);
    const pickedRight: string[] = [];
    for (let j = 0; j < rightTokens.length; j++) {
      const cleaned = rightTokens[j].replace(/^[,;:?!]+|[,;:?!]+$/g, '');
      if (!isMathToken(cleaned)) break;
      pickedRight.push(cleaned);
    }

    if (pickedLeft.length > 0 && pickedRight.length > 0) {
      results.push(`${pickedLeft.join(' ')} = ${pickedRight.join(' ')}`);
    }
  }
  return results;
}

function tryEmbeddedSolvers(query: string): {
  mathResult: MathResult | null;
  subjectResult: SubjectSolveResult | null;
} {
  const directMath = solveOfflineMath(query);
  if (directMath && directMath.handled) {
    return { mathResult: directMath, subjectResult: null };
  }
  const directSubj = solveSubjectProblem(query);
  if (directSubj && directSubj.handled) {
    return { mathResult: null, subjectResult: directSubj };
  }

  // Try extracting embedded equations or calculus/problem phrases inside conversational text
  const candidates: string[] = [...extractEmbeddedEquations(query)];

  // 2. Embedded calculus/factoring/percentage/unit clauses
  const clauseMatch = query.match(
    /(?:derivative\s+of|differentiate|integral\s+of|integrate|factor|expand|simplify|convert)\s+[^?!.,;]+/i
  );
  if (clauseMatch) candidates.push(clauseMatch[0].trim());

  const pctMatch = query.match(/\d+(?:\.\d+)?\s*%\s*of\s*\d+(?:\.\d+)?/i);
  if (pctMatch) candidates.push(pctMatch[0]);

  for (const cand of candidates) {
    if (!cand || cand === query) continue;
    const m = solveOfflineMath(cand);
    if (m && m.handled) return { mathResult: m, subjectResult: null };
    const s = solveSubjectProblem(cand);
    if (s && s.handled) return { mathResult: null, subjectResult: s };
  }

  return { mathResult: null, subjectResult: null };
}

/**
 * Hybrid RAG Retriever (BM25 + Dense Semantic Vectors via RRF)
 * - Chunks textbooks/notes/flashcards with section titles into 150-250 token spans
 * - Enforces a strict relevance score cutoff (0.34)
 * - Skips full-corpus RAG for simple definitions unless user cites study material
 * - Strictly ignores Library PDFs/stories (kind !== 'textbook')
 */
export function retrieveFromStudyRecords(params: {
  query: string;
  subjectFilterId: string | 'all';
  subjects: Subject[];
  focusedBookId?: string | 'all';
  pages: NotebookPage[];
  books: BookItem[];
  flashcards: Flashcard[];
  history?: Array<{ role: 'user' | 'ai'; text: string }>;
  relevanceCutoff?: number;
}): StudyRagContext {
  const {
    query,
    subjectFilterId,
    subjects,
    focusedBookId = 'all',
    pages,
    books,
    flashcards,
    history = [],
    relevanceCutoff = RELEVANCE_SCORE_CUTOFF,
  } = params;

  const trimmedQuery = query.trim();
  const { intent, comparePair } = detectQueryIntent(trimmedQuery);
  const { effectiveQuery, resolvedFromHistory } = resolveFollowUpQuery(trimmedQuery, history);
  const asksAboutLibrary = detectsLibraryPdfRequest(trimmedQuery);

  const tokens = tokenize(effectiveQuery);
  const expandedTokens = expandTokens(tokens);

  const { mathResult, subjectResult } =
    intent === 'derive' ? { mathResult: null, subjectResult: null } : tryEmbeddedSolvers(trimmedQuery);

  const defCheck = detectSimpleDefinitionQuery(trimmedQuery);
  const skipRagForSimpleDef =
    defCheck.skipRag &&
    !asksAboutLibrary &&
    focusedBookId === 'all' &&
    intent !== 'compare' &&
    intent !== 'quiz' &&
    intent !== 'summarize' &&
    intent !== 'derive';

  const queryVector = embedTextVector(effectiveQuery);

  // Build lightweight BM25 stats for KB + chunks
  const kbDocs = KNOWLEDGE_BASE.map((k) => `${k.topic} ${k.summary} ${k.keywords.join(' ')}`);

  // If simple definition: bypass heavy document chunking & Hybrid RAG over textbooks/notes/flashcards
  if (skipRagForSimpleDef) {
    const quickDef = lookupQuickDefinition(defCheck.term || trimmedQuery);
    const kbHits: StudyRagContext['kbHits'] = [];

    // Fast O(N) direct match over built-in curriculum dictionary (no user-corpus RAG)
    const cleanTerm = (defCheck.term || trimmedQuery).toLowerCase();
    for (const entry of KNOWLEDGE_BASE) {
      if (subjectFilterId !== 'all' && entry.subjectId !== subjectFilterId) continue;
      const body = `${entry.topic} ${entry.summary} ${entry.keywords.join(' ')}`;
      const entryVec = embedTextVector(body, `kb:${entry.id}`);
      const vecSim = cosineSimilarity(queryVector, entryVec);
      const lowTopic = entry.topic.toLowerCase();
      const kwHit = entry.keywords.some((kw) => cleanTerm.includes(kw.toLowerCase()) || kw.toLowerCase().includes(cleanTerm));
      const directScore =
        (lowTopic.includes(cleanTerm) ? 0.55 : 0) +
        (kwHit ? 0.3 : 0) +
        vecSim * 0.45;
      if (directScore >= relevanceCutoff && !quickDef) {
        kbHits.push({ score: Math.min(1, directScore), bm25Score: kwHit ? 5 : 1, vectorScore: vecSim, entry });
      }
    }
    kbHits.sort((a, b) => b.score - a.score);

    return {
      trimmedQuery,
      effectiveQuery,
      intent,
      comparePair,
      tokens,
      expandedTokens,
      mathResult,
      subjectResult,
      textbookHits: [],
      noteHits: [],
      flashcardHits: [],
      kbHits,
      citations: [],
      promptContextBlock: '',
      asksAboutLibrary,
      resolvedFromHistory,
      ragSkipped: true,
      ragSkipReason: 'Simple definition query',
      definitionTerm: defCheck.term,
      cutoffApplied: relevanceCutoff,
      filteredBelowCutoff: 0,
      chunkCountIndexed: 0,
      allowedRecords: {
        pages,
        books: books.filter(isAllowedAiBook),
        flashcards,
        subjects,
        subjectFilterId,
        focusedBookId,
      },
    };
  }

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const pageIndexById = new Map<string, number>();
  const pagesBySubj = new Map<string, NotebookPage[]>();
  for (const p of pages) {
    const list = pagesBySubj.get(p.subjectId) || [];
    list.push(p);
    pagesBySubj.set(p.subjectId, list);
  }
  for (const list of pagesBySubj.values()) {
    list.sort((a, b) => a.createdAt - b.createdAt);
    list.forEach((p, idx) => pageIndexById.set(p.id, idx + 1));
  }

  // 1. Chunk allowed Textbooks, Notebooks, and Flashcards into 150-250 token section-titled chunks
  const allChunks: StudyChunk[] = [];

  for (const b of books) {
    if (!isAllowedAiBook(b)) continue;
    if (focusedBookId !== 'all' && b.id !== focusedBookId) continue;
    if (
      focusedBookId === 'all' &&
      subjectFilterId !== 'all' &&
      b.subjectId &&
      b.subjectId !== subjectFilterId
    ) {
      continue;
    }

    if (b.pageTexts && b.pageTexts.length > 0) {
      for (let idx = 0; idx < b.pageTexts.length; idx++) {
        const pgText = b.pageTexts[idx];
        if (!pgText || !pgText.trim()) continue;
        allChunks.push(
          ...chunkDocumentWithSections({
            text: pgText,
            sourceKind: 'book',
            sourceId: b.id,
            sourceTitle: `${b.title} (Page ${idx + 1})`,
            defaultSectionTitle: `Page ${idx + 1}`,
            subjectId: b.subjectId,
            page: idx + 1,
          })
        );
      }
    } else if (b.extractedText) {
      allChunks.push(
        ...chunkDocumentWithSections({
          text: b.extractedText,
          sourceKind: 'book',
          sourceId: b.id,
          sourceTitle: b.title,
          defaultSectionTitle: b.title,
          subjectId: b.subjectId,
          page: 1,
        })
      );
    }
  }

  for (const p of pages) {
    if (subjectFilterId !== 'all' && p.subjectId !== subjectFilterId) continue;
    const boxText = (p.textBoxes || [])
      .map((tb) => tb.text)
      .filter(Boolean)
      .join('\n');
    const combinedBody = [p.textNote, boxText, p.ocrText].filter(Boolean).join('\n').trim();
    if (!combinedBody) continue;
    const dynNum = pageIndexById.get(p.id) || 1;
    const subjectName = subjectMap.get(p.subjectId) || 'Notebook';
    const sectionTitle = p.title?.trim() || `${subjectName} — Page ${dynNum}`;

    allChunks.push(
      ...chunkDocumentWithSections({
        text: combinedBody,
        sourceKind: 'notebook',
        sourceId: p.id,
        sourceTitle: `${subjectName} — Page ${dynNum}`,
        defaultSectionTitle: sectionTitle,
        subjectId: p.subjectId,
        page: dynNum,
      })
    );
  }

  for (const card of flashcards) {
    if (subjectFilterId !== 'all' && card.subjectId !== subjectFilterId) continue;
    const front = (card.front || '').trim();
    const back = (card.back || '').trim();
    if (!front && !back) continue;
    const subjectName = subjectMap.get(card.subjectId) || 'Flashcard';
    allChunks.push(
      ...chunkDocumentWithSections({
        text: `Q: ${front}\nA: ${back}`,
        sourceKind: 'flashcard',
        sourceId: card.id,
        sourceTitle: `${subjectName} Flashcard (Box ${card.box})`,
        defaultSectionTitle: front.slice(0, 64) || subjectName,
        subjectId: card.subjectId,
        box: card.box,
      })
    );
  }

  // 2. Compute BM25 IDF corpus statistics across chunks + KB
  const corpusDocs = [...allChunks.map((c) => c.indexedText), ...kbDocs];
  const N = Math.max(1, corpusDocs.length);
  const df = new Map<string, number>();
  let totalWords = 0;
  for (const doc of corpusDocs) {
    const { words, stems } = extractTermCounts(doc);
    totalWords += words.length;
    for (const st of stems.keys()) {
      df.set(st, (df.get(st) || 0) + 1);
    }
  }
  const avgDocLen = totalWords / N;
  const idfMap = new Map<string, number>();
  for (const [st, count] of df.entries()) {
    idfMap.set(st, Math.log(1 + (N - count + 0.5) / (count + 0.5)));
  }

  const allowBroadSubjectMatch =
    tokens.length === 0 && (intent === 'summarize' || intent === 'quiz');

  const textbookHits: StudyRagContext['textbookHits'] = [];
  const noteHits: StudyRagContext['noteHits'] = [];
  const flashcardHits: StudyRagContext['flashcardHits'] = [];
  let filteredBelowCutoff = 0;

  if (allowBroadSubjectMatch) {
    for (const ch of allChunks) {
      const hitObj = {
        score: 0.72,
        bm25Score: 3,
        vectorScore: 0.5,
        cite: {
          kind: ch.sourceKind,
          id: ch.sourceId,
          title: ch.sourceTitle,
          sectionTitle: ch.sectionTitle,
          relevanceScore: 0.72,
          subjectId: ch.subjectId,
          page: ch.page,
          snippet: ch.text,
        },
      };
      if (ch.sourceKind === 'book') textbookHits.push(hitObj);
      else if (ch.sourceKind === 'notebook') noteHits.push(hitObj);
      else flashcardHits.push(hitObj);
    }
  } else {
    const hybrid = hybridRankChunks({
      chunks: allChunks,
      queryTokens: tokens,
      expandedTokens,
      rawQuery: effectiveQuery,
      queryVector,
      idfMap,
      avgDocLen,
      subjectFilterId,
      cutoff: relevanceCutoff,
    });
    filteredBelowCutoff = hybrid.filteredBelowCutoff;

    for (const h of hybrid.hits) {
      const hitObj = {
        score: h.hybridScore,
        bm25Score: h.bm25Score,
        vectorScore: h.vectorScore,
        cite: {
          kind: h.chunk.sourceKind,
          id: h.chunk.sourceId,
          title:
            h.chunk.sectionTitle && !h.chunk.sourceTitle.includes(h.chunk.sectionTitle)
              ? `${h.chunk.sourceTitle} · ${h.chunk.sectionTitle}`
              : h.chunk.sourceTitle,
          sectionTitle: h.chunk.sectionTitle,
          relevanceScore: h.hybridScore,
          subjectId: h.chunk.subjectId,
          page: h.chunk.page,
          snippet: h.chunk.text,
        },
      };
      if (h.chunk.sourceKind === 'book') textbookHits.push(hitObj);
      else if (h.chunk.sourceKind === 'notebook') noteHits.push(hitObj);
      else flashcardHits.push(hitObj);
    }
  }

  // 3. Hybrid Score Built-in Curriculum Reference with the same Relevance Cutoff
  const kbHits: StudyRagContext['kbHits'] = [];
  if (focusedBookId === 'all' || textbookHits.length > 0) {
    const kbTokens = tokenize(effectiveQuery);
    const kbExpanded = expandTokens(kbTokens);

    for (const entry of KNOWLEDGE_BASE) {
      if (subjectFilterId !== 'all' && entry.subjectId !== subjectFilterId) continue;
      const body = `Section: ${entry.topic} | ${entry.summary} ${entry.formula || ''} ${entry.example || ''} ${entry.intuition || ''}`;
      if (allowBroadSubjectMatch) {
        kbHits.push({ score: 0.65, bm25Score: 2.5, vectorScore: 0.45, entry });
        continue;
      }
      const bm25 = computeBm25Score({
        queryTokens: kbTokens,
        expandedTokens: kbExpanded,
        rawQuery: effectiveQuery,
        haystack: body,
        boostTokens: [entry.topic, ...entry.keywords],
        idfMap,
        avgDocLen,
      });
      const kbVec = embedTextVector(body, `kb:${entry.id}`);
      const vecSim = cosineSimilarity(queryVector, kbVec);
      if (bm25 <= 0.15 && vecSim < 0.22) continue;
      const bm25Norm = bm25 / (bm25 + 4.8);
      const subjBonus = subjectFilterId !== 'all' && entry.subjectId === subjectFilterId ? 0.05 : 0;
      const hybridScore = Math.min(1, 0.56 * bm25Norm + 0.44 * vecSim + subjBonus);
      if (hybridScore >= relevanceCutoff) {
        kbHits.push({ score: hybridScore, bm25Score: bm25, vectorScore: vecSim, entry });
      }
    }
    kbHits.sort((a, b) => b.score - a.score);
  }

  const citations: AiCitation[] = [
    ...textbookHits.slice(0, 2).map((t) => t.cite),
    ...noteHits.slice(0, 2).map((n) => n.cite),
    ...flashcardHits.slice(0, 2).map((f) => f.cite),
  ];
  const topKb = kbHits[0];
  if (topKb && topKb.score >= relevanceCutoff) {
    citations.push({
      kind: 'curriculum',
      id: topKb.entry.id,
      title: topKb.entry.topic,
      sectionTitle: topKb.entry.topic,
      relevanceScore: topKb.score,
      subjectId: topKb.entry.subjectId,
      snippet: topKb.entry.summary,
    });
  }

  // Build compact grounded context block (~2200 chars budget)
  const contextParts: string[] = [];
  if (mathResult && mathResult.handled) {
    contextParts.push(
      `[Verified Math Solver]\n${mathResult.title}: ${mathResult.answer}${
        mathResult.formula ? `\nFormula: ${mathResult.formula}` : ''
      }${mathResult.steps?.length ? `\nSteps: ${mathResult.steps.join(' -> ')}` : ''}`
    );
  }
  if (subjectResult && subjectResult.handled) {
    contextParts.push(
      `[Verified STEM Solver]\n${subjectResult.title}: ${subjectResult.answer}${
        subjectResult.formula ? `\nFormula: ${subjectResult.formula}` : ''
      }${subjectResult.steps?.length ? `\nSteps: ${subjectResult.steps.join(' -> ')}` : ''}`
    );
  }
  for (const hit of textbookHits.slice(0, 2)) {
    contextParts.push(
      `[Textbook: ${hit.cite.title} (score ${hit.score.toFixed(2)})]\n${hit.cite.snippet}`
    );
  }
  for (const hit of noteHits.slice(0, 2)) {
    contextParts.push(
      `[Notebook: ${hit.cite.title} (score ${hit.score.toFixed(2)})]\n${hit.cite.snippet}`
    );
  }
  for (const hit of flashcardHits.slice(0, 2)) {
    contextParts.push(
      `[Flashcard: ${hit.cite.title} (score ${hit.score.toFixed(2)})]\n${hit.cite.snippet}`
    );
  }
  if (topKb && topKb.score >= relevanceCutoff) {
    contextParts.push(
      `[Curriculum Reference: ${topKb.entry.topic}]\n${topKb.entry.summary}${
        topKb.entry.intuition ? `\nIntuition: ${topKb.entry.intuition}` : ''
      }${topKb.entry.formula ? `\nFormula: ${topKb.entry.formula}` : ''}${
        topKb.entry.steps?.length ? `\nSteps: ${topKb.entry.steps.join(' -> ')}` : ''
      }${topKb.entry.example ? `\nExample: ${topKb.entry.example}` : ''}`
    );
  }

  const promptContextBlock = contextParts.join('\n\n').slice(0, 2200);

  return {
    trimmedQuery,
    effectiveQuery,
    intent,
    comparePair,
    tokens,
    expandedTokens,
    mathResult,
    subjectResult,
    textbookHits,
    noteHits,
    flashcardHits,
    kbHits,
    citations,
    promptContextBlock,
    asksAboutLibrary,
    resolvedFromHistory,
    ragSkipped: false,
    cutoffApplied: relevanceCutoff,
    filteredBelowCutoff,
    chunkCountIndexed: allChunks.length,
    allowedRecords: {
      pages,
      books: books.filter(isAllowedAiBook),
      flashcards,
      subjects,
      subjectFilterId,
      focusedBookId,
    },
  };
}

/**
 * Loads Notebooks ('pages'), Textbooks ('books' kind === 'textbook' ONLY),
 * and Flashcards ('flashcards') from IndexedDB, ensuring ink OCR is populated,
 * and runs strict RAG retrieval. Library PDFs (kind === 'story') are NEVER accessed.
 */
export async function retrieveAllowedStudyContext(
  query: string,
  subjectFilterId: string | 'all',
  subjects: Subject[],
  focusedBookId: string | 'all' = 'all',
  history: Array<{ role: 'user' | 'ai'; text: string }> = []
): Promise<StudyRagContext> {
  const [rawPages, rawBooks, rawCards] = await Promise.all([
    dbAll<NotebookPage>('pages'),
    dbAll<BookItem>('books'),
    dbAll<Flashcard>('flashcards'),
  ]);

  // Strict privacy filter before touching any book content
  const allowedTextbooks = rawBooks.filter(isAllowedAiBook);

  // Lazy OCR for un-transcribed notebook pages matching the subject scope
  const hydratedPages: NotebookPage[] = [];
  for (const p of rawPages) {
    if (
      (subjectFilterId === 'all' || p.subjectId === subjectFilterId) &&
      p.ocrText === undefined &&
      p.strokes.some((s) => s.tool === 'pen')
    ) {
      const ocr = await recognizeStrokesOffline(p.strokes);
      const updated = { ...p, ocrText: ocr };
      await dbPut('pages', updated);
      hydratedPages.push(updated);
    } else {
      hydratedPages.push(p);
    }
  }

  // Lazy OCR fallback for any handwritten flashcard missing plain text
  const hydratedCards: Flashcard[] = [];
  for (const c of rawCards) {
    let front = c.front;
    let back = c.back;
    let changed = false;
    if (!front && c.frontStrokes?.some((s) => s.tool === 'pen')) {
      front = (await recognizeStrokesOffline(c.frontStrokes)).trim();
      changed = true;
    }
    if (!back && c.backStrokes?.some((s) => s.tool === 'pen')) {
      back = (await recognizeStrokesOffline(c.backStrokes)).trim();
      changed = true;
    }
    if (changed) {
      const updated = { ...c, front, back };
      await dbPut('flashcards', updated);
      hydratedCards.push(updated);
    } else {
      hydratedCards.push(c);
    }
  }

  return retrieveFromStudyRecords({
    query,
    subjectFilterId,
    subjects,
    focusedBookId,
    pages: hydratedPages,
    books: allowedTextbooks,
    flashcards: hydratedCards,
    history,
  });
}

function summarizeSentences(texts: string[], maxBullets = 5): string[] {
  const seen = new Set<string>();
  const bullets: string[] = [];
  for (const block of texts) {
    const sentences = block
      .replace(/\n+/g, '. ')
      .split(/(?<=[.!?])\s+|\s*;\s*/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 18);
    for (const s of sentences) {
      const norm = s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      bullets.push(`• ${s.length > 180 ? s.slice(0, 177) + '...' : s}`);
      if (bullets.length >= maxBullets) return bullets;
    }
  }
  return bullets;
}

function composeCompareResponse(
  ctx: StudyRagContext,
  subjectFilterId: string | 'all',
  subjects: Subject[]
): OfflineAiResponse | null {
  if (!ctx.comparePair || !ctx.allowedRecords) return null;
  const [leftTerm, rightTerm] = ctx.comparePair;
  const baseParams = {
    subjectFilterId: ctx.allowedRecords.subjectFilterId,
    subjects: ctx.allowedRecords.subjects,
    focusedBookId: ctx.allowedRecords.focusedBookId,
    pages: ctx.allowedRecords.pages,
    books: ctx.allowedRecords.books,
    flashcards: ctx.allowedRecords.flashcards,
  };

  const leftCtx = retrieveFromStudyRecords({ ...baseParams, query: leftTerm });
  const rightCtx = retrieveFromStudyRecords({ ...baseParams, query: rightTerm });

  const pickBestSummary = (subCtx: StudyRagContext): { text: string; formula?: string; intuition?: string; subjectId?: string } | null => {
    const topBook = subCtx.textbookHits[0];
    const topNote = subCtx.noteHits[0];
    const topCard = subCtx.flashcardHits[0];
    const topKb = subCtx.kbHits[0];
    if (topKb && topKb.score >= RELEVANCE_SCORE_CUTOFF && (!topBook || topKb.score * 1.1 >= topBook.score)) {
      return {
        text: topKb.entry.summary,
        formula: topKb.entry.formula,
        intuition: topKb.entry.intuition,
        subjectId: topKb.entry.subjectId,
      };
    }
    if (topBook) {
      return { text: topBook.cite.snippet, subjectId: topBook.cite.subjectId };
    }
    if (topNote) return { text: topNote.cite.snippet, subjectId: topNote.cite.subjectId };
    if (topCard) return { text: topCard.cite.snippet.replace(/\n/g, ' — '), subjectId: topCard.cite.subjectId };
    return null;
  };

  const leftSummary = pickBestSummary(leftCtx);
  const rightSummary = pickBestSummary(rightCtx);

  if (!leftSummary && !rightSummary) return null;

  const lines: string[] = [
    `### ${leftTerm} vs ${rightTerm}`,
    `- **${leftTerm}:** ${leftSummary ? leftSummary.text : 'No matching concept note found yet in your study space.'}`,
    `- **${rightTerm}:** ${rightSummary ? rightSummary.text : 'No matching concept note found yet in your study space.'}`,
  ];

  const formulas = Array.from(
    new Set([leftSummary?.formula, rightSummary?.formula].filter(Boolean))
  ).join('   |   ');
  const intuition =
    leftSummary?.intuition || rightSummary?.intuition || undefined;
  const fallbackSubj =
    leftSummary?.subjectId ||
    rightSummary?.subjectId ||
    (subjectFilterId === 'all' ? subjects[0]?.id || 'phy' : subjectFilterId);

  return {
    answer: lines.join('\n\n'),
    intuition,
    formula: formulas || undefined,
    citations: [],
    suggestedCard: {
      front: `${leftTerm} vs ${rightTerm}`,
      back: `${leftTerm}: ${leftSummary?.text.slice(0, 140) || '—'}\n${rightTerm}: ${rightSummary?.text.slice(0, 140) || '—'}`,
      subjectId: fallbackSubj,
    },
  };
}

function composeQuizResponse(
  ctx: StudyRagContext,
  subjectFilterId: string | 'all',
  subjects: Subject[]
): OfflineAiResponse | null {
  const quizLines: string[] = [];
  let qIdx = 1;

  for (const hit of ctx.flashcardHits.slice(0, 3)) {
    const [qLine, aLine] = hit.cite.snippet.split('\n');
    const cleanQ = (qLine || '').replace(/^Q:\s*/i, '').trim();
    const cleanA = (aLine || '').replace(/^A:\s*/i, '').trim();
    if (cleanQ && cleanA) {
      quizLines.push(`**${qIdx}. ${cleanQ}**\nAnswer: ${cleanA}`);
      qIdx++;
    }
  }

  if (qIdx <= 3) {
    for (const kb of ctx.kbHits) {
      if (qIdx > 3) break;
      quizLines.push(
        `**${qIdx}. Explain "${kb.entry.topic}".**\nAnswer: ${kb.entry.summary}${
          kb.entry.formula ? ` (\`${kb.entry.formula}\`)` : ''
        }`
      );
      qIdx++;
    }
  }

  if (qIdx <= 3) {
    for (const hit of [...ctx.noteHits, ...ctx.textbookHits]) {
      if (qIdx > 3) break;
      const firstSentence = hit.cite.snippet.split(/(?<=[.!?])\s+/)[0] || hit.cite.snippet;
      quizLines.push(
        `**${qIdx}. What are the key facts on this topic?**\nAnswer: ${firstSentence}`
      );
      qIdx++;
    }
  }

  if (quizLines.length === 0) return null;

  return {
    answer: `### Active Recall Quick Quiz\n\n${quizLines.join('\n\n')}`,
    citations: [],
    suggestedCard: {
      front: ctx.kbHits[0]?.entry.topic || 'Study Self-Quiz',
      back: quizLines[0] || '',
      subjectId:
        ctx.flashcardHits[0]?.cite.subjectId ||
        ctx.kbHits[0]?.entry.subjectId ||
        (subjectFilterId === 'all' ? subjects[0]?.id || 'phy' : subjectFilterId),
    },
  };
}

function composeSummarizeResponse(
  ctx: StudyRagContext,
  subjectFilterId: string | 'all',
  subjects: Subject[]
): OfflineAiResponse | null {
  const sourceBlocks: string[] = [
    ...ctx.textbookHits.slice(0, 2).map((t) => t.cite.snippet),
    ...ctx.noteHits.slice(0, 2).map((n) => n.cite.snippet),
    ...ctx.flashcardHits.slice(0, 3).map((f) => f.cite.snippet.replace(/^Q:\s*/i, '').replace(/\nA:\s*/i, ' — ')),
    ...ctx.kbHits.slice(0, 3).map((k) => k.entry.summary),
  ];

  const bullets = summarizeSentences(sourceBlocks, 6).map((b) => `- ${b.replace(/^•\s*/, '')}`);
  if (bullets.length === 0) return null;

  const topFormula = ctx.kbHits.find((k) => Boolean(k.entry.formula))?.entry.formula;
  const subjectName =
    subjectFilterId === 'all'
      ? 'Study Overview'
      : `${subjects.find((s) => s.id === subjectFilterId)?.name || ''} Overview`;

  return {
    answer: `### ${subjectName} — Key Takeaways\n\n${bullets.join('\n')}`,
    formula: topFormula,
    citations: [],
    suggestedCard: {
      front: ctx.kbHits[0]?.entry.topic || `${subjectName} Key Points`,
      back: bullets.slice(0, 3).join('\n'),
      subjectId:
        ctx.textbookHits[0]?.cite.subjectId ||
        ctx.noteHits[0]?.cite.subjectId ||
        ctx.kbHits[0]?.entry.subjectId ||
        (subjectFilterId === 'all' ? subjects[0]?.id || 'phy' : subjectFilterId),
    },
  };
}

export function extractEquationsFromText(text: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const addEq = (raw: string) => {
    const cleaned = raw
      .replace(
        /^(?:where|given by|equation(?:\s+is)?|formula(?:\s+is)?|mathematically|expressed as|relation(?:ship)?(?:\s+is)?|we get|so|thus|hence|i\.e\.|e\.g\.)[,:\s]+/i,
        ''
      )
      .replace(/[.,;:!?]+$/, '')
      .trim();
    if (cleaned.length < 4 || cleaned.length > 96) return;
    const key = cleaned.toLowerCase().replace(/\s+/g, '');
    if (seen.has(key)) return;
    seen.add(key);
    found.push(cleaned);
  };

  // 1. Chemical / reaction arrows (→, ⇌, ->)
  const rxnMatches =
    text.match(/[A-Za-z0-9₂₃₄₅₆₇₈₉₀⁺⁻().+\s]{2,48}(?:→|⇌|->)[A-Za-z0-9₂₃₄₅₆₇₈₉₀⁺⁻().+\s]{2,48}/g) || [];
  for (const m of rxnMatches) {
    if (/[A-Z]/.test(m)) addEq(m);
  }

  // 2. Quantitative equations / proportionalities split cleanly by sentence/comma/semicolon/conjunction
  const clauses = text.split(/(?<=[.!?])\s+|\s*[;\n]+\s*|,\s+|\s+\b(?:and|while|where|so|thus|hence)\b\s+/i);
  for (const rawClause of clauses) {
    const clause = rawClause
      .replace(
        /^(?:mathematically|where|given by|the\s+equation(?:\s+is)?|the\s+formula(?:\s+is)?|so|thus|hence|and|or)\s+/i,
        ''
      )
      .replace(/[.,;:!?]+$/, '')
      .trim();
    const matchOp = clause.match(/^(.*?)\s*(=|∝|≈)\s*([^.;!?]{1,56})$/);
    if (!matchOp) continue;
    let lhs = matchOp[1].trim();
    const op = matchOp[2];
    const rhs = matchOp[3].trim();
    if (!lhs || !rhs) continue;

    // If LHS begins with prose before a symbolic equation, trim leading prose words unless it's a math function/constant
    const prosePrefix = lhs.match(
      /^(?:[a-z]{3,}\s+){1,5}?(?=(?:[A-Z0-9ΔΣΦΩλρμθ√(]|[a-z]\b))/
    );
    if (prosePrefix && !/^(?:sin|cos|tan|log|ln|rho|pi|mass|work|heat|area)\b/i.test(prosePrefix[0])) {
      lhs = lhs.slice(prosePrefix[0].length).trim();
    }

    const lhsWords = lhs.split(/\s+/);
    if (lhsWords.length > 9 || lhs.length > 44) continue;
    const eq = `${lhs} ${op} ${rhs}`;
    const hasMathShape =
      /[0-9+\-*/^²³√ΔΣΦΩλρμθ×·()]/.test(eq) || lhsWords.length <= 3;
    if (hasMathShape) addEq(eq);
  }

  return found.slice(0, 4);
}

function splitCleanSentences(text: string): string[] {
  return text
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);
}

function extractBreakdownSteps(text: string, maxSteps = 4): string[] {
  const rawSentences = text
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+|\s*;\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 22);
  const out: string[] = [];
  for (const s of rawSentences) {
    if (out.length >= maxSteps) break;
    out.push(s.length > 180 ? `${s.slice(0, 177)}...` : s);
  }
  return out.length >= 2 ? out : [];
}

interface ScalingLawRule {
  keywords: RegExp;
  formula: string;
  subjectId: string;
  topic: string;
  targetName: string;
  drivers: Array<{
    pattern: RegExp;
    label: string;
    power: number; // +1 direct, +2 squared, -1 inverse, -2 inverse-square, 0.5 sqrt
  }>;
}

const SCALING_LAWS: ScalingLawRule[] = [
  {
    keywords: /\b(kinetic\s+energy|ke\b)/i,
    formula: 'KE = ½ · m · v²',
    subjectId: 'phy',
    topic: 'Kinetic Energy',
    targetName: 'Kinetic energy (KE)',
    drivers: [
      { pattern: /\b(velocity|speed|v)\b/i, label: 'velocity (v)', power: 2 },
      { pattern: /\b(mass|m)\b/i, label: 'mass (m)', power: 1 },
    ],
  },
  {
    keywords: /\b(ohm|current|resistance|voltage)\b/i,
    formula: 'I = V / R   (V = I · R)',
    subjectId: 'phy',
    topic: "Ohm's Law",
    targetName: 'Current (I)',
    drivers: [
      { pattern: /\b(voltage|potential|v)\b/i, label: 'voltage (V)', power: 1 },
      { pattern: /\b(resistance|r)\b/i, label: 'resistance (R)', power: -1 },
    ],
  },
  {
    keywords: /\b(newton|force|acceleration|f\s*=\s*ma)\b/i,
    formula: 'a = F / m   (F = m · a)',
    subjectId: 'phy',
    topic: "Newton's Second Law",
    targetName: 'Acceleration (a)',
    drivers: [
      { pattern: /\b(force|f)\b/i, label: 'net force (F)', power: 1 },
      { pattern: /\b(mass|m)\b/i, label: 'mass (m)', power: -1 },
    ],
  },
  {
    keywords: /\b(gravity|gravitation|gravitational|coulomb|electrostatic)\b/i,
    formula: 'F ∝ (q₁·q₂ or m₁·m₂) / r²',
    subjectId: 'phy',
    topic: 'Inverse-Square Force Law',
    targetName: 'Force (F)',
    drivers: [
      { pattern: /\b(distance|radius|separation|r)\b/i, label: 'distance (r)', power: -2 },
      { pattern: /\b(mass|charge)\b/i, label: 'mass or charge', power: 1 },
    ],
  },
  {
    keywords: /\b(pressure|area|force)\b/i,
    formula: 'P = F / A',
    subjectId: 'phy',
    topic: 'Fluid & Solid Pressure',
    targetName: 'Pressure (P)',
    drivers: [
      { pattern: /\b(area|surface area|a)\b/i, label: 'contact area (A)', power: -1 },
      { pattern: /\b(force|f)\b/i, label: 'force (F)', power: 1 },
      { pattern: /\b(depth|height|h)\b/i, label: 'depth (h)', power: 1 },
    ],
  },
  {
    keywords: /\bpendulum\b/i,
    formula: 'T = 2π√(L / g)',
    subjectId: 'phy',
    topic: 'Simple Pendulum',
    targetName: 'Pendulum period (T)',
    drivers: [
      { pattern: /\b(length|string|l)\b/i, label: 'length (L)', power: 0.5 },
      { pattern: /\b(mass|bob)\b/i, label: 'bob mass (m)', power: 0 },
      { pattern: /\b(gravity|g)\b/i, label: 'gravity (g)', power: -0.5 },
    ],
  },
  {
    keywords: /\b(boyle|ideal gas|gas|volume|pv\s*=\s*nrt)\b/i,
    formula: 'P · V = n · R · T',
    subjectId: 'che',
    topic: 'Ideal Gas Law',
    targetName: 'Pressure (P) at fixed volume/moles or Volume (V) at fixed P',
    drivers: [
      { pattern: /\b(volume|v)\b/i, label: 'volume (V)', power: -1 },
      { pattern: /\b(temperature|kelvin|t)\b/i, label: 'Kelvin temperature (T)', power: 1 },
    ],
  },
  {
    keywords: /\b(wave|wavelength|frequency)\b/i,
    formula: 'v = f · λ   ⇒   λ = v / f',
    subjectId: 'phy',
    topic: 'Wave Equation',
    targetName: 'Wavelength (λ) at constant wave speed',
    drivers: [
      { pattern: /\b(frequency|f)\b/i, label: 'frequency (f)', power: -1 },
      { pattern: /\b(speed|v)\b/i, label: 'wave speed (v)', power: 1 },
    ],
  },
  {
    keywords: /\b(centripetal|circular)\b/i,
    formula: 'F_c = m · v² / r',
    subjectId: 'phy',
    topic: 'Centripetal Force',
    targetName: 'Centripetal force (F_c)',
    drivers: [
      { pattern: /\b(velocity|speed|v)\b/i, label: 'speed (v)', power: 2 },
      { pattern: /\b(radius|r)\b/i, label: 'radius (r)', power: -1 },
      { pattern: /\b(mass|m)\b/i, label: 'mass (m)', power: 1 },
    ],
  },
];

function analyzeWhatIfScaling(
  query: string,
  effectiveQuery: string
): OfflineAiResponse | null {
  const isWhatIf =
    /\b(what happens|if\s+.*\b(doubl|tripl|quadrupl|halv|increas|decreas|reduc|multipli|cuts?|times))\b/i.test(
      query
    );
  if (!isWhatIf) return null;

  let factor: number | null = null;
  let changeWord = 'changes';
  if (/\bdoubl/i.test(query)) {
    factor = 2;
    changeWord = 'is doubled (2×)';
  } else if (/\btripl/i.test(query)) {
    factor = 3;
    changeWord = 'is tripled (3×)';
  } else if (/\bquadrupl/i.test(query)) {
    factor = 4;
    changeWord = 'is quadrupled (4×)';
  } else if (/\bhalv|half\b/i.test(query)) {
    factor = 0.5;
    changeWord = 'is halved (½×)';
  } else {
    const timesM = query.match(/\b(\d+(?:\.\d+)?)\s*(?:x|times)\b/i);
    if (timesM) {
      factor = parseFloat(timesM[1]);
      changeWord = `becomes ${factor}×`;
    } else if (/\bincreas|higher|more|bigger|larger\b/i.test(query)) {
      factor = 2;
      changeWord = 'increases';
    } else if (/\bdecreas|reduc|lower|smaller|less\b/i.test(query)) {
      factor = 0.5;
      changeWord = 'decreases';
    }
  }
  if (factor === null) return null;

  const combinedText = `${query} ${effectiveQuery}`;
  for (const law of SCALING_LAWS) {
    if (!law.keywords.test(combinedText)) continue;
    for (const driver of law.drivers) {
      if (!driver.pattern.test(query)) continue;
      if (driver.power === 0) {
        return {
          answer: `${law.topic} — No Change\n\nChanging ${driver.label} has ZERO effect! By ${law.formula}, ${law.targetName} does not depend on ${driver.label} at all.`,
          intuition: `Even if ${driver.label} ${changeWord}, it cancels out cleanly in the equation.`,
          formula: law.formula,
          steps: [
            `Start with governing equation: ${law.formula}`,
            `Notice ${driver.label} does not appear as a factor in the result.`,
            `Therefore ${law.targetName} remains completely unchanged (1×).`,
          ],
          citations: [],
        };
      }
      const scale = Math.pow(factor, driver.power);
      const scaleLabel =
        Math.abs(scale - Math.round(scale)) < 1e-6
          ? `${Math.round(scale)}×`
          : scale === 0.25
            ? '¼× (4 times smaller)'
            : scale === 0.5
              ? '½× (halved)'
              : `${Math.round(scale * 100) / 100}×`;
      const dir = scale > 1 ? 'INCREASES' : scale < 1 ? 'DECREASES' : 'stays the same';
      const relationDesc =
        driver.power === 2
          ? 'proportional to the square (∝ x²)'
          : driver.power === 1
            ? 'directly proportional (∝ x)'
            : driver.power === 0.5
              ? 'proportional to the square root (∝ √x)'
              : driver.power === -1
                ? 'inversely proportional (∝ 1/x)'
                : driver.power === -2
                  ? 'inversely proportional to the square (∝ 1/x²)'
                  : 'inversely proportional to √x';

      return {
        answer: `${law.topic} — Variable Scaling Result\n\nWhen ${driver.label} ${changeWord}, ${law.targetName} ${dir} by a factor of ${scaleLabel}.`,
        intuition: `According to ${law.formula}, ${law.targetName} is ${relationDesc} to ${driver.label} (holding other variables constant).`,
        formula: law.formula,
        steps: [
          `Governing equation: ${law.formula}`,
          `Scaling exponent for ${driver.label}: power = ${driver.power}`,
          `Substitute multiplier (${factor})^(${driver.power}) = ${scaleLabel}.`,
        ],
        citations: [],
        suggestedCard: {
          front: `In ${law.topic}, what happens if ${driver.label} ${changeWord}?`,
          back: `${law.targetName} ${dir} to ${scaleLabel} (${law.formula})`,
          subjectId: law.subjectId,
        },
      };
    }
  }
  return null;
}

const SYMBOL_LEGEND: Array<{ token: RegExp; desc: string }> = [
  { token: /\bF\b/, desc: 'F = force (N)' },
  { token: /\bm\b/, desc: 'm = mass (kg)' },
  { token: /\ba\b/, desc: 'a = acceleration (m/s²)' },
  { token: /\bv\b/, desc: 'v = velocity / speed (m/s)' },
  { token: /\bu\b/, desc: 'u = initial velocity (m/s)' },
  { token: /\bV\b/, desc: 'V = voltage (V) or volume' },
  { token: /\bI\b/, desc: 'I = electric current (A)' },
  { token: /\bR\b/, desc: 'R = resistance (Ω) or gas constant' },
  { token: /\bP\b/, desc: 'P = pressure (Pa) or power (W)' },
  { token: /\bA\b/, desc: 'A = area (m²) or mass number' },
  { token: /ρ|\brho\b/i, desc: 'ρ = fluid density (kg/m³)' },
  { token: /\bh\b/, desc: 'h = height / depth (m)' },
  { token: /\bg\b/, desc: 'g = gravitational acceleration (≈ 9.8 m/s²)' },
  { token: /\bKE\b/, desc: 'KE = kinetic energy (J)' },
  { token: /\bPE\b/, desc: 'PE = potential energy (J)' },
  { token: /\bQ\b/, desc: 'Q = heat energy (J) or electric charge (C)' },
  { token: /ΔT/, desc: 'ΔT = temperature change (K or °C)' },
  { token: /\bn\b/, desc: 'n = number of moles (mol) or refractive index' },
  { token: /\bT\b/, desc: 'T = absolute temp (K) or wave period (s)' },
  { token: /λ/, desc: 'λ = wavelength (m)' },
  { token: /\bf\b/, desc: 'f = frequency (Hz) or focal length' },
  { token: /\bpH\b/, desc: 'pH = −log₁₀[H⁺] acidity scale (0–14)' },
];

function buildFormulaSymbolGuide(formula: string): string | null {
  const matched: string[] = [];
  for (const item of SYMBOL_LEGEND) {
    if (item.token.test(formula)) {
      matched.push(item.desc);
      if (matched.length >= 4) break;
    }
  }
  return matched.length >= 2 ? `Symbols & Units: ${matched.join(', ')}.` : null;
}

const SI_UNITS_AND_CONSTANTS: Array<{
  pattern: RegExp;
  title: string;
  answer: string;
  formula?: string;
  subjectId: string;
}> = [
  {
    pattern: /\b(si\s+unit|unit\s+of)\b.*\bforce\b|\bnewton\s+unit\b/i,
    title: 'SI Unit of Force',
    answer: 'The SI unit of force is the **Newton (N)**, equal to `1 kg·m/s²` — the force that accelerates a 1 kg mass by 1 m/s².',
    formula: '1 N = 1 kg·m/s²   (F = m × a)',
    subjectId: 'phy',
  },
  {
    pattern: /\b(si\s+unit|unit\s+of)\b.*\b(energy|work|heat)\b/i,
    title: 'SI Unit of Energy & Work',
    answer: 'The SI unit of work, energy, and heat is the **Joule (J)**, equal to `1 N·m` (`1 kg·m²/s²`).',
    formula: '1 J = 1 N·m = 1 kg·m²/s²',
    subjectId: 'phy',
  },
  {
    pattern: /\b(si\s+unit|unit\s+of)\b.*\bpower\b/i,
    title: 'SI Unit of Power',
    answer: 'The SI unit of power is the **Watt (W)**, equal to `1 Joule per second (1 J/s)`.',
    formula: '1 W = 1 J/s   (P = W / t = V · I)',
    subjectId: 'phy',
  },
  {
    pattern: /\b(si\s+unit|unit\s+of)\b.*\bpressure\b/i,
    title: 'SI Unit of Pressure',
    answer: 'The SI unit of pressure is the **Pascal (Pa)**, equal to `1 N/m²`. Standard atmospheric pressure is `101,325 Pa` (`101.3 kPa`).',
    formula: '1 Pa = 1 N/m²   (P = F / A)',
    subjectId: 'phy',
  },
  {
    pattern: /\b(si\s+unit|unit\s+of)\b.*\b(current|charge|voltage|potential|resistance|frequency)\b/i,
    title: 'Key SI Electrical & Wave Units',
    answer:
      '- **Electric Current (I):** Ampere (`A` = C/s)\n- **Electric Charge (Q):** Coulomb (`C` = A·s)\n- **Voltage / Potential (V):** Volt (`V` = J/C)\n- **Resistance (R):** Ohm (`Ω` = V/A)\n- **Frequency (f):** Hertz (`Hz` = cycles/s)',
    formula: 'V = I·R   |   Q = I·t   |   f = 1/T',
    subjectId: 'phy',
  },
  {
    pattern: /\b(value\s+of|what\s+is)\b.*\b(avogadro|speed\s+of\s+light|planck|gas\s+constant|boltzmann|gravity\s+constant|gravitational\s+constant|faraday)\b/i,
    title: 'Fundamental Science Constants',
    answer:
      '- **Speed of light in vacuum (`c`):** `2.998 × 10⁸ m/s` (`≈ 3.0 × 10⁸ m/s`)\n- **Surface gravity (`g`):** `9.81 m/s²`\n- **Universal Gravitation (`G`):** `6.674 × 10⁻¹¹ N·m²/kg²`\n- **Avogadro’s number (`N_A`):** `6.022 × 10²³ mol⁻¹`\n- **Ideal gas constant (`R`):** `8.314 J/(mol·K)` or `0.08206 L·atm/(mol·K)`\n- **Planck’s constant (`h`):** `6.626 × 10⁻³⁴ J·s`\n- **Faraday constant (`F`):** `96,485 C/mol`',
    subjectId: 'phy',
  },
];

export function composeFallbackResponseFromContext(
  ctx: StudyRagContext,
  subjectFilterId: string | 'all',
  subjects: Subject[],
  tutorMode: TutorMode = 'tutor'
): OfflineAiResponse {
  const trimmed = ctx.trimmedQuery;

  if (!trimmed) {
    return {
      answer:
        '### Novi AI · Offline Mode\n\nAsk any science, math, coding, or study question — I combine step-by-step solvers, conceptual explanations with formulas, and your **Notebooks, Textbooks & Flashcards** 100% offline.',
      citations: [],
    };
  }

  if (ctx.intent === 'greeting') {
    return {
      answer:
        '### Hello! I am Novi AI\n\nI work **100% offline** in structured AI Mode to give clear, step-by-step explanations:\n- **Concepts & Science Doubts:** Intuition, governing equations, symbol meanings & real examples (e.g. *"Why does ice float?"*, *"Explain Ohm\'s law with equations"*)\n- **Comparisons & Summaries:** Clear breakdowns like *"Mitosis vs Meiosis"* or *"Summarize my Physics notes"*\n- **Step-by-Step Math & STEM Solver:** Algebra, calculus, physics, stoichiometry, gas laws, genetics & camera-scanned equations',
      citations: [],
    };
  }

  if (
    ctx.asksAboutLibrary &&
    ctx.textbookHits.length === 0 &&
    ctx.noteHits.length === 0 &&
    ctx.flashcardHits.length === 0
  ) {
    return {
      answer:
        'I cannot read PDFs or books stored in your **Library**.\n\nNovi AI only accesses your **Notebooks**, **Textbooks**, and **Flashcards** so Library reading stays separate and private. If it is a study book, import it under **Textbooks** instead.',
      citations: [],
    };
  }

  if (ctx.mathResult && ctx.mathResult.handled) {
    const mathIntuition =
      ctx.kbHits[0]?.entry.intuition ||
      (ctx.intent === 'eli5' || ctx.intent === 'explain' || tutorMode === 'solver' || /\b(why|explain|how)\b/i.test(trimmed)
        ? `Goal: isolate the target value step-by-step while keeping both sides mathematically balanced.`
        : undefined);
    const wantsConceptToo =
      ctx.kbHits[0] &&
      ctx.kbHits[0].score >= 0.52 &&
      /\b(explain|why|how|concept|and)\b/i.test(trimmed);
    const titleLow = ctx.mathResult.title.toLowerCase();
    const matchedKbWatchOut =
      titleLow.includes('quadratic')
        ? KNOWLEDGE_BASE.find((k) => k.id === 'mat-quadratic')?.commonMistake
        : titleLow.includes('derivative')
          ? KNOWLEDGE_BASE.find((k) => k.id === 'mat-derivatives-intuition')?.commonMistake
          : titleLow.includes('integral')
            ? KNOWLEDGE_BASE.find((k) => k.id === 'mat-integrals-intuition')?.commonMistake
            : ctx.kbHits[0] && ctx.kbHits[0].score >= 0.52
              ? ctx.kbHits[0].entry.commonMistake
              : undefined;
    const mathWatchOut =
      matchedKbWatchOut ||
      'Double-check signs (+/-) when moving terms across "=" and plug your answer back into the original equation to verify.';
    const mathSections = [`### ${ctx.mathResult.title}\n\n**Result:** \`${ctx.mathResult.answer}\``];
    if (wantsConceptToo) {
      mathSections.push(`### Concept Context — ${ctx.kbHits[0].entry.topic}\n${ctx.kbHits[0].entry.summary}`);
    }
    mathSections.push(`**Watch out:** ${mathWatchOut}`);
    return {
      answer: mathSections.join('\n\n'),
      intuition: mathIntuition,
      formula: ctx.mathResult.formula || ctx.kbHits[0]?.entry.formula,
      steps: ctx.mathResult.steps,
      citations: [],
      suggestedCard: {
        front: trimmed,
        back: `${ctx.mathResult.answer}\n${ctx.mathResult.steps.join(' | ')}`,
        subjectId: subjectFilterId === 'all' ? 'mat' : subjectFilterId,
      },
    };
  }

  if (ctx.subjectResult && ctx.subjectResult.handled) {
    const topKb = ctx.kbHits[0];
    const wantsConceptToo =
      topKb && topKb.score >= 0.45 && (tutorMode === 'solver' || /\b(explain|why|how|concept|and)\b/i.test(trimmed));
    const subjWatchOut =
      topKb?.entry.commonMistake ||
      'Always verify SI units match before substituting values into the formula.';
    const subjSections = [`### ${ctx.subjectResult.title}\n\n**Result:** \`${ctx.subjectResult.answer}\``];
    if (wantsConceptToo) {
      subjSections.push(`### Why It Works — ${topKb.entry.topic}\n${topKb.entry.summary}`);
    }
    subjSections.push(`**Watch out:** ${subjWatchOut}`);
    const symbolGuide = ctx.subjectResult.formula
      ? buildFormulaSymbolGuide(ctx.subjectResult.formula)
      : null;
    return {
      answer: subjSections.join('\n\n'),
      intuition: topKb?.entry.intuition,
      formula: ctx.subjectResult.formula,
      steps:
        symbolGuide && !ctx.subjectResult.steps.some((s) => s.startsWith('Symbols & Units'))
          ? [...ctx.subjectResult.steps, symbolGuide]
          : ctx.subjectResult.steps,
      citations: [],
      suggestedCard: {
        front: trimmed,
        back: `${ctx.subjectResult.answer}\n${ctx.subjectResult.steps.join(' | ')}`,
        subjectId:
          subjectFilterId !== 'all'
            ? subjectFilterId
            : subjects.some((s) => s.id === ctx.subjectResult!.subjectId)
              ? ctx.subjectResult.subjectId
              : subjects[0]?.id || 'phy',
      },
    };
  }

  const whatIf = analyzeWhatIfScaling(trimmed, ctx.effectiveQuery);
  if (whatIf) {
    return {
      ...whatIf,
      answer: whatIf.answer.startsWith('#') ? whatIf.answer : `### ${whatIf.answer}`,
    };
  }

  for (const unitItem of SI_UNITS_AND_CONSTANTS) {
    if (unitItem.pattern.test(trimmed)) {
      return {
        answer: `### ${unitItem.title}\n\n${unitItem.answer}`,
        formula: unitItem.formula,
        citations: [],
        suggestedCard: {
          front: unitItem.title,
          back: unitItem.answer.replace(/[*`]/g, ''),
          subjectId: subjectFilterId === 'all' ? unitItem.subjectId : subjectFilterId,
        },
      };
    }
  }

  if (ctx.intent === 'compare') {
    const compared = composeCompareResponse(ctx, subjectFilterId, subjects);
    if (compared) {
      return compared;
    }
  }

  if (ctx.intent === 'quiz' || (tutorMode === 'quizzer' && ctx.intent !== 'summarize' && ctx.intent !== 'mistake' && ctx.intent !== 'eli5' && ctx.intent !== 'example')) {
    const quizzed = composeQuizResponse(ctx, subjectFilterId, subjects);
    if (quizzed) {
      return quizzed;
    }
  }

  if (ctx.intent === 'summarize') {
    const summarized = composeSummarizeResponse(ctx, subjectFilterId, subjects);
    if (summarized) {
      return summarized;
    }
  }

  // Direct definition fast-path when RAG over full notebooks/textbooks is skipped
  if (ctx.ragSkipped) {
    const quickDef = lookupQuickDefinition(ctx.definitionTerm || trimmed);
    if (quickDef) {
      return {
        answer: `### ${quickDef.term}\n\n${quickDef.definition}`,
        formula: quickDef.formula,
        example: quickDef.example,
        citations: [],
        ragSkipped: true,
        ragSkipReason: ctx.ragSkipReason,
        cutoffApplied: ctx.cutoffApplied,
        suggestedCard: {
          front: `Define ${quickDef.term}`,
          back: quickDef.definition.replace(/[*`]/g, ''),
          subjectId: subjectFilterId === 'all' ? quickDef.subjectId : subjectFilterId,
        },
      };
    }
    const directKb = ctx.kbHits[0];
    if (directKb && directKb.score >= RELEVANCE_SCORE_CUTOFF) {
      return {
        answer: `### ${directKb.entry.topic}\n\n${directKb.entry.summary}`,
        intuition: directKb.entry.intuition,
        formula: directKb.entry.formula,
        example: directKb.entry.example,
        citations: [],
        ragSkipped: true,
        ragSkipReason: ctx.ragSkipReason,
        cutoffApplied: ctx.cutoffApplied,
        suggestedCard: {
          front: `Define ${directKb.entry.topic}`,
          back: directKb.entry.summary,
          subjectId: subjectFilterId === 'all' ? directKb.entry.subjectId : subjectFilterId,
        },
      };
    }
  }

  const topBook = ctx.textbookHits[0];
  const topNote = ctx.noteHits[0];
  const topCard = ctx.flashcardHits[0];
  const topKb = ctx.kbHits[0];

  const GENERIC_QUERY_WORDS = new Set([
    'explain', 'define', 'what', 'why', 'how', 'principle', 'principles', 'theory', 'effect',
    'formula', 'equation', 'equations', 'formulas', 'law', 'laws', 'concept', 'concepts',
    'topic', 'topics', 'physics', 'chemistry', 'biology', 'science', 'maths', 'math',
    'difference', 'compare', 'simply', 'simpler', 'example', 'examples', 'mistake', 'mistakes',
    'avoid', 'about', 'using', 'chapter', 'notes', 'textbook', 'detail', 'steps', 'rule', 'rules',
    'derive', 'derivation', 'derivations', 'derived', 'prove', 'proof', 'obtain',
  ]);
  const distinctiveQueryTerms = ctx.tokens.filter(
    (t) => t.length >= 2 && !GENERIC_QUERY_WORDS.has(t)
  );
  const topKbRaw = topKb
    ? `${topKb.entry.topic} ${topKb.entry.keywords.join(' ')} ${topKb.entry.formula || ''} ${topKb.entry.summary}`
    : '';
  const topKbTerms = topKb ? extractTermCounts(topKbRaw) : null;
  const topKbCompact = normalizeSuperscripts(topKbRaw).replace(/\s+/g, '');
  const trimmedCompact = normalizeSuperscripts(trimmed).replace(/\s+/g, '');
  const kbMatchesDistinctive =
    distinctiveQueryTerms.length === 0 ||
    Boolean(
      topKbTerms &&
        (distinctiveQueryTerms.some(
          (t) =>
            topKbTerms.counts.has(t) ||
            topKbTerms.stems.has(stemWord(t)) ||
            ((t.includes('=') || t.includes('^')) && topKbCompact.includes(t))
        ) ||
          (topKb!.entry.keywords.some((kw) => {
            const kwC = normalizeSuperscripts(kw).replace(/\s+/g, '');
            return kwC.length >= 4 && trimmedCompact.includes(kwC);
          })))
    );

  const kbActive = Boolean(topKb && topKb.score >= RELEVANCE_SCORE_CUTOFF && kbMatchesDistinctive);
  const parts: string[] = [];

  // Detect multi-topic overview queries (e.g., "Newton's laws", "gas laws", "thermodynamics and waves", "cell division")
  const companionKbs = kbActive
    ? ctx.kbHits
        .slice(1, 4)
        .filter((h) => h.score >= Math.max(RELEVANCE_SCORE_CUTOFF, topKb!.score * 0.72))
        .map((h) => h.entry)
    : [];

  // Collect extracted equations & non-copy-paste synthesis from matched Textbooks/Notebooks/Flashcards above cutoff
  const studySnippets = [
    ...(topBook && topBook.score >= RELEVANCE_SCORE_CUTOFF && (!kbActive || topBook.score >= topKb!.score * 0.7)
      ? [topBook.cite.snippet]
      : []),
    ...(ctx.textbookHits[1] && ctx.textbookHits[1].score >= 0.48 ? [ctx.textbookHits[1].cite.snippet] : []),
    ...(topNote && topNote.score >= RELEVANCE_SCORE_CUTOFF ? [topNote.cite.snippet] : []),
    ...(topCard && topCard.score >= RELEVANCE_SCORE_CUTOFF ? [topCard.cite.snippet] : []),
  ];
  const extractedFormulas = extractEquationsFromText(studySnippets.join('\n'));

  const kbEntry = kbActive ? topKb!.entry : undefined;
  const allCompanionFormulas = companionKbs
    .map((e) => e.formula)
    .filter((f): f is string => Boolean(f))
    .reduce<string[]>((acc, f) => acc.concat(f.split(/\s*\|\s*/)), []);
  const combinedFormula = Array.from(
    new Set([
      ...(kbEntry?.formula ? kbEntry.formula.split(/\s*\|\s*/) : []),
      ...allCompanionFormulas.slice(0, 2),
      ...extractedFormulas,
    ])
  )
    .filter(Boolean)
    .slice(0, 5)
    .join('   |   ');

  let synthesizedExample = kbEntry?.example;
  let synthesizedIntuition = kbEntry?.intuition;
  let synthesizedSteps: string[] | undefined = kbEntry?.steps?.length ? [...kbEntry.steps] : undefined;

  if (kbActive && ctx.intent === 'eli5') {
    const entry = topKb!.entry;
    parts.push(`### ${entry.topic} — Simple Intuition\n\n${entry.intuition || entry.summary}`);
    if (entry.intuition && entry.summary) {
      parts.push(`### Why It Works\n${entry.summary}`);
    }
  } else if (kbActive && ctx.intent === 'mistake') {
    const entry = topKb!.entry;
    parts.push(
      `### ${entry.topic} — Key Pitfalls to Avoid\n\n${
        entry.commonMistake ||
        'Pay close attention to units, boundary conditions, and exact definitions when answering questions on this topic.'
      }`
    );
    parts.push(`### Core Principle\n${entry.summary}`);
  } else if (kbActive && ctx.intent === 'example') {
    const entry = topKb!.entry;
    parts.push(
      `### ${entry.topic} — Worked Example\n\n${
        entry.example || entry.summary
      }`
    );
    if (entry.formula) {
      parts.push(`**Key Equation:** \`${entry.formula}\``);
    }
  } else if (kbActive && ctx.intent === 'derive') {
    const entry = topKb!.entry;
    const derivLines = entry.derivation?.length
      ? entry.derivation
      : entry.steps?.length
        ? entry.steps
        : extractBreakdownSteps(entry.summary);
    parts.push(`### ${entry.topic} — Step-by-Step Derivation`);
    if (derivLines.length > 0) {
      parts.push(derivLines.map((line, i) => `${i + 1}. ${line}`).join('\n'));
    } else {
      parts.push(entry.summary);
    }
    if (entry.formula) {
      parts.push(`**Final Result:** \`${entry.formula}\``);
    }
    parts.push(`### Physical / Mathematical Meaning\n${entry.summary}`);
  } else if (kbActive) {
    const entry = topKb!.entry;
    if (companionKbs.length >= 1 && /\b(laws?|types?|all|overview|basics?|guide|compare)\b/i.test(trimmed)) {
      parts.push(`### AI Overview — ${entry.topic} & Related Concepts`);
      parts.push(`- **${entry.topic}:** ${entry.summary}`);
      for (const comp of companionKbs.slice(0, 2)) {
        parts.push(`- **${comp.topic}:** ${comp.summary}`);
      }
    } else {
      parts.push(`### ${entry.topic}\n\n${entry.summary}`);
    }

    if (entry.derivation && entry.derivation.length > 0) {
      parts.push(
        `### Step-by-Step Derivation\n${entry.derivation
          .map((line, i) => `${i + 1}. ${line}`)
          .join('\n')}`
      );
    }
  } else if (studySnippets.length > 0) {
    // Pure Textbook / Notebook / Flashcard synthesis: EXPLAIN & derive equations cleanly without a "Study Notes" section
    const allSentences = studySnippets.reduce<string[]>(
      (acc, sn) => acc.concat(splitCleanSentences(sn)),
      []
    );
    const seenSent = new Set<string>();
    const uniqueSentences: string[] = [];
    for (const s of allSentences) {
      const k = s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 56);
      if (k && !seenSent.has(k)) {
        seenSent.add(k);
        uniqueSentences.push(s);
      }
    }

    const exampleSent = uniqueSentences.find((s) =>
      /\b(for example|e\.g\.|suppose|consider|such as)\b/i.test(s)
    );
    if (!synthesizedExample && exampleSent) {
      synthesizedExample = exampleSent;
    }

    const mechanismSentences = uniqueSentences.filter(
      (s) =>
        s !== exampleSent &&
        /\b(because|therefore|since|causes|leads to|results in|converts|proportional|increases|decreases|depends on|reacts|produces|transfers|balances)\b|[=→⇌∝]/i.test(
          s
        )
    );
    const coreConceptSentences = uniqueSentences.filter(
      (s) => s !== exampleSent && !mechanismSentences.includes(s)
    );

    const leadLine =
      coreConceptSentences[0] ||
      mechanismSentences[0] ||
      uniqueSentences[0] ||
      studySnippets[0];

    const explanationLines: string[] = [];
    explanationLines.push(`### Explanation\n\n${leadLine}`);

    const propSent = uniqueSentences.find((s) =>
      /\b(directly proportional|inversely proportional|depends on|as .* increases)\b/i.test(s)
    );
    if (!synthesizedIntuition && propSent) {
      synthesizedIntuition = propSent;
    } else if (!synthesizedIntuition && extractedFormulas.length > 0) {
      synthesizedIntuition = `Quantitatively governed by ${extractedFormulas[0]} — changing any variable on one side directly shifts the resulting value on the other.`;
    }

    const stepList: string[] = [];
    if (extractedFormulas.length > 0) {
      stepList.push(
        `Start from the governing relation: ${extractedFormulas[0]}.`
      );
    }
    for (const ms of mechanismSentences.slice(0, 3)) {
      if (ms !== leadLine) stepList.push(ms);
    }
    for (const cs of coreConceptSentences.slice(1, 3)) {
      if (stepList.length < 3 && cs !== leadLine) stepList.push(cs);
    }
    if (stepList.length > 0) {
      synthesizedSteps = stepList;
    }

    const keyPoints = [...coreConceptSentences.slice(1, 3), ...mechanismSentences.slice(0, 2)]
      .filter((s) => s !== leadLine)
      .slice(0, 3);
    if (keyPoints.length > 0) {
      explanationLines.push(`### How It Works\n${keyPoints.map((kp) => `- ${kp}`).join('\n')}`);
    }

    parts.push(explanationLines.join('\n\n'));
  }

  if (parts.length > 0) {
    const primarySubj =
      topBook?.cite.subjectId ||
      topCard?.cite.subjectId ||
      topNote?.cite.subjectId ||
      (kbActive && subjects.some((s) => s.id === topKb!.entry.subjectId)
        ? topKb!.entry.subjectId
        : undefined) ||
      (subjectFilterId === 'all' ? subjects[0]?.id || 'phy' : subjectFilterId);

    const isScienceDomain = ['phy', 'che', 'bio', 'mat', 'cs'].includes(primarySubj) || Boolean(combinedFormula);

    if (ctx.intent === 'derive' && kbEntry?.derivation?.length) {
      synthesizedSteps = undefined;
    } else if (!synthesizedSteps?.length) {
      const candidateSteps = extractBreakdownSteps(
        kbEntry?.summary || topBook?.cite.snippet || topNote?.cite.snippet || ''
      );
      if (candidateSteps.length > 0) {
        synthesizedSteps = candidateSteps;
      } else if (combinedFormula) {
        synthesizedSteps = [
          `Identify the known physical or chemical quantities in the problem.`,
          `Apply the governing equation (${combinedFormula.split('|')[0].trim()}) and ensure consistent SI units.`,
        ];
      }
    } else if (
      isScienceDomain &&
      combinedFormula &&
      !synthesizedSteps.some((st) => /[=→⇌∝]/.test(st))
    ) {
      synthesizedSteps.unshift(`Governing Equation: ${combinedFormula.split('|')[0].trim()}`);
    }

    const watchOutTip =
      ctx.intent !== 'mistake'
        ? kbEntry?.commonMistake ||
          (combinedFormula
            ? 'Check that all units (m, kg, s, mol, K, V, A) match before substituting numbers into the equation.'
            : undefined)
        : undefined;

    if (watchOutTip) {
      parts.push(`**Watch out:** ${watchOutTip}`);
    }

    if (combinedFormula && synthesizedSteps) {
      const symbolGuide = buildFormulaSymbolGuide(combinedFormula);
      if (symbolGuide && !synthesizedSteps.some((st) => st.startsWith('Symbols & Units'))) {
        synthesizedSteps = [...synthesizedSteps, symbolGuide];
      }
    }

    return {
      answer: parts.join('\n\n'),
      intuition: ctx.intent !== 'eli5' ? synthesizedIntuition : undefined,
      formula: combinedFormula || undefined,
      steps: synthesizedSteps && synthesizedSteps.length > 0 ? synthesizedSteps : undefined,
      example: ctx.intent !== 'example' ? synthesizedExample : undefined,
      citations: [],
      suggestedCard: {
        front: kbActive && topKb!.score >= 0.55 ? kbEntry!.topic : trimmed,
        back:
          kbEntry?.summary ||
          `${topBook?.cite.snippet || topCard?.cite.snippet || topNote?.cite.snippet || ''}${
            combinedFormula ? `\nFormula: ${combinedFormula}` : ''
          }`,
        subjectId: primarySubj,
      },
    };
  }

  return {
    answer:
      `### Nothing Matched Above Relevance Cutoff (${ctx.cutoffApplied.toFixed(2)}) for "${trimmed}"\n\nTry asking:\n- **Simple Definition (Skips RAG):** \`"What is osmosis?"\`, \`"Define simile"\`, \`"Define catalyst"\`\n- **Concept or Doubt:** \`"Explain Ohm's law with equations"\`, \`"Why does ice float?"\`, \`"Compare mitosis and meiosis"\`\n- **What-If Scaling:** \`"What happens to kinetic energy if velocity is doubled?"\`\n- **Math & Science Solvers:** \`"solve 3x^2 - 12x + 9 = 0"\`, \`"molar mass of H2SO4"\`, \`"derivative of 4x^3 + 2x"\`\n- Or add your chapter PDF under **Textbooks** / write notes & flashcards so Hybrid Search can index them offline.`,
    citations: [],
  };
}

export async function askOfflineAi(
  query: string,
  subjectFilterId: string | 'all',
  subjects: Subject[],
  focusedBookId: string | 'all' = 'all',
  history: Array<{ role: 'user' | 'ai'; text: string }> = [],
  tutorMode: TutorMode = 'tutor'
): Promise<OfflineAiResponse> {
  const ctx = await retrieveAllowedStudyContext(
    query,
    subjectFilterId,
    subjects,
    focusedBookId,
    history
  );
  const resp = composeFallbackResponseFromContext(ctx, subjectFilterId, subjects, tutorMode);

  const primarySubj =
    resp.suggestedCard?.subjectId ||
    ctx.kbHits[0]?.entry.subjectId ||
    ctx.citations[0]?.subjectId ||
    ctx.textbookHits[0]?.cite.subjectId ||
    ctx.noteHits[0]?.cite.subjectId ||
    ctx.flashcardHits[0]?.cite.subjectId;

  const routedModel = routeModelForQuery({
    query: ctx.trimmedQuery,
    subjectFilterId,
    subjects,
    inferredSubjectId: primarySubj,
  });

  const ragModeLabel = ctx.ragSkipped
    ? 'Direct Definition (RAG skipped)'
    : `Hybrid RAG (BM25+Vectors, cutoff ${ctx.cutoffApplied.toFixed(2)})`;

  return {
    ...resp,
    routedModel,
    ragSkipped: ctx.ragSkipped,
    ragSkipReason: ctx.ragSkipReason,
    cutoffApplied: ctx.cutoffApplied,
    engineLabel: `${routedModel.modelName} · ${ragModeLabel}`,
  };
}
