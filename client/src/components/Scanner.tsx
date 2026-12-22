// الماسح — live camera frame with scan modes (per mockup), capture pages,
// clean them up, save as PDF. Falls back to the phone camera/gallery picker
// when live camera is unavailable. Everything stays on the device.

import {
  ArrowDown,
  ArrowUp,
  Camera,
  Flashlight,
  Images,
  Lock,
  RotateCw,
  ScanLine,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { applyScanFilter, imagesToPdf, rotateCanvas } from "../lib/engines";
import { logConversion } from "../lib/prefs";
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

type FilterMode = "color" | "doc" | "bw";
type ScanMode = "auto" | "doc" | "color" | "bw" | "id";

const SCAN_MODES: { id: ScanMode; label: string; filter: FilterMode }[] = [
  { id: "id", label: "بطاقة هوية", filter: "doc" },
  { id: "bw", label: "أبيض وأسود", filter: "bw" },
  { id: "color", label: "ملون", filter: "color" },
  { id: "doc", label: "مستند", filter: "doc" },
  { id: "auto", label: "تلقائي", filter: "doc" },
];

interface ScanPage {
  id: string;
  canvas: HTMLCanvasElement;
  preview: string;
  filter: FilterMode;
  rotation: number;
}

async function makePreview(page: ScanPage): Promise<string> {
  const rotated = rotateCanvas(page.canvas, page.rotation);
  const filtered = applyScanFilter(rotated, page.filter);
  const scale = Math.min(1, 500 / Math.max(filtered.width, filtered.height));
  const thumb = document.createElement("canvas");
  thumb.width = Math.round(filtered.width * scale);
  thumb.height = Math.round(filtered.height * scale);
  thumb.getContext("2d")?.drawImage(filtered, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL("image/jpeg", 0.8);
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

export function Scanner({
  actions,
  onSaved,
}: {
  actions: AppActions;
  onSaved: () => void;
}) {
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [mode, setMode] = useState<ScanMode>("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [torch, setTorch] = useState(false);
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

  const addCanvasPage = async (canvas: HTMLCanvasElement) => {
    const filter = SCAN_MODES.find((m) => m.id === mode)?.filter ?? "doc";
    const page: ScanPage = { id: uid(), canvas, preview: "", filter, rotation: 0 };
    page.preview = await makePreview(page);
    setPages((prev) => [...prev, page]);
    setResults([]);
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
    await addCanvasPage(canvas);
    actions.notify(`تم التقاط الصفحة ${pages.length + 1}`);
  };

  const addFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setBusy(true);
    setError("");
    try {
      for (const file of Array.from(list)) {
        const img = await loadImage(file);
        const scale = Math.min(1, 2200 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        await addCanvasPage(canvas);
      }
    } catch {
      setError("تعذّرت قراءة الصورة. جرّب صورة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  const updatePage = async (id: string, patch: Partial<ScanPage>) => {
    const next = await Promise.all(
      pages.map(async (p) => {
        if (p.id !== id) return p;
        const updated = { ...p, ...patch };
        updated.preview = await makePreview(updated);
        return updated;
      }),
    );
    setPages(next);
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

  const exportPdf = async () => {
    if (pages.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const blobs: Blob[] = [];
      for (const page of pages) {
        const rotated = rotateCanvas(page.canvas, page.rotation);
        const filtered = applyScanFilter(rotated, page.filter);
        blobs.push(await canvasToBlob(filtered, "image/jpeg", 0.9));
      }
      const pdf = await imagesToPdf(blobs, { fitPage: true, margin: 0 });
      const stamp = new Date();
      const name = `scan-${stamp.getFullYear()}${String(stamp.getMonth() + 1).padStart(2, "0")}${String(stamp.getDate()).padStart(2, "0")}-${String(stamp.getHours()).padStart(2, "0")}${String(stamp.getMinutes()).padStart(2, "0")}.pdf`;
      await saveToLibrary(name, pdf);
      logConversion({ name, from: "SCAN", to: "PDF", size: pdf.size });
      onSaved();
      setResults([{ name, blob: pdf }]);
      stopCamera();
    } catch {
      setError("تعذّر إنشاء PDF من المسح.");
    } finally {
      setBusy(false);
    }
  };

  const filterBtn = (page: ScanPage, filter: FilterMode, label: string) => (
    <button
      type="button"
      aria-label={`فلتر ${label}`}
      aria-pressed={page.filter === filter}
      onClick={() => updatePage(page.id, { filter })}
      className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${
        page.filter === filter ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface-2)]"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="pb-10">
      <ScreenHeader dark title="ماسح المستندات" subtitle="Scanner de documents" onBack={actions.goBack} />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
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
                  وجّه الكاميرا نحو المستند بالكامل داخل الإطار، ثم التقط الصفحة.
                </p>
              </div>
            )}
            <FrameCorners />
            {cameraOn && (
              <p className="absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-black/55 px-4 py-1.5 text-sm font-bold text-white">
                وجّه الكاميرا نحو المستند بالكامل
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
                disabled={pages.length === 0 || busy}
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

        {busy && <Spinner />}
        <ErrorNote message={error} />

        {pages.length > 0 && (
          <>
            <h2 className="mt-6 text-lg font-extrabold">الصفحات ({pages.length})</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pages.map((page, i) => (
                <div key={page.id} className="rounded-[20px] bg-[var(--surface)] p-2.5 shadow-sm">
                  <div className="relative overflow-hidden rounded-2xl bg-white">
                    <img src={page.preview} alt={`صفحة ممسوحة ${i + 1}`} className="h-44 w-full object-contain" />
                    <span className="absolute bottom-1.5 start-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {i + 1}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {filterBtn(page, "doc", "مستند")}
                    {filterBtn(page, "bw", "أبيض/أسود")}
                    {filterBtn(page, "color", "ملون")}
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
            <div className="mt-5">
              <PrimaryButton onClick={exportPdf} disabled={busy}>
                {busy ? "جارٍ العمل…" : `حفظ PDF (${pages.length} صفحة)`}
              </PrimaryButton>
            </div>
          </>
        )}
        <ResultList results={results} actions={actions} />
        <SaveResult results={results} notify={actions.notify} />
      </main>
    </div>
  );
}
