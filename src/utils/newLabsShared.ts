import type { PracticalRecord, Subject } from '../types';
import { dbAll, dbPut, uid } from '../db/studyDb';
import { downloadFileOffline } from './nativeBridge';

export type LabLocale = 'en' | 'hi' | 'kn';

export interface LabStrings {
  observationTable: string;
  recordReading: string;
  undo: string;
  clear: string;
  exportCsv: string;
  savePractical: string;
  noReadings: string;
  formulaHint: string;
  checkResult: string;
  reset: string;
  vivaQuestions: string;
  askNoviAi: string;
  verifyOk: string;
  verifyRetry: string;
  savedPracticalMsg: string;
}

export const LAB_I18N: Record<LabLocale, LabStrings> = {
  en: {
    observationTable: 'Observation Table',
    recordReading: 'Record Reading',
    undo: 'Undo',
    clear: 'Clear',
    exportCsv: 'CSV',
    savePractical: 'Save Record',
    noReadings: 'No readings yet. Adjust the apparatus and record.',
    formulaHint: 'Formula Hint',
    checkResult: 'Check Result',
    reset: 'Reset',
    vivaQuestions: 'Viva Voce',
    askNoviAi: 'Ask Novi AI',
    verifyOk: 'Verified within tolerance!',
    verifyRetry: 'Outside ±5% tolerance — check sign convention & formula.',
    savedPracticalMsg: 'Saved experiment to Practical Records',
  },
  hi: {
    observationTable: 'प्रेक्षण तालिका',
    recordReading: 'रीडिंग दर्ज करें',
    undo: 'पूर्ववत',
    clear: 'साफ़ करें',
    exportCsv: 'CSV',
    savePractical: 'रिकॉर्ड सहेजें',
    noReadings: 'अभी कोई रीडिंग नहीं। उपकरण समायोजित करें और दर्ज करें।',
    formulaHint: 'सूत्र संकेत',
    checkResult: 'परिणाम जांचें',
    reset: 'रीसेट',
    vivaQuestions: 'मौखिक प्रश्न',
    askNoviAi: 'नोवी AI से पूछें',
    verifyOk: 'सीमा के भीतर सत्यापित!',
    verifyRetry: '±5% सीमा से बाहर — चिन्ह और सूत्र जांचें।',
    savedPracticalMsg: 'प्रैक्टिकल रिकॉर्ड में सहेजा गया',
  },
  kn: {
    observationTable: 'ವೀಕ್ಷಣಾ ಪಟ್ಟಿ',
    recordReading: 'ರೀಡಿಂಗ್ ದಾಖಲಿಸಿ',
    undo: 'ರದ್ದುಮಾಡು',
    clear: 'ಅಳಿಸು',
    exportCsv: 'CSV',
    savePractical: 'ದಾಖಲೆ ಉಳಿಸಿ',
    noReadings: 'ಇನ್ನೂ ಯಾವುದೇ ರೀಡಿಂಗ್ ಇಲ್ಲ. ಉಪಕರಣ ಹೊಂದಿಸಿ ದಾಖಲಿಸಿ.',
    formulaHint: 'ಸೂತ್ರ ಸುಳಿವು',
    checkResult: 'ಫಲಿತಾಂಶ ಪರಿಶೀಲಿಸಿ',
    reset: 'ಮರುಹೊಂದಿಸಿ',
    vivaQuestions: 'ವೈವಾ ಪ್ರಶ್ನೆಗಳು',
    askNoviAi: 'ನೋವಿ AI ಕೇಳಿ',
    verifyOk: 'ನಿಖರ ಮಿತಿಯೊಳಗೆ ದೃಢೀಕರಿಸಲಾಗಿದೆ!',
    verifyRetry: '±5% ಮಿತಿಯಿಂದ ಹೊರಗಿದೆ — ಚಿಹ್ನೆ ಮತ್ತು ಸೂತ್ರ ಪರಿಶೀಲಿಸಿ.',
    savedPracticalMsg: 'ಪ್ರಾಯೋಗಿಕ ದಾಖಲೆಯಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ',
  },
};

export interface SavePracticalInput {
  subjectId: 'phy' | 'che' | 'mat';
  title: string;
  aim: string;
  apparatus: string;
  theory: string;
  procedure: string;
  headers: string[];
  rows: string[][];
  calculations: string;
  result: string;
  precautions: string;
}

export async function saveLabToPracticalRecords(input: SavePracticalInput): Promise<PracticalRecord> {
  const existing = await dbAll<PracticalRecord>('practicals');
  const subjectRecords = existing.filter((r) => r.subjectId === input.subjectId);
  const nextExpNo =
    subjectRecords.reduce((max, r) => Math.max(max, r.experimentNumber || 0), 0) + 1;
  const now = Date.now();
  const record: PracticalRecord = {
    id: uid(),
    subjectId: input.subjectId,
    experimentNumber: nextExpNo,
    title: input.title,
    date: new Date().toISOString().slice(0, 10),
    aim: input.aim,
    apparatus: input.apparatus,
    theory: input.theory,
    procedure: input.procedure,
    observationHeaders: input.headers,
    observationRows: input.rows.length
      ? input.rows.map((cells) => ({ cells }))
      : [{ cells: input.headers.map(() => '—') }],
    calculations: input.calculations,
    result: input.result,
    precautions: input.precautions,
    attachments: [],
    createdAt: now,
    updatedAt: now,
  };
  await dbPut('practicals', record);
  return record;
}

export async function exportObservationCsv(
  filename: string,
  headers: string[],
  rows: string[][]
): Promise<void> {
  const esc = (v: string) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  await downloadFileOffline(filename, blob);
}

export interface LabVivaItem {
  q: string;
  a: string;
}

export function buildSubjectStub(id: 'phy' | 'che' | 'mat'): Subject {
  if (id === 'mat') return { id: 'mat', name: 'Maths', color: '#5b5f97', icon: '📐' };
  if (id === 'che') return { id: 'che', name: 'Chemistry', color: '#2a9d8f', icon: '🧪' };
  return { id: 'phy', name: 'Physics', color: '#2e86ab', icon: '🔭' };
}
