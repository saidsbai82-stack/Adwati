// Minimal ZIP reader/writer (the jszip bundle contains `new Function`,
// which the artifact bundler rejects). Uses the platform
// CompressionStream/DecompressionStream for DEFLATE when available,
// falling back to stored (uncompressed) entries for writing.

/** Uint8Array -> base64 (chunked to avoid call-stack limits). */
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = (CRC_TABLE[(crc ^ (data[i] ?? 0)) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function deflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === "undefined") return null;
  try {
    const stream = new Blob([data.buffer as ArrayBuffer])
      .stream()
      .pipeThrough(new CompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("هذا المتصفح لا يدعم فك ضغط الملفات");
  }
  const stream = new Blob([data.buffer as ArrayBuffer])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export interface ZipEntryInput {
  name: string;
  data: Uint8Array | string | Blob;
}

/** تنقية اسم داخل الأرشيف: لا مسار مطلق ولا مقاطع .. (حماية zip-slip). */
export function safeZipEntryName(name: string): string {
  const parts = name
    .replace(/\\/g, "/")
    .split("/")
    .filter((seg) => seg && seg !== "." && seg !== "..");
  return parts.join("/") || "file";
}

export async function createZip(
  entries: ZipEntryInput[],
  mimeType = "application/zip",
  options: { compress?: boolean } = {},
): Promise<Blob> {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const raw =
      typeof entry.data === "string"
        ? encoder.encode(entry.data)
        : entry.data instanceof Blob
          ? new Uint8Array(await entry.data.arrayBuffer())
          : entry.data;
    const nameBytes = encoder.encode(safeZipEntryName(entry.name));
    const crc = crc32(raw);
    const deflated =
      options.compress === false || raw.length <= 64 ? null : await deflateRaw(raw);
    const method = deflated && deflated.length < raw.length ? 8 : 0;
    const payload = method === 8 && deflated ? deflated : raw;

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // version needed
    local.setUint16(6, 0x0800, true); // UTF-8 flag
    local.setUint16(8, method, true);
    local.setUint16(10, 0, true); // time
    local.setUint16(12, 0x21, true); // date 1980-01-01
    local.setUint32(14, crc, true);
    local.setUint32(18, payload.length, true);
    local.setUint32(22, raw.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, payload);

    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true); // version made by
    cen.setUint16(6, 20, true); // version needed
    cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, method, true);
    cen.setUint16(12, 0, true);
    cen.setUint16(14, 0x21, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, payload.length, true);
    cen.setUint32(24, raw.length, true);
    cen.setUint16(28, nameBytes.length, true);
    cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), nameBytes);

    offset += 30 + nameBytes.length + payload.length;
  }

  const centralSize = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)] as BlobPart[], {
    type: mimeType,
  });
}

export interface ZipFile {
  name: string;
  text: () => Promise<string>;
  bytes: () => Promise<Uint8Array>;
  base64: () => Promise<string>;
}

export interface ZipEntryInfo {
  name: string;
  /** الحجم بعد فك الضغط */
  size: number;
  compressedSize: number;
  method: number;
  isDirectory: boolean;
  encrypted: boolean;
}

interface StoredEntry extends ZipEntryInfo {
  data: Uint8Array;
}

export class ZipArchive {
  private entries = new Map<string, StoredEntry>();
  private list: StoredEntry[] = [];

  static async load(blob: Blob): Promise<ZipArchive> {
    const buf = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const archive = new ZipArchive();

    // Find End Of Central Directory record (scan from the end).
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65536); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new Error("ملف مضغوط غير صالح");
    const count = view.getUint16(eocd + 10, true);
    let pos = view.getUint32(eocd + 16, true);
    const decoder = new TextDecoder();

    for (let n = 0; n < count; n++) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;
      const flags = view.getUint16(pos + 8, true);
      const method = view.getUint16(pos + 10, true);
      const compressedSize = view.getUint32(pos + 20, true);
      const size = view.getUint32(pos + 24, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localOffset = view.getUint32(pos + 42, true);
      const name = decoder.decode(buf.subarray(pos + 46, pos + 46 + nameLen));

      // Local header: skip to data.
      const localNameLen = view.getUint16(localOffset + 26, true);
      const localExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const data = buf.subarray(dataStart, dataStart + compressedSize);
      const stored: StoredEntry = {
        name,
        size,
        compressedSize,
        method,
        isDirectory: name.endsWith("/"),
        encrypted: (flags & 0x1) !== 0,
        data: new Uint8Array(data),
      };
      archive.list.push(stored);
      if (!archive.entries.has(name)) archive.entries.set(name, stored);

      pos += 46 + nameLen + extraLen + commentLen;
    }
    return archive;
  }

  names(): string[] {
    return this.list.map((e) => e.name);
  }

  /** قائمة محتويات الأرشيف مع الأحجام (لعرضها قبل الاستخراج). */
  infos(): ZipEntryInfo[] {
    return this.list.map(({ data: _data, ...info }) => info);
  }

  file(name: string): ZipFile | null {
    const entry = this.entries.get(name);
    if (!entry) return null;
    const bytes = async (): Promise<Uint8Array> => {
      if (entry.encrypted) throw new Error("هذا الأرشيف محمي بكلمة مرور");
      if (entry.method === 0) return entry.data;
      if (entry.method === 8) return inflateRaw(entry.data);
      throw new Error("طريقة ضغط غير مدعومة في هذا الملف");
    };
    return {
      name,
      bytes,
      text: async () => new TextDecoder().decode(await bytes()),
      base64: async () => bytesToBase64(await bytes()),
    };
  }
}
