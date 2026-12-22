// دمج ملفات PDF — numbered reorderable list, totals, output name, merge now.

import { ArrowDown, ArrowUp, CircleHelp, GripVertical, Merge as MergeIcon, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { mergeToPdf, pdfPageCount } from "../lib/engines";
import { logConversion } from "../lib/prefs";
import { saveToLibrary } from "../lib/store";
import { formatBytes, kindOf, type NamedBlob } from "../lib/util";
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
import { SaveResult } from "./SaveResult";

const ACCEPT = ".pdf,.docx,.xlsx,.xls,.pptx,.csv,.txt,.md,.html,.htm,image/*";

export function MergeScreen({
  preset,
  actions,
  onSaved,
}: {
  preset?: NamedBlob[];
  actions: AppActions;
  onSaved: () => void;
}) {
  const [files, setFiles] = useState<NamedBlob[]>(preset ?? []);
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});
  const [outName, setOutName] = useState(() => {
    const d = new Date();
    return `أدواتي_مدمج_${d.getFullYear()}.pdf`;
  });
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Real page counts for PDFs (others count as one page each).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      for (const f of files) {
        const key = `${f.name}-${f.blob.size}`;
        if (pageCounts[key] !== undefined) continue;
        let count = 1;
        if (kindOf(f.name, f.blob.type) === "pdf") {
          try {
            count = await pdfPageCount(f.blob);
          } catch {
            count = 0;
          }
        }
        if (!cancelled) setPageCounts((prev) => ({ ...prev, [key]: count }));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  const totalPages = files.reduce(
    (s, f) => s + (pageCounts[`${f.name}-${f.blob.size}`] ?? 0),
    0,
  );
  const totalSize = files.reduce((s, f) => s + f.blob.size, 0);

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

  const run = async () => {
    if (files.length === 0) return;
    setBusy(true);
    setError("");
    setResults([]);
    setProgress(null);
    try {
      const blob = await mergeToPdf(files, (done, total) => setProgress({ done, total }));
      const name = outName.trim().toLowerCase().endsWith(".pdf")
        ? outName.trim()
        : `${outName.trim() || "مدمج"}.pdf`;
      await saveToLibrary(name, blob);
      logConversion({ name, from: "FILES", to: "PDF", size: blob.size });
      onSaved();
      setResults([{ name, blob }]);
    } catch {
      setError("تعذّر دمج الملفات. تحقق من الملفات وحاول مجددًا.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  return (
    <div className="pb-10">
      <ScreenHeader
        title="دمج ملفات PDF"
        subtitle="Fusionner des PDF"
        onBack={actions.goBack}
        right={
          <>
            <button
              type="button"
              aria-label="مساعدة"
              onClick={() => actions.notify("أضف الملفات، رتّبها بالأسهم، ثم اضغط «دمج الملفات الآن»")}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <CircleHelp size={21} />
            </button>
            <button
              type="button"
              aria-label="إغلاق"
              onClick={actions.goBack}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <X size={21} />
            </button>
          </>
        }
      />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <p className="rounded-[12px] bg-[var(--surface-2)] px-4 py-3 text-center font-semibold text-[var(--dim)]">
          رتّب الملفات بالأسهم، ثم ادمجها في PDF واحد. يقبل PDF والصور وWord وExcel وPowerPoint.
        </p>

        {files.length > 0 && (
          <ul className="mt-4 space-y-3" aria-label="الملفات المراد دمجها">
            {files.map((f, i) => {
              const pages = pageCounts[`${f.name}-${f.blob.size}`];
              return (
                <li
                  key={`${f.name}-${i}`}
                  className="flex items-center gap-3 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm"
                >
                  <span className="relative shrink-0">
                    <FileIcon name={f.name} type={f.blob.type} size={52} />
                    <span className="absolute -end-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#3f3d56] text-xs font-bold text-white shadow">
                      {i + 1}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold" dir="auto">
                      {f.name}
                    </span>
                    <span className="block text-sm text-[var(--dim)]">
                      {formatBytes(f.blob.size)}
                      {pages !== undefined && pages > 0 && ` • ${pages} ${pages === 1 ? "صفحة" : "صفحات"}`}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1" dir="ltr">
                    <GripVertical size={18} className="text-[var(--dim)]" aria-hidden />
                    <button
                      type="button"
                      aria-label={`رفع ${f.name}`}
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)] disabled:opacity-35"
                    >
                      <ArrowUp size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={`خفض ${f.name}`}
                      onClick={() => move(i, 1)}
                      disabled={i === files.length - 1}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)] disabled:opacity-35"
                    >
                      <ArrowDown size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={`إزالة ${f.name}`}
                      onClick={() => setFiles(files.filter((_, j) => j !== i))}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)] text-red-600"
                    >
                      <X size={16} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const list = Array.from(e.dataTransfer.files).map((f) => ({
              name: f.name,
              blob: f as Blob,
            }));
            if (list.length) {
              setFiles([...files, ...list]);
              setResults([]);
            }
          }}
          aria-label="إضافة ملف PDF آخر"
          className="mt-4 flex w-full flex-col items-center gap-1.5 rounded-[18px] border-2 border-dashed border-[#d8d5e8] bg-[#fcfcfe] px-4 py-7 text-center transition active:scale-[0.99] dark:border-[var(--border)] dark:bg-[var(--surface)]"
        >
          <Plus size={28} className="text-[var(--accent)]" />
          <span className="text-lg font-extrabold">
            {files.length === 0 ? "اختر ملفات PDF للدمج" : "إضافة ملف PDF آخر"}
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          aria-label="اختر ملفات للدمج"
          accept={ACCEPT}
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []).map((f) => ({
              name: f.name,
              blob: f as Blob,
            }));
            if (list.length) {
              setFiles([...files, ...list]);
              setResults([]);
              setError("");
            }
            e.target.value = "";
          }}
        />

        {files.length > 0 && (
          <section
            aria-label="ملخص الدمج"
            className="mt-4 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
          >
            <p className="font-bold">
              إجمالي: {files.length} {files.length === 1 ? "ملف" : "ملفات"}
              {totalPages > 0 && ` • ${totalPages} صفحة`} ({formatBytes(totalSize)})
            </p>
            <label htmlFor="merge-name" className="mt-3 block font-semibold">
              اسم الملف المدمج الجديد:
            </label>
            <input
              id="merge-name"
              value={outName}
              onChange={(e) => setOutName(e.target.value)}
              dir="auto"
              className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 font-semibold outline-none focus:border-[var(--accent)]"
            />
            {progress && (
              <ProgressBar
                value={progress.done / Math.max(1, progress.total)}
                label={`جارٍ الدمج… ${progress.done}/${progress.total}`}
              />
            )}
            {busy && !progress && <Spinner label="جارٍ الدمج…" />}
            <ErrorNote message={error} />
            <div className="mt-4">
              <PrimaryButton onClick={run} disabled={busy}>
                <MergeIcon size={19} />
                {busy ? "جارٍ الدمج…" : "دمج الملفات الآن"}
              </PrimaryButton>
            </div>
          </section>
        )}
        <ErrorNote message={files.length === 0 ? error : ""} />
        <ResultList results={results} actions={actions} />
        <SaveResult results={results} notify={actions.notify} />
      </main>
    </div>
  );
}
