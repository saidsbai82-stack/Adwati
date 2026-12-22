// قراءة تخزين الهاتف داخل تطبيق أندرويد (DeviceStoragePlugin.java).

import { Capacitor, registerPlugin } from "@capacitor/core";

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
}

export const DeviceStorage = registerPlugin<DeviceStoragePlugin>("DeviceStorage");

export const isNativeAndroid = Capacitor.getPlatform() === "android";

/** رابط يقرأ به الـ WebView ملفًا من الهاتف (مع ترميز # و ? في الأسماء). */
export const nativeUrl = (absolutePath: string) =>
  Capacitor.convertFileSrc(
    "file://" + absolutePath.split("/").map(encodeURIComponent).join("/"),
  );

// آخر فحص يبقى في الذاكرة حتى لا يُعاد عند كل تنقل بين التبويبات
let lastScan: NativeScan | null = null;

export async function scanPhone(limit: number, fresh = false): Promise<NativeScan> {
  if (fresh || !lastScan) lastScan = await DeviceStorage.scan({ limit });
  return lastScan;
}

/** نسيان آخر فحص بعد حذف/نقل/إنشاء حتى تُعاد قراءة الهاتف. */
export function forgetScan() {
  lastScan = null;
}
