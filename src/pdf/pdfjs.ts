import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';
import type { PDFDocumentProxy } from 'pdfjs-dist/types/src/display/api';

// Point PDF.js legacy ES5 engine at the Chrome 61-compatible offline classic worker
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';

export { pdfjsLib };
export type { PDFDocumentProxy };

/**
 * Reads any browser/WebView File into a Uint8Array with FileReader fallback for older WebViews.
 */
export async function readFileAsBytes(file: File): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') {
    try {
      const buf = await file.arrayBuffer();
      if (buf && buf.byteLength > 0) {
        return new Uint8Array(buf);
      }
    } catch {
      // Fallback to FileReader below
    }
  }
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file bytes'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('File read error'));
    reader.readAsArrayBuffer(file);
  });
  return new Uint8Array(buffer);
}

/**
 * Reads a File as UTF-8 text with FileReader fallback for older WebViews.
 */
export async function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    try {
      return await file.text();
    } catch {
      // Fallback to FileReader below
    }
  }
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error || new Error('File text read error'));
    reader.readAsText(file);
  });
}

/**
 * Normalizes any stored binary PDF payload (ArrayBuffer, Uint8Array, ArrayBufferView, or numeric array)
 * into a fresh cloned Uint8Array so PDF.js never fails on cross-realm buffers or detached views.
 */
export function toPdfBytes(raw: unknown): Uint8Array | null {
  if (!raw) return null;
  if (raw instanceof Uint8Array) {
    return raw.slice(0);
  }
  if (raw instanceof ArrayBuffer) {
    return new Uint8Array(raw.slice(0));
  }
  if (ArrayBuffer.isView(raw)) {
    return new Uint8Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  }
  if (
    typeof raw === 'object' &&
    raw !== null &&
    'byteLength' in raw &&
    typeof (raw as { byteLength: unknown }).byteLength === 'number'
  ) {
    try {
      return new Uint8Array((raw as ArrayBuffer).slice(0));
    } catch {
      return null;
    }
  }
  if (Array.isArray(raw)) {
    return new Uint8Array(raw);
  }
  return null;
}

/**
 * Checks whether byte buffer begins with a valid "%PDF-" signature header.
 */
export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, 1024);
  for (let i = 0; i <= limit - 5; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Reliably detects whether a picked File is a PDF via extension, MIME type, or "%PDF-" magic bytes.
 */
export async function isPdfFile(file: File): Promise<boolean> {
  if (
    file.name.toLowerCase().endsWith('.pdf') ||
    file.type === 'application/pdf' ||
    file.type === 'application/x-pdf'
  ) {
    return true;
  }
  try {
    const headBytes = await readFileAsBytes(file.slice(0, 64) as File);
    return hasPdfMagicBytes(headBytes);
  } catch {
    return false;
  }
}

let workerScriptLoadedPromise: Promise<void> | null = null;

function ensureMainThreadWorkerScript(): Promise<void> {
  const win = window as Window & { pdfjsWorker?: unknown };
  if (win.pdfjsWorker) return Promise.resolve();
  if (workerScriptLoadedPromise) return workerScriptLoadedPromise;

  workerScriptLoadedPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/pdf.worker.min.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load offline PDF engine'));
    document.head.appendChild(script);
  });
  return workerScriptLoadedPromise;
}

export async function loadPdfDocument(raw: ArrayBuffer | Uint8Array): Promise<PDFDocumentProxy> {
  const bytes = toPdfBytes(raw);
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('PDF file data is empty or unreadable.');
  }

  try {
    const task = pdfjsLib.getDocument({
      data: bytes.slice(0),
      disableAutoFetch: true,
      disableStream: true,
    });
    return await task.promise;
  } catch (workerErr) {
    // Fallback for WebViews that restrict background Web Workers
    try {
      await ensureMainThreadWorkerScript();
      const fallbackTask = pdfjsLib.getDocument({
        data: bytes.slice(0),
        disableWorker: true,
        disableAutoFetch: true,
        disableStream: true,
      } as Parameters<typeof pdfjsLib.getDocument>[0] & { disableWorker: boolean });
      return await fallbackTask.promise;
    } catch {
      throw workerErr;
    }
  }
}

export async function extractPdfTextPages(
  doc: PDFDocumentProxy,
  maxPages = 250
): Promise<string[]> {
  const pageTexts: string[] = [];
  const count = Math.min(doc.numPages, maxPages);
  for (let p = 1; p <= count; p++) {
    try {
      const pg = await doc.getPage(p);
      const tc = await pg.getTextContent();
      const str = tc.items.map((it) => ('str' in it ? it.str : '')).join(' ');
      pageTexts.push(str);
    } catch {
      pageTexts.push('');
    }
  }
  return pageTexts;
}
