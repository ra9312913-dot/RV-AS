import { dbAll, dbPut } from '../db/studyDb';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';
import type { BookItem, Flashcard, NotebookPage, Subject } from '../types';
import { KNOWLEDGE_BASE, type KnowledgeEntry } from './knowledgeBase';
import { solveOfflineMath } from './mathSolver';

export interface AiCitation {
  kind: 'notebook' | 'book' | 'flashcard' | 'curriculum';
  id: string;
  title: string;
  subjectId?: string;
  page?: number;
  snippet: string;
}

export interface OfflineAiResponse {
  answer: string;
  formula?: string;
  example?: string;
  steps?: string[];
  citations: AiCitation[];
  suggestedCard?: {
    front: string;
    back: string;
    subjectId: string;
  };
}

const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
  'explain', 'define', 'tell', 'me', 'about', 'please', 'can', 'you',
  'in', 'on', 'at', 'of', 'to', 'for', 'with', 'by', 'from', 'and', 'or',
  'do', 'does', 'did', 'give', 'write', 'short', 'note', 'notes', 'doubt',
  'textbook', 'book', 'chapter', 'page', 'according', 'say', 'says',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}^²+\-*/=.]+/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function scoreOverlap(
  queryTokens: string[],
  rawQuery: string,
  haystack: string,
  boostTokens: string[] = []
): number {
  const lower = haystack.toLowerCase();
  let score = 0;

  const cleanQ = rawQuery.toLowerCase().trim();
  if (cleanQ.length >= 4 && lower.includes(cleanQ)) {
    score += 14;
  }

  let matchedTokens = 0;
  for (const tok of queryTokens) {
    if (lower.includes(tok)) {
      matchedTokens++;
      score += tok.length >= 5 ? 3.5 : 2;
    }
    for (const bt of boostTokens) {
      if (bt.toLowerCase().includes(tok) || tok.includes(bt.toLowerCase())) {
        score += 4;
      }
    }
  }

  if (queryTokens.length >= 2 && matchedTokens === queryTokens.length) {
    score += 5;
  }

  return score;
}

function extractBestPassage(text: string, tokens: string[], maxLen = 420): string {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (clean.length <= maxLen) return clean;

  // Split into sentence/paragraph chunks and score each window
  const chunks = clean
    .split(/\n{2,}|(?<=[.!?])\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  if (chunks.length <= 1) {
    const lower = clean.toLowerCase();
    let bestIdx = 0;
    for (const t of tokens) {
      const idx = lower.indexOf(t);
      if (idx !== -1) {
        bestIdx = Math.max(0, idx - 60);
        break;
      }
    }
    const slice = clean.slice(bestIdx, bestIdx + maxLen);
    return (bestIdx > 0 ? '...' : '') + slice + (bestIdx + maxLen < clean.length ? '...' : '');
  }

  let bestChunkIdx = 0;
  let bestChunkScore = -1;
  chunks.forEach((ch, idx) => {
    const low = ch.toLowerCase();
    let sc = 0;
    for (const t of tokens) {
      if (low.includes(t)) sc += t.length >= 5 ? 3 : 2;
    }
    if (sc > bestChunkScore) {
      bestChunkScore = sc;
      bestChunkIdx = idx;
    }
  });

  // Assemble surrounding sentences up to maxLen
  let combined = chunks[bestChunkIdx];
  let nextIdx = bestChunkIdx + 1;
  while (nextIdx < chunks.length && combined.length + chunks[nextIdx].length + 1 <= maxLen) {
    combined += ' ' + chunks[nextIdx];
    nextIdx++;
  }
  return combined.length > maxLen ? combined.slice(0, maxLen) + '...' : combined;
}

export async function askOfflineAi(
  query: string,
  subjectFilterId: string | 'all',
  subjects: Subject[],
  focusedBookId: string | 'all' = 'all'
): Promise<OfflineAiResponse> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      answer:
        'Type a question, math problem, or topic from your textbooks or notes to get an instant offline answer.',
      citations: [],
    };
  }

  if (/^(hi|hello|hey|help|namaste)\b/i.test(trimmed)) {
    return {
      answer:
        'Hello! I am your 100% offline study assistant. No internet is needed—everything runs directly on this device.\n\nYou can ask me to:\n• Answer doubts directly from your imported PDF Textbooks & Study Guides\n• Solve math expressions, percentages, linear equations (2x + 5 = 15), or quadratics (x^2 - 5x + 6 = 0)\n• Convert units (e.g., "convert 5 km to m" or "convert 37 c to f")\n• Explain Physics, Chemistry, Maths, Biology, English, or Hindi concepts\n• Search your saved Notebook notes and Flashcards.',
      citations: [],
    };
  }

  // 1. Try On-Device Math & Equation Solver
  const math = solveOfflineMath(trimmed);
  if (math && math.handled) {
    return {
      answer: `${math.title}: ${math.answer}`,
      steps: math.steps,
      citations: [],
      suggestedCard: {
        front: trimmed,
        back: `${math.answer}\n${math.steps.join(' | ')}`,
        subjectId: subjectFilterId === 'all' ? 'mat' : subjectFilterId,
      },
    };
  }

  const tokens = tokenize(trimmed);

  // 2. Search Student's Offline Vault (Textbooks page-by-page, Notebook pages, Flashcards)
  const [pages, books, flashcards] = await Promise.all([
    dbAll<NotebookPage>('pages'),
    dbAll<BookItem>('books'),
    dbAll<Flashcard>('flashcards'),
  ]);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const textbookHits: Array<{ score: number; cite: AiCitation }> = [];
  const noteAndCardHits: Array<{ score: number; cite: AiCitation }> = [];

  for (const b of books) {
    if (b.kind !== 'textbook') continue;
    if (focusedBookId !== 'all' && b.id !== focusedBookId) continue;
    // If subject filter is active, allow matching textbooks OR untagged textbooks (with slight boost to matching subject)
    if (
      focusedBookId === 'all' &&
      subjectFilterId !== 'all' &&
      b.subjectId &&
      b.subjectId !== subjectFilterId
    ) {
      continue;
    }

    const subjectBonus =
      subjectFilterId !== 'all' && b.subjectId === subjectFilterId ? 3 : 0;

    if (b.pageTexts && b.pageTexts.length > 0) {
      // Search page-by-page so we can cite the exact textbook page!
      let bestForBook: { score: number; page: number; text: string } | null = null;
      for (let idx = 0; idx < b.pageTexts.length; idx++) {
        const pgText = b.pageTexts[idx];
        if (!pgText || !pgText.trim()) continue;
        const sc = scoreOverlap(tokens, trimmed, pgText, [b.title]) + subjectBonus;
        if (sc > (bestForBook ? bestForBook.score : 0)) {
          bestForBook = { score: sc, page: idx + 1, text: pgText };
        }
      }

      if (bestForBook && bestForBook.score > subjectBonus) {
        textbookHits.push({
          score: bestForBook.score,
          cite: {
            kind: 'book',
            id: b.id,
            title: `${b.title} (Page ${bestForBook.page})`,
            subjectId: b.subjectId,
            page: bestForBook.page,
            snippet: extractBestPassage(bestForBook.text, tokens, 420),
          },
        });
      }
    } else if (b.extractedText) {
      const sc =
        scoreOverlap(tokens, trimmed, `${b.title} ${b.extractedText}`, [b.title]) + subjectBonus;
      if (sc > subjectBonus) {
        textbookHits.push({
          score: sc,
          cite: {
            kind: 'book',
            id: b.id,
            title: b.title,
            subjectId: b.subjectId,
            page: 1,
            snippet: extractBestPassage(b.extractedText, tokens, 420),
          },
        });
      }
    }
  }

  textbookHits.sort((a, b) => b.score - a.score);

  for (const p of pages) {
    if (subjectFilterId !== 'all' && p.subjectId !== subjectFilterId) continue;
    let ocr = p.ocrText;
    if (ocr === undefined && p.strokes.some((s) => s.tool === 'pen')) {
      ocr = await recognizeStrokesOffline(p.strokes);
      await dbPut('pages', { ...p, ocrText: ocr });
    }
    const boxText = (p.textBoxes || [])
      .map((b) => b.text)
      .filter(Boolean)
      .join('\n');
    const combinedBody = [p.textNote, boxText, ocr].filter(Boolean).join('\n');
    const text = `${p.title} ${combinedBody}`.trim();
    if (!text) continue;
    const sc = scoreOverlap(tokens, trimmed, text, [p.title, subjectMap.get(p.subjectId) || '']);
    if (sc > 0) {
      const displayTitle = /^\d+$/.test(p.title.trim()) ? `Page ${p.title.trim()}` : p.title;
      noteAndCardHits.push({
        score: sc,
        cite: {
          kind: 'notebook',
          id: p.id,
          title: `${subjectMap.get(p.subjectId) || 'Notebook'} — ${displayTitle}`,
          subjectId: p.subjectId,
          snippet: extractBestPassage(combinedBody || displayTitle, tokens, 260),
        },
      });
    }
  }

  for (const f of flashcards) {
    if (subjectFilterId !== 'all' && f.subjectId !== subjectFilterId) continue;
    const text = `${f.front} ${f.back}`;
    const sc = scoreOverlap(tokens, trimmed, text);
    if (sc > 0) {
      noteAndCardHits.push({
        score: sc,
        cite: {
          kind: 'flashcard',
          id: f.id,
          title: `Flashcard: ${f.front}`,
          subjectId: f.subjectId,
          snippet: f.back,
        },
      });
    }
  }

  noteAndCardHits.sort((a, b) => b.score - a.score);

  // 3. Search Built-in Offline Curriculum Knowledge Base
  const kbHits: Array<{ score: number; entry: KnowledgeEntry }> = [];
  if (focusedBookId === 'all') {
    for (const entry of KNOWLEDGE_BASE) {
      if (subjectFilterId !== 'all' && entry.subjectId !== subjectFilterId) continue;
      const body = `${entry.topic} ${entry.summary} ${entry.formula || ''} ${entry.example || ''}`;
      const sc = scoreOverlap(tokens, trimmed, body, entry.keywords);
      if (sc > 0) {
        kbHits.push({ score: sc, entry });
      }
    }
    kbHits.sort((a, b) => b.score - a.score);
  }

  const topBook = textbookHits[0];
  const topNote = noteAndCardHits[0];
  const topKb = kbHits[0];

  const allCitations: AiCitation[] = [
    ...textbookHits.slice(0, 3).map((t) => t.cite),
    ...noteAndCardHits.slice(0, 2).map((n) => n.cite),
  ];

  if (topKb) {
    allCitations.push({
      kind: 'curriculum',
      id: topKb.entry.id,
      title: topKb.entry.topic,
      subjectId: topKb.entry.subjectId,
      snippet: topKb.entry.summary,
    });
  }

  // Build synthesized answer prioritizing Textbook evidence when textbooks match well
  const parts: string[] = [];

  if (topBook && (!topKb || topBook.score >= topKb.score * 0.85)) {
    parts.push(`From your textbook (${topBook.cite.title}):\n${topBook.cite.snippet}`);
    if (textbookHits[1] && textbookHits[1].score >= 4) {
      parts.push(`Also in ${textbookHits[1].cite.title}:\n${textbookHits[1].cite.snippet}`);
    }
  }

  if (topKb && topKb.score >= 3) {
    parts.push(
      parts.length > 0
        ? `Concept Summary — ${topKb.entry.topic}:\n${topKb.entry.summary}`
        : `${topKb.entry.topic}\n\n${topKb.entry.summary}`
    );
  } else if (topBook && parts.length === 0) {
    parts.push(`From your textbook (${topBook.cite.title}):\n${topBook.cite.snippet}`);
  }

  if (topNote && topNote.score >= 2) {
    parts.push(`From your saved ${topNote.cite.title}:\n"${topNote.cite.snippet}"`);
  }

  if (parts.length > 0) {
    const primarySubj =
      topBook?.cite.subjectId ||
      topKb?.entry.subjectId ||
      topNote?.cite.subjectId ||
      (subjectFilterId === 'all' ? 'phy' : subjectFilterId);

    return {
      answer: parts.join('\n\n'),
      formula: topKb && topKb.score >= 3 ? topKb.entry.formula : undefined,
      example: topKb && topKb.score >= 3 ? topKb.entry.example : undefined,
      citations: allCitations,
      suggestedCard: {
        front: topKb && topKb.score >= 4 ? topKb.entry.topic : trimmed,
        back:
          topBook?.cite.snippet ||
          topKb?.entry.summary ||
          topNote?.cite.snippet ||
          '',
        subjectId: primarySubj,
      },
    };
  }

  const sampleTopics = KNOWLEDGE_BASE.filter(
    (e) => subjectFilterId === 'all' || e.subjectId === subjectFilterId
  )
    .slice(0, 4)
    .map((e) => e.topic);

  return {
    answer:
      `I couldn't find an exact match in your imported textbooks, notes, or curriculum reference for "${trimmed}".\n\nTry:\n• Importing your subject PDF in My Textbooks so I can search every page offline\n• Asking a math problem (e.g. "2x + 7 = 19", "x^2 - 5x + 6 = 0", "15% of 240", "convert 3 km to m")\n• Using core keywords (e.g. "Newton's second law", "photosynthesis", "Ohm's law", "quadratic")` +
      (sampleTopics.length ? `\n\nSuggested topics:\n• ${sampleTopics.join('\n• ')}` : ''),
    citations: [],
  };
}
