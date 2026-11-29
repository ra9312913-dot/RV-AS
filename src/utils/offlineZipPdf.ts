import type { Flashcard, NotebookPage, Subject } from '../types';
import { dbAll, exportFullBackup } from '../db/studyDb';
import { recognizeStrokesOffline } from '../ocr/handwritingOcr';
import { renderNotebookPageToCanvas } from './canvasRender';

export interface ZipEntry {
  path: string;
  data: Uint8Array;
  modifiedAt?: Date;
}

interface PdfPageImage {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  ptWidth: number;
  ptHeight: number;
}

const utf8Encoder = new TextEncoder();

// Standard IEEE 802.3 CRC-32 table
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toDosTimeDate(d: Date): { time: number; date: number } {
  const year = Math.max(1980, d.getFullYear());
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const hours = d.getHours();
  const mins = d.getMinutes();
  const secs = Math.floor(d.getSeconds() / 2);
  return {
    time: ((hours & 0x1f) << 11) | ((mins & 0x3f) << 5) | (secs & 0x1f),
    date: (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f),
  };
}

// Builds a standard PKZIP (Store mode, UTF-8 filenames) archive in pure TypeScript
export function buildZipArchive(entries: ZipEntry[]): Uint8Array {
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = utf8Encoder.encode(entry.path.replace(/^\/+/, ''));
    const data = entry.data;
    const crc = crc32(data);
    const { time, date } = toDosTimeDate(entry.modifiedAt || new Date());

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed: 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: 0 (store)
    lv.setUint16(10, time, true);
    lv.setUint16(12, date, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra field length
    lfh.set(nameBytes, 30);

    localChunks.push(lfh, data);

    // Central Directory Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // compression: store
    cv.setUint16(12, time, true);
    cv.setUint16(14, date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    centralChunks.push(cdh);
    offset += lfh.length + data.length;
  }

  let cdSize = 0;
  for (const c of centralChunks) cdSize += c.length;

  // End of Central Directory (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const chunk of localChunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  for (const chunk of centralChunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  out.set(eocd, pos);
  return out;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality = 0.9): Uint8Array {
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Builds a byte-accurate PDF 1.4 document from rendered JPEG page images
export function buildPdfFromImages(pages: PdfPageImage[]): Uint8Array {
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // obj 0 is free
  let cursor = 0;

  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    cursor += b.length;
  };
  const pushAscii = (s: string) => {
    pushBytes(utf8Encoder.encode(s));
  };

  // PDF header with binary bytes comment
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // For page i (0-based):
  //   pageObj = 3 + i * 3
  //   contentObj = 4 + i * 3
  //   imgObj = 5 + i * 3
  const pageObjIds = pages.map((_, i) => 3 + i * 3);

  // Obj 1: Catalog
  offsets[1] = cursor;
  pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets[2] = cursor;
  pushAscii(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );

  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i];
    const pageId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const imgId = 5 + i * 3;

    const contentStream = `q\n${pg.ptWidth.toFixed(2)} 0 0 ${pg.ptHeight.toFixed(2)} 0 0 cm\n/Im1 Do\nQ\n`;
    const contentBytes = utf8Encoder.encode(contentStream);

    // Page object
    offsets[pageId] = cursor;
    pushAscii(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pg.ptWidth.toFixed(2)} ${pg.ptHeight.toFixed(
        2
      )}] /Resources << /XObject << /Im1 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );

    // Content stream object
    offsets[contentId] = cursor;
    pushAscii(`${contentId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushAscii('\nendstream\nendobj\n');

    // Image XObject (DCTDecode JPEG)
    offsets[imgId] = cursor;
    pushAscii(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.widthPx} /Height ${pg.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(pg.jpegBytes);
    pushAscii('\nendstream\nendobj\n');
  }

  const totalObjs = 2 + pages.length * 3 + 1;
  const xrefStart = cursor;
  pushAscii(`xref\n0 ${totalObjs}\n`);
  pushAscii('0000000000 65535 f \n');
  for (let id = 1; id < totalObjs; id++) {
    pushAscii(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushAscii(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const finalPdf = new Uint8Array(cursor);
  let pos = 0;
  for (const ch of chunks) {
    finalPdf.set(ch, pos);
    pos += ch.length;
  }
  return finalPdf;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];
  for (const p of paragraphs) {
    if (!p.trim()) {
      lines.push('');
      continue;
    }
    const words = p.split(/\s+/);
    let curr = '';
    for (const w of words) {
      const candidate = curr ? `${curr} ${w}` : w;
      if (ctx.measureText(candidate).width <= maxWidth) {
        curr = candidate;
      } else {
        if (curr) lines.push(curr);
        curr = w;
      }
    }
    if (curr) lines.push(curr);
  }
  return lines;
}

function renderNotesTextPage(
  subjectName: string,
  pageTitle: string,
  typedNote: string,
  ocrText: string
): PdfPageImage[] {
  const w = 1400;
  const h = 1072;
  const outPages: PdfPageImage[] = [];

  const blocks: Array<{ heading: string; body: string }> = [];
  if (typedNote.trim()) blocks.push({ heading: 'Typed Notes', body: typedNote.trim() });
  if (ocrText.trim()) blocks.push({ heading: 'Recognized Handwriting (Offline OCR)', body: ocrText.trim() });
  if (blocks.length === 0) return outPages;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const drawHeader = (cont = false) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d2b3a';
    ctx.fillRect(0, 0, w, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 24px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${subjectName} — ${pageTitle} (${cont ? 'Text & OCR Continued' : 'Typed Notes & OCR'})`,
      32,
      36
    );
  };

  drawHeader(false);
  let y = 112;
  const maxW = w - 96;

  for (const blk of blocks) {
    if (y > h - 120) {
      outPages.push({
        jpegBytes: canvasToJpegBytes(canvas, 0.9),
        widthPx: w,
        heightPx: h,
        ptWidth: 792,
        ptHeight: Math.round((792 * h) / w),
      });
      drawHeader(true);
      y = 112;
    }

    ctx.fillStyle = '#2b6c8f';
    ctx.font = '700 22px sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(blk.heading, 48, y);
    y += 38;

    ctx.font = '400 21px sans-serif';
    ctx.fillStyle = '#1d2b3a';
    const wrapped = wrapTextLines(ctx, blk.body, maxW);
    for (const line of wrapped) {
      if (y > h - 64) {
        outPages.push({
          jpegBytes: canvasToJpegBytes(canvas, 0.9),
          widthPx: w,
          heightPx: h,
          ptWidth: 792,
          ptHeight: Math.round((792 * h) / w),
        });
        drawHeader(true);
        y = 112;
        ctx.font = '400 21px sans-serif';
        ctx.fillStyle = '#1d2b3a';
      }
      ctx.fillText(line, 48, y);
      y += 31;
    }
    y += 24;
  }

  outPages.push({
    jpegBytes: canvasToJpegBytes(canvas, 0.9),
    widthPx: w,
    heightPx: h,
    ptWidth: 792,
    ptHeight: Math.round((792 * h) / w),
  });

  return outPages;
}

function renderFlashcardsToPdf(
  cards: Flashcard[],
  subjects: Subject[]
): Uint8Array {
  const w = 1240;
  const h = 1754; // A4 @ 150 DPI
  const ptW = 595.28;
  const ptH = 841.89;
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const pages: PdfPageImage[] = [];

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const drawPageChrome = (pageIndex: number) => {
    ctx.fillStyle = '#eef2f5';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d2b3a';
    ctx.fillRect(0, 0, w, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 30px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('Slate — Flashcards Export', 48, 46);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '400 20px sans-serif';
    const pgLabel = `Page ${pageIndex}`;
    ctx.fillText(pgLabel, w - ctx.measureText(pgLabel).width - 48, 46);
  };

  if (cards.length === 0) {
    drawPageChrome(1);
    ctx.fillStyle = '#5d6f7c';
    ctx.font = '500 26px sans-serif';
    ctx.fillText('No flashcards created yet.', 48, 160);
    pages.push({
      jpegBytes: canvasToJpegBytes(canvas, 0.9),
      widthPx: w,
      heightPx: h,
      ptWidth: ptW,
      ptHeight: ptH,
    });
    return buildPdfFromImages(pages);
  }

  let pageNumber = 1;
  drawPageChrome(pageNumber);
  let y = 124;
  const cardW = w - 96;
  const innerW = cardW - 64;

  const sorted = [...cards].sort((a, b) => a.subjectId.localeCompare(b.subjectId));

  for (let i = 0; i < sorted.length; i++) {
    const card = sorted[i];
    const subj = subjectMap.get(card.subjectId);

    ctx.font = '700 22px sans-serif';
    const frontLines = wrapTextLines(ctx, `Q: ${card.front}`, innerW);
    ctx.font = '400 21px sans-serif';
    const backLines = wrapTextLines(ctx, `A: ${card.back}`, innerW);

    const cardH = 56 + frontLines.length * 30 + backLines.length * 29 + 38;
    if (y + cardH > h - 48) {
      pages.push({
        jpegBytes: canvasToJpegBytes(canvas, 0.9),
        widthPx: w,
        heightPx: h,
        ptWidth: ptW,
        ptHeight: ptH,
      });
      pageNumber += 1;
      drawPageChrome(pageNumber);
      y = 124;
    }

    // Card background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(48, y, cardW, cardH);
    ctx.strokeStyle = '#cfd8dd';
    ctx.lineWidth = 2;
    ctx.strokeRect(48, y, cardW, cardH);

    // Subject & Box header row
    ctx.fillStyle = subj?.color || '#2b6c8f';
    ctx.fillRect(48, y, 8, cardH);

    ctx.fillStyle = '#5d6f7c';
    ctx.font = '600 18px sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText(
      `${subj?.name || 'Study'} · Box ${card.box} · Card #${i + 1}`,
      76,
      y + 18
    );

    let cy = y + 52;
    ctx.fillStyle = '#1d2b3a';
    ctx.font = '700 22px sans-serif';
    for (const fl of frontLines) {
      ctx.fillText(fl, 76, cy);
      cy += 30;
    }

    cy += 8;
    ctx.fillStyle = '#334155';
    ctx.font = '400 21px sans-serif';
    for (const bl of backLines) {
      ctx.fillText(bl, 76, cy);
      cy += 29;
    }

    y += cardH + 20;
  }

  pages.push({
    jpegBytes: canvasToJpegBytes(canvas, 0.9),
    widthPx: w,
    heightPx: h,
    ptWidth: ptW,
    ptHeight: ptH,
  });

  return buildPdfFromImages(pages);
}

function sanitizeFileSlug(name: string): string {
  return name.trim().replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'Subject';
}

export interface StudyZipExportSummary {
  zipBytes: Uint8Array;
  filename: string;
  notebookPdfCount: number;
  pageCount: number;
  flashcardCount: number;
}

export async function exportAllNotesAndFlashcardsZip(
  subjects: Subject[],
  onProgress?: (status: string) => void
): Promise<StudyZipExportSummary> {
  onProgress?.('Loading notebooks, handwriting OCR, and flashcards...');
  const [pages, flashcards, fullBackup] = await Promise.all([
    dbAll<NotebookPage>('pages'),
    dbAll<Flashcard>('flashcards'),
    exportFullBackup(),
  ]);

  const zipEntries: ZipEntry[] = [];
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);

  // 1. Export one multi-page PDF per subject notebook (rendered handwriting + typed/OCR pages)
  const pagesBySubject = new Map<string, NotebookPage[]>();
  for (const p of pages) {
    const arr = pagesBySubject.get(p.subjectId) || [];
    arr.push(p);
    pagesBySubject.set(p.subjectId, arr);
  }

  let notebookPdfCount = 0;
  let exportedPages = 0;

  const subjectGroups: Array<{ id: string; name: string }> = subjects.map((s) => ({
    id: s.id,
    name: s.name,
  }));
  const knownSubjectIds = new Set(subjects.map((s) => s.id));
  pagesBySubject.forEach((_pages, subjId) => {
    if (!knownSubjectIds.has(subjId)) {
      subjectGroups.push({ id: subjId, name: `Archived_${subjId}` });
    }
  });

  for (const subj of subjectGroups) {
    const subjPages = (pagesBySubject.get(subj.id) || []).sort(
      (a, b) => a.createdAt - b.createdAt
    );
    if (subjPages.length === 0) continue;

    onProgress?.(`Rendering ${subj.name} PDF (${subjPages.length} pages)...`);
    const pdfImages: PdfPageImage[] = [];

    for (const page of subjPages) {
      let ocrText = page.ocrText;
      if (ocrText === undefined && page.strokes.some((s) => s.tool === 'pen')) {
        ocrText = await recognizeStrokesOffline(page.strokes);
      }

      const canvas = renderNotebookPageToCanvas(
        page.strokes,
        page.paper,
        {
          subjectName: subj.name,
          pageTitle: page.title,
          updatedAt: page.updatedAt,
        },
        page.textBoxes
      );

      pdfImages.push({
        jpegBytes: canvasToJpegBytes(canvas, 0.9),
        widthPx: canvas.width,
        heightPx: canvas.height,
        ptWidth: 792,
        ptHeight: Math.round((792 * canvas.height) / canvas.width),
      });

      // Add companion text/OCR sheet if the page has typed notes or OCR text
      const extraPages = renderNotesTextPage(
        subj.name,
        page.title,
        page.textNote || '',
        ocrText || ''
      );
      pdfImages.push(...extraPages);
      exportedPages += 1;
    }

    const pdfBytes = buildPdfFromImages(pdfImages);
    const slug = sanitizeFileSlug(subj.name);
    zipEntries.push({
      path: `notebooks/${slug}-Notebook.pdf`,
      data: pdfBytes,
      modifiedAt: now,
    });
    notebookPdfCount += 1;
  }

  // 2. Export Flashcards PDF
  onProgress?.(`Rendering Flashcards PDF (${flashcards.length} cards)...`);
  const flashcardsPdf = renderFlashcardsToPdf(flashcards, subjects);
  zipEntries.push({
    path: 'flashcards/All-Flashcards.pdf',
    data: flashcardsPdf,
    modifiedAt: now,
  });

  // 3. Include complete JSON backup inside the ZIP so all raw strokes, logs, and settings are recoverable
  onProgress?.('Packaging full local backup ZIP...');
  const jsonBytes = utf8Encoder.encode(JSON.stringify(fullBackup, null, 2));
  zipEntries.push({
    path: 'backup/slate-full-backup.json',
    data: jsonBytes,
    modifiedAt: now,
  });

  const readmeText = [
    'Slate — Complete Offline Export & Backup',
    `Exported: ${now.toLocaleString()}`,
    `Notebook PDFs: ${notebookPdfCount} subjects (${exportedPages} handwritten pages)`,
    `Flashcards: ${flashcards.length} cards (flashcards/All-Flashcards.pdf)`,
    '',
    'Contents:',
    '- notebooks/*.pdf : Multi-page PDFs of all handwritten stylus pages + typed/OCR notes',
    '- flashcards/All-Flashcards.pdf : Printable/readable PDF of all spaced-repetition flashcards',
    '- backup/slate-full-backup.json : Complete JSON backup (importable in Settings -> Restore Backup)',
  ].join('\n');

  zipEntries.push({
    path: 'README.txt',
    data: utf8Encoder.encode(readmeText),
    modifiedAt: now,
  });

  const zipBytes = buildZipArchive(zipEntries);
  return {
    zipBytes,
    filename: `slate-notes-flashcards-${dateStamp}.zip`,
    notebookPdfCount,
    pageCount: exportedPages,
    flashcardCount: flashcards.length,
  };
}
