import 'dotenv/config';
import crypto from 'crypto';
import http from 'http';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_TEXT = 'gemini-4-hydrogen';

// Server-side in-memory cache keyed by (task + classLevel + contentHash)
const responseCache = new Map<string, unknown>();
const MAX_CACHE_ENTRIES = 400;

function setCache(key: string, value: unknown): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(key, value);
}

function hashPayload(prefix: string, parts: Array<string | number>): string {
  const h = crypto.createHash('sha256');
  h.update(prefix);
  for (const p of parts) {
    h.update('\0');
    h.update(String(p));
  }
  return h.digest('hex');
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to run Novi AI Literature analysis.'
    );
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonSafe<T>(raw: string | undefined): T {
  const txt = (raw ?? '').trim();
  const cleaned = txt.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

interface PoemAnalysisOutput {
  title: string;
  theme: string;
  centralIdea?: string;
  rhymeScheme?: string;
  poetBio?: string;
  lines: Array<{
    idx: number;
    meaning: string;
    device: string | null;
    tone: string;
    examTip: string;
  }>;
}

interface StoryAnalysisOutput {
  words: Array<{
    word: string;
    lemma: string;
    pos: string;
    meaning: string;
    example: string;
    synonyms: string[];
    antonyms: string[];
  }>;
  summary: string;
  centralIdea?: string;
  settingMood?: string;
  characters: Array<{ name: string; note: string }>;
  plotTimeline?: Array<{ stage: string; event: string }>;
  keyQuotes?: Array<{ quote: string; speaker: string; explanation: string }>;
}

function validatePoemOutput(data: unknown, expectedCount: number): data is PoemAnalysisOutput {
  if (!data || typeof data !== 'object') return false;
  const obj = data as PoemAnalysisOutput;
  if (typeof obj.title !== 'string' || typeof obj.theme !== 'string') return false;
  if (!Array.isArray(obj.lines) || obj.lines.length === 0) return false;
  for (const line of obj.lines) {
    if (
      typeof line.idx !== 'number' ||
      typeof line.meaning !== 'string' ||
      !line.meaning.trim() ||
      typeof line.tone !== 'string' ||
      typeof line.examTip !== 'string'
    ) {
      return false;
    }
  }
  return obj.lines.length >= Math.max(1, Math.floor(expectedCount * 0.6));
}

function validateStoryOutput(data: unknown): data is StoryAnalysisOutput {
  if (!data || typeof data !== 'object') return false;
  const obj = data as StoryAnalysisOutput;
  if (typeof obj.summary !== 'string' || !obj.summary.trim()) return false;
  if (!Array.isArray(obj.words) || !Array.isArray(obj.characters)) return false;
  for (const w of obj.words) {
    if (
      typeof w.word !== 'string' ||
      !w.word.trim() ||
      typeof w.meaning !== 'string' ||
      !w.meaning.trim()
    ) {
      return false;
    }
  }
  return true;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/GEMINI_API_KEY/i.test(msg)) return { status: 500, message: msg };
  if (/403|PERMISSION_DENIED/i.test(msg)) {
    return { status: 403, message: 'Gemini API permission denied. Please check your key in Settings > Secrets.' };
  }
  if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
    return { status: 429, message: 'Gemini API quota limit reached. Please wait a moment and retry.' };
  }
  if (/400|API_KEY_INVALID/i.test(msg)) {
    return { status: 400, message: 'Gemini API key appears invalid. Verify your key in Settings > Secrets.' };
  }
  return { status: 502, message: msg || 'Novi AI request failed' };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  // 1. Poem Line-by-Line Analysis (§6.1 & §6.2)
  app.post('/api/literature/analyze-poem', async (req: Request, res: Response) => {
    try {
      const { title, author, classLevel, lines } = req.body as {
        title?: string;
        author?: string;
        classLevel?: string;
        lines?: Array<{ idx: number; text: string }>;
      };
      if (!Array.isArray(lines) || lines.length === 0) {
        res.status(400).json({ error: 'Poem lines array is required.' });
        return;
      }

      const cls = String(classLevel || 'Class 10');
      const cappedLines = lines.slice(0, 120);
      const cacheKey = hashPayload('poem', [
        cls,
        title || '',
        author || '',
        cappedLines.map((l) => `${l.idx}:${l.text}`).join('\n'),
      ]);
      const cached = responseCache.get(cacheKey);
      if (cached) {
        res.json({ ...(cached as Record<string, unknown>), cached: true });
        return;
      }

      const ai = getAiClient();
      const systemInstruction =
        `You are an English and Literature teacher for Indian school students in ${cls}. ` +
        `You will receive a poem split into numbered lines. For each line, explain it in simple language ` +
        `a student of that class can understand. Return only valid JSON that matches the schema. ` +
        `Do not add text outside the JSON. If a line is part of a longer sentence, explain it in the ` +
        `context of the surrounding lines. Do not invent facts about the poet.`;

      const numberedText = cappedLines.map((l) => `${l.idx}. ${l.text}`).join('\n');
      const userPrompt =
        `Poem Title: ${title || 'Untitled Poem'}\n` +
        (author ? `Poet: ${author}\n` : '') +
        `Analyze every numbered line below:\n\n${numberedText}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          theme: { type: Type.STRING, description: 'Main theme in 2 concise sentences.' },
          centralIdea: { type: Type.STRING, description: 'Central message for exam answers.' },
          rhymeScheme: { type: Type.STRING, description: 'Detected rhyme pattern e.g. ABAB CDCD.' },
          poetBio: { type: Type.STRING, description: 'Brief factual note if known, else blank.' },
          lines: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                idx: { type: Type.INTEGER },
                meaning: { type: Type.STRING, description: 'Simple meaning in 1-2 sentences.' },
                device: { type: Type.STRING, nullable: true },
                tone: { type: Type.STRING },
                examTip: { type: Type.STRING, description: '1-sentence board exam writing tip.' },
              },
              required: ['idx', 'meaning', 'tone', 'examTip'],
            },
          },
        },
        required: ['title', 'theme', 'lines'],
      };

      let result: PoemAnalysisOutput | null = null;
      let needsReview = false;

      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await ai.models.generateContent({
          model: MODEL_TEXT,
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: schema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        try {
          const parsed = parseJsonSafe<PoemAnalysisOutput>(response.text);
          if (validatePoemOutput(parsed, cappedLines.length)) {
            result = parsed;
            break;
          }
        } catch {
          // Retry once on malformed JSON (§6.5)
        }
      }

      if (!result) {
        needsReview = true;
        res.status(422).json({
          error: 'Could not validate poem analysis JSON after retry. Marked for review.',
          needsReview,
        });
        return;
      }

      const payload = { ...result, needsReview };
      setCache(cacheKey, payload);
      res.json(payload);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Story Difficult Words + Summary + Characters + Timeline (§6.3 & §6.4)
  app.post('/api/literature/analyze-story', async (req: Request, res: Response) => {
    try {
      const { title, author, classLevel, text, candidateWords } = req.body as {
        title?: string;
        author?: string;
        classLevel?: string;
        text?: string;
        candidateWords?: string[];
      };
      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Story chapter text is required.' });
        return;
      }

      const cls = String(classLevel || 'Class 10');
      const clipped = text.slice(0, 14000);
      const cacheKey = hashPayload('story', [cls, title || '', author || '', clipped]);
      const cached = responseCache.get(cacheKey);
      if (cached) {
        res.json({ ...(cached as Record<string, unknown>), cached: true });
        return;
      }

      const ai = getAiClient();
      const systemInstruction =
        `You will receive a story chapter for ${cls} Indian school students. ` +
        `Return a list of difficult words with their meaning in the context of the story. ` +
        `Pick words a student of this class may not know; skip character names and very common words. ` +
        `Also provide a concise chapter summary, main characters, plot timeline stages, setting/mood, and notable quotes. ` +
        `Return only valid JSON that matches the schema.`;

      const candHint =
        Array.isArray(candidateWords) && candidateWords.length > 0
          ? `\nCandidate words noticed in text (prioritize relevant hard words among these and any others): ${candidateWords.slice(0, 35).join(', ')}\n`
          : '';

      const userPrompt =
        `Story Title: ${title || 'Untitled Chapter'}\n` +
        (author ? `Author: ${author}\n` : '') +
        candHint +
        `\nChapter Text:\n${clipped}`;

      const schema = {
        type: Type.OBJECT,
        properties: {
          words: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                lemma: { type: Type.STRING },
                pos: { type: Type.STRING },
                meaning: { type: Type.STRING },
                example: { type: Type.STRING },
                synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
                antonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['word', 'lemma', 'pos', 'meaning', 'example', 'synonyms', 'antonyms'],
            },
          },
          summary: { type: Type.STRING, description: '3-4 sentence summary.' },
          centralIdea: { type: Type.STRING },
          settingMood: { type: Type.STRING },
          characters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                note: { type: Type.STRING },
              },
              required: ['name', 'note'],
            },
          },
          plotTimeline: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                stage: { type: Type.STRING },
                event: { type: Type.STRING },
              },
              required: ['stage', 'event'],
            },
          },
          keyQuotes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                quote: { type: Type.STRING },
                speaker: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ['quote', 'speaker', 'explanation'],
            },
          },
        },
        required: ['words', 'summary', 'characters'],
      };

      let result: StoryAnalysisOutput | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await ai.models.generateContent({
          model: MODEL_TEXT,
          contents: userPrompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: schema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        try {
          const parsed = parseJsonSafe<StoryAnalysisOutput>(response.text);
          if (validateStoryOutput(parsed)) {
            result = parsed;
            break;
          }
        } catch {
          // Retry once
        }
      }

      if (!result) {
        res.status(422).json({
          error: 'Could not validate story analysis JSON after retry. Marked for review.',
          needsReview: true,
        });
        return;
      }

      setCache(cacheKey, result);
      res.json(result);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Classify ambiguous text (Poem vs Story confirmation)
  app.post('/api/literature/classify', async (req: Request, res: Response) => {
    try {
      const { sampleText } = req.body as { sampleText?: string };
      if (!sampleText) {
        res.status(400).json({ error: 'sampleText required' });
        return;
      }
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents: `Classify this textbook excerpt as either "poem" or "story", suggest a clean title if visible, and give confidence 0..1.\n\n${sampleText.slice(0, 3000)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              kind: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              suggestedTitle: { type: Type.STRING },
              author: { type: Type.STRING },
            },
            required: ['kind', 'confidence'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      res.json(parseJsonSafe(response.text));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Separate On-Demand Translation Call (Hindi or Kannada) (§6.5)
  app.post('/api/literature/translate', async (req: Request, res: Response) => {
    try {
      const { targetLang, items } = req.body as {
        targetLang?: 'hi' | 'kn';
        items?: Array<{ id: string; text: string; meaning?: string; examTip?: string }>;
      };
      if ((targetLang !== 'hi' && targetLang !== 'kn') || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'targetLang ("hi" | "kn") and items are required.' });
        return;
      }

      const langName = targetLang === 'hi' ? 'Hindi (Devanagari script)' : 'Kannada (Kannada script)';
      const cacheKey = hashPayload(`trans:${targetLang}`, [JSON.stringify(items)]);
      const cached = responseCache.get(cacheKey);
      if (cached) {
        res.json({ translations: cached, cached: true });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents:
          `Translate these student literature explanations clearly into natural ${langName} for an Indian school student. ` +
          `Preserve meaning and simplicity.\n\n${JSON.stringify(items.slice(0, 40))}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                text: { type: Type.STRING },
                meaning: { type: Type.STRING },
                examTip: { type: Type.STRING },
              },
              required: ['id', 'meaning'],
            },
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const translations = parseJsonSafe<unknown[]>(response.text);
      setCache(cacheKey, translations);
      res.json({ translations });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Multimodal OCR for Scanned PDFs & Photographed Textbook Pages (EN/HI/KN)
  app.post('/api/literature/ocr-image', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, subjectHint } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        subjectHint?: string;
      };
      if (!imageBase64) {
        res.status(400).json({ error: 'imageBase64 is required.' });
        return;
      }

      const ai = getAiClient();
      const rawData = imageBase64.replace(/^data:image\/[^;]+;base64,/, '');
      const response = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: rawData,
              },
            },
            {
              text:
                `Transcribe all main reading text from this textbook page image (${subjectHint || 'English/Hindi/Kannada'}). ` +
                `Follow reading order cleanly across two columns if present, preserve line breaks for poems, join prose lines into paragraphs, ` +
                `skip page headers/page numbers, and put any margin glossary boxes in "sideNotes".`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              language: { type: Type.STRING, description: 'en | hi | kn | mixed' },
              detectedKind: { type: Type.STRING, description: 'poem | story' },
              title: { type: Type.STRING },
              text: { type: Type.STRING },
              sideNotes: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
            },
            required: ['text', 'detectedKind', 'language'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      res.json(parseJsonSafe(response.text));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. Generate Chapter Quiz & Board-Style Questions (§3.7)
  app.post('/api/literature/quiz', async (req: Request, res: Response) => {
    try {
      const { title, kind, classLevel, text } = req.body as {
        title?: string;
        kind?: 'poem' | 'story';
        classLevel?: string;
        text?: string;
      };
      if (!text || !text.trim()) {
        res.status(400).json({ error: 'Text content is required to generate quiz.' });
        return;
      }

      const cls = String(classLevel || 'Class 10');
      const cacheKey = hashPayload('quiz', [cls, kind || 'story', title || '', text.slice(0, 8000)]);
      const cached = responseCache.get(cacheKey);
      if (cached) {
        res.json({ ...(cached as Record<string, unknown>), cached: true });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents:
          `Create an Indian ${cls} board-style practice quiz for the ${kind || 'chapter'} "${title || 'Text'}":\n` +
          `- 5 MCQs (with 4 options, correctIndex 0..3, and brief explanation)\n` +
          `- 3 Short Answer questions (2-3 marks) with concise modelAnswer and keyPoints\n` +
          `- 2 Long Answer / Value-based questions (5 marks) with structured modelAnswer and keyPoints\n\n` +
          text.slice(0, 10000),
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mcqs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
              shortAnswers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    marks: { type: Type.INTEGER },
                    modelAnswer: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['question', 'marks', 'modelAnswer', 'keyPoints'],
                },
              },
              longAnswers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    marks: { type: Type.INTEGER },
                    modelAnswer: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['question', 'marks', 'modelAnswer', 'keyPoints'],
                },
              },
            },
            required: ['mcqs', 'shortAnswers', 'longAnswers'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = parseJsonSafe(response.text);
      setCache(cacheKey, parsed);
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 7. Novi AI Marking for Student Written Answers (§3.7)
  app.post('/api/literature/grade-answer', async (req: Request, res: Response) => {
    try {
      const { classLevel, question, modelAnswer, studentAnswer, maxMarks } = req.body as {
        classLevel?: string;
        question?: string;
        modelAnswer?: string;
        studentAnswer?: string;
        maxMarks?: number;
      };
      if (!question || !studentAnswer || !studentAnswer.trim()) {
        res.status(400).json({ error: 'Write your answer first before submitting for Novi AI marking.' });
        return;
      }

      const ai = getAiClient();
      const total = Math.max(1, Number(maxMarks) || 3);
      const response = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents:
          `You are a fair, encouraging Indian board-exam examiner for ${classLevel || 'Class 10'}.\n` +
          `Question (${total} marks): ${question}\n` +
          `Model Answer: ${modelAnswer || ''}\n` +
          `Student's Answer: ${studentAnswer}\n\n` +
          `Grade the student's answer out of ${total}, note what they did well, what key points are missing, and give a short tip.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.NUMBER },
              maxScore: { type: Type.INTEGER },
              verdict: { type: Type.STRING },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              missingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              tip: { type: Type.STRING },
            },
            required: ['score', 'maxScore', 'verdict', 'strengths', 'missingPoints', 'tip'],
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      res.json(parseJsonSafe(response.text));
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 8. Ask Novi AI Contextual Literature Doubt Solver (§3.4)
  app.post('/api/literature/ask', async (req: Request, res: Response) => {
    try {
      const { classLevel, title, excerpt, question } = req.body as {
        classLevel?: string;
        title?: string;
        excerpt?: string;
        question?: string;
      };
      if (!question || !question.trim()) {
        res.status(400).json({ error: 'Question is required.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_TEXT,
        contents:
          `Student Level: ${classLevel || 'Class 10'}\nText: "${title || 'Literature Text'}"\n` +
          (excerpt ? `Focus Passage:\n"${excerpt.slice(0, 2000)}"\n\n` : '') +
          `Student Question: ${question}`,
        config: {
          systemInstruction:
            'You are Novi AI, a warm and concise Indian Literature tutor. Answer clearly in 3-5 sentences suitable for school exams.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      res.json({ answer: response.text || 'Unable to generate an answer right now.' });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Serve Vite dev middleware or built dist assets
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Slate server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
