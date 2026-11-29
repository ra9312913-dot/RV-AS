import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';

// Point PDF.js legacy engine at the Chrome 61-compatible offline worker
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export { pdfjsLib };
export type PDFDocumentProxy = pdfjsLib.PDFDocumentProxy;
