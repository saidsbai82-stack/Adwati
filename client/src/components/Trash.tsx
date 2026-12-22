// سلة المحذوفات — الملفات المحذوفة من «ملفاتي» تبقى هنا 30 يومًا:
// استرجاع إلى «ملفاتي»، أو حذف نهائي، أو إفراغ السلة كلها.

import { RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  deleteFromLibrary,
  emptyTrash,
  listTrash,
  restoreFromTrash,
  TRASH_RETENTION_DAYS,
  type StoredFile,
} from "../lib/store";
import { formatBytes, KIND_LABEL, relativeDate } from "../lib/util";
import { FileIcon, ScreenHeader, Spinner, type AppActions } from "./ui";

function daysLeft(deletedAt: number): number {
  const elapsed = Date.now() - deletedAt;
  return Math.max(0, TRASH_RETENTION_DAYS - Math.floor(elapsed / (24 * 60 * 60 * 1000)));
}

export function Trash({
  actions,
  onChanged,
}: {
  actions: AppActions;
  onChanged: () => void;
}) {
  const [files, setFiles] = useState<StoredFile[] | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const refresh = async () => {
    try {
      setFiles(await listTrash());
    } catch {
      setFiles([]);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const changed = () => {
    void refresh();
    onChanged();
  };

  const all = files ?? [];
  const total = all.reduce((s, f) => s + f.size, 0);

  return (
    <div className="pb-24">
      <ScreenHeader title="سلة المحذوفات" onBack={actions.goBack} />
      <div className="mx-auto max-w-[560px] px-4 pt-4">
        <p className="leading-relaxed text-[var(--dim)]">
          الملفات المحذوفة من «ملفاتي» تبقى هنا 30 يومًا ثم تُحذف نهائيًا. استرجع ما
          تحتاجه قبل ذلك، أو احذفه نهائيًا الآن لتحرير مساحته.
        </p>

        {files === null && <Spinner label="جارٍ تحميل سلة المحذوفات…" />}

        {files !== null && files.length === 0 && (
          <div className="py-12 text-center">
            <div
              className="mx-auto flex h-28 w-28 items-center justify-center rounded-full"
              style={{ background: "var(--pastel-teal)" }}
            >
              <Trash2 size={48} className="text-[#0e9488]" />
            </div>
            <p className="mt-4 font-semibold">السلة فارغة</p>
            <p className="mt-1 leading-relaxed text-[var(--dim)]">
              لا ملفات محذوفة. ما تحذفه من «ملفاتي» يظهر هنا لتسترجعه عند الحاجة.
            </p>
          </div>
        )}

        {files !== null && files.length > 0 && (
          <>
            <div className="mt-4 flex items-center gap-3">
              <p className="flex-1 font-extrabold">
                {all.length} ملف • {formatBytes(total)}
              </p>
              {!confirmEmpty && (
                <button
                  type="button"
                  onClick={() => setConfirmEmpty(true)}
                  className="rounded-full border border-red-200 px-4 py-1.5 text-sm font-bold text-red-600 transition active:scale-95 dark:border-red-900"
                >
                  إفراغ السلة
                </button>
              )}
            </div>
            {confirmEmpty && (
              <div className="mt-3 flex items-center gap-2 rounded-[16px] bg-red-50 px-3 py-3 dark:bg-red-950">
                <p className="min-w-0 flex-1 break-words text-sm font-semibold text-red-800 dark:text-red-200">
                  حذف كل ملفات السلة نهائيًا؟ لا يمكن التراجع.
                </p>
                <button
                  type="button"
                  className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white"
                  onClick={async () => {
                    await emptyTrash();
                    setConfirmEmpty(false);
                    changed();
                    actions.notify("تم إفراغ سلة المحذوفات");
                  }}
                >
                  إفراغ نهائي
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-[var(--surface)] px-3 py-1.5 font-bold"
                  onClick={() => setConfirmEmpty(false)}
                >
                  إلغاء
                </button>
              </div>
            )}

            <ul className="mt-2 divide-y divide-[var(--border)]" aria-label="قائمة سلة المحذوفات">
              {all.map((f) => (
                <li key={f.id} className="py-2.5">
                  <div className="flex items-center gap-2.5">
                    <FileIcon name={f.name} type={f.blob.type} />
                    <span className="min-w-0 max-w-full flex-1 overflow-hidden">
                      <span className="block max-w-full truncate font-semibold" dir="auto">
                        {f.name}
                      </span>
                      <span className="block max-w-full truncate text-xs text-[var(--dim)]" dir="auto">
                        {KIND_LABEL[f.kind]} • {formatBytes(f.size)} • حُذف{" "}
                        {relativeDate(f.deletedAt ?? f.createdAt)} • الحذف النهائي بعد
                        أيام: {daysLeft(f.deletedAt ?? f.createdAt)}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`استرجاع ${f.name}`}
                      onClick={async () => {
                        await restoreFromTrash(f.id);
                        changed();
                        actions.notify("تم استرجاع الملف إلى «ملفاتي»");
                      }}
                      className="flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3.5 py-2 text-sm font-bold text-[var(--accent)] transition active:scale-95"
                    >
                      <RotateCcw size={16} aria-hidden />
                      استرجاع
                    </button>
                    <button
                      type="button"
                      aria-label={`حذف ${f.name} نهائيًا`}
                      onClick={() => setConfirmId(confirmId === f.id ? null : f.id)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-red-500 transition active:scale-95"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {confirmId === f.id && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2.5 dark:bg-red-950">
                      <p className="min-w-0 flex-1 break-words text-sm font-semibold text-red-800 dark:text-red-200">
                        حذف «{f.name}» نهائيًا؟ لا يمكن التراجع.
                      </p>
                      <button
                        type="button"
                        className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white"
                        onClick={async () => {
                          await deleteFromLibrary(f.id);
                          setConfirmId(null);
                          changed();
                          actions.notify("حُذف الملف نهائيًا");
                        }}
                      >
                        حذف نهائي
                      </button>
                      <button
                        type="button"
                        className="rounded-lg bg-[var(--surface)] px-3 py-1.5 font-bold"
                        onClick={() => setConfirmId(null)}
                      >
                        إلغاء
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
