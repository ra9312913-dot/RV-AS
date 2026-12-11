import type {
  LitBook,
  LitLine,
  LitNote,
  LitPageImage,
  LitParagraph,
  LitText,
  LitUserWord,
  LitVocabEntry,
} from '../types/literature';
import { buildSampleLiteratureData } from '../literature/sampleBooks';

const LIT_DB_NAME = 'slate_literature_v1';
const LIT_DB_VERSION = 1;
const LIT_STORES = [
  'litKv',
  'litBooks',
  'litTexts',
  'litLines',
  'litParagraphs',
  'litVocab',
  'litUserWords',
  'litNotes',
  'litPageImages',
  'litAiCache',
] as const;

type LitStoreName = (typeof LIT_STORES)[number];

let litDbPromise: Promise<IDBDatabase> | null = null;
let litMemFallback = false;

const memStores: Record<LitStoreName, Map<string, unknown>> = {
  litKv: new Map(),
  litBooks: new Map(),
  litTexts: new Map(),
  litLines: new Map(),
  litParagraphs: new Map(),
  litVocab: new Map(),
  litUserWords: new Map(),
  litNotes: new Map(),
  litPageImages: new Map(),
  litAiCache: new Map(),
};

function getKeyField(store: LitStoreName): string {
  return store === 'litKv' || store === 'litAiCache' ? 'key' : 'id';
}

function openLitDB(): Promise<IDBDatabase> {
  if (litMemFallback) return Promise.reject(new Error('mem-fallback'));
  if (litDbPromise) return litDbPromise;
  litDbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      litMemFallback = true;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    try {
      const req = indexedDB.open(LIT_DB_NAME, LIT_DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        LIT_STORES.forEach((store) => {
          if (!db.objectStoreNames.contains(store)) {
            db.createObjectStore(store, { keyPath: getKeyField(store) });
          }
        });
      };
      req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
      req.onerror = () => {
        litMemFallback = true;
        reject(req.error || new Error('Literature DB open error'));
      };
      req.onblocked = () => {
        litMemFallback = true;
        reject(new Error('Literature DB blocked'));
      };
    } catch (err) {
      litMemFallback = true;
      reject(err);
    }
  });
  return litDbPromise;
}

async function runLitTx<T>(
  storeName: LitStoreName,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  try {
    const db = await openLitDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = fn(store);
      let result: T;
      req.onsuccess = () => {
        result = req.result;
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('Literature DB tx failed'));
      tx.onabort = () => reject(tx.error || new Error('Literature DB tx aborted'));
    });
  } catch {
    litMemFallback = true;
    throw new Error('mem-fallback');
  }
}

export async function litGet<T>(store: LitStoreName, key: string): Promise<T | undefined> {
  if (litMemFallback) return memStores[store].get(key) as T | undefined;
  try {
    return await runLitTx<T | undefined>(store, 'readonly', (s) => s.get(key));
  } catch {
    return memStores[store].get(key) as T | undefined;
  }
}

export async function litPut<T>(store: LitStoreName, value: T): Promise<void> {
  const rec = value as Record<string, unknown>;
  const k = String(rec[getKeyField(store)] || '');
  memStores[store].set(k, value);
  if (litMemFallback) return;
  try {
    await runLitTx(store, 'readwrite', (s) => s.put(value));
  } catch {
    // Kept in memory store
  }
}

export async function litDel(store: LitStoreName, key: string): Promise<void> {
  memStores[store].delete(key);
  if (litMemFallback) return;
  try {
    await runLitTx(store, 'readwrite', (s) => s.delete(key));
  } catch {
    // Ignored
  }
}

export async function litAll<T>(store: LitStoreName): Promise<T[]> {
  if (litMemFallback) return Array.from(memStores[store].values()) as T[];
  try {
    return await runLitTx<T[]>(store, 'readonly', (s) => s.getAll());
  } catch {
    return Array.from(memStores[store].values()) as T[];
  }
}

export async function seedLiteratureStarterDataIfNeeded(): Promise<void> {
  const seeded = await litGet<{ key: string; value: boolean }>('litKv', 'seeded_lit_v1');
  if (seeded?.value) return;

  const existing = await litAll<LitBook>('litBooks');
  if (existing.length === 0) {
    const sample = buildSampleLiteratureData();
    for (const b of sample.books) await litPut('litBooks', b);
    for (const t of sample.texts) await litPut('litTexts', t);
    for (const l of sample.lines) await litPut('litLines', l);
    for (const p of sample.paragraphs) await litPut('litParagraphs', p);
    for (const v of sample.vocab) await litPut('litVocab', v);
    for (const uw of sample.userWords) await litPut('litUserWords', uw);
  }
  await litPut('litKv', { key: 'seeded_lit_v1', value: true });
}

export async function loadAllLiteratureSnapshot(): Promise<{
  books: LitBook[];
  texts: LitText[];
  lines: LitLine[];
  paragraphs: LitParagraph[];
  vocab: LitVocabEntry[];
  userWords: LitUserWord[];
  notes: LitNote[];
}> {
  await seedLiteratureStarterDataIfNeeded();
  const [books, texts, lines, paragraphs, vocab, userWords, notes] = await Promise.all([
    litAll<LitBook>('litBooks'),
    litAll<LitText>('litTexts'),
    litAll<LitLine>('litLines'),
    litAll<LitParagraph>('litParagraphs'),
    litAll<LitVocabEntry>('litVocab'),
    litAll<LitUserWord>('litUserWords'),
    litAll<LitNote>('litNotes'),
  ]);

  return {
    books: books.sort((a, b) => b.addedAt - a.addedAt),
    texts: texts.sort((a, b) => a.pageStart - b.pageStart || a.createdAt - b.createdAt),
    lines: lines.sort((a, b) => a.idx - b.idx),
    paragraphs: paragraphs.sort((a, b) => a.idx - b.idx),
    vocab,
    userWords: userWords.sort((a, b) => a.nextReview - b.nextReview),
    notes: notes.sort((a, b) => b.updatedAt - a.updatedAt),
  };
}

export async function getBookPageImage(bookId: string, pageNum: number): Promise<string | null> {
  const rec = await litGet<LitPageImage>('litPageImages', `${bookId}_p${pageNum}`);
  return rec?.dataUrl || null;
}

export async function deleteLitTextCascade(textId: string): Promise<void> {
  const [lines, paras, vocab, notes] = await Promise.all([
    litAll<LitLine>('litLines'),
    litAll<LitParagraph>('litParagraphs'),
    litAll<LitVocabEntry>('litVocab'),
    litAll<LitNote>('litNotes'),
  ]);
  await Promise.all([
    litDel('litTexts', textId),
    ...lines.filter((l) => l.textId === textId).map((l) => litDel('litLines', l.id)),
    ...paras.filter((p) => p.textId === textId).map((p) => litDel('litParagraphs', p.id)),
    ...vocab.filter((v) => v.textId === textId).map((v) => litDel('litVocab', v.id)),
    ...notes.filter((n) => n.targetId.startsWith(textId)).map((n) => litDel('litNotes', n.id)),
  ]);
}

export async function deleteLitBookCascade(bookId: string): Promise<void> {
  const [texts, imgs] = await Promise.all([
    litAll<LitText>('litTexts'),
    litAll<LitPageImage>('litPageImages'),
  ]);
  for (const t of texts.filter((x) => x.bookId === bookId)) {
    await deleteLitTextCascade(t.id);
  }
  await Promise.all([
    litDel('litBooks', bookId),
    ...imgs.filter((im) => im.bookId === bookId).map((im) => litDel('litPageImages', im.id)),
  ]);
}

export async function loadAiCache<T>(hashKey: string): Promise<T | null> {
  const row = await litGet<{ key: string; value: T; savedAt: number }>('litAiCache', hashKey);
  return row ? row.value : null;
}

export async function saveAiCache<T>(hashKey: string, value: T): Promise<void> {
  await litPut('litAiCache', { key: hashKey, value, savedAt: Date.now() });
}
