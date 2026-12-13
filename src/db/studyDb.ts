import type {
  AppSettings,
  BlobRecord,
  BookItem,
  Flashcard,
  NotebookPage,
  PracticalRecord,
  StudyLog,
  Subject,
  TimetableSlot,
} from '../types';

const DB_NAME = 'studyapp';
const DB_VERSION = 2;
const STORES = ['kv', 'books', 'blobs', 'pages', 'flashcards', 'logs', 'practicals'] as const;
type StoreName = (typeof STORES)[number];

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'phy', name: 'Physics', color: '#2e86ab', icon: '🔭' },
  { id: 'che', name: 'Chemistry', color: '#2a9d8f', icon: '🧪' },
  { id: 'mat', name: 'Maths', color: '#5b5f97', icon: '📐' },
  { id: 'bio', name: 'Biology', color: '#3da35d', icon: '🌱' },
  { id: 'eng', name: 'English', color: '#a23b72', icon: '📖' },
  { id: 'hin', name: 'Hindi', color: '#f18f01', icon: '✒️' },
];

let dbPromise: Promise<IDBDatabase> | null = null;
let memoryFallback = false;

const memoryStores: Record<StoreName, Map<string, unknown>> = {
  kv: new Map(),
  books: new Map(),
  blobs: new Map(),
  pages: new Map(),
  flashcards: new Map(),
  logs: new Map(),
  practicals: new Map(),
};

export function isUsingMemoryFallback(): boolean {
  return memoryFallback;
}

function getRecordKey(storeName: StoreName, value: unknown): string {
  const rec = value as Record<string, unknown>;
  const k = storeName === 'kv' ? rec.key : rec.id;
  return String(k || uid());
}

export function openStudyDB(): Promise<IDBDatabase> {
  if (memoryFallback) return Promise.reject(new Error('memory-fallback'));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      memoryFallback = true;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        STORES.forEach((store) => {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store, { keyPath: store === 'kv' ? 'key' : 'id' });
          }
        });
      };
      req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
      req.onerror = () => {
        memoryFallback = true;
        reject(req.error || new Error('Failed to open IndexedDB'));
      };
      req.onblocked = () => {
        memoryFallback = true;
        reject(new Error('IndexedDB blocked'));
      };
    } catch (err) {
      memoryFallback = true;
      reject(err);
    }
  });
  return dbPromise;
}

async function runTx<T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  try {
    const db = await openStudyDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = fn(store);
      let result: T;
      req.onsuccess = () => {
        result = req.result;
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch {
    memoryFallback = true;
    throw new Error('memory-fallback');
  }
}

export const dbGet = async <T>(store: StoreName, key: string): Promise<T | undefined> => {
  if (memoryFallback) return memoryStores[store].get(key) as T | undefined;
  try {
    return await runTx<T | undefined>(store, 'readonly', (s) => s.get(key));
  } catch {
    return memoryStores[store].get(key) as T | undefined;
  }
};

export const dbPut = async <T>(store: StoreName, value: T): Promise<IDBValidKey> => {
  const key = getRecordKey(store, value);
  if (memoryFallback) {
    memoryStores[store].set(key, value);
    return key;
  }
  try {
    return await runTx<IDBValidKey>(store, 'readwrite', (s) => s.put(value));
  } catch {
    memoryStores[store].set(key, value);
    return key;
  }
};

export const dbDel = async (store: StoreName, key: string): Promise<undefined> => {
  if (memoryFallback) {
    memoryStores[store].delete(key);
    return undefined;
  }
  try {
    return await runTx<undefined>(store, 'readwrite', (s) => s.delete(key));
  } catch {
    memoryStores[store].delete(key);
    return undefined;
  }
};

export const dbAll = async <T>(store: StoreName): Promise<T[]> => {
  if (memoryFallback) return Array.from(memoryStores[store].values()) as T[];
  try {
    return await runTx<T[]>(store, 'readonly', (s) => s.getAll());
  } catch {
    return Array.from(memoryStores[store].values()) as T[];
  }
};

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function hashPin(pin: string): string {
  let x = 5381;
  const str = 'ss:' + pin;
  for (let i = 0; i < str.length; i++) {
    x = ((x << 5) + x + str.charCodeAt(i)) | 0;
  }
  return String(x);
}

export async function hashPassword(secret: string): Promise<string> {
  const salted = 'slate-pw-v1:' + secret;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(salted);
      const digest = await crypto.subtle.digest('SHA-256', data);
      const bytes = Array.from(new Uint8Array(digest));
      return 'sha256:' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback for restricted HTTP WebViews
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return 'fnv:' + (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export async function verifyPassword(candidate: string, storedHash?: string): Promise<boolean> {
  if (!storedHash || !candidate) return false;
  if (storedHash.startsWith('sha256:') || storedHash.startsWith('fnv:')) {
    const computed = await hashPassword(candidate);
    if (computed === storedHash) return true;
  }
  return hashPin(candidate) === storedHash;
}

export async function loadSettings(): Promise<AppSettings> {
  const row = await dbGet<{ key: string; value: AppSettings }>('kv', 'settings');
  const val: AppSettings = (row && row.value) || {
    subjects: DEFAULT_SUBJECTS,
    appLockEnabled: true,
    fingerprintEnabled: true,
    keepAwake: false,
    fingerDraw: false,
    palmSensitivityPx: 20,
    defaultPaper: 'ruled',
  };
  if (!val.subjects || val.subjects.length === 0) {
    val.subjects = DEFAULT_SUBJECTS;
  }
  if (!val.defaultPaper) val.defaultPaper = 'ruled';
  if (val.appLockEnabled === undefined) val.appLockEnabled = true;
  if (val.fingerprintEnabled === undefined) val.fingerprintEnabled = true;
  if (
    typeof val.palmSensitivityPx !== 'number' ||
    !Number.isFinite(val.palmSensitivityPx)
  ) {
    val.palmSensitivityPx = 20;
  }
  return val;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await dbPut('kv', { key: 'settings', value: settings });
}

export async function loadTimetable(): Promise<TimetableSlot[]> {
  const row = await dbGet<{ key: string; value: TimetableSlot[] }>('kv', 'daily_timetable_v1');
  return Array.isArray(row?.value) ? row!.value : [];
}

export async function saveTimetable(slots: TimetableSlot[]): Promise<void> {
  await dbPut('kv', { key: 'daily_timetable_v1', value: slots });
}

export async function getStorageInfo(): Promise<{
  usage: number | null;
  quota: number | null;
  persisted: boolean | null;
}> {
  const out: { usage: number | null; quota: number | null; persisted: boolean | null } = {
    usage: null,
    quota: null,
    persisted: null,
  };
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      out.usage = est.usage ?? null;
      out.quota = est.quota ?? null;
    }
    if (navigator.storage?.persisted) {
      out.persisted = await navigator.storage.persisted();
    }
  } catch {
    // Ignore storage estimate errors in restricted WebViews
  }
  return out;
}

export async function requestPersistStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore
  }
  return false;
}

export function fmtBytes(n: number | null): string {
  if (n === null || n === undefined) return '?';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = n;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return (i === 0 ? val : val.toFixed(1)) + ' ' + units[i];
}

export function guessSubjectIdFromTitle(title: string, subjects: Subject[]): string | undefined {
  const lower = title.toLowerCase();
  for (const s of subjects) {
    if (lower.includes(s.name.toLowerCase())) return s.id;
  }
  if (/\b(phys|mechanics|optics|kinematics|thermodynamics|electric)\b/.test(lower)) return 'phy';
  if (/\b(chem|organic|inorganic|periodic|acid|mole)\b/.test(lower)) return 'che';
  if (/\b(math|algebra|calc|geom|trig|probab)\b/.test(lower)) return 'mat';
  if (/\b(bio|cell|botany|zoology|genetics|anatomy)\b/.test(lower)) return 'bio';
  if (/\b(eng|grammar|literature|prose|poetry)\b/.test(lower)) return 'eng';
  if (/\b(hin|hindi|vyakaran|sahitya)\b/.test(lower)) return 'hin';
  return undefined;
}

export async function seedStarterContentIfNeeded(): Promise<void> {
  const seeded = await dbGet<{ key: string; value: boolean }>('kv', 'seeded_v1');
  if (seeded?.value) return;

  const existingBooks = await dbAll<BookItem>('books');
  const existingCards = await dbAll<Flashcard>('flashcards');

  if (existingBooks.length === 0) {
    const starterStories: Array<{ book: BookItem; content: string }> = [
      {
        book: {
          id: 'story-crow-pitcher',
          kind: 'story',
          title: 'The Thirsty Crow & Problem Solving',
          author: 'Aesop (Offline Edition)',
          format: 'txt',
          totalPages: 1,
          lastPage: 1,
          size: 840,
          addedAt: Date.now(),
          extractedText:
            'In a spell of dry weather, a thirsty crow found a pitcher with a little water at the bottom. Unable to reach it with his beak, he dropped small pebbles one by one into the pitcher until the water rose to the rim. Little by little does the trick: patience and observation solve hard problems.',
        },
        content:
          'In a spell of dry weather, when the birds could find very little to drink, a thirsty crow found a pitcher with a little water in it.\n\nThe pitcher was high and had a narrow neck, and no matter how he tried, the crow could not reach the water. He felt as if he must die of thirst.\n\nThen an idea came to him. Picking up some small pebbles, he dropped them into the pitcher one by one. With each pebble, the water rose a little higher until at last it was near enough so he could drink.\n\nReflection:\nNotice how the crow changed the volume displaced inside the pitcher—an early everyday demonstration of Archimedes’ principle: each pebble displaces an equal volume of water.',
      },
      {
        book: {
          id: 'guide-physics-motion',
          kind: 'textbook',
          subjectId: 'phy',
          title: 'Core Physics Laws & Motion Reference',
          author: 'Offline Study Pack',
          format: 'txt',
          totalPages: 1,
          lastPage: 1,
          size: 1320,
          addedAt: Date.now(),
          extractedText:
            'Newton First Law Inertia. Newton Second Law F = m a. Newton Third Law action reaction. Equations of motion v = u + a t, s = u t + 1/2 a t^2, v^2 = u^2 + 2 a s. Ohm Law V = I R. Kinetic energy KE = 1/2 m v^2. Potential energy PE = m g h.',
        },
        content:
          '1. Newton’s Laws of Motion\n- First Law (Inertia): An object stays at rest or in uniform motion unless acted on by a net external force.\n- Second Law: F = m × a (Force in Newtons = mass in kg × acceleration in m/s²).\n- Third Law: Every action has an equal and opposite reaction.\n\n2. Kinematics (Constant Acceleration)\n- v = u + a·t\n- s = u·t + ½·a·t²\n- v² = u² + 2·a·s\n\n3. Work, Energy & Power\n- Work W = F · d · cos(θ)\n- Kinetic Energy KE = ½ · m · v²\n- Gravitational Potential Energy PE = m · g · h (g ≈ 9.8 m/s²)\n- Power P = W / t (Watts)\n\n4. Electricity\n- Ohm’s Law: V = I · R\n- Electrical Power: P = V · I = I² · R',
      },
    ];

    for (const item of starterStories) {
      await dbPut('books', item.book);
      const rec: BlobRecord = {
        id: item.book.id,
        data: item.content,
        mimeType: 'text/plain',
      };
      await dbPut('blobs', rec);
    }
  }

  if (existingCards.length === 0) {
    const now = Date.now();
    const starterCards: Flashcard[] = [
      {
        id: 'fc-phy-1',
        subjectId: 'phy',
        front: "State Newton's Second Law of Motion and its formula.",
        back: 'The net force on an object equals its mass times acceleration: F = m × a (SI unit: Newton, N).',
        box: 1,
        nextReview: now,
        createdAt: now,
      },
      {
        id: 'fc-che-1',
        subjectId: 'che',
        front: 'What is Avogadro’s number (1 mole)?',
        back: '6.022 × 10²³ particles (atoms, molecules, or ions) per mole.',
        box: 1,
        nextReview: now,
        createdAt: now,
      },
      {
        id: 'fc-mat-1',
        subjectId: 'mat',
        front: 'Write the Quadratic Formula for ax² + bx + c = 0.',
        back: 'x = (-b ± √(b² - 4ac)) / (2a), where Δ = b² - 4ac is the discriminant.',
        box: 1,
        nextReview: now,
        createdAt: now,
      },
      {
        id: 'fc-bio-1',
        subjectId: 'bio',
        front: 'Write the balanced overall equation for photosynthesis.',
        back: '6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂ (occurs in chloroplasts).',
        box: 1,
        nextReview: now,
        createdAt: now,
      },
    ];
    for (const card of starterCards) {
      await dbPut('flashcards', card);
    }
  }

  await dbPut('kv', { key: 'seeded_v1', value: true });
}

export async function seedStarterPracticalsIfNeeded(): Promise<void> {
  const seeded = await dbGet<{ key: string; value: boolean }>('kv', 'seeded_practicals_v1');
  if (seeded?.value) return;

  const existing = await dbAll<PracticalRecord>('practicals');
  if (existing.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    const now = Date.now();
    const starters: PracticalRecord[] = [
      {
        id: 'prac-phy-ohm',
        subjectId: 'phy',
        experimentNumber: 1,
        title: "Verification of Ohm's Law (Resistance of Wire)",
        date: today,
        aim: 'To determine resistance per cm of a given wire by plotting a graph of potential difference (V) versus current (I).',
        apparatus: 'Battery eliminator, ammeter (0–3 A), voltmeter (0–3 V), rheostat, resistance wire, plug key, connecting wires.',
        theory: "According to Ohm's law, at constant temperature, the current I flowing through a metallic conductor is directly proportional to the potential difference V across its ends: V = I · R.",
        procedure: '1. Connect the ammeter in series and voltmeter in parallel across the resistance wire.\n2. Adjust the rheostat to record 5 sets of ammeter (I) and voltmeter (V) readings.\n3. Plot V vs I and compute R = ΔV / ΔI.',
        observationHeaders: ['S.No', 'Voltmeter V (V)', 'Ammeter I (A)', 'R = V/I (Ω)'],
        observationRows: [
          { cells: ['1', '0.50', '0.25', '2.00'] },
          { cells: ['2', '1.00', '0.50', '2.00'] },
          { cells: ['3', '1.50', '0.75', '2.00'] },
        ],
        calculations: 'Mean Resistance R = (2.00 + 2.00 + 2.00) / 3 = 2.00 Ω',
        result: 'The V–I graph is a straight line passing through the origin, verifying Ohm’s Law. Mean resistance R = 2.00 Ω.',
        precautions: '1. Keep connections tight and clean.\n2. Open the plug key when not taking readings to avoid heating the wire.',
        sketchStrokes: [],
        attachments: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prac-che-titration',
        subjectId: 'che',
        experimentNumber: 1,
        title: 'Volumetric Analysis: Oxalic Acid vs NaOH Titration',
        date: today,
        aim: 'To determine the molarity of given NaOH solution by titrating it against standard M/20 Oxalic Acid solution.',
        apparatus: 'Burette (50 mL), pipette (10 mL), conical flask, funnel, burette stand, phenolphthalein indicator, M/20 oxalic acid, NaOH solution.',
        theory: 'Neutralization reaction: H₂C₂O₄ + 2 NaOH → Na₂C₂O₄ + 2 H₂O. Using n₁M₁V₁ = n₂M₂V₂ with phenolphthalein indicator (colourless to pale pink endpoint).',
        procedure: '1. Rinse and fill the burette with NaOH solution.\n2. Pipette 10 mL of M/20 oxalic acid into a clean conical flask and add 2 drops of phenolphthalein.\n3. Titrate until a permanent faint pink colour appears and note concordant readings.',
        observationHeaders: ['S.No', 'Initial Burette (mL)', 'Final Burette (mL)', 'Volume Used (mL)'],
        observationRows: [
          { cells: ['1', '0.0', '10.2', '10.2'] },
          { cells: ['2', '10.2', '20.2', '10.0'] },
          { cells: ['3', '20.2', '30.2', '10.0'] },
        ],
        calculations: 'Concordant volume V₂ = 10.0 mL. Using 2 · M₁V₁ = 1 · M₂V₂ ⇒ M₂ = (2 × 0.05 × 10) / 10 = 0.10 M.',
        result: 'The molarity of the given NaOH solution is 0.10 mol/L.',
        precautions: '1. Read lower meniscus of colourless solutions at eye level.\n2. Swirl the flask continuously near the end point.',
        sketchStrokes: [],
        attachments: [],
        createdAt: now,
        updatedAt: now,
      },
    ];
    for (const rec of starters) {
      await dbPut('practicals', rec);
    }
  }
  await dbPut('kv', { key: 'seeded_practicals_v1', value: true });
}

export interface FullBackupPayload {
  version: number;
  exportedAt: string;
  settings: AppSettings;
  pages: NotebookPage[];
  flashcards: Flashcard[];
  logs: StudyLog[];
  books: BookItem[];
  practicals?: PracticalRecord[];
  timetable?: TimetableSlot[];
  textBlobs: Array<{ id: string; data: string; mimeType: string }>;
}

export async function exportFullBackup(): Promise<FullBackupPayload> {
  const settings = await loadSettings();
  const pages = await dbAll<NotebookPage>('pages');
  const flashcards = await dbAll<Flashcard>('flashcards');
  const logs = await dbAll<StudyLog>('logs');
  const books = await dbAll<BookItem>('books');
  const practicals = await dbAll<PracticalRecord>('practicals');
  const timetable = await loadTimetable();
  const blobs = await dbAll<BlobRecord>('blobs');

  const textBlobs = blobs
    .filter((b) => typeof b.data === 'string')
    .map((b) => ({ id: b.id, data: b.data as string, mimeType: b.mimeType }));

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings,
    pages,
    flashcards,
    logs,
    books: books.filter((b) => b.format === 'txt'),
    practicals,
    timetable,
    textBlobs,
  };
}

export async function importFullBackup(payload: FullBackupPayload): Promise<void> {
  if (!payload || typeof payload !== 'object' || !payload.settings) {
    throw new Error('Invalid backup file format.');
  }
  await saveSettings(payload.settings);
  for (const p of payload.pages || []) await dbPut('pages', p);
  for (const f of payload.flashcards || []) await dbPut('flashcards', f);
  for (const l of payload.logs || []) await dbPut('logs', l);
  for (const b of payload.books || []) await dbPut('books', b);
  for (const pr of payload.practicals || []) await dbPut('practicals', pr);
  if (Array.isArray(payload.timetable)) await saveTimetable(payload.timetable);
  for (const tb of payload.textBlobs || []) await dbPut('blobs', tb);
}
