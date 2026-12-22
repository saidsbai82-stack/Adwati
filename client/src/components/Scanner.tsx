// الماسح — real document scanner: automatic paper/card edge detection,
// draggable corner frame, perspective-corrected crop (only the sheet
// remains), colour cleanup modes with live preview, multi-page PDF/image
// export. Falls back to the phone camera/gallery picker when the live
// camera is unavailable. Everything stays on the device.

import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  Crop,
  Flashlight,
  Images,
  Lock,
  Maximize,
  RotateCw,
  ScanLine,
  Trash2,
  Wand2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { imagesToPdf, rotateCanvas } from "../lib/engines";
import { logConversion } from "../lib/prefs";
import {
  DEFAULT_QUAD,
  detectQuadInCanvas,
  isQuadUsable,
  renderScanCanvas,
  type Quad,
  type ScanColorMode,
} from "../lib/scan";
import { saveToLibrary } from "../lib/store";
import { canvasToBlob, loadImage, uid, type NamedBlob } from "../lib/util";
import {
  ErrorNote,
  PrimaryButton,
  ResultList,
  ScreenHeader,
  Spinner,
  type AppActions,
} from "./ui";
import { SaveResult } from "./SaveResult";

type ScanMode = "auto" | "doc" | "color" | "bw" | "id";

const SCAN_MODES: { id: ScanMode; label: string; color: ScanColorMode }[] = [
  { id: "id", label: "بطاقة هوية", color: "enhanced" },
  { id: "bw", label: "أبيض وأسود", color: "bw" },
  { id: "color", label: "ملون", color: "enhanced" },
  { id: "doc", label: "مستند", color: "gray" },
  { id: "auto", label: "تلقائي", color: "enhanced" },
];

const COLOR_MODES: { id: ScanColorMode; label: string }[] = [
  { id: "enhanced", label: "ملون محسّن" },
  { id: "bw", label: "أبيض وأسود" },
  { id: "gray", label: "رمادي" },
  { id: "original", label: "أصلية" },
];

interface ScanPage {
  id: string;
  canvas: HTMLCanvasElement;
  quad: Quad;
  detected: boolean;
  colorMode: ScanColorMode;
  rotation: number;
  preview: string;
  originalPreview: string;
}

const yieldUi = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

function thumbDataUrl(canvas: HTMLCanvasElement, maxDim: number): string {
  const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
  if (scale >= 1) return canvas.toDataURL("image/jpeg", 0.85);
  const thumb = document.createElement("canvas");
  thumb.width = Math.round(canvas.width * scale);
  thumb.height = Math.round(canvas.height * scale);
  thumb.getContext("2d")?.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL("image/jpeg", 0.85);
}

function makePreview(page: ScanPage): string {
  const rendered = renderScanCanvas(page.canvas, page.quad, page.colorMode, 560);
  return thumbDataUrl(rotateCanvas(rendered, page.rotation), 560);
}

function FrameCorners() {
  const corner = "absolute h-10 w-10 border-[5px] border-[#a78bfa] drop-shadow-[0_0_10px_rgba(167,139,250,0.9)]";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-6 sm:inset-10">
      <span className={`${corner} start-0 top-0 rounded-tl-[22px] border-b-0 border-e-0`} />
      <span className={`${corner} end-0 top-0 rounded-tr-[22px] border-b-0 border-s-0`} />
      <span className={`${corner} bottom-0 start-0 rounded-bl-[22px] border-e-0 border-t-0`} />
      <span className={`${corner} bottom-0 end-0 rounded-br-[22px] border-s-0 border-t-0`} />
    </div>
  );
}

/** Crop-frame editor: draggable corners over the original + live colour preview. */
function CropEditor({
  page,
  onConfirm,
  onCancel,
  notify,
}: {
  page: ScanPage;
  onConfirm: (quad: Quad, colorMode: ScanColorMode) => void;
  onCancel: () => void;
  notify: (msg: string) => void;
}) {
  const [quad, setQuad] = useState<Quad>(page.quad);
  const [colorMode, setColorMode] = useState<ScanColorMode>(page.colorMode);
  const [preview, setPreview] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  // Live preview of the cropped sheet; debounced while dragging corners.
  useEffect(() => {
    const t = setTimeout(() => {
      setPreview(thumbDataUrl(renderScanCanvas(page.canvas, quad, colorMode, 640), 640));
    }, dragging === null ? 0 : 160);
    return () => clearTimeout(t);
  }, [page.canvas, quad, colorMode, dragging]);

  const moveCorner = (clientX: number, clientY: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || dragging === null) return;
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    setQuad((prev) => prev.map((p, i) => (i === dragging ? { x, y } : p)) as Quad);
  };

  const redetect = async () => {
    await yieldUi();
    const found = detectQuadInCanvas(page.canvas);
    if (found) {
      setQuad(found);
      notify("تم كشف إطار الورقة تلقائيًا");
    } else {
      notify("لم يتم العثور على ورقة واضحة، عدّل الإطار يدويًا");
    }
  };

  const confirm = () => {
    if (!isQuadUsable(quad)) {
      notify("الإطار غير صالح، حرّك الزوايا حتى تحيط بالورقة");
      return;
    }
    onConfirm(quad, colorMode);
  };

  return (
    <section aria-label="تعديل إطار المسح" className="mt-4 rounded-[20px] bg-[var(--surface)] p-3 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-extrabold">
        <Crop size={20} className="text-[var(--accent)]" />
        حدّد إطار الورقة
      </h2>
      <p className="mt-1 text-sm font-semibold text-[var(--dim)]">
        {page.detected
          ? "تم كشف الحواف تلقائيًا. اسحب الزوايا إن احتجت تعديلًا، وستظهر الورقة فقط في النتيجة."
          : "لم يتم كشف ورقة واضحة. اسحب الزوايا الأربع حتى تحيط بالورقة أو البطاقة."}
      </p>

      <div
        ref={frameRef}
        className="relative mt-3 touch-none select-none overflow-hidden rounded-2xl bg-black"
        onPointerMove={(e) => moveCorner(e.clientX, e.clientY)}
        onPointerUp={() => setDragging(null)}
        onPointerCancel={() => setDragging(null)}
      >
        <img src={page.originalPreview} alt="الصورة الأصلية" className="block w-full" draggable={false} />
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          <polygon
            points={quad.map((p) => `${p.x * 100},${p.y * 100}`).join(" ")}
            fill="rgba(124,58,237,0.18)"
            stroke="#a78bfa"
            strokeWidth="0.7"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {quad.map((p, i) => (
          <button
            key={i}
            type="button"
            aria-label={`زاوية الإطار ${i + 1}`}
            className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full border-[3px] border-white bg-[var(--accent)] shadow-lg"
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            onPointerDown={(e) => {
              e.preventDefault();
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              setDragging(i);
            }}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-white" />
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={redetect}
          className="flex items-center justify-center gap-2 rounded-full bg-[var(--surface-2)] px-3 py-2.5 font-extrabold transition active:scale-[0.98]"
        >
          <Wand2 size={17} className="text-[var(--accent)]" />
          كشف تلقائي
        </button>
        <button
          type="button"
          onClick={() =>
            setQuad([
              { x: 0.01, y: 0.01 },
              { x: 0.99, y: 0.01 },
              { x: 0.99, y: 0.99 },
              { x: 0.01, y: 0.99 },
            ])
          }
          className="flex items-center justify-center gap-2 rounded-full bg-[var(--surface-2)] px-3 py-2.5 font-extrabold transition active:scale-[0.98]"
        >
          <Maximize size={17} className="text-[var(--accent)]" />
          الإطار كاملًا
        </button>
      </div>

      <h3 className="mt-4 font-extrabold">تعديل الألوان</h3>
      <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="وضع الألوان">
        {COLOR_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={colorMode === m.id}
            onClick={() => setColorMode(m.id)}
            className={`rounded-full px-3.5 py-2 text-[13px] font-bold transition ${
              colorMode === m.id ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface-2)]"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {preview && (
        <div className="mt-3 overflow-hidden rounded-2xl bg-white shadow-inner">
          <img src={preview} alt="معاينة الورقة بعد القص" className="mx-auto max-h-[420px] w-auto max-w-full object-contain" />
        </div>
      )}

      <div className="mt-4 grid grid-cols-[1fr_2fr] gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-full bg-[var(--surface-2)] px-3 py-3 font-extrabold transition active:scale-[0.98]"
        >
          إلغاء
        </button>
        <button
          type="button"
          onClick={confirm}
          className="flex items-center justify-center gap-2 rounded-full px-3 py-3 font-extrabold text-white shadow-md transition active:scale-[0.98]"
          style={{ background: "var(--grad)" }}
        >
          <Check size={19} />
          تأكيد القص
        </button>
      </div>
    </section>
  );
}

export function Scanner({
  actions,
  onSaved,
}: {
  actions: AppActions;
  onSaved: () => void;
}) {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [mode, setMode] = useState<ScanMode>("auto");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [torch, setTorch] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
    setTorch(false);
  };

  useEffect(() => stopCamera, []);

  const startCamera = async () => {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      setCameraError(
        "تعذّر فتح الكاميرا المباشرة هنا. استخدم زر «الكاميرا» لالتقاط صورة، أو اختر من المعرض.",
      );
    }
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({
        advanced: [{ torch: !torch } as MediaTrackConstraintSet],
      });
      setTorch(!torch);
    } catch {
      actions.notify("الفلاش غير متاح على هذه الكاميرا");
    }
  };

  /** Detect the sheet, add the page, and open the crop editor for it. */
  const addCanvasPage = async (canvas: HTMLCanvasElement, openEditor: boolean) => {
    setBusy("جارٍ كشف حواف الورقة…");
    await yieldUi();
    const found = detectQuadInCanvas(canvas);
    const colorMode = SCAN_MODES.find((m) => m.id === mode)?.color ?? "enhanced";
    const page: ScanPage = {
      id: uid(),
      canvas,
      quad: found ?? DEFAULT_QUAD,
      detected: !!found,
      colorMode,
      rotation: 0,
      preview: "",
      originalPreview: thumbDataUrl(canvas, 900),
    };
    page.preview = makePreview(page);
    setPages((prev) => [...prev, page]);
    setResults([]);
    setBusy("");
    if (openEditor) setEditingId(page.id);
    return page;
  };

  const capture = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const scale = Math.min(1, 2200 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    await addCanvasPage(canvas, true);
  };

  const addFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setError("");
    try {
      const files = Array.from(list);
      for (let i = 0; i < files.length; i++) {
        const img = await loadImage(files[i]!);
        const scale = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        await addCanvasPage(canvas, i === 0);
      }
    } catch {
      setError("تعذّرت قراءة الصورة. جرّب صورة أخرى.");
    } finally {
      setBusy("");
    }
  };

  const updatePage = (id: string, patch: Partial<ScanPage>) => {
    setPages((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const updated = { ...p, ...patch };
        updated.preview = makePreview(updated);
        return updated;
      }),
    );
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= pages.length) return;
    const next = [...pages];
    const a = next[i];
    const b = next[j];
    if (!a || !b) return;
    next[i] = b;
    next[j] = a;
    setPages(next);
  };

  const stampName = (ext: string) => {
    const s = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `scan-${s.getFullYear()}${pad(s.getMonth() + 1)}${pad(s.getDate())}-${pad(s.getHours())}${pad(s.getMinutes())}.${ext}`;
  };

  const renderPageBlob = async (page: ScanPage) => {
    const rendered = renderScanCanvas(page.canvas, page.quad, page.colorMode, 2200);
    return canvasToBlob(rotateCanvas(rendered, page.rotation), "image/jpeg", 0.9);
  };

  const exportPdf = async () => {
    if (pages.length === 0) return;
    setBusy("جارٍ إنشاء PDF…");
    setError("");
    try {
      const blobs: Blob[] = [];
      for (const page of pages) {
        await yieldUi();
        blobs.push(await renderPageBlob(page));
      }
      const pdf = await imagesToPdf(blobs, { fitPage: true, margin: 0 });
      const name = stampName("pdf");
      await saveToLibrary(name, pdf);
      logConversion({ name, from: "SCAN", to: "PDF", size: pdf.size });
      onSaved();
      setResults([{ name, blob: pdf }]);
      stopCamera();
    } catch {
      setError("تعذّر إنشاء PDF من المسح.");
    } finally {
      setBusy("");
    }
  };

  const exportImages = async () => {
    if (pages.length === 0) return;
    setBusy("جارٍ إنشاء الصور…");
    setError("");
    try {
      const out: NamedBlob[] = [];
      for (let i = 0; i < pages.length; i++) {
        await yieldUi();
        const blob = await renderPageBlob(pages[i]!);
        const name = stampName("jpg").replace(".jpg", pages.length > 1 ? `-${i + 1}.jpg` : ".jpg");
        await saveToLibrary(name, blob);
        out.push({ name, blob });
      }
      onSaved();
      setResults(out);
      stopCamera();
    } catch {
      setError("تعذّر إنشاء صور المسح.");
    } finally {
      setBusy("");
    }
  };

  const editingPage = pages.find((p) => p.id === editingId) ?? null;

  const colorBtn = (page: ScanPage, colorMode: ScanColorMode, label: string) => (
    <button
      type="button"
      aria-label={`ألوان ${label}`}
      aria-pressed={page.colorMode === colorMode}
      onClick={() => updatePage(page.id, { colorMode })}
      className={`rounded-full px-2.5 py-1.5 text-[12px] font-bold ${
        page.colorMode === colorMode ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface-2)]"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="pb-10">
      <ScreenHeader dark title="ماسح المستندات" subtitle="Scanner de documents" onBack={actions.goBack} />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        {editingPage ? (
          <CropEditor
            key={editingPage.id}
            page={editingPage}
            notify={actions.notify}
            onCancel={() => setEditingId(null)}
            onConfirm={(quad, colorMode) => {
              updatePage(editingPage.id, { quad, colorMode, detected: true });
              setEditingId(null);
              actions.notify("تم قص الورقة");
            }}
          />
        ) : (
          <>
            {/* Camera frame */}
            <section
              aria-label="إطار المسح"
              className="relative overflow-hidden rounded-[16px] bg-[#14101f] shadow-md"
            >
              <div className="relative aspect-[4/5] max-h-[560px] w-full sm:aspect-[16/10]">
                {cameraOn ? (
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    aria-label="معاينة الكاميرا"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
                    <ScanLine size={52} className="text-[#a78bfa]" />
                    <p className="text-lg font-extrabold">امسح مستندًا</p>
                    <p className="leading-relaxed text-white/75">
                      وجّه الكاميرا نحو الورقة أو البطاقة، وسيتم كشف إطارها وقصّها تلقائيًا.
                    </p>
                  </div>
                )}
                <FrameCorners />
                {cameraOn && (
                  <p className="absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-black/55 px-4 py-1.5 text-sm font-bold text-white">
                    وجّه الكاميرا نحو الورقة أو البطاقة
                  </p>
                )}
                {cameraOn && (
                  <button
                    type="button"
                    onClick={toggleTorch}
                    aria-label="تشغيل أو إطفاء الفلاش"
                    aria-pressed={torch}
                    className={`absolute end-3 top-3 flex h-11 w-11 items-center justify-center rounded-full shadow ${
                      torch ? "bg-amber-400 text-black" : "bg-black/55 text-white"
                    }`}
                  >
                    <Flashlight size={20} />
                  </button>
                )}
              </div>

              {/* Modes + capture bar */}
              <div className="bg-[#171321] px-3 pb-4 pt-3">
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="وضع المسح">
                  {SCAN_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={mode === m.id}
                      aria-label={`وضع ${m.label}`}
                      onClick={() => setMode(m.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-bold transition ${
                        mode === m.id ? "text-white" : "bg-white/10 text-white/85"
                      }`}
                      style={mode === m.id ? { background: "var(--grad)" } : undefined}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] font-bold text-white/85">
                    <ScanLine size={17} />
                    {pages.length === 0
                      ? "لا صفحات بعد"
                      : `${pages.length} ${pages.length === 1 ? "صفحة تم التقاطها" : "صفحات تم التقاطها"}`}
                  </span>
                  {cameraOn ? (
                    <button
                      type="button"
                      onClick={capture}
                      aria-label="التقاط صفحة"
                      className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border-4 border-[#a78bfa] bg-white shadow-[0_0_24px_rgba(167,139,250,0.75)] transition active:scale-95"
                    >
                      <span className="h-14 w-14 rounded-full bg-white ring-2 ring-[#ddd6fe]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startCamera}
                      aria-label="فتح الكاميرا المباشرة"
                      className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 py-3.5 font-extrabold text-white shadow-md transition active:scale-95"
                      style={{ background: "var(--grad)" }}
                    >
                      <Camera size={20} />
                      فتح الكاميرا
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={exportPdf}
                    disabled={pages.length === 0 || !!busy}
                    aria-label="حفظ المسح كملف PDF"
                    className="flex-1 shrink-0 rounded-full bg-white/15 px-4 py-2.5 font-extrabold text-white transition disabled:opacity-40"
                  >
                    حفظ
                  </button>
                </div>
              </div>
            </section>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraInput.current?.click()}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] px-3 py-3.5 font-extrabold shadow-sm transition active:scale-[0.98]"
              >
                <Camera size={20} className="text-[var(--accent)]" />
                كاميرا الهاتف
              </button>
              <button
                type="button"
                onClick={() => galleryInput.current?.click()}
                className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] px-3 py-3.5 font-extrabold shadow-sm transition active:scale-[0.98]"
              >
                <Images size={20} className="text-[var(--accent)]" />
                من المعرض
              </button>
            </div>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-[var(--dim)]">
              <Lock size={15} />
              100٪ على جهازك • لا يُرسَل أي شيء
            </p>
            {cameraError && <ErrorNote message={cameraError} />}
          </>
        )}

        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          aria-label="التقط صورة بالكاميرا"
          onChange={(e) => {
            void addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={galleryInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          aria-label="اختر صورًا من المعرض"
          onChange={(e) => {
            void addFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {busy && (
          <div className="mt-4 text-center">
            <Spinner />
            <p className="mt-1 text-sm font-bold text-[var(--dim)]">{busy}</p>
          </div>
        )}
        <ErrorNote message={error} />

        {!editingPage && pages.length > 0 && (
          <>
            <h2 className="mt-6 text-lg font-extrabold">الصفحات ({pages.length})</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pages.map((page, i) => (
                <div key={page.id} className="rounded-[20px] bg-[var(--surface)] p-2.5 shadow-sm">
                  <button
                    type="button"
                    aria-label={`تعديل إطار الصفحة ${i + 1}`}
                    onClick={() => setEditingId(page.id)}
                    className="relative block w-full overflow-hidden rounded-2xl bg-white"
                  >
                    <img src={page.preview} alt={`صفحة ممسوحة ${i + 1}`} className="h-44 w-full object-contain" />
                    <span className="absolute bottom-1.5 start-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="absolute bottom-1.5 end-1.5 flex items-center gap-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-bold text-white">
                      <Crop size={11} />
                      الإطار
                    </span>
                  </button>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {COLOR_MODES.map((m) => colorBtn(page, m.id, m.label))}
                  </div>
                  <div className="mt-2 flex items-center justify-between" dir="ltr">
                    <button type="button" aria-label={`نقل الصفحة ${i + 1} قبل`} onClick={() => move(i, -1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]">
                      <ArrowUp size={15} className="-rotate-90" />
                    </button>
                    <button
                      type="button"
                      aria-label={`تدوير الصفحة ${i + 1}`}
                      onClick={() => updatePage(page.id, { rotation: (page.rotation + 90) % 360 })}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]"
                    >
                      <RotateCw size={15} />
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف الصفحة ${i + 1}`}
                      onClick={() => setPages(pages.filter((p) => p.id !== page.id))}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)] text-red-600"
                    >
                      <Trash2 size={15} />
                    </button>
                    <button type="button" aria-label={`نقل الصفحة ${i + 1} بعد`} onClick={() => move(i, 1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]">
                      <ArrowDown size={15} className="-rotate-90" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 space-y-2">
              <PrimaryButton onClick={exportPdf} disabled={!!busy}>
                {busy ? "جارٍ العمل…" : `حفظ PDF (${pages.length} صفحة)`}
              </PrimaryButton>
              <button
                type="button"
                onClick={exportImages}
                disabled={!!busy}
                className="w-full rounded-full bg-[var(--surface)] px-4 py-3 font-extrabold shadow-sm transition active:scale-[0.98] disabled:opacity-40"
              >
                حفظ كصور
              </button>
            </div>
          </>
        )}
        <ResultList results={results} actions={actions} />
        <SaveResult results={results} notify={actions.notify} />
      </main>
    </div>
  );
}
