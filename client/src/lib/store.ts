// On-device library ("ملفاتي") in IndexedDB + recently used tools in localStorage.
// Files never leave the device.

import { kindOf, uid, type FileKind } from "./util";

export interface StoredFile {
  id: string;
  name: string;
  kind: FileKind;
  size: number;
  createdAt: number;
  blob: Blob;
  /** وقت النقل إلى سلة المحذوفات؛ غائب = ملف حي في «ملفاتي» */
  deletedAt?: number;
}

/** ملفات السلة تُحذف نهائيًا بعد هذه المدة */
export const TRASH_RETENTION_DAYS = 30;
const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

const DB_NAME = "adwat-almalafat";
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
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

export async function saveToLibrary(name: string, blob: Blob): Promise<StoredFile> {
  const file: StoredFile = {
    id: uid(),
    name,
    kind: kindOf(name, blob.type),
    size: blob.size,
    createdAt: Date.now(),
    blob,
  };
  await tx("readwrite", (s) => s.put(file));
  return file;
}

async function listAll(): Promise<StoredFile[]> {
  const all = await tx<StoredFile[]>("readonly", (s) => s.getAll() as IDBRequest<StoredFile[]>);
  // حذف نهائي تلقائي لما تجاوز مدة بقائه في السلة
  const cutoff = Date.now() - TRASH_RETENTION_MS;
  const expired = all.filter((f) => f.deletedAt !== undefined && f.deletedAt < cutoff);
  for (const f of expired) await tx("readwrite", (s) => s.delete(f.id));
  return all.filter((f) => !expired.includes(f));
}

export async function listLibrary(): Promise<StoredFile[]> {
  const all = await listAll();
  return all.filter((f) => f.deletedAt === undefined).sort((a, b) => b.createdAt - a.createdAt);
}

/** سلة المحذوفات: الأحدث حذفًا أولًا */
export async function listTrash(): Promise<StoredFile[]> {
  const all = await listAll();
  return all
    .filter((f) => f.deletedAt !== undefined)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

async function patchFile(id: string, patch: (f: StoredFile) => void): Promise<void> {
  const file = await tx<StoredFile | undefined>(
    "readonly",
    (s) => s.get(id) as IDBRequest<StoredFile | undefined>,
  );
  if (!file) return;
  patch(file);
  await tx("readwrite", (s) => s.put(file));
}

/** حذف عادي = نقل إلى سلة المحذوفات (قابل للاسترجاع) */
export async function moveToTrash(id: string): Promise<void> {
  await patchFile(id, (f) => {
    f.deletedAt = Date.now();
  });
}

export async function restoreFromTrash(id: string): Promise<void> {
  await patchFile(id, (f) => {
    delete f.deletedAt;
  });
}

/** حذف نهائي لا رجعة فيه (من داخل السلة) */
export async function deleteFromLibrary(id: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(id));
}

export async function emptyTrash(): Promise<void> {
  for (const f of await listTrash()) await deleteFromLibrary(f.id);
}

export async function renameInLibrary(id: string, name: string): Promise<void> {
  const file = await tx<StoredFile | undefined>("readonly", (s) => s.get(id) as IDBRequest<StoredFile | undefined>);
  if (!file) return;
  file.name = name;
  file.kind = kindOf(name, file.blob.type);
  await tx("readwrite", (s) => s.put(file));
}

// ---- Recently used tools -------------------------------------------------

const RECENT_KEY = "adwat-recent-tools";

export function recentTools(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function markToolUsed(id: string): string[] {
  const next = [id, ...recentTools().filter((x) => x !== id)].slice(0, 8);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
  return next;
}

/** «حذف الكل» ينقل كل الملفات المحفوظة إلى السلة، لا يحذفها نهائيًا */
export async function clearLibrary(): Promise<void> {
  const all = await listLibrary();
  for (const f of all) await moveToTrash(f.id);
}
