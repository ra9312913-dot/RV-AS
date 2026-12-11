import type { LitClassLevel, LitTextKind } from '../types/literature';
import { getCommonWordSetForClass } from './glossary';

export interface PdfPositionedSpan {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fontName: string;
  isBold: boolean;
  isItalic: boolean;
}

export interface ReconstructedPage {
  pageNum: number;
  mainText: string;
  sideNotes: string;
  boldTerms: string[];
  hasTextLayer: boolean;
  twoColumnDetected: boolean;
  language: 'en' | 'hi' | 'kn' | 'mixed';
}

export interface DetectedTextBlock {
  kind: LitTextKind;
  title: string;
  author: string;
  pageStart: number;
  pageEnd: number;
  confidence: number;
  confidenceReasons: string[];
  rawText: string;
  sideNotes?: string;
  boldWords: string[];
  language: 'en' | 'hi' | 'kn' | 'mixed';
}

export function detectBlockLanguage(text: string): 'en' | 'hi' | 'kn' | 'mixed' {
  let latin = 0;
  let devanagari = 0;
  let kannada = 0;
  const sample = text.slice(0, 2500);
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i);
    if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122)) latin++;
    else if (code >= 0x0900 && code <= 0x097f) devanagari++;
    else if (code >= 0x0c80 && code <= 0x0cff) kannada++;
  }
  const total = latin + devanagari + kannada;
  if (total === 0) return 'en';
  if (devanagari / total > 0.55) return 'hi';
  if (kannada / total > 0.55) return 'kn';
  if ((devanagari > 20 || kannada > 20) && latin > 20) return 'mixed';
  return 'en';
}

export function reconstructPageFromPdfItems(
  items: PdfPositionedSpan[],
  pageWidth: number,
  pageNum: number
): ReconstructedPage {
  const usable = items.filter((it) => it.str && it.str.trim().length > 0);
  if (usable.length === 0) {
    return {
      pageNum,
      mainText: '',
      sideNotes: '',
      boldTerms: [],
      hasTextLayer: false,
      twoColumnDetected: false,
      language: 'en',
    };
  }

  const heights = usable.map((i) => i.h || 10).sort((a, b) => a - b);
  const medianH = heights[Math.floor(heights.length / 2)] || 10;

  const rightMarginX = pageWidth * 0.68;
  const leftMarginX = pageWidth * 0.24;
  const rightMarginSpans = usable.filter((i) => i.x >= rightMarginX && i.w < pageWidth * 0.3);
  const bodyCenterSpans = usable.filter((i) => i.x > leftMarginX && i.x < rightMarginX);

  const hasMarginGlossary =
    rightMarginSpans.length >= 3 &&
    rightMarginSpans.length <= usable.length * 0.35 &&
    bodyCenterSpans.length >= 6 &&
    (rightMarginSpans.some((s) => /glossary|word\s*meaning|meaning|notes|vocab/i.test(s.str)) ||
      rightMarginSpans.every((s) => (s.h || medianH) <= medianH * 0.92));

  const mainSpans = hasMarginGlossary
    ? usable.filter((s) => !rightMarginSpans.includes(s))
    : usable;

  const midX = pageWidth * 0.5;
  const leftCol = mainSpans.filter((s) => s.x + s.w * 0.5 < midX - 8);
  const rightCol = mainSpans.filter((s) => s.x >= midX + 4);
  const crossingCenter = mainSpans.filter(
    (s) => s.x < midX - 8 && s.x + s.w > midX + 18
  );

  const isTwoCol =
    leftCol.length >= 8 &&
    rightCol.length >= 8 &&
    crossingCenter.length <= Math.max(2, mainSpans.length * 0.08);

  const sortSpansToLines = (spans: PdfPositionedSpan[]): string[] => {
    const sorted = [...spans].sort((a, b) => {
      if (Math.abs(b.y - a.y) > Math.max(4, medianH * 0.55)) return b.y - a.y;
      return a.x - b.x;
    });
    const lines: PdfPositionedSpan[][] = [];
    for (const sp of sorted) {
      const last = lines[lines.length - 1];
      if (!last) {
        lines.push([sp]);
        continue;
      }
      const refY = last[0].y;
      if (Math.abs(sp.y - refY) <= Math.max(4, medianH * 0.55)) {
        last.push(sp);
      } else {
        lines.push([sp]);
      }
    }

    const outLines: string[] = [];
    let prevY: number | null = null;
    for (const lineSpans of lines) {
      lineSpans.sort((a, b) => a.x - b.x);
      const lineY = lineSpans[0].y;
      if (prevY !== null && prevY - lineY > medianH * 1.75) {
        outLines.push('');
      }
      prevY = lineY;
      let text = '';
      for (let i = 0; i < lineSpans.length; i++) {
        const cur = lineSpans[i];
        if (i > 0) {
          const prev = lineSpans[i - 1];
          const gap = cur.x - (prev.x + prev.w);
          if (gap > 2 && !text.endsWith(' ') && !cur.str.startsWith(' ')) {
            text += ' ';
          }
        }
        text += cur.str;
      }
      outLines.push(text.replace(/\s+/g, ' ').trim());
    }
    return outLines;
  };

  let orderedLines: string[];
  if (isTwoCol) {
    const topHeaders = crossingCenter.sort((a, b) => b.y - a.y).map((s) => s.str.trim());
    orderedLines = [
      ...topHeaders,
      ...sortSpansToLines(leftCol),
      '',
      ...sortSpansToLines(rightCol),
    ];
  } else {
    orderedLines = sortSpansToLines(mainSpans);
  }

  const boldTerms = Array.from(
    new Set(
      mainSpans
        .filter((s) => s.isBold && s.str.trim().length >= 4 && s.str.trim().length <= 32)
        .flatMap((s) => s.str.split(/[^A-Za-zÀ-ÖØ-öø-ÿ'-]+/))
        .map((w) => w.trim().toLowerCase())
        .filter((w) => w.length >= 4)
    )
  );

  const mainText = orderedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const sideNotes = hasMarginGlossary
    ? sortSpansToLines(rightMarginSpans).filter(Boolean).join('\n')
    : '';

  return {
    pageNum,
    mainText,
    sideNotes,
    boldTerms,
    hasTextLayer: mainText.replace(/\s+/g, '').length >= 35,
    twoColumnDetected: isTwoCol,
    language: detectBlockLanguage(mainText),
  };
}

export function cleanExtractedPages(pages: ReconstructedPage[]): ReconstructedPage[] {
  const topBottomFreq = new Map<string, number>();
  for (const p of pages) {
    const lines = p.mainText.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    const first = lines[0].toLowerCase().replace(/\d+/g, '#');
    const last = lines[lines.length - 1].toLowerCase().replace(/\d+/g, '#');
    if (first.length < 72) topBottomFreq.set(first, (topBottomFreq.get(first) || 0) + 1);
    if (last.length < 72) topBottomFreq.set(last, (topBottomFreq.get(last) || 0) + 1);
  }

  const headerFooterThreshold = Math.max(2, Math.floor(pages.length * 0.45));

  return pages.map((p) => {
    const lines = p.mainText.split('\n');
    const filtered: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (/^(?:[-–—]?\s*)?(?:page\s*)?\d{1,4}(?:\s*[-–—])?$/i.test(trimmed)) continue;
      if (i === 0 || i === lines.length - 1) {
        const sig = trimmed.toLowerCase().replace(/\d+/g, '#');
        if ((topBottomFreq.get(sig) || 0) >= headerFooterThreshold) continue;
      }
      filtered.push(trimmed);
    }

    let joined = filtered.join('\n').replace(/([A-Za-z])-\n([a-z])/g, '$1$2');
    joined = joined.replace(/\n{3,}/g, '\n\n').trim();

    return {
      ...p,
      mainText: joined,
    };
  });
}

function getEndingPhoneme(line: string): string {
  const words = line
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '';
  const last = words[words.length - 1];
  return last.slice(-2);
}

export function classifyPoemVsStory(rawText: string): {
  kind: LitTextKind;
  confidence: number;
  reasons: string[];
} {
  const allLines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (allLines.length === 0) {
    return { kind: 'story', confidence: 0.45, reasons: ['Empty or minimal text'] };
  }

  const lengths = allLines.map((l) => l.length);
  const shortRatio = lengths.filter((len) => len <= 58).length / allLines.length;
  const capitalStartRatio =
    allLines.filter((l) => /^[A-Z"\u201C\u0900-\u097F\u0C80-\u0CFF]/.test(l)).length /
    allLines.length;
  const stanzaGaps = (rawText.match(/\n\s*\n/g) || []).length;
  const punctuationEndRatio =
    allLines.filter((l) => /[.!?]["']?$/.test(l)).length / allLines.length;
  const quotesCount = (rawText.match(/["\u201C\u201D]/g) || []).length;

  let rhymePairs = 0;
  const endings = allLines.map(getEndingPhoneme);
  for (let i = 0; i < endings.length; i++) {
    if (!endings[i]) continue;
    if (
      (i + 1 < endings.length && endings[i] === endings[i + 1]) ||
      (i + 2 < endings.length && endings[i] === endings[i + 2])
    ) {
      rhymePairs++;
    }
  }
  const rhymeScore = allLines.length >= 4 ? rhymePairs / allLines.length : 0;

  let poemPts = 0;
  let storyPts = 0;
  const reasons: string[] = [];

  if (shortRatio >= 0.72) {
    poemPts += 3;
    reasons.push(`${Math.round(shortRatio * 100)}% short verse-length lines`);
  } else if (shortRatio <= 0.4) {
    storyPts += 3;
    reasons.push('Long prose-style lines');
  } else {
    poemPts += 1;
    storyPts += 1;
    reasons.push('Mixed line lengths');
  }

  if (capitalStartRatio >= 0.7 && shortRatio >= 0.55) {
    poemPts += 1.5;
    reasons.push('Capitalized verse line starts');
  }

  if (rhymeScore >= 0.25) {
    poemPts += 2;
    reasons.push('End-rhyme pattern detected');
  }

  if (stanzaGaps >= 1 && shortRatio >= 0.55) {
    poemPts += 1.2;
    reasons.push('Stanza spacing breaks');
  }

  if (quotesCount >= 4 && shortRatio < 0.65) {
    storyPts += 2;
    reasons.push('Narrative dialogue quotation marks');
  }

  if (punctuationEndRatio < 0.45 && shortRatio >= 0.6) {
    poemPts += 1;
    reasons.push('Enjambed verse cadence');
  } else if (punctuationEndRatio >= 0.75 && shortRatio < 0.55) {
    storyPts += 1.5;
    reasons.push('Complete prose sentences');
  }

  if (/\b(?:poem|poetry|stanza|poet)\b/i.test(rawText.slice(0, 140))) {
    poemPts += 2;
    reasons.push('Poem marker in heading');
  }

  const total = Math.max(1, poemPts + storyPts);
  const margin = Math.abs(poemPts - storyPts) / total;
  const confidence = Number(Math.min(0.98, Math.max(0.48, 0.52 + margin * 0.46)).toFixed(2));
  const kind: LitTextKind = poemPts >= storyPts ? 'poem' : 'story';

  return { kind, confidence, reasons };
}

export function segmentPagesIntoTexts(
  pages: ReconstructedPage[],
  fallbackTitle: string
): DetectedTextBlock[] {
  const combinedBlocks: Array<{
    title: string;
    author: string;
    pageStart: number;
    pageEnd: number;
    lines: string[];
    sideNotes: string[];
    boldWords: Set<string>;
  }> = [];

  const headingRx =
    /^(?:(?:chapter|unit|lesson|poem|section)\s+\d+[:.\-\s]*.*|(?:i\.|ii\.|iii\.|iv\.|v\.)\s+[A-Z].*|[A-Z][A-Z\s,'-]{4,56})$/;

  type CombinedBlock = (typeof combinedBlocks)[number];
  let cur: CombinedBlock | null = null;

  const createCur = (title: string, pageNum: number): CombinedBlock => {
    const next: CombinedBlock = {
      title,
      author: '',
      pageStart: pageNum,
      pageEnd: pageNum,
      lines: [],
      sideNotes: [],
      boldWords: new Set<string>(),
    };
    combinedBlocks.push(next);
    return next;
  };

  for (const page of pages) {
    const rawLines = page.mainText.split('\n');
    if (!cur) {
      const firstNonEmpty = rawLines.find((l) => l.trim().length > 2)?.trim() || fallbackTitle;
      cur = createCur(firstNonEmpty.slice(0, 72), page.pageNum);
    }
    cur.pageEnd = page.pageNum;
    if (page.sideNotes) cur.sideNotes.push(page.sideNotes);
    page.boldTerms.forEach((b) => cur!.boldWords.add(b));

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i].trim();
      if (/^(?:exercises|comprehension check|thinking about the text|glossary)$/i.test(line)) {
        break;
      }
      const looksAuthor = /^(?:by\s+|—\s*|-\s*)[A-Z][A-Za-z.\s]{2,40}$/.test(line);
      if (looksAuthor && cur.lines.length <= 3 && !cur.author) {
        cur.author = line.replace(/^(?:by\s+|—\s*|-\s*)/i, '').trim();
        continue;
      }

      const isExplicitBreak =
        cur.lines.length >= 6 &&
        headingRx.test(line) &&
        line.length >= 4 &&
        line.length <= 64 &&
        !/[.!?]$/.test(line);

      if (isExplicitBreak) {
        cur = createCur(
          line.replace(/^(?:chapter|unit|lesson|poem)\s*\d*\s*[:.\-]?\s*/i, '') || line,
          page.pageNum
        );
        continue;
      }

      cur.lines.push(line);
    }
  }

  return combinedBlocks
    .map((blk, idx) => {
      const cleanedRaw = blk.lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      const cls = classifyPoemVsStory(cleanedRaw);
      const language = detectBlockLanguage(cleanedRaw);
      return {
        kind: cls.kind,
        title: blk.title || `${fallbackTitle} ${idx + 1}`,
        author: blk.author || 'Unknown Author',
        pageStart: blk.pageStart,
        pageEnd: blk.pageEnd,
        confidence: cls.confidence,
        confidenceReasons: cls.reasons,
        rawText: cleanedRaw,
        sideNotes: blk.sideNotes.join('\n').trim() || undefined,
        boldWords: Array.from(blk.boldWords),
        language,
      };
    })
    .filter((b) => b.rawText.length >= 25);
}

export function segmentPoemLines(rawText: string): Array<{
  idx: number;
  stanza: number;
  text: string;
  rhymeGroup: string;
}> {
  const stanzaBlocks = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((s) =>
      s
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    )
    .filter((s) => s.length > 0);

  const out: Array<{ idx: number; stanza: number; text: string; rhymeGroup: string }> = [];
  let lineCounter = 1;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  stanzaBlocks.forEach((stanzaLines, sIdx) => {
    const rhymeMap = new Map<string, string>();
    let letterCursor = 0;

    for (const line of stanzaLines) {
      const endKey = getEndingPhoneme(line) || `_${lineCounter}`;
      let rhymeGroup = rhymeMap.get(endKey);
      if (!rhymeGroup) {
        rhymeGroup = alphabet[letterCursor % alphabet.length];
        rhymeMap.set(endKey, rhymeGroup);
        letterCursor++;
      }
      out.push({
        idx: lineCounter++,
        stanza: sIdx + 1,
        text: line,
        rhymeGroup,
      });
    }
  });

  return out;
}

export function segmentStoryParagraphs(rawText: string): string[] {
  return rawText
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((p) => p.length > 0);
}

export function extractCandidateHardWords(
  rawText: string,
  classLevel: LitClassLevel,
  boldWords: string[] = []
): string[] {
  const common = getCommonWordSetForClass(classLevel);
  const minLen =
    parseInt(classLevel.replace(/\D+/g, ''), 10) >= 10 ? 6 : 5;
  const boldSet = new Set(boldWords.map((w) => w.toLowerCase()));
  const counts = new Map<string, { word: string; score: number }>();

  const matches = rawText.match(/[A-Za-z][a-z'-]{3,}/g) || [];
  for (const token of matches) {
    const low = token.toLowerCase().replace(/^['-]+|['-]+$/g, '');
    if (low.length < minLen && !boldSet.has(low)) continue;
    if (common.has(low)) continue;
    if (/^[A-Z]/.test(token) && !boldSet.has(low)) continue;
    const prev = counts.get(low);
    const weight = (boldSet.has(low) ? 6 : 1) + Math.max(0, low.length - 5) * 0.6;
    counts.set(low, {
      word: low,
      score: (prev?.score || 0) + weight,
    });
  }

  return Array.from(counts.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 30)
    .map((x) => x.word);
}

export async function computeContentHash(parts: string[]): Promise<string> {
  const payload = parts.join('|');
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 24);
    }
  } catch {
    // Fallback hash
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    h = Math.imul(h ^ payload.charCodeAt(i), 0x01000193);
  }
  return `h${(h >>> 0).toString(16)}`;
}
