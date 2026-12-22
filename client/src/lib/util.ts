// Shared helpers: file kinds, sizes, downloads.

import { getPrefs } from "./prefs";
import { sanitizeHtml } from "./sanitize";

export type FileKind =
  | "pdf"
  | "word"
  | "excel"
  | "ppt"
  | "image"
  | "text"
  | "csv"
  | "html"
  | "video"
  | "audio"
  | "archive"
  | "other";

export interface NamedBlob {
  name: string;
  blob: Blob;
  /** مسار الملف على الهاتف (أندرويد): يُعرض/يُشغَّل من مكانه دون نسخ محتواه في الذاكرة، وblob فارغ حينها */
  nativePath?: string;
  /** الحجم الحقيقي عندما لا يحمل blob المحتوى (ملفات الهاتف) */
  size?: number;
}

export function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

export function baseName(name: string): string {
  const i = name.lastIndexOf(".");
  return (i > 0 ? name.slice(0, i) : name) || "ملف";
}

export function kindOf(name: string, type = ""): FileKind {
  const ext = extOf(name);
  if (ext === "pdf" || type === "application/pdf") return "pdf";
  if (["docx", "doc", "odt", "rtf"].includes(ext)) return "word";
  if (["xlsx", "xls", "ods"].includes(ext)) return "excel";
  if (["pptx", "ppt", "odp"].includes(ext)) return "ppt";
  if (["jpg", "jpeg", "png", "webp", "gif", "bmp", "heic", "heif", "avif", "svg"].includes(ext) || type.startsWith("image/")) return "image";
  if (ext === "csv" || ext === "tsv") return "csv";
  if (ext === "html" || ext === "htm") return "html";
  if (["txt", "md", "log", "json", "xml"].includes(ext) || type.startsWith("text/")) return "text";
  if (["mp4", "mov", "webm", "mkv", "avi", "3gp"].includes(ext) || type.startsWith("video/")) return "video";
  if (["mp3", "wav", "ogg", "m4a", "aac", "flac", "opus", "amr"].includes(ext) || type.startsWith("audio/")) return "audio";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "archive";
  return "other";
}

export const KIND_LABEL: Record<FileKind, string> = {
  pdf: "PDF",
  word: "Word",
  excel: "Excel",
  ppt: "PowerPoint",
  image: "صورة",
  text: "نص",
  csv: "CSV",
  html: "HTML",
  video: "فيديو",
  audio: "صوتي",
  archive: "مضغوط",
  other: "ملف",
};

export const KIND_BADGE: Record<FileKind, { label: string; bg: string }> = {
  pdf: { label: "PDF", bg: "#e23b3b" },
  word: { label: "DOCX", bg: "#1d4ed8" },
  excel: { label: "XLSX", bg: "#178a4c" },
  ppt: { label: "PPTX", bg: "#e06a1b" },
  image: { label: "IMG", bg: "#8b3fbf" },
  text: { label: "TXT", bg: "#5b6472" },
  csv: { label: "CSV", bg: "#178a4c" },
  html: { label: "HTML", bg: "#5b6472" },
  video: { label: "VID", bg: "#7c3aed" },
  audio: { label: "AUD", bg: "#0891b2" },
  archive: { label: "ZIP", bg: "#c026d3" },
  other: { label: "FILE", bg: "#475569" },
};

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

export function textToHtml(text: string): string {
  const paras = text.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return paras
    .map((p) => {
      const lines = p.split("\n").map(escapeHtml).join("<br/>");
      return `<p>${lines || "&nbsp;"}</p>`;
    })
    .join("");
}

export function htmlToText(html: string): string {
  const div = document.createElement("div");
  div.innerHTML = sanitizeHtml(html);
  div.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  div.querySelectorAll("p, div, li, h1, h2, h3, h4, tr").forEach((el) => {
    el.appendChild(document.createTextNode("\n"));
  });
  return (div.textContent ?? "").replace(/\n{3,}/g, "\n\n").trim();
}

export async function blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  return blob.arrayBuffer();
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("تعذّر إنشاء الصورة"))),
      type,
      quality,
    );
  });
}

export async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // Keep URL alive until decode done; revoke after a tick so drawImage can use it.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Short relative date in the app language: today / yesterday / N days ago. */
export function relativeDate(ts: number): string {
  const lang = getPrefs().lang;
  const locale = { ar: "ar-MA", en: "en-US", es: "es-ES", fr: "fr-FR" }[lang];
  const words = {
    ar: { today: "اليوم", yesterday: "أمس", twoDays: "قبل يومين", daysAgo: (n: number) => `قبل ${n} أيام` },
    en: { today: "Today", yesterday: "Yesterday", twoDays: "2 days ago", daysAgo: (n: number) => `${n} days ago` },
    es: { today: "Hoy", yesterday: "Ayer", twoDays: "Hace 2 días", daysAgo: (n: number) => `Hace ${n} días` },
    fr: { today: "Aujourd'hui", yesterday: "Hier", twoDays: "Il y a 2 jours", daysAgo: (n: number) => `Il y a ${n} jours` },
  }[lang];
  const now = new Date();
  const d = new Date(ts);
  const dayMs = 24 * 60 * 60 * 1000;
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / dayMs);
  const time = d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  if (diff <= 0) return `${words.today} ${time}`;
  if (diff === 1) return words.yesterday;
  if (diff === 2) return words.twoDays;
  if (diff < 7) return words.daysAgo(diff);
  return d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}
