import { ExternalLink, Film, Image as ImageIcon, Music, PenLine, Pencil, Play, Share2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  docxToHtml,
  extractPdfText,
  loadPdf,
  readPptx,
  readWorkbook,
  renderPdfPage,
  slidesToHtml,
  type SheetData,
} from "../lib/engines";
import { saveToLibrary } from "../lib/store";
import { DeviceStorage, nativeUrl } from "../lib/native";
import { baseName, formatBytes, kindOf, textToHtml, type NamedBlob } from "../lib/util";
import { SaveResult } from "./SaveResult";
import { ErrorNote, FileBadge, ScreenHeader, Spinner, type AppActions } from "./ui";
import { sanitizeHtml } from "../lib/sanitize";

const TOOL_SUGGESTIONS: Record<string, string[]> = {
  pdf: ["pages", "pdf-word", "pdf-images", "pdf-text", "merge"],
  word: ["word-pdf", "word-text", "word-html"],
  excel: ["excel-pdf", "excel-csv"],
  csv: ["csv-excel"],
  ppt: ["ppt-pdf"],
  image: ["images-pdf", "compress-images", "convert-images", "ocr"],
  text: ["text-pdf", "text-word"],
  html: [],
  video: [],
  audio: [],
  archive: [],
  other: [],
};

import { toolById } from "../tools";

export function Viewer({
  file,
  actions,
}: {
  file: NamedBlob;
  actions: AppActions;
}) {
  const kind = kindOf(file.name, file.blob.type);
  // ملف من الهاتف: يُعرض من مساره دون نسخ محتواه في الذاكرة
  const nativePath = file.nativePath;
  const fileSize = file.size ?? file.blob.size;
  const isLargeVideo = kind === "video" && fileSize > 100 * 1024 * 1024;
  const isHugeImage = kind === "image" && fileSize > 50 * 1024 * 1024;
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [html, setHtml] = useState("");
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const [imgUrl, setImgUrl] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [showSave, setShowSave] = useState(false);
  const [playInline, setPlayInline] = useState(false);
  const [showHugeImage, setShowHugeImage] = useState(false);
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const pdfPagesRef = useRef<HTMLDivElement>(null);
  // مصفوفة ثابتة حتى لا تُصفَّر حالة لوحة الحفظ عند كل إعادة رسم
  const saveResults = useMemo(() => [file], [file]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setHtml("");
    setSheets([]);
    setShowSave(false);
    setPlayInline(false);
    setShowHugeImage(false);
    (async () => {
      try {
        if (kind === "pdf") {
          const pdf = await loadPdf(file.blob);
          if (cancelled) return;
          setPageCount(pdf.numPages);
          const container = pdfPagesRef.current;
          if (container) {
            container.innerHTML = "";
            const width = Math.min(container.clientWidth || 700, 900);
            for (let i = 1; i <= pdf.numPages; i++) {
              const page = await pdf.getPage(i);
              const vp = page.getViewport({ scale: 1 });
              const scale = (width * Math.min(2, window.devicePixelRatio || 1)) / vp.width;
              const canvas = await renderPdfPage(pdf, i, scale);
              canvas.style.width = "100%";
              canvas.style.height = "auto";
              canvas.className = "mb-3 rounded-xl bg-white shadow-sm";
              canvas.setAttribute("aria-label", `صفحة ${i}`);
              if (cancelled) return;
              container.appendChild(canvas);
              if (i === 1) setLoading(false);
            }
          }
        } else if (kind === "word") {
          setHtml(await docxToHtml(file.blob));
        } else if (kind === "excel" || kind === "csv") {
          setSheets(await readWorkbook(file.blob));
        } else if (kind === "ppt") {
          setHtml(slidesToHtml(await readPptx(file.blob)));
        } else if (nativePath && kind !== "image" && kind !== "video" && kind !== "audio") {
          // ملف كبير على الهاتف: لا يُحمَّل داخل التطبيق
          setError("ملف كبير على الهاتف، افتحه ببرنامج آخر حتى لا يثقل التطبيق.");
        } else if (kind === "image" || kind === "video" || kind === "audio") {
          if (!nativePath) setImgUrl(URL.createObjectURL(file.blob));
        } else if (kind === "text") {
          setHtml(textToHtml(await file.blob.text()));
        } else if (kind === "html") {
          setHtml(await file.blob.text());
        } else {
          setError("لا يمكن معاينة هذه الصيغة هنا، لكن يمكنك حفظه على الهاتف أو مشاركته خارجيًا.");
        }
      } catch {
        if (!cancelled) setError("تعذّرت معاينة هذا الملف. قد تكون الصيغة غير مدعومة أو الملف تالفًا.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  useEffect(() => {
    return () => {
      if (imgUrl) URL.revokeObjectURL(imgUrl);
    };
  }, [imgUrl]);

  // إيقاف التشغيل وتحرير الموارد عند مغادرة المعاينة
  useEffect(() => {
    return () => {
      const el = mediaRef.current;
      if (el) {
        el.pause();
        el.removeAttribute("src");
        el.load();
      }
    };
  }, [file]);

  const mediaUrl = nativePath ? nativeUrl(nativePath) : imgUrl;

  const openWithNative = async () => {
    if (!nativePath) return;
    try {
      await DeviceStorage.openWith({ path: nativePath });
    } catch {
      setError("تعذّر فتح الملف ببرنامج آخر على هذا الهاتف.");
    }
  };

  const shareNative = async () => {
    if (!nativePath) return;
    try {
      await DeviceStorage.share({ path: nativePath });
    } catch {
      setError("تعذّرت مشاركة الملف من هذا الهاتف.");
    }
  };

  const openInEditor = async () => {
    try {
      let editorHtml = html;
      if (kind === "pdf") editorHtml = textToHtml((await extractPdfText(file.blob)).text);
      if (kind === "excel" || kind === "csv") {
        const sheet = sheets[activeSheet];
        editorHtml = sheet ? `<h2>${sheet.name}</h2>${sheet.html}` : "";
      }
      actions.openEditor({ title: baseName(file.name), html: editorHtml });
    } catch {
      setError("تعذّر فتح الملف في المحرر.");
    }
  };

  const suggestions = (TOOL_SUGGESTIONS[kind] ?? [])
    .map((id) => toolById(id))
    .filter((t): t is NonNullable<typeof t> => !!t);

  return (
    <div className="pb-10">
      <ScreenHeader
        title={file.name}
        subtitle={`${formatBytes(fileSize)}${kind === "pdf" && pageCount ? ` · ${pageCount} صفحة` : ""}`}
        onBack={actions.goBack}
        right={
          <button
            type="button"
            aria-label="حفظ على الهاتف أو مشاركة خارجيًا"
            aria-expanded={showSave}
            onClick={() => setShowSave(!showSave)}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-sm font-bold text-[var(--on-accent)]"
          >
            <Share2 size={16} />
            حفظ/مشاركة
          </button>
        }
      />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <FileBadge name={file.name} type={file.blob.type} />
          {(kind === "word" || kind === "pdf" || kind === "text" || kind === "excel" || kind === "ppt") && (
            <button
              type="button"
              onClick={openInEditor}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-4 py-2 font-bold shadow-sm"
            >
              <Pencil size={16} /> تحرير
            </button>
          )}
          {(kind === "pdf" || kind === "image") && (
            <button
              type="button"
              onClick={() => actions.openAnnotate(file)}
              className="flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-4 py-2 font-bold shadow-sm"
            >
              <PenLine size={16} /> كتابة وتوقيع
            </button>
          )}
          {suggestions.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={() => actions.openTool(tool.id, [file])}
              className="rounded-full bg-[var(--surface)] px-4 py-2 font-bold shadow-sm"
            >
              {tool.ar}
            </button>
          ))}
        </div>

        {showSave && (
          <div className="mb-4">
            {/* الملف قد لا يكون في «ملفاتي» (من الهاتف مثلًا)، لذا زر حفظها فيها مفعّل */}
            {nativePath ? (
              <div className="flex flex-wrap gap-2 rounded-2xl bg-[var(--surface)] p-4 shadow-sm">
                <button
                  type="button"
                  onClick={() => void shareNative()}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2.5 font-bold text-[var(--on-accent)]"
                >
                  <Share2 size={16} /> مشاركة خارجيًا
                </button>
                <button
                  type="button"
                  onClick={() => void openWithNative()}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-4 py-2.5 font-bold shadow-sm ring-1 ring-[var(--border)]"
                >
                  <ExternalLink size={16} /> فتح ببرنامج آخر
                </button>
              </div>
            ) : (
              <SaveResult
                results={saveResults}
                notify={actions.notify}
                savedInLibrary={false}
                onSaveToLibrary={async () => {
                  await saveToLibrary(file.name, file.blob);
                }}
              />
            )}
          </div>
        )}

        {loading && <Spinner label="جارٍ فتح الملف…" />}
        <ErrorNote message={error} />
        {nativePath && error && (
          <button
            type="button"
            onClick={() => void openWithNative()}
            className="mb-4 flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]"
          >
            <ExternalLink size={16} /> فتح ببرنامج آخر
          </button>
        )}

        {kind === "pdf" && <div ref={pdfPagesRef} aria-label="صفحات PDF" />}

        {kind === "image" && mediaUrl && (!isHugeImage || showHugeImage) && (
          <img
            src={mediaUrl}
            alt={file.name}
            loading="lazy"
            decoding="async"
            className="max-h-[70dvh] w-full rounded-2xl bg-[var(--surface)] object-contain shadow-sm"
          />
        )}
        {kind === "image" && isHugeImage && !showHugeImage && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-10 text-center shadow-sm">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent)]/10 text-[var(--accent)]">
              <ImageIcon size={30} />
            </span>
            <p className="max-w-full truncate font-bold" dir="auto">{file.name}</p>
            <p className="text-sm text-[var(--dim)]">{formatBytes(fileSize)} · صورة كبيرة، اضغط لعرضها</p>
            <button
              type="button"
              onClick={() => setShowHugeImage(true)}
              className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]"
            >
              عرض الصورة
            </button>
          </div>
        )}

        {kind === "video" && !playInline && (
          <div className="overflow-hidden rounded-2xl bg-black shadow-sm">
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 px-4 text-center text-white">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/15">
                <Film size={30} />
              </span>
              <p className="max-w-full truncate font-bold" dir="auto">{file.name}</p>
              <p className="text-sm text-white/70">{formatBytes(fileSize)}</p>
              {isLargeVideo && (
                <p className="text-sm text-white/70">
                  فيديو كبير، يُفضَّل تشغيله بمشغل الهاتف حتى لا يثقل التطبيق
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-2 bg-[var(--surface)] p-4">
              {nativePath && (
                <button
                  type="button"
                  onClick={() => void openWithNative()}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-[var(--on-accent)]"
                >
                  <ExternalLink size={16} /> تشغيل ببرنامج آخر
                </button>
              )}
              {!isLargeVideo && (
                <button
                  type="button"
                  onClick={() => setPlayInline(true)}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-5 py-2.5 font-bold shadow-sm ring-1 ring-[var(--border)]"
                >
                  <Play size={16} /> تشغيل هنا
                </button>
              )}
            </div>
          </div>
        )}
        {kind === "video" && playInline && mediaUrl && (
          <video
            ref={(el) => { mediaRef.current = el; }}
            src={mediaUrl}
            controls
            autoPlay
            playsInline
            preload="none"
            className="aspect-video w-full rounded-2xl bg-black object-contain shadow-sm"
            aria-label={file.name}
          />
        )}

        {kind === "audio" && mediaUrl && (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-8 shadow-sm">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent)]/10 text-[var(--accent)]">
              <Music size={30} />
            </span>
            <audio
              ref={(el) => { mediaRef.current = el; }}
              src={mediaUrl}
              controls
              preload="none"
              className="w-full max-w-full"
              aria-label={file.name}
            />
            {nativePath && (
              <button
                type="button"
                onClick={() => void openWithNative()}
                className="flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-5 py-2.5 font-bold shadow-sm ring-1 ring-[var(--border)]"
              >
                <ExternalLink size={16} /> تشغيل ببرنامج آخر
              </button>
            )}
          </div>
        )}

        {(kind === "excel" || kind === "csv") && sheets.length > 0 && (
          <div>
            {sheets.length > 1 && (
              <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
                {sheets.map((s, i) => (
                  <button
                    key={s.name}
                    type="button"
                    aria-label={`ورقة ${s.name}`}
                    onClick={() => setActiveSheet(i)}
                    className={`shrink-0 rounded-full px-4 py-2 font-bold shadow-sm ${
                      i === activeSheet
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "bg-[var(--surface)]"
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
            <div className="overflow-x-auto rounded-2xl bg-[var(--surface)] p-3 shadow-sm">
              <table className="sheet-table" dir="auto">
                <tbody>
                  {(sheets[activeSheet]?.rows ?? []).slice(0, 300).map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => (
                        <td key={ci}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {(sheets[activeSheet]?.rows.length ?? 0) > 300 && (
                <p className="pt-2 text-sm text-[var(--dim)]">يُعرض أول 300 سطر فقط في المعاينة.</p>
              )}
            </div>
          </div>
        )}

        {html && kind !== "excel" && kind !== "csv" && (
          <article
            className="doc-body rounded-2xl bg-[var(--surface)] p-5 shadow-sm"
            dir="auto"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }}
          />
        )}
      </main>
    </div>
  );
}
