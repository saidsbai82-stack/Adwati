import {
  ArrowLeft,
  Check,
  Globe,
  Download,
  Eye,
  FileArchive,
  FileSpreadsheet,
  FileText,
  FileType,
  FolderOpen,
  Headphones,
  Image as ImageIcon,
  Loader2,
  Presentation,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { LANGUAGES, type Lang } from "../lib/i18n";
import { setPrefs, usePrefs } from "../lib/prefs";
import type { StoredFile } from "../lib/store";
import {
  downloadBlob,
  formatBytes,
  KIND_BADGE,
  kindOf,
  relativeDate,
  type FileKind,
  type NamedBlob,
} from "../lib/util";

export interface AppActions {
  openTool: (id: string, preset?: NamedBlob[]) => void;
  openViewer: (file: NamedBlob) => void;
  openEditor: (init: { title: string; html: string }) => void;
  openAnnotate: (file: NamedBlob) => void;
  openScanner: () => void;
  /** مستكشف ملفات الجهاز (شاشة «الملفات» كما في الصورة) */
  openFiles: () => void;
  /** «ملفاتي»: الملفات المحفوظة داخل التطبيق */
  openLibrary: (filter?: string) => void;
  /** سلة المحذوفات */
  openTrash: () => void;
  openDeviceFiles: () => void;
  openTools: () => void;
  openConverter: () => void;
  openPdfTools: () => void;
  openQr: () => void;
  openSettings: () => void;
  goHome: () => void;
  goBack: () => void;
  notify: (msg: string) => void;
}

export function Badge({ label, bg, small }: { label: string; bg: string; small?: boolean }) {
  return (
    <span
      dir="ltr"
      className={`inline-flex items-center justify-center rounded-lg font-bold text-white ${
        small ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-[13px]"
      }`}
      style={{ background: bg }}
    >
      {label}
    </span>
  );
}

export function FileBadge({ name, type }: { name: string; type?: string }) {
  const badge = KIND_BADGE[kindOf(name, type)];
  return <Badge label={badge.label} bg={badge.bg} />;
}

/** The intertwined multicolour loop logo from the mockups. */
export function BrandMark({ size = 72 }: { size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg
      width={size}
      height={Math.round(size * 0.72)}
      viewBox="0 0 100 72"
      aria-hidden
      className="shrink-0 drop-shadow-sm"
    >
      <defs>
        <linearGradient id={`bm-${id}`} x1="0" y1="0" x2="100" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="38%" stopColor="#7c3aed" />
          <stop offset="72%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#f97316" />
        </linearGradient>
      </defs>
      <path
        d="M30 12c11 0 15 11 20 20 5-9 9-20 20-20 10 0 16 9 16 24S80 60 70 60c-11 0-15-11-20-20-5 9-9 20-20 20-10 0-16-9-16-24S20 12 30 12Z"
        fill="none"
        stroke={`url(#bm-${id})`}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M50 32c5-9 9-20 20-20"
        fill="none"
        stroke="#ec4899"
        strokeWidth="10"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}

const KIND_ICON: Record<FileKind, { icon: LucideIcon; bg: string; color: string; tag: string }> = {
  pdf: { icon: FileText, bg: "#fee2e2", color: "#dc2626", tag: "PDF" },
  word: { icon: FileType, bg: "#dbeafe", color: "#2563eb", tag: "Doc" },
  excel: { icon: FileSpreadsheet, bg: "#dcfce7", color: "#16a34a", tag: "Excel" },
  ppt: { icon: Presentation, bg: "#ffedd5", color: "#ea580c", tag: "PPT" },
  image: { icon: ImageIcon, bg: "#ccfbf1", color: "#0d9488", tag: "Image" },
  text: { icon: FileText, bg: "#e5e7eb", color: "#4b5563", tag: "Text" },
  csv: { icon: FileSpreadsheet, bg: "#dcfce7", color: "#16a34a", tag: "CSV" },
  html: { icon: FileText, bg: "#ffedd5", color: "#ea580c", tag: "HTML" },
  video: { icon: Video, bg: "#ede9fe", color: "#7c3aed", tag: "Video" },
  audio: { icon: Headphones, bg: "#cffafe", color: "#0891b2", tag: "Audio" },
  archive: { icon: FileArchive, bg: "#fae8ff", color: "#c026d3", tag: "ZIP" },
  other: { icon: FileText, bg: "#e5e7eb", color: "#4b5563", tag: "File" },
};

/** Pastel file-type icon tile, as in the mockups' file rows. */
export function FileIcon({ name, type, size = 44 }: { name: string; type?: string; size?: number }) {
  const def = KIND_ICON[kindOf(name, type)];
  const Icon = def.icon;
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-[12px]"
      style={{ width: size, height: size, background: def.bg, color: def.color }}
    >
      <Icon size={Math.round(size * 0.52)} strokeWidth={1.9} />
    </span>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
  dark = false,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  right?: ReactNode;
  dark?: boolean;
}) {
  // Only factual subtitles (size / page count) show, centred under the title
  // like the mockups; French subtitles stay hidden for the exact mockup look.
  const showSubtitle = subtitle && /[0-9]/.test(subtitle);
  return (
    <header
      className={`sticky top-0 z-30 border-b pt-safe backdrop-blur ${
        dark
          ? "border-white/10 bg-[#171321]/97 text-white"
          : "border-[var(--border)] bg-[var(--surface)]/97"
      }`}
    >
      <div className="mx-auto flex max-w-[560px] items-center gap-1 px-3 py-2">
        <div className="flex min-w-10 items-center gap-1">{right}</div>
        <div className="min-w-0 flex-1 text-center">
          <h1 className="truncate text-[19px] font-extrabold leading-tight">{title}</h1>
          {showSubtitle && (
            <p className={`truncate text-xs ${dark ? "text-white/60" : "text-[var(--dim)]"}`}>
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onBack}
          aria-label="رجوع"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
            dark ? "text-white hover:bg-white/10" : "text-[var(--text)] hover:bg-[var(--surface-2)]"
          }`}
        >
          <ArrowLeft size={22} />
        </button>
      </div>
    </header>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-8 text-[var(--dim)]" role="status">
      <Loader2 size={22} className="animate-spin" />
      <span>{label ?? "جارٍ العمل…"}</span>
    </div>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div className="py-3" role="status" aria-label={label ?? "التقدم"}>
      {label && <p className="mb-1.5 text-sm text-[var(--dim)]">{label}</p>}
      <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all"
          style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }}
        />
      </div>
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  ariaLabel,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className="flex w-full items-center justify-center gap-2 rounded-[16px] px-5 py-4 text-[17px] font-extrabold text-white shadow-md transition active:scale-[0.99] disabled:opacity-40"
      style={{ background: "var(--grad)" }}
    >
      {children}
    </button>
  );
}

export function ResultList({
  results,
  actions,
  savedNote = true,
}: {
  results: NamedBlob[];
  actions: AppActions;
  savedNote?: boolean;
}) {
  if (results.length === 0) return null;
  return (
    <section aria-label="النتيجة" className="mt-5">
      <h2 className="mb-2 flex items-center gap-2 text-base font-extrabold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Check size={15} />
        </span>
        جاهز!
      </h2>
      <ul className="space-y-2">
        {results.map((r, i) => (
          <li
            key={`${r.name}-${i}`}
            className="flex items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm"
          >
            <FileIcon name={r.name} type={r.blob.type} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold" dir="auto">
                {r.name}
              </p>
              <p className="text-xs text-[var(--dim)]">{formatBytes(r.blob.size)}</p>
            </div>
            <button
              type="button"
              aria-label={`فتح ${r.name}`}
              onClick={() => actions.openViewer(r)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-2)]"
            >
              <Eye size={18} />
            </button>
            <button
              type="button"
              aria-label={`تنزيل ${r.name}`}
              onClick={() => downloadBlob(r.blob, r.name)}
              className="flex h-10 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 font-bold text-[var(--on-accent)]"
            >
              <Download size={17} />
              تنزيل
            </button>
          </li>
        ))}
      </ul>
      {savedNote && (
        <button
          type="button"
          onClick={() => actions.openLibrary()}
          className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-[var(--accent)]"
        >
          <FolderOpen size={16} />
          محفوظ في «ملفاتي» — اضغط للعرض
        </button>
      )}
    </section>
  );
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
      {message}
    </p>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="rise-in max-h-[86vh] w-full max-w-md overflow-y-auto rounded-[20px] bg-[var(--surface)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-3">
          <h2 className="flex-1 text-lg font-extrabold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--dim)]"
          >
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
        checked ? "bg-[var(--accent)]" : "bg-[#c9c9d4] dark:bg-[var(--surface-2)]"
      }`}
    >
      <span
        className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
          checked ? "start-7" : "start-1"
        }`}
      />
    </button>
  );
}

const LANG_SUBS: Record<Lang, Record<Lang, string>> = {
  ar: { ar: "Arabic", en: "الإنجليزية", es: "الإسبانية", fr: "الفرنسية" },
  en: { ar: "Arabic", en: "English", es: "Spanish", fr: "French" },
  es: { ar: "Árabe", en: "Inglés", es: "Español", fr: "Francés" },
  fr: { ar: "Arabe", en: "Anglais", es: "Espagnol", fr: "Français" },
};

/** App-language picker: العربية / English / Español / Français.
 *  Opened from the globe icon beside notifications and from Settings. */
export function LanguagePicker({ onClose }: { onClose: () => void }) {
  const prefs = usePrefs();
  return (
    <Modal title="اللغة" onClose={onClose}>
      <div className="space-y-2" data-no-i18n>
        {LANGUAGES.map((lang) => {
          const active = prefs.lang === lang.id;
          return (
            <button
              key={lang.id}
              type="button"
              aria-pressed={active}
              aria-label={lang.label}
              onClick={() => {
                setPrefs({ lang: lang.id });
                onClose();
              }}
              className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-start transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--surface-2)]/60"
                  : "border-[var(--border)]"
              }`}
            >
              <Globe size={22} className={active ? "text-[var(--accent)]" : "text-[var(--dim)]"} />
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">{lang.label}</span>
                <span className="block text-sm text-[var(--dim)]">
                  {LANG_SUBS[prefs.lang][lang.id]}
                </span>
              </span>
              {active && <Check size={20} className="shrink-0 text-[var(--accent)]" />}
            </button>
          );
        })}
        {prefs.lang === "ar" && (
          <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] p-4">
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">العربية + Français</span>
              <span className="block text-sm text-[var(--dim)]">عناوين فرنسية تحت العربية</span>
            </span>
            <ToggleSwitch
              label="العربية + Français"
              checked={prefs.showFr}
              onChange={(on) => setPrefs({ showFr: on })}
            />
          </div>
        )}
      </div>
    </Modal>
  );
}

/** One saved-file row (recent files on Home / PDF tools) — plain divider
 * row with a pastel icon (or image thumbnail) and a type tag, per mockup. */
export function StoredFileRow({
  file,
  onOpen,
}: {
  file: StoredFile;
  onOpen: () => void;
}) {
  const [thumb, setThumb] = useState("");
  const isImage = kindOf(file.name, file.blob.type) === "image";
  useEffect(() => {
    if (!isImage) return;
    const u = URL.createObjectURL(file.blob);
    setThumb(u);
    return () => URL.revokeObjectURL(u);
  }, [file, isImage]);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`فتح ${file.name}`}
        className="flex w-full max-w-full items-center gap-3 overflow-hidden py-3 text-start transition active:opacity-70"
      >
        {isImage && thumb ? (
          <img src={thumb} alt="" className="h-11 w-11 shrink-0 rounded-[12px] object-cover" />
        ) : (
          <FileIcon name={file.name} type={file.blob.type} />
        )}
        <span className="min-w-0 max-w-full flex-1 overflow-hidden">
          <span className="block max-w-full truncate text-[15px] font-bold" dir="auto">
            {file.name}
          </span>
          <span className="block max-w-full truncate text-[13px] text-[var(--dim)]" dir="auto">
            {formatBytes(file.size)} • {relativeDate(file.createdAt)}
          </span>
        </span>
        <span dir="ltr" className="text-[13px] font-medium text-[var(--dim)]">
          {KIND_ICON[kindOf(file.name, file.blob.type)].tag}
        </span>
      </button>
    </li>
  );
}
