// مدير الملفات — storage card, category cards with real counts from the
// saved library, filters, and the file list (open/download/rename/delete).

import {
  ArrowRight,
  ChevronLeft,
  HardDrive,
  Download,
  Eye,
  FileArchive,
  FileText,
  FolderOpen,
  Headphones,
  Image as ImageIcon,
  LayoutGrid,
  MoreVertical,
  Pencil,
  Search,
  Upload,
  Trash2,
  Video,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cachedDeviceFiles, cachedInventoryMeta } from "../lib/device";
import {
  listLibrary,
  listTrash,
  moveToTrash,
  renameInLibrary,
  saveToLibrary,
  type StoredFile,
} from "../lib/store";
import { extOf, formatBytes, KIND_LABEL, relativeDate } from "../lib/util";
import { SaveResult } from "./SaveResult";
import { StorageCard } from "./StorageCard";
import { FileBadge, FileIcon, Spinner, type AppActions } from "./ui";

type FilterId = "all" | "pdf" | "documents" | "images" | "video" | "audio" | "archives";

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "pdf", label: "PDF" },
  { id: "documents", label: "مستندات" },
  { id: "images", label: "صور" },
  { id: "video", label: "فيديو" },
  { id: "audio", label: "صوتيات" },
  { id: "archives", label: "مضغوطة" },
];

const CATEGORY_CARDS: {
  id: FilterId;
  label: string;
  icon: LucideIcon;
  bg: string;
  color: string;
  unit: string;
}[] = [
  { id: "images", label: "الصور", icon: ImageIcon, bg: "#f5eafd", color: "#9333ea", unit: "صورة" },
  { id: "documents", label: "المستندات", icon: FileText, bg: "#e3eefc", color: "#2563eb", unit: "ملف" },
  { id: "audio", label: "الصوتيات", icon: Headphones, bg: "#dcf4fb", color: "#0891b2", unit: "ملف" },
  { id: "video", label: "الفيديوهات", icon: Video, bg: "#ece7fd", color: "#7c3aed", unit: "فيديو" },
  { id: "archives", label: "الملفات المضغوطة", icon: FileArchive, bg: "#fbe7fb", color: "#c026d3", unit: "ملف" },
  { id: "pdf", label: "ملفات PDF", icon: FileText, bg: "#fde8e8", color: "#dc2626", unit: "ملف" },
];

function matchesFilter(file: StoredFile, filter: FilterId): boolean {
  switch (filter) {
    case "all":
      return true;
    case "pdf":
      return file.kind === "pdf";
    case "documents":
      return ["word", "excel", "ppt", "text", "csv", "html"].includes(file.kind);
    case "images":
      return file.kind === "image";
    case "video":
      return file.kind === "video";
    case "audio":
      return file.kind === "audio";
    case "archives":
      return file.kind === "archive";
  }
}

function ImageThumb({ file }: { file: StoredFile }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file.blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  if (!url) return <FileBadge name={file.name} type={file.blob.type} />;
  return (
    <img
      src={url}
      alt=""
      className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-sm"
    />
  );
}

export function MyFiles({
  actions,
  initialFilter,
  onChanged,
}: {
  actions: AppActions;
  initialFilter?: string;
  onChanged: () => void;
}) {
  const [files, setFiles] = useState<StoredFile[] | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>(
    FILTERS.some((f) => f.id === initialFilter) ? (initialFilter as FilterId) : "all",
  );
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  // الملف الذي لوحة «حفظ على الهاتف / مشاركة خارجيًا» مفتوحة له
  const [saveTarget, setSaveTarget] = useState<StoredFile | null>(null);
  // مصفوفة ثابتة حتى لا تُصفَّر حالة لوحة الحفظ عند كل إعادة رسم
  const saveResults = useMemo(
    () => (saveTarget ? [{ name: saveTarget.name, blob: saveTarget.blob }] : []),
    [saveTarget],
  );
  const [showSearch, setShowSearch] = useState(false);
  const [grid, setGrid] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);

  const [trash, setTrash] = useState<StoredFile[]>([]);

  const refresh = async () => {
    try {
      const [library, trashed] = await Promise.all([listLibrary(), listTrash()]);
      setFiles(library);
      setTrash(trashed);
    } catch {
      setFiles([]);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const all = files ?? [];
  const countFor = (id: FilterId) => all.filter((f) => matchesFilter(f, id)).length;
  const [deviceCount, setDeviceCount] = useState(0);

  useEffect(() => {
    void (async () => {
      try {
        const [cached, meta] = await Promise.all([cachedDeviceFiles(), cachedInventoryMeta()]);
        setDeviceCount(Math.max(cached?.files.length ?? 0, meta?.files.length ?? 0));
      } catch {
        /* IndexedDB unavailable */
      }
    })();
  }, []);

  const visible = all.filter((f) => {
    if (!matchesFilter(f, filter)) return false;
    if (query && !f.name.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const changed = () => {
    void refresh();
    onChanged();
  };

  return (
    <div className="mx-auto max-w-[560px] px-4 pb-24 pt-safe-offset-3">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={actions.goBack}
          aria-label="رجوع"
          className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
        >
          <ArrowRight size={22} />
        </button>
        <h1 className="flex-1 text-center text-[20px] font-extrabold">ملفاتي</h1>
        <button
          type="button"
          onClick={() => setShowSearch(!showSearch)}
          aria-label="بحث في الملفات"
          aria-expanded={showSearch}
          className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
        >
          <Search size={21} />
        </button>
        <button
          type="button"
          onClick={() => setGrid(!grid)}
          aria-label={grid ? "عرض كقائمة" : "عرض كشبكة"}
          aria-pressed={grid}
          className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
        >
          <LayoutGrid size={21} />
        </button>
        <button
          type="button"
          onClick={() => addInput.current?.click()}
          aria-label="إضافة ملف إلى ملفاتي"
          className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
        >
          <MoreVertical size={21} />
        </button>
        <input
          ref={addInput}
          type="file"
          multiple
          className="hidden"
          aria-label="اختر ملفات لإضافتها"
          onChange={async (e) => {
            const list = Array.from(e.target.files ?? []);
            for (const f of list) await saveToLibrary(f.name, f);
            e.target.value = "";
            if (list.length) {
              changed();
              actions.notify(`تمت إضافة ${list.length} ملف إلى «ملفاتي»`);
            }
          }}
        />
      </div>

      <div className="mt-4">
        <StorageCard
          files={all}
          title="ملفات محفوظة داخل التطبيق"
          notify={actions.notify}
          onChanged={changed}
        />
      </div>

      {/* محتويات الجهاز تعيش في «الملفات»؛ هنا ملخصها فقط بلا تكرار */}
      <button
        type="button"
        onClick={actions.openFiles}
        aria-label={
          deviceCount > 0
            ? `محتويات الجهاز: ${deviceCount} ملف، اضغط لعرض الأقسام والإحصائيات`
            : "محتويات الجهاز: اعرض ملفات هاتفك وإحصائياتها"
        }
        className="mt-3 flex w-full items-center gap-3.5 rounded-[18px] p-4 text-start text-white shadow-md transition active:scale-[0.99]"
        style={{ background: "linear-gradient(135deg,#0f766e,#0d9488 55%,#2563eb)" }}
      >
        <span
          aria-hidden
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-white/20"
        >
          <HardDrive size={27} strokeWidth={1.8} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-extrabold leading-tight">محتويات الجهاز</span>
          <span className="block text-[13px] font-medium text-white/85">
            {deviceCount > 0
              ? `${deviceCount.toLocaleString("en-US")} ملف من جهازك — الأقسام والإحصائيات في «الملفات»`
              : "اعرض ملفات هاتفك وإحصائياتها — من «الملفات»"}
          </span>
        </span>
        <ChevronLeft size={22} aria-hidden className="shrink-0 text-white/85" />
      </button>

      {/* سلة المحذوفات */}
      <button
        type="button"
        onClick={actions.openTrash}
        aria-label={`سلة المحذوفات: ${trash.length} ملف`}
        className="mt-3 flex w-full items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3.5 text-start shadow-sm transition active:scale-[0.99]"
      >
        <span
          aria-hidden
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#fde8e8] text-red-500 dark:bg-[var(--surface-2)]"
        >
          <Trash2 size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold">سلة المحذوفات</span>
          <span className="block text-[13px] text-[var(--dim)]">
            {trash.length > 0
              ? `${trash.length} ملف • ${formatBytes(trash.reduce((s, f) => s + f.size, 0))} — استرجع أو احذف نهائيًا`
              : "فارغة — ما تحذفه يبقى هنا 30 يومًا"}
          </span>
        </span>
        <ChevronLeft size={20} aria-hidden className="shrink-0 text-[var(--dim)]" />
      </button>

      <h2 className="mt-5 text-[17px] font-extrabold">أقسام ملفاتي المحفوظة</h2>
      {/* Category cards with real counts */}
      <div className="mt-2 grid grid-cols-2 gap-3">
        {CATEGORY_CARDS.map((card) => {
          const count = countFor(card.id);
          const selected = filter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              aria-label={`${card.label}: ${count}`}
              aria-pressed={selected}
              onClick={() => setFilter(card.id)}
              className={`flex min-h-[78px] items-center gap-3 rounded-[16px] border-2 p-3.5 text-start shadow-sm transition active:scale-[0.98] ${
                selected ? "border-[var(--accent)]" : "border-transparent"
              }`}
              style={{ background: card.bg }}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-white shadow-sm"
                style={{ background: card.color }}
              >
                <card.icon size={24} />
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] font-extrabold leading-snug text-[#1a1926]">{card.label}</span>
                <span className="block text-[13px] font-medium text-[#7c7c8e]">
                  {count} {card.unit}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center gap-3">
        <h2 className="flex-1 text-[18px] font-extrabold">الملفات الأخيرة</h2>
        {filter !== "all" && (
          <button
            type="button"
            onClick={() => setFilter("all")}
            className="text-sm font-bold text-[var(--accent)]"
          >
            عرض الكل
          </button>
        )}
      </div>

      {showSearch && (
      <div className="relative mt-3">
        <Search size={19} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث في ملفاتك..."
          aria-label="ابحث في ملفاتك"
          className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-3 pe-4 ps-11 shadow-sm outline-none focus:border-[var(--accent)]"
        />
      </div>
      )}

      {files === null && <Spinner label="جارٍ تحميل ملفاتك…" />}

      {files !== null && files.length === 0 && (
        <div className="py-12 text-center">
          <div
            className="mx-auto flex h-28 w-28 items-center justify-center rounded-full"
            style={{ background: "var(--pastel-teal)" }}
          >
            <FolderOpen size={48} className="text-[#0e9488]" />
          </div>
          <p className="mt-4 font-semibold">لا توجد ملفات بعد</p>
          <p className="mt-1 leading-relaxed text-[var(--dim)]">
            أضف ملفًا بزر «إضافة ملف»، أو حوّل وامسح وحرّر وستُحفظ النتائج هنا. ملفات هاتفك كلها في «محتويات الجهاز» أعلاه.
          </p>
        </div>
      )}

      {visible.length === 0 && files !== null && files.length > 0 && (
        <p className="py-10 text-center text-[var(--dim)]">لا نتائج مطابقة للبحث أو التصفية.</p>
      )}

      <ul className={grid ? "mt-3 grid grid-cols-2 gap-3 [&>*]:min-w-0" : "mt-1 max-w-full divide-y divide-[var(--border)]"} aria-label="قائمة ملفاتي">
        {visible.map((f) => (
          <li key={f.id} className={grid ? `rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm ${saveTarget?.id === f.id ? "col-span-2" : ""}` : "py-1"}>
            <div className={`flex items-center gap-2.5 ${grid ? "flex-wrap" : ""}`}>
              {f.kind === "image" ? (
                <ImageThumb file={f} />
              ) : (
                <FileIcon name={f.name} type={f.blob.type} />
              )}
              <button
                type="button"
                aria-label={`فتح ${f.name}`}
                onClick={() => actions.openViewer({ name: f.name, blob: f.blob })}
                className="min-w-0 max-w-full flex-1 overflow-hidden text-start"
              >
                <span className="block max-w-full truncate font-semibold" dir="auto">
                  {f.name}
                </span>
                <span className="block max-w-full truncate text-xs text-[var(--dim)]" dir="auto">
                  {KIND_LABEL[f.kind]} • {formatBytes(f.size)} • {relativeDate(f.createdAt)}
                </span>
              </button>
              <button
                type="button"
                aria-label={`معاينة ${f.name}`}
                onClick={() => actions.openViewer({ name: f.name, blob: f.blob })}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-95"
              >
                <Eye size={18} />
              </button>
              {["zip", "rar", "7z"].includes(extOf(f.name)) && (
                <button
                  type="button"
                  aria-label={`فك ضغط ${f.name}`}
                  onClick={() =>
                    actions.openTool("zip-extract", [{ name: f.name, blob: f.blob }])
                  }
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#c026d3] transition active:scale-95"
                >
                  <FileArchive size={18} />
                </button>
              )}
              <button
                type="button"
                aria-label={`حفظ على الهاتف أو مشاركة خارجيًا: ${f.name}`}
                aria-expanded={saveTarget?.id === f.id}
                onClick={() => {
                  setSaveTarget(saveTarget?.id === f.id ? null : f);
                  setRenaming(null);
                  setConfirmDelete(null);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--accent)] transition active:scale-95"
              >
                <Download size={18} />
              </button>
              <button
                type="button"
                aria-label={`إعادة تسمية ${f.name}`}
                onClick={() => {
                  setRenaming(f.id);
                  setRenameValue(f.name);
                  setConfirmDelete(null);
                  setSaveTarget(null);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-95"
              >
                <Pencil size={16} />
              </button>
              <button
                type="button"
                aria-label={`حذف ${f.name}`}
                onClick={() => {
                  setConfirmDelete(f.id);
                  setRenaming(null);
                  setSaveTarget(null);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-red-500 transition active:scale-95"
              >
                <Trash2 size={16} />
              </button>
            </div>
            {renaming === f.id && (
              <form
                className="mt-3 flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const name = renameValue.trim();
                  if (!name) return;
                  await renameInLibrary(f.id, name);
                  setRenaming(null);
                  changed();
                }}
              >
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  aria-label="الاسم الجديد"
                  dir="auto"
                  className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2"
                />
                <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 font-bold text-[var(--on-accent)]">
                  حفظ
                </button>
                <button type="button" onClick={() => setRenaming(null)} className="rounded-xl bg-[var(--surface-2)] px-4 font-bold">
                  إلغاء
                </button>
              </form>
            )}
            {confirmDelete === f.id && (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2.5 dark:bg-red-950">
                <p className="min-w-0 flex-1 break-words text-sm font-semibold text-red-800 dark:text-red-200">
                  نقل «{f.name}» إلى سلة المحذوفات؟
                </p>
                <button
                  type="button"
                  className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white"
                  onClick={async () => {
                    await moveToTrash(f.id);
                    setConfirmDelete(null);
                    changed();
                    actions.notify("نُقل الملف إلى سلة المحذوفات");
                  }}
                >
                  نقل إلى السلة
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-[var(--surface)] px-3 py-1.5 font-bold"
                  onClick={() => setConfirmDelete(null)}
                >
                  إلغاء
                </button>
              </div>
            )}
            {saveTarget?.id === f.id && (
              /* الملف في «ملفاتي» أصلًا؛ اللوحة للحفظ على الهاتف بمكان مختار أو المشاركة خارجيًا */
              <SaveResult results={saveResults} notify={actions.notify} />
            )}
          </li>
        ))}
      </ul>

      {/* Floating add button, as in the file-manager mockup */}
      <button
        type="button"
        onClick={() => addInput.current?.click()}
        aria-label="إضافة ملف"
        className="fixed bottom-safe-offset-20 left-1/2 z-40 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95"
        style={{ background: "linear-gradient(135deg,#8b5cf6,#6d28d9)" }}
      >
        <Upload size={27} strokeWidth={2.2} />
      </button>
    </div>
  );
}
