// قراءة تخزين الهاتف داخل تطبيق أندرويد (DeviceStoragePlugin.java).

import { Capacitor, registerPlugin } from "@capacitor/core";
import { downloadBlob, type NamedBlob } from "./util";

export interface NativeScan {
  root: string;
  files: { path: string; size: number; modified: number }[];
  folders: string[];
  truncated: boolean;
}

/** نتيجة عملية جماعية: نجاح/فشل كل عنصر على حدة */
export interface NativeBatchResult {
  results: { path: string; ok: boolean; error?: string }[];
  succeeded: number;
  failed: number;
}

interface DeviceStoragePlugin {
  checkAccess(): Promise<{ granted: boolean }>;
  requestAccess(): Promise<{ granted: boolean }>;
  scan(options: { limit: number }): Promise<NativeScan>;
  delete(options: { path: string }): Promise<void>;
  rename(options: { path: string; name: string }): Promise<{ path: string }>;
  move(options: { path: string; destDir: string }): Promise<{ path: string }>;
  copy(options: { path: string; destDir: string }): Promise<{ path: string }>;
  createFolder(options: { parent: string; name: string }): Promise<{ path: string }>;
  share(options: { path: string }): Promise<void>;
  deleteMany(options: { paths: string[] }): Promise<NativeBatchResult>;
  moveMany(options: { paths: string[]; destDir: string }): Promise<NativeBatchResult>;
  copyMany(options: { paths: string[]; destDir: string }): Promise<NativeBatchResult>;
  shareMany(options: { paths: string[] }): Promise<NativeBatchResult>;
  openWith(options: { path: string }): Promise<void>;
  /** حفظ نتيجة أداة (base64) في مجلد يختاره المستخدم داخل التخزين المشترك */
  writeFile(options: {
    folder: string;
    name: string;
    data: string;
    mimeType?: string;
  }): Promise<{ path: string; name: string; size: number }>;
  /** مشاركة نتائج أدوات (base64) خارجيًا عبر منتقي تطبيقات النظام */
  shareFiles(options: {
    files: { name: string; data: string; mimeType?: string }[];
  }): Promise<{ shared: number }>;
}

export const DeviceStorage = registerPlugin<DeviceStoragePlugin>("DeviceStorage");

export const isNativeAndroid = Capacitor.getPlatform() === "android";

/** رابط يقرأ به الـ WebView ملفًا من الهاتف (مع ترميز # و ? في الأسماء). */
export const nativeUrl = (absolutePath: string) =>
  Capacitor.convertFileSrc(
    "file://" + absolutePath.split("/").map(encodeURIComponent).join("/"),
  );

// آخر فحص يبقى في الذاكرة حتى لا يُعاد عند كل تنقل بين التبويبات.
// العمليات (حذف/نقل/نسخ/إعادة تسمية/حفظ نتيجة…) تحدّثه محليًا فورًا
// عبر updateLastScan بدل مسحه وإعادة فحص الهاتف كله وانتظار «جارٍ فحص…».
let lastScan: NativeScan | null = null;
let scanVersion = 0;

export async function scanPhone(limit: number, fresh = false): Promise<NativeScan> {
  if (fresh || !lastScan) {
    lastScan = await DeviceStorage.scan({ limit });
    scanVersion += 1;
  }
  return lastScan;
}

/** هل يوجد فحص محفوظ في الذاكرة؟ (لعرضه فورًا دون مؤشر انتظار) */
export const hasCachedScan = () => lastScan !== null;

/** رقم نسخة الفحص المحفوظ: يتغير مع كل تحديث محلي أو فحص جديد. */
export const cachedScanVersion = () => scanVersion;

/**
 * تحديث الفحص المحفوظ محليًا بعد عملية ناجحة على الهاتف، دون أي
 * إعادة فحص. إن لم يوجد فحص محفوظ لا يحدث شيء (أول دخول يفحص).
 */
export function updateLastScan(mutate: (scan: NativeScan) => void) {
  if (!lastScan) return;
  mutate(lastScan);
  scanVersion += 1;
}

/** نسيان آخر فحص (يبقى للتوافق؛ العمليات تحدّث محليًا ولا تستعمله). */
export function forgetScan() {
  lastScan = null;
  scanVersion += 1;
}

// ------------------------------------------------------- حفظ/مشاركة النتائج

/** مجلدات شائعة على الهاتف (مسارات نسبية لجذر التخزين المشترك). */
export const PHONE_FOLDERS: { path: string; label: string }[] = [
  { path: "Download", label: "التنزيلات" },
  { path: "Documents", label: "المستندات" },
  { path: "DCIM", label: "الكاميرا" },
  { path: "Pictures", label: "الصور" },
];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("READ_FAILED"));
    reader.onload = () => {
      const url = String(reader.result ?? "");
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * حفظ نتيجة على الهاتف في مجلد يختاره المستخدم (نسبي مثل "Download"
 * أو "Documents/مستنداتي"، أو مسار مطلق داخل التخزين المشترك).
 * يطلب إذن الوصول إلى الملفات عند الحاجة، ولا يكتب فوق ملف موجود
 * (يُضاف « (1)»…). يُرجع المسار النهائي، أو null في الويب حيث يُنزَّل الملف.
 */
export async function saveBlobToPhone(
  blob: Blob,
  name: string,
  folder: string,
): Promise<string | null> {
  // اسم فيه مجلدات فرعية (نتائج فك الضغط): تُحفظ داخلها مع تنقية
  // أي مقطع خطير (..) حتى لا يخرج الحفظ عن المجلد المختار.
  const segments = name.split("/").filter((seg) => seg && seg !== "." && seg !== "..");
  const baseName = segments.pop() ?? name;
  const subFolder = segments.join("/");
  if (!isNativeAndroid) {
    downloadBlob(blob, baseName);
    return null;
  }
  let { granted } = await DeviceStorage.checkAccess();
  if (!granted) ({ granted } = await DeviceStorage.requestAccess());
  if (!granted) throw new Error("NO_ACCESS");
  const result = await DeviceStorage.writeFile({
    folder: subFolder ? `${folder.replace(/\/+$/, "")}/${subFolder}` : folder,
    name: baseName,
    data: await blobToBase64(blob),
    mimeType: blob.type || undefined,
  });
  // تحديث محلي للفحص المحفوظ: الملف الجديد يظهر في «الملفات» فورًا
  // دون إعادة فحص الهاتف كله.
  updateLastScan((scan) => {
    const prefix = `${scan.root}/`;
    if (!result.path.startsWith(prefix)) return;
    const rel = result.path.slice(prefix.length);
    if (!scan.files.some((f) => f.path === rel)) {
      scan.files.push({ path: rel, size: result.size, modified: Date.now() });
    }
    const dir = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "";
    const parts = dir ? dir.split("/") : [];
    for (let i = 1; i <= parts.length; i++) {
      const folderPath = parts.slice(0, i).join("/");
      if (!scan.folders.includes(folderPath)) scan.folders.push(folderPath);
    }
  });
  return result.path;
}

/** حفظ عدة نتائج في نفس المجلد؛ يُرجع المسارات النهائية (فارغة في الويب). */
export async function saveBlobsToPhone(
  files: NamedBlob[],
  folder: string,
): Promise<string[]> {
  const paths: string[] = [];
  for (const file of files) {
    const path = await saveBlobToPhone(file.blob, file.name, folder);
    if (path) paths.push(path);
  }
  return paths;
}

/**
 * مشاركة نتيجة/نتائج خارجيًا عبر تطبيقات أخرى (واتساب، بريد…).
 * على الهاتف تُكتب نسخة مؤقتة في ذاكرة التطبيق ثم منتقي النظام؛
 * في الويب مشاركة المتصفح إن وُجدت، وإلا تنزيل.
 * يُرجع "shared" أو "downloaded" (بديل الويب).
 */
export async function shareBlobs(files: NamedBlob[]): Promise<"shared" | "downloaded"> {
  if (files.length === 0) throw new Error("MISSING_DATA");
  if (isNativeAndroid) {
    await DeviceStorage.shareFiles({
      files: await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          data: await blobToBase64(file.blob),
          mimeType: file.blob.type || undefined,
        })),
      ),
    });
    return "shared";
  }
  const webFiles = files.map(
    (file) => new File([file.blob], file.name, { type: file.blob.type }),
  );
  if (navigator.canShare?.({ files: webFiles })) {
    await navigator.share({ files: webFiles, title: files[0]?.name });
    return "shared";
  }
  for (const file of files) downloadBlob(file.blob, file.name);
  return "downloaded";
}

/** مشاركة نتيجة واحدة خارجيًا. */
export function shareBlob(blob: Blob, name: string): Promise<"shared" | "downloaded"> {
  return shareBlobs([{ name, blob }]);
}
