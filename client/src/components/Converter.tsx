// محول الملفات — from/to format pickers with swap, drop zone, conversion
// options, «تحويل الملف الآن», and the real recent-conversions log.

import { ArrowLeftRight, Check, ChevronDown, CircleHelp, CloudUpload, History, RefreshCw } from "lucide-react";
import { useRef, useState } from "react";
import type { ImageFormat, PdfCompressLevel } from "../lib/engines";
import { conversionHistory, logConversion, type ConversionEntry } from "../lib/prefs";
import { saveToLibrary } from "../lib/store";
import { formatBytes, relativeDate, type NamedBlob } from "../lib/util";
import { zipResults } from "../lib/engines";
import { downloadBlob } from "../lib/util";
import { convert } from "./ToolScreen";
import {
  ErrorNote,
  FileIcon,
  PrimaryButton,
  ProgressBar,
  ResultList,
  ScreenHeader,
  Spinner,
  type AppActions,
} from "./ui";

interface FormatDef {
  id: string;
  label: string;
  accept: string;
}

const FORMATS: FormatDef[] = [
  { id: "pdf", label: "PDF", accept: ".pdf,application/pdf" },
  { id: "docx", label: "Word (DOCX)", accept: ".docx" },
  { id: "xlsx", label: "Excel (XLSX)", accept: ".xlsx,.xls" },
  { id: "pptx", label: "PowerPoint (PPTX)", accept: ".pptx" },
  { id: "csv", label: "CSV", accept: ".csv,.tsv,text/csv" },
  { id: "txt", label: "نص (TXT)", accept: ".txt,.md,text/plain" },
  { id: "image", label: "صور (JPG/PNG/WEBP)", accept: "image/*,.heic,.heif" },
];

/** from -> to -> tool id (+ image format when relevant) */
const ROUTES: Record<string, Record<string, { tool: string; img?: ImageFormat; pdfImg?: "jpg" | "png" }>> = {
  pdf: {
    docx: { tool: "pdf-word" },
    image: { tool: "pdf-images", pdfImg: "jpg" },
    txt: { tool: "pdf-text" },
    pdf: { tool: "pdf-compress" },
  },
  docx: {
    pdf: { tool: "word-pdf" },
    txt: { tool: "word-text" },
    html: { tool: "word-html" },
  },
  xlsx: {
    pdf: { tool: "excel-pdf" },
    csv: { tool: "excel-csv" },
  },
  pptx: { pdf: { tool: "ppt-pdf" } },
  csv: { xlsx: { tool: "csv-excel" } },
  txt: {
    pdf: { tool: "text-pdf" },
    docx: { tool: "text-word" },
  },
  image: {
    pdf: { tool: "images-pdf" },
    jpg: { tool: "convert-images", img: "jpg" },
    png: { tool: "convert-images", img: "png" },
    webp: { tool: "convert-images", img: "webp" },
  },
};

const TO_LABELS: Record<string, string> = {
  pdf: "PDF",
  docx: "Word (DOCX)",
  xlsx: "Excel (XLSX)",
  csv: "CSV",
  txt: "نص (TXT)",
  html: "HTML",
  image: "صور JPG",
  jpg: "JPG",
  png: "PNG",
  webp: "WEBP",
};

const selectClass =
  "w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-base font-bold text-[var(--text)] outline-none focus:border-[var(--accent)]";

export function Converter({
  actions,
  onSaved,
}: {
  actions: AppActions;
  onSaved: () => void;
}) {
  const [from, setFrom] = useState("pdf");
  const [to, setTo] = useState("docx");
  const [files, setFiles] = useState<NamedBlob[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);
  const [showOptions, setShowOptions] = useState(false);
  const [quality, setQuality] = useState(88);
  const [pdfLevel, setPdfLevel] = useState<PdfCompressLevel>("balanced");
  const [history, setHistory] = useState<ConversionEntry[]>(() => conversionHistory());
  const inputRef = useRef<HTMLInputElement>(null);

  const fromDef = FORMATS.find((f) => f.id === from) ?? FORMATS[0]!;
  const toOptions = Object.keys(ROUTES[from] ?? {});
  const route = ROUTES[from]?.[to];
  const multiple = from === "image";

  const changeFrom = (next: string) => {
    setFrom(next);
    const options = Object.keys(ROUTES[next] ?? {});
    if (!options.includes(to)) setTo(options[0] ?? "pdf");
    setFiles([]);
    setResults([]);
    setError("");
  };

  const swap = () => {
    // Reverse direction when a route exists (image <-> pdf, txt <-> docx, ...)
    const reverseFrom = to === "jpg" || to === "png" || to === "webp" ? "image" : to;
    const reverseTo = from === "image" ? "jpg" : from;
    if (ROUTES[reverseFrom]?.[reverseTo]) {
      setFrom(reverseFrom);
      setTo(reverseTo);
      setFiles([]);
      setResults([]);
      setError("");
    } else {
      actions.notify("لا يوجد تحويل عكسي لهذه الصيغتين");
    }
  };

  const addFiles = (list: FileList | File[]) => {
    const picked = Array.from(list).map((f) => ({ name: f.name, blob: f as Blob }));
    if (!picked.length) return;
    setResults([]);
    setError("");
    setFiles(multiple ? [...files, ...picked] : picked.slice(0, 1));
  };

  const run = async () => {
    if (!route || files.length === 0) return;
    setBusy(true);
    setError("");
    setResults([]);
    setProgress(null);
    try {
      const out = await convert(route.tool, files, {
        imgFormat: route.img ?? "jpg",
        quality: quality / 100,
        maxDim: 0,
        pdfImgFormat: route.pdfImg ?? "jpg",
        pdfImgScale: 2,
        fitPage: false,
        pdfLevel,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      for (const r of out) {
        await saveToLibrary(r.name, r.blob);
        logConversion({
          name: r.name,
          from: fromDef.label.replace(/ \(.*\)/, ""),
          to: (TO_LABELS[to] ?? to).replace(/ \(.*\)/, ""),
          size: r.blob.size,
        });
      }
      onSaved();
      setResults(out);
      setHistory(conversionHistory());
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء التحويل. تحقق من الملف وحاول مجددًا.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="pb-10">
      <ScreenHeader
        title="محول الملفات"
        subtitle="Convertisseur de fichiers"
        onBack={actions.goBack}
        right={
          <>
            <button
              type="button"
              aria-label="سجل التحويلات"
              onClick={() => document.getElementById("conv-history")?.scrollIntoView({ behavior: "smooth" })}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <History size={21} />
            </button>
            <button
              type="button"
              aria-label="مساعدة"
              onClick={() => actions.notify("اختر صيغة الملف وصيغة الإخراج، ثم اختر الملف واضغط «تحويل الملف الآن»")}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <CircleHelp size={21} />
            </button>
          </>
        }
      />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        {/* From / to with swap */}
        <section
          aria-label="اختيار الصيغ"
          className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
        >
          <label htmlFor="conv-from" className="mb-1.5 block font-extrabold">
            من صيغة:
          </label>
          <select
            id="conv-from"
            className={selectClass}
            value={from}
            onChange={(e) => changeFrom(e.target.value)}
          >
            {FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>

          <div className="my-2 flex justify-center">
            <button
              type="button"
              onClick={swap}
              aria-label="تبديل الصيغتين"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#ddd6fe] bg-[var(--surface)] text-[var(--accent)] shadow-md ring-4 ring-[#ede9fe] transition active:scale-90 dark:ring-[var(--surface-2)]"
            >
              <ArrowLeftRight size={20} className="rotate-90" />
            </button>
          </div>

          <label htmlFor="conv-to" className="mb-1.5 block font-extrabold">
            إلى صيغة:
          </label>
          <select
            id="conv-to"
            className={selectClass}
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setResults([]);
            }}
          >
            {toOptions.map((id) => (
              <option key={id} value={id}>
                {id === "pdf" && from === "pdf" ? "PDF مضغوط" : (TO_LABELS[id] ?? id)}
              </option>
            ))}
          </select>
        </section>

        {/* Pick zone */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
          aria-label="اختر الملف المراد تحويله"
          className="mt-4 flex w-full flex-col items-center gap-1.5 rounded-[18px] border-2 border-dashed border-[#d8d5e8] bg-[#fcfcfe] px-4 py-8 text-center transition active:scale-[0.99] dark:border-[var(--border)] dark:bg-[var(--surface)]"
        >
          <CloudUpload size={42} strokeWidth={1.6} className="text-[#8b8ba3]" />
          <span className="text-lg font-extrabold">اختر الملف المراد تحويله</span>
          <span className="text-sm text-[var(--dim)]">أو اسحب وأفلت الملف هنا</span>
          <span className="text-sm font-semibold text-[var(--dim)]">
            يدعم {fromDef.label} • تتم المعالجة على جهازك
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          aria-label="اختر ملفًا من الجهاز"
          accept={fromDef.accept}
          multiple={multiple}
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />

        {files.length > 0 && (
          <ul className="mt-3 space-y-2" aria-label="الملفات المختارة">
            {files.map((f, i) => (
              <li
                key={`${f.name}-${i}`}
                className="flex items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm"
              >
                <FileIcon name={f.name} type={f.blob.type} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold" dir="auto">
                    {f.name}
                  </span>
                  <span className="block text-xs text-[var(--dim)]">{formatBytes(f.blob.size)}</span>
                </span>
                <button
                  type="button"
                  aria-label={`إزالة ${f.name}`}
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="rounded-full border border-[var(--border)] px-3.5 py-1.5 text-sm font-bold"
                >
                  إزالة
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Options */}
        <section className="mt-4 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          <button
            type="button"
            aria-expanded={showOptions}
            onClick={() => setShowOptions(!showOptions)}
            className="flex w-full items-center gap-3 p-4 text-start"
          >
            <span className="flex-1">
              <span className="block font-extrabold">خيارات التحويل</span>
              <span className="block text-sm text-[var(--dim)]">جودة الصور ومستوى الضغط</span>
            </span>
            <ChevronDown
              size={20}
              className={`text-[var(--dim)] transition-transform ${showOptions ? "rotate-180" : ""}`}
            />
          </button>
          {showOptions && (
            <div className="space-y-3 border-t border-[var(--border)] p-4">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="conv-quality" className="font-semibold">
                  جودة الصور {quality}٪
                </label>
                <input
                  id="conv-quality"
                  type="range"
                  min={30}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-40"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="conv-level" className="font-semibold">
                  مستوى ضغط PDF
                </label>
                <select
                  id="conv-level"
                  value={pdfLevel}
                  onChange={(e) => setPdfLevel(e.target.value as PdfCompressLevel)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 font-semibold"
                >
                  <option value="quality">جودة عالية</option>
                  <option value="balanced">متوازن</option>
                  <option value="max">أقصى ضغط</option>
                </select>
              </div>
            </div>
          )}
        </section>

        {progress && (
          <ProgressBar
            value={progress.done / Math.max(1, progress.total)}
            label={`جارٍ التحويل… ${progress.done}/${progress.total}`}
          />
        )}
        {busy && !progress && <Spinner label="جارٍ التحويل…" />}
        <ErrorNote message={error} />

        <div className="mt-5">
          <PrimaryButton onClick={run} disabled={busy || files.length === 0 || !route}>
            <RefreshCw size={19} className={busy ? "animate-spin" : ""} />
            {busy ? "جارٍ التحويل…" : "تحويل الملف الآن"}
          </PrimaryButton>
          {files.length === 0 && (
            <p className="mt-2 text-center text-sm text-[var(--dim)]">اختر ملفًا أولًا لتفعيل التحويل.</p>
          )}
        </div>

        <ResultList results={results} actions={actions} />
        {results.length > 1 && (
          <button
            type="button"
            className="mt-3 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 font-bold shadow-sm"
            onClick={async () => {
              const zip = await zipResults(results, "converted-results.zip");
              downloadBlob(zip.blob, zip.name);
            }}
          >
            تنزيل الكل في ملف ZIP ({results.length})
          </button>
        )}

        {/* Recent conversions */}
        <section id="conv-history" aria-label="عمليات التحويل الأخيرة" className="mt-7 scroll-mt-32">
          <h2 className="text-[19px] font-extrabold">عمليات التحويل الأخيرة</h2>
          {history.length === 0 ? (
            <p className="mt-3 rounded-[20px] bg-[var(--surface)] px-4 py-6 text-center text-[var(--dim)] shadow-sm">
              لا عمليات تحويل بعد. ستظهر هنا بعد أول تحويل.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border)] rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-4 shadow-sm">
              {history.slice(0, 6).map((h) => (
                <li key={h.id} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold" dir="auto">
                      {h.name}
                    </span>
                    <span className="block text-xs text-[var(--dim)]">
                      {h.from} ← {h.to} • {formatBytes(h.size)} • {relativeDate(h.at)}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label={`فتح ملفاتي لعرض ${h.name}`}
                    onClick={() => actions.openLibrary()}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700 transition active:scale-95 dark:bg-emerald-950 dark:text-emerald-300"
                  >
                    <Check size={13} />
                    مكتمل
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
