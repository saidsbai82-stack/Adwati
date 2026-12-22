// App preferences + small on-device logs (conversion history, QR history),
// stored in localStorage. Nothing leaves the device.

import { useSyncExternalStore } from "react";
import { isLang, type Lang } from "./i18n";

export type ThemePref = "system" | "light" | "dark";

export interface Prefs {
  lang: Lang; // app language: ar (RTL) / en / es / fr (LTR)
  theme: ThemePref;
  showFr: boolean; // French subtitles under Arabic labels
  pinHash: string; // "" = app lock off
  rating: number; // 0 = not rated
}

const PREFS_KEY = "adawati-prefs";
const CONV_KEY = "adawati-conversions";
const QR_KEY = "adawati-qr-history";

const DEFAULTS: Prefs = { lang: "ar", theme: "system", showFr: true, pinHash: "", rating: 0 };

function readPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      lang: isLang(parsed.lang) ? parsed.lang : "ar",
      theme: parsed.theme === "light" || parsed.theme === "dark" ? parsed.theme : "system",
      showFr: parsed.showFr !== false,
      pinHash: typeof parsed.pinHash === "string" ? parsed.pinHash : "",
      rating: typeof parsed.rating === "number" ? parsed.rating : 0,
    };
  } catch {
    return DEFAULTS;
  }
}

let current: Prefs = readPrefs();
const listeners = new Set<() => void>();

export function getPrefs(): Prefs {
  return current;
}

export function setPrefs(patch: Partial<Prefs>) {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable */
  }
  applyTheme(current.theme);
  listeners.forEach((fn) => fn());
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
    () => current,
  );
}

export function applyTheme(theme: ThemePref) {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

export function effectiveDark(theme: ThemePref): boolean {
  if (theme === "dark") return true;
  if (theme === "light") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** SHA-256 hex of the PIN (never store the PIN itself). */
export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`adawati:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ---------------------------------------------------------- conversion log

export interface ConversionEntry {
  id: string;
  name: string;
  from: string;
  to: string;
  size: number;
  at: number;
}

export function conversionHistory(): ConversionEntry[] {
  try {
    const raw = localStorage.getItem(CONV_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (x): x is ConversionEntry =>
        !!x && typeof x === "object" && typeof (x as ConversionEntry).name === "string",
    );
  } catch {
    return [];
  }
}

export function logConversion(entry: Omit<ConversionEntry, "id" | "at">) {
  const next = [
    { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: Date.now() },
    ...conversionHistory(),
  ].slice(0, 20);
  try {
    localStorage.setItem(CONV_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
}

// ---------------------------------------------------------------- QR log

export interface QrEntry {
  text: string;
  at: number;
}

export function qrHistory(): QrEntry[] {
  try {
    const raw = localStorage.getItem(QR_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (x): x is QrEntry => !!x && typeof x === "object" && typeof (x as QrEntry).text === "string",
    );
  } catch {
    return [];
  }
}

export function logQr(text: string) {
  const next = [{ text, at: Date.now() }, ...qrHistory().filter((e) => e.text !== text)].slice(0, 20);
  try {
    localStorage.setItem(QR_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
}

export function clearQrHistory() {
  try {
    localStorage.removeItem(QR_KEY);
  } catch {
    /* storage unavailable */
  }
}
