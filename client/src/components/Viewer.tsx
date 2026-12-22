import { PenLine, Pencil, Share2 } from "lucide-react";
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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [html, setHtml] = useState("");
  const [sheets, setSheets] = useState<SheetData[]>([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const [imgUrl, setImgUrl] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [showSave, setShowSave] = useState(false);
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
        } else if (kind === "image" || kind === "video" || kind === "audio") {
          setImgUrl(URL.createObjectURL(file.blob));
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
        subtitle={`${formatBytes(file.blob.size)}${kind === "pdf" && pageCount ? ` · ${pageCount} صفحة` : ""}`}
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
            <SaveResult
              results={saveResults}
              notify={actions.notify}
              savedInLibrary={false}
              onSaveToLibrary={async () => {
                await saveToLibrary(file.name, file.blob);
              }}
            />
          </div>
        )}

        {loading && <Spinner label="جارٍ فتح الملف…" />}
        <ErrorNote message={error} />

        {kind === "pdf" && <div ref={pdfPagesRef} aria-label="صفحات PDF" />}

        {kind === "image" && imgUrl && (
          <img src={imgUrl} alt={file.name} className="w-full rounded-2xl bg-[var(--surface)] object-contain shadow-sm" />
        )}
        {kind === "video" && imgUrl && (
          <video src={imgUrl} controls className="w-full rounded-2xl bg-black shadow-sm" aria-label={file.name} />
        )}
        {kind === "audio" && imgUrl && (
          <audio src={imgUrl} controls className="w-full" aria-label={file.name} />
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
