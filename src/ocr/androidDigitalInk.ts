import type { Stroke } from '../types';

interface NativeInkBridge {
  saveBase64File?: (filename: string, base64Data: string, mimeType: string) => boolean;
  isDigitalInkSupported?: () => boolean;
  isDigitalInkModelDownloaded?: (langTag: string, callbackId: string) => void;
  downloadDigitalInkModel?: (langTag: string, callbackId: string) => void;
  deleteDigitalInkModel?: (langTag: string, callbackId: string) => void;
  recognizeDigitalInk?: (
    strokesJson: string,
    writingWidth: number,
    writingHeight: number,
    langTag: string,
    callbackId: string
  ) => void;
}

interface NativeInkPayload {
  ok?: boolean;
  downloaded?: boolean;
  needsDownload?: boolean;
  text?: string;
  candidates?: string[];
  error?: string;
}

declare global {
  interface Window {
    AndroidNativeBridge?: NativeInkBridge;
    __slateNativeInkCallback?: (callbackId: string, rawJson: string) => void;
  }
}

const pendingCallbacks = new Map<string, (payload: NativeInkPayload) => void>();
let callbackSeq = 0;

function ensureGlobalDispatcher() {
  if (typeof window === 'undefined') return;
  if (!window.__slateNativeInkCallback) {
    window.__slateNativeInkCallback = (callbackId: string, rawJson: string) => {
      const resolver = pendingCallbacks.get(callbackId);
      if (!resolver) return;
      pendingCallbacks.delete(callbackId);
      try {
        resolver(JSON.parse(rawJson) as NativeInkPayload);
      } catch {
        resolver({ ok: false, error: 'Malformed native OCR response' });
      }
    };
  }
}

function invokeNativeAsync(
  invoker: (callbackId: string) => void,
  timeoutMs = 20000
): Promise<NativeInkPayload> {
  ensureGlobalDispatcher();
  return new Promise((resolve) => {
    const id = `ink_${Date.now()}_${++callbackSeq}`;
    const timer = window.setTimeout(() => {
      pendingCallbacks.delete(id);
      resolve({ ok: false, error: 'Native Android ink request timed out' });
    }, timeoutMs);

    pendingCallbacks.set(id, (payload) => {
      window.clearTimeout(timer);
      resolve(payload);
    });

    try {
      invoker(id);
    } catch (err) {
      window.clearTimeout(timer);
      pendingCallbacks.delete(id);
      resolve({
        ok: false,
        error: err instanceof Error ? err.message : 'Native bridge call failed',
      });
    }
  });
}

export function isAndroidDigitalInkAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = window.AndroidNativeBridge;
  if (!bridge || typeof bridge.isDigitalInkSupported !== 'function') return false;
  try {
    return Boolean(bridge.isDigitalInkSupported());
  } catch {
    return false;
  }
}

export async function isAndroidInkDownloaded(langTag = 'en-US'): Promise<boolean> {
  if (!isAndroidDigitalInkAvailable()) return false;
  const bridge = window.AndroidNativeBridge!;
  if (typeof bridge.isDigitalInkModelDownloaded !== 'function') return false;
  const res = await invokeNativeAsync(
    (cbId) => bridge.isDigitalInkModelDownloaded!(langTag, cbId),
    8000
  );
  return Boolean(res.ok && res.downloaded);
}

export async function downloadAndroidInkModel(langTag = 'en-US'): Promise<{ ok: boolean; error?: string }> {
  if (!isAndroidDigitalInkAvailable()) {
    return { ok: false, error: 'Google ML Kit Digital Ink is only available inside the Android APK.' };
  }
  const bridge = window.AndroidNativeBridge!;
  if (typeof bridge.downloadDigitalInkModel !== 'function') {
    return { ok: false, error: 'Native download method unavailable.' };
  }
  const res = await invokeNativeAsync(
    (cbId) => bridge.downloadDigitalInkModel!(langTag, cbId),
    120000
  );
  return { ok: Boolean(res.ok && res.downloaded), error: res.error };
}

export async function deleteAndroidInkModel(langTag = 'en-US'): Promise<boolean> {
  if (!isAndroidDigitalInkAvailable()) return false;
  const bridge = window.AndroidNativeBridge!;
  if (typeof bridge.deleteDigitalInkModel !== 'function') return false;
  const res = await invokeNativeAsync(
    (cbId) => bridge.deleteDigitalInkModel!(langTag, cbId),
    10000
  );
  return Boolean(res.ok);
}

export async function recognizeWithAndroidDigitalInk(
  penStrokes: Stroke[],
  langTag = 'en-US'
): Promise<{ ok: boolean; text: string; candidates?: string[]; needsDownload?: boolean; error?: string }> {
  if (!isAndroidDigitalInkAvailable()) {
    return { ok: false, text: '', error: 'Android Digital Ink unavailable' };
  }
  const bridge = window.AndroidNativeBridge!;
  if (typeof bridge.recognizeDigitalInk !== 'function' || penStrokes.length === 0) {
    return { ok: false, text: '', error: 'No strokes or native recognizer missing' };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  // Synthesize smooth, strictly increasing timestamps for stroke-direction accuracy
  let tCursor = 1000;
  const serializedStrokes: Array<Array<{ x: number; y: number; t: number }>> = [];

  for (const s of penStrokes) {
    if (!s.points || s.points.length === 0) continue;
    const pts: Array<{ x: number; y: number; t: number }> = [];
    for (const p of s.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
      pts.push({
        x: Math.round(p.x * 100) / 100,
        y: Math.round(p.y * 100) / 100,
        t: tCursor,
      });
      tCursor += 8;
    }
    if (pts.length > 0) {
      serializedStrokes.push(pts);
      tCursor += 110;
    }
  }

  if (serializedStrokes.length === 0) {
    return { ok: true, text: '' };
  }

  const writingW = Number.isFinite(minX) ? Math.max(400, maxX - minX + 80) : 1400;
  const writingH = Number.isFinite(minY) ? Math.max(200, maxY - minY + 80) : 1000;

  const res = await invokeNativeAsync(
    (cbId) =>
      bridge.recognizeDigitalInk!(
        JSON.stringify(serializedStrokes),
        writingW,
        writingH,
        langTag,
        cbId
      ),
    15000
  );

  return {
    ok: Boolean(res.ok),
    text: (res.text || '').trim(),
    candidates: res.candidates,
    needsDownload: res.needsDownload,
    error: res.error,
  };
}
