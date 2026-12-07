// 3 GB RAM Android 8.1 Tablet Memory & Render Guardrails

export const MAX_OFFLINE_IMPORT_BYTES = 32 * 1024 * 1024; // 32 MB binary cap keeps Base64 + PDF heap under ceiling
export const MAX_EXTRACTED_TEXT_CHARS = 120_000;

export function isLowRamDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4) {
    return true;
  }
  if (/Android\s+(8|9|10)\b/i.test(nav.userAgent || '')) {
    return true;
  }
  const perf = performance as Performance & { memory?: { jsHeapSizeLimit?: number } };
  if (perf?.memory?.jsHeapSizeLimit && perf.memory.jsHeapSizeLimit < 750_000_000) {
    return true;
  }
  return false;
}

export function getSafeDpr(desktopCap = 1.6): number {
  if (typeof window === 'undefined') return 1;
  const raw = Math.max(1, window.devicePixelRatio || 1);
  const cap = isLowRamDevice() ? Math.min(1.25, desktopCap) : desktopCap;
  return Math.min(raw, cap);
}

export function getSafePdfIndexLimit(byteLength: number): number {
  if (byteLength > 12 * 1024 * 1024) return 100;
  if (isLowRamDevice()) return 140;
  return 180;
}

export function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
    return bytes.buffer as ArrayBuffer;
  }
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}
