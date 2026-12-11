import type {
  LitCharacterCard,
  LitClassLevel,
  LitPlotStage,
  LitQuizSet,
  LitQuoteNote,
} from '../types/literature';

export interface AnalyzePoemApiResponse {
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
  needsReview?: boolean;
  cached?: boolean;
}

export interface AnalyzeStoryApiResponse {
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
  characters: LitCharacterCard[];
  plotTimeline?: LitPlotStage[];
  keyQuotes?: LitQuoteNote[];
  cached?: boolean;
}

export interface OcrImageApiResponse {
  language: 'en' | 'hi' | 'kn' | 'mixed';
  detectedKind: 'poem' | 'story';
  title?: string;
  text: string;
  sideNotes?: string;
  confidence?: number;
}

export interface GradeAnswerApiResponse {
  score: number;
  maxScore: number;
  verdict: string;
  strengths: string[];
  missingPoints: string[];
  tip: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    throw new Error(
      networkErr instanceof Error
        ? `Network error reaching Novi AI server: ${networkErr.message}`
        : 'Unable to reach Novi AI server.'
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    const errMsg =
      typeof data.error === 'string' && data.error.trim()
        ? data.error
        : `Novi AI request failed (HTTP ${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export function apiAnalyzePoem(params: {
  title: string;
  author?: string;
  classLevel: LitClassLevel;
  lines: Array<{ idx: number; text: string }>;
}): Promise<AnalyzePoemApiResponse> {
  return postJson<AnalyzePoemApiResponse>('/api/literature/analyze-poem', params);
}

export function apiAnalyzeStory(params: {
  title: string;
  author?: string;
  classLevel: LitClassLevel;
  text: string;
  candidateWords?: string[];
}): Promise<AnalyzeStoryApiResponse> {
  return postJson<AnalyzeStoryApiResponse>('/api/literature/analyze-story', params);
}

export function apiClassifyBlock(sampleText: string): Promise<{
  kind: 'poem' | 'story';
  confidence: number;
  suggestedTitle?: string;
  author?: string;
}> {
  return postJson('/api/literature/classify', { sampleText });
}

export function apiTranslateBatch(params: {
  targetLang: 'hi' | 'kn';
  items: Array<{ id: string; text: string; meaning?: string; examTip?: string }>;
}): Promise<{
  translations: Array<{ id: string; text?: string; meaning: string; examTip?: string }>;
}> {
  return postJson('/api/literature/translate', params);
}

export function apiOcrImage(params: {
  imageBase64: string;
  mimeType: string;
  subjectHint?: string;
}): Promise<OcrImageApiResponse> {
  return postJson('/api/literature/ocr-image', params);
}

export function apiGenerateQuiz(params: {
  title: string;
  kind: 'poem' | 'story';
  classLevel: LitClassLevel;
  text: string;
}): Promise<LitQuizSet> {
  return postJson('/api/literature/quiz', params);
}

export function apiGradeAnswer(params: {
  classLevel: LitClassLevel;
  question: string;
  modelAnswer: string;
  studentAnswer: string;
  maxMarks: number;
}): Promise<GradeAnswerApiResponse> {
  return postJson('/api/literature/grade-answer', params);
}

export function apiAskLiteratureTutor(params: {
  classLevel: LitClassLevel;
  title: string;
  excerpt?: string;
  question: string;
}): Promise<{ answer: string }> {
  return postJson('/api/literature/ask', params);
}

export function speakLiteratureText(
  text: string,
  lang: 'en' | 'hi' | 'kn' = 'en',
  rate = 0.96,
  onEnd?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'hi' ? 'hi-IN' : lang === 'kn' ? 'kn-IN' : 'en-IN';
    utter.rate = rate;
    if (onEnd) {
      utter.onend = () => onEnd();
      utter.onerror = () => onEnd();
    }
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

export function stopLiteratureSpeech(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore
  }
}
