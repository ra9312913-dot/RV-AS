export type LitBoard = 'CBSE' | 'ICSE' | 'State';
export type LitSubject = 'English' | 'Hindi' | 'Kannada' | 'Literature';
export type LitTextKind = 'poem' | 'story';
export type LitTextStatus = 'needs_review' | 'approved';
export type LitClassLevel =
  | 'Class 6'
  | 'Class 7'
  | 'Class 8'
  | 'Class 9'
  | 'Class 10'
  | 'Class 11'
  | 'Class 12';

export interface LitBook {
  id: string;
  userId: string;
  title: string;
  classLevel: LitClassLevel;
  subject: LitSubject;
  board: LitBoard;
  pdfFileId?: string;
  pageCount: number;
  sourceType: 'pdf' | 'paste' | 'scan' | 'sample';
  addedAt: number;
}

export interface LitCharacterCard {
  name: string;
  note: string;
}

export interface LitPlotStage {
  stage: string;
  event: string;
}

export interface LitQuoteNote {
  quote: string;
  speaker: string;
  explanation: string;
}

export interface LitMcqQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LitWrittenQuestion {
  question: string;
  marks: number;
  modelAnswer: string;
  keyPoints: string[];
}

export interface LitQuizSet {
  mcqs: LitMcqQuestion[];
  shortAnswers: LitWrittenQuestion[];
  longAnswers: LitWrittenQuestion[];
}

export interface LitText {
  id: string;
  bookId: string;
  kind: LitTextKind;
  title: string;
  author: string;
  poetBio?: string;
  pageStart: number;
  pageEnd: number;
  confidence: number;
  confidenceReasons: string[];
  status: LitTextStatus;
  rawText: string;
  sideNotes?: string;
  language?: 'en' | 'hi' | 'kn' | 'mixed';
  theme?: string;
  centralIdea?: string;
  summary?: string;
  rhymeScheme?: string;
  settingMood?: string;
  readingTimeMin?: number;
  characters?: LitCharacterCard[];
  plotTimeline?: LitPlotStage[];
  keyQuotes?: LitQuoteNote[];
  quiz?: LitQuizSet;
  contentHash?: string;
  aiStatus?: 'pending' | 'ready' | 'needs_retry' | 'error';
  aiError?: string;
  createdAt: number;
}

export interface LitLineTranslation {
  text?: string;
  meaning: string;
  examTip?: string;
}

export interface LitLine {
  id: string;
  textId: string;
  idx: number;
  stanza: number;
  text: string;
  meaning: string;
  device: string | null;
  tone: string;
  theme?: string;
  examTip: string;
  rhymeGroup?: string;
  hi?: LitLineTranslation;
  kn?: LitLineTranslation;
}

export interface LitParagraph {
  id: string;
  textId: string;
  idx: number;
  text: string;
}

export interface LitVocabEntry {
  id: string;
  textId: string;
  paragraphId: string;
  word: string;
  lemma: string;
  offset: number;
  pos: string;
  meaning: string;
  example: string;
  synonyms: string[];
  antonyms: string[];
  hi?: string;
  kn?: string;
}

export interface LitUserWord {
  id: string;
  userId: string;
  vocabId: string;
  word: string;
  lemma: string;
  pos: string;
  meaning: string;
  example: string;
  synonyms: string[];
  antonyms: string[];
  sourceTextTitle: string;
  classLevel: LitClassLevel;
  ease: number;
  box: number;
  nextReview: number;
  saved: boolean;
  lastReviewedAt?: number;
}

export interface LitNote {
  id: string;
  userId: string;
  targetId: string;
  targetLabel: string;
  text: string;
  highlightColor: 'amber' | 'sky' | 'emerald' | 'rose';
  updatedAt: number;
}

export interface LitPageImage {
  id: string; // `${bookId}_p${pageNum}`
  bookId: string;
  pageNum: number;
  dataUrl: string;
}

export interface LitJobStep {
  id: 'read' | 'detect' | 'words' | 'explain' | 'save';
  label: string;
  status: 'pending' | 'running' | 'done' | 'error';
  detail?: string;
}

export interface LitProcessingJob {
  id: string;
  bookTitle: string;
  classLevel: LitClassLevel;
  subject: LitSubject;
  sourceType: 'pdf' | 'paste' | 'scan';
  fileSizeBytes: number;
  pageCount: number;
  stepIndex: number;
  steps: LitJobStep[];
  status: 'running' | 'ready' | 'error';
  errorMessage?: string;
  bookId?: string;
  detectedCount?: number;
  lowConfidenceCount?: number;
  createdAt: number;
  updatedAt: number;
}

export interface LitReaderPrefs {
  fontSize: number;
  dyslexiaFont: boolean;
  lineFocus: boolean;
  highlightDevices: boolean;
  rhymeColors: boolean;
  memoriseMode: boolean;
}
