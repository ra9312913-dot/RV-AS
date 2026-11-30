import { dbAll, dbPut } from '../db/studyDb';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';
import type { BookItem, NotebookPage, Subject } from '../types';
import { KNOWLEDGE_BASE, type KnowledgeEntry } from './knowledgeBase';
import { solveOfflineMath } from './mathSolver';
import { solveSubjectProblem } from './subjectSolver';

export interface AiCitation {
  kind: 'notebook' | 'book' | 'curriculum';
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
    .replace(/[^\p{L}\p{N}^²³+\-*/=.]+/gu, ' ')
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

function extractBestPassage(text: string, tokens: string[], maxLen = 440): string {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (clean.length <= maxLen) return clean;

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
    // Slight preference for definitional / explanatory lines
    if (/\b(is defined as|means|equals|formula|because|therefore|law)\b|=/.test(low) && sc > 0) {
      sc += 1.2;
    }
    if (sc > bestChunkScore) {
      bestChunkScore = sc;
      bestChunkIdx = idx;
    }
  });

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
        'Type a question, equation, or problem from any subject. I only read from your Notes and Textbooks offline.',
      citations: [],
    };
  }

  if (/^(hi|hello|hey|help|namaste)\b/i.test(trimmed)) {
    return {
      answer:
        'Hello! I am Novi AI, your 100% offline tutor.\n\n• Sources I read: strictly your Notes and Textbooks (never your Library stories, Flashcards, or Practical files).\n• Maths solver: equations, simultaneous systems, calculus derivatives/integrals, factoring, geometry, statistics, percentages & unit conversions.\n• All-subject problem solver: Physics (F=ma, kinematics, Ohm’s law, resistors, energy, waves), Chemistry (all 118 elements, molar mass of any formula, moles, molarity, gas law, pH), Biology (DNA/mRNA transcription, Punnett squares, 10% law), CS (binary/hex conversions, logic gates), History, Geography, Economics, English & Hindi.',
      citations: [],
    };
  }

  // 1. On-Device Maths & Equation Solver
  const math = solveOfflineMath(trimmed);
  if (math && math.handled) {
    return {
      answer: `${math.title}: ${math.answer}`,
      formula: math.formula,
      steps: math.steps,
      citations: [],
      suggestedCard: {
        front: trimmed,
        back: `${math.answer}\n${math.steps.join(' | ')}`,
        subjectId: subjectFilterId === 'all' ? 'mat' : subjectFilterId,
      },
    };
  }

  // 2. On-Device Multi-Subject Problem Solver (Physics, Chemistry, Biology, CS, Geography, Economics)
  const solvedSubject = solveSubjectProblem(trimmed);
  if (solvedSubject && solvedSubject.handled) {
    return {
      answer: `${solvedSubject.title}: ${solvedSubject.answer}`,
      formula: solvedSubject.formula,
      steps: solvedSubject.steps,
      citations: [],
      suggestedCard: {
        front: trimmed,
        back: `${solvedSubject.answer}\n${solvedSubject.steps.join(' | ')}`,
        subjectId:
          subjectFilterId !== 'all'
            ? subjectFilterId
            : subjects.some((s) => s.id === solvedSubject.subjectId)
              ? solvedSubject.subjectId
              : subjects[0]?.id || 'phy',
      },
    };
  }

  const tokens = tokenize(trimmed);

  // 3. STRICT SOURCE RESTRICTION: Read ONLY from Notes ('pages') and Textbooks ('books' where kind === 'textbook')
  const [pages, books] = await Promise.all([
    dbAll<NotebookPage>('pages'),
    dbAll<BookItem>('books'),
  ]);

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

  const textbookHits: Array<{ score: number; cite: AiCitation }> = [];
  const noteHits: Array<{ score: number; cite: AiCitation }> = [];

  for (const b of books) {
    if (b.kind !== 'textbook') continue;
    if (focusedBookId !== 'all' && b.id !== focusedBookId) continue;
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
    const dynNum = pageIndexById.get(p.id) || 1;
    const pageLabel = `Page ${dynNum}`;
    const subjectName = subjectMap.get(p.subjectId) || 'Notebook';
    const text = `${subjectName} ${pageLabel} ${p.title} ${combinedBody}`.trim();
    if (!text) continue;
    const sc = scoreOverlap(tokens, trimmed, text, [pageLabel, subjectName]);
    if (sc > 0) {
      noteHits.push({
        score: sc,
        cite: {
          kind: 'notebook',
          id: p.id,
          title: `${subjectName} — ${pageLabel}`,
          subjectId: p.subjectId,
          snippet: extractBestPassage(combinedBody || pageLabel, tokens, 280),
        },
      });
    }
  }

  noteHits.sort((a, b) => b.score - a.score);

  // 4. Built-in Offline Cross-Subject Curriculum Reference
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
  const topNote = noteHits[0];
  const topKb = kbHits[0];

  const allCitations: AiCitation[] = [
    ...textbookHits.slice(0, 3).map((t) => t.cite),
    ...noteHits.slice(0, 2).map((n) => n.cite),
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

  const parts: string[] = [];

  if (topBook && (!topKb || topBook.score >= topKb.score * 0.85)) {
    parts.push(`From your textbook (${topBook.cite.title}):\n${topBook.cite.snippet}`);
    if (textbookHits[1] && textbookHits[1].score >= 4) {
      parts.push(`Also in ${textbookHits[1].cite.title}:\n${textbookHits[1].cite.snippet}`);
    }
  }

  if (topKb && topKb.score >= 2.5) {
    parts.push(
      parts.length > 0
        ? `Subject Concept — ${topKb.entry.topic}:\n${topKb.entry.summary}`
        : `${topKb.entry.topic}\n\n${topKb.entry.summary}`
    );
  } else if (topBook && parts.length === 0) {
    parts.push(`From your textbook (${topBook.cite.title}):\n${topBook.cite.snippet}`);
  }

  if (topNote && topNote.score >= 2) {
    parts.push(`From your notes (${topNote.cite.title}):\n"${topNote.cite.snippet}"`);
  }

  if (parts.length > 0) {
    const primarySubj =
      topBook?.cite.subjectId ||
      topNote?.cite.subjectId ||
      (topKb && subjects.some((s) => s.id === topKb.entry.subjectId)
        ? topKb.entry.subjectId
        : undefined) ||
      (subjectFilterId === 'all' ? subjects[0]?.id || 'phy' : subjectFilterId);

    return {
      answer: parts.join('\n\n'),
      formula: topKb && topKb.score >= 2.5 ? topKb.entry.formula : undefined,
      example: topKb && topKb.score >= 2.5 ? topKb.entry.example : undefined,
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

  return {
    answer:
      `I couldn't find an exact match in your Notes, Textbooks, or offline curriculum knowledge for "${trimmed}".\n\nTry:\n• Importing your subject PDF in My Textbooks or adding notes in your Subject Notebook\n• Asking any calculation or problem (e.g. "x^2 - 5x + 6 = 0", "molar mass of H2SO4", "mass = 5 kg, acceleration = 4 m/s^2 find force", "cross Tt x Tt", "42 decimal to binary")`,
    citations: [],
  };
}
