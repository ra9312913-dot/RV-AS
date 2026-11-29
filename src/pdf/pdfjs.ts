import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

// Point PDF.js legacy engine at the Chrome 61-compatible offline worker
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export { pdfjsLib };
export type PDFDocumentProxy = pdfjsLib.PDFDocumentProxy;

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
 * Reliably detects whether a picked File is a PDF via extension, MIME type, or "%PDF-" magic bytes.
 * Needed on Android WebView pickers where content:// URIs may omit ".pdf" or MIME metadata.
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
    const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    // Look for "%PDF-" within the first 16 bytes
    for (let i = 0; i <= head.length - 5; i++) {
      if (
        head[i] === 0x25 &&
        head[i + 1] === 0x50 &&
        head[i + 2] === 0x44 &&
        head[i + 3] === 0x46 &&
        head[i + 4] === 0x2d
      ) {
        return true;
      }
    }
  } catch {
    // Ignore header inspection failure
  }
  return false;
}

export async function loadPdfDocument(raw: ArrayBuffer | Uint8Array): Promise<PDFDocumentProxy> {
  const bytes = toPdfBytes(raw);
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('PDF file data is empty or unreadable.');
  }
  const loadingTask = pdfjsLib.getDocument({
    data: bytes,
  });
  return await loadingTask.promise;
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
