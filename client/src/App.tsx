import {
  FolderOpen,
  Home as HomeIcon,
  LayoutGrid,
  Lock,
  Settings as SettingsIcon,
  Star,
} from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Annotate } from "./components/Annotate";
import { ArchiveTools } from "./components/ArchiveTools";
import { Converter } from "./components/Converter";
import { DeviceFiles } from "./components/DeviceFiles";
import { Editor } from "./components/Editor";
import { Home } from "./components/Home";
import { ImageCompressor, ImageConverter } from "./components/ImageTools";
import { MergeScreen } from "./components/Merge";
import { MyFiles } from "./components/MyFiles";
import { PdfTools } from "./components/PdfTools";
import { QrScanner } from "./components/QrScanner";
import { Scanner } from "./components/Scanner";
import { Settings } from "./components/Settings";
import { Tools } from "./components/Tools";
import { Trash } from "./components/Trash";
import { ToolScreen } from "./components/ToolScreen";
import { BrandMark, type AppActions } from "./components/ui";
import { Viewer } from "./components/Viewer";
import { cachedDeviceFiles, cachedInventoryMeta } from "./lib/device";
import { applyLanguage } from "./lib/i18n";
import { applyTheme, getPrefs, hashPin, usePrefs } from "./lib/prefs";
import { listLibrary, markToolUsed, recentTools } from "./lib/store";
import type { NamedBlob } from "./lib/util";
import { toolById } from "./tools";

type Tab = "home" | "tools" | "files" | "favorites" | "settings";

type Screen =
  | { name: "home" }
  | { name: "tools" }
  | { name: "files"; filter?: string }
  | { name: "settings" }
  | { name: "tool"; toolId: string; preset?: NamedBlob[] }
  | { name: "viewer"; file: NamedBlob }
  | { name: "editor"; init: { title: string; html: string } }
  | { name: "annotate"; file: NamedBlob }
  | { name: "scanner" }
  | { name: "converter" }
  | { name: "pdftools" }
  | { name: "device"; favorites?: boolean }
  | { name: "trash" }
  | { name: "qr" };

export function App() {
  const prefs = usePrefs();
  const [stack, setStack] = useState<Screen[]>([{ name: "home" }]);
  const [tab, setTab] = useState<Tab>("home");
  const [recent, setRecent] = useState<string[]>(() => recentTools());
  const [filesCount, setFilesCount] = useState(0);
  const [toast, setToast] = useState("");
  const [locked, setLocked] = useState(() => getPrefs().pinHash !== "");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const screen = stack[stack.length - 1] ?? { name: "home" as const };

  const refreshCount = useCallback(async () => {
    try {
      // الشارة تعكس محتويات الجهاز + ملفاتي المحفوظة، لا أصفار المكتبة وحدها
      const [library, cached, meta] = await Promise.all([
        listLibrary(),
        cachedDeviceFiles(),
        cachedInventoryMeta(),
      ]);
      const inventoried = Math.max(cached?.files.length ?? 0, meta?.files.length ?? 0);
      setFilesCount(library.length + inventoried);
    } catch {
      /* IndexedDB unavailable */
    }
  }, []);

  // App language: direction + full UI translation (see lib/i18n.ts)
  useLayoutEffect(() => {
    applyLanguage(prefs.lang);
  }, [prefs.lang]);

  useEffect(() => {
    void refreshCount();
    applyTheme(getPrefs().theme);
  }, [refreshCount]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3400);
  }, []);

  const push = useCallback((next: Screen) => {
    setStack((prev) => [...prev, next]);
  }, []);

  const goTab = useCallback((nextTab: Tab) => {
    setTab(nextTab);
    // «الملفات» و«المفضلة» يفتحان مستكشف ملفات الجهاز كما في
    // الصورة؛ «ملفاتي» المحفوظة داخل التطبيق قسم داخل المستكشف.
    setStack([
      nextTab === "files"
        ? { name: "device" }
        : nextTab === "favorites"
          ? { name: "device", favorites: true }
          : { name: nextTab },
    ]);
  }, []);

  const actions: AppActions = {
    openTool: (id, preset) => {
      setRecent(markToolUsed(id));
      if (id === "scan") push({ name: "scanner" });
      else if (id === "qr") push({ name: "qr" });
      else push({ name: "tool", toolId: id, preset });
    },
    openViewer: (file) => push({ name: "viewer", file }),
    openEditor: (init) => push({ name: "editor", init }),
    openAnnotate: (file) => push({ name: "annotate", file }),
    openScanner: () => {
      setRecent(markToolUsed("scan"));
      push({ name: "scanner" });
    },
    openFiles: () => {
      setTab("files");
      push({ name: "device" });
    },
    openLibrary: (filter) => {
      setTab("files");
      push({ name: "files", filter });
    },
    openTrash: () => {
      setTab("files");
      push({ name: "trash" });
    },
    openDeviceFiles: () => {
      setTab("files");
      push({ name: "device" });
    },
    openTools: () => goTab("tools"),
    openConverter: () => push({ name: "converter" }),
    openPdfTools: () => push({ name: "pdftools" }),
    openQr: () => {
      setRecent(markToolUsed("qr"));
      push({ name: "qr" });
    },
    openSettings: () => goTab("settings"),
    goHome: () => goTab("home"),
    goBack: () =>
      setStack((prev) => {
        if (prev.length > 1) return prev.slice(0, -1);
        setTab("home");
        return [{ name: "home" }];
      }),
    notify,
  };

  // التبويب المضيء يتبع الشاشة الحالية: المستكشف و«ملفاتي» تحت «الملفات»
  const activeTab: Tab =
    screen.name === "device"
      ? screen.favorites
        ? "favorites"
        : "files"
      : screen.name === "files"
        ? "files"
        : screen.name === "home" || screen.name === "tools" || screen.name === "settings"
          ? screen.name
          : tab;

  const navItem = (label: string, icon: React.ReactNode, itemTab: Tab, badge = 0) => {
    const active = activeTab === itemTab;
    return (
      <button
        type="button"
        aria-label={label}
        aria-current={active ? "page" : undefined}
        onClick={() => goTab(itemTab)}
        className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 py-2 text-[12px] transition ${
          active ? "font-extrabold text-[var(--accent)]" : "font-medium text-[var(--dim)]"
        }`}
      >
        {active && (
          <span className="absolute top-0 h-[3px] w-12 rounded-full bg-[var(--accent)]" aria-hidden />
        )}
        <span className="relative">
          {icon}
          {badge > 0 && (
            <span
              aria-hidden
              className="absolute -end-3 -top-1.5 flex h-5 min-w-5 max-w-10 items-center justify-center truncate rounded-full bg-[#ef4444] px-1 text-[11px] font-bold leading-none text-white"
            >
              {badge >= 1000
                ? `${(badge / 1000).toFixed(badge >= 10000 ? 0 : 1).replace(/\.0$/, "")}k`
                : badge}
            </span>
          )}
        </span>
        {label}
      </button>
    );
  };

  if (locked && prefs.pinHash) {
    return (
      <div dir={prefs.lang === "ar" ? "rtl" : "ltr"} lang={prefs.lang} className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <LockScreen onUnlock={() => setLocked(false)} expectedHash={prefs.pinHash} />
      </div>
    );
  }

  return (
    <div dir={prefs.lang === "ar" ? "rtl" : "ltr"} lang={prefs.lang} className="min-h-screen w-full max-w-full overflow-x-clip bg-[var(--bg)] pb-24 text-[var(--text)]">

      {screen.name === "home" && (
        <Home actions={actions} recent={recent} />
      )}
      {screen.name === "tools" && <Tools actions={actions} />}
      {screen.name === "files" && (
        <MyFiles
          key={screen.filter ?? "all"}
          actions={actions}
          initialFilter={screen.filter}
          onChanged={refreshCount}
        />
      )}
      {screen.name === "settings" && (
        <Settings actions={actions} onFilesChanged={refreshCount} onLockNow={() => setLocked(true)} />
      )}
      {screen.name === "tool" &&
        (() => {
          const tool = toolById(screen.toolId);
          if (!tool)
            return <Home actions={actions} recent={recent} />;
          if (tool.id === "zip-create" || tool.id === "zip-extract") {
            return (
              <ArchiveTools
                key={`${screen.toolId}-${screen.preset?.[0]?.name ?? ""}-${screen.preset?.length ?? 0}`}
                tool={tool}
                preset={screen.preset}
                actions={actions}
                onSaved={refreshCount}
              />
            );
          }
          if (tool.id === "merge") {
            return (
              <MergeScreen
                key={`merge-${screen.preset?.[0]?.name ?? ""}`}
                preset={screen.preset}
                actions={actions}
                onSaved={refreshCount}
              />
            );
          }
          if (tool.id === "compress-images") {
            return (
              <ImageCompressor
                key={`compress-${screen.preset?.[0]?.name ?? ""}`}
                preset={screen.preset}
                actions={actions}
                onSaved={refreshCount}
              />
            );
          }
          if (tool.id === "convert-images") {
            return (
              <ImageConverter
                key={`convert-${screen.preset?.[0]?.name ?? ""}`}
                preset={screen.preset}
                actions={actions}
                onSaved={refreshCount}
              />
            );
          }
          return (
            <ToolScreen
              key={`${screen.toolId}-${screen.preset?.[0]?.name ?? ""}`}
              tool={tool}
              preset={screen.preset}
              actions={actions}
              onSaved={refreshCount}
            />
          );
        })()}
      {screen.name === "viewer" && (
        <Viewer key={screen.file.name + screen.file.blob.size} file={screen.file} actions={actions} />
      )}
      {screen.name === "editor" && (
        <Editor
          key={screen.init.title + screen.init.html.length}
          init={screen.init}
          actions={actions}
          onSaved={refreshCount}
        />
      )}
      {screen.name === "annotate" && (
        <Annotate
          key={screen.file.name + screen.file.blob.size}
          file={screen.file}
          actions={actions}
          onSaved={refreshCount}
        />
      )}
      {screen.name === "scanner" && <Scanner actions={actions} onSaved={refreshCount} />}
      {screen.name === "converter" && <Converter actions={actions} onSaved={refreshCount} />}
      {screen.name === "pdftools" && <PdfTools actions={actions} />}
      {screen.name === "device" && (
        <DeviceFiles
          key={screen.favorites ? "device-favorites" : "device"}
          actions={actions}
          onSaved={refreshCount}
          initialCategory={screen.favorites ? "favorites" : undefined}
        />
      )}
      {screen.name === "trash" && <Trash actions={actions} onChanged={refreshCount} />}
      {screen.name === "qr" && <QrScanner actions={actions} />}

      {/* Bottom navigation: الرئيسية / الملفات / الأدوات / المفضلة / الإعدادات */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/97 pb-safe shadow-[0_-4px_24px_rgb(26_20_60/0.08)] backdrop-blur"
      >
        <div className="mx-auto flex w-full max-w-[560px] px-2">
          {navItem("الرئيسية", <HomeIcon size={23} strokeWidth={2.1} />, "home")}
          {navItem("الملفات", <FolderOpen size={23} strokeWidth={2.1} />, "files", filesCount)}
          {navItem("الأدوات", <LayoutGrid size={23} strokeWidth={2.1} />, "tools")}
          {navItem("المفضلة", <Star size={23} strokeWidth={2.1} />, "favorites")}
          {navItem("الإعدادات", <SettingsIcon size={23} strokeWidth={2.1} />, "settings")}
        </div>
      </nav>

      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-safe-offset-24 z-50 mx-auto max-w-md rounded-[16px] bg-[#241d3f] px-4 py-3 text-center font-bold text-white shadow-xl dark:bg-white dark:text-[#241d3f]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function LockScreen({
  expectedHash,
  onUnlock,
}: {
  expectedHash: string;
  onUnlock: () => void;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const submit = async (value: string) => {
    if ((await hashPin(value)) === expectedHash) {
      onUnlock();
    } else {
      setError("الرقم السري غير صحيح. حاول مجددًا.");
      setPin("");
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 pb-safe pt-safe text-center">
      <BrandMark size={96} />
      <h1 className="mt-3 text-4xl font-black">أدواتي</h1>
      <p className="mt-1 font-medium text-[var(--dim)]">صندوق الأدوات المتكامل</p>
      <p className="mt-2 flex items-center gap-1.5 font-semibold text-[var(--dim)]">
        <Lock size={16} />
        أدخل الرقم السري لفتح التطبيق
      </p>
      <form
        className="mt-6 w-full"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(pin);
        }}
      >
        <label htmlFor="lock-pin" className="sr-only">
          الرقم السري
        </label>
        <input
          id="lock-pin"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          autoFocus
          maxLength={6}
          value={pin}
          onChange={(e) => {
            const value = e.target.value.replace(/\D/g, "");
            setPin(value);
            setError("");
            if (value.length >= 4) void submit(value);
          }}
          dir="ltr"
          className="w-full rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-center text-2xl font-black tracking-[0.5em] shadow-sm outline-none focus:border-[var(--accent)]"
        />
        {error && (
          <p role="alert" className="mt-3 font-semibold text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="mt-4 w-full rounded-[16px] py-4 text-lg font-extrabold text-white shadow-md transition active:scale-[0.99]"
          style={{ background: "var(--grad)" }}
        >
          فتح
        </button>
      </form>
    </main>
  );
}
