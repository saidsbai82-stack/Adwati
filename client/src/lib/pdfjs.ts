// PDF.js engine, lazy-loaded from CDN on first PDF use (the bundled
// pdfjs-dist contains eval() which the artifact bundler rejects).
// Only the engine is downloaded once; PDF files are processed locally
// in a web worker and never uploaded.

export interface PdfTextItem {
  str: string;
  transform: number[];
}

export interface PdfPageProxy {
  getViewport: (params: { scale: number }) => { width: number; height: number };
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }) => { promise: Promise<void> };
  getTextContent: () => Promise<{ items: (PdfTextItem | { type: string })[] }>;
}

export interface PdfDocProxy {
  numPages: number;
  getPage: (pageNum: number) => Promise<PdfPageProxy>;
}

interface PdfjsGlobal {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (params: {
    data: Uint8Array;
    isEvalSupported: boolean;
    enableScripting: boolean;
  }) => { promise: Promise<PdfDocProxy> };
}

declare global {
  interface Window {
    pdfjsLib?: PdfjsGlobal;
  }
}

const VERSION = "3.11.174";
const BASE = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${VERSION}/build`;

let loadPromise: Promise<PdfjsGlobal> | null = null;

export function loadPdfjs(): Promise<PdfjsGlobal> {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!loadPromise) {
    loadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `${BASE}/pdf.min.js`;
      script.onload = () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${BASE}/pdf.worker.min.js`;
          resolve(window.pdfjsLib);
        } else {
          loadPromise = null;
          reject(new Error("تعذّر تحميل محرك PDF"));
        }
      };
      script.onerror = () => {
        loadPromise = null;
        reject(
          new Error(
            "تعذّر تحميل محرك PDF — تحقق من الاتصال بالإنترنت (يُحمَّل مرة واحدة فقط، وملفاتك تبقى على جهازك)",
          ),
        );
      };
      document.head.appendChild(script);
    });
  }
  return loadPromise;
}

export async function openPdf(blob: Blob): Promise<PdfDocProxy> {
  const pdfjs = await loadPdfjs();
  const data = new Uint8Array(await blob.arrayBuffer());
  // isEvalSupported/enableScripting off: a malicious PDF must never run script.
  return pdfjs.getDocument({ data, isEvalSupported: false, enableScripting: false }).promise;
}
