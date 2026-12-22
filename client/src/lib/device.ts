// Device file access — the browser never lets a page read the whole
// device silently. The user grants access by picking a folder or files;
// we then browse exactly what they granted, on-device only.
//
// Preferred path: File System Access API (showDirectoryPicker /
// showOpenFilePicker, Chrome/Edge) — real folder navigation, and the
// directory handle can be remembered in IndexedDB so the same folder
// reopens next time after one permission tap.
// Fallback: <input type="file" webkitdirectory> / multiple file picker,
// which works on phones (Android/iOS) too.

export interface FsFileHandle {
  kind: "file";
  name: string;
  getFile: () => Promise<File>;
}

export interface FsDirHandle {
  kind: "directory";
  name: string;
  values: () => AsyncIterable<FsFileHandle | FsDirHandle>;
  queryPermission?: (opts: { mode: "read" }) => Promise<PermissionState>;
  requestPermission?: (opts: { mode: "read" }) => Promise<PermissionState>;
}

interface FsWindow {
  showDirectoryPicker?: (opts?: { mode?: "read" }) => Promise<FsDirHandle>;
  showOpenFilePicker?: (opts?: { multiple?: boolean }) => Promise<FsFileHandle[]>;
}

const fsWindow = () => window as unknown as FsWindow;

/**
 * Inside a cross-origin frame (the Muse shell) Chromium refuses the
 * File System Access pickers with a SecurityError. Detecting the frame
 * lets callers go straight to the <input type="file"> fallback inside
 * the same tap, while the user activation is still valid — otherwise
 * the fallback click after the failed await is silently blocked and
 * tapping a category appears to do nothing.
 */
export const isFramed = (): boolean => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

export const supportsDirectoryPicker = () =>
  !isFramed() && typeof fsWindow().showDirectoryPicker === "function";

export const supportsOpenFilePicker = () =>
  !isFramed() && typeof fsWindow().showOpenFilePicker === "function";

/** Ask the user to pick a folder on the device. Null = cancelled. */
export async function pickDirectory(): Promise<FsDirHandle | null> {
  const picker = fsWindow().showDirectoryPicker;
  if (!picker) return null;
  try {
    return await picker({ mode: "read" });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return null;
    throw e;
  }
}

/** Ask the user to pick one or more files. Empty = cancelled. */
export async function pickFiles(): Promise<File[]> {
  const picker = fsWindow().showOpenFilePicker;
  if (!picker) return [];
  try {
    const handles = await picker({ multiple: true });
    return await Promise.all(handles.map((h) => h.getFile()));
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return [];
    throw e;
  }
}

// ---- Remember the last granted folder (handle in IndexedDB) --------------

const DB_NAME = "adwat-device";
const STORE = "handles";
const LAST_DIR_KEY = "last-dir";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idb<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = run(t.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        t.oncomplete = () => db.close();
      }),
  );
}

export async function rememberDirectory(handle: FsDirHandle): Promise<void> {
  try {
    await idb("readwrite", (s) => s.put(handle, LAST_DIR_KEY));
  } catch {
    /* handles not cloneable in this browser — browsing still works */
  }
}

export async function lastDirectory(): Promise<FsDirHandle | null> {
  try {
    const handle = await idb<FsDirHandle | undefined>(
      "readonly",
      (s) => s.get(LAST_DIR_KEY) as IDBRequest<FsDirHandle | undefined>,
    );
    return handle && handle.kind === "directory" ? handle : null;
  } catch {
    return null;
  }
}

export async function forgetDirectory(): Promise<void> {
  try {
    await idb("readwrite", (s) => s.delete(LAST_DIR_KEY));
  } catch {
    /* ignore */
  }
}

/** Re-ask permission for a remembered folder. Must run from a tap. */
export async function ensureReadPermission(handle: FsDirHandle): Promise<boolean> {
  try {
    if (handle.queryPermission && (await handle.queryPermission({ mode: "read" })) === "granted") {
      return true;
    }
    if (handle.requestPermission) {
      return (await handle.requestPermission({ mode: "read" })) === "granted";
    }
    return true;
  } catch {
    return false;
  }
}

// ---- Cache of the last picked files (phones have no directory handle) ----
//
// On a phone the user grants files through <input type="file">, and
// nothing survives leaving the screen: re-entering showed an empty
// storage. So the last picked set is kept in IndexedDB (on-device
// only, capped) and restored on entry, with a clear button in the UI.

export interface CachedDeviceFile {
  name: string;
  type: string;
  modified: number;
  dir: string;
  blob: Blob;
}

export interface CachedDeviceIndex {
  rootName: string;
  savedAt: number;
  files: CachedDeviceFile[];
  /** files left out because the cache cap was reached */
  skipped: number;
}

const CACHE_KEY = "last-files";
const CACHE_MAX_BYTES = 250 * 1024 * 1024;

export async function cacheDeviceFiles(
  rootName: string,
  files: CachedDeviceFile[],
): Promise<void> {
  let total = 0;
  const kept: CachedDeviceFile[] = [];
  for (const file of files) {
    if (total + file.blob.size > CACHE_MAX_BYTES) continue;
    total += file.blob.size;
    kept.push(file);
  }
  const value: CachedDeviceIndex = {
    rootName,
    savedAt: Date.now(),
    files: kept,
    skipped: files.length - kept.length,
  };
  try {
    await idb("readwrite", (s) => s.put(value, CACHE_KEY));
  } catch {
    /* quota or clone failure — the live view still works */
  }
}

export async function cachedDeviceFiles(): Promise<CachedDeviceIndex | null> {
  try {
    const value = await idb<CachedDeviceIndex | undefined>(
      "readonly",
      (s) => s.get(CACHE_KEY) as IDBRequest<CachedDeviceIndex | undefined>,
    );
    return value && Array.isArray(value.files) && value.files.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export async function clearCachedDeviceFiles(): Promise<void> {
  try {
    await idb("readwrite", (s) => s.delete(CACHE_KEY));
  } catch {
    /* ignore */
  }
}

// ---- Device-contents metadata (محتويات الجهاز) -------------------------------------
//
// The whole device contents can be far too large to copy into IndexedDB, so
// only its metadata (name/size/date/type/path per file) is kept. That is
// enough to show the real counters and statistics on re-entry instead of
// zeros; opening a file still needs the user to grant its folder again.

export interface InventoryMetaFile {
  name: string;
  size: number;
  modified: number;
  type: string;
  dir: string;
}

export interface InventoryMeta {
  rootName: string;
  /** المجلدات التي اختارها المستخدم للعرض */
  roots: string[];
  savedAt: number;
  truncated: boolean;
  files: InventoryMetaFile[];
}

const INVENTORY_KEY = "inventory-meta";

export async function cacheInventoryMeta(meta: InventoryMeta): Promise<void> {
  try {
    await idb("readwrite", (s) => s.put(meta, INVENTORY_KEY));
  } catch {
    /* quota — the live view still works */
  }
}

export async function cachedInventoryMeta(): Promise<InventoryMeta | null> {
  try {
    const value = await idb<InventoryMeta | undefined>(
      "readonly",
      (s) => s.get(INVENTORY_KEY) as IDBRequest<InventoryMeta | undefined>,
    );
    return value && Array.isArray(value.files) && value.files.length > 0 ? value : null;
  } catch {
    return null;
  }
}

export async function clearInventoryMeta(): Promise<void> {
  try {
    await idb("readwrite", (s) => s.delete(INVENTORY_KEY));
  } catch {
    /* ignore */
  }
}
