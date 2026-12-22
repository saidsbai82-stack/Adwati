// الرئيسية — «أدواتي، صندوق الأدوات المتكامل» per the user's mockups:
// search, storage card, 4 big colored cards, small tool icons, recent files.

import {
  ArrowLeftRight,
  Bell,
  ChevronLeft,
  HardDrive,
  FileDown,
  FileText,
  Globe,
  ImageDown,
  Images,
  Mic,
  QrCode,
  ScanLine,
  ScanText,
  Search,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { cachedDeviceFiles, cachedInventoryMeta } from "../lib/device";
import { usePrefs } from "../lib/prefs";
import { listLibrary, type StoredFile } from "../lib/store";
import { formatBytes } from "../lib/util";
import { TOOLS } from "../tools";
import { Badge, BrandMark, LanguagePicker, StoredFileRow, type AppActions } from "./ui";

export function Home({
  actions,
  onFilesChanged,
}: {
  actions: AppActions;
  recent: string[];
  onFilesChanged: () => void;
}) {
  const prefs = usePrefs();
  const [showLanguages, setShowLanguages] = useState(false);
  const openInput = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [query, setQuery] = useState("");
  const [deviceSummary, setDeviceSummary] = useState<{ count: number; size: number } | null>(null);

  const refresh = async () => {
    try {
      setFiles(await listLibrary());
    } catch {
      /* IndexedDB unavailable */
    }
    try {
      const [cached, meta] = await Promise.all([cachedDeviceFiles(), cachedInventoryMeta()]);
      const source =
        (meta?.files.length ?? 0) >= (cached?.files.length ?? 0) ? meta : cached;
      if (source && source.files.length > 0) {
        setDeviceSummary({
          count: source.files.length,
          size: source.files.reduce((sum, f) => sum + ("blob" in f ? f.blob.size : f.size), 0),
        });
      }
    } catch {
      /* IndexedDB unavailable */
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const searching = query.trim().length > 0;
  const { toolResults, fileResults } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { toolResults: [], fileResults: [] };
    return {
      toolResults: TOOLS.filter(
        (t) =>
          t.ar.includes(q) ||
          t.fr.toLowerCase().includes(q) ||
          t.desc.includes(q) ||
          t.from.label.toLowerCase().includes(q) ||
          t.to.label.toLowerCase().includes(q),
      ).slice(0, 8),
      fileResults: files.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 6),
    };
  }, [query, files]);

  const bigCards: {
    label: string;
    icon: LucideIcon;
    gradient: string;
    onClick: () => void;
  }[] = [
    {
      label: "ماسح المستندات",
      icon: ScanLine,
      gradient: "linear-gradient(135deg,#4aa3ff,#2563eb)",
      onClick: actions.openScanner,
    },
    {
      label: "قارئ رمز QR",
      icon: QrCode,
      gradient: "linear-gradient(135deg,#7c3aed,#5b21b6)",
      onClick: actions.openQr,
    },
    {
      label: "أدوات PDF",
      icon: FileText,
      gradient: "linear-gradient(135deg,#fb7185,#f43f5e)",
      onClick: actions.openPdfTools,
    },
    {
      label: "محول الملفات",
      icon: ArrowLeftRight,
      gradient: "linear-gradient(135deg,#a855f7,#9333ea)",
      onClick: actions.openConverter,
    },
  ];

  const smallTools: { label: string; icon: LucideIcon; color: string; onClick: () => void }[] = [
    { label: "تحويل الصور", icon: Images, color: "#7c3aed", onClick: () => actions.openTool("convert-images") },
    { label: "ضاغط الصور", icon: ImageDown, color: "#2563eb", onClick: () => actions.openTool("compress-images") },
    { label: "دمج الملفات", icon: FileDown, color: "#ef4444", onClick: () => actions.openTool("merge") },
    { label: "استخراج النص (OCR)", icon: ScanText, color: "#0d9488", onClick: () => actions.openTool("ocr") },
  ];

  const voiceSearch = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        onerror: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } } }) => void) | null;
        onerror: (() => void) | null;
        start: () => void;
      };
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      actions.notify("البحث الصوتي غير متاح في هذا المتصفح");
      return;
    }
    const rec = new Ctor();
    rec.lang = { ar: "ar", en: "en-US", es: "es-ES", fr: "fr-FR" }[prefs.lang];
    rec.onresult = (e) => {
      const text = e.results[0]?.[0]?.transcript ?? "";
      if (text) setQuery(text);
    };
    rec.onerror = () => actions.notify("تعذّر البحث الصوتي. جرّب الكتابة.");
    rec.start();
  };

  return (
    <div className="mx-auto max-w-[560px] px-4 pb-28 pt-safe-offset-3">
      {/* Greeting row, as in the mockup */}
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[17px] font-black text-white shadow-sm"
          style={{ background: "linear-gradient(135deg,#a855f7,#7c3aed 55%,#2563eb)" }}
        >
          أ
        </span>
        <p className="flex-1 text-[15px] font-bold">أهلاً بك في أدواتي</p>
        <button
          type="button"
          onClick={() => setShowLanguages(true)}
          aria-label="تغيير لغة التطبيق"
          className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text)] transition active:scale-95"
        >
          <Globe size={23} strokeWidth={1.9} />
        </button>
        <button
          type="button"
          onClick={actions.openSettings}
          aria-label="الإشعارات"
          className="relative flex h-10 w-10 items-center justify-center rounded-full text-[var(--text)] transition active:scale-95"
        >
          <Bell size={23} strokeWidth={1.9} />
          <span aria-hidden className="absolute end-2 top-2 h-2 w-2 rounded-full bg-[#ef4444]" />
        </button>
      </div>

      {/* Brand, centred like the mockup */}
      <header className="mt-1 text-center">
        <div className="flex items-center justify-center gap-2.5">
          <BrandMark size={62} />
          <h1 className="whitespace-nowrap text-[clamp(26px,8.5vw,38px)] font-black leading-none">أدواتي</h1>
        </div>
        <p className="mt-1.5 text-[15px] font-medium text-[var(--dim)]">صندوق الأدوات المتكامل</p>
      </header>

      {/* Rounded search pill with mic + filters, search icon at the far end */}
      <div className="relative mt-4">
        <div className="absolute start-2 top-1/2 flex -translate-y-1/2 items-center">
          <button
            type="button"
            onClick={() => openInput.current?.click()}
            aria-label="افتح أي ملف من الجهاز"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-95"
          >
            <SlidersHorizontal size={19} />
          </button>
          <button
            type="button"
            onClick={voiceSearch}
            aria-label="بحث صوتي"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--dim)] transition active:scale-95"
          >
            <Mic size={19} />
          </button>
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="ابحث عن أداة أو ملف"
          placeholder="ابحث عن أداة أو ملف..."
          className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-3.5 pe-12 ps-20 text-base shadow-sm outline-none placeholder:text-[var(--dim)] focus:border-[var(--accent)]"
        />
        {searching ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="مسح البحث"
            className="absolute end-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--dim)]"
          >
            <X size={16} />
          </button>
        ) : (
          <Search
            size={20}
            className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-[var(--dim)]"
          />
        )}
        <input
          ref={openInput}
          type="file"
          className="hidden"
          aria-label="اختر ملفًا لفتحه"
          accept=".pdf,.docx,.xlsx,.xls,.pptx,.csv,.txt,.md,.html,.htm,image/*,video/*,audio/*,.zip"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) actions.openViewer({ name: file.name, blob: file });
            e.target.value = "";
          }}
        />
      </div>

      {searching ? (
        <section aria-label="نتائج البحث" className="mt-5">
          {toolResults.length === 0 && fileResults.length === 0 && (
            <p className="rounded-[20px] bg-[var(--surface)] px-4 py-8 text-center text-[var(--dim)] shadow-sm">
              لا نتائج. جرّب كلمة أخرى.
            </p>
          )}
          {toolResults.length > 0 && (
            <>
              <h2 className="text-lg font-extrabold">الأدوات</h2>
              <ul className="mt-2 space-y-2">
                {toolResults.map((tool) => (
                  <li key={tool.id}>
                    <button
                      type="button"
                      onClick={() => actions.openTool(tool.id)}
                      aria-label={tool.ar}
                      className="flex w-full items-center gap-3 rounded-2xl bg-[var(--surface)] p-3 text-start shadow-sm transition active:scale-[0.99]"
                    >
                      <span className="flex items-center gap-1.5" dir="ltr">
                        <Badge label={tool.from.label} bg={tool.from.bg} small />
                        <span className="text-[var(--dim)]">→</span>
                        <Badge label={tool.to.label} bg={tool.to.bg} small />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{tool.ar}</span>
                        <span className="block truncate text-sm text-[var(--dim)]">{tool.desc}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {fileResults.length > 0 && (
            <>
              <h2 className="mt-5 text-lg font-extrabold">ملفاتي</h2>
              <ul className="mt-2 space-y-2">
                {fileResults.map((f) => (
                  <StoredFileRow
                    key={f.id}
                    file={f}
                    onOpen={() => actions.openViewer({ name: f.name, blob: f.blob })}
                  />
                ))}
              </ul>
            </>
          )}
        </section>
      ) : (
        <>
          {/* محتويات الجهاز: المدخل الوحيد لملفات الجهاز وإحصائياتها */}
          <button
            type="button"
            onClick={actions.openFiles}
            aria-label={
              deviceSummary
                ? `محتويات الجهاز: ${deviceSummary.count} ملف، اضغط لعرض الأقسام والإحصائيات`
                : "محتويات الجهاز: اعرض ملفات هاتفك وإحصائياتها"
            }
            className="mt-4 flex w-full items-center gap-3.5 rounded-[18px] p-3.5 text-start text-white shadow-md transition active:scale-[0.99]"
            style={{ background: "linear-gradient(135deg,#0f766e,#0d9488 55%,#2563eb)" }}
          >
            <span
              aria-hidden
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-white/20"
            >
              <HardDrive size={27} strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-extrabold leading-tight">محتويات الجهاز</span>
              <span className="block text-[13px] font-medium text-white/85">
                {deviceSummary
                  ? `${deviceSummary.count.toLocaleString("en-US")} ملف • ${formatBytes(deviceSummary.size)} — الأقسام والإحصائيات`
                  : "اعرض ملفات هاتفك وإحصائياتها — اختر مجلدًا للبدء"}
              </span>
            </span>
            <ChevronLeft size={22} aria-hidden className="shrink-0 text-white/85" />
          </button>

          {/* 4 big colored cards */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            {bigCards.map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={card.onClick}
                aria-label={card.label}
                className="flex min-h-[82px] flex-col items-start justify-between rounded-[18px] p-4 text-start text-white shadow-md transition active:scale-[0.98]"
                style={{ background: card.gradient }}
              >
                <card.icon size={33} strokeWidth={1.7} className="drop-shadow-sm" />
                <span className="mt-2 text-[16px] font-extrabold leading-tight">{card.label}</span>
              </button>
            ))}
          </div>

          {/* Small tool icons */}
          <div className="mt-3 grid grid-cols-4 gap-3">
            {smallTools.map((tool) => (
              <button
                key={tool.label}
                type="button"
                onClick={tool.onClick}
                aria-label={tool.label}
                className="flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-1 py-3 text-center shadow-sm transition active:scale-[0.96]"
              >
                <tool.icon size={27} strokeWidth={1.9} style={{ color: tool.color }} />
                <span className="text-[13px] font-extrabold leading-tight">{tool.label}</span>
              </button>
            ))}
          </div>

          {/* Recent files */}
          <section aria-label="ملفاتي الأخيرة" className="mt-5">
            <div className="flex items-center gap-3">
              <h2 className="flex-1 text-[19px] font-extrabold">ملفاتي الأخيرة</h2>
              <button
                type="button"
                onClick={() => actions.openLibrary()}
                className="text-sm font-bold text-[var(--accent)]"
              >
                عرض الكل
              </button>
            </div>
            {files.length === 0 ? (
              <p className="mt-3 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] px-4 py-7 text-center leading-relaxed text-[var(--dim)] shadow-sm">
                لا ملفات بعد. كل ما تحوّله أو تمسحه أو تحرّره سيظهر هنا ويُحفظ على جهازك.
              </p>
            ) : (
              <ul className="mt-1 divide-y divide-[var(--border)]">
                {files.slice(0, 5).map((f) => (
                  <StoredFileRow
                    key={f.id}
                    file={f}
                    onOpen={() => actions.openViewer({ name: f.name, blob: f.blob })}
                  />
                ))}
              </ul>
            )}
          </section>

        </>
      )}
      {showLanguages && <LanguagePicker onClose={() => setShowLanguages(false)} />}
    </div>
  );
}
