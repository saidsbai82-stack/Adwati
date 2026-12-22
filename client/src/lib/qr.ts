// QR decoding on-device: native BarcodeDetector when the browser has it,
// otherwise the jsQR engine lazy-loaded once from CDN (same pattern as the
// PDF/OCR engines). The image/frames never leave the device.

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
type JsQrFn = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
) => { data: string } | null;

let detector: BarcodeDetectorLike | null | undefined;
let jsqrPromise: Promise<JsQrFn> | null = null;

function nativeDetector(): BarcodeDetectorLike | null {
  if (detector !== undefined) return detector;
  const ctor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike })
    .BarcodeDetector;
  try {
    detector = ctor ? new ctor({ formats: ["qr_code"] }) : null;
  } catch {
    detector = null;
  }
  return detector;
}

function loadJsQr(): Promise<JsQrFn> {
  if (!jsqrPromise) {
    jsqrPromise = new Promise<JsQrFn>((resolve, reject) => {
      const existing = (window as unknown as { jsQR?: JsQrFn }).jsQR;
      if (existing) {
        resolve(existing);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js";
      script.onload = () => {
        const fn = (window as unknown as { jsQR?: JsQrFn }).jsQR;
        if (fn) resolve(fn);
        else reject(new Error("تعذّر تحميل محرك QR"));
      };
      script.onerror = () => reject(new Error("تعذّر تحميل محرك QR. تحقق من الاتصال وحاول مجددًا."));
      document.head.appendChild(script);
    });
  }
  return jsqrPromise;
}

/** Decode a QR code from a canvas. Returns the text or null. */
export async function decodeQrCanvas(canvas: HTMLCanvasElement): Promise<string | null> {
  const native = nativeDetector();
  if (native) {
    try {
      const found = await native.detect(canvas);
      const first = found[0];
      if (first?.rawValue) return first.rawValue;
      return null;
    } catch {
      /* fall through to jsQR */
    }
  }
  const jsQR = await loadJsQr();
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const result = jsQR(image.data, image.width, image.height);
  return result?.data ? result.data : null;
}

/** Decode a QR code from an image file/blob. Returns the text or null. */
export async function decodeQrImage(blob: Blob): Promise<string | null> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return decodeQrCanvas(canvas);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
