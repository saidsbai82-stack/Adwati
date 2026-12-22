import {
  ArrowDown,
  ArrowUp,
  Copy,
  FileUp,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ToolDef } from "../tools";
import {
  compressPdf,
  convertImage,
  csvToXlsx,
  docxToHtml,
  docxToText,
  extractPdfText,
  htmlToPdf,
  imagesToPdf,
  loadPdf,
  mergeToPdf,
  pdfToDocx,
  pdfToImages,
  readPptx,
  readWorkbook,
  rebuildPdf,
  renderPdfPage,
  slidesToHtml,
  workbookToPdf,
  wrapHtmlDocument,
  zipResults,
  type ImageFormat,
  type PageOp,
  type PdfCompressLevel,
} from "../lib/engines";
import { blocksToDocx, htmlToDocx, textToBlocks } from "../lib/docxgen";
import { runOcr, type OcrLang } from "../lib/ocr";
import { logConversion } from "../lib/prefs";
import { saveToLibrary } from "../lib/store";
import {
  baseName,
  downloadBlob,
  formatBytes,
  textToHtml,
  type NamedBlob,
} from "../lib/util";
import {
  Badge,
  ErrorNote,
  FileBadge,
  PrimaryButton,
  ProgressBar,
  ResultList,
  ScreenHeader,
  Spinner,
  type AppActions,
} from "./ui";

interface Props {
  tool: ToolDef;
  preset?: NamedBlob[];
  actions: AppActions;
  onSaved: () => void;
}

export function ToolScreen({ tool, preset, actions, onSaved }: Props) {
  if (tool.id === "pages") return <PagesTool tool={tool} preset={preset} actions={actions} onSaved={onSaved} />;
  if (tool.id === "ocr") return <OcrTool tool={tool} preset={preset} actions={actions} onSaved={onSaved} />;
  return <ConvertTool tool={tool} preset={preset} actions={actions} onSaved={onSaved} />;
}

function FileList({
  files,
  setFiles,
  reorder,
}: {
  files: NamedBlob[];
  setFiles: (f: NamedBlob[]) => void;
  reorder?: boolean;
}) {
  if (files.length === 0) return null;
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= files.length) return;
    const next = [...files];
    const a = next[i];
    const b = next[j];
    if (!a || !b) return;
    next[i] = b;
    next[j] = a;
    setFiles(next);
  };
  return (
    <ul className="mt-3 space-y-2" aria-label="الملفات المختارة">
      {files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm">
          <FileBadge name={f.name} type={f.blob.type} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold" dir="auto">
              {f.name}
            </p>
            <p className="text-xs text-[var(--dim)]">{formatBytes(f.blob.size)}</p>
          </div>
          {reorder && files.length > 1 && (
            <>
              <button type="button" aria-label={`رفع ${f.name}`} onClick={() => move(i, -1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]">
                <ArrowUp size={16} />
              </button>
              <button type="button" aria-label={`خفض ${f.name}`} onClick={() => move(i, 1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]">
                <ArrowDown size={16} />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label={`إزالة ${f.name}`}
            onClick={() => setFiles(files.filter((_, j) => j !== i))}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)] text-red-600"
          >
            <X size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function PickZone({
  tool,
  hasFiles,
  onPick,
}: {
  tool: ToolDef;
  hasFiles: boolean;
  onPick: (files: NamedBlob[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const list = Array.from(e.dataTransfer.files).map((f) => ({ name: f.name, blob: f as Blob }));
          if (list.length) onPick(tool.multiple ? list : list.slice(0, 1));
        }}
        aria-label={hasFiles ? "إضافة ملفات أخرى" : "اختر ملفًا"}
        className="flex w-full flex-col items-center gap-2 rounded-[18px] border-2 border-dashed border-[#d8d5e8] bg-[#fcfcfe] px-4 py-8 text-center transition active:scale-[0.99] dark:border-[var(--border)] dark:bg-[var(--surface)]"
      >
        {hasFiles ? <Plus size={30} className="text-[var(--accent)]" /> : <FileUp size={34} className="text-[var(--accent)]" />}
        <span className="text-lg font-extrabold">{hasFiles ? "إضافة ملفات أخرى" : "اختر ملفًا"}</span>
        <span dir="ltr" className="text-sm text-[var(--dim)]">
          {hasFiles ? "Ajouter des fichiers" : "Choisir un fichier"}
        </span>
        <span className="flex items-center gap-1.5" dir="ltr">
          <Badge label={tool.from.label} bg={tool.from.bg} small />
          <span className="text-[var(--dim)]">→</span>
          <Badge label={tool.to.label} bg={tool.to.bg} small />
        </span>
      </button>
      <input
        ref={input}
        type="file"
        className="hidden"
        aria-label="اختر ملفًا من الجهاز"
        accept={tool.accept}
        multiple={tool.multiple}
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []).map((f) => ({ name: f.name, blob: f as Blob }));
          if (list.length) onPick(list);
          e.target.value = "";
        }}
      />
    </>
  );
}

function OptionRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-sm">
      <span className="font-semibold">{label}</span>
      {children}
    </div>
  );
}

const selectClass =
  "rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 font-semibold text-[var(--text)]";

function ConvertTool({ tool, preset, actions, onSaved }: Props) {
  const [files, setFiles] = useState<NamedBlob[]>(preset ?? []);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);
  // options
  const [imgFormat, setImgFormat] = useState<ImageFormat>("jpg");
  const [quality, setQuality] = useState(tool.id === "compress-images" ? 70 : 88);
  const [maxDim, setMaxDim] = useState(tool.id === "compress-images" ? 1600 : 0);
  const [pdfImgFormat, setPdfImgFormat] = useState<"jpg" | "png">("jpg");
  const [pdfImgScale, setPdfImgScale] = useState(2);
  const [fitPage, setFitPage] = useState(false);
  const [pdfLevel, setPdfLevel] = useState<PdfCompressLevel>("balanced");

  const addFiles = (list: NamedBlob[]) => {
    setResults([]);
    setError("");
    setFiles(tool.multiple ? [...files, ...list] : list.slice(0, 1));
  };

  const run = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError("");
    setResults([]);
    setProgress(null);
    const onProgress = (done: number, total: number) => setProgress({ done, total });
    try {
      const out = await convert(tool.id, files, {
        imgFormat,
        quality: quality / 100,
        maxDim,
        pdfImgFormat,
        pdfImgScale,
        fitPage,
        pdfLevel,
        onProgress,
      });
      for (const r of out) {
        await saveToLibrary(r.name, r.blob);
        logConversion({
          name: r.name,
          from: tool.from.label,
          to: tool.to.label,
          size: r.blob.size,
        });
      }
      onSaved();
      setResults(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ أثناء التحويل. تحقق من الملف وحاول مجددًا.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const openSpecial = async () => {
    const file = files[0];
    if (!file) return;
    if (tool.id === "open") {
      actions.openViewer(file);
      return;
    }
    if (tool.id === "annotate") {
      actions.openAnnotate(file);
      return;
    }
    if (tool.id === "edit") {
      setBusy(true);
      setError("");
      try {
        const ext = file.name.split(".").pop()?.toLowerCase();
        let html = "";
        if (ext === "docx") html = await docxToHtml(file.blob);
        else if (ext === "pdf") html = textToHtml((await extractPdfText(file.blob)).text);
        else html = textToHtml(await file.blob.text());
        actions.openEditor({ title: baseName(file.name), html });
      } catch {
        setError("تعذّر فتح هذا الملف للتحرير.");
      } finally {
        setBusy(false);
      }
    }
  };

  const isSpecial = ["open", "edit", "annotate"].includes(tool.id);
  const actionLabel =
    tool.id === "open"
      ? "افتح الملف"
      : tool.id === "edit"
        ? "افتح في المحرر"
        : tool.id === "annotate"
          ? "ابدأ الكتابة والتوقيع"
          : tool.ar;

  return (
    <div className="pb-10">
      <ScreenHeader title={tool.ar} subtitle={tool.fr} onBack={actions.goBack} />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <p className="mb-4 text-[15px] leading-relaxed text-[var(--dim)]">{tool.desc}</p>
        <PickZone tool={tool} hasFiles={files.length > 0} onPick={addFiles} />
        <FileList files={files} setFiles={setFiles} reorder={tool.multiple} />

        {files.length > 0 && !isSpecial && (
          <div className="mt-4 space-y-2">
            {tool.id === "convert-images" && (
              <>
                <OptionRow label="الصيغة الجديدة">
                  <select aria-label="الصيغة الجديدة" className={selectClass} value={imgFormat} onChange={(e) => setImgFormat(e.target.value as ImageFormat)}>
                    <option value="jpg">JPG</option>
                    <option value="png">PNG</option>
                    <option value="webp">WebP</option>
                    <option value="bmp">BMP</option>
                  </select>
                </OptionRow>
                <OptionRow label={`الجودة ${quality}٪`}>
                  <input aria-label="جودة الصورة" type="range" min={30} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-36 accent-[var(--accent)]" />
                </OptionRow>
              </>
            )}
            {tool.id === "compress-images" && (
              <>
                <OptionRow label={`الجودة ${quality}٪`}>
                  <input aria-label="جودة الضغط" type="range" min={20} max={95} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-36 accent-[var(--accent)]" />
                </OptionRow>
                <OptionRow label="أقصى عرض/ارتفاع">
                  <select aria-label="أقصى أبعاد" className={selectClass} value={maxDim} onChange={(e) => setMaxDim(Number(e.target.value))}>
                    <option value={0}>الأصلي</option>
                    <option value={2400}>2400px</option>
                    <option value={1600}>1600px</option>
                    <option value={1200}>1200px</option>
                    <option value={800}>800px</option>
                  </select>
                </OptionRow>
              </>
            )}
            {tool.id === "pdf-images" && (
              <>
                <OptionRow label="صيغة الصور">
                  <select aria-label="صيغة الصور" className={selectClass} value={pdfImgFormat} onChange={(e) => setPdfImgFormat(e.target.value as "jpg" | "png")}>
                    <option value="jpg">JPG</option>
                    <option value="png">PNG</option>
                  </select>
                </OptionRow>
                <OptionRow label="الجودة">
                  <select aria-label="جودة الصور" className={selectClass} value={pdfImgScale} onChange={(e) => setPdfImgScale(Number(e.target.value))}>
                    <option value={1.5}>عادية</option>
                    <option value={2}>عالية</option>
                    <option value={3}>فائقة</option>
                  </select>
                </OptionRow>
              </>
            )}
            {tool.id === "pdf-compress" && (
              <OptionRow label="مستوى الضغط">
                <select aria-label="مستوى الضغط" className={selectClass} value={pdfLevel} onChange={(e) => setPdfLevel(e.target.value as PdfCompressLevel)}>
                  <option value="quality">جودة عالية</option>
                  <option value="balanced">متوازن (موصى به)</option>
                  <option value="max">أقصى ضغط</option>
                </select>
              </OptionRow>
            )}
            {tool.id === "images-pdf" && (
              <OptionRow label="حجم الصفحة">
                <select aria-label="حجم الصفحة" className={selectClass} value={fitPage ? "fit" : "a4"} onChange={(e) => setFitPage(e.target.value === "fit")}>
                  <option value="a4">A4</option>
                  <option value="fit">على مقاس الصورة</option>
                </select>
              </OptionRow>
            )}
          </div>
        )}

        {progress && <ProgressBar value={progress.done / Math.max(1, progress.total)} label={`جارٍ العمل… ${progress.done}/${progress.total}`} />}
        {busy && !progress && <Spinner />}
        <ErrorNote message={error} />

        {files.length > 0 && (
          <div className="mt-5">
            <PrimaryButton onClick={isSpecial ? openSpecial : run} disabled={busy}>
              {busy ? "جارٍ العمل…" : actionLabel}
            </PrimaryButton>
          </div>
        )}

        <ResultList results={results} actions={actions} />
        {results.length > 1 && (
          <button
            type="button"
            className="mt-3 w-full rounded-[16px] border border-[var(--border)] bg-[var(--surface)] py-3.5 font-extrabold shadow-sm"
            onClick={async () => {
              const zip = await zipResults(results, `${tool.id}-results.zip`);
              downloadBlob(zip.blob, zip.name);
            }}
          >
            تنزيل الكل في ملف ZIP ({results.length})
          </button>
        )}
        {(tool.id === "compress-images" || tool.id === "pdf-compress") && results.length > 0 && (
          <p className="mt-3 text-center text-sm text-[var(--dim)]">
            الحجم قبل: {formatBytes(files.reduce((s, f) => s + f.blob.size, 0))} ← بعد:{" "}
            {formatBytes(results.reduce((s, f) => s + f.blob.size, 0))}
          </p>
        )}
      </main>
    </div>
  );
}

export interface ConvertOpts {
  imgFormat: ImageFormat;
  quality: number;
  maxDim: number;
  pdfImgFormat: "jpg" | "png";
  pdfImgScale: number;
  fitPage: boolean;
  pdfLevel: PdfCompressLevel;
  onProgress: (done: number, total: number) => void;
}

export async function convert(id: string, files: NamedBlob[], opts: ConvertOpts): Promise<NamedBlob[]> {
  const first = files[0];
  if (!first) return [];
  const base = baseName(first.name);
  switch (id) {
    case "merge": {
      const blob = await mergeToPdf(files, opts.onProgress);
      return [{ name: files.length > 1 ? "merged.pdf" : `${base}.pdf`, blob }];
    }
    case "pdf-compress": {
      const blob = await compressPdf(first.blob, opts.pdfLevel, opts.onProgress);
      if (blob.size >= first.blob.size) {
        throw new Error("هذا PDF مضغوط أصلًا؛ الضغط لن يصغّر حجمه أكثر.");
      }
      return [{ name: `${base}-compressed.pdf`, blob }];
    }
    case "pdf-word":
      return [{ name: `${base}.docx`, blob: await pdfToDocx(first.blob) }];
    case "pdf-images": {
      const imgs = await pdfToImages(first.blob, opts.pdfImgFormat, opts.pdfImgScale, opts.onProgress);
      return imgs.map((im) => ({ name: `${base}-${im.name}`, blob: im.blob }));
    }
    case "pdf-text": {
      const { text } = await extractPdfText(first.blob);
      if (!text.trim()) throw new Error("لا يوجد نص قابل للاستخراج في هذا PDF (قد يكون صورًا ممسوحة). جرّب أداة OCR.");
      return [{ name: `${base}.txt`, blob: new Blob([text], { type: "text/plain;charset=utf-8" }) }];
    }
    case "word-pdf":
      return [{ name: `${base}.pdf`, blob: await htmlToPdf(await docxToHtml(first.blob)) }];
    case "word-text":
      return [{ name: `${base}.txt`, blob: new Blob([await docxToText(first.blob)], { type: "text/plain;charset=utf-8" }) }];
    case "word-html": {
      const html = wrapHtmlDocument(base, await docxToHtml(first.blob));
      return [{ name: `${base}.html`, blob: new Blob([html], { type: "text/html;charset=utf-8" }) }];
    }
    case "images-pdf": {
      const blob = await imagesToPdf(files.map((f) => f.blob), { fitPage: opts.fitPage, margin: 24 }, opts.onProgress);
      return [{ name: files.length > 1 ? "images.pdf" : `${base}.pdf`, blob }];
    }
    case "convert-images": {
      const out: NamedBlob[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (!f) continue;
        const blob = await convertImage(f.blob, opts.imgFormat, opts.quality, 0);
        out.push({ name: `${baseName(f.name)}.${opts.imgFormat}`, blob });
        opts.onProgress(i + 1, files.length);
      }
      return out;
    }
    case "compress-images": {
      const out: NamedBlob[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (!f) continue;
        const blob = await convertImage(f.blob, "jpg", opts.quality, opts.maxDim);
        out.push({ name: `${baseName(f.name)}-compressed.jpg`, blob });
        opts.onProgress(i + 1, files.length);
      }
      return out;
    }
    case "excel-pdf":
      return [{ name: `${base}.pdf`, blob: await workbookToPdf(first.blob) }];
    case "excel-csv": {
      const sheets = await readWorkbook(first.blob);
      return sheets.map((s) => ({
        name: sheets.length > 1 ? `${base}-${s.name}.csv` : `${base}.csv`,
        // BOM so Excel opens Arabic CSV correctly.
        blob: new Blob(["\uFEFF" + s.csv], { type: "text/csv;charset=utf-8" }),
      }));
    }
    case "csv-excel":
      return [{ name: `${base}.xlsx`, blob: await csvToXlsx(first.blob) }];
    case "ppt-pdf": {
      const slides = await readPptx(first.blob);
      if (slides.length === 0) throw new Error("تعذّر قراءة الشرائح من هذا الملف.");
      return [{ name: `${base}.pdf`, blob: await htmlToPdf(slidesToHtml(slides), { landscape: true }) }];
    }
    case "text-pdf":
      return [{ name: `${base}.pdf`, blob: await htmlToPdf(textToHtml(await first.blob.text())) }];
    case "text-word": {
      const text = await first.blob.text();
      return [{ name: `${base}.docx`, blob: await blocksToDocx(textToBlocks(text)) }];
    }
    default:
      throw new Error("أداة غير معروفة");
  }
}

// ------------------------------------------------------------ Pages editor

interface PageState {
  index: number;
  rotation: number;
  thumb: string;
}

function PagesTool({ tool, preset, actions, onSaved }: Props) {
  const [file, setFile] = useState<NamedBlob | null>(preset?.[0] ?? null);
  const [pages, setPages] = useState<PageState[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    setBusy(true);
    setError("");
    (async () => {
      try {
        const pdf = await loadPdf(file.blob);
        const thumbs: PageState[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1 });
          const scale = 220 / viewport.width;
          const canvas = await renderPdfPage(pdf, i, scale);
          thumbs.push({ index: i - 1, rotation: 0, thumb: canvas.toDataURL("image/jpeg", 0.75) });
          if (!cancelled) setPages([...thumbs]);
        }
      } catch {
        if (!cancelled) setError("تعذّر فتح هذا PDF.");
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [file]);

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
    if (!file || pages.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const ops: PageOp[] = pages.map((p) => ({ index: p.index, rotation: p.rotation }));
      const blob = await rebuildPdf(file.blob, ops);
      const name = `${baseName(file.name)}-edited.pdf`;
      await saveToLibrary(name, blob);
      onSaved();
      setResults([{ name, blob }]);
    } catch {
      setError("تعذّر إنشاء PDF الجديد.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-10">
      <ScreenHeader title={tool.ar} subtitle={tool.fr} onBack={actions.goBack} />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <p className="mb-4 text-[15px] leading-relaxed text-[var(--dim)]">{tool.desc}</p>
        {!file && <PickZone tool={tool} hasFiles={false} onPick={(l) => setFile(l[0] ?? null)} />}
        {file && (
          <>
            <div className="mb-3 flex items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm">
              <FileBadge name={file.name} />
              <p className="min-w-0 flex-1 truncate font-semibold" dir="auto">
                {file.name}
              </p>
              <span className="text-sm text-[var(--dim)]">{pages.length} صفحة</span>
              <button
                type="button"
                aria-label="اختر ملفًا آخر"
                onClick={() => {
                  setFile(null);
                  setPages([]);
                  setResults([]);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]"
              >
                <X size={16} />
              </button>
            </div>
            {busy && pages.length === 0 && <Spinner label="جارٍ تحميل الصفحات…" />}
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {pages.map((p, i) => (
                <div key={`${p.index}-${i}`} className="rounded-2xl bg-[var(--surface)] p-2 shadow-sm">
                  <div className="relative overflow-hidden rounded-lg bg-white">
                    <img
                      src={p.thumb}
                      alt={`صفحة ${p.index + 1}`}
                      className="h-32 w-full object-contain transition-transform"
                      style={{ transform: `rotate(${p.rotation}deg)` }}
                    />
                    <span className="absolute bottom-1 start-1 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {p.index + 1}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between" dir="ltr">
                    <button type="button" aria-label={`نقل الصفحة ${p.index + 1} قبل`} onClick={() => move(i, -1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-2)]">
                      <ArrowUp size={14} className="-rotate-90" />
                    </button>
                    <button
                      type="button"
                      aria-label={`تدوير الصفحة ${p.index + 1}`}
                      onClick={() => setPages(pages.map((q, j) => (j === i ? { ...q, rotation: (q.rotation + 90) % 360 } : q)))}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-2)]"
                    >
                      <RotateCw size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف الصفحة ${p.index + 1}`}
                      onClick={() => setPages(pages.filter((_, j) => j !== i))}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-2)] text-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                    <button type="button" aria-label={`نقل الصفحة ${p.index + 1} بعد`} onClick={() => move(i, 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-2)]">
                      <ArrowDown size={14} className="-rotate-90" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {pages.length === 0 && !busy && (
              <p className="py-6 text-center text-[var(--dim)]">حذفت كل الصفحات. اختر ملفًا آخر للبدء من جديد.</p>
            )}
            <ErrorNote message={error} />
            {pages.length > 0 && (
              <div className="mt-5">
                <PrimaryButton onClick={exportPdf} disabled={busy}>
                  {busy ? "جارٍ العمل…" : `حفظ PDF (${pages.length} صفحة)`}
                </PrimaryButton>
              </div>
            )}
            <ResultList results={results} actions={actions} />
          </>
        )}
      </main>
    </div>
  );
}

// -------------------------------------------------------------------- OCR

function OcrTool({ tool, preset, actions, onSaved }: Props) {
  const [file, setFile] = useState<NamedBlob | null>(preset?.[0] ?? null);
  const [preview, setPreview] = useState("");
  const [lang, setLang] = useState<OcrLang>("ara+eng");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [text, setText] = useState("");

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file.blob);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    setText("");
    setProgress(0);
    setStatus("جارٍ تحميل محرك OCR (مرة واحدة فقط)…");
    try {
      const result = await runOcr(file.blob, lang, (s, p) => {
        setProgress(p);
        setStatus(
          s === "recognizing text"
            ? "جارٍ قراءة النص…"
            : s.includes("loading")
              ? "جارٍ تحميل بيانات اللغة (مرة واحدة فقط)…"
              : "جارٍ العمل…",
        );
      });
      if (!result) setError("لم يتم العثور على نص واضح في الصورة. جرّب صورة أوضح أو لغة أخرى.");
      setText(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر استخراج النص.");
    } finally {
      setBusy(false);
      setStatus("");
    }
  };

  const saveText = async (asDocx: boolean) => {
    const base = file ? baseName(file.name) : "ocr";
    const name = asDocx ? `${base}-text.docx` : `${base}-text.txt`;
    const blob = asDocx
      ? await htmlToDocx(textToHtml(text))
      : new Blob([text], { type: "text/plain;charset=utf-8" });
    await saveToLibrary(name, blob);
    onSaved();
    downloadBlob(blob, name);
    actions.notify("تم الحفظ في «ملفاتي» وبدأ التنزيل");
  };

  return (
    <div className="pb-10">
      <ScreenHeader title={tool.ar} subtitle={tool.fr} onBack={actions.goBack} />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <p className="mb-4 text-[15px] leading-relaxed text-[var(--dim)]">
          {tool.desc} الصورة تُعالج على جهازك ولا تُرفع؛ محرك OCR وبيانات اللغة يُحمَّلان مرة واحدة عند أول استعمال.
        </p>
        {!file && <PickZone tool={tool} hasFiles={false} onPick={(l) => setFile(l[0] ?? null)} />}
        {file && (
          <>
            <div className="relative overflow-hidden rounded-[20px] bg-[var(--surface)] shadow-sm">
              {preview && <img src={preview} alt="الصورة المختارة" className="max-h-80 w-full object-contain" />}
              <button
                type="button"
                aria-label="اختر صورة أخرى"
                onClick={() => {
                  setFile(null);
                  setText("");
                }}
                className="absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-3">
              <OptionRow label="لغة النص">
                <select aria-label="لغة النص" className={selectClass} value={lang} onChange={(e) => setLang(e.target.value as OcrLang)}>
                  <option value="ara+eng">العربية + English</option>
                  <option value="ara">العربية</option>
                  <option value="ara+fra">العربية + Français</option>
                  <option value="fra">Français</option>
                  <option value="eng">English</option>
                </select>
              </OptionRow>
            </div>
            {busy && <ProgressBar value={progress} label={status} />}
            <ErrorNote message={error} />
            <div className="mt-4">
              <PrimaryButton onClick={run} disabled={busy}>
                {busy ? "جارٍ القراءة…" : "استخرج النص"}
              </PrimaryButton>
            </div>
            {text && (
              <section aria-label="النص المستخرج" className="mt-5">
                <label htmlFor="ocr-text" className="mb-2 block font-extrabold">
                  النص المستخرج (قابل للتحرير)
                </label>
                <textarea
                  id="ocr-text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={10}
                  dir="auto"
                  className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 leading-relaxed shadow-sm"
                />
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] py-3 font-bold shadow-sm"
                    onClick={async () => {
                      await navigator.clipboard.writeText(text).catch(() => undefined);
                      actions.notify("تم نسخ النص");
                    }}
                  >
                    <Copy size={17} /> نسخ
                  </button>
                  <button
                    type="button"
                    className="flex items-center justify-center gap-2 rounded-2xl bg-[var(--surface)] py-3 font-bold shadow-sm"
                    onClick={() => actions.openEditor({ title: "نص مستخرج", html: textToHtml(text) })}
                  >
                    <Pencil size={17} /> فتح في المحرر
                  </button>
                  <button type="button" className="rounded-2xl bg-[var(--surface)] py-3 font-bold shadow-sm" onClick={() => saveText(false)}>
                    حفظ TXT
                  </button>
                  <button type="button" className="rounded-2xl bg-[var(--surface)] py-3 font-bold shadow-sm" onClick={() => saveText(true)}>
                    حفظ Word
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
