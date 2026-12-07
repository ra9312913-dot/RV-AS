// Section-Aware Chunker (150-250 tokens), Dense Semantic Vectorizer, Hybrid BM25 + Cosine Search & Relevance Cutoff

export const CHUNK_MIN_TOKENS = 150;
export const CHUNK_MAX_TOKENS = 250;
export const CHUNK_OVERLAP_TOKENS = 32;
export const RELEVANCE_SCORE_CUTOFF = 0.34;

export const VECTOR_DIMS = 192;

export const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
  'explain', 'define', 'tell', 'me', 'about', 'please', 'can', 'you', 'could',
  'would', 'help', 'understand', 'simple', 'simpler', 'easy', 'easier',
  'in', 'on', 'at', 'of', 'to', 'for', 'with', 'by', 'from', 'and', 'or',
  'do', 'does', 'did', 'give', 'write', 'short', 'note', 'notes', 'doubt',
  'find', 'show', 'list', 'summarize', 'summary', 'overview', 'recap', 'revision',
  'key', 'points', 'quiz', 'test', 'practice', 'question', 'questions', 'using',
  'into', 'textbook', 'book', 'books', 'chapter', 'page', 'according', 'say', 'says',
  'flashcard', 'flashcards', 'card', 'cards', 'notebook', 'notebooks', 'current',
  'subject', 'subjects', 'compare', 'contrast', 'difference', 'between', 'versus', 'vs',
  'this', 'that', 'it', 'they', 'them', 'detail', 'details', 'more', 'example',
]);

export const STEM_SYNONYMS: Record<string, string[]> = {
  vel: ['velocity', 'speed'],
  velocity: ['speed'],
  accel: ['acceleration'],
  acc: ['acceleration'],
  eq: ['equation', 'formula'],
  eqn: ['equation', 'formula'],
  eqns: ['equations', 'formulas'],
  diff: ['derivative', 'differentiation'],
  derivative: ['differentiate', 'differentiation'],
  integ: ['integral', 'integration'],
  integral: ['integrate', 'integration'],
  temp: ['temperature', 'heat'],
  mol: ['mole', 'molar'],
  molar: ['mole', 'mass'],
  conc: ['concentration', 'molarity'],
  ke: ['kinetic', 'energy'],
  pe: ['potential', 'energy'],
  emf: ['voltage', 'potential'],
  volt: ['voltage'],
  amp: ['current'],
  res: ['resistance'],
  thermo: ['thermodynamics', 'heat', 'entropy'],
  electro: ['electricity', 'charge', 'current'],
  mag: ['magnetic', 'magnetism'],
  geo: ['geometry'],
  trig: ['trigonometry', 'sin', 'cos', 'tan'],
  calc: ['calculus'],
  alg: ['algebra'],
  mito: ['mitochondria', 'atp'],
  photo: ['photosynthesis', 'chlorophyll'],
  resp: ['respiration', 'cellular'],
  dna: ['genetics', 'nucleotide', 'gene'],
  rna: ['transcription', 'translation'],
  algo: ['algorithm', 'complexity'],
  os: ['operating', 'system'],
  db: ['database', 'sql'],
};

export const META_QUERY_WORDS = new Set([
  'equation', 'equations', 'formula', 'formulas', 'law', 'laws',
  'principle', 'principles', 'theory', 'concept', 'concepts', 'topic', 'topics',
  'example', 'examples', 'rule', 'rules', 'science', 'physics', 'chemistry',
  'biology', 'maths', 'math', 'calculation', 'calculations',
  'derive', 'derivation', 'derivations', 'derived', 'prove', 'proof', 'obtain',
]);

export function stemWord(word: string): string {
  const w = word.toLowerCase().trim();
  if (w.length < 5) return w;
  if (w.endsWith('ation') && w.length > 7) return w.slice(0, -5);
  if (w.endsWith('tions') && w.length > 7) return w.slice(0, -4);
  if (w.endsWith('tion') && w.length > 6) return w.slice(0, -3);
  if (w.endsWith('ment') && w.length > 6) return w.slice(0, -4);
  if (w.endsWith('ities') && w.length > 7) return w.slice(0, -5) + 'y';
  if (w.endsWith('ity') && w.length > 6) return w.slice(0, -3);
  if (w.endsWith('ies') && w.length > 5) return w.slice(0, -3) + 'y';
  if (w.endsWith('ied') && w.length > 5) return w.slice(0, -3) + 'y';
  if (w.endsWith('ing') && w.length > 6) return w.slice(0, -3);
  if (w.endsWith('ers') && w.length > 5) return w.slice(0, -3);
  if (w.endsWith('ed') && w.length > 5) return w.slice(0, -2);
  if (w.endsWith('es') && w.length > 5) return w.slice(0, -2);
  if (w.endsWith('ly') && w.length > 5) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 4) return w.slice(0, -1);
  return w;
}

export function normalizeSuperscripts(text: string): string {
  return text.toLowerCase().replace(/²/g, '^2').replace(/³/g, '^3');
}

export function tokenize(text: string): string[] {
  return normalizeSuperscripts(text)
    .replace(/[^\p{L}\p{N}^+\-*/=.]+/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export function expandTokens(tokens: string[]): string[] {
  const out = new Set<string>();
  for (const t of tokens) {
    out.add(t);
    const st = stemWord(t);
    if (st.length > 1) out.add(st);
    const syns = STEM_SYNONYMS[t] || STEM_SYNONYMS[st];
    if (syns) {
      for (const s of syns) {
        out.add(s);
        out.add(stemWord(s));
      }
    }
  }
  return Array.from(out);
}

export function extractTermCounts(text: string): {
  words: string[];
  counts: Map<string, number>;
  stems: Map<string, number>;
} {
  const words = normalizeSuperscripts(text)
    .replace(/[^\p{L}\p{N}^+\-*/=.]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  const counts = new Map<string, number>();
  const stems = new Map<string, number>();
  for (const w of words) {
    counts.set(w, (counts.get(w) || 0) + 1);
    const st = stemWord(w);
    stems.set(st, (stems.get(st) || 0) + 1);
  }
  return { words, counts, stems };
}

/**
 * Estimates BPE/WordPiece token count (~1.3x English words + symbol overhead)
 * so chunks consistently land inside the 150-250 token sweet spot.
 */
export function estimateTokenCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  const parts = trimmed.split(/\s+/).filter(Boolean);
  let tokens = 0;
  for (const p of parts) {
    if (p.length <= 4) tokens += 1;
    else if (p.length <= 9) tokens += 1.3;
    else tokens += Math.ceil(p.length / 4.2);
  }
  return Math.max(1, Math.round(tokens));
}

export interface StudyChunk {
  id: string;
  sourceKind: 'book' | 'notebook' | 'flashcard';
  sourceId: string;
  sourceTitle: string;
  sectionTitle: string;
  subjectId?: string;
  page?: number;
  box?: number;
  tokenCount: number;
  text: string;
  indexedText: string;
  vector?: Float32Array;
}

function detectHeadingLine(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 88) return null;

  // Markdown headings: #, ##, ###
  const md = /^#{1,4}\s+(.+)$/.exec(trimmed);
  if (md) return md[1].replace(/[*`#]+/g, '').trim();

  // Explicit Chapter / Unit / Section / Theorem / Definition headers
  if (/^(?:chapter|unit|section|part|module|theorem|definition|law|rule|topic)\s*[:.\dIVX-]*/i.test(trimmed) && !/[.!?]$/.test(trimmed)) {
    return trimmed.replace(/[:\-–]+$/, '').trim();
  }

  // Numbered headings e.g. "1.2 Kinetic Energy" or "3.4 Ohm's Law"
  if (/^\d+(?:\.\d+)*[.)]?\s+[A-Z][\w\s'()\-&,/]{2,68}$/.test(trimmed) && !/[.!?]$/.test(trimmed)) {
    return trimmed.trim();
  }

  // Short standalone Title-Case or ALL-CAPS header line without terminal sentence punctuation
  const words = trimmed.split(/\s+/);
  if (words.length >= 1 && words.length <= 8 && !/[.!?;,]$/.test(trimmed) && !/=/.test(trimmed)) {
    const isAllCaps = trimmed === trimmed.toUpperCase() && /[A-Z]{3}/.test(trimmed);
    const titleRatio = words.filter((w) => /^[A-Z]/.test(w)).length / words.length;
    if (isAllCaps || (words.length >= 2 && titleRatio >= 0.75)) {
      return trimmed.replace(/[:]+$/, '').trim();
    }
  }

  return null;
}

function splitLongUnitBySentences(text: string, maxTokens: number, overlapTokens: number): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length <= 1) {
    // Hard word-level split fallback for unbroken wall of text
    const words = text.split(/\s+/).filter(Boolean);
    const targetWords = Math.max(80, Math.floor(maxTokens / 1.3));
    const stepWords = Math.max(50, targetWords - Math.floor(overlapTokens / 1.3));
    const out: string[] = [];
    for (let i = 0; i < words.length; i += stepWords) {
      out.push(words.slice(i, i + targetWords).join(' '));
      if (i + targetWords >= words.length) break;
    }
    return out;
  }

  const out: string[] = [];
  let buf: string[] = [];
  let bufToks = 0;

  for (const sent of sentences) {
    const sToks = estimateTokenCount(sent);
    if (buf.length > 0 && bufToks + sToks > maxTokens) {
      out.push(buf.join(' '));
      // Retain overlap tail up to overlapTokens
      const tail: string[] = [];
      let tailToks = 0;
      for (let j = buf.length - 1; j >= 0; j--) {
        const st = estimateTokenCount(buf[j]);
        if (tailToks + st > overlapTokens && tail.length > 0) break;
        tail.unshift(buf[j]);
        tailToks += st;
      }
      buf = [...tail, sent];
      bufToks = tailToks + sToks;
    } else {
      buf.push(sent);
      bufToks += sToks;
    }
  }
  if (buf.length > 0) {
    out.push(buf.join(' '));
  }
  return out;
}

/**
 * Splits arbitrary study text into 150-250 token chunks while preserving
 * the nearest hierarchical section title for each chunk.
 */
export function chunkDocumentWithSections(params: {
  text: string;
  sourceKind: StudyChunk['sourceKind'];
  sourceId: string;
  sourceTitle: string;
  defaultSectionTitle: string;
  subjectId?: string;
  page?: number;
  box?: number;
  minTokens?: number;
  maxTokens?: number;
}): StudyChunk[] {
  const {
    text,
    sourceKind,
    sourceId,
    sourceTitle,
    defaultSectionTitle,
    subjectId,
    page,
    box,
    minTokens = CHUNK_MIN_TOKENS,
    maxTokens = CHUNK_MAX_TOKENS,
  } = params;

  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];

  // Step 1: Parse lines into labeled section blocks
  const lines = clean.split('\n');
  const sectionBlocks: Array<{ sectionTitle: string; body: string }> = [];
  let currentSection = defaultSectionTitle;
  let currentLines: string[] = [];

  const flushBlock = () => {
    const body = currentLines.join('\n').trim();
    if (body) {
      sectionBlocks.push({ sectionTitle: currentSection, body });
    }
    currentLines = [];
  };

  for (const line of lines) {
    const heading = detectHeadingLine(line);
    if (heading) {
      flushBlock();
      currentSection = heading;
    } else {
      currentLines.push(line);
    }
  }
  flushBlock();

  if (sectionBlocks.length === 0) {
    sectionBlocks.push({ sectionTitle: defaultSectionTitle, body: clean });
  }

  // Step 2: Within each section block, pack paragraphs into 150-250 token chunks
  const chunks: StudyChunk[] = [];
  let chunkOrdinal = 0;

  for (const block of sectionBlocks) {
    const paras = block.body
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);

    const packedTexts: string[] = [];
    let activeText = '';
    let activeTokens = 0;

    for (const para of paras) {
      const pToks = estimateTokenCount(para);
      if (pToks > maxTokens) {
        if (activeText) {
          packedTexts.push(activeText);
          activeText = '';
          activeTokens = 0;
        }
        packedTexts.push(...splitLongUnitBySentences(para, maxTokens, CHUNK_OVERLAP_TOKENS));
        continue;
      }

      if (activeTokens > 0 && activeTokens + pToks > maxTokens && activeTokens >= minTokens) {
        packedTexts.push(activeText);
        activeText = para;
        activeTokens = pToks;
      } else if (activeTokens > 0 && activeTokens + pToks > maxTokens) {
        // Split gently across sentences between active and para
        const combinedSplits = splitLongUnitBySentences(`${activeText}\n${para}`, maxTokens, CHUNK_OVERLAP_TOKENS);
        packedTexts.push(...combinedSplits.slice(0, -1));
        activeText = combinedSplits[combinedSplits.length - 1] || '';
        activeTokens = estimateTokenCount(activeText);
      } else {
        activeText = activeText ? `${activeText}\n${para}` : para;
        activeTokens += pToks;
      }
    }

    if (activeText) {
      // If final sliver is tiny (< 85 tokens) and previous chunk has headroom, merge under maxTokens + 25
      if (
        packedTexts.length > 0 &&
        activeTokens < 85 &&
        estimateTokenCount(packedTexts[packedTexts.length - 1]) + activeTokens <= maxTokens + 25
      ) {
        packedTexts[packedTexts.length - 1] = `${packedTexts[packedTexts.length - 1]}\n${activeText}`;
      } else {
        packedTexts.push(activeText);
      }
    }

    for (const bodySlice of packedTexts) {
      const trimmedSlice = bodySlice.trim();
      if (!trimmedSlice) continue;
      chunkOrdinal++;
      chunks.push({
        id: `${sourceKind}:${sourceId}:p${page || 0}:c${chunkOrdinal}`,
        sourceKind,
        sourceId,
        sourceTitle,
        sectionTitle: block.sectionTitle,
        subjectId,
        page,
        box,
        tokenCount: estimateTokenCount(trimmedSlice),
        text: trimmedSlice,
        indexedText: `Section: ${block.sectionTitle} | ${sourceTitle} | ${trimmedSlice}`,
      });
    }
  }

  return chunks;
}

// ---------- Dense 192-D Semantic Hash-Projection Vectorizer ----------

function fnv1a32(str: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const vectorCache = new Map<string, Float32Array>();

function addHashedFeature(vec: Float32Array, feature: string, weight: number) {
  const h1 = fnv1a32(feature, 2166136261);
  const h2 = fnv1a32(feature, 374761393);
  const idx1 = h1 % VECTOR_DIMS;
  const idx2 = h2 % VECTOR_DIMS;
  const sign1 = (h1 & 1) === 0 ? 1 : -1;
  const sign2 = (h2 & 2) === 0 ? 1 : -1;
  vec[idx1] += sign1 * weight;
  vec[idx2] += sign2 * (weight * 0.72);
}

export function embedTextVector(text: string, cacheKey?: string): Float32Array {
  if (cacheKey) {
    const hit = vectorCache.get(cacheKey);
    if (hit) return hit;
  }

  const vec = new Float32Array(VECTOR_DIMS);
  const normText = normalizeSuperscripts(text).trim();
  if (!normText) return vec;

  const sectionMatch = /^Section:\s*([^|]+)\|/i.exec(normText);
  const sectionStr = sectionMatch ? sectionMatch[1].trim() : '';

  const rawWords = normText
    .replace(/[^\p{L}\p{N}^+\-*/=.]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);

  const nonStop = rawWords.filter((w) => !STOPWORDS.has(w));

  // 1. Word unigrams, stems & STEM synonyms
  for (const w of nonStop) {
    const st = stemWord(w);
    const weight = META_QUERY_WORDS.has(w) ? 0.45 : w.length >= 5 ? 1.5 : 1.2;
    addHashedFeature(vec, `w:${w}`, weight);
    addHashedFeature(vec, `s:${st}`, weight * 0.9);
    const syns = STEM_SYNONYMS[w] || STEM_SYNONYMS[st];
    if (syns) {
      for (const syn of syns) {
        addHashedFeature(vec, `s:${stemWord(syn)}`, 0.75);
      }
    }
  }

  // 2. Word bigrams (captures phrases like "kinetic energy", "passive voice", "ohms law")
  for (let i = 0; i < nonStop.length - 1; i++) {
    const bg = `${stemWord(nonStop[i])}_${stemWord(nonStop[i + 1])}`;
    addHashedFeature(vec, `bg:${bg}`, 1.45);
  }

  // 3. Section title boost features
  if (sectionStr) {
    const secToks = tokenize(sectionStr);
    for (const st of secToks) {
      addHashedFeature(vec, `sec:${stemWord(st)}`, 1.75);
      addHashedFeature(vec, `s:${stemWord(st)}`, 0.8);
    }
  }

  // 4. Character n-grams (trigrams/4-grams for subword/formula resilience)
  for (const w of nonStop) {
    if (w.length < 4) continue;
    const padded = `_${w}_`;
    for (let i = 0; i <= padded.length - 4; i++) {
      addHashedFeature(vec, `c4:${padded.slice(i, i + 4)}`, 0.35);
    }
  }

  // L2 normalize so dot product == Cosine Similarity
  let normSq = 0;
  for (let i = 0; i < VECTOR_DIMS; i++) {
    normSq += vec[i] * vec[i];
  }
  const invNorm = normSq > 1e-12 ? 1 / Math.sqrt(normSq) : 0;
  if (invNorm > 0) {
    for (let i = 0; i < VECTOR_DIMS; i++) {
      vec[i] *= invNorm;
    }
  }

  if (cacheKey) {
    if (vectorCache.size > 1500) {
      vectorCache.clear();
    }
    vectorCache.set(cacheKey, vec);
  }
  return vec;
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
  }
  // Map clamped [-1, 1] -> [0, 1] emphasizing positive semantic alignment
  return Math.max(0, Math.min(1, dot));
}

export function computeBm25Score(params: {
  queryTokens: string[];
  expandedTokens: string[];
  rawQuery: string;
  haystack: string;
  boostTokens?: string[];
  idfMap: Map<string, number>;
  avgDocLen: number;
}): number {
  const { queryTokens, expandedTokens, rawQuery, haystack, boostTokens = [], idfMap, avgDocLen } =
    params;
  if (!haystack.trim()) return 0;

  const lower = haystack.toLowerCase();
  const { words, counts, stems } = extractTermCounts(lower);
  const docLen = Math.max(1, words.length);
  const k1 = 1.4;
  const b = 0.65;

  let score = 0;
  const cleanQ = rawQuery.toLowerCase().trim();
  if (cleanQ.length >= 4 && lower.includes(cleanQ)) {
    score += 14;
  }

  let matchedCore = 0;
  for (const tok of queryTokens) {
    const st = stemWord(tok);
    const isMeta = META_QUERY_WORDS.has(tok);
    const exactTf = counts.get(tok) || 0;
    const stemTf = stems.get(st) || 0;
    const tf = exactTf * 1.15 + Math.max(0, stemTf - exactTf) * 0.85;
    if (tf > 0) {
      if (!isMeta) matchedCore++;
      const idf = idfMap.get(st) ?? 1.5;
      const denom = tf + k1 * (1 - b + b * (docLen / Math.max(12, avgDocLen)));
      const weight = isMeta ? 0.25 : tok.length >= 5 ? 1.8 : 1.5;
      score += idf * ((tf * (k1 + 1)) / denom) * weight;
    }

    for (const bt of boostTokens) {
      const btl = normalizeSuperscripts(bt);
      const btWords = btl.split(/[^a-z0-9^]+/).filter((w) => w.length > 1);
      const wordMatch =
        btl === tok ||
        stemWord(btl) === st ||
        btWords.some((bw) => bw === tok || stemWord(bw) === st);
      if (wordMatch) {
        score += isMeta ? 0.45 : 3.8;
      }
    }
  }

  const coreSet = new Set(queryTokens);
  for (const exp of expandedTokens) {
    if (coreSet.has(exp) || META_QUERY_WORDS.has(exp)) continue;
    const tf = (counts.get(exp) || 0) + (stems.get(exp) || 0) * 0.5;
    if (tf > 0) {
      score += Math.min(2.2, tf * 0.9);
    }
  }

  const nonMetaCount = queryTokens.filter((t) => !META_QUERY_WORDS.has(t)).length;
  if (nonMetaCount >= 2 && matchedCore === nonMetaCount) {
    score += 5;
  }

  return score;
}

export interface HybridScoredChunk {
  chunk: StudyChunk;
  bm25Score: number;
  vectorScore: number;
  hybridScore: number;
}

/**
 * Ranks chunks using Hybrid Search (BM25 + Dense Cosine Vector Similarity + RRF blend)
 * and enforces a strict relevance score cutoff so low-signal noise never enters answers.
 */
export function hybridRankChunks(params: {
  chunks: StudyChunk[];
  queryTokens: string[];
  expandedTokens: string[];
  rawQuery: string;
  queryVector: Float32Array;
  idfMap: Map<string, number>;
  avgDocLen: number;
  subjectFilterId: string | 'all';
  cutoff?: number;
}): {
  hits: HybridScoredChunk[];
  filteredBelowCutoff: number;
} {
  const {
    chunks,
    queryTokens,
    expandedTokens,
    rawQuery,
    queryVector,
    idfMap,
    avgDocLen,
    subjectFilterId,
    cutoff = RELEVANCE_SCORE_CUTOFF,
  } = params;

  if (chunks.length === 0) return { hits: [], filteredBelowCutoff: 0 };

  const scored = chunks.map((chunk) => {
    const bm25 = computeBm25Score({
      queryTokens,
      expandedTokens,
      rawQuery,
      haystack: chunk.indexedText,
      boostTokens: [chunk.sectionTitle, chunk.sourceTitle],
      idfMap,
      avgDocLen,
    });
    const chunkVec =
      chunk.vector || embedTextVector(chunk.indexedText, `${chunk.id}:${chunk.indexedText.length}`);
    const vecSim = cosineSimilarity(queryVector, chunkVec);

    return { chunk, bm25, vecSim };
  });

  // Compute ranks for Reciprocal Rank Fusion (RRF k=60)
  const byBm25 = scored
    .map((item, idx) => ({ idx, val: item.bm25 }))
    .filter((x) => x.val > 0.1)
    .sort((a, b) => b.val - a.val);
  const byVec = scored
    .map((item, idx) => ({ idx, val: item.vecSim }))
    .filter((x) => x.val > 0.05)
    .sort((a, b) => b.val - a.val);

  const bm25RankMap = new Map<number, number>();
  byBm25.forEach((x, rank) => bm25RankMap.set(x.idx, rank + 1));
  const vecRankMap = new Map<number, number>();
  byVec.forEach((x, rank) => vecRankMap.set(x.idx, rank + 1));

  const maxRrf = 2 / 61;

  const hits: HybridScoredChunk[] = [];
  let filteredBelowCutoff = 0;

  scored.forEach((item, idx) => {
    // Require non-trivial signal from at least one retriever
    if (item.bm25 <= 0.15 && item.vecSim < 0.18) {
      filteredBelowCutoff++;
      return;
    }

    const bm25Norm = item.bm25 / (item.bm25 + 4.8); // smoothly maps BM25 to [0..1)
    const bm25Rank = bm25RankMap.get(idx);
    const vecRank = vecRankMap.get(idx);
    const rrfRaw =
      (bm25Rank ? 1 / (60 + bm25Rank) : 0) + (vecRank ? 1 / (60 + vecRank) : 0);
    const rrfNorm = Math.min(1, rrfRaw / maxRrf);

    const subjectMatchBonus =
      subjectFilterId !== 'all' && item.chunk.subjectId === subjectFilterId ? 0.06 : 0;

    const hybridScore = Math.min(
      1,
      0.5 * bm25Norm + 0.36 * item.vecSim + 0.14 * rrfNorm + subjectMatchBonus
    );

    if (hybridScore < cutoff) {
      filteredBelowCutoff++;
      return;
    }

    hits.push({
      chunk: item.chunk,
      bm25Score: item.bm25,
      vectorScore: item.vecSim,
      hybridScore,
    });
  });

  hits.sort((a, b) => b.hybridScore - a.hybridScore);
  return { hits, filteredBelowCutoff };
}

/**
 * Skips full-corpus Hybrid RAG retrieval when the user asks a simple direct definition
 * (unless they specifically mention their notes, textbooks, chapters, flashcards, or comparisons).
 */
export function detectSimpleDefinitionQuery(query: string): {
  skipRag: boolean;
  term?: string;
} {
  const q = query.trim();
  if (!q || q.length > 90) return { skipRag: false };

  // Never skip RAG if user asks about their study sources, comparisons, derivations, quizzes, summaries, or numerical problems
  if (
    /\b(my\s+notes?|notebook|textbook|book|chapter|page|flashcard|card|according\s+to|from\s+(?:my|the)|summarize|summary|quiz|test\s+me|compare|contrast|vs\.?|versus|difference\s+between|derive|derivation|prove|step\s+by\s+step|calculate|solve|find\s+(?:the\s+)?(?:value|mass|force|velocity|current|roots?)|=|how\s+to|why\s+does)\b/i.test(
      q
    )
  ) {
    return { skipRag: false };
  }

  const patterns: RegExp[] = [
    /^(?:what\s+(?:is|are)|define|definition\s+of|meaning\s+of)\s+(?:an?|the\s+)?([a-zA-Z0-9\u0900-\u097F'’\-\s]{2,48})[?.!]*$/i,
    /^what\s+does\s+["']?([a-zA-Z0-9\u0900-\u097F'’\-\s]{2,42})["']?\s+mean[?.!]*$/i,
    /^([a-zA-Z0-9\u0900-\u097F'’\-\s]{2,42})\s+(?:definition|meaning)[?.!]*$/i,
  ];

  for (const rx of patterns) {
    const m = q.match(rx);
    if (m && m[1]) {
      const term = m[1].trim();
      const wordCount = term.split(/\s+/).length;
      if (wordCount >= 1 && wordCount <= 5) {
        return { skipRag: true, term };
      }
    }
  }

  return { skipRag: false };
}
