// أدوات الملفات المضغوطة: تجميع ملفات وضغطها في ZIP واحد، وفك ضغط
// ZIP (عرض المحتويات واختيار ما يُستخرج). كل المعالجة على الجهاز.
// RAR غير مدعوم حاليًا بصراحة: لا مكتبة ويب خفيفة موثوقة لفكه هنا،
// فيُوجَّه المستخدم لفتحه بتطبيق آخر على الهاتف بدل ادعاء دعم وهمي.

import {
  Archive,
  Check,
  FileArchive,
  FileUp,
  FolderOpen,
  PackageOpen,
  Plus,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { DeviceStorage, isNativeAndroid, nativeUrl } from "../lib/native";
import { listLibrary, saveToLibrary, type StoredFile } from "../lib/store";
import { baseName, extOf, formatBytes, type NamedBlob } from "../lib/util";
import { createZip, safeZipEntryName, ZipArchive, type ZipEntryInfo } from "../lib/zip";
import type { ToolDef } from "../tools";
import { SaveResult } from "./SaveResult";
import { ErrorNote, PrimaryButton, ScreenHeader, Spinner, type AppActions } from "./ui";

/** حد عملي للضغط/الفك داخل الذاكرة حتى لا يتجمد التطبيق مع ملفات ضخمة */
const MAX_TOTAL = 300 * 1024 * 1024;

interface Props {
  tool: ToolDef;
  preset?: NamedBlob[];
  actions: AppActions;
  onSaved: () => void;
}

export function ArchiveTools({ tool, preset, actions, onSaved }: Props) {
  return tool.id === "zip-extract" ? (
    <ExtractTool tool={tool} preset={preset} actions={actions} onSaved={onSaved} />
  ) : (
    <CreateTool tool={tool} preset={preset} actions={actions} onSaved={onSaved} />
  );
}

const presetSize = (f: NamedBlob) => f.size ?? f.blob.size;

/** قراءة محتوى ملف preset: من blob مباشرة أو من مساره على الهاتف. */
async function blobOf(file: NamedBlob): Promise<Blob> {
  if (file.blob.size > 0 || !file.nativePath) return file.blob;
  const response = await fetch(nativeUrl(file.nativePath));
  if (!response.ok) throw new Error("READ_FAILED");
  return response.blob();
}

function PickButton({
  label,
  hint,
  accept,
  multiple,
  onPick,
}: {
  label: string;
  hint: string;
  accept?: string;
  multiple?: boolean;
  onPick: (files: NamedBlob[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        aria-label={label}
        className="flex w-full flex-col items-center gap-2 rounded-[18px] border-2 border-dashed border-[#d8d5e8] bg-[#fcfcfe] px-4 py-7 text-center transition active:scale-[0.99] dark:border-[var(--border)] dark:bg-[var(--surface)]"
      >
        <FileUp size={32} className="text-[var(--accent)]" />
        <span className="text-lg font-extrabold">{label}</span>
        <span className="text-sm text-[var(--dim)]">{hint}</span>
      </button>
      <input
        ref={input}
        type="file"
        className="hidden"
        aria-label={label}
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const list = Array.from(e.target.files ?? []).map((f) => ({
            name: f.name,
            blob: f as Blob,
          }));
          if (list.length) onPick(list);
          e.target.value = "";
        }}
      />
    </>
  );
}

const rowClass =
  "flex w-full max-w-full items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm";

// ---------------------------------------------------------------------------
// تجميع الملفات وضغطها في ZIP
// ---------------------------------------------------------------------------

function CreateTool({ tool, preset, actions, onSaved }: Props) {
  const [files, setFiles] = useState<NamedBlob[]>(preset ?? []);
  const [name, setName] = useState(() =>
    preset && preset.length === 1
      ? `${baseName(preset[0]?.name.split("/").pop() ?? "archive")}.zip`
      : "archive.zip",
  );
  const [compress, setCompress] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<NamedBlob[]>([]);
  const [library, setLibrary] = useState<StoredFile[] | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);

  const total = useMemo(() => files.reduce((sum, f) => sum + presetSize(f), 0), [files]);
  const resultSize = result[0]?.blob.size ?? 0;
  const savingPct =
    result.length && total > 0 ? Math.max(0, Math.round((1 - resultSize / total) * 100)) : 0;

  const addFiles = (list: NamedBlob[]) => {
    setError("");
    setResult([]);
    setFiles((prev) => [...prev, ...list]);
  };

  const openLibrary = async () => {
    setShowLibrary((v) => !v);
    if (library === null) {
      try {
        setLibrary(await listLibrary());
      } catch {
        setLibrary([]);
      }
    }
  };

  const run = async () => {
    if (!files.length || busy) return;
    if (total > MAX_TOTAL) {
      setError(
        `مجموع الملفات كبير (${formatBytes(total)}). الضغط داخل التطبيق يدعم حتى ${formatBytes(MAX_TOTAL)} حتى لا يتجمد — قلّل الملفات أو قسّمها.`,
      );
      return;
    }
    setBusy(true);
    setError("");
    setResult([]);
    try {
      const used = new Map<string, number>();
      const entries = [];
      for (const file of files) {
        let entryName = safeZipEntryName(file.name);
        const count = used.get(entryName) ?? 0;
        if (count > 0) {
          const slash = entryName.lastIndexOf("/");
          const dir = slash >= 0 ? entryName.slice(0, slash + 1) : "";
          const base = slash >= 0 ? entryName.slice(slash + 1) : entryName;
          entryName = `${dir}${baseName(base)} (${count}).${extOf(base)}`;
        }
        used.set(safeZipEntryName(file.name), count + 1);
        entries.push({ name: entryName, data: await blobOf(file) });
      }
      const blob = await createZip(entries, "application/zip", { compress });
      const zipName = name.trim().toLowerCase().endsWith(".zip")
        ? name.trim()
        : `${name.trim() || "archive"}.zip`;
      setResult([{ name: zipName, blob }]);
    } catch {
      setError("تعذّر إنشاء ملف ZIP. تأكد أن الملفات قابلة للقراءة وحاول مجددًا.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[560px] px-4 pb-10">
      <ScreenHeader title={tool.ar} onBack={actions.goBack} />
      <p className="mt-3 text-[15px] leading-relaxed text-[var(--dim)]">
        اختر ملفات من الجهاز أو من «ملفاتي»، سمِّ الأرشيف، ثم اضغطها في ملف ZIP واحد
        واحفظه على الهاتف أو شاركه خارجيًا.
      </p>

      <div className="mt-4">
        <PickButton
          label={files.length ? "إضافة ملفات أخرى" : "اختر ملفات للضغط"}
          hint="يمكنك اختيار عدة ملفات مرة واحدة"
          multiple
          onPick={addFiles}
        />
      </div>

      <button
        type="button"
        onClick={() => void openLibrary()}
        aria-expanded={showLibrary}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 font-extrabold shadow-sm transition active:scale-[0.99]"
      >
        <FolderOpen size={19} className="text-[var(--accent)]" />
        إضافة من «ملفاتي»
      </button>
      {showLibrary && (
        <div className="mt-2 max-h-[40vh] space-y-2 overflow-y-auto">
          {library === null && <Spinner label="جارٍ تحميل ملفاتك…" />}
          {library !== null && library.length === 0 && (
            <p className="py-4 text-center text-[var(--dim)]">لا ملفات محفوظة في «ملفاتي» بعد.</p>
          )}
          {library?.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-label={`إضافة ${f.name} إلى الأرشيف`}
              onClick={() => addFiles([{ name: f.name, blob: f.blob }])}
              className={`${rowClass} text-start transition active:scale-[0.99]`}
            >
              <Plus size={18} className="shrink-0 text-[var(--accent)]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold" dir="auto">
                  {f.name}
                </span>
                <span className="block text-xs text-[var(--dim)]">{formatBytes(f.size)}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <>
          <p className="mt-4 text-sm font-extrabold">
            {files.length} ملف • الحجم قبل الضغط: {formatBytes(total)}
          </p>
          <ul className="mt-2 space-y-2" aria-label="الملفات المختارة للضغط">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className={rowClass}>
                <FileArchive size={20} className="shrink-0 text-[#c026d3]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold" dir="auto">
                    {f.name}
                  </span>
                  <span className="block text-xs text-[var(--dim)]">
                    {formatBytes(presetSize(f))}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`إزالة ${f.name}`}
                  onClick={() => {
                    setFiles(files.filter((_, j) => j !== i));
                    setResult([]);
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-red-600"
                >
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>

          <label className="mt-4 block text-sm font-extrabold" htmlFor="zip-name">
            اسم ملف ZIP
          </label>
          <input
            id="zip-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            dir="ltr"
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-start font-semibold outline-none focus:border-[var(--accent)]"
          />

          <p className="mt-4 text-sm font-extrabold">مستوى الضغط</p>
          <div className="mt-2 flex gap-2" role="group" aria-label="مستوى الضغط">
            {[
              { value: true, label: "ضغط عادي" },
              { value: false, label: "بدون ضغط (تجميع فقط)" },
            ].map((option) => (
              <button
                key={option.label}
                type="button"
                aria-pressed={compress === option.value}
                onClick={() => setCompress(option.value)}
                className={`min-w-0 flex-1 truncate rounded-full px-3 py-2.5 text-sm font-extrabold transition active:scale-95 ${
                  compress === option.value
                    ? "bg-[var(--accent)] text-[var(--on-accent)]"
                    : "border border-[var(--border)] bg-[var(--surface)]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            <PrimaryButton onClick={() => void run()} disabled={busy} ariaLabel="ضغط الملفات الآن">
              <Archive size={20} />
              {busy ? "جارٍ الضغط…" : "ضغط الملفات الآن"}
            </PrimaryButton>
          </div>
        </>
      )}

      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}

      {result.length > 0 && (
        <>
          <p className="mt-4 rounded-[16px] bg-emerald-50 px-4 py-3 font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            جاهز! الحجم قبل: {formatBytes(total)} • بعد: {formatBytes(resultSize)}
            {savingPct > 0 ? ` • وفّرت ${savingPct}٪` : ""}
          </p>
          <SaveResult
            results={result}
            notify={actions.notify}
            savedInLibrary={false}
            onSaveToLibrary={async () => {
              const file = result[0];
              if (file) await saveToLibrary(file.name, file.blob);
              onSaved();
            }}
          />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// فك ضغط ZIP
// ---------------------------------------------------------------------------

function ExtractTool({ tool, preset, actions, onSaved }: Props) {
  const [archiveFile, setArchiveFile] = useState<NamedBlob | null>(preset?.[0] ?? null);
  const [archive, setArchive] = useState<ZipArchive | null>(null);
  const [infos, setInfos] = useState<ZipEntryInfo[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<NamedBlob[]>([]);

  const ext = archiveFile ? extOf(archiveFile.name) : "";
  const isRar = ext === "rar" || ext === "7z";
  const fileInfos = infos.filter((info) => !info.isDirectory);
  const selectedSize = [...selected].reduce(
    (sum, i) => sum + (infos[i]?.size ?? 0),
    0,
  );

  const load = async (file: NamedBlob) => {
    setArchiveFile(file);
    setArchive(null);
    setInfos([]);
    setSelected(new Set());
    setResults([]);
    setError("");
    if (["rar", "7z"].includes(extOf(file.name))) return;
    if (presetSize(file) > MAX_TOTAL) {
      setError(
        `الأرشيف كبير (${formatBytes(presetSize(file))}). فك الضغط داخل التطبيق يدعم حتى ${formatBytes(MAX_TOTAL)} حتى لا يتجمد — افتحه بتطبيق آخر على الهاتف.`,
      );
      return;
    }
    setBusy(true);
    try {
      const loaded = await ZipArchive.load(await blobOf(file));
      const list = loaded.infos();
      setArchive(loaded);
      setInfos(list);
      setSelected(
        new Set(list.map((info, i) => (info.isDirectory ? -1 : i)).filter((i) => i >= 0)),
      );
    } catch {
      setError("تعذّر قراءة هذا الأرشيف. تأكد أنه ملف ZIP صالح وغير محمي بكلمة مرور.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (preset?.[0]) void load(preset[0]);
    // preset ثابت عند فتح الأداة
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (i: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const extract = async () => {
    if (!archive || !selected.size || busy) return;
    if (selectedSize > MAX_TOTAL) {
      setError(
        `حجم الملفات بعد الفك كبير (${formatBytes(selectedSize)}). حدّد ملفات أقل أو افتح الأرشيف بتطبيق آخر.`,
      );
      return;
    }
    setBusy(true);
    setError("");
    setResults([]);
    try {
      const out: NamedBlob[] = [];
      for (const i of [...selected].sort((a, b) => a - b)) {
        const info = infos[i];
        if (!info || info.isDirectory) continue;
        const entry = archive.file(info.name);
        if (!entry) continue;
        const bytes = await entry.bytes();
        // اسم آمن داخل مجلدات الأرشيف: لا .. ولا مسار مطلق (zip-slip)
        out.push({
          name: safeZipEntryName(info.name),
          blob: new Blob([bytes.buffer as ArrayBuffer]),
        });
      }
      if (!out.length) throw new Error("EMPTY");
      setResults(out);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(
        code.includes("كلمة مرور")
          ? "هذا الأرشيف محمي بكلمة مرور، فلا يمكن فكه هنا."
          : "تعذّر استخراج الملفات المحددة من هذا الأرشيف.",
      );
    } finally {
      setBusy(false);
    }
  };

  const openExternally = async () => {
    if (!archiveFile?.nativePath) return;
    try {
      await DeviceStorage.openWith({ path: archiveFile.nativePath });
    } catch {
      actions.notify("لا يوجد تطبيق على الهاتف يفتح هذا الملف");
    }
  };

  return (
    <div className="mx-auto max-w-[560px] px-4 pb-10">
      <ScreenHeader title={tool.ar} onBack={actions.goBack} />
      <p className="mt-3 text-[15px] leading-relaxed text-[var(--dim)]">
        اختر ملف ZIP لعرض محتوياته، حدّد ما تريد استخراجه، ثم احفظه على الهاتف في
        مكان تختاره أو في «ملفاتي» أو شاركه خارجيًا.
      </p>

      <div className="mt-4">
        <PickButton
          label={archiveFile ? "اختيار أرشيف آخر" : "اختر ملف ZIP"}
          hint="ZIP مدعوم هنا — RAR يُفتح بتطبيق آخر"
          accept=".zip,.rar,.7z,application/zip"
          onPick={(list) => list[0] && void load(list[0])}
        />
      </div>

      {archiveFile && (
        <p className="mt-3 truncate text-sm font-extrabold" dir="auto">
          {archiveFile.name} • {formatBytes(presetSize(archiveFile))}
        </p>
      )}

      {isRar && archiveFile && (
        <div className="mt-3 rounded-[16px] bg-amber-50 px-4 py-3.5 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          <p className="font-extrabold">ملفات RAR غير مدعومة داخل التطبيق حاليًا.</p>
          <p className="mt-1 text-sm leading-relaxed">
            فك RAR يحتاج مكتبة خاصة غير متوفرة هنا، فلا ندّعي دعمه. افتح الملف بتطبيق
            آخر على هاتفك، أو حوّله إلى ZIP ثم فكّه هنا.
          </p>
          {isNativeAndroid && archiveFile.nativePath && (
            <button
              type="button"
              onClick={() => void openExternally()}
              className="mt-3 w-full rounded-2xl bg-[var(--accent)] px-4 py-3 font-extrabold text-[var(--on-accent)] transition active:scale-[0.99]"
            >
              فتح بتطبيق آخر على الهاتف
            </button>
          )}
        </div>
      )}

      {busy && !archive && <Spinner label="جارٍ قراءة الأرشيف…" />}

      {archive && (
        <>
          <div className="mt-4 flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-sm font-extrabold">
              محتويات الأرشيف: {fileInfos.length} ملف
            </p>
            <button
              type="button"
              onClick={() =>
                setSelected(
                  selected.size === fileInfos.length
                    ? new Set()
                    : new Set(
                        infos
                          .map((info, i) => (info.isDirectory ? -1 : i))
                          .filter((i) => i >= 0),
                      ),
                )
              }
              className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-extrabold shadow-sm transition active:scale-95"
            >
              {selected.size === fileInfos.length ? "إلغاء تحديد الكل" : "تحديد الكل"}
            </button>
          </div>

          <ul className="mt-2 max-h-[45vh] space-y-2 overflow-y-auto" aria-label="محتويات الأرشيف">
            {infos.map((info, i) =>
              info.isDirectory ? null : (
                <li key={`${info.name}-${i}`} className={rowClass}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={selected.has(i)}
                    aria-label={`تحديد ${info.name}`}
                    onClick={() => toggle(i)}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-95 ${
                      selected.has(i)
                        ? "border-transparent bg-[var(--accent)] text-white"
                        : "border-[var(--border)] bg-[var(--surface)] text-transparent"
                    }`}
                  >
                    <Check size={15} strokeWidth={3} />
                  </button>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold" dir="auto">
                      {info.name}
                    </span>
                    <span className="block text-xs text-[var(--dim)]">
                      {formatBytes(info.size)}
                      {info.encrypted ? " • محمي بكلمة مرور" : ""}
                    </span>
                  </span>
                </li>
              ),
            )}
          </ul>

          <div className="mt-4">
            <PrimaryButton
              onClick={() => void extract()}
              disabled={busy || selected.size === 0}
              ariaLabel="استخراج الملفات المحددة"
            >
              <PackageOpen size={20} />
              {busy
                ? "جارٍ الاستخراج…"
                : `استخراج المحدد (${selected.size}) • ${formatBytes(selectedSize)}`}
            </PrimaryButton>
          </div>
        </>
      )}

      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}

      {results.length > 0 && (
        <>
          <p className="mt-4 flex items-center gap-2 rounded-[16px] bg-emerald-50 px-4 py-3 font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            استُخرج {results.length} ملف. اختر أين تحفظه:
          </p>
          <SaveResult
            results={results}
            notify={actions.notify}
            savedInLibrary={false}
            zipName={archiveFile ? `${baseName(archiveFile.name)}.zip` : undefined}
            onSaveToLibrary={async () => {
              for (const file of results) await saveToLibrary(file.name, file.blob);
              onSaved();
            }}
          />
        </>
      )}
    </div>
  );
}
