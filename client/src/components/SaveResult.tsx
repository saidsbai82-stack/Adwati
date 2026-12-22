// لوحة موحدة بعد إنشاء نتيجة أداة: الحفظ في «ملفاتي» (يبقى تلقائيًا كما
// كان)، أو الحفظ على الهاتف في مجلد يختاره المستخدم، أو المشاركة خارجيًا
// عبر تطبيقات أخرى. في الويب: تنزيل / مشاركة المتصفح.

import { Check, Download, FolderOpen, Loader2, Share2, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { zipResults } from "../lib/engines";
import { isNativeAndroid, PHONE_FOLDERS, saveBlobsToPhone, shareBlobs } from "../lib/native";
import { formatBytes, type NamedBlob } from "../lib/util";

const FOLDER_KEY = "adawati-save-folder";

function errorText(e: unknown): string {
  const code = e instanceof Error ? e.message : String(e);
  if (code.includes("NO_ACCESS"))
    return "يلزم السماح بالوصول إلى ملفات الهاتف للحفظ هنا. فعّل الإذن ثم حاول مجددًا.";
  if (code.includes("OUTSIDE_STORAGE"))
    return "هذا المجلد خارج تخزين الهاتف المشترك. اختر مجلدًا مثل Download أو Documents.";
  if (code.includes("DEST_NOT_FOLDER")) return "هذا المسار ملف وليس مجلدًا. اختر مجلدًا آخر.";
  if (code.includes("TOO_LARGE")) return "الملف كبير جدًا لهذا الحفظ. جرّب المشاركة أو «ملفاتي».";
  if (code.includes("AbortError")) return "";
  return "تعذّر إتمام العملية. حاول مجددًا.";
}

export function SaveResult({
  results,
  notify,
  savedInLibrary = true,
  onSaveToLibrary,
  zipName,
}: {
  results: NamedBlob[];
  notify: (msg: string) => void;
  /** النتيجة محفوظة أصلًا في «ملفاتي» (السلوك الحالي في أغلب الأدوات) */
  savedInLibrary?: boolean;
  /** إن لم تكن محفوظة: زر لحفظها في «ملفاتي» */
  onSaveToLibrary?: () => Promise<void>;
  /** عند تعدد النتائج: خيار تجميعها في ZIP واحد قبل الحفظ/المشاركة */
  zipName?: string;
}) {
  const [choosing, setChoosing] = useState(false);
  const [folder, setFolder] = useState(() => {
    try {
      return localStorage.getItem(FOLDER_KEY) || "Download";
    } catch {
      return "Download";
    }
  });
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState<"" | "phone" | "share" | "library" | "zip">("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [librarySaved, setLibrarySaved] = useState(savedInLibrary);
  const [zip, setZip] = useState<NamedBlob | null>(null);

  // نتيجة جديدة = حالة جديدة
  useEffect(() => {
    setStatus("");
    setError("");
    setZip(null);
    setLibrarySaved(savedInLibrary);
  }, [results, savedInLibrary]);

  if (results.length === 0) return null;
  const files = zip ? [zip] : results;
  const totalSize = files.reduce((s, f) => s + f.blob.size, 0);
  const targetFolder = custom.trim() || folder;

  const run = async (kind: typeof busy, action: () => Promise<void>) => {
    setBusy(kind);
    setError("");
    try {
      await action();
    } catch (e) {
      const text = errorText(e);
      if (text) setError(text);
    } finally {
      setBusy("");
    }
  };

  const saveToPhone = () =>
    run("phone", async () => {
      const paths = await saveBlobsToPhone(files, targetFolder);
      try {
        localStorage.setItem(FOLDER_KEY, targetFolder);
      } catch {
        /* التذكّر اختياري */
      }
      if (paths.length > 0) {
        const first = paths[0] ?? "";
        setStatus(
          paths.length === 1
            ? `حُفظ على الهاتف: ${first}`
            : `حُفظت ${paths.length} ملفات على الهاتف في: ${first.slice(0, first.lastIndexOf("/"))}`,
        );
        notify("تم الحفظ على الهاتف");
      } else {
        setStatus("بدأ التنزيل إلى جهازك");
      }
      setChoosing(false);
    });

  const share = () =>
    run("share", async () => {
      const outcome = await shareBlobs(files);
      if (outcome === "downloaded") setStatus("المشاركة غير متاحة هنا، فبدأ التنزيل بدلًا منها");
    });

  const saveLibrary = () =>
    run("library", async () => {
      await onSaveToLibrary?.();
      setLibrarySaved(true);
      notify("تم الحفظ في «ملفاتي»");
    });

  const toggleZip = () =>
    run("zip", async () => {
      if (zip) {
        setZip(null);
        return;
      }
      setZip(await zipResults(results, zipName ?? "results.zip"));
    });

  const optionClass =
    "flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2 py-3.5 text-sm font-extrabold shadow-sm transition active:scale-[0.98] disabled:opacity-50";

  return (
    <section
      aria-label="حفظ النتيجة أو مشاركتها"
      className="mt-3 rounded-[20px] border border-[var(--border)] bg-[var(--surface-2)]/50 p-3.5"
    >
      <p className="truncate text-sm font-extrabold" dir="auto">
        {files.length === 1 ? files[0]?.name : `${files.length} ملفات`} • {formatBytes(totalSize)}
      </p>
      <p className="mt-0.5 text-[13px] text-[var(--dim)]">أين تريد حفظ النتيجة؟</p>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className={optionClass}
          disabled={busy !== "" || librarySaved || !onSaveToLibrary}
          onClick={saveLibrary}
          aria-label="الحفظ في ملفاتي"
        >
          {librarySaved ? (
            <Check size={20} className="text-emerald-600" />
          ) : busy === "library" ? (
            <Loader2 size={20} className="animate-spin" />
          ) : (
            <FolderOpen size={20} className="text-[var(--accent)]" />
          )}
          <span className="max-w-full truncate">
            {librarySaved ? "في «ملفاتي» ✓" : "حفظ في «ملفاتي»"}
          </span>
        </button>

        <button
          type="button"
          className={optionClass}
          disabled={busy !== ""}
          aria-expanded={isNativeAndroid ? choosing : undefined}
          aria-label={isNativeAndroid ? "الحفظ على الهاتف مع اختيار المكان" : "تنزيل إلى الجهاز"}
          onClick={() => (isNativeAndroid ? setChoosing(!choosing) : void saveToPhone())}
        >
          {busy === "phone" ? (
            <Loader2 size={20} className="animate-spin" />
          ) : isNativeAndroid ? (
            <Smartphone size={20} className="text-[var(--accent)]" />
          ) : (
            <Download size={20} className="text-[var(--accent)]" />
          )}
          <span className="max-w-full truncate">
            {isNativeAndroid ? "حفظ على الهاتف" : "تنزيل"}
          </span>
        </button>

        <button
          type="button"
          className={optionClass}
          disabled={busy !== ""}
          onClick={share}
          aria-label="المشاركة خارجيًا عبر تطبيقات أخرى"
        >
          {busy === "share" ? (
            <Loader2 size={20} className="animate-spin" />
          ) : (
            <Share2 size={20} className="text-[var(--accent)]" />
          )}
          <span className="max-w-full truncate">مشاركة خارجيًا</span>
        </button>
      </div>

      {results.length > 1 && zipName && (
        <button
          type="button"
          disabled={busy !== ""}
          onClick={toggleZip}
          aria-pressed={zip !== null}
          className="mt-2 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-2.5 text-sm font-bold shadow-sm transition active:scale-[0.99] disabled:opacity-50"
        >
          {busy === "zip"
            ? "جارٍ التجميع…"
            : zip
              ? `العودة إلى الملفات المنفصلة (${results.length})`
              : `تجميع الكل في ملف ZIP واحد (${results.length})`}
        </button>
      )}

      {isNativeAndroid && choosing && (
        <div className="mt-3 rounded-2xl bg-[var(--surface)] p-3 shadow-sm">
          <p className="text-sm font-extrabold">اختر مكان الحفظ على الهاتف</p>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="مجلدات شائعة">
            {PHONE_FOLDERS.map((f) => (
              <button
                key={f.path}
                type="button"
                aria-pressed={custom.trim() === "" && folder === f.path}
                onClick={() => {
                  setFolder(f.path);
                  setCustom("");
                }}
                className={`rounded-full px-3.5 py-2 text-[13px] font-bold transition ${
                  custom.trim() === "" && folder === f.path
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "bg-[var(--surface-2)]"
                }`}
              >
                {f.label} <span dir="ltr" className="opacity-75">{f.path}</span>
              </button>
            ))}
          </div>
          <label className="mt-3 block text-[13px] font-bold text-[var(--dim)]" htmlFor="save-folder-custom">
            أو اكتب مجلدًا آخر (يُنشأ إن لم يوجد)
          </label>
          <input
            id="save-folder-custom"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Download/مستنداتي"
            dir="ltr"
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-start font-semibold outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            disabled={busy !== "" || targetFolder.trim() === ""}
            onClick={saveToPhone}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 font-extrabold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50"
            style={{ background: "var(--grad)" }}
          >
            {busy === "phone" ? <Loader2 size={18} className="animate-spin" /> : <Smartphone size={18} />}
            <span className="min-w-0 truncate">
              {busy === "phone" ? "جارٍ الحفظ…" : `حفظ هنا: ${targetFolder}`}
            </span>
          </button>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
            إن وُجد ملف بنفس الاسم لن يُستبدل، بل يُحفظ باسم جديد مثل «الاسم (1)».
          </p>
        </div>
      )}

      {status && (
        <p className="mt-2.5 flex items-start gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          <Check size={16} className="mt-0.5 shrink-0" />
          <span className="min-w-0 break-all" dir="auto">{status}</span>
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2.5 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      )}
    </section>
  );
}
