export interface Subject {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export type PaperStyle = 'ruled' | 'grid' | 'dot' | 'axes' | 'isometric' | 'blank';

export interface AppSettings {
  subjects: Subject[];
  pin?: string;
  appLockEnabled?: boolean;
  appPasswordHash?: string;
  fingerprintEnabled?: boolean;
  biometricCredentialId?: string;
  keepAwake?: boolean;
  fingerDraw?: boolean;
  palmSensitivityPx?: number;
  defaultPaper?: PaperStyle;
}

export interface StrokePoint {
  x: number;
  y: number;
  p: number; // pressure 0..1
}

export type InkTool = 'pen' | 'highlighter' | 'eraser';

export interface Stroke {
  id: string;
  tool: InkTool;
  color: string;
  width: number;
  points: StrokePoint[];
  geometric?: boolean;
  dashed?: boolean;
}

export interface PageTextBox {
  id: string;
  x: number; // 0..1400 logical canvas x
  y: number; // 0..1000 logical canvas y
  text: string;
  color: string;
  fontSize: number; // logical px
}

export interface NotebookPage {
  id: string;
  subjectId: string;
  title: string;
  paper: PaperStyle;
  strokes: Stroke[];
  textNote: string;
  textBoxes?: PageTextBox[];
  ocrText?: string;
  createdAt: number;
  updatedAt: number;
}

export type StickyNoteColor = 'amber' | 'mint' | 'sky' | 'rose';

export interface StickyNote {
  id: string;
  x: number; // 0..1000 normalized page x
  y: number; // 0..1000 normalized page y
  text: string;
  strokes?: Stroke[];
  color: StickyNoteColor;
  collapsed?: boolean;
  updatedAt: number;
}

export interface BookItem {
  id: string;
  kind: 'textbook' | 'story';
  title: string;
  author?: string;
  subjectId?: string;
  format: 'pdf' | 'txt';
  totalPages: number;
  lastPage: number;
  size: number;
  addedAt: number;
  extractedText: string;
  pageTexts?: string[];
  bookmarks?: number[];
  bookmarkNotes?: Record<number, string>;
  annotations?: Record<number, Stroke[]>;
  stickyNotes?: Record<number, StickyNote[]>;
}

export interface BlobRecord {
  id: string;
  data: ArrayBuffer | string;
  mimeType: string;
}

export interface Flashcard {
  id: string;
  subjectId: string;
  front: string;
  back: string;
  frontStrokes?: Stroke[];
  backStrokes?: Stroke[];
  box: number; // 1..5 Leitner box
  nextReview: number;
  createdAt: number;
}

export interface StudyLog {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  subjectId?: string;
  cardsReviewed?: number;
  createdAt: number;
}

export interface PythonScript {
  id: string;
  title: string;
  code: string;
  stdin?: string;
  updatedAt: number;
}

export interface PracticalAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  addedAt: number;
}

export interface PracticalObservationRow {
  cells: string[];
}

export interface PracticalRecord {
  id: string;
  subjectId: string;
  experimentNumber: number;
  title: string;
  date: string;
  aim: string;
  apparatus: string;
  theory: string;
  procedure: string;
  observationHeaders: string[];
  observationRows: PracticalObservationRow[];
  calculations: string;
  result: string;
  precautions: string;
  linkedChemLabId?: string;
  linkedPhysicsLabId?: string;
  sketchStrokes?: Stroke[];
  attachments: PracticalAttachment[];
  createdAt: number;
  updatedAt: number;
}

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface TimetableSlot {
  id: string;
  day: DayKey;
  startTime: string; // HH:MM 24h
  endTime: string;   // HH:MM 24h
  subjectId: string; // Subject.id or 'break' | 'revision' | 'lab' | 'other'
  title: string;
  notes?: string;
  completedDates?: string[]; // ['YYYY-MM-DD']
}

export type ScreenName =
  | 'home'
  | 'notebook'
  | 'textbooks'
  | 'library'
  | 'litlab'
  | 'practicals'
  | 'chemlab'
  | 'physicslab'
  | 'mathlab'
  | 'organicchem'
  | 'opticslab'
  | 'atoms'
  | 'biolab'
  | 'robotics'
  | 'humanbody'
  | 'oldmaps'
  | 'appliedmath'
  | 'accountancy'
  | 'economics'
  | 'humanities'
  | 'psychology'
  | 'graph'
  | 'ai'
  | 'search'
  | 'study'
  | 'timetable'
  | 'testgen'
  | 'python'
  | 'settings';

export interface RouteEntry {
  name: ScreenName;
  title: string;
  subject?: Subject;
  initialId?: string;
  initialPage?: number;
  initialPrompt?: string;
  linkedPracticalId?: string;
}
