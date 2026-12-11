import { loadPdfDocument, toPdfBytes } from '../pdf/pdfjs';
import { uid } from '../db/studyDb';
import {
  litPut,
  loadAiCache,
  saveAiCache,
} from '../db/literatureDb';
import type {
  LitBoard,
  LitBook,
  LitClassLevel,
  LitJobStep,
  LitLine,
  LitParagraph,
  LitProcessingJob,
  LitSubject,
  LitText,
  LitVocabEntry,
} from '../types/literature';
import {
  apiAnalyzePoem,
  apiAnalyzeStory,
  apiClassifyBlock,
  apiOcrImage,
  type AnalyzePoemApiResponse,
  type AnalyzeStoryApiResponse,
} from './apiClient';
import {
  classifyPoemVsStory,
  cleanExtractedPages,
  computeContentHash,
  detectBlockLanguage,
  extractCandidateHardWords,
  reconstructPageFromPdfItems,
  segmentPagesIntoTexts,
  segmentPoemLines,
  segmentStoryParagraphs,
  type DetectedTextBlock,
  type PdfPositionedSpan,
  type ReconstructedPage,
} from './heuristics';

type JobListener = (jobs: LitProcessingJob[], notification?: { job: LitProcessingJob; message: string }) => void;

const activeJobs: LitProcessingJob[] = [];
const listeners = new Set<JobListener>();

function emit(notification?: { job: LitProcessingJob; message: string }) {
  const snapshot = activeJobs.map((j) => ({ ...j, steps: j.steps.map((s) => ({ ...s })) }));
  listeners.forEach((fn) => fn(snapshot, notification));
}

export function subscribeLiteratureJobs(fn: JobListener): () => void {
  listeners.add(fn);
  fn(activeJobs.map((j) => ({ ...j, steps: j.steps.map((s) => ({ ...s })) })));
  return () => {
    listeners.delete(fn);
  };
}

function makeInitialSteps(): LitJobStep[] {
  return [
    { id: 'read', label: 'Reading pages', status: 'running' },
    { id: 'detect', label: 'Detecting poems & stories', status: 'pending' },
    { id: 'words', label: 'Finding hard words & structure', status: 'pending' },
    { id: 'explain', label: 'Writing Novi AI explanations', status: 'pending' },
    { id: 'save', label: 'Saving to library', status: 'pending' },
  ];
}

function setStepState(
  job: LitProcessingJob,
  stepIdx: number,
  status: LitJobStep['status'],
  detail?: string
) {
  job.stepIndex = stepIdx;
  job.steps.forEach((s, i) => {
    if (i < stepIdx) s.status = 'done';
    else if (i === stepIdx) {
      s.status = status;
      if (detail !== undefined) s.detail = detail;
    } else if (status === 'done' && i === stepIdx) {
      s.status = 'done';
    }
  });
  job.updatedAt = Date.now();
  emit();
}

async function renderPageDataUrl(
  page: Awaited<ReturnType<Awaited<ReturnType<typeof loadPdfDocument>>['getPage']>>,
  maxWidth = 760
): Promise<string> {
  const viewport1 = page.getViewport({ scale: 1 });
  const scale = Math.min(1.5, maxWidth / Math.max(200, viewport1.width));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas.toDataURL('image/jpeg', 0.78);
}

/**
 * Populates a detected text block with Novi AI line explanations (poem) or vocab cards (story),
 * consulting SHA-256 cache first so identical texts + class levels never re-run AI calls.
 */
export async function enrichAndSaveTextBlock(params: {
  bookId: string;
  classLevel: LitClassLevel;
  block: DetectedTextBlock;
  existingTextId?: string;
}): Promise<{ text: LitText; lowConfidence: boolean; aiError?: string }> {
  const { bookId, classLevel, block, existingTextId } = params;
  const textId = existingTextId || uid();
  const contentHash = await computeContentHash([block.kind, classLevel, block.rawText]);
  let lowConfidence = block.confidence < 0.78;
  let aiStatus: LitText['aiStatus'] = 'pending';
  let aiError: string | undefined;

  if (block.kind === 'poem') {
    const segLines = segmentPoemLines(block.rawText);
    const cacheKey = `poem:${contentHash}`;
    let analysis = await loadAiCache<AnalyzePoemApiResponse>(cacheKey);

    if (!analysis) {
      try {
        analysis = await apiAnalyzePoem({
          title: block.title,
          author: block.author !== 'Unknown Author' ? block.author : undefined,
          classLevel,
          lines: segLines.map((l) => ({ idx: l.idx, text: l.text })),
        });
        await saveAiCache(cacheKey, analysis);
      } catch (err) {
        aiStatus = 'error';
        aiError = err instanceof Error ? err.message : 'Novi AI explanation failed';
        lowConfidence = true;
      }
    }

    if (analysis) {
      aiStatus = analysis.needsReview ? 'needs_retry' : 'ready';
      if (analysis.needsReview) lowConfidence = true;
    }

    const lineByIdx = new Map((analysis?.lines || []).map((l) => [l.idx, l]));
    const litLines: LitLine[] = segLines.map((seg) => {
      const exp = lineByIdx.get(seg.idx);
      return {
        id: `${textId}_l${seg.idx}`,
        textId,
        idx: seg.idx,
        stanza: seg.stanza,
        text: seg.text,
        meaning: exp?.meaning || (aiError ? 'Pending Novi AI explanation (tap Re-analyze once connected).' : 'Read in context of surrounding stanza lines.'),
        device: exp?.device ?? null,
        tone: exp?.tone || 'Reflective',
        theme: analysis?.theme,
        examTip: exp?.examTip || 'Quote key words directly and mention the tone/poetic device.',
        rhymeGroup: seg.rhymeGroup,
      };
    });

    for (const l of litLines) await litPut('litLines', l);

    const rhymeSeq = Array.from(
      segLines.slice(0, 6).map((l) => l.rhymeGroup)
    ).join('');

    const textRecord: LitText = {
      id: textId,
      bookId,
      kind: 'poem',
      title: analysis?.title || block.title,
      author: block.author,
      poetBio: analysis?.poetBio,
      pageStart: block.pageStart,
      pageEnd: block.pageEnd,
      confidence: block.confidence,
      confidenceReasons: block.confidenceReasons,
      status: lowConfidence ? 'needs_review' : 'approved',
      rawText: block.rawText,
      sideNotes: block.sideNotes,
      language: block.language,
      theme: analysis?.theme,
      centralIdea: analysis?.centralIdea,
      rhymeScheme: analysis?.rhymeScheme || rhymeSeq,
      contentHash,
      aiStatus,
      aiError,
      createdAt: Date.now(),
    };
    await litPut('litTexts', textRecord);
    return { text: textRecord, lowConfidence, aiError };
  }

  // Story branch
  const paraStrings = segmentStoryParagraphs(block.rawText);
  const wordCount = block.rawText.split(/\s+/).filter(Boolean).length;
  const readingTimeMin = Math.max(1, Math.round(wordCount / 160));
  const candidateWords = extractCandidateHardWords(block.rawText, classLevel, block.boldWords);
  const cacheKey = `story:${contentHash}`;
  let analysis = await loadAiCache<AnalyzeStoryApiResponse>(cacheKey);

  if (!analysis) {
    try {
      analysis = await apiAnalyzeStory({
        title: block.title,
        author: block.author !== 'Unknown Author' ? block.author : undefined,
        classLevel,
        text: block.rawText,
        candidateWords,
      });
      await saveAiCache(cacheKey, analysis);
    } catch (err) {
      aiStatus = 'error';
      aiError = err instanceof Error ? err.message : 'Novi AI vocabulary lookup failed';
      lowConfidence = true;
    }
  }

  if (analysis) {
    aiStatus = 'ready';
  }

  const litParas: LitParagraph[] = paraStrings.map((pText, idx) => ({
    id: `${textId}_p${idx + 1}`,
    textId,
    idx: idx + 1,
    text: pText,
  }));
  for (const p of litParas) await litPut('litParagraphs', p);

  const wordsList = analysis?.words || [];
  const usedVocabIds = new Set<string>();
  for (let wi = 0; wi < wordsList.length; wi++) {
    const w = wordsList[wi];
    const cleanWord = w.word.trim();
    if (!cleanWord) continue;
    const rx = new RegExp(`\\b${cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const matchedPara = litParas.find((p) => rx.test(p.text)) || litParas[0];
    if (!matchedPara) continue;
    const m = matchedPara.text.match(rx);
    const vId = `${textId}_v${wi}_${cleanWord.toLowerCase()}`;
    if (usedVocabIds.has(vId)) continue;
    usedVocabIds.add(vId);
    const entry: LitVocabEntry = {
      id: vId,
      textId,
      paragraphId: matchedPara.id,
      word: cleanWord,
      lemma: w.lemma || cleanWord.toLowerCase(),
      offset: m?.index ?? 0,
      pos: w.pos || 'word',
      meaning: w.meaning,
      example: w.example,
      synonyms: Array.isArray(w.synonyms) ? w.synonyms.slice(0, 4) : [],
      antonyms: Array.isArray(w.antonyms) ? w.antonyms.slice(0, 4) : [],
    };
    await litPut('litVocab', entry);
  }

  const textRecord: LitText = {
    id: textId,
    bookId,
    kind: 'story',
    title: block.title,
    author: block.author,
    pageStart: block.pageStart,
    pageEnd: block.pageEnd,
    confidence: block.confidence,
    confidenceReasons: block.confidenceReasons,
    status: lowConfidence ? 'needs_review' : 'approved',
    rawText: block.rawText,
    sideNotes: block.sideNotes,
    language: block.language,
    summary: analysis?.summary,
    centralIdea: analysis?.centralIdea,
    settingMood: analysis?.settingMood,
    characters: analysis?.characters,
    plotTimeline: analysis?.plotTimeline,
    keyQuotes: analysis?.keyQuotes,
    readingTimeMin,
    contentHash,
    aiStatus,
    aiError,
    createdAt: Date.now(),
  };
  await litPut('litTexts', textRecord);
  return { text: textRecord, lowConfidence, aiError };
}

export function startPdfLiteratureJob(params: {
  title: string;
  bytes: Uint8Array;
  fileSizeBytes: number;
  classLevel: LitClassLevel;
  subject: LitSubject;
  board: LitBoard;
  onComplete?: (bookId: string, hadErrors: boolean) => void;
}): string {
  const jobId = uid();
  const bookId = uid();
  const job: LitProcessingJob = {
    id: jobId,
    bookTitle: params.title,
    classLevel: params.classLevel,
    subject: params.subject,
    sourceType: 'pdf',
    fileSizeBytes: params.fileSizeBytes,
    pageCount: 0,
    stepIndex: 0,
    steps: makeInitialSteps(),
    status: 'running',
    bookId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  activeJobs.unshift(job);
  emit();

  (async () => {
    try {
      // Step 1: Extract with layout + OCR fallback per page
      const pdfBytes = toPdfBytes(params.bytes);
      if (!pdfBytes) throw new Error('Invalid PDF data.');
      const doc = await loadPdfDocument(pdfBytes);
      const totalPages = Math.min(doc.numPages, 60);
      job.pageCount = doc.numPages;
      setStepState(job, 0, 'running', `0 / ${totalPages} pages`);

      const reconstructed: ReconstructedPage[] = [];

      for (let p = 1; p <= totalPages; p++) {
        const page = await doc.getPage(p);
        const vp = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent();
        const spans: PdfPositionedSpan[] = tc.items.map((it) => {
          const item = it as {
            str?: string;
            transform?: number[];
            width?: number;
            height?: number;
            fontName?: string;
          };
          const tr = item.transform || [1, 0, 0, 10, 0, 0];
          const fontName = item.fontName || '';
          return {
            str: item.str || '',
            x: tr[4] || 0,
            y: tr[5] || 0,
            w: item.width || 0,
            h: Math.abs(item.height || tr[3] || 10),
            fontName,
            isBold: /bold|black|heavy|medi/i.test(fontName),
            isItalic: /italic|oblique/i.test(fontName),
          };
        });

        let rec = reconstructPageFromPdfItems(spans, vp.width, p);

        // Save page thumbnail for side-by-side Review screen (first 15 pages or scanned pages)
        if (p <= 15 || !rec.hasTextLayer) {
          const dataUrl = await renderPageDataUrl(page, rec.hasTextLayer ? 600 : 1024);
          if (dataUrl) {
            await litPut('litPageImages', { id: `${bookId}_p${p}`, bookId, pageNum: p, dataUrl });
            // OCR fallback when PDF page lacks text layer
            if (!rec.hasTextLayer) {
              setStepState(job, 0, 'running', `Running Novi AI OCR on scanned page ${p}/${totalPages}...`);
              const ocr = await apiOcrImage({
                imageBase64: dataUrl,
                mimeType: 'image/jpeg',
                subjectHint: params.subject,
              });
              rec = {
                pageNum: p,
                mainText: ocr.text || '',
                sideNotes: ocr.sideNotes || '',
                boldTerms: [],
                hasTextLayer: Boolean(ocr.text?.trim()),
                twoColumnDetected: false,
                language: ocr.language || detectBlockLanguage(ocr.text || ''),
              };
            }
          }
        }

        reconstructed.push(rec);
        setStepState(job, 0, 'running', `${p} / ${totalPages} pages`);
      }

      try {
        await doc.destroy();
      } catch {
        // Ignore cleanup
      }

      const cleanedPages = cleanExtractedPages(reconstructed);
      setStepState(job, 0, 'done', `${totalPages} pages extracted`);

      // Step 2: Detect poems & stories + confirm low-confidence blocks
      setStepState(job, 1, 'running', 'Classifying chapters...');
      const blocks = segmentPagesIntoTexts(cleanedPages, params.title);
      if (blocks.length === 0) {
        throw new Error('No readable text could be extracted from this PDF.');
      }

      for (const blk of blocks) {
        if (blk.confidence < 0.78) {
          try {
            const cls = await apiClassifyBlock(blk.rawText);
            blk.kind = cls.kind === 'poem' ? 'poem' : 'story';
            blk.confidence = Math.max(0.55, Math.min(0.95, cls.confidence || 0.74));
            if (cls.suggestedTitle && /^untitled/i.test(blk.title)) blk.title = cls.suggestedTitle;
            if (cls.author && blk.author === 'Unknown Author') blk.author = cls.author;
            blk.confidenceReasons.push('Verified with Novi AI classifier');
          } catch {
            // Keep flagged for Review screen
          }
        }
      }

      const poemCount = blocks.filter((b) => b.kind === 'poem').length;
      const storyCount = blocks.filter((b) => b.kind === 'story').length;
      setStepState(job, 1, 'done', `${poemCount} poem(s), ${storyCount} story/prose`);

      // Step 3: Segment & find hard words
      setStepState(job, 2, 'running', `Scanning vocabulary for ${params.classLevel}...`);
      let totalHard = 0;
      for (const blk of blocks) {
        if (blk.kind === 'story') {
          totalHard += extractCandidateHardWords(blk.rawText, params.classLevel, blk.boldWords).length;
        } else {
          totalHard += segmentPoemLines(blk.rawText).length;
        }
      }
      setStepState(job, 2, 'done', `${totalHard} lines & key words indexed`);

      // Step 4 & 5: Batch Novi AI explanations + Save incrementally per chapter
      const book: LitBook = {
        id: bookId,
        userId: 'local-student',
        title: params.title,
        classLevel: params.classLevel,
        subject: params.subject,
        board: params.board,
        pageCount: totalPages,
        sourceType: 'pdf',
        addedAt: Date.now(),
      };
      await litPut('litBooks', book);

      setStepState(job, 3, 'running', `0 / ${blocks.length} items`);
      let lowConf = 0;
      let firstAiError: string | undefined;

      for (let i = 0; i < blocks.length; i++) {
        const res = await enrichAndSaveTextBlock({
          bookId,
          classLevel: params.classLevel,
          block: blocks[i],
        });
        if (res.lowConfidence) lowConf++;
        if (res.aiError && !firstAiError) firstAiError = res.aiError;
        setStepState(job, 3, 'running', `${i + 1} / ${blocks.length} explained`);
      }

      setStepState(
        job,
        3,
        firstAiError ? 'error' : 'done',
        firstAiError ? firstAiError : `${blocks.length} items explained`
      );
      setStepState(job, 4, 'done', 'Saved to My Library');

      job.status = 'ready';
      job.detectedCount = blocks.length;
      job.lowConfidenceCount = lowConf;
      job.errorMessage = firstAiError;
      job.updatedAt = Date.now();
      emit({
        job,
        message: firstAiError
          ? `"${params.title}" saved with ${blocks.length} item(s). Check Review for AI warning.`
          : `"${params.title}" is ready (${blocks.length} interactive text${blocks.length === 1 ? '' : 's'}).`,
      });
      params.onComplete?.(bookId, Boolean(firstAiError));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF processing failed';
      job.status = 'error';
      job.errorMessage = msg;
      job.steps[job.stepIndex].status = 'error';
      job.steps[job.stepIndex].detail = msg;
      job.updatedAt = Date.now();
      emit({ job, message: `Upload error: ${msg}` });
    }
  })();

  return jobId;
}

export function startTextOrScanJob(params: {
  title: string;
  author?: string;
  rawText: string;
  sideNotes?: string;
  imageBase64?: string;
  mimeType?: string;
  sourceType: 'paste' | 'scan';
  preferredKind?: 'auto' | 'poem' | 'story';
  classLevel: LitClassLevel;
  subject: LitSubject;
  board: LitBoard;
  onComplete?: (bookId: string, hadErrors: boolean) => void;
}): string {
  const jobId = uid();
  const bookId = uid();
  const job: LitProcessingJob = {
    id: jobId,
    bookTitle: params.title,
    classLevel: params.classLevel,
    subject: params.subject,
    sourceType: params.sourceType,
    fileSizeBytes: params.rawText.length,
    pageCount: 1,
    stepIndex: 0,
    steps: makeInitialSteps(),
    status: 'running',
    bookId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  activeJobs.unshift(job);
  emit();

  (async () => {
    try {
      let rawText = params.rawText;
      let sideNotes = params.sideNotes;
      let autoTitle = params.title;

      if (params.sourceType === 'scan' && params.imageBase64) {
        setStepState(job, 0, 'running', 'Extracting text from scanned page with Novi AI...');
        await litPut('litPageImages', {
          id: `${bookId}_p1`,
          bookId,
          pageNum: 1,
          dataUrl: params.imageBase64,
        });
        const ocr = await apiOcrImage({
          imageBase64: params.imageBase64,
          mimeType: params.mimeType || 'image/jpeg',
          subjectHint: params.subject,
        });
        rawText = ocr.text || '';
        sideNotes = ocr.sideNotes || sideNotes;
        if (ocr.title && /^scanned page/i.test(autoTitle)) autoTitle = ocr.title;
      }

      if (!rawText || !rawText.trim()) {
        throw new Error('No text found to process.');
      }
      setStepState(job, 0, 'done', 'Page text ready');

      // Step 2: Classify
      setStepState(job, 1, 'running', 'Checking poem vs story format...');
      const cls = classifyPoemVsStory(rawText);
      const chosenKind =
        params.preferredKind && params.preferredKind !== 'auto' ? params.preferredKind : cls.kind;
      const language = detectBlockLanguage(rawText);
      setStepState(job, 1, 'done', `Detected ${chosenKind} (${Math.round(cls.confidence * 100)}%)`);

      // Step 3: Segment
      setStepState(job, 2, 'running', 'Finding hard words & stanzas...');
      const block: DetectedTextBlock = {
        kind: chosenKind,
        title: autoTitle,
        author: params.author || 'Unknown Author',
        pageStart: 1,
        pageEnd: 1,
        confidence: params.preferredKind && params.preferredKind !== 'auto' ? 0.95 : cls.confidence,
        confidenceReasons: cls.reasons,
        rawText: rawText.trim(),
        sideNotes,
        boldWords: [],
        language,
      };
      setStepState(job, 2, 'done', 'Structure segmented');

      // Step 4 & 5: Save book + Novi AI explain
      const book: LitBook = {
        id: bookId,
        userId: 'local-student',
        title: autoTitle,
        classLevel: params.classLevel,
        subject: params.subject,
        board: params.board,
        pageCount: 1,
        sourceType: params.sourceType,
        addedAt: Date.now(),
      };
      await litPut('litBooks', book);

      setStepState(job, 3, 'running', 'Generating Novi AI notes...');
      const res = await enrichAndSaveTextBlock({
        bookId,
        classLevel: params.classLevel,
        block,
      });
      setStepState(
        job,
        3,
        res.aiError ? 'error' : 'done',
        res.aiError ? res.aiError : 'Explanations generated'
      );
      setStepState(job, 4, 'done', 'Saved to My Library');

      job.status = 'ready';
      job.detectedCount = 1;
      job.lowConfidenceCount = res.lowConfidence ? 1 : 0;
      job.errorMessage = res.aiError;
      job.updatedAt = Date.now();
      emit({
        job,
        message: res.aiError
          ? `"${autoTitle}" saved. Novi AI step had a warning: ${res.aiError}`
          : `"${autoTitle}" converted and ready to read!`,
      });
      params.onComplete?.(bookId, Boolean(res.aiError));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Processing failed';
      job.status = 'error';
      job.errorMessage = msg;
      job.steps[job.stepIndex].status = 'error';
      job.steps[job.stepIndex].detail = msg;
      job.updatedAt = Date.now();
      emit({ job, message: `Import error: ${msg}` });
    }
  })();

  return jobId;
}
