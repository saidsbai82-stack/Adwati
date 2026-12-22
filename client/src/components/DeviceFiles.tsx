// ملفات الجهاز — مستكشف ملفات «أدواتي» كما في صورة المستخدم:
// ترويسة بالحساب وبحث وخيارات، «الأقسام الرئيسية» بطاقات بيضاء في
// 3 أعمدة بعدّادات حقيقية، «تصفح المجلدات» بمسار تنقل وفلاتر
// (الكل/ملفات كبيرة/مجلدات) وفرز وقائمة مجلدات وملفات بقائمة ثلاث
// نقاط، وزر عائم «جديد»، ثم «إحصائيات الجهاز» في نفس الشاشة:
// التوزيع حسب النوع، «تنظيف ذكي» (المكررة بنفس الاسم والحجم مع
// حذف النسخ الزائدة + الكبيرة)، أكبر المجلدات والملفات.
// القوائم الطويلة تُعرض على دفعات («عرض المزيد») حتى لا تثقل الشاشة
// مع عشرات آلاف الملفات.
// المتصفح يطلب إذن المستخدم أولًا: يختار مجلدًا أو ملفات، فيفحص
// التطبيق ما مُنح الوصول إليه فقط، على الجهاز، دون أي رفع.

import {
  ArrowDown,
  ArrowRight,
  BarChart3,
  AudioWaveform,
  Bot,
  Camera,
  Check,
  ChevronDown,
  Copy,
  ChevronLeft,
  Download,
  Eye,
  Facebook,
  File as FileGlyph,
  FileArchive,
  FileCode,
  FilePlus,
  FileSpreadsheet,
  FileText,
  Film,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderInput,
  Info,
  Pencil,
  ExternalLink,
  HardDrive,
  History,
  Image as ImageIcon,
  Instagram,
  ListChecks,
  ListFilter,
  MoreVertical,
  Plus,
  Presentation,
  RefreshCw,
  Save,
  Scan,
  ScanLine,
  Search,
  Send,
  Share2,
  Sparkles,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  cacheDeviceFiles,
  cachedDeviceFiles,
  cachedInventoryMeta,
  cacheInventoryMeta,
  clearCachedDeviceFiles,
  clearInventoryMeta,
  ensureReadPermission,
  forgetDirectory,
  lastDirectory,
  pickDirectory,
  pickFiles,
  rememberDirectory,
  supportsDirectoryPicker,
  supportsOpenFilePicker,
  type FsDirHandle,
  type FsFileHandle,
} from "../lib/device";
import {
  cachedScanVersion,
  DeviceStorage,
  hasCachedScan,
  isNativeAndroid,
  nativeUrl,
  scanPhone,
  updateLastScan,
  type NativeScan,
} from "../lib/native";
import { listLibrary, listTrash, saveToLibrary } from "../lib/store";
import { extOf, kindOf, relativeDate, type FileKind } from "../lib/util";
import { ErrorNote, PrimaryButton, Spinner, type AppActions } from "./ui";

// ---------------------------------------------------------------------------
// نموذج البيانات: فهرس بكل الملفات الممنوحة + شجرة المجلدات
// ---------------------------------------------------------------------------

interface IndexedFile {
  id: string;
  name: string;
  size: number;
  modified: number;
  type: string;
  /** مسار المجلد الأب نسبةً إلى الجذر الممنوح ("" = الجذر نفسه) */
  dir: string;
  file?: File;
  fileHandle?: FsFileHandle;
  /** المسار الكامل على الهاتف (تطبيق أندرويد فقط) */
  nativePath?: string;
}

interface FolderNode {
  name: string;
  path: string;
  children: FolderNode[];
  files: IndexedFile[];
  /** عدد العناصر المباشرة (ملفات + مجلدات فرعية) */
  itemCount: number;
  /** أحدث تاريخ ملف داخل المجلد (بما فيه الفرعي) */
  latest: number;
  /** الحجم الكلي لملفات المجلد بما فيه الفرعي */
  size: number;
  /** عدد ملفات المجلد بما فيه الفرعي (يُحسب مرة عند بناء الفهرس) */
  fileCount: number;
}

/** مجموعة ملفات مكررة: نفس الاسم والحجم، أول نسخة هي التي تبقى */
interface DuplicateGroup {
  key: string;
  name: string;
  size: number;
  copies: IndexedFile[];
}

interface Index {
  rootName: string;
  /** المجلدات التي اختارها المستخدم للعرض (قد تكون عدة) */
  roots: string[];
  files: IndexedFile[];
  root: FolderNode;
  truncated: boolean;
}

const MAX_FILES = isNativeAndroid ? 40000 : 20000;
const LARGE_BYTES = 10 * 1024 * 1024;
const RECENT_LIMIT = 100;
/** عدد الصفوف المعروضة دفعة واحدة في القوائم الطويلة */
const PAGE_SIZE = 80;
/** عدد مجموعات المكررة المعروضة دفعة واحدة */
const DUP_PAGE = 20;

async function scanDirectory(dir: FsDirHandle): Promise<Index> {
  const files: IndexedFile[] = [];
  const folderPaths: string[] = [];
  let truncated = false;
  const walk = async (handle: FsDirHandle, path: string): Promise<void> => {
    for await (const child of handle.values()) {
      if (files.length >= MAX_FILES) {
        truncated = true;
        return;
      }
      if (child.kind === "directory") {
        const childPath = path ? `${path}/${child.name}` : child.name;
        folderPaths.push(childPath);
        await walk(child, childPath);
      } else {
        try {
          const file = await child.getFile();
          files.push({
            id: `${path}/${child.name}`,
            name: child.name,
            size: file.size,
            modified: file.lastModified,
            type: file.type,
            dir: path,
            fileHandle: child,
          });
        } catch {
          /* ملف غير قابل للقراءة — يُتخطى */
        }
      }
    }
  };
  await walk(dir, "");
  return buildIndex(dir.name, files, truncated, folderPaths);
}

function indexFlat(picked: { file: File; relPath: string }[], rootName: string): Index {
  const files: IndexedFile[] = picked.slice(0, MAX_FILES).map(({ file, relPath }) => {
    // webkitdirectory يعطي مسارًا يبدأ باسم المجلد الجذر — نحذفه
    const rel = relPath.startsWith(`${rootName}/`) ? relPath.slice(rootName.length + 1) : relPath;
    const slash = rel.lastIndexOf("/");
    return {
      id: rel,
      name: file.name,
      size: file.size,
      modified: file.lastModified,
      type: file.type,
      dir: slash >= 0 ? rel.slice(0, slash) : "",
      file,
    };
  });
  return buildIndex(rootName, files, picked.length > MAX_FILES);
}

function buildIndex(
  rootName: string,
  files: IndexedFile[],
  truncated: boolean,
  folderPaths: string[] = [],
  roots: string[] = [rootName],
): Index {
  const root: FolderNode = {
    name: rootName,
    path: "",
    children: [],
    files: [],
    itemCount: 0,
    latest: 0,
    size: 0,
    fileCount: 0,
  };
  const byPath = new Map<string, FolderNode>([["", root]]);
  const ensureFolder = (path: string): FolderNode => {
    const existing = byPath.get(path);
    if (existing) return existing;
    const slash = path.lastIndexOf("/");
    const parent = ensureFolder(slash >= 0 ? path.slice(0, slash) : "");
    const node: FolderNode = {
      name: slash >= 0 ? path.slice(slash + 1) : path,
      path,
      children: [],
      files: [],
      itemCount: 0,
      latest: 0,
      size: 0,
      fileCount: 0,
    };
    parent.children.push(node);
    byPath.set(path, node);
    return node;
  };
  // المجلدات الفارغة تظهر أيضًا، كما في مدير ملفات الهاتف
  for (const path of folderPaths) {
    if (path) ensureFolder(path);
  }
  for (const file of files) {
    ensureFolder(file.dir).files.push(file);
  }
  const finish = (node: FolderNode): { latest: number; size: number; fileCount: number } => {
    node.children.sort((a, b) => a.name.localeCompare(b.name));
    node.itemCount = node.children.length + node.files.length;
    let latest = node.files.reduce((max, f) => Math.max(max, f.modified), 0);
    let size = node.files.reduce((sum, f) => sum + f.size, 0);
    let fileCount = node.files.length;
    for (const child of node.children) {
      const sub = finish(child);
      latest = Math.max(latest, sub.latest);
      size += sub.size;
      fileCount += sub.fileCount;
    }
    node.latest = latest;
    node.size = size;
    node.fileCount = fileCount;
    return { latest, size, fileCount };
  };
  finish(root);
  return { rootName, roots, files, root, truncated };
}

/**
 * آخر فهرس مبني من فحص الهاتف: عند الرجوع إلى الشاشة يعيد scanPhone
 * نفس الفحص من الذاكرة، فنعيد نفس الفهرس دون إعادة بنائه من الصفر.
 */
let cachedNativeIndex: { scan: NativeScan; index: Index; version: number } | null = null;

/** فحص تخزين الهاتف كله عبر الإضافة الأصلية. */
async function scanNative(fresh: boolean): Promise<Index> {
  const scan = await scanPhone(MAX_FILES, fresh);
  if (
    cachedNativeIndex &&
    cachedNativeIndex.scan === scan &&
    cachedNativeIndex.version === cachedScanVersion()
  )
    return cachedNativeIndex.index;
  const files: IndexedFile[] = scan.files.map((f) => {
    const slash = f.path.lastIndexOf("/");
    return {
      id: f.path,
      name: f.path.slice(slash + 1),
      size: f.size,
      modified: f.modified,
      type: "",
      dir: slash >= 0 ? f.path.slice(0, slash) : "",
      nativePath: `${scan.root}/${f.path}`,
    };
  });
  const built = buildIndex("الهاتف", files, scan.truncated, scan.folders);
  cachedNativeIndex = { scan, index: built, version: cachedScanVersion() };
  return built;
}

/** دمج مجلد جديد في العرض الحالي: كل جذر يصبح مجلدًا أعلى باسمه. */
function mergeIndexes(current: Index, next: Index): Index {
  const prefix = (files: IndexedFile[], label: string) =>
    files.map((f) => {
      const dir = f.dir ? `${label}/${f.dir}` : label;
      return { ...f, dir, id: `${dir}/${f.name}` };
    });
  const alreadyMerged =
    current.roots.length > 1 ||
    current.rootName === "محتويات الجهاز" ||
    current.rootName === "جرد الهاتف";
  const currentFiles = alreadyMerged
    ? current.files
    : prefix(current.files, current.rootName);
  const seen = new Set(currentFiles.map((f) => f.id));
  const added = prefix(next.files, next.rootName).filter((f) => !seen.has(f.id));
  const roots = [...current.roots];
  if (!roots.includes(next.rootName)) roots.push(next.rootName);
  return buildIndex(
    "محتويات الجهاز",
    [...currentFiles, ...added],
    current.truncated || next.truncated,
    [],
    roots,
  );
}

function folderAt(root: FolderNode, path: string): FolderNode | null {
  if (!path) return root;
  let node = root;
  for (const part of path.split("/")) {
    const next = node.children.find((c) => c.name === part);
    if (!next) return null;
    node = next;
  }
  return node;
}

async function fileOf(entry: IndexedFile): Promise<File> {
  if (entry.file) return entry.file;
  if (entry.fileHandle) return entry.fileHandle.getFile();
  if (entry.nativePath) {
    const response = await fetch(nativeUrl(entry.nativePath));
    if (!response.ok) throw new Error("تعذّر قراءة الملف");
    const blob = await response.blob();
    return new File([blob], entry.name, { type: blob.type, lastModified: entry.modified });
  }
  throw new Error("تعذّر قراءة الملف");
}

// ---------------------------------------------------------------------------
// الأقسام — نفس ترتيب وألوان صورة «الأقسام الرئيسية»
// ---------------------------------------------------------------------------

type CategoryId =
  | "images"
  | "videos"
  | "music"
  | "documents"
  | "pdf"
  | "archives"
  | "apks"
  | "downloads"
  | "favorites"
  | "recent"
  | "screenshots"
  | "camera"
  | "recorder"
  | "facebook"
  | "instagram"
  | "telegram";

interface Category {
  id: CategoryId;
  label: string;
  icon: LucideIcon;
  iconColor: string;
  /** وحدة العدّاد كما في الصورة: صورة / فيديو / ملف / مستند… */
  unit: string;
}

/** ترتيب العرض في الشبكة (RTL: الأول يظهر يمينًا) كما في الصورة. */
const MAIN_CATEGORIES: Category[] = [
  { id: "music", label: "الملفات الصوتية", icon: AudioWaveform, iconColor: "#9333ea", unit: "ملف" },
  { id: "videos", label: "الفيديوهات", icon: Film, iconColor: "#7c3aed", unit: "فيديو" },
  { id: "images", label: "الصور", icon: ImageIcon, iconColor: "#2563eb", unit: "صورة" },
  { id: "archives", label: "ملفات مضغوطة", icon: FileArchive, iconColor: "#9333ea", unit: "أرشيف" },
  { id: "pdf", label: "ملفات PDF", icon: FileText, iconColor: "#dc2626", unit: "ملف" },
  { id: "documents", label: "المستندات", icon: FileText, iconColor: "#2563eb", unit: "مستند" },
  { id: "favorites", label: "المفضلة", icon: Star, iconColor: "#f59e0b", unit: "ملف" },
  { id: "downloads", label: "التنزيلات", icon: Download, iconColor: "#2563eb", unit: "ملف" },
  { id: "apks", label: "التطبيقات APK", icon: Bot, iconColor: "#16a34a", unit: "تطبيق" },
  { id: "recent", label: "الملفات الحديثة", icon: History, iconColor: "#64748b", unit: "ملف" },
];

/** أقسام إضافية من شاشة التخزين السابقة، تحت «المزيد من الأقسام». */
const EXTRA_CATEGORIES: Category[] = [
  { id: "screenshots", label: "لقطات الشاشة", icon: Scan, iconColor: "#2563eb", unit: "لقطة" },
  { id: "camera", label: "الكاميرا", icon: Camera, iconColor: "#2563eb", unit: "ملف" },
  { id: "recorder", label: "المسجل", icon: AudioWaveform, iconColor: "#26232e", unit: "ملف" },
  { id: "facebook", label: "فيسبوك", icon: Facebook, iconColor: "#1877f2", unit: "ملف" },
  { id: "instagram", label: "إنستغرام", icon: Instagram, iconColor: "#d62976", unit: "ملف" },
  { id: "telegram", label: "تيليغرام", icon: Send, iconColor: "#229ed9", unit: "ملف" },
];

const ALL_CATEGORIES: Category[] = [...MAIN_CATEGORIES, ...EXTRA_CATEGORIES];

const FAVORITES_KEY = "adwat-favorites";

function loadFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

const favoriteId = (f: IndexedFile) => `${f.name}|${f.size}|${f.modified}`;

/**
 * كل أقسام ملف واحد في مرور واحد: النوع والمسار يُحسبان مرة واحدة،
 * بدل إعادة حسابهما لكل قسم عند عدّ عشرات آلاف الملفات.
 */
function categoriesOf(
  f: IndexedFile,
  rootName: string,
  favorites: Set<string>,
): CategoryId[] {
  const kind = kindOf(f.name, f.type);
  const segments = `${rootName}/${f.dir}`.toLowerCase().split("/");
  const has = (...words: string[]) => words.some((w) => segments.some((s) => s.includes(w)));
  const ids: CategoryId[] = [];
  if (["word", "excel", "ppt", "text", "csv", "html"].includes(kind)) ids.push("documents");
  if (kind === "pdf") ids.push("pdf");
  if (kind === "image") ids.push("images");
  if (kind === "video") ids.push("videos");
  if (kind === "audio") ids.push("music");
  if (kind === "archive") ids.push("archives");
  if (extOf(f.name) === "apk") ids.push("apks");
  if (has("download", "تنزيلات", "téléchargement", "telechargement")) ids.push("downloads");
  if (favorites.has(favoriteId(f))) ids.push("favorites");
  // "recent" لا تُحسب هنا: هي أحدث ملفات وتُحسب في categoryList
  if (has("screenshot", "capture", "لقطات") || f.name.toLowerCase().startsWith("screenshot"))
    ids.push("screenshots");
  if (has("dcim", "camera", "appareil", "الكاميرا")) ids.push("camera");
  if (
    kind === "audio" &&
    (has("record", "voice", "مسجل", "تسجيل", "magnétophone", "magnetophone") ||
      /^(rec|voice)/i.test(f.name))
  )
    ids.push("recorder");
  if (has("facebook") || /^fb_/i.test(f.name)) ids.push("facebook");
  if (has("instagram")) ids.push("instagram");
  if (has("telegram")) ids.push("telegram");
  return ids;
}

function inCategory(
  id: CategoryId,
  f: IndexedFile,
  rootName: string,
  favorites: Set<string>,
): boolean {
  return categoriesOf(f, rootName, favorites).includes(id);
}

function itemsLabel(n: number): string {
  if (n === 0) return "فارغ";
  if (n === 1) return "عنصر واحد";
  if (n === 2) return "عنصران";
  if (n <= 10) return `${n} عناصر`;
  return `${n} عنصرًا`;
}

function filesLabel(n: number): string {
  if (n === 0) return "لا ملفات";
  if (n === 1) return "ملف واحد";
  if (n === 2) return "ملفان";
  if (n <= 10) return `${n} ملفات`;
  return `${n} ملفًا`;
}

/** عدّاد بأرقام مجمّعة كما في الصورة: 12,450 */
const grouped = (n: number) => n.toLocaleString("en-US");

/** حجم بوحدات عربية كما في الصورة: 1.2 جيجابايت / 340 ميجابايت */
function compactSize(n: number): { value: string; unit: string } {
  const units = ["بايت", "كيلوبايت", "ميجابايت", "جيجابايت", "تيرابايت"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  const value =
    i === 0 ? `${n}` : v >= 100 ? `${Math.round(v)}` : `${parseFloat(v.toFixed(v >= 10 ? 1 : 2))}`;
  return { value, unit: units[i] ?? "بايت" };
}

const formatBytesAr = (n: number) => {
  const { value, unit } = compactSize(n);
  return `${value} ${unit}`;
};

// ---------------------------------------------------------------------------
// قطع العرض
// ---------------------------------------------------------------------------

const KIND_OUTLINE: Record<FileKind, { icon: LucideIcon; color: string }> = {
  pdf: { icon: FileText, color: "#dc2626" },
  word: { icon: FileText, color: "#2563eb" },
  excel: { icon: FileSpreadsheet, color: "#16a34a" },
  ppt: { icon: Presentation, color: "#ea580c" },
  image: { icon: ImageIcon, color: "#2563eb" },
  text: { icon: FileText, color: "#64748b" },
  csv: { icon: FileSpreadsheet, color: "#16a34a" },
  html: { icon: FileCode, color: "#ea580c" },
  video: { icon: Film, color: "#7c3aed" },
  audio: { icon: AudioWaveform, color: "#9333ea" },
  archive: { icon: FileArchive, color: "#9333ea" },
  other: { icon: FileGlyph, color: "#64748b" },
};

function KindOutlineIcon({ name, type }: { name: string; type: string }) {
  const def = KIND_OUTLINE[kindOf(name, type)];
  const Icon = def.icon;
  return (
    <span
      aria-hidden
      className="flex h-9 w-9 shrink-0 items-center justify-center"
      style={{ color: def.color }}
    >
      <Icon size={25} strokeWidth={1.7} />
    </span>
  );
}

function DeviceThumb({ entry }: { entry: IndexedFile }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    // على الهاتف تُعرض الصورة من مسارها مباشرة دون نسخها في الذاكرة
    if (entry.nativePath) {
      setUrl(nativeUrl(entry.nativePath));
      return;
    }
    let alive = true;
    let objectUrl = "";
    void fileOf(entry)
      .then((file) => {
        if (!alive) return;
        objectUrl = URL.createObjectURL(file);
        setUrl(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [entry]);
  if (!url) return <KindOutlineIcon name={entry.name} type={entry.type} />;
  return <img src={url} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-[8px] object-cover" />;
}

/** بطاقة قسم بيضاء: أيقونة في مربع ملوّن خفيف واسم وعدّاد وحجم، كما في الصورة. */
function CategoryCard({
  category,
  count,
  size,
  onOpen,
}: {
  category: Category;
  /** null = لم يُمنح الوصول بعد، فلا عدّاد */
  count: number | null;
  size: number | null;
  onOpen: () => void;
}) {
  const Icon = category.icon;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={
        count === null
          ? category.label
          : `${category.label}: ${grouped(count)} ${category.unit}، ${formatBytesAr(size ?? 0)}`
      }
      className="flex min-h-[78px] min-w-0 items-center gap-1.5 overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-1.5 py-2.5 text-start shadow-sm transition active:scale-[0.97]"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[11px] font-extrabold leading-tight">{category.label}</span>
        <span className="mt-0.5 block truncate text-[11px] font-semibold leading-tight text-[var(--dim)]">
          {count === null ? "—" : `${grouped(count)} ${category.unit}`}
        </span>
        {count !== null && count > 0 && size !== null && (
          <span className="block truncate text-[10.5px] font-medium leading-tight text-[var(--dim)]">
            {formatBytesAr(size)}
          </span>
        )}
      </span>
      <span
        aria-hidden
        className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[10px]"
        style={{ color: category.iconColor, background: `${category.iconColor}1a` }}
      >
        <Icon size={18} strokeWidth={1.9} fill={category.id === "favorites" ? "currentColor" : "none"} />
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// الشاشة
// ---------------------------------------------------------------------------

type View =
  | { kind: "home" }
  | { kind: "category"; id: CategoryId }
  | { kind: "folder"; path: string };

type SortId = "recent" | "name" | "size";
type BrowseFilter = "all" | "large" | "folders";

const SORTS: { id: SortId; label: string }[] = [
  { id: "recent", label: "التاريخ" },
  { id: "name", label: "الاسم" },
  { id: "size", label: "الحجم" },
];

const FILTERS: { id: BrowseFilter; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "large", label: "ملفات كبيرة" },
  { id: "folders", label: "مجلدات" },
];

export function DeviceFiles({
  actions,
  onSaved,
  initialCategory,
}: {
  actions: AppActions;
  onSaved: () => void;
  /** فتح قسم مباشرة (تبويب «المفضلة» في الشريط السفلي) */
  initialCategory?: CategoryId;
}) {
  const [index, setIndex] = useState<Index | null>(null);
  const [view, setView] = useState<View>(
    initialCategory ? { kind: "category", id: initialCategory } : { kind: "home" },
  );
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [sort, setSort] = useState<SortId>("recent");
  const [filter, setFilter] = useState<BrowseFilter>("all");
  const [menu, setMenu] = useState<"none" | "sort" | "more" | "browseSort">("none");
  const [rowMenu, setRowMenu] = useState<string | null>(null);
  const [showExtra, setShowExtra] = useState(false);
  /** مفاتيح العناصر المحددة: "file:<id>" أو "folder:<path>" */
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);
  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setSelectMode(false);
  }, []);
  /**
   * حد العرض لكل قائمة طويلة (تصفح/قسم/بحث/كبيرة): تُعرض PAGE_SIZE
   * صفًا ثم «عرض المزيد». يُعاد ضبطه عند تغير المسار/القسم/البحث/الفرز.
   */
  const [limits, setLimits] = useState<Record<string, number>>({});
  const resetLimits = useCallback(
    () => setLimits((prev) => (Object.keys(prev).length ? {} : prev)),
    [],
  );
  const limitFor = (key: string): number => limits[key] ?? PAGE_SIZE;
  const showMore = (key: string) =>
    setLimits((prev) => ({ ...prev, [key]: (prev[key] ?? PAGE_SIZE) + PAGE_SIZE }));
  /** تنظيف المكررة: النسخ المحددة للحذف (بمعرف الملف) وعدد المجموعات المعروضة */
  const [dupSelected, setDupSelected] = useState<Set<string>>(new Set());
  const [dupLimit, setDupLimit] = useState(DUP_PAGE);
  /** تأكيد حذف مكررة: الملفات وحجمها الكلي قبل أي حذف */
  const [dupConfirm, setDupConfirm] = useState<{
    label: string;
    files: IndexedFile[];
    size: number;
    /** اختيرت كل نسخ مجموعة ما، فلن تبقى منها نسخة */
    allCopies: boolean;
  } | null>(null);
  const [dupBusy, setDupBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(() => loadFavorites());
  const [remembered, setRemembered] = useState<FsDirHandle | null>(null);
  const [dragging, setDragging] = useState(false);
  /** ورقة اختيار الملفات عند الضغط على قسم قبل منح الوصول */
  const [grantSheet, setGrantSheet] = useState<CategoryId | null>(null);
  const [newSheet, setNewSheet] = useState(false);
  const [manageSheet, setManageSheet] = useState(false);
  const [deviceSheet, setDeviceSheet] = useState(false);
  const [libraryCount, setLibraryCount] = useState(0);
  const [trashCount, setTrashCount] = useState(0);
  /** العرض مسترجع من بيانات آخر اختيار فقط: الإحصائيات حقيقية والفتح يحتاج إذنًا جديدًا */
  const [metaOnly, setMetaOnly] = useState(false);
  /** تاريخ استرجاع آخر ملفات مختارة من ذاكرة التطبيق، أو null لاختيار جديد */
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [cacheSkipped, setCacheSkipped] = useState(0);
  const folderInput = useRef<HTMLInputElement>(null);
  const filesInput = useRef<HTMLInputElement>(null);
  const pendingCategory = useRef<CategoryId | null>(initialCategory ?? null);
  const grantedDir = useRef<FsDirHandle | null>(null);
  const grantedRef = useRef(false);
  const indexRef = useRef<Index | null>(null);
  /** الاختيار التالي يُدمج في العرض بدل استبداله */
  const addModeRef = useRef(false);

  const adopt = useCallback(
    (granted: Index, restored: number | null = null, fromMeta = false) => {
      grantedRef.current = true;
      const merging = restored === null && addModeRef.current && indexRef.current !== null;
      const next =
        merging && indexRef.current ? mergeIndexes(indexRef.current, granted) : granted;
      addModeRef.current = false;
      indexRef.current = next;
      setIndex(next);
      setMetaOnly(fromMeta);
      clearSelection();
      resetLimits();
      setDupSelected(new Set());
      setDupLimit(DUP_PAGE);
      setDupConfirm(null);
      setQuery("");
      setSearchOpen(false);
      setGrantSheet(null);
      setNewSheet(false);
      setManageSheet(false);
      setDeviceSheet(false);
      setRowMenu(null);
      setFilter("all");
      setRestoredAt(restored);
      if (restored === null && !isNativeAndroid) {
        // عرض جديد في المتصفح: بياناته الوصفية تُحفظ دائمًا لتبقى العدّادات
        // والإحصائيات حقيقية عند الرجوع، ونسخ الملفات نفسها تُحفظ
        // فقط إن صغُر مجموعها (وإلا فلا نسخ ضخمة داخل التطبيق).
        const total = next.files.reduce((sum, f) => sum + f.size, 0);
        const materialized = next.files.filter((f) => f.file);
        const persist = async () => {
          await cacheInventoryMeta({
            rootName: next.rootName,
            roots: next.roots,
            savedAt: Date.now(),
            truncated: next.truncated,
            files: next.files.map((f) => ({
              name: f.name,
              size: f.size,
              modified: f.modified,
              type: f.type,
              dir: f.dir,
            })),
          });
          if (materialized.length === next.files.length && total <= 250 * 1024 * 1024) {
            await cacheDeviceFiles(
              next.rootName,
              materialized.map((f) => ({
                name: f.name,
                type: f.type,
                modified: f.modified,
                dir: f.dir,
                blob: f.file as File,
              })),
            );
          } else {
            await clearCachedDeviceFiles();
          }
          onSaved();
        };
        void persist();
      }
      if (restored === null && merging) {
        actions.notify(
          `أُضيف إلى العرض: الآن ${next.files.length.toLocaleString("en-US")} ملف من ${next.roots.length} مجلدات`,
        );
      }
      const pending = pendingCategory.current;
      pendingCategory.current = null;
      if (pending) {
        // نفتح القسم المطلوب دائمًا، حتى لو كان فارغًا، ليرى المستخدم
        // أين دخل ولماذا لا ملفات فيه بدل شاشة خالية بلا تفسير.
        setView({ kind: "category", id: pending });
        return;
      }
      setView({ kind: "home" });
    },
    [actions, onSaved, clearSelection, resetLimits],
  );

  /** نافذة طلب الإذن داخل تطبيق أندرويد */
  const [askAccess, setAskAccess] = useState(false);
  /** عملية مدير ملفات على عنصر من الهاتف (أندرويد فقط) */
  const [nativeOp, setNativeOp] = useState<{
    kind: "delete" | "rename" | "move" | "copy" | "createFolder" | "properties";
    name: string;
    path: string;
    isFolder: boolean;
    size: number;
    modified: number;
    count?: number;
  } | null>(null);
  const [nativeName, setNativeName] = useState("");
  const [nativeDest, setNativeDest] = useState("");
  const [nativeBusy, setNativeBusy] = useState(false);
  /** عملية جماعية على العناصر المحددة (حذف/نقل/نسخ) */
  const [bulkOp, setBulkOp] = useState<"delete" | "move" | "copy" | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const longPressTimer = useRef<number | null>(null);
  const longPressedAt = useRef(0);

  const loadPhone = useCallback(
    async (fresh: boolean) => {
      // الفحص المحفوظ يُعرض فورًا بلا مؤشر انتظار؛ المؤشر للفحص الحقيقي فقط
      if (fresh || !hasCachedScan()) setScanning(true);
      setError("");
      try {
        adopt(await scanNative(fresh));
      } catch {
        setError("تعذّرت قراءة ملفات الهاتف. تأكد من منح الإذن ثم حاول من جديد.");
      } finally {
        setScanning(false);
      }
    },
    [adopt],
  );

  const grantAndScan = async (fresh = false) => {
    setAskAccess(false);
    setGrantSheet(null);
    setNewSheet(false);
    setManageSheet(false);
    setDeviceSheet(false);
    setMenu("none");
    try {
      const { granted } = await DeviceStorage.requestAccess();
      // fresh=false عند الدخول العادي: يُستعمل آخر فحص من الذاكرة إن وُجد،
      // ولا يُعاد فحص الهاتف كله إلا بزر «تحديث» أو بعد تغيير على الهاتف.
      if (granted) await loadPhone(fresh);
      else setError("لم يُمنح الإذن. فعّل «السماح بالوصول إلى كل الملفات» لتظهر ملفاتك.");
    } catch {
      setError("تعذّر طلب الإذن على هذا الهاتف.");
    }
  };

  // على الهاتف لا توجد مجلدات للاختيار: كل أزرار الاختيار تطلب الإذن ثم تفحص
  useEffect(() => {
    if (isNativeAndroid && (deviceSheet || grantSheet)) void grantAndScan(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceSheet, grantSheet]);

  useEffect(() => {
    void lastDirectory().then(setRemembered);
    void listLibrary()
      .then((files) => setLibraryCount(files.length))
      .catch(() => undefined);
    void listTrash()
      .then((files) => setTrashCount(files.length))
      .catch(() => undefined);
    // آخر عرض يظهر مباشرة عند الدخول بعدّاداته الحقيقية: نسخ الملفات
    // إن حُفظت، وإلا بياناته الوصفية (إحصائيات بلا فتح حتى إذن جديد).
    void (async () => {
      if (isNativeAndroid) {
        const { granted } = await DeviceStorage.checkAccess();
        if (granted) await loadPhone(false);
        else setAskAccess(true);
        return;
      }
      const [cached, meta] = await Promise.all([cachedDeviceFiles(), cachedInventoryMeta()]);
      if (grantedRef.current) return;
      if (meta && (!cached || meta.savedAt > cached.savedAt)) {
        const files: IndexedFile[] = meta.files.map((f) => ({
          id: f.dir ? `${f.dir}/${f.name}` : f.name,
          name: f.name,
          size: f.size,
          modified: f.modified,
          type: f.type,
          dir: f.dir,
        }));
        adopt(
          buildIndex(
            meta.rootName === "جرد الهاتف" ? "محتويات الجهاز" : meta.rootName,
            files,
            meta.truncated,
            [],
            meta.roots,
          ),
          meta.savedAt,
          true,
        );
        return;
      }
      if (!cached) return;
      const files: IndexedFile[] = cached.files.map((f) => ({
        id: f.dir ? `${f.dir}/${f.name}` : f.name,
        name: f.name,
        size: f.blob.size,
        modified: f.modified,
        type: f.type,
        dir: f.dir,
        file: new File([f.blob], f.name, { type: f.type, lastModified: f.modified }),
      }));
      setCacheSkipped(cached.skipped);
      adopt(
        buildIndex(cached.rootName === "جرد الهاتف" ? "محتويات الجهاز" : cached.rootName, files, false),
        cached.savedAt,
      );
    })();
    // adopt ثابتة عمليًا (actions/onSaved من الأب)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDirectory = useCallback(
    async (dir: FsDirHandle) => {
      grantedDir.current = dir;
      setScanning(true);
      setError("");
      try {
        adopt(await scanDirectory(dir));
      } catch {
        setError("تعذّرت قراءة هذا المجلد. ربما تغيّر مكانه أو سُحب الإذن — اختره من جديد.");
      } finally {
        setScanning(false);
      }
    },
    [adopt],
  );

  const chooseFolder = async (add = false) => {
    if (isNativeAndroid) return grantAndScan();
    setError("");
    setMenu("none");
    setGrantSheet(null);
    setNewSheet(false);
    setManageSheet(false);
    setDeviceSheet(false);
    addModeRef.current = add;
    if (supportsDirectoryPicker()) {
      try {
        const dir = await pickDirectory();
        if (!dir) {
          addModeRef.current = false;
          return;
        }
        void rememberDirectory(dir);
        setRemembered(dir);
        await openDirectory(dir);
        return;
      } catch {
        /* محظور داخل الإطار — نرجع لحقل اختيار المجلد */
      }
    }
    folderInput.current?.click();
  };

  const chooseFiles = async (add = false) => {
    if (isNativeAndroid) return grantAndScan();
    setError("");
    setMenu("none");
    setGrantSheet(null);
    setNewSheet(false);
    setManageSheet(false);
    setDeviceSheet(false);
    addModeRef.current = add;
    if (supportsOpenFilePicker()) {
      try {
        const files = await pickFiles();
        if (files.length) {
          grantedDir.current = null;
          adopt(indexFlat(files.map((file) => ({ file, relPath: file.name })), "ملفات مختارة"));
        } else {
          addModeRef.current = false;
        }
        return;
      } catch {
        /* نرجع لحقل اختيار الملفات */
      }
    }
    filesInput.current?.click();
  };

  const reopenRemembered = async () => {
    if (!remembered) return;
    setError("");
    if (await ensureReadPermission(remembered)) {
      await openDirectory(remembered);
    } else {
      setError("لم يُمنح الإذن لفتح المجلد الأخير. اختر المجلد من جديد.");
    }
  };

  const refresh = () => {
    setMenu("none");
    if (isNativeAndroid) void grantAndScan(true);
    else if (grantedDir.current) void openDirectory(grantedDir.current);
    else actions.notify("اختر مجلدًا أولًا ليتحدّث العرض");
  };

  const goHomeView = useCallback(() => {
    pendingCategory.current = null;
    clearSelection();
    resetLimits();
    setRowMenu(null);
    setFilter("all");
    setView({ kind: "home" });
  }, [clearSelection, resetLimits]);

  const openCategory = (id: CategoryId) => {
    if (!index) {
      // لم يُمنح الوصول بعد: ورقة اختيار واضحة (ملفات أو مجلد)،
      // ثم يُفتح القسم مباشرة بعد الاختيار. فتح منتقي المجلدات
      // تلقائيًا كان يفشل بصمت على الهاتف فلا يظهر شيء.
      pendingCategory.current = id;
      setGrantSheet(id);
      return;
    }
    clearSelection();
    resetLimits();
    setRowMenu(null);
    setFilter("all");
    setView({ kind: "category", id });
  };

  const openFolder = (path: string) => {
    clearSelection();
    resetLimits();
    setRowMenu(null);
    setFilter("all");
    setView(path ? { kind: "folder", path } : { kind: "home" });
  };

  const toggleFavorite = (f: IndexedFile) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      const id = favoriteId(f);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify([...next]));
      } catch {
        /* التخزين ممتلئ — تبقى المفضلة لهذه الجلسة */
      }
      return next;
    });
  };

  const categoryList = useCallback(
    (id: CategoryId): IndexedFile[] => {
      if (!index) return [];
      if (id === "recent") {
        return [...index.files].sort((a, b) => b.modified - a.modified).slice(0, RECENT_LIMIT);
      }
      return index.files.filter((f) => inCategory(id, f, index.rootName, favorites));
    },
    [index, favorites],
  );

  // عدّادات الأقسام وأحجامها في مرور واحد على الملفات (لا مرور لكل قسم)
  const { counts, sizes } = useMemo(() => {
    const counts = new Map<CategoryId, number>();
    const sizes = new Map<CategoryId, number>();
    if (index) {
      for (const f of index.files) {
        for (const id of categoriesOf(f, index.rootName, favorites)) {
          counts.set(id, (counts.get(id) ?? 0) + 1);
          sizes.set(id, (sizes.get(id) ?? 0) + f.size);
        }
      }
      const recent = [...index.files]
        .sort((a, b) => b.modified - a.modified)
        .slice(0, RECENT_LIMIT);
      counts.set("recent", recent.length);
      sizes.set(
        "recent",
        recent.reduce((sum, f) => sum + f.size, 0),
      );
    }
    return { counts, sizes };
  }, [index, favorites]);

  const sortFiles = useCallback(
    (list: IndexedFile[]) => {
      const out = [...list];
      if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
      else if (sort === "size") out.sort((a, b) => b.size - a.size);
      else out.sort((a, b) => b.modified - a.modified);
      return out;
    },
    [sort],
  );

  const sortFolders = useCallback(
    (list: FolderNode[]) => {
      const out = [...list];
      if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
      else if (sort === "size") out.sort((a, b) => b.size - a.size);
      else out.sort((a, b) => b.latest - a.latest);
      return out;
    },
    [sort],
  );

  const searching = searchOpen && query.trim() !== "";
  const searchResults = useMemo(() => {
    if (!index || !searching) return [];
    const q = query.trim().toLowerCase();
    return sortFiles(index.files.filter((f) => f.name.toLowerCase().includes(q)));
  }, [index, searching, query, sortFiles]);

  const browsePath = view.kind === "folder" ? view.path : "";
  const browseFolder = index ? folderAt(index.root, browsePath) : null;
  // قوائم العرض محسوبة مرة عند تغيرها، لا فرز/تصفية في كل render
  const categoryFiles = useMemo(
    () => (index && view.kind === "category" ? sortFiles(categoryList(view.id)) : []),
    [index, view, sortFiles, categoryList],
  );
  const sortedBrowseFolders = useMemo(
    () => (browseFolder ? sortFolders(browseFolder.children) : []),
    [browseFolder, sortFolders],
  );
  const sortedBrowseFiles = useMemo(
    () => (browseFolder ? sortFiles(browseFolder.files) : []),
    [browseFolder, sortFiles],
  );
  const largeFiles = useMemo(() => {
    if (!index || filter !== "large") return [];
    return index.files
      .filter(
        (f) =>
          f.size >= LARGE_BYTES &&
          (!browsePath || f.dir === browsePath || f.dir.startsWith(`${browsePath}/`)),
      )
      .sort((a, b) => b.size - a.size);
  }, [index, filter, browsePath]);

  const totalSize = index?.root.size ?? 0;


  // ------------------------------------------- إحصائيات محتويات الجهاز
  const stats = useMemo(() => {
    const TYPE_INDEX: Record<string, number> = {
      images: 0,
      videos: 1,
      audio: 2,
      documents: 3,
      pdf: 4,
      archives: 5,
      apks: 6,
      other: 7,
    };
    const types = [
      { id: "images", label: "الصور", color: "#7c3aed", count: 0, size: 0 },
      { id: "videos", label: "الفيديوهات", color: "#f59e0b", count: 0, size: 0 },
      { id: "audio", label: "الصوتيات", color: "#06b6d4", count: 0, size: 0 },
      { id: "documents", label: "المستندات", color: "#2563eb", count: 0, size: 0 },
      { id: "pdf", label: "ملفات PDF", color: "#dc2626", count: 0, size: 0 },
      { id: "archives", label: "الملفات المضغوطة", color: "#c026d3", count: 0, size: 0 },
      { id: "apks", label: "التطبيقات APK", color: "#16a34a", count: 0, size: 0 },
      { id: "other", label: "أخرى", color: "#94a3b8", count: 0, size: 0 },
    ];
    if (!index) {
      return {
        types,
        folders: [] as { path: string; name: string; size: number; count: number }[],
        folderCount: 0,
        largest: [] as IndexedFile[],
        newest: [] as IndexedFile[],
        oldest: [] as IndexedFile[],
        duplicates: [] as DuplicateGroup[],
        duplicateCopies: 0,
        duplicateWasted: 0,
        largeCount: 0,
        largeSize: 0,
      };
    }
    for (const f of index.files) {
      const kind = kindOf(f.name, f.type);
      const id =
        extOf(f.name) === "apk"
          ? "apks"
          : kind === "image"
            ? "images"
            : kind === "video"
              ? "videos"
              : kind === "audio"
                ? "audio"
                : kind === "pdf"
                  ? "pdf"
                  : ["word", "excel", "ppt", "text", "csv", "html"].includes(kind)
                    ? "documents"
                    : kind === "archive"
                      ? "archives"
                      : "other";
      const group = types[TYPE_INDEX[id] ?? 7];
      if (group) {
        group.count += 1;
        group.size += f.size;
      }
    }
    const folders: { path: string; name: string; size: number; count: number }[] = [];
    const walk = (node: FolderNode): number => {
      let count = node.files.length;
      for (const child of node.children) count += walk(child);
      if (node.path) folders.push({ path: node.path, name: node.name, size: node.size, count });
      return count;
    };
    walk(index.root);
    folders.sort((a, b) => b.size - a.size);
    const dated = index.files.filter((f) => f.modified > 0);
    // الملفات المكررة: نفس الاسم والحجم في أكثر من مكان
    const byKey = new Map<string, IndexedFile[]>();
    for (const f of index.files) {
      if (f.size === 0) continue;
      const key = `${f.name.toLowerCase()}|${f.size}`;
      const group = byKey.get(key);
      if (group) group.push(f);
      else byKey.set(key, [f]);
    }
    // كل المجموعات (لا أمثلة فقط) لأداة التنظيف؛ أول نسخة هي التي تبقى:
    // الأقصر مسارًا ثم الأقدم، وباقي النسخ زائدة قابلة للحذف.
    const duplicateGroups: DuplicateGroup[] = [...byKey.entries()]
      .filter(([, g]) => g.length > 1)
      .map(([key, g]) => {
        const copies = [...g].sort(
          (a, b) => a.dir.length - b.dir.length || a.modified - b.modified,
        );
        const first = copies[0] as IndexedFile;
        return { key, name: first.name, size: first.size, copies };
      })
      .sort((a, b) => (b.copies.length - 1) * b.size - (a.copies.length - 1) * a.size);
    const large = index.files.filter((f) => f.size >= LARGE_BYTES);
    const byDateDesc = [...dated].sort((a, b) => b.modified - a.modified);
    return {
      types,
      folders: folders.slice(0, 10),
      folderCount: folders.length,
      largest: [...index.files].sort((a, b) => b.size - a.size).slice(0, 10),
      newest: byDateDesc.slice(0, 5),
      oldest: byDateDesc.slice(-5).reverse(),
      duplicates: duplicateGroups,
      duplicateCopies: duplicateGroups.reduce((sum, g) => sum + g.copies.length - 1, 0),
      duplicateWasted: duplicateGroups.reduce(
        (sum, g) => sum + (g.copies.length - 1) * g.size,
        0,
      ),
      largeCount: large.length,
      largeSize: large.reduce((sum, f) => sum + f.size, 0),
    };
  }, [index]);

  const title =
    view.kind === "category"
      ? (ALL_CATEGORIES.find((c) => c.id === view.id)?.label ?? "مستكشف الملفات")
      : view.kind === "folder"
        ? (browseFolder?.name ?? "مستكشف الملفات")
        : "أدواتي";

  const goBack = () => {
    setRowMenu(null);
    if (selectMode) {
      clearSelection();
      return;
    }
    if (searching || searchOpen) {
      setQuery("");
      setSearchOpen(false);
      return;
    }
    if (view.kind === "folder" && view.path.includes("/")) {
      setView({ kind: "folder", path: view.path.slice(0, view.path.lastIndexOf("/")) });
      clearSelection();
      resetLimits();
      setFilter("all");
      return;
    }
    if (view.kind !== "home") {
      goHomeView();
      return;
    }
    actions.goBack();
  };

  const toggleSelected = (key: string) => {
    setSelectMode(true);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const saveEntries = async (list: IndexedFile[]) => {
    if (!list.length || saving) return;
    setSaving(true);
    let saved = 0;
    for (const entry of list) {
      try {
        await saveToLibrary(entry.name, await fileOf(entry));
        saved += 1;
      } catch {
        /* يُتخطى غير القابل للقراءة */
      }
    }
    setSaving(false);
    clearSelection();
    if (saved) {
      onSaved();
      actions.notify(saved === 1 ? "حُفظ الملف في «ملفاتي»" : `حُفظ ${saved} ملف في «ملفاتي»`);
    } else {
      actions.notify("تعذّر حفظ الملفات المحددة");
    }
  };

  const shareEntry = async (entry: IndexedFile) => {
    if (entry.nativePath) {
      await shareNative(entry.nativePath);
      return;
    }
    try {
      const file = await fileOf(entry);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: entry.name });
      } else {
        actions.notify("المشاركة غير متاحة هنا — احفظ الملف في «ملفاتي» ثم شاركه منها");
      }
    } catch {
      /* ألغى المستخدم المشاركة */
    }
  };

  const openEntry = (entry: IndexedFile) => {
    setRowMenu(null);
    if (!entry.file && !entry.fileHandle && !entry.nativePath) {
      actions.notify("هذا من آخر عرض محفوظ — اختر مجلده مجددًا لفتح الملف");
      return;
    }
    // كل ملفات الهاتف تُفتح بتطبيقات الهاتف الأصلية (Intent) حتى يبقى
    // التطبيق خفيفًا: لا نسخ في الذاكرة ولا معاينة ثقيلة داخل WebView
    // (فيديو 700MB كان يجمّد التطبيق). المعاينة الداخلية تبقى لنتائج
    // الأدوات و«ملفاتي» فقط.
    if (entry.nativePath) {
      void openWithNative(entry.nativePath);
      return;
    }
    void fileOf(entry)
      .then((file) => actions.openViewer({ name: entry.name, blob: file }))
      .catch(() => actions.notify("تعذّرت قراءة هذا الملف"));
  };

  // --------------------------------------- عمليات مدير الملفات (أندرويد)
  const nativeRootPath = useMemo(() => {
    const any = index?.files.find((f) => f.nativePath);
    if (!any?.nativePath) return "";
    return any.nativePath.slice(0, any.nativePath.length - any.id.length - 1);
  }, [index]);
  const nativeRoot = (): string => nativeRootPath;

  const folderNativePath = (path: string): string => {
    const rootPath = nativeRoot();
    return path ? `${rootPath}/${path}` : rootPath;
  };

  const nativeError = (e: unknown): string => {
    const code = e instanceof Error ? e.message : String(e);
    if (code.includes("ALREADY_EXISTS")) return "يوجد عنصر بهذا الاسم هناك";
    if (code.includes("NOT_FOUND")) return "لم يُعثر على العنصر — حدّث العرض";
    if (code.includes("NO_ACCESS")) return "لم يُمنح إذن الوصول إلى الملفات";
    if (code.includes("SAME_PLACE")) return "العنصر موجود هناك أصلًا";
    if (code.includes("NO_APP")) return "لا يوجد تطبيق على الهاتف يفتح هذا الملف";
    if (code.includes("BAD_NAME")) return "اسم غير صالح";
    return "تعذّرت العملية على الهاتف";
  };

  /**
   * تحديث محلي فوري بعد عملية ناجحة على الهاتف: تُعدَّل القائمة
   * والعدّادات والإحصائيات في مكانها دون أي إعادة فحص ودون مؤشر
   * «جارٍ فحص…». الفحص الكامل يبقى لزر «تحديث» اليدوي فقط.
   */
  const applyLocalChange = (
    mutate: (files: IndexedFile[], folders: Set<string>) => IndexedFile[] | void,
  ) => {
    const cur = indexRef.current;
    if (!cur) return;
    const folders = new Set<string>();
    const walk = (node: FolderNode) => {
      for (const child of node.children) {
        folders.add(child.path);
        walk(child);
      }
    };
    walk(cur.root);
    let files = [...cur.files];
    const out = mutate(files, folders);
    if (out) files = out;
    const next = buildIndex(cur.rootName, files, cur.truncated, [...folders], cur.roots);
    indexRef.current = next;
    setIndex(next);
    if (isNativeAndroid) {
      updateLastScan((scan) => {
        scan.files = files
          .filter((f) => f.nativePath)
          .map((f) => ({ path: f.id, size: f.size, modified: f.modified }));
        scan.folders = [...folders];
      });
      if (cachedNativeIndex)
        cachedNativeIndex = { ...cachedNativeIndex, index: next, version: cachedScanVersion() };
    }
    if (view.kind === "folder" && view.path && !folderAt(next.root, view.path)) {
      setView({ kind: "home" });
    }
    onSaved();
  };

  const relOf = (absPath: string): string => {
    const root = nativeRoot();
    return root && absPath.startsWith(`${root}/`) ? absPath.slice(root.length + 1) : absPath;
  };

  /** إزالة عناصر (ملفات/مجلدات بمساراتها المطلقة) من العرض محليًا */
  const removeLocalPaths = (absPaths: string[]) => {
    const rels = absPaths.map(relOf);
    const under = (path: string) =>
      rels.some((rel) => path === rel || path.startsWith(`${rel}/`));
    applyLocalChange((files, folders) => {
      for (const folder of [...folders]) if (under(folder)) folders.delete(folder);
      return files.filter((f) => !under(f.id));
    });
  };

  /** نقل/نسخ عناصر إلى مجلد وجهة (مسار نسبي) في العرض محليًا */
  const moveLocalPaths = (absPaths: string[], destRel: string, copy: boolean) => {
    const root = nativeRoot();
    applyLocalChange((files, folders) => {
      let next = copy ? [...files] : files;
      for (const abs of absPaths) {
        const oldRel = relOf(abs);
        const name = oldRel.split("/").pop() ?? oldRel;
        const newRel = destRel ? `${destRel}/${name}` : name;
        if (newRel === oldRel) continue;
        const isFolder = folders.has(oldRel);
        if (isFolder) {
          const movedFolders = [...folders].filter(
            (f) => f === oldRel || f.startsWith(`${oldRel}/`),
          );
          if (!copy) for (const f of movedFolders) folders.delete(f);
          for (const f of movedFolders)
            folders.add(newRel + f.slice(oldRel.length));
          if (destRel) folders.add(destRel);
          const affected = next.filter(
            (f) => f.dir === oldRel || f.dir.startsWith(`${oldRel}/`),
          );
          const remapped = affected.map((f) => {
            const dir = newRel + f.dir.slice(oldRel.length);
            const id = `${dir}/${f.name}`;
            return { ...f, dir, id, nativePath: `${root}/${id}` };
          });
          next = copy
            ? [...next, ...remapped]
            : [...next.filter((f) => !affected.includes(f)), ...remapped];
        } else {
          const file = next.find((f) => f.id === oldRel);
          if (!file) continue;
          const moved = {
            ...file,
            dir: destRel,
            id: newRel,
            nativePath: `${root}/${newRel}`,
            modified: copy ? Date.now() : file.modified,
          };
          next = copy
            ? [...next, moved]
            : next.map((f) => (f.id === oldRel ? moved : f));
          if (destRel) folders.add(destRel);
        }
      }
      return next;
    });
  };

  const afterNativeChange = (message: string) => {
    setNativeOp(null);
    clearSelection();
    actions.notify(message);
  };

  const runNativeOp = async () => {
    if (!nativeOp || nativeBusy) return;
    setNativeBusy(true);
    try {
      if (nativeOp.kind === "delete") {
        await DeviceStorage.delete({ path: nativeOp.path });
        removeLocalPaths([nativeOp.path]);
        afterNativeChange(
          nativeOp.isFolder ? "حُذف المجلد من الهاتف" : "حُذف الملف من الهاتف",
        );
      } else if (nativeOp.kind === "rename") {
        const newName = nativeName.trim();
        await DeviceStorage.rename({ path: nativeOp.path, name: newName });
        const oldRel = relOf(nativeOp.path);
        const parentRel = oldRel.includes("/")
          ? oldRel.slice(0, oldRel.lastIndexOf("/"))
          : "";
        // إعادة التسمية = نقل محلي إلى نفس المجلد بالاسم الجديد:
        // نحرّك العنصر مؤقتًا عبر moveLocalPaths بعد تعديل اسمه في القائمة
        applyLocalChange((files, folders) => {
          const root = nativeRoot();
          const newRel = parentRel ? `${parentRel}/${newName}` : newName;
          if (nativeOp.isFolder) {
            for (const f of [...folders]) {
              if (f === oldRel || f.startsWith(`${oldRel}/`)) {
                folders.delete(f);
                folders.add(newRel + f.slice(oldRel.length));
              }
            }
            return files.map((f) => {
              if (f.dir !== oldRel && !f.dir.startsWith(`${oldRel}/`)) return f;
              const dir = newRel + f.dir.slice(oldRel.length);
              const id = `${dir}/${f.name}`;
              return { ...f, dir, id, nativePath: `${root}/${id}` };
            });
          }
          return files.map((f) =>
            f.id === oldRel
              ? { ...f, name: newName, id: newRel, nativePath: `${root}/${newRel}` }
              : f,
          );
        });
        afterNativeChange("أُعيدت تسمية العنصر");
      } else if (nativeOp.kind === "move" || nativeOp.kind === "copy") {
        const destDir = folderNativePath(nativeDest);
        if (nativeOp.kind === "move") {
          await DeviceStorage.move({ path: nativeOp.path, destDir });
          moveLocalPaths([nativeOp.path], nativeDest, false);
          afterNativeChange("نُقل العنصر");
        } else {
          await DeviceStorage.copy({ path: nativeOp.path, destDir });
          moveLocalPaths([nativeOp.path], nativeDest, true);
          afterNativeChange("نُسخ العنصر");
        }
      } else if (nativeOp.kind === "createFolder") {
        const folderName = nativeName.trim();
        await DeviceStorage.createFolder({ parent: nativeOp.path, name: folderName });
        const parentRel = relOf(nativeOp.path);
        applyLocalChange((_files, folders) => {
          folders.add(parentRel ? `${parentRel}/${folderName}` : folderName);
        });
        afterNativeChange("أُنشئ المجلد");
      }
    } catch (e) {
      actions.notify(nativeError(e));
    } finally {
      setNativeBusy(false);
    }
  };

  const startNativeOp = (
    kind: "delete" | "rename" | "move" | "copy" | "createFolder" | "properties",
    name: string,
    path: string,
    isFolder: boolean,
    size = 0,
    modified = 0,
    count?: number,
  ) => {
    setRowMenu(null);
    setNativeName(kind === "rename" ? name : "");
    setNativeDest(browsePath);
    setNativeOp({ kind, name, path, isFolder, size, modified, count });
  };

  const shareNative = async (path: string) => {
    setRowMenu(null);
    try {
      await DeviceStorage.share({ path });
    } catch (e) {
      actions.notify(nativeError(e));
    }
  };

  const openWithNative = async (path: string) => {
    setRowMenu(null);
    try {
      await DeviceStorage.openWith({ path });
    } catch (e) {
      actions.notify(nativeError(e));
    }
  };

  const subtreeFiles = (path: string): IndexedFile[] => {
    if (!index) return [];
    if (!path) return index.files;
    return index.files.filter((f) => f.dir === path || f.dir.startsWith(`${path}/`));
  };

  // ------------------------------------------ التحديد المتعدد والعمليات الجماعية
  const fileKey = (f: IndexedFile) => `file:${f.id}`;
  const folderKey = (path: string) => `folder:${path}`;

  const selectedFiles = (): IndexedFile[] =>
    index ? index.files.filter((f) => selected.has(fileKey(f))) : [];

  const selectedFolderPaths = (): string[] =>
    [...selected]
      .filter((k) => k.startsWith("folder:"))
      .map((k) => k.slice("folder:".length));

  /** مسارات الهاتف للعناصر المحددة، دون عناصر داخل مجلد محدد أصلًا */
  const selectedNativePaths = (): string[] => {
    const paths = [
      ...selectedFiles()
        .map((f) => f.nativePath)
        .filter((v): v is string => Boolean(v)),
      ...selectedFolderPaths().map((path) => folderNativePath(path)),
    ].sort((a, b) => a.length - b.length);
    const kept: string[] = [];
    for (const path of paths) {
      if (!kept.some((k) => path === k || path.startsWith(`${k}/`))) kept.push(path);
    }
    return kept;
  };

  const enterSelect = (key: string) => {
    setRowMenu(null);
    setSelectMode(true);
    setSelected((prev) => new Set(prev).add(key));
  };

  /** ضغط مطوّل على صف يدخل وضع التحديد ويحدد العنصر */
  const longPressProps = (key: string) => ({
    onPointerDown: () => {
      if (selectMode) return;
      longPressTimer.current = window.setTimeout(() => {
        longPressedAt.current = Date.now();
        enterSelect(key);
      }, 500);
    },
    onPointerUp: () => {
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    },
    onPointerLeave: () => {
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    },
    onPointerCancel: () => {
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    },
    onContextMenu: (e: { preventDefault: () => void }) => {
      e.preventDefault();
      if (!selectMode) {
        longPressedAt.current = Date.now();
        enterSelect(key);
      }
    },
  });

  const justLongPressed = () => Date.now() - longPressedAt.current < 700;

  /** مفاتيح العناصر المعروضة الآن فعلًا (لتحديد الكل) */
  const visibleKeys = (): string[] => {
    if (!index) return [];
    if (searching) return searchResults.slice(0, limitFor("search")).map(fileKey);
    if (view.kind === "category") return categoryFiles.slice(0, limitFor("category")).map(fileKey);
    if (!browseFolder) return [];
    if (filter === "large") return largeFiles.slice(0, limitFor("large")).map(fileKey);
    if (filter === "folders")
      return sortedBrowseFolders.slice(0, limitFor("browse")).map((c) => folderKey(c.path));
    const limit = limitFor("browse");
    return [
      ...sortedBrowseFolders.slice(0, limit).map((c) => folderKey(c.path)),
      ...sortedBrowseFiles
        .slice(0, Math.max(0, limit - sortedBrowseFolders.length))
        .map(fileKey),
    ];
  };

  const allVisibleSelected = (() => {
    const keys = visibleKeys();
    return keys.length > 0 && keys.every((k) => selected.has(k));
  })();

  const toggleSelectAll = () => {
    const keys = visibleKeys();
    setSelectMode(true);
    setSelected((prev) => {
      const next = new Set(prev);
      if (keys.every((k) => next.has(k))) keys.forEach((k) => next.delete(k));
      else keys.forEach((k) => next.add(k));
      return next;
    });
  };

  const bulkSummary = (
    verb: string,
    result: { succeeded: number; failed: number },
  ): string =>
    result.failed === 0
      ? `${verb} ${result.succeeded} عنصر`
      : `${verb} ${result.succeeded} عنصر وتعذّر ${result.failed}`;

  const shareSelected = async () => {
    const files = selectedFiles();
    if (isNativeAndroid) {
      const paths = files
        .map((f) => f.nativePath)
        .filter((v): v is string => Boolean(v));
      if (!paths.length) {
        actions.notify("حدّد ملفات للمشاركة — المجلدات لا تُشارك");
        return;
      }
      try {
        const result = await DeviceStorage.shareMany({ paths });
        if (result.succeeded > 0) {
          clearSelection();
          if (result.failed > 0) {
            actions.notify(`شُورك ${result.succeeded} ملف وتعذّر ${result.failed}`);
          }
        } else {
          actions.notify("تعذّرت مشاركة الملفات المحددة");
        }
      } catch (e) {
        actions.notify(nativeError(e));
      }
      return;
    }
    try {
      const picked: File[] = [];
      for (const entry of files) {
        try {
          picked.push(await fileOf(entry));
        } catch {
          /* يُتخطى غير القابل للقراءة */
        }
      }
      if (picked.length && navigator.canShare?.({ files: picked })) {
        await navigator.share({ files: picked });
        clearSelection();
      } else {
        actions.notify("المشاركة غير متاحة هنا — احفظ الملفات في «ملفاتي» ثم شاركها منها");
      }
    } catch {
      /* ألغى المستخدم المشاركة */
    }
  };

  const runBulkOp = async () => {
    if (!bulkOp || bulkBusy) return;
    const paths = selectedNativePaths();
    if (!paths.length) {
      actions.notify("لا عناصر محددة من الهاتف");
      setBulkOp(null);
      return;
    }
    setBulkBusy(true);
    try {
      const result =
        bulkOp === "delete"
          ? await DeviceStorage.deleteMany({ paths })
          : bulkOp === "move"
            ? await DeviceStorage.moveMany({ paths, destDir: folderNativePath(nativeDest) })
            : await DeviceStorage.copyMany({ paths, destDir: folderNativePath(nativeDest) });
      const verb =
        bulkOp === "delete" ? "حُذف" : bulkOp === "move" ? "نُقل" : "نُسخ";
      setBulkOp(null);
      if (result.succeeded > 0) {
        const donePaths = result.results.filter((r) => r.ok).map((r) => r.path);
        if (bulkOp === "delete") removeLocalPaths(donePaths);
        else moveLocalPaths(donePaths, nativeDest, bulkOp === "copy");
        clearSelection();
        actions.notify(bulkSummary(verb, result));
      } else {
        actions.notify("تعذّرت العملية على كل العناصر المحددة");
      }
    } catch (e) {
      actions.notify(nativeError(e));
    } finally {
      setBulkBusy(false);
    }
  };

  // ------------------------------------------ تنظيف الملفات المكررة
  /** كل النسخ الزائدة: كل نسخة بعد الأولى في كل مجموعة */
  const extraCopies = useMemo(
    () => stats.duplicates.flatMap((g) => g.copies.slice(1)),
    [stats],
  );
  const dupById = useMemo(() => {
    const map = new Map<string, IndexedFile>();
    for (const g of stats.duplicates) for (const c of g.copies) map.set(c.id, c);
    return map;
  }, [stats]);
  const selectedDupFiles = [...dupSelected]
    .map((id) => dupById.get(id))
    .filter((f): f is IndexedFile => Boolean(f));
  /** الحذف من الهاتف متاح فقط للملفات ذات مسار حقيقي على الهاتف */
  const canDeleteDup =
    isNativeAndroid && stats.duplicates.some((g) => g.copies.some((c) => c.nativePath));

  const toggleDup = (id: string) =>
    setDupSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** يفتح تأكيد الحذف دائمًا: العدد والمساحة المحررة وأنه نهائي */
  const askDupDelete = (files: IndexedFile[], label: string) => {
    const deletable = files.filter((f) => f.nativePath);
    if (!deletable.length) {
      actions.notify("الحذف من الهاتف متاح داخل تطبيق أندرويد فقط");
      return;
    }
    const ids = new Set(deletable.map((f) => f.id));
    setDupConfirm({
      label,
      files: deletable,
      size: deletable.reduce((sum, f) => sum + f.size, 0),
      allCopies: stats.duplicates.some((g) => g.copies.every((c) => ids.has(c.id))),
    });
  };

  const runDupDelete = async () => {
    if (!dupConfirm || dupBusy) return;
    const paths = dupConfirm.files
      .map((f) => f.nativePath)
      .filter((v): v is string => Boolean(v));
    const sizeByPath = new Map(dupConfirm.files.map((f) => [f.nativePath as string, f.size]));
    setDupBusy(true);
    try {
      const result = await DeviceStorage.deleteMany({ paths });
      setDupConfirm(null);
      setDupSelected(new Set());
      if (result.succeeded > 0) {
        const freed = result.results
          .filter((r) => r.ok)
          .reduce((sum, r) => sum + (sizeByPath.get(r.path) ?? 0), 0);
        // تحديث محلي فوري: تختفي المحذوفة وتتحدث الإحصائيات والمكررة
        // دون إعادة فحص الهاتف ودون انتظار.
        removeLocalPaths(result.results.filter((r) => r.ok).map((r) => r.path));
        actions.notify(
          result.failed > 0
            ? `حُذف ${result.succeeded} ملف وتحررت ${formatBytesAr(freed)}، وتعذّر ${result.failed}`
            : `حُذف ${result.succeeded} ملف وتحررت ${formatBytesAr(freed)}`,
        );
      } else {
        actions.notify("تعذّر حذف الملفات المكررة المحددة");
      }
    } catch (e) {
      actions.notify(nativeError(e));
    } finally {
      setDupBusy(false);
    }
  };

  const saveSelected = () => {
    const byId = new Map<string, IndexedFile>();
    for (const f of selectedFiles()) byId.set(f.id, f);
    for (const path of selectedFolderPaths()) {
      for (const f of subtreeFiles(path)) byId.set(f.id, f);
    }
    void saveEntries([...byId.values()]);
  };

  // ------------------------------------------ الضغط وفك الضغط
  /** فتح أداة الضغط بالعناصر المختارة (ملفات ومجلدات ببنيتها) */
  const compressEntries = async (entries: { entry: IndexedFile; name: string }[]) => {
    if (!entries.length) {
      actions.notify("لا ملفات للضغط");
      return;
    }
    setRowMenu(null);
    clearSelection();
    if (entries.every(({ entry }) => entry.nativePath)) {
      // ملفات الهاتف تمر بمساراتها دون نسخها في الذاكرة الآن؛
      // أداة الضغط تقرؤها عند التنفيذ فقط.
      actions.openTool(
        "zip-create",
        entries.map(({ entry, name }) => ({
          name,
          blob: new Blob([]),
          nativePath: entry.nativePath,
          size: entry.size,
        })),
      );
      return;
    }
    setSaving(true);
    try {
      const preset = [];
      for (const { entry, name } of entries) {
        try {
          preset.push({ name, blob: await fileOf(entry) });
        } catch {
          /* يُتخطى غير القابل للقراءة */
        }
      }
      if (preset.length) actions.openTool("zip-create", preset);
      else actions.notify("تعذّرت قراءة الملفات المحددة");
    } finally {
      setSaving(false);
    }
  };

  const compressSelected = () => {
    const byId = new Map<string, { entry: IndexedFile; name: string }>();
    for (const f of selectedFiles()) byId.set(f.id, { entry: f, name: f.id });
    for (const path of selectedFolderPaths()) {
      for (const f of subtreeFiles(path)) byId.set(f.id, { entry: f, name: f.id });
    }
    void compressEntries([...byId.values()]);
  };

  /** فك ضغط أرشيف داخل التطبيق (ZIP) أو توجيه RAR بصراحة في الأداة */
  const extractEntry = async (entry: IndexedFile) => {
    setRowMenu(null);
    if (entry.nativePath) {
      actions.openTool("zip-extract", [
        { name: entry.name, blob: new Blob([]), nativePath: entry.nativePath, size: entry.size },
      ]);
      return;
    }
    try {
      actions.openTool("zip-extract", [{ name: entry.name, blob: await fileOf(entry) }]);
    } catch {
      actions.notify("تعذّرت قراءة هذا الملف");
    }
  };

  // ------------------------------------------------------------- صفوف القائمة

  const menuItemClass =
    "flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-start text-[14.5px] font-bold transition hover:bg-[var(--surface-2)]";

  const rowMenuButton = (key: string, label: string) => (
    <button
      type="button"
      aria-label={label}
      aria-expanded={rowMenu === key}
      onClick={() => setRowMenu(rowMenu === key ? null : key)}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-95 hover:bg-[var(--surface-2)]"
    >
      <MoreVertical size={19} />
    </button>
  );

  const selectCheckbox = (key: string, label: string) => (
    <button
      type="button"
      role="checkbox"
      aria-checked={selected.has(key)}
      aria-label={`تحديد ${label}`}
      onClick={() => toggleSelected(key)}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-95 ${
        selected.has(key)
          ? "border-transparent bg-[var(--accent)] text-white"
          : "border-[var(--border)] bg-[var(--surface)] text-transparent"
      }`}
    >
      <Check size={15} strokeWidth={3} />
    </button>
  );

  const fileRow = (entry: IndexedFile, showDir = false) => {
    const isFavorite = favorites.has(favoriteId(entry));
    const key = `file:${entry.id}`;
    return (
      <li key={entry.id} className={`relative flex w-full max-w-full items-center gap-1 py-1 ${rowMenu === key ? "z-40" : ""}`}>
        {selectMode && selectCheckbox(key, entry.name)}
        {kindOf(entry.name, entry.type) === "image" && entry.size < 20 * 1024 * 1024 ? (
          <DeviceThumb entry={entry} />
        ) : (
          <KindOutlineIcon name={entry.name} type={entry.type} />
        )}
        <button
          type="button"
          aria-label={selectMode ? `تحديد ${entry.name}` : `فتح ${entry.name}`}
          aria-pressed={selectMode ? selected.has(key) : undefined}
          {...longPressProps(key)}
          onClick={() => {
            if (justLongPressed()) return;
            if (selectMode) toggleSelected(key);
            else openEntry(entry);
          }}
          className="min-w-0 max-w-full flex-1 overflow-hidden select-none py-2 text-start"
        >
          <span className="flex min-w-0 max-w-full items-center gap-1.5">
            <span className="block min-w-0 flex-1 truncate text-[15px] font-bold" dir="auto">
              {entry.name}
            </span>
            {isFavorite && (
              <Star size={14} className="shrink-0 text-[#f59e0b]" fill="currentColor" aria-hidden />
            )}
          </span>
          <span className="block max-w-full truncate text-[12.5px] text-[var(--dim)]" dir="auto">
            {formatBytesAr(entry.size)}
            {entry.modified > 0 ? ` • ${relativeDate(entry.modified)}` : ""}
            {showDir && entry.dir ? ` • ${entry.dir}` : ""}
          </span>
        </button>
        {!selectMode && rowMenuButton(key, `خيارات ${entry.name}`)}
        {rowMenu === key && (
          <div className="absolute end-0 top-11 z-40 w-56 max-w-[calc(100vw-2rem)] rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl">
            <button type="button" className={menuItemClass} onClick={() => openEntry(entry)}>
              <Eye size={18} className="text-[var(--accent)]" />
              فتح
            </button>
            {["zip", "rar", "7z"].includes(extOf(entry.name)) && (
              <button
                type="button"
                className={menuItemClass}
                onClick={() => void extractEntry(entry)}
              >
                <FileArchive size={18} className="text-[#c026d3]" />
                فك الضغط
              </button>
            )}
            <button
              type="button"
              className={menuItemClass}
              onClick={() => void compressEntries([{ entry, name: entry.name }])}
            >
              <FileArchive size={18} className="text-[#c026d3]" />
              ضغط الملف
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => {
                setRowMenu(null);
                void saveEntries([entry]);
              }}
            >
              <Save size={18} className="text-[var(--accent)]" />
              حفظ في «ملفاتي»
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => {
                setRowMenu(null);
                void shareEntry(entry);
              }}
            >
              <Share2 size={18} className="text-[var(--accent)]" />
              مشاركة
            </button>
            <button
              type="button"
              aria-pressed={isFavorite}
              className={menuItemClass}
              onClick={() => {
                toggleFavorite(entry);
                setRowMenu(null);
                actions.notify(isFavorite ? "أُزيل من المفضلة" : "أُضيف إلى المفضلة");
              }}
            >
              <Star
                size={18}
                className="text-[#f59e0b]"
                fill={isFavorite ? "currentColor" : "none"}
              />
              {isFavorite ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => {
                toggleSelected(key);
                setRowMenu(null);
              }}
            >
              <Check size={18} className="text-[var(--accent)]" />
              {selected.has(key) ? "إلغاء التحديد" : "تحديد"}
            </button>
            {entry.nativePath && (
              <>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() => void openWithNative(entry.nativePath as string)}
                >
                  <ExternalLink size={18} className="text-[var(--accent)]" />
                  فتح ببرنامج آخر
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("rename", entry.name, entry.nativePath as string, false, entry.size, entry.modified)
                  }
                >
                  <Pencil size={18} className="text-[var(--accent)]" />
                  إعادة تسمية
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("move", entry.name, entry.nativePath as string, false, entry.size, entry.modified)
                  }
                >
                  <FolderInput size={18} className="text-[var(--accent)]" />
                  نقل إلى…
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("copy", entry.name, entry.nativePath as string, false, entry.size, entry.modified)
                  }
                >
                  <Copy size={18} className="text-[var(--accent)]" />
                  نسخ إلى…
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("properties", entry.name, entry.nativePath as string, false, entry.size, entry.modified)
                  }
                >
                  <Info size={18} className="text-[var(--accent)]" />
                  خصائص
                </button>
                <button
                  type="button"
                  className={`${menuItemClass} text-[#dc2626]`}
                  onClick={() =>
                    startNativeOp("delete", entry.name, entry.nativePath as string, false, entry.size, entry.modified)
                  }
                >
                  <Trash2 size={18} />
                  حذف من الهاتف
                </button>
              </>
            )}
          </div>
        )}
      </li>
    );
  };

  const folderRow = (folder: FolderNode) => {
    const key = `folder:${folder.path}`;
    const isCamera = /^(dcim|camera)$/i.test(folder.name);
    return (
      <li key={folder.path} className={`relative flex w-full max-w-full items-center gap-1 py-1 ${rowMenu === key ? "z-40" : ""}`}>
        {selectMode && selectCheckbox(key, folder.name)}
        <button
          type="button"
          aria-label={
            selectMode
              ? `تحديد مجلد ${folder.name}`
              : `فتح مجلد ${folder.name}، ${itemsLabel(folder.itemCount)}`
          }
          aria-pressed={selectMode ? selected.has(key) : undefined}
          {...longPressProps(key)}
          onClick={() => {
            if (justLongPressed()) return;
            if (selectMode) toggleSelected(key);
            else openFolder(folder.path);
          }}
          className="flex min-w-0 max-w-full flex-1 overflow-hidden select-none items-center gap-2 py-1.5 text-start"
        >
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center text-[#64748b]">
            {isCamera ? <Camera size={25} strokeWidth={1.7} /> : <Folder size={26} strokeWidth={1.6} />}
          </span>
          <span className="min-w-0 max-w-full flex-1 overflow-hidden">
            <span className="block max-w-full truncate text-[15px] font-bold" dir="auto">
              {folder.name}
            </span>
            <span className="block max-w-full truncate text-[12.5px] text-[var(--dim)]" dir="auto">
              {formatBytesAr(folder.size)} • {itemsLabel(folder.itemCount)}
              {folder.latest > 0 ? ` • ${relativeDate(folder.latest)}` : ""}
            </span>
          </span>
        </button>
        {!selectMode && rowMenuButton(key, `خيارات مجلد ${folder.name}`)}
        {rowMenu === key && (
          <div className="absolute end-0 top-11 z-40 w-60 max-w-[calc(100vw-2rem)] rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl">
            <button type="button" className={menuItemClass} onClick={() => openFolder(folder.path)}>
              <FolderOpen size={18} className="text-[var(--accent)]" />
              فتح المجلد
            </button>
            <button
              type="button"
              className={menuItemClass}
              disabled={folder.fileCount === 0}
              onClick={() =>
                void compressEntries(
                  subtreeFiles(folder.path).map((entry) => ({ entry, name: entry.id })),
                )
              }
            >
              <FileArchive size={18} className="text-[#c026d3]" />
              ضغط المجلد
            </button>
            <button
              type="button"
              className={menuItemClass}
              onClick={() => {
                toggleSelected(key);
                setRowMenu(null);
              }}
            >
              <Check size={18} className="text-[var(--accent)]" />
              {selected.has(key) ? "إلغاء التحديد" : "تحديد"}
            </button>
            <button
              type="button"
              className={menuItemClass}
              disabled={folder.fileCount === 0 || saving}
              onClick={() => {
                setRowMenu(null);
                void saveEntries(subtreeFiles(folder.path));
              }}
            >
              <Save size={18} className="text-[var(--accent)]" />
              حفظ ملفاته في «ملفاتي» ({grouped(folder.fileCount)})
            </button>
            {isNativeAndroid && index && (
              <>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("createFolder", folder.name, folderNativePath(folder.path), true)
                  }
                >
                  <FolderPlus size={18} className="text-[var(--accent)]" />
                  مجلد جديد داخله
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("rename", folder.name, folderNativePath(folder.path), true, folder.size, folder.latest, folder.itemCount)
                  }
                >
                  <Pencil size={18} className="text-[var(--accent)]" />
                  إعادة تسمية
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("move", folder.name, folderNativePath(folder.path), true, folder.size, folder.latest, folder.itemCount)
                  }
                >
                  <FolderInput size={18} className="text-[var(--accent)]" />
                  نقل إلى…
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("copy", folder.name, folderNativePath(folder.path), true, folder.size, folder.latest, folder.itemCount)
                  }
                >
                  <Copy size={18} className="text-[var(--accent)]" />
                  نسخ إلى…
                </button>
                <button
                  type="button"
                  className={menuItemClass}
                  onClick={() =>
                    startNativeOp("properties", folder.name, folderNativePath(folder.path), true, folder.size, folder.latest, folder.itemCount)
                  }
                >
                  <Info size={18} className="text-[var(--accent)]" />
                  خصائص
                </button>
                <button
                  type="button"
                  className={`${menuItemClass} text-[#dc2626]`}
                  onClick={() =>
                    startNativeOp("delete", folder.name, folderNativePath(folder.path), true, folder.size, folder.latest, folder.itemCount)
                  }
                >
                  <Trash2 size={18} />
                  حذف من الهاتف
                </button>
              </>
            )}
          </div>
        )}
      </li>
    );
  };

  /** زر «عرض المزيد» أسفل قائمة طويلة مع عدد المعروض من الكل */
  const showMoreButton = (shown: number, total: number, onMore: () => void) => (
    <div className="py-3 text-center">
      <p className="text-[13px] font-semibold text-[var(--dim)]">
        يُعرض {grouped(shown)} من {grouped(total)}
      </p>
      <button
        type="button"
        onClick={onMore}
        aria-label={`عرض المزيد: يُعرض ${shown} من ${total}`}
        className="mt-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2 text-[14px] font-extrabold text-[var(--accent)] shadow-sm transition active:scale-95"
      >
        عرض المزيد
      </button>
    </div>
  );

  const fileList = (
    list: IndexedFile[],
    emptyText: string,
    showDir = false,
    listKey = "files",
  ) => {
    if (list.length === 0)
      return <p className="py-12 text-center leading-relaxed text-[var(--dim)]">{emptyText}</p>;
    const shown = list.slice(0, limitFor(listKey));
    return (
      <>
        <ul className="w-full max-w-full divide-y divide-[var(--border)]" aria-label="الملفات">
          {shown.map((f) => fileRow(f, showDir))}
        </ul>
        {list.length > shown.length &&
          showMoreButton(shown.length, list.length, () => showMore(listKey))}
      </>
    );
  };

  // ------------------------------------------------------------- الترويسة

  const headerButton =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-95 hover:bg-[var(--surface-2)]";

  const sortMenu = (
    <div className="absolute end-0 top-11 z-40 w-48 max-w-[calc(100vw-2rem)] rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl">
      <p className="px-3 pb-1 pt-2 text-[12.5px] font-bold text-[var(--dim)]">فرز حسب</p>
      {SORTS.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={sort === s.id}
          onClick={() => {
            setSort(s.id);
            resetLimits();
            setMenu("none");
          }}
          className={`flex w-full items-center justify-between rounded-[10px] px-3 py-2.5 text-start font-bold transition ${
            sort === s.id ? "bg-[#ede9fe] text-[var(--accent)] dark:bg-[var(--surface-2)]" : ""
          }`}
        >
          {s.label}
          {sort === s.id && <Check size={16} strokeWidth={3} />}
        </button>
      ))}
    </div>
  );

  const headerActions = (
    <>
      {index && !selectMode && (
        <button
          type="button"
          aria-label="تحديد"
          onClick={() => setSelectMode(true)}
          className={headerButton}
        >
          <ListChecks size={22} />
        </button>
      )}
      <button
        type="button"
        aria-label="بحث في الملفات"
        aria-expanded={searchOpen}
        onClick={() => {
          if (!index) {
            actions.notify("اختر مجلدًا من الجهاز أولًا");
            return;
          }
          setSearchOpen((v) => !v);
          if (searchOpen) setQuery("");
        }}
        className={headerButton}
      >
        <Search size={22} />
      </button>
      <div className="relative">
        <button
          type="button"
          aria-label="خيارات الترتيب"
          aria-expanded={menu === "sort"}
          onClick={() => setMenu(menu === "sort" ? "none" : "sort")}
          className={headerButton}
        >
          <SlidersHorizontal size={21} />
        </button>
        {menu === "sort" && sortMenu}
      </div>
      <div className="relative">
        <button
          type="button"
          aria-label="خيارات إضافية"
          aria-expanded={menu === "more"}
          onClick={() => setMenu(menu === "more" ? "none" : "more")}
          className={headerButton}
        >
          <MoreVertical size={21} />
        </button>
        {menu === "more" && (
          <div className="absolute end-0 top-11 z-40 w-56 max-w-[calc(100vw-2rem)] rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setMenu("none");
                setDeviceSheet(true);
              }}
              className={menuItemClass}
            >
              <HardDrive size={18} className="text-[var(--accent)]" />
              محتويات الجهاز
            </button>
            {index && (
              <button type="button" onClick={refresh} className={menuItemClass}>
                <RefreshCw size={18} className="text-[var(--accent)]" />
                تحديث
              </button>
            )}
            {remembered && (
              <button
                type="button"
                onClick={() => {
                  void forgetDirectory();
                  setRemembered(null);
                  setMenu("none");
                }}
                className={menuItemClass}
              >
                <X size={18} className="text-[var(--dim)]" />
                نسيان المجلد الأخير
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );

  // مجلدات الوجهة للنقل/النسخ: من شجرة المجلدات مرة واحدة، لا من كل الملفات
  const destPaths = useMemo(() => {
    if (!index) return [];
    const paths: string[] = [];
    const walk = (node: FolderNode) => {
      for (const child of node.children) {
        paths.push(child.path);
        walk(child);
      }
    };
    walk(index.root);
    paths.sort((a, b) => a.localeCompare(b));
    return [...new Set(["", ...(browsePath ? [browsePath] : []), ...paths])].slice(0, 201);
  }, [index, browsePath]);

  const destPicker = index ? (
    <div className="mt-3 max-h-[42vh] overflow-y-auto rounded-[14px] border border-[var(--border)]">
      {destPaths.map((path) => (
        <button
          key={path || "root"}
          type="button"
          aria-pressed={nativeDest === path}
          onClick={() => setNativeDest(path)}
          className={`flex w-full items-center gap-2.5 px-4 py-3 text-start font-bold transition ${
            nativeDest === path ? "bg-[#ede9fe] text-[var(--accent)] dark:bg-[var(--surface-2)]" : ""
          }`}
        >
          <Folder size={18} aria-hidden />
          <span className="min-w-0 flex-1 truncate" dir="auto">
            {path || index.rootName}
          </span>
          {nativeDest === path && <Check size={16} strokeWidth={3} aria-hidden />}
        </button>
      ))}
    </div>
  ) : null;

  // ------------------------------------------------------------- أوراق سفلية

  const bottomSheet = (label: string, children: ReactNode, onClose: () => void) => (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <button type="button" aria-label="إغلاق" className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="rise-in relative w-full max-w-[560px] rounded-t-[24px] bg-[var(--surface)] px-5 pb-safe pt-5 shadow-xl">
        {children}
      </div>
    </div>
  );

  const sheetOption = (
    icon: ReactNode,
    label: string,
    hint: string,
    onClick: () => void,
  ) => (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex w-full items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-start shadow-sm transition active:scale-[0.99]"
    >
      <span
        aria-hidden
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#ede9fe] text-[var(--accent)] dark:bg-[var(--surface-2)]"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{label}</span>
        <span className="block text-[13px] text-[var(--dim)]">{hint}</span>
      </span>
    </button>
  );

  // ------------------------------------------------------------- تصفح المجلدات

  const breadcrumb: { label: string; path: string }[] = index
    ? [
        { label: index.rootName, path: "" },
        ...(browsePath
          ? browsePath.split("/").map((part, i, arr) => ({
              label: part,
              path: arr.slice(0, i + 1).join("/"),
            }))
          : []),
      ]
    : [];

  // تصفح على دفعات: المجلدات أولًا ثم الملفات، حتى حد العرض الحالي
  const browseLimit = limitFor("browse");
  const shownBrowseFolders = sortedBrowseFolders.slice(0, browseLimit);
  const shownBrowseFiles = sortedBrowseFiles.slice(
    0,
    Math.max(0, browseLimit - sortedBrowseFolders.length),
  );
  const browseTotal = sortedBrowseFolders.length + sortedBrowseFiles.length;
  const browseShown = shownBrowseFolders.length + shownBrowseFiles.length;

  const browsePanel = (
    <section id="browse-panel" aria-label="تصفح المجلدات" className="mt-5 scroll-mt-24">
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-[17px] font-extrabold">تصفح المجلدات</h2>
        {index && !isNativeAndroid && (
          <button
            type="button"
            onClick={() => setDeviceSheet(true)}
            aria-label="إضافة مجلد من الجهاز"
            className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1.5 text-[13px] font-extrabold text-white transition active:scale-95"
          >
            <Plus size={15} aria-hidden />
            إضافة مجلد
          </button>
        )}
        <button
          type="button"
          onClick={() => setManageSheet(true)}
          aria-label="إدارة التخزين"
          className="flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] font-extrabold shadow-sm transition active:scale-95"
        >
          <Zap size={15} className="text-[var(--accent)]" fill="currentColor" aria-hidden />
          إدارة التخزين
        </button>
      </div>
      <div className="mt-2 max-w-full overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 shadow-sm">
        {index && (
          <nav aria-label="مسار التنقل" className="flex flex-wrap items-center gap-0.5 text-[12.5px] font-medium text-[var(--dim)]">
            {breadcrumb.map((crumb, i) => (
              <span key={crumb.path || "root"} className="flex items-center gap-0.5">
                {i > 0 && <ChevronLeft size={13} aria-hidden />}
                <button
                  type="button"
                  dir="auto"
                  aria-label={`الانتقال إلى ${crumb.label}`}
                  aria-current={crumb.path === browsePath ? "page" : undefined}
                  onClick={() => openFolder(crumb.path)}
                  className={`max-w-[40vw] truncate rounded px-0.5 py-0.5 transition active:scale-95 ${
                    crumb.path === browsePath ? "font-extrabold text-[var(--text)]" : ""
                  }`}
                >
                  {crumb.label}
                </button>
              </span>
            ))}
          </nav>
        )}

        {index && browseFolder && (
          <>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => {
                    setFilter(f.id);
                    resetLimits();
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-[12.5px] font-bold transition active:scale-95 ${
                    filter === f.id
                      ? "border-transparent bg-[#dbeafe] text-[#1d4ed8] dark:bg-[var(--surface-2)] dark:text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <div className="relative ms-auto">
                <button
                  type="button"
                  aria-label={`فرز حسب: ${SORTS.find((s) => s.id === sort)?.label ?? ""}`}
                  aria-expanded={menu === "browseSort"}
                  onClick={() => setMenu(menu === "browseSort" ? "none" : "browseSort")}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-1 text-[12.5px] font-bold text-[var(--dim)] transition active:scale-95"
                >
                  <ListFilter size={15} aria-hidden />
                  <ArrowDown size={13} aria-hidden />
                  فرز حسب: {SORTS.find((s) => s.id === sort)?.label}
                </button>
                {menu === "browseSort" && sortMenu}
              </div>
            </div>

            {index.truncated && browsePath === "" && (
              <p className="pt-2 text-[13px] font-medium text-[var(--dim)]">
                المجلد كبير: عُرضت أول {grouped(MAX_FILES)} ملف فقط.
              </p>
            )}

            {filter === "large" ? (
              fileList(
                largeFiles,
                `لا ملفات أكبر من ${formatBytesAr(LARGE_BYTES)} هنا.`,
                true,
                "large",
              )
            ) : filter === "folders" ? (
              sortedBrowseFolders.length > 0 ? (
                <>
                  <ul className="w-full max-w-full divide-y divide-[var(--border)]" aria-label="المجلدات">
                    {shownBrowseFolders.map(folderRow)}
                  </ul>
                  {sortedBrowseFolders.length > shownBrowseFolders.length &&
                    showMoreButton(shownBrowseFolders.length, sortedBrowseFolders.length, () =>
                      showMore("browse"),
                    )}
                </>
              ) : (
                <p className="py-12 text-center text-[var(--dim)]">لا مجلدات فرعية هنا.</p>
              )
            ) : browseFolder.itemCount === 0 ? (
              <p className="py-12 text-center text-[var(--dim)]">
                {browsePath ? "هذا المجلد فارغ." : "لا مجلدات ولا ملفات قابلة للقراءة في ما اخترته."}
              </p>
            ) : (
              <>
                <ul className="w-full max-w-full divide-y divide-[var(--border)]" aria-label="المجلدات والملفات">
                  {shownBrowseFolders.map(folderRow)}
                  {shownBrowseFiles.map((f) => fileRow(f))}
                </ul>
                {browseTotal > browseShown &&
                  showMoreButton(browseShown, browseTotal, () => showMore("browse"))}
              </>
            )}
          </>
        )}

        {index && !browseFolder && (
          <div className="py-10 text-center">
            <p className="leading-relaxed text-[var(--dim)]">هذا المجلد لم يعد موجودًا في ما اخترته.</p>
            <div className="mx-auto mt-5 max-w-[340px]">
              <PrimaryButton onClick={goHomeView} ariaLabel="رجوع إلى التخزين">
                رجوع إلى التخزين
              </PrimaryButton>
            </div>
          </div>
        )}

        {!index && (
          <div
            className={`mt-3 rounded-[18px] border-2 border-dashed px-5 py-7 text-center transition ${
              dragging
                ? "border-[var(--accent)] bg-[var(--surface-2)]"
                : "border-[var(--border)] bg-[var(--surface)]"
            }`}
          >
            <span
              aria-hidden
              className="mx-auto flex h-[72px] w-[72px] items-center justify-center rounded-full text-white shadow-md"
              style={{ background: "linear-gradient(135deg,#7c3aed,#5b21b6)" }}
            >
              <HardDrive size={34} strokeWidth={1.7} />
            </span>
            <h3 className="mt-3.5 text-[18px] font-extrabold">عرض محتويات الجهاز</h3>
            <p className="mx-auto mt-1.5 max-w-[44ch] leading-relaxed text-[var(--dim)]">
              المتصفح لا يستطيع قراءة هاتفك كله وحده؛ يحتاج إذنك واختيارك للمجلدات.
              اختر أكبر مجلد يسمح به جهازك، أو أضف المجلدات
              واحدًا واحدًا: التنزيلات، المستندات، DCIM، الصور، واتساب… وستظهر
              محتوياتها وإحصائياتها هنا مباشرة. لا يُرفع أي ملف إلى الإنترنت.
            </p>
            {supportsDirectoryPicker() ? (
              <>
                <div className="mt-5">
                  <PrimaryButton onClick={() => void chooseFolder()} ariaLabel="اختيار مجلد من الجهاز">
                    <FolderOpen size={20} />
                    اختيار مجلد من الجهاز
                  </PrimaryButton>
                </div>
                <button
                  type="button"
                  onClick={() => void chooseFiles()}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 text-[16px] font-extrabold shadow-sm transition active:scale-[0.99]"
                >
                  <FolderPlus size={19} className="text-[var(--accent)]" />
                  أو اختيار ملفات بعينها
                </button>
              </>
            ) : (
              <>
                <div className="mt-5">
                  <PrimaryButton onClick={() => void chooseFiles()} ariaLabel="اختيار ملفات من الجهاز">
                    <FolderOpen size={20} />
                    اختيار ملفات من الجهاز
                  </PrimaryButton>
                </div>
                <button
                  type="button"
                  onClick={() => void chooseFolder()}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 text-[16px] font-extrabold shadow-sm transition active:scale-[0.99]"
                >
                  <FolderPlus size={19} className="text-[var(--accent)]" />
                  اختيار مجلد كامل
                </button>
                <p className="mt-2 text-[13px] leading-relaxed text-[var(--dim)]">
                  على الهاتف: «اختيار مجلد كامل» يعرض المجلد بمجلداته الفرعية،
                  ويمكنك بعدها إضافة مجلدات أخرى إلى نفس العرض.
                </p>
              </>
            )}
            <p className="mt-3 text-[13px] text-[var(--dim)]">
              على الحاسوب يمكنك أيضًا سحب الملفات وإفلاتها هنا.
            </p>

            {remembered && (
              <div className="mt-4 flex items-center gap-3 rounded-[16px] bg-[#f3f3f7] p-3.5 text-start dark:bg-[var(--surface-2)]">
                <span
                  aria-hidden
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#ede9fe] text-[var(--accent)] dark:bg-[var(--surface)]"
                >
                  <History size={22} />
                </span>
                <button
                  type="button"
                  onClick={() => void reopenRemembered()}
                  aria-label={`فتح المجلد الأخير: ${remembered.name}`}
                  className="min-w-0 flex-1 text-start"
                >
                  <span className="block text-[13px] font-semibold text-[var(--dim)]">
                    المجلد الأخير
                  </span>
                  <span className="block truncate font-extrabold" dir="auto">
                    {remembered.name}
                  </span>
                  <span className="block text-[13px] font-semibold text-[var(--accent)]">
                    اضغط للفتح من جديد
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="نسيان المجلد الأخير"
                  onClick={() => {
                    void forgetDirectory();
                    setRemembered(null);
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-95"
                >
                  <X size={17} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );

  // إحصائيات الجهاز ظاهرة في نفس الشاشة تحت تصفح المجلدات، بلا شاشة منفصلة
  const statsSection = index ? (
    <section aria-label="إحصائيات الجهاز" className="mt-6">
      <div className="flex items-center gap-2">
        <span
          aria-hidden
          className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#ede9fe] text-[var(--accent)] dark:bg-[var(--surface-2)]"
        >
          <BarChart3 size={18} />
        </span>
        <h2 className="flex-1 text-[17px] font-extrabold">إحصائيات الجهاز</h2>
        <span className="min-w-0 text-end text-[12.5px] font-semibold text-[var(--dim)]">
          {grouped(index.files.length)} ملف • {grouped(stats.folderCount)} مجلد •{" "}
          {formatBytesAr(totalSize)}
        </span>
      </div>
      {index.truncated && (
        <p className="mt-1.5 text-[12.5px] font-bold text-[#b45309]">
          العرض توقف عند {grouped(MAX_FILES)} ملف، فالأرقام جزئية.
        </p>
      )}

      {/* التوزيع حسب النوع */}
      <div className="mt-2 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
        <h3 className="text-[15px] font-extrabold">التوزيع حسب النوع</h3>
        <div
          className="mt-3 flex h-3.5 gap-[3px] overflow-hidden rounded-full"
          role="img"
          aria-label={stats.types
            .filter((t) => t.size > 0)
            .map(
              (t) =>
                `${t.label} ${totalSize > 0 ? Math.round((t.size / totalSize) * 100) : 0}%`,
            )
            .join("، ")}
        >
          {stats.types
            .filter((t) => t.size > 0)
            .map((t) => (
              <span
                key={t.id}
                className="rounded-full"
                style={{
                  background: t.color,
                  width: `${Math.max(1.5, (t.size / Math.max(1, totalSize)) * 100)}%`,
                }}
              />
            ))}
        </div>
        <ul className="mt-2 divide-y divide-[var(--border)]">
          {stats.types
            .filter((t) => t.count > 0)
            .map((t) => (
              <li key={t.id} className="flex items-center gap-2.5 py-2.5">
                <span
                  aria-hidden
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{ background: t.color }}
                />
                <span className="min-w-0 flex-1 truncate font-bold">{t.label}</span>
                <span className="shrink-0 text-[13px] font-semibold text-[var(--dim)]">
                  {grouped(t.count)} ملف
                </span>
                <span className="w-[4.5rem] shrink-0 truncate text-end text-[13px] font-extrabold">
                  {formatBytesAr(t.size)}
                </span>
                <span className="w-11 shrink-0 text-end text-[13px] font-semibold text-[var(--dim)]">
                  {totalSize > 0 ? `${((t.size / totalSize) * 100).toFixed(1)}%` : "—"}
                </span>
              </li>
            ))}
        </ul>
      </div>

      {/* تنظيف ذكي: المكررة والكبيرة */}
      <div className="mt-3 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-[var(--accent)]" aria-hidden />
          <h3 className="text-[15px] font-extrabold">تنظيف ذكي</h3>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 [&>*]:min-w-0">
          <div className="rounded-[14px] bg-[var(--surface-2)] px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-[var(--dim)]">
              <Copy size={15} aria-hidden />
              ملفات مكررة
            </p>
            <p className="mt-1 text-[17px] font-black leading-tight">
              {stats.duplicateCopies > 0
                ? `${grouped(stats.duplicateCopies)} نسخة زائدة`
                : "لا مكررة"}
            </p>
            <p className="mt-0.5 text-[12.5px] font-medium text-[var(--dim)]">
              {stats.duplicateCopies > 0
                ? `يمكن توفير ${formatBytesAr(stats.duplicateWasted)}`
                : "لا ملفات بنفس الاسم والحجم"}
            </p>
          </div>
          <button
            type="button"
            aria-label={`عرض الملفات الكبيرة: ${stats.largeCount} ملف`}
            onClick={() => {
              setFilter("large");
              resetLimits();
              document
                .getElementById("browse-panel")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="rounded-[14px] bg-[var(--surface-2)] px-3.5 py-3 text-start transition active:scale-[0.98]"
          >
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-[var(--dim)]">
              <HardDrive size={15} aria-hidden />
              ملفات كبيرة
            </p>
            <p className="mt-1 text-[17px] font-black leading-tight">
              {stats.largeCount > 0 ? `${grouped(stats.largeCount)} ملف` : "لا كبيرة"}
            </p>
            <p className="mt-0.5 text-[12.5px] font-medium text-[var(--dim)]">
              {stats.largeCount > 0
                ? `${formatBytesAr(stats.largeSize)} — اضغط لعرضها`
                : `لا ملفات أكبر من ${formatBytesAr(LARGE_BYTES)}`}
            </p>
          </button>
        </div>
        {stats.duplicates.length > 0 && (
          <div className="mt-3 max-w-full overflow-hidden">
            <p className="text-[13px] font-medium leading-relaxed text-[var(--dim)]">
              نفس الاسم والحجم في أكثر من مكان. النسخة الأولى في كل مجموعة هي
              التي تبقى عند حذف النسخ الزائدة، ويمكنك تحديد نسخ بعينها لحذفها.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!canDeleteDup || dupBusy}
                onClick={() => askDupDelete(extraCopies, "حذف كل النسخ الزائدة")}
                aria-label={`حذف كل النسخ الزائدة: ${stats.duplicateCopies} نسخة، توفر ${formatBytesAr(stats.duplicateWasted)}`}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#dc2626] px-3.5 py-2 text-[13.5px] font-extrabold text-white transition active:scale-95 disabled:opacity-40"
              >
                <Trash2 size={15} aria-hidden />
                حذف كل النسخ الزائدة ({grouped(stats.duplicateCopies)})
              </button>
              <button
                type="button"
                disabled={!canDeleteDup || dupBusy || selectedDupFiles.length === 0}
                onClick={() => askDupDelete(selectedDupFiles, "حذف المحدد")}
                aria-label={`حذف المحدد: ${selectedDupFiles.length} ملف`}
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#dc2626] px-3.5 py-2 text-[13.5px] font-extrabold text-[#dc2626] transition active:scale-95 disabled:opacity-40"
              >
                <Trash2 size={15} aria-hidden />
                حذف المحدد ({grouped(selectedDupFiles.length)})
              </button>
              <button
                type="button"
                disabled={dupBusy}
                onClick={() => setDupSelected(new Set(extraCopies.map((f) => f.id)))}
                className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[13.5px] font-extrabold shadow-sm transition active:scale-95 disabled:opacity-40"
              >
                تحديد كل الزائدة
              </button>
              {dupSelected.size > 0 && (
                <button
                  type="button"
                  onClick={() => setDupSelected(new Set())}
                  className="shrink-0 rounded-full px-3 py-2 text-[13.5px] font-extrabold text-[var(--dim)] transition active:scale-95"
                >
                  إلغاء التحديد
                </button>
              )}
            </div>
            {!canDeleteDup && (
              <p className="mt-2 text-[12.5px] font-semibold text-[var(--dim)]">
                حذف النسخ من الهاتف متاح داخل تطبيق أندرويد فقط.
              </p>
            )}
            <ul
              className="mt-1 divide-y divide-[var(--border)]"
              aria-label="مجموعات الملفات المكررة"
            >
              {stats.duplicates.slice(0, dupLimit).map((g) => (
                <li key={g.key} className="max-w-full overflow-hidden py-2.5">
                  <p className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate font-bold" dir="auto">
                      {g.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-[#ede9fe] px-2.5 py-0.5 text-[12px] font-extrabold text-[var(--accent)] dark:bg-[var(--surface-2)]">
                      ×{g.copies.length}
                    </span>
                    <span className="shrink-0 text-[13px] font-extrabold">
                      {formatBytesAr(g.size)}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[12.5px] font-semibold text-[var(--dim)]">
                    الزائد: {formatBytesAr((g.copies.length - 1) * g.size)}
                  </p>
                  <ul className="mt-1.5 flex flex-col gap-1" aria-label={`نسخ ${g.name}`}>
                    {g.copies.slice(0, 20).map((copy, i) => (
                      <li
                        key={copy.id}
                        className="flex max-w-full items-center gap-2 rounded-[10px] bg-[var(--surface-2)] px-2 py-1.5"
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={dupSelected.has(copy.id)}
                          aria-label={`تحديد نسخة ${g.name} في ${copy.dir || index.rootName} للحذف`}
                          disabled={!copy.nativePath || dupBusy}
                          onClick={() => toggleDup(copy.id)}
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-95 disabled:opacity-40 ${
                            dupSelected.has(copy.id)
                              ? "border-transparent bg-[#dc2626] text-white"
                              : "border-[var(--border)] bg-[var(--surface)] text-transparent"
                          }`}
                        >
                          <Check size={13} strokeWidth={3} />
                        </button>
                        <span className="min-w-0 flex-1 overflow-hidden">
                          <span className="block max-w-full truncate text-[13px] font-semibold" dir="auto">
                            {copy.dir || index.rootName}
                          </span>
                          <span className="block max-w-full truncate text-[12px] text-[var(--dim)]" dir="auto">
                            {formatBytesAr(copy.size)}
                            {copy.modified > 0 ? ` • ${relativeDate(copy.modified)}` : ""}
                          </span>
                        </span>
                        {i === 0 && (
                          <span className="shrink-0 rounded-full bg-[#dcfce7] px-2 py-0.5 text-[11.5px] font-extrabold text-[#15803d] dark:bg-[var(--surface)]">
                            تبقى
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={!copy.nativePath || dupBusy}
                          onClick={() => askDupDelete([copy], "حذف هذه النسخة")}
                          aria-label={`حذف نسخة ${g.name} في ${copy.dir || index.rootName}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#dc2626] transition active:scale-95 disabled:opacity-40"
                        >
                          <Trash2 size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                  {g.copies.length > 20 && (
                    <p className="mt-1 text-[12.5px] font-semibold text-[var(--dim)]">
                      و{grouped(g.copies.length - 20)} نسخة أخرى في هذه المجموعة — يحذفها
                      «حذف كل النسخ الزائدة».
                    </p>
                  )}
                </li>
              ))}
            </ul>
            {stats.duplicates.length > dupLimit &&
              showMoreButton(
                Math.min(dupLimit, stats.duplicates.length),
                stats.duplicates.length,
                () => setDupLimit((v) => v + DUP_PAGE),
              )}
          </div>
        )}
      </div>

      {stats.folders.length > 0 && (
        <>
          <h3 className="mt-5 text-[15px] font-extrabold">أكبر المجلدات</h3>
          <div className="mt-2 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 shadow-sm">
            <ul className="divide-y divide-[var(--border)]">
              {stats.folders.slice(0, 5).map((f) => (
                <li key={f.path}>
                  <button
                    type="button"
                    onClick={() => openFolder(f.path)}
                    aria-label={`فتح مجلد ${f.path}، ${formatBytesAr(f.size)}`}
                    className="flex w-full items-center gap-2 py-2.5 text-start transition active:scale-[0.99]"
                  >
                    <Folder size={24} strokeWidth={1.6} className="shrink-0 text-[#64748b]" aria-hidden />
                    <span className="min-w-0 max-w-full flex-1 overflow-hidden">
                      <span className="block max-w-full truncate font-bold" dir="auto">
                        {f.name}
                      </span>
                      <span className="block max-w-full truncate text-[12.5px] text-[var(--dim)]" dir="auto">
                        {f.path} • {grouped(f.count)} ملف
                      </span>
                    </span>
                    <span className="shrink-0 font-extrabold">{formatBytesAr(f.size)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      <h3 className="mt-5 text-[15px] font-extrabold">أكبر الملفات</h3>
      <div className="mt-2 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 shadow-sm">
        {fileList(stats.largest.slice(0, 5), "لا ملفات بعد.", true)}
      </div>

      <div className="mt-5 grid gap-5 [&>*]:min-w-0 sm:grid-cols-2">
        <section aria-label="أحدث الملفات">
          <h3 className="text-[15px] font-extrabold">أحدث الملفات</h3>
          <div className="mt-2 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 shadow-sm">
            {fileList(stats.newest, "لا تواريخ ملفات متاحة.", true)}
          </div>
        </section>
        <section aria-label="أقدم الملفات">
          <h3 className="text-[15px] font-extrabold">أقدم الملفات</h3>
          <div className="mt-2 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 shadow-sm">
            {fileList(stats.oldest, "لا تواريخ ملفات متاحة.", true)}
          </div>
        </section>
      </div>

      <p hidden={isNativeAndroid} className="mt-5 rounded-[16px] bg-[var(--surface-2)] px-4 py-3 text-[13px] font-semibold leading-relaxed text-[var(--dim)]">
        الإحصائيات تشمل فقط المجلدات التي اخترتها، لأن المتصفح لا يقرأ الهاتف
        كله دون إذنك. أضف مجلدًا آخر لتقترب الصورة من كل ما في هاتفك.
      </p>
    </section>
  ) : null;

  return (
    <div
      className="min-h-screen w-full max-w-full overflow-x-clip"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) {
          grantedDir.current = null;
          addModeRef.current = indexRef.current !== null;
          adopt(indexFlat(files.map((file) => ({ file, relPath: file.name })), "ملفات مسحوبة"));
        }
      }}
    >
      {/* الترويسة: الحساب + أدواتي • مستكشف الملفات + بحث وخيارات وقائمة */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/97 pt-safe backdrop-blur">
        <div className="mx-auto flex w-full min-w-0 max-w-[560px] items-center gap-2 px-4 py-2">
          {view.kind === "home" ? (
            <>
              <span
                aria-hidden
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[18px] font-black text-white shadow-sm"
                style={{ background: "var(--grad)" }}
              >
                أ
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-[19px] font-black leading-tight">أدواتي</h1>
                <p className="truncate text-[12px] font-medium text-[var(--dim)]">
                  أدواتي • مستكشف الملفات
                </p>
              </div>
            </>
          ) : (
            <>
              <button type="button" onClick={goBack} aria-label="رجوع" className={headerButton}>
                <ArrowRight size={22} />
              </button>
              <h1 dir="auto" className="min-w-0 flex-1 truncate text-[20px] font-extrabold">
                {title}
              </h1>
            </>
          )}
          {headerActions}
        </div>
        {searchOpen && (
          <div className="mx-auto max-w-[560px] px-4 pb-3">
            <div className="relative">
              <Search
                size={19}
                className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-[var(--dim)]"
              />
              <input
                value={query}
                autoFocus
                onChange={(e) => {
                  setQuery(e.target.value);
                  resetLimits();
                }}
                placeholder="ابحث بالاسم في كل الملفات..."
                aria-label="ابحث بالاسم في كل الملفات"
                className="w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)] py-3 pe-4 ps-11 outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        )}
      </header>

      {menu !== "none" && (
        <button
          type="button"
          aria-label="إغلاق القائمة"
          className="fixed inset-0 z-20 cursor-default"
          onClick={() => setMenu("none")}
        />
      )}
      {rowMenu && (
        <button
          type="button"
          aria-label="إغلاق قائمة الخيارات"
          className="fixed inset-0 z-[35] cursor-default"
          onClick={() => setRowMenu(null)}
        />
      )}

      <div className="mx-auto w-full min-w-0 max-w-[560px] px-4 pb-32 pt-3">
        <ErrorNote message={error} />

        {scanning && <Spinner label="جارٍ فحص ملفات المجلد…" />}

        {!scanning && searching && (
          <section aria-label="نتائج البحث" className="mt-2 max-w-full overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 shadow-sm">
            <p className="py-1 text-[13px] font-semibold text-[var(--dim)]">
              {filesLabel(searchResults.length)} تطابق «{query.trim()}»
            </p>
            {fileList(searchResults, "لا ملفات مطابقة لهذا البحث.", true, "search")}
          </section>
        )}

        {!scanning && !searching && view.kind === "category" && (
          <section
            aria-label={title}
            className="mt-2 max-w-full overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 shadow-sm"
          >
            {index ? (
              <>
                <p className="py-1 text-[13px] font-semibold text-[var(--dim)]">
                  {view.id === "recent"
                    ? `أحدث ${filesLabel(categoryFiles.length)} في «${index.rootName}»`
                    : `${filesLabel(categoryFiles.length)} في «${index.rootName}»`}
                </p>
                {categoryFiles.length > 0 ? (
                  fileList(categoryFiles, "", true, "category")
                ) : (
                  <div className="py-10 text-center">
                    <p className="leading-relaxed text-[var(--dim)]">
                      {view.id === "favorites"
                        ? "لا مفضلة بعد. افتح قائمة أي ملف واضغط «إضافة إلى المفضلة»."
                        : `لا ملفات في «${title}» ضمن ما اخترته (${filesLabel(index.files.length)}). أضف مجلدًا آخر أو ارجع إلى التخزين.`}
                    </p>
                    <div className="mx-auto mt-5 flex max-w-[340px] flex-col gap-2.5">
                      <PrimaryButton
                        onClick={() => {
                          pendingCategory.current = view.id;
                          void chooseFiles(true);
                        }}
                        ariaLabel="إضافة ملفات من الجهاز"
                      >
                        <FolderOpen size={19} />
                        إضافة ملفات من الجهاز
                      </PrimaryButton>
                      <button
                        type="button"
                        onClick={goHomeView}
                        className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 text-[16px] font-extrabold shadow-sm transition active:scale-[0.99]"
                      >
                        رجوع إلى التخزين
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="py-10 text-center">
                <p className="leading-relaxed text-[var(--dim)]">
                  اختر ملفات من الجهاز أولًا لعرض «{title}» هنا. يطلب المتصفح إذنك،
                  ولا يُرفع أي ملف إلى الإنترنت.
                </p>
                <div className="mx-auto mt-5 flex max-w-[340px] flex-col gap-2.5">
                  <PrimaryButton
                    onClick={() => {
                      pendingCategory.current = view.id;
                      void chooseFiles();
                    }}
                    ariaLabel="اختيار ملفات من الجهاز"
                  >
                    <FolderOpen size={19} />
                    اختيار ملفات من الجهاز
                  </PrimaryButton>
                  <button
                    type="button"
                    onClick={() => {
                      pendingCategory.current = view.id;
                      void chooseFolder();
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 text-[16px] font-extrabold shadow-sm transition active:scale-[0.99]"
                  >
                    <FolderPlus size={19} className="text-[var(--accent)]" />
                    اختيار مجلد كامل
                  </button>
                  <button
                    type="button"
                    onClick={goHomeView}
                    className="py-1.5 font-bold text-[var(--dim)] transition active:scale-95"
                  >
                    رجوع إلى التخزين
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {!scanning && !searching && view.kind === "folder" && browsePanel}

        {!scanning && !searching && view.kind === "home" && (
          <>
            {index && restoredAt !== null && (
              <div className="mb-3 flex items-center gap-3 rounded-[16px] bg-[#f3f3f7] p-3.5 dark:bg-[var(--surface-2)]">
                <span
                  aria-hidden
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#ede9fe] text-[var(--accent)] dark:bg-[var(--surface)]"
                >
                  <History size={22} />
                </span>
                <p className="min-w-0 flex-1 text-[13.5px] font-semibold leading-relaxed">
                  {metaOnly
                    ? `هذه إحصائيات محتويات جهازك كما اخترتها آخر مرة (${relativeDate(restoredAt)}). العدّادات حقيقية، ولفتح الملفات اختر مجلداتها مجددًا.`
                    : `هذه آخر ملفات اخترتها من الجهاز (${relativeDate(restoredAt)})، محفوظة داخل التطبيق للعرض السريع.`}
                  {cacheSkipped > 0 &&
                    ` لم تُحفظ ${cacheSkipped} من الملفات الكبيرة.`}
                </p>
                <button
                  type="button"
                  onClick={() => setDeviceSheet(true)}
                  className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-2 text-[13px] font-extrabold text-white transition active:scale-95"
                >
                  تحديث العرض
                </button>
                <button
                  type="button"
                  aria-label="مسح العرض المحفوظ"
                  onClick={() => {
                    void clearCachedDeviceFiles();
                    void clearInventoryMeta();
                    grantedRef.current = false;
                    indexRef.current = null;
                    setIndex(null);
                    setMetaOnly(false);
                    setRestoredAt(null);
                    setCacheSkipped(0);
                    clearSelection();
                    onSaved();
                  }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-95"
                >
                  <X size={17} />
                </button>
              </div>
            )}

            {/* الأقسام الرئيسية */}
            <section aria-label="الأقسام الرئيسية" className="mt-1">
              <h2 className="text-[17px] font-extrabold">الأقسام الرئيسية</h2>
              <div className="mt-2 grid grid-cols-3 gap-2 [&>*]:min-w-0">
                {MAIN_CATEGORIES.map((c) => (
                  <CategoryCard
                    key={c.id}
                    category={c}
                    count={index ? (counts.get(c.id) ?? 0) : null}
                    size={index ? (sizes.get(c.id) ?? 0) : null}
                    onOpen={() => openCategory(c.id)}
                  />
                ))}
              </div>
              {showExtra && (
                <div className="mt-2 grid grid-cols-3 gap-2 [&>*]:min-w-0">
                  {EXTRA_CATEGORIES.map((c) => (
                    <CategoryCard
                      key={c.id}
                      category={c}
                      count={index ? (counts.get(c.id) ?? 0) : null}
                      size={index ? (sizes.get(c.id) ?? 0) : null}
                      onOpen={() => openCategory(c.id)}
                    />
                  ))}
                </div>
              )}
              <button
                type="button"
                aria-expanded={showExtra}
                onClick={() => setShowExtra((v) => !v)}
                className="mt-2 flex items-center gap-1 rounded-full px-2 py-1 text-[13.5px] font-bold text-[var(--dim)] transition active:scale-95"
              >
                {showExtra ? "أقل من الأقسام" : "المزيد من الأقسام"}
                <ChevronDown
                  size={16}
                  className={`transition-transform ${showExtra ? "rotate-180" : ""}`}
                  aria-hidden
                />
              </button>
            </section>

            {/* ملفاتي المحفوظة: قسم واحد داخل الملفات، بلا تكرار في أماكن أخرى */}
            <button
              type="button"
              onClick={() => actions.openLibrary()}
              aria-label={`ملفاتي المحفوظة داخل التطبيق: ${libraryCount} ملف`}
              className="mt-4 flex w-full items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3.5 text-start shadow-sm transition active:scale-[0.99]"
            >
              <span
                aria-hidden
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#ede9fe] text-[var(--accent)] dark:bg-[var(--surface-2)]"
              >
                <FolderOpen size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-extrabold">ملفاتي المحفوظة</span>
                <span className="block text-[13px] text-[var(--dim)]">
                  {libraryCount > 0
                    ? `${grouped(libraryCount)} ملف داخل التطبيق (تحويلات ومسح وتحرير)`
                    : "لا ملفات محفوظة بعد — نتائج التحويل والمسح تظهر هنا"}
                </span>
              </span>
              <ChevronLeft size={20} aria-hidden className="shrink-0 text-[var(--dim)]" />
            </button>

            {/* سلة المحذوفات */}
            <button
              type="button"
              onClick={() => actions.openTrash()}
              aria-label={`سلة المحذوفات: ${trashCount} ملف`}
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
                  {trashCount > 0
                    ? `${grouped(trashCount)} ملف محذوف — استرجع أو احذف نهائيًا`
                    : "فارغة — ما تحذفه يبقى هنا 30 يومًا"}
                </span>
              </span>
              <ChevronLeft size={20} aria-hidden className="shrink-0 text-[var(--dim)]" />
            </button>

            {browsePanel}

            {statsSection}
          </>
        )}


        {/* حقول احتياطية للمتصفحات/الهواتف بلا File System Access API */}
        <input
          ref={(el) => {
            folderInput.current = el;
            el?.setAttribute("webkitdirectory", "");
            if (el && !el.dataset.cancelBound) {
              el.dataset.cancelBound = "1";
              el.addEventListener("cancel", () => {
                pendingCategory.current = null;
                addModeRef.current = false;
              });
            }
          }}
          type="file"
          multiple
          className="hidden"
          aria-label="اختر مجلدًا من الجهاز"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (!list.length) {
              addModeRef.current = false;
              return;
            }
            const flat = list.map((file) => ({
              file,
              relPath: file.webkitRelativePath || file.name,
            }));
            // على الهاتف يتجاهل المتصفح اختيار المجلد ويعيد ملفات بلا
            // مسار؛ عندها الجذر «ملفات مختارة» لا اسم أول ملف.
            const firstRel = flat[0]?.relPath ?? "";
            const root = firstRel.includes("/")
              ? (firstRel.split("/")[0] ?? "مجلد")
              : "ملفات مختارة";
            grantedDir.current = null;
            adopt(indexFlat(flat, root));
          }}
        />
        <input
          ref={(el) => {
            filesInput.current = el;
            if (el && !el.dataset.cancelBound) {
              el.dataset.cancelBound = "1";
              el.addEventListener("cancel", () => {
                pendingCategory.current = null;
                addModeRef.current = false;
              });
            }
          }}
          type="file"
          multiple
          className="hidden"
          aria-label="اختر ملفات من الجهاز"
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (!list.length) addModeRef.current = false;
            if (list.length) {
              grantedDir.current = null;
              adopt(
                indexFlat(
                  list.map((file) => ({ file, relPath: file.name })),
                  "ملفات مختارة",
                ),
              );
            }
          }}
        />
      </div>

      {/* الزر العائم «جديد» */}
      {!grantSheet && !newSheet && !manageSheet && !deviceSheet && !selectMode && (
        <button
          type="button"
          aria-label="جديد"
          onClick={() => setNewSheet(true)}
          className="fixed end-4 bottom-safe-offset-20 z-40 flex items-center gap-1.5 rounded-full px-5 py-3.5 text-[16px] font-extrabold text-white shadow-lg transition active:scale-95"
          style={{ background: "var(--grad)" }}
        >
          <FolderPlus size={20} aria-hidden />
          جديد
        </button>
      )}

      {newSheet &&
        bottomSheet(
          "جديد",
          <>
            <h2 className="text-[19px] font-extrabold">جديد</h2>
            <div className="mt-4 flex flex-col gap-2.5 pb-5">
              {sheetOption(
                <HardDrive size={21} />,
                index ? "إضافة مجلد من الجهاز" : "عرض محتويات الجهاز",
                "اعرض ملفات جهازك وإحصائياتها هنا",
                () => {
                  setNewSheet(false);
                  setDeviceSheet(true);
                },
              )}
              {isNativeAndroid &&
                index &&
                sheetOption(
                  <FolderPlus size={21} />,
                  "مجلد جديد على الهاتف",
                  "يُنشأ في المجلد المعروض الآن",
                  () => {
                    setNewSheet(false);
                    startNativeOp(
                      "createFolder",
                      browsePath ? (browseFolder?.name ?? "") : index.rootName,
                      folderNativePath(browsePath),
                      true,
                    );
                  },
                )}
              {sheetOption(<FilePlus size={21} />, "مستند جديد", "اكتب مستندًا واحفظه في «ملفاتي»", () => {
                setNewSheet(false);
                actions.openEditor({ title: "مستند جديد", html: "" });
              })}
              {sheetOption(<ScanLine size={21} />, "مسح مستند", "امسح بالكاميرا أو من صورة", () => {
                setNewSheet(false);
                actions.openScanner();
              })}
              <button
                type="button"
                onClick={() => setNewSheet(false)}
                className="py-2 font-bold text-[var(--dim)] transition active:scale-95"
              >
                إلغاء
              </button>
            </div>
          </>,
          () => setNewSheet(false),
        )}

      {manageSheet &&
        bottomSheet(
          "إدارة التخزين",
          <>
            <h2 className="text-[19px] font-extrabold">إدارة التخزين</h2>
            <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
              {index
                ? `الملفات المفحوصة الآن: ${filesLabel(index.files.length)} بحجم ${formatBytesAr(totalSize)} في «${index.rootName}».`
                : "لم تختر ملفات من الجهاز بعد."}
            </p>
            <div className="mt-4 flex flex-col gap-2.5 pb-5">
              {sheetOption(
                <HardDrive size={21} />,
                index ? "إضافة مجلد من الجهاز" : "عرض محتويات الجهاز",
                "المتصفح يحتاج اختيارك للمجلدات؛ أضفها واحدًا واحدًا",
                () => {
                  setManageSheet(false);
                  setDeviceSheet(true);
                },
              )}
              {sheetOption(<Save size={21} />, "فتح «ملفاتي»", "الملفات المحفوظة داخل التطبيق وتنظيفها", () => {
                setManageSheet(false);
                actions.openLibrary();
              })}
              {restoredAt !== null &&
                sheetOption(
                  <Trash2 size={21} />,
                  "مسح العرض المحفوظ",
                  "يحذف بيانات آخر عرض من داخل التطبيق",
                  () => {
                    void clearCachedDeviceFiles();
                    void clearInventoryMeta();
                    grantedRef.current = false;
                    indexRef.current = null;
                    setIndex(null);
                    setMetaOnly(false);
                    setRestoredAt(null);
                    setCacheSkipped(0);
                    clearSelection();
                    setManageSheet(false);
                    onSaved();
                    goHomeView();
                  },
                )}
              {remembered &&
                sheetOption(<X size={21} />, "نسيان المجلد الأخير", remembered.name, () => {
                  void forgetDirectory();
                  setRemembered(null);
                  setManageSheet(false);
                })}
              <button
                type="button"
                onClick={() => setManageSheet(false)}
                className="py-2 font-bold text-[var(--dim)] transition active:scale-95"
              >
                إلغاء
              </button>
            </div>
          </>,
          () => setManageSheet(false),
        )}


      {nativeOp &&
        bottomSheet(
          nativeOp.kind === "delete"
            ? "حذف من الهاتف"
            : nativeOp.kind === "rename"
              ? "إعادة تسمية"
              : nativeOp.kind === "move"
                ? "نقل إلى"
                : nativeOp.kind === "copy"
                  ? "نسخ إلى"
                  : nativeOp.kind === "createFolder"
                    ? "مجلد جديد"
                    : "خصائص",
          <>
            <h2 className="text-[19px] font-extrabold">
              {nativeOp.kind === "delete"
                ? "حذف من الهاتف؟"
                : nativeOp.kind === "rename"
                  ? "إعادة تسمية"
                  : nativeOp.kind === "move"
                    ? "نقل إلى…"
                    : nativeOp.kind === "copy"
                      ? "نسخ إلى…"
                      : nativeOp.kind === "createFolder"
                        ? "مجلد جديد"
                        : "خصائص"}
            </h2>
            <p className="mt-1.5 truncate font-bold" dir="auto">
              {nativeOp.name}
            </p>
            {nativeOp.kind === "delete" && (
              <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
                {nativeOp.isFolder
                  ? "سيُحذف المجلد وكل ما داخله من الهاتف نهائيًا، ولا يمكن التراجع."
                  : "سيُحذف الملف من الهاتف نهائيًا، ولا يمكن التراجع."}
              </p>
            )}
            {nativeOp.kind === "properties" && (
              <div className="mt-3 flex flex-col gap-1.5 text-[14.5px]">
                <p>
                  <span className="font-bold">النوع: </span>
                  {nativeOp.isFolder ? "مجلد" : "ملف"}
                </p>
                <p>
                  <span className="font-bold">الحجم: </span>
                  {formatBytesAr(nativeOp.size)}
                </p>
                {nativeOp.count !== undefined && (
                  <p>
                    <span className="font-bold">العناصر: </span>
                    {itemsLabel(nativeOp.count)}
                  </p>
                )}
                {nativeOp.modified > 0 && (
                  <p>
                    <span className="font-bold">آخر تعديل: </span>
                    {relativeDate(nativeOp.modified)}
                  </p>
                )}
                <p className="max-w-full truncate" dir="auto">
                  <span className="font-bold">المسار: </span>
                  {nativeOp.path}
                </p>
              </div>
            )}
            {(nativeOp.kind === "rename" || nativeOp.kind === "createFolder") && (
              <input
                value={nativeName}
                onChange={(e) => setNativeName(e.target.value)}
                aria-label={nativeOp.kind === "rename" ? "الاسم الجديد" : "اسم المجلد"}
                placeholder={nativeOp.kind === "rename" ? "الاسم الجديد" : "اسم المجلد"}
                dir="auto"
                className="mt-3 w-full rounded-[14px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 font-bold outline-none focus:border-[var(--accent)]"
              />
            )}
            {(nativeOp.kind === "move" || nativeOp.kind === "copy") && destPicker}
            <div className="mt-4 flex flex-col gap-2.5 pb-5">
              {nativeOp.kind !== "properties" && (
                <PrimaryButton
                  onClick={() => void runNativeOp()}
                  ariaLabel={
                    nativeOp.kind === "delete"
                      ? "تأكيد الحذف من الهاتف"
                      : nativeOp.kind === "rename"
                        ? "حفظ الاسم الجديد"
                        : nativeOp.kind === "move"
                          ? "تأكيد النقل"
                          : nativeOp.kind === "copy"
                            ? "تأكيد النسخ"
                            : "إنشاء المجلد"
                  }
                >
                  {nativeBusy ? (
                    <Spinner />
                  ) : nativeOp.kind === "delete" ? (
                    <Trash2 size={20} />
                  ) : nativeOp.kind === "createFolder" ? (
                    <FolderPlus size={20} />
                  ) : (
                    <Check size={20} />
                  )}
                  {nativeOp.kind === "delete"
                    ? "حذف نهائيًا"
                    : nativeOp.kind === "rename"
                      ? "حفظ الاسم"
                      : nativeOp.kind === "move"
                        ? "نقل هنا"
                        : nativeOp.kind === "copy"
                          ? "نسخ هنا"
                          : "إنشاء"}
                </PrimaryButton>
              )}
              <button
                type="button"
                onClick={() => setNativeOp(null)}
                className="py-2 font-bold text-[var(--dim)] transition active:scale-95"
              >
                {nativeOp.kind === "properties" ? "إغلاق" : "إلغاء"}
              </button>
            </div>
          </>,
          () => setNativeOp(null),
        )}

      {bulkOp &&
        bottomSheet(
          bulkOp === "delete"
            ? "حذف المحدد من الهاتف"
            : bulkOp === "move"
              ? "نقل المحدد إلى"
              : "نسخ المحدد إلى",
          <>
            <h2 className="text-[19px] font-extrabold">
              {bulkOp === "delete"
                ? "حذف المحدد من الهاتف؟"
                : bulkOp === "move"
                  ? "نقل المحدد إلى…"
                  : "نسخ المحدد إلى…"}
            </h2>
            <p className="mt-1.5 font-bold">تم تحديد {selected.size} عنصر</p>
            {bulkOp === "delete" && (
              <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
                سيُحذف {selected.size} عنصر من الهاتف نهائيًا، بما فيه المجلدات
                وكل ما داخلها، ولا يمكن التراجع.
              </p>
            )}
            {(bulkOp === "move" || bulkOp === "copy") && destPicker}
            <div className="mt-4 flex flex-col gap-2.5 pb-5">
              <PrimaryButton
                onClick={() => void runBulkOp()}
                ariaLabel={
                  bulkOp === "delete"
                    ? "تأكيد حذف المحدد من الهاتف"
                    : bulkOp === "move"
                      ? "تأكيد نقل المحدد"
                      : "تأكيد نسخ المحدد"
                }
              >
                {bulkBusy ? (
                  <Spinner />
                ) : bulkOp === "delete" ? (
                  <Trash2 size={20} />
                ) : (
                  <Check size={20} />
                )}
                {bulkOp === "delete"
                  ? `حذف ${selected.size} نهائيًا`
                  : bulkOp === "move"
                    ? "نقل هنا"
                    : "نسخ هنا"}
              </PrimaryButton>
              <button
                type="button"
                onClick={() => setBulkOp(null)}
                className="py-2 font-bold text-[var(--dim)] transition active:scale-95"
              >
                إلغاء
              </button>
            </div>
          </>,
          () => setBulkOp(null),
        )}

      {dupConfirm &&
        bottomSheet(
          "تأكيد حذف الملفات المكررة",
          <>
            <h2 className="text-[19px] font-extrabold">{dupConfirm.label}؟</h2>
            <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
              سيُحذف {grouped(dupConfirm.files.length)} ملف من الهاتف نهائيًا،
              وستتحرر مساحة {formatBytesAr(dupConfirm.size)}. لا يمكن التراجع
              بعد الحذف.
            </p>
            {dupConfirm.allCopies && (
              <p className="mt-2 rounded-[12px] bg-[#fef3c7] px-3 py-2 text-[13.5px] font-bold leading-relaxed text-[#92400e] dark:bg-[var(--surface-2)] dark:text-[#fbbf24]">
                تنبيه: اخترت كل نسخ بعض الملفات، فلن تبقى منها أي نسخة.
              </p>
            )}
            <ul className="mt-3 flex max-w-full flex-col gap-1" aria-label="الملفات التي ستُحذف">
              {dupConfirm.files.slice(0, 5).map((f) => (
                <li key={f.id} className="max-w-full truncate text-[13px] font-semibold" dir="auto">
                  {f.dir ? `${f.dir}/` : ""}
                  {f.name} • {formatBytesAr(f.size)}
                </li>
              ))}
              {dupConfirm.files.length > 5 && (
                <li className="text-[13px] font-semibold text-[var(--dim)]">
                  و{grouped(dupConfirm.files.length - 5)} ملف آخر
                </li>
              )}
            </ul>
            <div className="mt-4 flex flex-col gap-2.5 pb-5">
              <button
                type="button"
                disabled={dupBusy}
                onClick={() => void runDupDelete()}
                aria-label={`تأكيد حذف ${dupConfirm.files.length} ملف نهائيًا`}
                className="flex w-full items-center justify-center gap-2 rounded-[16px] bg-[#dc2626] px-5 py-3.5 text-[16px] font-extrabold text-white shadow-sm transition active:scale-[0.99] disabled:opacity-50"
              >
                {dupBusy ? <Spinner /> : <Trash2 size={20} aria-hidden />}
                حذف {grouped(dupConfirm.files.length)} نهائيًا
              </button>
              <button
                type="button"
                disabled={dupBusy}
                onClick={() => setDupConfirm(null)}
                className="py-2 font-bold text-[var(--dim)] transition active:scale-95 disabled:opacity-50"
              >
                إلغاء
              </button>
            </div>
          </>,
          () => {
            if (!dupBusy) setDupConfirm(null);
          },
        )}

      {askAccess &&
        bottomSheet(
          "إذن الوصول إلى الملفات",
          <>
            <h2 className="text-[19px] font-extrabold">السماح بالوصول إلى ملفاتك</h2>
            <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
              لعرض ملفات هاتفك وإحصائياتها يحتاج «أدواتي» إلى إذنك. في الشاشة التالية
              فعّل الإذن ثم ارجع إلى التطبيق. الملفات تبقى على هاتفك ولا تُرفع.
            </p>
            <div className="mt-4 flex flex-col gap-2.5 pb-5">
              <PrimaryButton onClick={() => void grantAndScan(true)} ariaLabel="السماح بالوصول">
                <FolderOpen size={20} />
                السماح بالوصول
              </PrimaryButton>
              <button
                type="button"
                onClick={() => setAskAccess(false)}
                className="py-2 font-bold text-[var(--dim)] transition active:scale-95"
              >
                ليس الآن
              </button>
            </div>
          </>,
          () => setAskAccess(false),
        )}

      {deviceSheet && !isNativeAndroid &&
        bottomSheet(
          "محتويات الجهاز",
          <>
            <h2 className="text-[19px] font-extrabold">محتويات الجهاز</h2>
            <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
              المتصفح لا يستطيع قراءة هاتفك كله دون إذنك واختيارك للمجلدات، فالعرض
              يشمل كل ما تختاره. اختر أكبر مجلد يسمح به جهازك، أو أضف المجلدات
              واحدًا واحدًا (التنزيلات، المستندات، DCIM، الصور، واتساب…) وستظهر
              محتوياتها وإحصائياتها في هذه الشاشة.
              {index &&
                ` المعروض الآن: ${grouped(index.files.length)} ملف من ${index.roots.length} ${index.roots.length === 1 ? "مجلد" : "مجلدات"}.`}
            </p>
            <div className="mt-4 flex flex-col gap-2.5 pb-5">
              {sheetOption(
                <FolderPlus size={21} />,
                index ? "إضافة مجلد من الجهاز" : "اختيار مجلد من الجهاز",
                "يُعرض بمجلداته الفرعية كلها",
                () => void chooseFolder(index !== null),
              )}
              {sheetOption(
                <FolderOpen size={21} />,
                index ? "إضافة ملفات من الجهاز" : "اختيار ملفات من الجهاز",
                "حدّد عدة ملفات دفعة واحدة من نافذة الجهاز",
                () => void chooseFiles(index !== null),
              )}
              {index &&
                sheetOption(
                  <RefreshCw size={21} />,
                  "بدء عرض جديد من الصفر",
                  "يستبدل العرض الحالي بمجلد تختاره الآن",
                  () => void chooseFolder(false),
                )}
              <button
                type="button"
                onClick={() => setDeviceSheet(false)}
                className="py-2 font-bold text-[var(--dim)] transition active:scale-95"
              >
                إلغاء
              </button>
            </div>
          </>,
          () => setDeviceSheet(false),
        )}

      {grantSheet && !isNativeAndroid &&
        bottomSheet(
          "اختيار ملفات من الجهاز",
          <>
            <h2 className="text-[19px] font-extrabold">
              عرض «{ALL_CATEGORIES.find((c) => c.id === grantSheet)?.label}»
            </h2>
            <p className="mt-1.5 leading-relaxed text-[var(--dim)]">
              المتصفح لا يرى ملفات جهازك حتى تختارها بنفسك. اختر ملفاتك الآن
              وستُفتح في هذا القسم مباشرة، ولا يُرفع أي ملف إلى الإنترنت.
            </p>
            <div className="mt-4 flex flex-col gap-2.5 pb-5">
              <PrimaryButton onClick={() => void chooseFiles()} ariaLabel="اختيار ملفات من الجهاز">
                <FolderOpen size={20} />
                اختيار ملفات من الجهاز
              </PrimaryButton>
              <button
                type="button"
                onClick={() => void chooseFolder()}
                className="flex w-full items-center justify-center gap-2 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 text-[16px] font-extrabold shadow-sm transition active:scale-[0.99]"
              >
                <FolderPlus size={19} className="text-[var(--accent)]" />
                اختيار مجلد كامل
              </button>
              <button
                type="button"
                onClick={() => {
                  pendingCategory.current = null;
                  setGrantSheet(null);
                }}
                className="py-2 font-bold text-[var(--dim)] transition active:scale-95"
              >
                إلغاء
              </button>
            </div>
          </>,
          () => {
            pendingCategory.current = null;
            setGrantSheet(null);
          },
        )}

      {selectMode && index && (
        <div className="fixed inset-x-3 bottom-safe-offset-20 z-40 mx-auto max-w-[540px] rounded-[20px] bg-[#241d3f] p-3 shadow-xl dark:bg-white">
          <div className="flex items-center gap-2 px-1 pb-2">
            <p className="min-w-0 flex-1 truncate font-extrabold text-white dark:text-[#241d3f]">
              تم تحديد {selected.size} عنصر
            </p>
            <button
              type="button"
              onClick={toggleSelectAll}
              aria-pressed={allVisibleSelected}
              className="shrink-0 whitespace-nowrap rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-extrabold text-white transition active:scale-95 dark:bg-[#241d3f]/10 dark:text-[#241d3f]"
            >
              {allVisibleSelected ? "إلغاء تحديد الكل" : "تحديد الكل"}
            </button>
            <button
              type="button"
              onClick={clearSelection}
              aria-label="إلغاء التحديد"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition active:scale-95 dark:bg-[#241d3f]/10 dark:text-[#241d3f]"
            >
              <X size={17} />
            </button>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            <button
              type="button"
              disabled={selected.size === 0 || saving}
              onClick={saveSelected}
              className="flex flex-col items-center gap-1 rounded-[12px] bg-white/10 px-1 py-2.5 text-[12px] font-extrabold text-white transition active:scale-95 disabled:opacity-40 dark:bg-[#241d3f]/5 dark:text-[#241d3f]"
            >
              <Save size={19} aria-hidden />
              {saving ? "جارٍ الحفظ…" : "حفظ"}
            </button>
            <button
              type="button"
              disabled={selected.size === 0}
              onClick={() => void shareSelected()}
              className="flex flex-col items-center gap-1 rounded-[12px] bg-white/10 px-1 py-2.5 text-[12px] font-extrabold text-white transition active:scale-95 disabled:opacity-40 dark:bg-[#241d3f]/5 dark:text-[#241d3f]"
            >
              <Share2 size={19} aria-hidden />
              مشاركة
            </button>
            <button
              type="button"
              disabled={selected.size === 0 || saving}
              onClick={compressSelected}
              className="flex flex-col items-center gap-1 rounded-[12px] bg-white/10 px-1 py-2.5 text-[12px] font-extrabold text-white transition active:scale-95 disabled:opacity-40 dark:bg-[#241d3f]/5 dark:text-[#241d3f]"
            >
              <FileArchive size={19} aria-hidden />
              ضغط
            </button>
            <button
              type="button"
              disabled={selected.size === 0 || !isNativeAndroid}
              onClick={() => {
                setNativeDest(browsePath);
                setBulkOp("move");
              }}
              className="flex flex-col items-center gap-1 rounded-[12px] bg-white/10 px-1 py-2.5 text-[12px] font-extrabold text-white transition active:scale-95 disabled:opacity-40 dark:bg-[#241d3f]/5 dark:text-[#241d3f]"
            >
              <FolderInput size={19} aria-hidden />
              نقل
            </button>
            <button
              type="button"
              disabled={selected.size === 0 || !isNativeAndroid}
              onClick={() => {
                setNativeDest(browsePath);
                setBulkOp("copy");
              }}
              className="flex flex-col items-center gap-1 rounded-[12px] bg-white/10 px-1 py-2.5 text-[12px] font-extrabold text-white transition active:scale-95 disabled:opacity-40 dark:bg-[#241d3f]/5 dark:text-[#241d3f]"
            >
              <Copy size={19} aria-hidden />
              نسخ
            </button>
            <button
              type="button"
              disabled={selected.size === 0 || !isNativeAndroid}
              onClick={() => setBulkOp("delete")}
              className="flex flex-col items-center gap-1 rounded-[12px] bg-[#dc2626] px-1 py-2.5 text-[12px] font-extrabold text-white transition active:scale-95 disabled:opacity-40"
            >
              <Trash2 size={19} aria-hidden />
              حذف
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
