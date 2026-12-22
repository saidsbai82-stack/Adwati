// ضاغط الصور + محول الصور — per the mockups: modes, quality slider,
// real expected size (computed by actually encoding), format chips.

import { Check, CircleHelp, CloudUpload, Download, FolderOpen, History, ImageDown, ImagePlus, MoreVertical, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { convertImage, imagesToPdf, zipResults, type ImageFormat } from "../lib/engines";
import { logConversion } from "../lib/prefs";
import { saveToLibrary } from "../lib/store";
import { baseName, downloadBlob, extOf, formatBytes, loadImage, type NamedBlob } from "../lib/util";
import {
  ErrorNote,
  PrimaryButton,
  ProgressBar,
  ResultList,
  ScreenHeader,
  Spinner,
  type AppActions,
} from "./ui";

function useThumbs(files: NamedBlob[]): string[] {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const next = files.map((f) => URL.createObjectURL(f.blob));
    setUrls(next);
    return () => next.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);
  return urls;
}

function PickImages({
  files,
  setFiles,
  label,
}: {
  files: NamedBlob[];
  setFiles: (f: NamedBlob[]) => void;
  label: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label={label}
        className="flex w-full flex-col items-center gap-1.5 rounded-[18px] border-2 border-dashed border-[#d8d5e8] bg-[#fcfcfe] px-4 py-8 text-center transition active:scale-[0.99] dark:border-[var(--border)] dark:bg-[var(--surface)]"
      >
        <CloudUpload size={38} className="text-[var(--dim)]" />
        <span className="text-lg font-extrabold">{label}</span>
        <span className="text-sm text-[var(--dim)]">JPG وPNG وWEBP — تتم المعالجة على جهازك</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*,.heic,.heif"
        className="hidden"
        aria-label="اختر صورًا من الجهاز"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []).map((f) => ({
            name: f.name,
            blob: f as Blob,
          }));
          if (list.length) setFiles([...files, ...list]);
          e.target.value = "";
        }}
      />
    </>
  );
}

function FormatChips<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          aria-pressed={value === opt.id}
          aria-label={`صيغة ${opt.label}`}
          onClick={() => onChange(opt.id)}
          className={`rounded-full px-5 py-2 font-extrabold transition active:scale-95 ${
            value === opt.id
              ? "bg-[var(--accent)] text-white shadow-md"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/** Real expected size: encode the files with the chosen settings. */
function useExpectedSize(
  files: NamedBlob[],
  format: ImageFormat,
  quality: number,
  maxDim: number,
): number | null {
  const [size, setSize] = useState<number | null>(null);
  useEffect(() => {
    if (files.length === 0) {
      setSize(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          let total = 0;
          for (const f of files) {
            const out = await convertImage(f.blob, format, quality / 100, maxDim);
            total += out.size;
          }
          if (!cancelled) setSize(total);
        } catch {
          if (!cancelled) setSize(null);
        }
      })();
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [files, format, quality, maxDim]);
  return size;
}

// ------------------------------------------------------------ compressor

type CompressMode = "smart" | "max" | "custom";
type OutFormat = "same" | "jpg" | "png" | "webp";

const MODE_SETTINGS: Record<Exclude<CompressMode, "custom">, { quality: number; maxDim: number }> = {
  smart: { quality: 75, maxDim: 2048 },
  max: { quality: 45, maxDim: 1280 },
};

export function ImageCompressor({
  preset,
  actions,
  onSaved,
}: {
  preset?: NamedBlob[];
  actions: AppActions;
  onSaved: () => void;
}) {
  const [files, setFiles] = useState<NamedBlob[]>(preset ?? []);
  const [mode, setMode] = useState<CompressMode>("smart");
  const [quality, setQuality] = useState(75);
  const [maxDim, setMaxDim] = useState(2048);
  const [outFormat, setOutFormat] = useState<OutFormat>("same");
  const [dims, setDims] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);
  const thumbs = useThumbs(files);

  const effectiveQuality = mode === "custom" ? quality : MODE_SETTINGS[mode].quality;
  const effectiveMaxDim = mode === "custom" ? maxDim : MODE_SETTINGS[mode].maxDim;
  const first = files[0];
  const firstFormat: ImageFormat =
    outFormat !== "same"
      ? outFormat
      : first && extOf(first.name) === "png"
        ? "png"
        : first && extOf(first.name) === "webp"
          ? "webp"
          : "jpg";
  const expected = useExpectedSize(files, firstFormat, effectiveQuality, effectiveMaxDim);
  const originalSize = files.reduce((s, f) => s + f.blob.size, 0);
  const saving =
    expected !== null && originalSize > 0
      ? Math.max(0, Math.round((1 - expected / originalSize) * 100))
      : null;

  useEffect(() => {
    if (!first) {
      setDims("");
      return;
    }
    let cancelled = false;
    void loadImage(first.blob)
      .then((img) => {
        if (!cancelled) setDims(`${img.naturalWidth} × ${img.naturalHeight} بكسل`);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [first]);

  const run = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError("");
    setResults([]);
    setProgress(null);
    try {
      const out: NamedBlob[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (!f) continue;
        const format: ImageFormat =
          outFormat !== "same"
            ? outFormat
            : extOf(f.name) === "png"
              ? "png"
              : extOf(f.name) === "webp"
                ? "webp"
                : "jpg";
        const blob = await convertImage(f.blob, format, effectiveQuality / 100, effectiveMaxDim);
        const name = `${baseName(f.name)}-compressed.${format}`;
        await saveToLibrary(name, blob);
        logConversion({ name, from: "IMG", to: format.toUpperCase(), size: blob.size });
        out.push({ name, blob });
        setProgress({ done: i + 1, total: files.length });
      }
      onSaved();
      setResults(out);
    } catch {
      setError("تعذّر ضغط الصورة. جرّب صورة أخرى.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const modeCard = (id: CompressMode, title: string, sub: string, desc: string) => (
    <button
      type="button"
      aria-pressed={mode === id}
      aria-label={title}
      onClick={() => setMode(id)}
      className={`flex-1 rounded-[16px] border-2 p-3.5 text-start shadow-sm transition active:scale-[0.98] ${
        mode === id
          ? "border-[var(--accent)] bg-[#f5f0ff] dark:bg-[var(--surface-2)]"
          : "border-[var(--border)] bg-[var(--surface)]"
      }`}
    >
      <span className="block font-extrabold leading-tight">{title}</span>
      {sub && <span className="block text-sm font-bold text-[var(--accent)]">{sub}</span>}
      <span className="mt-1 block text-[13px] leading-relaxed text-[var(--dim)]">{desc}</span>
    </button>
  );

  return (
    <div className="pb-10">
      <ScreenHeader
        title="ضاغط الصور"
        subtitle="Compresseur d'images"
        onBack={actions.goBack}
        right={
          <>
            <button
              type="button"
              aria-label="عمليات الضغط الأخيرة"
              onClick={() => actions.openLibrary("images")}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <History size={21} />
            </button>
            <button
              type="button"
              aria-label="مساعدة"
              onClick={() => actions.notify("اختر صورة، ثم وضع الضغط والجودة، واضغط «ضغط وحفظ الصورة الآن»")}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <CircleHelp size={21} />
            </button>
          </>
        }
      />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <section
          aria-label="ضغط الصور الذكي"
          className="flex items-center gap-4 rounded-[18px] border border-[var(--border)] p-5 shadow-sm"
          style={{ background: "linear-gradient(120deg,#f0eafd,#eef0fe 60%,var(--surface))" }}
        >
          <span
            aria-hidden
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-white/75 text-[var(--accent)] shadow-sm"
          >
            <ImageDown size={34} strokeWidth={1.7} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[20px] font-black text-[#2e1065] dark:text-[var(--text)]">
              ضغط الصور الذكي
            </h2>
            <p className="mt-1 leading-relaxed text-[var(--dim)]">
              قلّل حجم صورك حتى 90٪ مع الحفاظ على دقة وجودة عالية.
            </p>
          </div>
        </section>

        {files.length === 0 ? (
          <div className="mt-4">
            <PickImages files={files} setFiles={setFiles} label="اختر صورة لضغطها" />
          </div>
        ) : (
          <>
            <section
              aria-label="الملف الأصلي"
              className="mt-4 flex items-center gap-4 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
            >
              {thumbs[0] && (
                <img
                  src={thumbs[0]}
                  alt="الصورة الأصلية"
                  className="h-24 w-24 shrink-0 rounded-2xl object-cover shadow-sm"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--dim)]">الملف الأصلي:</p>
                <p className="truncate text-lg font-extrabold" dir="auto">
                  {first?.name}
                  {files.length > 1 && ` +${files.length - 1}`}
                </p>
                <p className="mt-1 inline-block rounded-full bg-[var(--surface-2)] px-3 py-1 text-sm font-bold">
                  الحجم الأصلي: {formatBytes(originalSize)}
                </p>
                {dims && <p className="mt-1 text-sm text-[var(--dim)]">{dims}</p>}
              </div>
              <button
                type="button"
                aria-label="إزالة الصور المختارة"
                onClick={() => {
                  setFiles([]);
                  setResults([]);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-red-600"
              >
                <Trash2 size={17} />
              </button>
            </section>

            <div className="mt-4 flex gap-3">
              {modeCard("smart", "ضغط ذكي", "(موصى به)", "توازن مثالي بين الحجم والجودة")}
              {modeCard("max", "أقصى ضغط", "", "تقليل الحجم لأقل حد ممكن")}
              {modeCard("custom", "ضغط مخصص", "", "تحكم يدوي بالنسبة والأبعاد")}
            </div>

            <section
              aria-label="إعدادات الضغط"
              className="mt-4 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="compress-quality" className="font-extrabold">
                  جودة الضغط: {effectiveQuality}٪
                </label>
                {mode !== "custom" && (
                  <span className="text-sm text-[var(--dim)]">اختر «مخصص» للتعديل</span>
                )}
              </div>
              <input
                id="compress-quality"
                type="range"
                min={20}
                max={95}
                value={effectiveQuality}
                disabled={mode !== "custom"}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2 w-full disabled:opacity-50"
              />
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-[var(--surface-2)]/60 px-3.5 py-3">
                <span className="font-bold">
                  الحجم المتوقع بعد الضغط:{" "}
                  {expected !== null ? formatBytes(expected) : "جارٍ الحساب…"}
                </span>
                {saving !== null && saving > 0 && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    توفير {saving}٪ من المساحة
                  </span>
                )}
              </div>
              {mode === "custom" && (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <label htmlFor="compress-maxdim" className="font-semibold">
                    تغيير الأبعاد
                  </label>
                  <select
                    id="compress-maxdim"
                    value={maxDim}
                    onChange={(e) => setMaxDim(Number(e.target.value))}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 font-semibold"
                  >
                    <option value={0}>الأصلي</option>
                    <option value={2400}>2400px كحد أقصى</option>
                    <option value={2048}>2048px كحد أقصى</option>
                    <option value={1600}>1600px كحد أقصى</option>
                    <option value={1200}>1200px كحد أقصى</option>
                    <option value={800}>800px كحد أقصى</option>
                  </select>
                </div>
              )}
              <p className="mb-2 mt-4 font-extrabold">صيغة الإخراج:</p>
              <FormatChips
                ariaLabel="صيغة الإخراج"
                value={outFormat}
                onChange={setOutFormat}
                options={[
                  { id: "same", label: "نفس الصيغة" },
                  { id: "jpg", label: "JPG" },
                  { id: "png", label: "PNG" },
                  { id: "webp", label: "WEBP" },
                ]}
              />
            </section>

            {progress && (
              <ProgressBar
                value={progress.done / Math.max(1, progress.total)}
                label={`جارٍ الضغط… ${progress.done}/${progress.total}`}
              />
            )}
            {busy && !progress && <Spinner label="جارٍ الضغط…" />}
            <ErrorNote message={error} />
            <div className="mt-5">
              <PrimaryButton onClick={run} disabled={busy}>
                <Download size={19} />
                {busy ? "جارٍ الضغط…" : "ضغط وحفظ الصورة الآن"}
              </PrimaryButton>
            </div>
            <ResultList results={results} actions={actions} />
            {results.length > 0 && (
              <p className="mt-3 flex items-center justify-center gap-2 text-sm font-semibold text-[var(--dim)]">
                <Check size={16} className="text-emerald-600" />
                الحجم قبل: {formatBytes(originalSize)} ← بعد:{" "}
                {formatBytes(results.reduce((s, r) => s + r.blob.size, 0))}
              </p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

// ------------------------------------------------------------- converter

type ConvertFormat = "jpg" | "png" | "webp" | "pdf";

export function ImageConverter({
  preset,
  actions,
  onSaved,
}: {
  preset?: NamedBlob[];
  actions: AppActions;
  onSaved: () => void;
}) {
  const [files, setFiles] = useState<NamedBlob[]>(preset ?? []);
  const [format, setFormat] = useState<ConvertFormat>("jpg");
  const [quality, setQuality] = useState(85);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);
  const thumbs = useThumbs(files);
  const addInput = useRef<HTMLInputElement>(null);

  const expected = useExpectedSize(
    files,
    format === "pdf" ? "jpg" : format,
    quality,
    0,
  );
  const originalSize = files.reduce((s, f) => s + f.blob.size, 0);
  const saving =
    expected !== null && originalSize > 0
      ? Math.round((1 - expected / originalSize) * 100)
      : null;

  const run = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError("");
    setResults([]);
    setProgress(null);
    try {
      const out: NamedBlob[] = [];
      if (format === "pdf") {
        const blob = await imagesToPdf(files.map((f) => f.blob), { fitPage: false, margin: 24 }, (done, total) =>
          setProgress({ done, total }),
        );
        const name = files.length > 1 ? "images.pdf" : `${baseName(files[0]?.name ?? "image")}.pdf`;
        await saveToLibrary(name, blob);
        logConversion({ name, from: "IMG", to: "PDF", size: blob.size });
        out.push({ name, blob });
      } else {
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          if (!f) continue;
          const blob = await convertImage(f.blob, format, quality / 100, 0);
          const name = `${baseName(f.name)}.${format}`;
          await saveToLibrary(name, blob);
          logConversion({ name, from: "IMG", to: format.toUpperCase(), size: blob.size });
          out.push({ name, blob });
          setProgress({ done: i + 1, total: files.length });
        }
      }
      onSaved();
      setResults(out);
    } catch {
      setError("تعذّر تحويل الصور. جرّب صورًا أخرى.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="pb-10">
      <ScreenHeader
        title="تحويل الصور"
        subtitle="Convertisseur d'images"
        onBack={actions.goBack}
        right={
          <>
            <button
              type="button"
              aria-label="عمليات التحويل الأخيرة"
              onClick={() => actions.openLibrary("images")}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <History size={21} />
            </button>
            <button
              type="button"
              aria-label="المزيد"
              onClick={() => actions.openTools()}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <MoreVertical size={21} />
            </button>
          </>
        }
      />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        {files.length === 0 ? (
          <PickImages files={files} setFiles={setFiles} label="اختر صورًا لتحويلها" />
        ) : (
          <>
            <p className="flex items-center gap-2 font-extrabold">
              <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-[var(--accent)] px-2 text-sm font-bold text-white">
                {files.length}
              </span>
              صور محددة
            </p>
            <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {files.map((f, i) => (
                <div key={`${f.name}-${i}`} className="relative overflow-hidden rounded-[16px] shadow-sm">
                  {thumbs[i] ? (
                    <img src={thumbs[i]} alt={f.name} className="h-28 w-full object-cover" />
                  ) : (
                    <div className="h-28 w-full bg-[var(--surface-2)]" />
                  )}
                  <button
                    type="button"
                    aria-label={`حذف ${f.name}`}
                    onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    className="absolute end-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addInput.current?.click()}
                aria-label="إضافة صور"
                className="flex h-28 flex-col items-center justify-center gap-1.5 rounded-[16px] border-2 border-dashed border-[var(--border)] bg-[var(--surface)] font-bold text-[var(--dim)] shadow-sm transition active:scale-[0.98]"
              >
                <ImagePlus size={26} />
                إضافة صور
              </button>
              <input
                ref={addInput}
                type="file"
                multiple
                accept="image/*,.heic,.heif"
                className="hidden"
                aria-label="اختر صورًا إضافية"
                onChange={(e) => {
                  const list = Array.from(e.target.files ?? []).map((f) => ({
                    name: f.name,
                    blob: f as Blob,
                  }));
                  if (list.length) setFiles([...files, ...list]);
                  e.target.value = "";
                }}
              />
            </div>

            <p className="mb-2 mt-6 font-extrabold">صيغة الإخراج:</p>
            <FormatChips
              ariaLabel="صيغة الإخراج"
              value={format}
              onChange={setFormat}
              options={[
                { id: "jpg", label: "JPG" },
                { id: "png", label: "PNG" },
                { id: "webp", label: "WEBP" },
                { id: "pdf", label: "PDF" },
              ]}
            />

            <section
              aria-label="جودة الصورة والضغط"
              className="mt-4 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="convert-quality" className="font-extrabold">
                  جودة الصورة والضغط:
                </label>
                <span className="text-lg font-black">{quality}٪</span>
              </div>
              <input
                id="convert-quality"
                type="range"
                min={30}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="mt-2 w-full"
              />
              <p className="mt-2 text-sm font-semibold text-[var(--dim)]">
                الحجم المتوقع: {expected !== null ? formatBytes(expected) : "جارٍ الحساب…"}
                {saving !== null && saving > 0 && (
                  <span className="text-emerald-600"> (توفير {saving}٪)</span>
                )}
              </p>
            </section>

            <p className="mt-4 flex items-center gap-2.5 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 font-semibold shadow-sm">
              <FolderOpen size={20} className="text-[var(--dim)]" />
              حفظ في: أدواتي / الصور المحولة
            </p>

            {progress && (
              <ProgressBar
                value={progress.done / Math.max(1, progress.total)}
                label={`جارٍ التحويل… ${progress.done}/${progress.total}`}
              />
            )}
            {busy && !progress && <Spinner label="جارٍ التحويل…" />}
            <ErrorNote message={error} />
            <div className="mt-5">
              <PrimaryButton onClick={run} disabled={busy}>
                <Download size={19} />
                {busy ? "جارٍ التحويل…" : "تحويل وحفظ الصور"}
              </PrimaryButton>
            </div>
            <ResultList results={results} actions={actions} />
            {results.length > 1 && (
              <button
                type="button"
                className="mt-3 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 font-bold shadow-sm"
                onClick={async () => {
                  const zip = await zipResults(results, "converted-images.zip");
                  downloadBlob(zip.blob, zip.name);
                }}
              >
                تنزيل الكل في ملف ZIP ({results.length})
              </button>
            )}
          </>
        )}
      </main>
    </div>
  );
}
