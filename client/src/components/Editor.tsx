import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  Type,
  Underline,
  Undo2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { htmlToDocx } from "../lib/docxgen";
import { htmlToPdf } from "../lib/engines";
import { saveToLibrary } from "../lib/store";
import { htmlToText, type NamedBlob } from "../lib/util";
import { ErrorNote, ScreenHeader, type AppActions } from "./ui";
import { SaveResult } from "./SaveResult";
import { sanitizeHtml } from "../lib/sanitize";

function ToolButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-2)]"
    >
      {children}
    </button>
  );
}

export function Editor({
  init,
  actions,
  onSaved,
}: {
  init: { title: string; html: string };
  actions: AppActions;
  onSaved: () => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(init.title);
  const [dir, setDir] = useState<"rtl" | "ltr">("rtl");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [color, setColor] = useState("#1d4ed8");
  const [result, setResult] = useState<NamedBlob | null>(null);

  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeHtml(init.html || "");
      document.execCommand("styleWithCSS", false, "true");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exec = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
  };

  const insertImage = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      exec("insertImage", String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const getHtml = () => editorRef.current?.innerHTML ?? "";

  const save = async (format: "docx" | "pdf" | "txt") => {
    const name = (title.trim() || "مستند").replace(/[\\/:*?"<>|]/g, "-");
    setBusy(true);
    setError("");
    try {
      let blob: Blob;
      if (format === "docx") blob = await htmlToDocx(getHtml());
      else if (format === "pdf") blob = await htmlToPdf(getHtml(), { rtl: dir === "rtl" });
      else blob = new Blob([htmlToText(getHtml())], { type: "text/plain;charset=utf-8" });
      const fileName = `${name}.${format}`;
      await saveToLibrary(fileName, blob);
      onSaved();
      setResult({ name: fileName, blob });
      actions.notify(`تم حفظ «${fileName}» في «ملفاتي»`);
    } catch {
      setError("تعذّر حفظ المستند. حاول مجددًا.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pb-10">
      <ScreenHeader title="محرر المستندات" subtitle="Éditeur de documents" onBack={actions.goBack} />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <label htmlFor="doc-title" className="sr-only">
          عنوان المستند
        </label>
        <input
          id="doc-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="عنوان المستند"
          className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-lg font-extrabold shadow-sm"
        />

        <div
          className="no-scrollbar sticky top-[calc(64px+env(safe-area-inset-top,0px))] z-20 mt-3 flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-[var(--surface)] p-2 shadow-sm"
          role="toolbar"
          aria-label="أدوات التنسيق"
        >
          <ToolButton label="عريض" onClick={() => exec("bold")}>
            <Bold size={18} />
          </ToolButton>
          <ToolButton label="مائل" onClick={() => exec("italic")}>
            <Italic size={18} />
          </ToolButton>
          <ToolButton label="تسطير" onClick={() => exec("underline")}>
            <Underline size={18} />
          </ToolButton>
          <ToolButton label="عنوان كبير" onClick={() => exec("formatBlock", "h1")}>
            <Heading1 size={18} />
          </ToolButton>
          <ToolButton label="عنوان" onClick={() => exec("formatBlock", "h2")}>
            <Heading2 size={18} />
          </ToolButton>
          <ToolButton label="فقرة عادية" onClick={() => exec("formatBlock", "p")}>
            <Pilcrow size={18} />
          </ToolButton>
          <ToolButton label="قائمة نقطية" onClick={() => exec("insertUnorderedList")}>
            <List size={18} />
          </ToolButton>
          <ToolButton label="قائمة مرقمة" onClick={() => exec("insertOrderedList")}>
            <ListOrdered size={18} />
          </ToolButton>
          <ToolButton label="محاذاة لليمين" onClick={() => exec("justifyRight")}>
            <AlignRight size={18} />
          </ToolButton>
          <ToolButton label="توسيط" onClick={() => exec("justifyCenter")}>
            <AlignCenter size={18} />
          </ToolButton>
          <ToolButton label="محاذاة لليسار" onClick={() => exec("justifyLeft")}>
            <AlignLeft size={18} />
          </ToolButton>
          <ToolButton label="ضبط" onClick={() => exec("justifyFull")}>
            <AlignJustify size={18} />
          </ToolButton>
          <label
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[var(--surface-2)]"
            aria-label="لون النص"
            title="لون النص"
          >
            <Type size={18} style={{ color }} />
            <input
              type="color"
              aria-label="اختر لون النص"
              value={color}
              className="sr-only"
              onChange={(e) => {
                setColor(e.target.value);
                exec("foreColor", e.target.value);
              }}
            />
          </label>
          <ToolButton label="إدراج صورة" onClick={() => imageInput.current?.click()}>
            <ImagePlus size={18} />
          </ToolButton>
          <ToolButton label="اتجاه النص" onClick={() => setDir(dir === "rtl" ? "ltr" : "rtl")}>
            <span className="text-xs font-extrabold">{dir === "rtl" ? "عربي" : "LTR"}</span>
          </ToolButton>
          <ToolButton label="تراجع" onClick={() => exec("undo")}>
            <Undo2 size={18} />
          </ToolButton>
          <ToolButton label="إعادة" onClick={() => exec("redo")}>
            <Redo2 size={18} />
          </ToolButton>
          <input
            ref={imageInput}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="اختر صورة للإدراج"
            onChange={(e) => {
              insertImage(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          dir={dir}
          role="textbox"
          aria-multiline="true"
          aria-label="نص المستند"
          data-placeholder="اكتب هنا… Écrivez ici…"
          className="doc-body mt-3 min-h-[55vh] rounded-2xl bg-[var(--surface)] p-5 shadow-sm"
        />

        <ErrorNote message={error} />
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => save("docx")}
            className="rounded-2xl bg-[#1d4ed8] py-3.5 font-extrabold text-white shadow-sm disabled:opacity-40"
          >
            حفظ Word
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => save("pdf")}
            className="rounded-2xl bg-[#e23b3b] py-3.5 font-extrabold text-white shadow-sm disabled:opacity-40"
          >
            حفظ PDF
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => save("txt")}
            className="rounded-2xl bg-[#5b6472] py-3.5 font-extrabold text-white shadow-sm disabled:opacity-40"
          >
            حفظ نص
          </button>
        </div>
        <p className="mt-3 text-center text-sm text-[var(--dim)]">
          يُحفظ المستند في «ملفاتي»، ويمكنك أيضًا حفظه على الهاتف في مكان تختاره أو مشاركته خارجيًا.
        </p>
        {result && <SaveResult results={[result]} notify={actions.notify} />}
      </main>
    </div>
  );
}
