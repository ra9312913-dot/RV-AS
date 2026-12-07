import * as ort from 'onnxruntime-web/wasm';
import type { Stroke } from '../types';

export interface OnnxOcrCatalogModel {
  id: string;
  name: string;
  sizeLabel: string;
  ramReq: string;
  sourceRepo: string;
  modelUrl: string;
  dictUrl?: string;
  defaultCharset?: string[];
  inputHeight: number;
  channels: 1 | 3;
  blankIndex: 'first' | 'last';
  spaceAtEnd: boolean;
  timeMajor: boolean;
  mean: number;
  std: number;
  maxWidth: number;
}

export interface StoredOnnxOcrModel {
  id: string;
  name: string;
  sizeBytes: number;
  bytes: ArrayBuffer;
  charset: string[];
  inputHeight: number;
  channels: 1 | 3;
  blankIndex: 'first' | 'last';
  spaceAtEnd: boolean;
  timeMajor: boolean;
  mean: number;
  std: number;
  maxWidth: number;
  updatedAt: number;
}

const CRNN_EN_36_CHARSET = '0123456789abcdefghijklmnopqrstuvwxyz'.split('');

export const ONNX_OCR_CATALOG: OnnxOcrCatalogModel[] = [
  {
    id: 'ppocr-v5-en',
    name: 'PaddleOCR v5 English (Neural CTC)',
    sizeLabel: '7.5 MB',
    ramReq: '95 MB RAM (3 GB Safe)',
    sourceRepo: 'monkt/paddleocr-onnx',
    modelUrl:
      'https://huggingface.co/monkt/paddleocr-onnx/resolve/main/languages/english/rec.onnx',
    dictUrl:
      'https://huggingface.co/monkt/paddleocr-onnx/resolve/main/languages/english/dict.txt',
    inputHeight: 48,
    channels: 3,
    blankIndex: 'first',
    spaceAtEnd: true,
    timeMajor: false,
    mean: 127.5,
    std: 127.5,
    maxWidth: 640,
  },
  {
    id: 'crnn-en-int8',
    name: 'OpenCV CRNN English INT8',
    sizeLabel: '16.4 MB',
    ramReq: '110 MB RAM (3 GB Safe)',
    sourceRepo: 'opencv/text_recognition_crnn',
    modelUrl:
      'https://huggingface.co/opencv/text_recognition_crnn/resolve/main/text_recognition_CRNN_EN_2022oct_int8.onnx',
    defaultCharset: CRNN_EN_36_CHARSET,
    inputHeight: 32,
    channels: 1,
    blankIndex: 'first',
    spaceAtEnd: false,
    timeMajor: true,
    mean: 127.5,
    std: 127.5,
    maxWidth: 320,
  },
];

const IDB_NAME = 'slate_onnx_ocr_v1';
const IDB_STORE = 'models';
const ACTIVE_KEY = 'active_onnx_ocr_id_v1';

let memoryModels = new Map<string, StoredOnnxOcrModel>();
let cachedSessionId: string | null = null;
let cachedSession: ort.InferenceSession | null = null;
let ortConfigured = false;

function configureOrt() {
  if (ortConfigured) return;
  ort.env.wasm.wasmPaths = '/ort/';
  // Single-threaded WASM works reliably without SharedArrayBuffer/COOP headers and halves RAM on 3 GB tablets
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.simd = true;
  ortConfigured = true;
}

function openOnnxDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open ONNX OCR DB'));
  });
}

async function idbGetAllModels(): Promise<StoredOnnxOcrModel[]> {
  try {
    const db = await openOnnxDb();
    return await new Promise<StoredOnnxOcrModel[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve((req.result as StoredOnnxOcrModel[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return Array.from(memoryModels.values());
  }
}

async function idbPutModel(model: StoredOnnxOcrModel): Promise<void> {
  memoryModels.set(model.id, model);
  try {
    const db = await openOnnxDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(model);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Keep in-memory fallback when storage is restricted
  }
}

async function idbDeleteModel(id: string): Promise<void> {
  memoryModels.delete(id);
  try {
    const db = await openOnnxDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function getActiveOnnxModelId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

export function setActiveOnnxModelId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // Ignore
  }
}

export async function listStoredOnnxModels(): Promise<
  Array<Omit<StoredOnnxOcrModel, 'bytes'>>
> {
  const all = await idbGetAllModels();
  return all.map(({ bytes: _b, ...meta }) => meta);
}

export async function getActiveStoredOnnxModel(): Promise<StoredOnnxOcrModel | null> {
  const all = await idbGetAllModels();
  if (all.length === 0) return null;
  const activeId = getActiveOnnxModelId();
  if (activeId) {
    const found = all.find((m) => m.id === activeId);
    if (found) return found;
  }
  return all[0];
}

export async function downloadCatalogOnnxModel(
  spec: OnnxOcrCatalogModel,
  onProgress?: (pct: number) => void
): Promise<StoredOnnxOcrModel> {
  onProgress?.(5);
  const modelRes = await fetch(spec.modelUrl);
  if (!modelRes.ok) {
    throw new Error(`Failed to download ${spec.name} (${modelRes.status})`);
  }

  let bytes: ArrayBuffer;
  const total = Number(modelRes.headers.get('content-length') || 0);
  if (modelRes.body && total > 0) {
    const reader = modelRes.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loaded += value.byteLength;
        onProgress?.(Math.min(92, Math.max(8, Math.round((loaded / total) * 90))));
      }
    }
    const merged = new Uint8Array(loaded);
    let off = 0;
    for (const c of chunks) {
      merged.set(c, off);
      off += c.byteLength;
    }
    bytes = merged.buffer;
  } else {
    bytes = await modelRes.arrayBuffer();
  }

  let charset = spec.defaultCharset ? [...spec.defaultCharset] : [];
  if (spec.dictUrl) {
    const dictRes = await fetch(spec.dictUrl);
    if (!dictRes.ok) {
      throw new Error(`Failed to download dictionary (${dictRes.status})`);
    }
    const text = await dictRes.text();
    charset = text
      .replace(/\r/g, '')
      .split('\n')
      .filter((line) => line.length > 0);
  }

  onProgress?.(96);

  // Verify the downloaded ONNX model initializes cleanly on this device before saving
  configureOrt();
  const testSession = await ort.InferenceSession.create(new Uint8Array(bytes), {
    executionProviders: ['wasm'],
  });
  await testSession.release();

  const stored: StoredOnnxOcrModel = {
    id: spec.id,
    name: spec.name,
    sizeBytes: bytes.byteLength,
    bytes,
    charset,
    inputHeight: spec.inputHeight,
    channels: spec.channels,
    blankIndex: spec.blankIndex,
    spaceAtEnd: spec.spaceAtEnd,
    timeMajor: spec.timeMajor,
    mean: spec.mean,
    std: spec.std,
    maxWidth: spec.maxWidth,
    updatedAt: Date.now(),
  };

  await idbPutModel(stored);
  setActiveOnnxModelId(stored.id);
  await releaseOnnxSession();
  onProgress?.(100);
  return stored;
}

export async function importCustomOnnxModel(params: {
  name: string;
  onnxBytes: ArrayBuffer;
  charsetText?: string;
}): Promise<StoredOnnxOcrModel> {
  configureOrt();
  const session = await ort.InferenceSession.create(new Uint8Array(params.onnxBytes), {
    executionProviders: ['wasm'],
  });

  let channels: 1 | 3 = 3;
  let inputHeight = 48;
  let timeMajor = false;

  try {
    const inName = session.inputNames[0];
    const inMeta = (session.inputMetadata as unknown as Record<string, { dimensions?: Array<number | string> }>)[inName];
    const dims = inMeta?.dimensions || [];
    if (dims.length === 4) {
      if (typeof dims[1] === 'number' && (dims[1] === 1 || dims[1] === 3)) {
        channels = dims[1];
      }
      if (typeof dims[2] === 'number' && dims[2] >= 16 && dims[2] <= 128) {
        inputHeight = dims[2];
      }
    }
    const outName = session.outputNames[0];
    const outMeta = (session.outputMetadata as unknown as Record<string, { dimensions?: Array<number | string> }>)[outName];
    const oDims = outMeta?.dimensions || [];
    if (oDims.length === 3 && oDims[1] === 1) {
      timeMajor = true;
    }
  } catch {
    // Fallback to safe defaults if metadata is fully dynamic
  }

  await session.release();

  const rawCharset = (params.charsetText || '').replace(/\r/g, '');
  let charset: string[];
  if (rawCharset.includes('\n')) {
    charset = rawCharset.split('\n').filter((line) => line.length > 0);
  } else if (rawCharset.trim().length > 0) {
    charset = rawCharset.trim().split('');
  } else {
    charset = CRNN_EN_36_CHARSET;
  }

  const stored: StoredOnnxOcrModel = {
    id: `custom-${Date.now().toString(36)}`,
    name: params.name.replace(/\.onnx$/i, '') || 'Custom ONNX OCR',
    sizeBytes: params.onnxBytes.byteLength,
    bytes: params.onnxBytes,
    charset,
    inputHeight,
    channels,
    blankIndex: 'first',
    spaceAtEnd: charset.length > 90,
    timeMajor,
    mean: 127.5,
    std: 127.5,
    maxWidth: 640,
    updatedAt: Date.now(),
  };

  await idbPutModel(stored);
  setActiveOnnxModelId(stored.id);
  await releaseOnnxSession();
  return stored;
}

export async function deleteStoredOnnxModel(id: string): Promise<void> {
  if (cachedSessionId === id) {
    await releaseOnnxSession();
  }
  await idbDeleteModel(id);
  if (getActiveOnnxModelId() === id) {
    const remaining = await listStoredOnnxModels();
    setActiveOnnxModelId(remaining[0]?.id || null);
  }
}

export async function releaseOnnxSession(): Promise<void> {
  if (cachedSession) {
    try {
      await cachedSession.release();
    } catch {
      // Ignore
    }
    cachedSession = null;
    cachedSessionId = null;
  }
}

async function getSessionForModel(model: StoredOnnxOcrModel): Promise<ort.InferenceSession> {
  if (cachedSession && cachedSessionId === model.id) {
    return cachedSession;
  }
  await releaseOnnxSession();
  configureOrt();
  const session = await ort.InferenceSession.create(new Uint8Array(model.bytes), {
    executionProviders: ['wasm'],
  });
  cachedSession = session;
  cachedSessionId = model.id;
  return session;
}

export function decodeCtcLogits(
  logits: Float32Array,
  seqLen: number,
  numClasses: number,
  charset: string[],
  blankIndex: 'first' | 'last',
  spaceAtEnd: boolean,
  strideBatch = 1,
  timeMajor = false
): { text: string; confidence: number } {
  const blankId = blankIndex === 'first' ? 0 : numClasses - 1;
  let prevId = -1;
  let out = '';
  let confSum = 0;
  let charCount = 0;

  for (let t = 0; t < seqLen; t++) {
    const baseOffset = timeMajor ? t * strideBatch * numClasses : t * numClasses;
    let bestId = 0;
    let bestVal = -Infinity;
    let secondVal = -Infinity;

    for (let c = 0; c < numClasses; c++) {
      const v = logits[baseOffset + c];
      if (v > bestVal) {
        secondVal = bestVal;
        bestVal = v;
        bestId = c;
      } else if (v > secondVal) {
        secondVal = v;
      }
    }

    if (bestId !== blankId && bestId !== prevId) {
      const charIdx = blankIndex === 'first' ? bestId - 1 : bestId;
      if (charIdx >= 0 && charIdx < charset.length) {
        out += charset[charIdx];
      } else if (spaceAtEnd && charIdx === charset.length) {
        out += ' ';
      }
      const margin = Number.isFinite(secondVal) ? Math.max(0, Math.min(1, 0.65 + (bestVal - secondVal) * 0.08)) : 0.8;
      confSum += margin;
      charCount++;
    }
    prevId = bestId;
  }

  return {
    text: out.replace(/\s{2,}/g, ' ').trim(),
    confidence: charCount > 0 ? confSum / charCount : 0,
  };
}

function canvasToOnnxTensor(
  canvas: HTMLCanvasElement,
  model: StoredOnnxOcrModel
): ort.Tensor {
  const targetH = model.inputHeight;
  const aspect = canvas.width / Math.max(1, canvas.height);
  const rawW = Math.max(targetH, Math.round(targetH * aspect));
  const paddedW = Math.min(model.maxWidth, Math.max(32, Math.ceil(rawW / 8) * 8));

  const scaled = document.createElement('canvas');
  scaled.width = paddedW;
  scaled.height = targetH;
  const ctx = scaled.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas unavailable for ONNX preprocessing');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, paddedW, targetH);
  const drawW = Math.min(paddedW, rawW);
  ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, drawW, targetH);

  const img = ctx.getImageData(0, 0, paddedW, targetH).data;
  const planeSize = targetH * paddedW;

  if (model.channels === 1) {
    const buf = new Float32Array(planeSize);
    for (let i = 0; i < planeSize; i++) {
      const r = img[i * 4];
      const g = img[i * 4 + 1];
      const b = img[i * 4 + 2];
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      buf[i] = (gray - model.mean) / model.std;
    }
    return new ort.Tensor('float32', buf, [1, 1, targetH, paddedW]);
  }

  const buf = new Float32Array(3 * planeSize);
  for (let i = 0; i < planeSize; i++) {
    const r = img[i * 4];
    const g = img[i * 4 + 1];
    const b = img[i * 4 + 2];
    buf[i] = (r - model.mean) / model.std;
    buf[planeSize + i] = (g - model.mean) / model.std;
    buf[2 * planeSize + i] = (b - model.mean) / model.std;
  }
  return new ort.Tensor('float32', buf, [1, 3, targetH, paddedW]);
}

async function runOnnxOnLineCanvas(
  canvas: HTMLCanvasElement,
  model: StoredOnnxOcrModel
): Promise<{ text: string; confidence: number }> {
  const session = await getSessionForModel(model);
  const tensor = canvasToOnnxTensor(canvas, model);
  const outputs = await session.run({ [session.inputNames[0]]: tensor });
  const outTensor = outputs[session.outputNames[0]];
  const logits = outTensor.data as Float32Array;
  const dims = outTensor.dims;

  let seqLen = 1;
  let numClasses = model.charset.length + 1;
  let timeMajor = model.timeMajor;

  if (dims.length === 3) {
    if (dims[1] === 1 && dims[0] > 1) {
      timeMajor = true;
      seqLen = Number(dims[0]);
      numClasses = Number(dims[2]);
    } else {
      seqLen = Number(dims[1]);
      numClasses = Number(dims[2]);
    }
  } else if (dims.length === 2) {
    seqLen = Number(dims[0]);
    numClasses = Number(dims[1]);
  }

  return decodeCtcLogits(
    logits,
    seqLen,
    numClasses,
    model.charset,
    model.blankIndex,
    model.spaceAtEnd,
    1,
    timeMajor
  );
}

/**
 * Groups clean pen strokes into horizontal reading lines and runs the loaded
 * ONNX neural CTC model strip-by-strip to keep peak RAM safe on 3 GB tablets.
 */
export async function recognizeStrokesWithOnnx(
  penStrokes: Stroke[]
): Promise<{ ok: boolean; text: string; modelName?: string; error?: string }> {
  if (typeof document === 'undefined' || penStrokes.length === 0) {
    return { ok: false, text: '' };
  }
  const model = await getActiveStoredOnnxModel();
  if (!model) {
    return { ok: false, text: '', error: 'No ONNX OCR model downloaded or imported' };
  }

  interface StrokeBox {
    stroke: Stroke;
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    h: number;
    cy: number;
  }

  const boxes: StrokeBox[] = [];
  for (const s of penStrokes) {
    if (!s.points || s.points.length === 0) continue;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    if (Number.isFinite(minX)) {
      boxes.push({
        stroke: s,
        minX,
        minY,
        maxX,
        maxY,
        h: Math.max(2, maxY - minY),
        cy: (minY + maxY) / 2,
      });
    }
  }
  if (boxes.length === 0) return { ok: true, text: '', modelName: model.name };

  const hs = boxes.map((b) => b.h).filter((h) => h >= 8).sort((a, b) => a - b);
  const typH = Math.max(18, hs.length > 0 ? hs[Math.floor(hs.length * 0.55)] : 30);

  boxes.sort((a, b) => a.minX - b.minX);
  interface Line {
    items: StrokeBox[];
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    cy: number;
  }
  const lines: Line[] = [];

  for (const b of boxes) {
    let best: Line | null = null;
    let bestDist = Infinity;
    for (const ln of lines) {
      const overlapY = Math.min(ln.maxY, b.maxY) - Math.max(ln.minY, b.minY);
      const d = Math.abs(b.cy - ln.cy);
      if ((overlapY > 0 || d < Math.max(typH, ln.maxY - ln.minY) * 0.72) && d < bestDist) {
        bestDist = d;
        best = ln;
      }
    }
    if (best) {
      best.items.push(b);
      best.minX = Math.min(best.minX, b.minX);
      best.minY = Math.min(best.minY, b.minY);
      best.maxX = Math.max(best.maxX, b.maxX);
      best.maxY = Math.max(best.maxY, b.maxY);
      best.cy = (best.minY + best.maxY) / 2;
    } else {
      lines.push({
        items: [b],
        minX: b.minX,
        minY: b.minY,
        maxX: b.maxX,
        maxY: b.maxY,
        cy: b.cy,
      });
    }
  }

  lines.sort((a, b) => a.minY - b.minY);

  const lineOutputs: string[] = [];
  for (const ln of lines) {
    const pad = Math.max(16, Math.round(typH * 0.45));
    const lw = Math.max(40, Math.ceil(ln.maxX - ln.minX + pad * 2));
    const lh = Math.max(32, Math.ceil(ln.maxY - ln.minY + pad * 2));

    const canvas = document.createElement('canvas');
    canvas.width = lw;
    canvas.height = lh;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, lw, lh);
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#000000';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Thick, crisp stroke scaled to line height so CNN convolutions pick up thin stylus ink cleanly
    ctx.lineWidth = Math.max(3, Math.min(8, Math.round((ln.maxY - ln.minY) * 0.085)));

    for (const item of ln.items) {
      const pts = item.stroke.points;
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x - ln.minX + pad, pts[0].y - ln.minY + pad, ctx.lineWidth * 0.6, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(pts[0].x - ln.minX + pad, pts[0].y - ln.minY + pad);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x - ln.minX + pad, pts[i].y - ln.minY + pad);
      }
      ctx.stroke();
    }

    const res = await runOnnxOnLineCanvas(canvas, model);
    if (res.text) lineOutputs.push(res.text);
  }

  return {
    ok: true,
    text: lineOutputs.join('\n'),
    modelName: model.name,
  };
}

export async function recognizeImageDataWithOnnx(
  imgData: ImageData
): Promise<{ ok: boolean; text: string; confidence: number; modelName?: string }> {
  if (typeof document === 'undefined') {
    return { ok: false, text: '', confidence: 0 };
  }
  const model = await getActiveStoredOnnxModel();
  if (!model) {
    return { ok: false, text: '', confidence: 0 };
  }

  const canvas = document.createElement('canvas');
  canvas.width = imgData.width;
  canvas.height = imgData.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false, text: '', confidence: 0 };
  ctx.putImageData(imgData, 0, 0);

  const res = await runOnnxOnLineCanvas(canvas, model);
  return {
    ok: res.text.length > 0,
    text: res.text,
    confidence: res.confidence,
    modelName: model.name,
  };
}
