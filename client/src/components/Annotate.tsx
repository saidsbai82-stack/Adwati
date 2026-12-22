import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Highlighter,
  PenLine,
  PenTool,
  Type,
  Undo2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { loadPdf, renderPdfPage, replacePdfPages, type PdfDoc } from "../lib/engines";
import { saveToLibrary } from "../lib/store";
import { baseName, canvasToBlob, kindOf, loadImage, type NamedBlob } from "../lib/util";
import { SaveResult } from "./SaveResult";
import { ErrorNote, PrimaryButton, ResultList, ScreenHeader, Spinner, type AppActions } from "./ui";

type Tool = "pen" | "highlight" | "text" | "signature";

export function Annotate({
  file,
  actions,
  onSaved,
}: {
  file: NamedBlob;
  actions: AppActions;
  onSaved: () => void;
}) {
  const kind = kindOf(file.name, file.blob.type);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<PdfDoc | null>(null);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState("#1d4ed8");
  const [width, setWidth] = useState(4);
  const [fontSize, setFontSize] = useState(28);
  const [pendingText, setPendingText] = useState<{ x: number; y: number } | null>(null);
  const [textValue, setTextValue] = useState("");
  const [showSigPad, setShowSigPad] = useState(false);
  const [signature, setSignature] = useState<HTMLImageElement | null>(null);
  const [results, setResults] = useState<NamedBlob[]>([]);
  const [busy, setBusy] = useState(false);
  const drawing = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const undoStack = useRef<string[]>([]);
  const pageOverlays = useRef<Map<number, string>>(new Map());
  const dirtyPages = useRef<Set<number>>(new Set());

  const setupCanvases = (w: number, h: number) => {
    const base = baseRef.current;
    const overlay = overlayRef.current;
    if (!base || !overlay) return;
    base.width = w;
    base.height = h;
    overlay.width = w;
    overlay.height = h;
  };

  const restoreOverlay = async (pageNum: number) => {
    const overlay = overlayRef.current;
    const ctx = overlay?.getContext("2d");
    if (!overlay || !ctx) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    const saved = pageOverlays.current.get(pageNum);
    if (saved) {
      const img = new Image();
      img.src = saved;
      await img.decode().catch(() => undefined);
      ctx.drawImage(img, 0, 0, overlay.width, overlay.height);
    }
    undoStack.current = [];
  };

  const saveCurrentOverlay = () => {
    const overlay = overlayRef.current;
    if (overlay) pageOverlays.current.set(page, overlay.toDataURL("image/png"));
  };

  const showPage = async (pageNum: number) => {
    setLoading(true);
    try {
      if (kind === "pdf") {
        if (!pdfRef.current) {
          pdfRef.current = await loadPdf(file.blob);
          setPageCount(pdfRef.current.numPages);
        }
        const pdfPage = await pdfRef.current.getPage(pageNum);
        const vp = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(2.2, 1400 / vp.width);
        const canvas = await renderPdfPage(pdfRef.current, pageNum, scale);
        setupCanvases(canvas.width, canvas.height);
        baseRef.current?.getContext("2d")?.drawImage(canvas, 0, 0);
      } else {
        const img = await loadImage(file.blob);
        const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.round(img.naturalWidth * scale);
        const h = Math.round(img.naturalHeight * scale);
        setupCanvases(w, h);
        const ctx = baseRef.current?.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
        }
      }
      await restoreOverlay(pageNum);
    } catch {
      setError("تعذّر فتح الملف للكتابة عليه.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void showPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const goToPage = async (next: number) => {
    if (next < 1 || next > pageCount || next === page) return;
    saveCurrentOverlay();
    setPage(next);
    await showPage(next);
  };

  const pointFromEvent = (e: React.PointerEvent) => {
    const overlay = overlayRef.current;
    if (!overlay) return { x: 0, y: 0 };
    const rect = overlay.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * overlay.width,
      y: ((e.clientY - rect.top) / rect.height) * overlay.height,
    };
  };

  const pushUndo = () => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    undoStack.current.push(overlay.toDataURL("image/png"));
    if (undoStack.current.length > 25) undoStack.current.shift();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const overlay = overlayRef.current;
    const ctx = overlay?.getContext("2d");
    if (!overlay || !ctx) return;
    const p = pointFromEvent(e);
    if (tool === "text") {
      setPendingText(p);
      return;
    }
    if (tool === "signature") {
      if (!signature) {
        setShowSigPad(true);
        return;
      }
      pushUndo();
      const w = overlay.width * 0.32;
      const h = (signature.naturalHeight / signature.naturalWidth) * w;
      ctx.drawImage(signature, p.x - w / 2, p.y - h / 2, w, h);
      dirtyPages.current.add(page);
      return;
    }
    pushUndo();
    drawing.current = true;
    lastPoint.current = p;
    overlay.setPointerCapture(e.pointerId);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (tool === "highlight") {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = width * 6;
    } else {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
    }
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.1, p.y + 0.1);
    ctx.stroke();
    dirtyPages.current.add(page);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const ctx = overlayRef.current?.getContext("2d");
    const last = lastPoint.current;
    if (!ctx || !last) return;
    const p = pointFromEvent(e);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastPoint.current = p;
  };

  const endStroke = () => {
    drawing.current = false;
    lastPoint.current = null;
    const ctx = overlayRef.current?.getContext("2d");
    if (ctx) ctx.globalAlpha = 1;
  };

  const undo = async () => {
    const prev = undoStack.current.pop();
    const overlay = overlayRef.current;
    const ctx = overlay?.getContext("2d");
    if (!overlay || !ctx || prev === undefined) return;
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (prev) {
      const img = new Image();
      img.src = prev;
      await img.decode().catch(() => undefined);
      ctx.drawImage(img, 0, 0, overlay.width, overlay.height);
    }
  };

  const clearPage = () => {
    pushUndo();
    const overlay = overlayRef.current;
    overlay?.getContext("2d")?.clearRect(0, 0, overlay.width, overlay.height);
  };

  const placeText = () => {
    const ctx = overlayRef.current?.getContext("2d");
    if (!ctx || !pendingText || !textValue.trim()) return;
    pushUndo();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.font = `700 ${fontSize}px "Segoe UI", Tahoma, sans-serif`;
    ctx.textBaseline = "middle";
    const isRtl = /[\u0600-\u06FF]/.test(textValue);
    ctx.direction = isRtl ? "rtl" : "ltr";
    ctx.textAlign = isRtl ? "right" : "left";
    ctx.fillText(textValue, pendingText.x, pendingText.y);
    dirtyPages.current.add(page);
    setPendingText(null);
    setTextValue("");
  };

  const compositeCurrent = async (): Promise<Blob> => {
    const base = baseRef.current;
    const overlay = overlayRef.current;
    if (!base || !overlay) throw new Error("canvas unavailable");
    const out = document.createElement("canvas");
    out.width = base.width;
    out.height = base.height;
    const ctx = out.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(base, 0, 0);
    ctx.drawImage(overlay, 0, 0);
    return canvasToBlob(out, "image/jpeg", 0.92);
  };

  const exportResult = async () => {
    setBusy(true);
    setError("");
    try {
      saveCurrentOverlay();
      const base = baseName(file.name);
      let blob: Blob;
      let name: string;
      if (kind === "pdf") {
        const replacements = new Map<number, Blob>();
        const currentPage = page;
        for (const p of dirtyPages.current) {
          await showPage(p);
          replacements.set(p - 1, await compositeCurrent());
        }
        if (replacements.size === 0) {
          setError("لم تكتب شيئًا بعد. ارسم أو اكتب أو وقّع أولًا.");
          setBusy(false);
          return;
        }
        blob = await replacePdfPages(file.blob, replacements);
        name = `${base}-signed.pdf`;
        setPage(currentPage);
        await showPage(currentPage);
      } else {
        blob = await compositeCurrent();
        name = `${base}-edited.jpg`;
      }
      await saveToLibrary(name, blob);
      onSaved();
      setResults([{ name, blob }]);
    } catch {
      setError("تعذّر حفظ النتيجة.");
    } finally {
      setBusy(false);
    }
  };

  const toolBtn = (t: Tool, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={tool === t}
      onClick={() => {
        setTool(t);
        if (t === "signature" && !signature) setShowSigPad(true);
      }}
      className={`flex flex-col items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold ${
        tool === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface-2)]"
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="pb-10">
      <ScreenHeader title="كتابة وتوقيع" subtitle="Écrire et signer" onBack={actions.goBack} />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <p className="mb-3 truncate text-sm text-[var(--dim)]" dir="auto">
          {file.name}
        </p>

        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-[20px] bg-[var(--surface)] p-3 shadow-sm">
          {toolBtn("pen", "قلم", <PenLine size={19} />)}
          {toolBtn("highlight", "تظليل", <Highlighter size={19} />)}
          {toolBtn("text", "نص", <Type size={19} />)}
          {toolBtn("signature", "توقيع", <PenTool size={19} />)}
          <label className="flex flex-col items-center gap-1 rounded-2xl bg-[var(--surface-2)] px-3 py-2 text-xs font-bold" aria-label="اللون">
            <span className="h-[19px] w-[19px] rounded-full border border-black/10" style={{ background: color }} />
            اللون
            <input type="color" aria-label="اختر اللون" value={color} onChange={(e) => setColor(e.target.value)} className="sr-only" />
          </label>
          <div className="flex flex-col gap-1 px-1">
            <label htmlFor="stroke-width" className="text-xs font-bold">
              السمك
            </label>
            <input id="stroke-width" type="range" min={2} max={14} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="w-20 accent-[var(--accent)]" />
          </div>
          {tool === "text" && (
            <div className="flex flex-col gap-1 px-1">
              <label htmlFor="font-size" className="text-xs font-bold">
                حجم الخط
              </label>
              <input id="font-size" type="range" min={16} max={72} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} className="w-20 accent-[var(--accent)]" />
            </div>
          )}
          <button type="button" aria-label="تراجع" onClick={undo} className="flex flex-col items-center gap-1 rounded-2xl bg-[var(--surface-2)] px-3 py-2 text-xs font-bold">
            <Undo2 size={19} />
            تراجع
          </button>
          <button type="button" aria-label="مسح الصفحة" onClick={clearPage} className="flex flex-col items-center gap-1 rounded-2xl bg-[var(--surface-2)] px-3 py-2 text-xs font-bold text-red-600">
            <Eraser size={19} />
            مسح
          </button>
          {signature && (
            <button type="button" onClick={() => setShowSigPad(true)} className="rounded-2xl bg-[var(--surface-2)] px-3 py-2 text-xs font-bold">
              تغيير التوقيع
            </button>
          )}
        </div>

        {tool === "text" && !pendingText && (
          <p className="mb-2 text-sm font-semibold text-[var(--accent)]">اضغط على المكان الذي تريد وضع النص فيه.</p>
        )}
        {tool === "signature" && signature && (
          <p className="mb-2 text-sm font-semibold text-[var(--accent)]">اضغط على المكان الذي تريد وضع التوقيع فيه.</p>
        )}
        {pendingText && (
          <div className="mb-3 flex gap-2">
            <input
              autoFocus
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && placeText()}
              placeholder="اكتب النص…"
              aria-label="النص المراد إضافته"
              dir="auto"
              className="min-w-0 flex-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-sm"
            />
            <button type="button" onClick={placeText} className="rounded-2xl bg-[var(--accent)] px-5 font-bold text-[var(--on-accent)]">
              ضع النص
            </button>
            <button type="button" aria-label="إلغاء النص" onClick={() => setPendingText(null)} className="flex w-11 items-center justify-center rounded-2xl bg-[var(--surface)] shadow-sm">
              <X size={18} />
            </button>
          </div>
        )}

        {loading && <Spinner label="جارٍ فتح الملف…" />}
        <ErrorNote message={error} />

        <div className="relative overflow-hidden rounded-2xl bg-white shadow-sm" dir="ltr">
          <canvas ref={baseRef} className="block h-auto w-full" aria-label="صفحة المستند" />
          <canvas
            ref={overlayRef}
            className="absolute inset-0 block h-full w-full touch-none"
            aria-label="طبقة الكتابة — ارسم أو اضغط لوضع نص"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
          />
        </div>

        {kind === "pdf" && pageCount > 1 && (
          <div className="mt-3 flex items-center justify-center gap-4">
            <button type="button" aria-label="الصفحة السابقة" disabled={page <= 1} onClick={() => goToPage(page - 1)} className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm disabled:opacity-40">
              <ChevronRight size={20} />
            </button>
            <span className="font-bold">
              صفحة {page} / {pageCount}
            </span>
            <button type="button" aria-label="الصفحة التالية" disabled={page >= pageCount} onClick={() => goToPage(page + 1)} className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface)] shadow-sm disabled:opacity-40">
              <ChevronLeft size={20} />
            </button>
          </div>
        )}

        <div className="mt-5">
          <PrimaryButton onClick={exportResult} disabled={busy || loading}>
            {busy ? "جارٍ الحفظ…" : kind === "pdf" ? "حفظ PDF مع الكتابة" : "حفظ الصورة مع الكتابة"}
          </PrimaryButton>
        </div>
        <ResultList results={results} actions={actions} />
        {/* النتيجة محفوظة في «ملفاتي» أصلًا؛ هنا حفظها على الهاتف بمكان مختار أو مشاركتها خارجيًا */}
        <SaveResult results={results} notify={actions.notify} />
      </main>

      {showSigPad && (
        <SignaturePad
          color={color}
          onClose={() => setShowSigPad(false)}
          onDone={async (img) => {
            setSignature(img);
            setTool("signature");
            setShowSigPad(false);
          }}
        />
      )}
    </div>
  );
}

function SignaturePad({
  color,
  onClose,
  onDone,
}: {
  color: string;
  onClose: () => void;
  onDone: (img: HTMLImageElement) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = 900;
      canvas.height = 380;
    }
  }, []);

  const point = (e: React.PointerEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 pb-safe sm:items-center" role="dialog" aria-label="ارسم توقيعك">
      <div className="w-full max-w-lg rounded-[20px] bg-[var(--surface)] p-5 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">
            ارسم توقيعك <span dir="ltr" className="text-sm font-medium text-[var(--dim)]">Votre signature</span>
          </h2>
          <button type="button" aria-label="إغلاق" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)]">
            <X size={17} />
          </button>
        </div>
        <canvas
          ref={canvasRef}
          aria-label="لوحة التوقيع — ارسم بإصبعك"
          className="h-44 w-full touch-none rounded-2xl border-2 border-dashed border-[var(--border)] bg-white"
          onPointerDown={(e) => {
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext("2d");
            if (!canvas || !ctx) return;
            drawing.current = true;
            last.current = point(e);
            canvas.setPointerCapture(e.pointerId);
            ctx.strokeStyle = color;
            ctx.lineWidth = 5;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            setHasInk(true);
          }}
          onPointerMove={(e) => {
            if (!drawing.current || !last.current) return;
            const ctx = canvasRef.current?.getContext("2d");
            if (!ctx) return;
            const p = point(e);
            ctx.beginPath();
            ctx.moveTo(last.current.x, last.current.y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            last.current = p;
          }}
          onPointerUp={() => {
            drawing.current = false;
            last.current = null;
          }}
        />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="rounded-2xl bg-[var(--surface-2)] py-3 font-bold"
            onClick={() => {
              const canvas = canvasRef.current;
              canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
              setHasInk(false);
            }}
          >
            مسح
          </button>
          <button
            type="button"
            disabled={!hasInk}
            className="rounded-2xl bg-[var(--accent)] py-3 font-bold text-[var(--on-accent)] disabled:opacity-40"
            onClick={async () => {
              const canvas = canvasRef.current;
              if (!canvas) return;
              const img = new Image();
              img.src = canvas.toDataURL("image/png");
              await img.decode().catch(() => undefined);
              onDone(img);
            }}
          >
            استعمل التوقيع
          </button>
        </div>
      </div>
    </div>
  );
}
