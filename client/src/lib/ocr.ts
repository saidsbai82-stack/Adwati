// OCR via Tesseract.js, lazy-loaded from CDN on first use.
// The image itself is processed locally in a web worker — never uploaded.
// Only the OCR engine + language data are downloaded once.

interface TesseractWorker {
  recognize: (image: Blob) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<void>;
}

interface TesseractGlobal {
  createWorker: (
    langs: string,
    oem?: number,
    options?: { logger?: (m: { status: string; progress: number }) => void },
  ) => Promise<TesseractWorker>;
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

let scriptPromise: Promise<TesseractGlobal> | null = null;

function loadTesseract(): Promise<TesseractGlobal> {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
      script.onload = () => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error("تعذّر تحميل محرك OCR"));
      };
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("تعذّر تحميل محرك OCR — تحقق من الاتصال بالإنترنت (يُحمَّل مرة واحدة فقط)"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

export type OcrLang = "ara+eng" | "ara" | "eng" | "fra" | "ara+fra";

export async function runOcr(
  image: Blob,
  lang: OcrLang,
  onProgress?: (status: string, progress: number) => void,
): Promise<string> {
  const Tesseract = await loadTesseract();
  const worker = await Tesseract.createWorker(lang, 1, {
    logger: (m) => onProgress?.(m.status, m.progress),
  });
  try {
    const { data } = await worker.recognize(image);
    return data.text.trim();
  } finally {
    await worker.terminate().catch(() => undefined);
  }
}
