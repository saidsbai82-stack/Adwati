// Storage card computed from the files actually saved inside the app
// (IndexedDB library) — real numbers, never invented device storage.

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { clearLibrary, moveToTrash, type StoredFile } from "../lib/store";
import { formatBytes, type FileKind } from "../lib/util";
import { FileBadge, Modal } from "./ui";

export interface Category {
  id: string;
  label: string;
  color: string;
  kinds: FileKind[];
}

export const CATEGORIES: Category[] = [
  { id: "documents", label: "مستندات", color: "#3b82f6", kinds: ["pdf", "word", "excel", "ppt", "text", "csv", "html"] },
  { id: "images", label: "صور", color: "#a855f7", kinds: ["image"] },
  { id: "video", label: "فيديو", color: "#f59e0b", kinds: ["video"] },
  { id: "audio", label: "صوتيات", color: "#22c55e", kinds: ["audio"] },
  { id: "archives", label: "مضغوطة", color: "#ef4444", kinds: ["archive"] },
  { id: "other", label: "أخرى", color: "#ef4444", kinds: ["other"] },
];

export function categoryStats(files: StoredFile[]) {
  return CATEGORIES.map((cat) => {
    const inCat = files.filter((f) => cat.kinds.includes(f.kind));
    return {
      ...cat,
      count: inCat.length,
      size: inCat.reduce((s, f) => s + f.size, 0),
    };
  });
}

export function StorageBar({ files }: { files: StoredFile[] }) {
  const stats = categoryStats(files).filter((c) => c.size > 0);
  const total = files.reduce((s, f) => s + f.size, 0);
  if (total === 0) {
    return <div className="h-2.5 rounded-full bg-[var(--surface-2)]" aria-hidden />;
  }
  return (
    <div
      className="flex h-2.5 gap-[3px] overflow-hidden rounded-full"
      role="img"
      aria-label={stats.map((c) => `${c.label} ${formatBytes(c.size)}`).join("، ")}
    >
      {stats.map((c) => (
        <span
          key={c.id}
          className="rounded-full"
          style={{ background: c.color, width: `${Math.max(2, (c.size / total) * 100)}%` }}
        />
      ))}
    </div>
  );
}

export function StorageCard({
  files,
  title,
  onChanged,
  notify,
}: {
  files: StoredFile[];
  title: string;
  onChanged: () => void;
  notify: (msg: string) => void;
}) {
  const [cleaning, setCleaning] = useState(false);
  const total = files.reduce((s, f) => s + f.size, 0);
  const stats = categoryStats(files);

  return (
    <section
      aria-label={title}
      className="rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-extrabold">{title}</h2>
          <p className="mt-0.5 text-sm text-[var(--dim)]">
            {files.length === 0
              ? "لا ملفات محفوظة بعد داخل التطبيق"
              : `${formatBytes(total)} مستخدمة • ${files.length} ملف محفوظ على جهازك`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCleaning(true)}
          disabled={files.length === 0}
          className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-sm font-bold text-[var(--text)] shadow-sm transition disabled:opacity-40"
        >
          تنظيف
        </button>
      </div>
      <div className="mt-3">
        <StorageBar files={files} />
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] font-medium text-[var(--dim)]">
        {stats
          .filter((c) => (c.id !== "other" && c.id !== "archives") || c.count > 0)
          .map((c) => (
            <li key={c.id} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
              {c.label}
              {c.count > 0 && <span className="font-semibold">({formatBytes(c.size)})</span>}
            </li>
          ))}
      </ul>

      {cleaning && (
        <CleanupDialog
          files={files}
          onClose={() => setCleaning(false)}
          onChanged={onChanged}
          notify={notify}
        />
      )}
    </section>
  );
}

function CleanupDialog({
  files,
  onClose,
  onChanged,
  notify,
}: {
  files: StoredFile[];
  onClose: () => void;
  onChanged: () => void;
  notify: (msg: string) => void;
}) {
  const [confirmAll, setConfirmAll] = useState(false);
  const largest = [...files].sort((a, b) => b.size - a.size).slice(0, 8);
  const total = files.reduce((s, f) => s + f.size, 0);

  return (
    <Modal title="تنظيف مساحة التخزين" onClose={onClose}>
      <p className="text-sm leading-relaxed text-[var(--dim)]">
        ملفاتك المحفوظة داخل التطبيق: {files.length} ملف • {formatBytes(total)}. انقل أكبر
        الملفات إلى سلة المحذوفات، وتتحرر مساحتها عند إفراغ السلة.
      </p>
      <ul className="mt-3 space-y-2">
        {largest.map((f) => (
          <li
            key={f.id}
            className="flex items-center gap-3 rounded-2xl bg-[var(--surface-2)]/60 p-2.5"
          >
            <FileBadge name={f.name} type={f.blob.type} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold" dir="auto">
                {f.name}
              </span>
              <span className="block text-xs text-[var(--dim)]">{formatBytes(f.size)}</span>
            </span>
            <button
              type="button"
              aria-label={`حذف ${f.name}`}
              onClick={async () => {
                await moveToTrash(f.id);
                onChanged();
                notify("نُقل الملف إلى سلة المحذوفات");
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface)] text-red-600 shadow-sm"
            >
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
      {confirmAll ? (
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-red-50 px-3 py-3 dark:bg-red-950">
          <p className="flex-1 text-sm font-semibold text-red-800 dark:text-red-200">
            نقل كل الملفات المحفوظة إلى سلة المحذوفات؟
          </p>
          <button
            type="button"
            className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white"
            onClick={async () => {
              await clearLibrary();
              onChanged();
              onClose();
              notify("نُقلت كل الملفات المحفوظة إلى سلة المحذوفات");
            }}
          >
            نقل الكل إلى السلة
          </button>
          <button
            type="button"
            className="rounded-lg bg-[var(--surface)] px-3 py-1.5 font-bold"
            onClick={() => setConfirmAll(false)}
          >
            إلغاء
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmAll(true)}
          className="mt-4 w-full rounded-2xl border border-red-200 py-3 font-bold text-red-600 dark:border-red-900"
        >
          نقل كل الملفات المحفوظة إلى السلة
        </button>
      )}
    </Modal>
  );
}
