// الإعدادات — language, dark mode, notifications, storage, backup, cache,
// app lock, privacy, rating, about. Every row does something real on-device.

import {
  Bell,
  ChevronLeft,
  CloudUpload,
  Fingerprint,
  Globe,
  HardDrive,
  Info,
  Moon,
  ShieldCheck,
  Star,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LANGUAGES } from "../lib/i18n";
import { effectiveDark, hashPin, setPrefs, usePrefs } from "../lib/prefs";
import { listLibrary, saveToLibrary, type StoredFile } from "../lib/store";
import { downloadBlob, formatBytes } from "../lib/util";
import { createZip, ZipArchive } from "../lib/zip";
import { StorageCard } from "./StorageCard";
import { LanguagePicker, Modal, ToggleSwitch, type AppActions } from "./ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-6">
      <h2 className="mb-2 text-[15px] font-extrabold">{title}</h2>
      <div className="divide-y divide-[var(--border)] rounded-[18px] border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        {children}
      </div>
    </section>
  );
}

function Row({
  icon: Icon,
  label,
  sub,
  onClick,
  trailing,
}: {
  icon: LucideIcon;
  label: string;
  sub?: string;
  onClick?: () => void;
  trailing?: ReactNode;
}) {
  const content = (
    <>
      <Icon size={22} strokeWidth={1.9} className="shrink-0 text-[#3f3d56] dark:text-[var(--dim)]" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{label}</span>
        {sub && <span className="block truncate text-sm text-[var(--dim)]">{sub}</span>}
      </span>
      {trailing ?? <ChevronLeft size={19} className="shrink-0 text-[var(--dim)]" />}
    </>
  );
  const className = "flex w-full items-center gap-3 px-4 py-4 text-start";
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={label} className={className}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

type DialogId =
  | "language"
  | "storage"
  | "backup"
  | "cache"
  | "lock"
  | "privacy"
  | "rate"
  | "about"
  | null;

export function Settings({
  actions,
  onFilesChanged,
  onLockNow,
}: {
  actions: AppActions;
  onFilesChanged: () => void;
  onLockNow: () => void;
}) {
  const prefs = usePrefs();
  const [dialog, setDialog] = useState<DialogId>(null);
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [notifPerm, setNotifPerm] = useState<string>(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported",
  );
  const [cacheSize, setCacheSize] = useState<number | null>(null);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const importInput = useRef<HTMLInputElement>(null);

  const refreshFiles = async () => {
    try {
      setFiles(await listLibrary());
    } catch {
      setFiles([]);
    }
  };

  useEffect(() => {
    void refreshFiles();
    if (navigator.storage?.estimate) {
      void navigator.storage
        .estimate()
        .then((est) => setCacheSize(est.usage ?? null))
        .catch(() => undefined);
    }
  }, []);

  const dark = effectiveDark(prefs.theme);
  const totalSize = files.reduce((s, f) => s + f.size, 0);

  const toggleNotifications = async (on: boolean) => {
    if (typeof Notification === "undefined") {
      actions.notify("الإشعارات غير مدعومة في هذا المتصفح");
      return;
    }
    if (!on) {
      actions.notify("لإيقاف الإشعارات، عطّلها من إعدادات المتصفح لهذا الموقع");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === "granted") {
      new Notification("أدواتي", { body: "الإشعارات مفعّلة. سنعلمك عند اكتمال العمليات الطويلة." });
      actions.notify("تم تفعيل الإشعارات");
    } else {
      actions.notify("لم يتم منح إذن الإشعارات");
    }
  };

  const exportBackup = async () => {
    if (files.length === 0) {
      actions.notify("لا ملفات محفوظة لنسخها احتياطيًا");
      return;
    }
    const entries = await Promise.all(
      files.map(async (f) => ({
        name: f.name,
        data: new Uint8Array(await f.blob.arrayBuffer()),
      })),
    );
    const zip = await createZip(entries);
    const d = new Date();
    downloadBlob(
      zip,
      `adawati-backup-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.zip`,
    );
    actions.notify("بدأ تنزيل النسخة الاحتياطية");
  };

  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const archive = await ZipArchive.load(file);
      let count = 0;
      for (const entryName of archive.names()) {
        if (entryName.endsWith("/")) continue;
        const entry = archive.file(entryName);
        if (!entry) continue;
        const bytes = await entry.bytes();
        const name = entryName.split("/").pop() ?? entryName;
        await saveToLibrary(name, new Blob([bytes.buffer as ArrayBuffer]));
        count++;
      }
      await refreshFiles();
      onFilesChanged();
      setDialog(null);
      actions.notify(`تمت استعادة ${count} ملف إلى «ملفاتي»`);
    } catch {
      actions.notify("تعذّرت قراءة ملف النسخة الاحتياطية");
    }
  };

  const clearCache = async () => {
    let cleared = 0;
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        for (const key of keys) {
          if (await caches.delete(key)) cleared++;
        }
      }
    } catch {
      /* cache API unavailable */
    }
    try {
      localStorage.removeItem("adwat-recent-tools");
    } catch {
      /* ignore */
    }
    setDialog(null);
    actions.notify(
      cleared > 0
        ? "تم مسح الملفات المؤقتة. ملفاتك المحفوظة لم تُمس."
        : "لا ملفات مؤقتة لمسحها. ملفاتك المحفوظة لم تُمس.",
    );
  };

  const savePin = async () => {
    if (!/^\d{4,6}$/.test(pin)) {
      setPinError("أدخل رقمًا سريًا من 4 إلى 6 أرقام.");
      return;
    }
    setPrefs({ pinHash: await hashPin(pin) });
    setPin("");
    setPinError("");
    setDialog(null);
    actions.notify("تم تفعيل قفل التطبيق");
  };

  return (
    <div className="mx-auto max-w-[560px] px-4 pb-10 pt-safe-offset-3">
      <h1 className="text-center text-[20px] font-extrabold">الإعدادات</h1>

      {/* Profile card, as in the mockup */}
      <div className="mt-4 flex items-center gap-3 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
        <span
          aria-hidden
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-[22px] font-black text-white shadow-sm"
          style={{ background: "linear-gradient(135deg,#a855f7,#7c3aed 55%,#2563eb)" }}
        >
          أ
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-extrabold leading-tight">أدواتي</p>
          <p className="truncate text-sm text-[var(--dim)]">صندوق الأدوات المتكامل</p>
        </div>
        <span className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1.5 text-[12px] font-extrabold text-white shadow-sm">
          حساب مميز (PRO)
        </span>
      </div>

      <Section title="إعدادات التطبيق">
        <Row
          icon={Globe}
          label="اللغة"
          sub={LANGUAGES.find((l) => l.id === prefs.lang)?.label ?? "العربية"}
          onClick={() => setDialog("language")}
        />
        <Row
          icon={Moon}
          label="الوضع الداكن"
          sub={prefs.theme === "system" ? "حسب نظام الجهاز" : dark ? "مفعّل" : "معطّل"}
          trailing={
            <ToggleSwitch
              label="الوضع الداكن"
              checked={dark}
              onChange={(on) => setPrefs({ theme: on ? "dark" : "light" })}
            />
          }
        />
        <Row
          icon={Bell}
          label="الإشعارات"
          sub={
            notifPerm === "granted"
              ? "مفعّلة"
              : notifPerm === "denied"
                ? "محظورة من المتصفح"
                : notifPerm === "unsupported"
                  ? "غير مدعومة هنا"
                  : "غير مفعّلة"
          }
          trailing={
            <ToggleSwitch
              label="الإشعارات"
              checked={notifPerm === "granted"}
              onChange={toggleNotifications}
            />
          }
        />
      </Section>

      <Section title="إدارة البيانات والتخزين">
        <Row
          icon={HardDrive}
          label="مساحة التخزين"
          sub={`${files.length} ملف • ${formatBytes(totalSize)} داخل التطبيق`}
          onClick={() => setDialog("storage")}
        />
        <Row
          icon={CloudUpload}
          label="النسخ الاحتياطي"
          sub="تصدير ملفاتي ZIP أو استعادتها"
          onClick={() => setDialog("backup")}
        />
        <Row
          icon={Trash2}
          label="مسح الملفات المؤقتة (كاش)"
          sub={cacheSize !== null ? `استعمال المتصفح: ${formatBytes(cacheSize)}` : undefined}
          onClick={() => setDialog("cache")}
        />
      </Section>

      <Section title="الحماية والخصوصية">
        <Row
          icon={Fingerprint}
          label="قفل التطبيق (رقم سري)"
          sub={prefs.pinHash ? "مفعّل" : "غير مفعّل"}
          onClick={() => setDialog("lock")}
        />
        <Row
          icon={ShieldCheck}
          label="سياسة الخصوصية والشروط"
          onClick={() => setDialog("privacy")}
        />
      </Section>

      <Section title="عن التطبيق">
        <Row
          icon={Star}
          label="تقييم التطبيق"
          sub={prefs.rating > 0 ? `قيّمته ${prefs.rating} من 5` : undefined}
          onClick={() => setDialog("rate")}
        />
        <Row icon={Info} label="حول أدواتي" sub="الإصدار 2.0" onClick={() => setDialog("about")} />
      </Section>

      <button
        type="button"
        onClick={() => (prefs.pinHash ? onLockNow() : setDialog("lock"))}
        className="mt-6 w-full rounded-[16px] bg-[#fde8e8] py-4 text-[16px] font-extrabold text-[#dc2626] transition active:scale-[0.99] dark:bg-red-950 dark:text-red-300"
      >
        قفل التطبيق
      </button>

      {dialog === "language" && <LanguagePicker onClose={() => setDialog(null)} />}

      {dialog === "storage" && (
        <Modal title="مساحة التخزين" onClose={() => setDialog(null)}>
          <StorageCard
            files={files}
            title="ملفاتي المحفوظة"
            notify={actions.notify}
            onChanged={() => {
              void refreshFiles();
              onFilesChanged();
            }}
          />
          <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
            هذه الأرقام محسوبة من ملفاتك المحفوظة داخل التطبيق على هذا الجهاز فقط.
          </p>
        </Modal>
      )}

      {dialog === "backup" && (
        <Modal title="النسخ الاحتياطي" onClose={() => setDialog(null)}>
          <p className="leading-relaxed text-[var(--dim)]">
            صدّر كل ملفاتك المحفوظة ({files.length} ملف • {formatBytes(totalSize)}) في ملف
            ZIP واحد، أو استعد نسخة سابقة.
          </p>
          <button
            type="button"
            onClick={exportBackup}
            className="mt-4 w-full rounded-2xl py-3.5 font-bold text-white shadow-md"
            style={{ background: "var(--grad)" }}
          >
            تصدير نسخة احتياطية ZIP
          </button>
          <button
            type="button"
            onClick={() => importInput.current?.click()}
            className="mt-2 w-full rounded-2xl border border-[var(--border)] py-3.5 font-bold"
          >
            استعادة من ملف ZIP
          </button>
          <input
            ref={importInput}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            aria-label="اختر ملف النسخة الاحتياطية"
            onChange={(e) => {
              void importBackup(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </Modal>
      )}

      {dialog === "cache" && (
        <Modal title="مسح الملفات المؤقتة" onClose={() => setDialog(null)}>
          <p className="leading-relaxed text-[var(--dim)]">
            سيتم مسح ذاكرة المتصفح المؤقتة لهذا التطبيق وقائمة الأدوات المستعملة مؤخرًا.
            ملفاتك المحفوظة في «ملفاتي» لن تُمس.
          </p>
          <button
            type="button"
            onClick={clearCache}
            className="mt-4 w-full rounded-2xl bg-red-600 py-3.5 font-bold text-white shadow-md"
          >
            مسح الكاش
          </button>
        </Modal>
      )}

      {dialog === "lock" && (
        <Modal title="قفل التطبيق" onClose={() => setDialog(null)}>
          {prefs.pinHash ? (
            <>
              <p className="leading-relaxed text-[var(--dim)]">
                القفل مفعّل. سيُطلب الرقم السري عند فتح التطبيق.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDialog(null);
                  onLockNow();
                }}
                className="mt-4 w-full rounded-2xl py-3.5 font-bold text-white shadow-md"
                style={{ background: "var(--grad)" }}
              >
                قفل الآن
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrefs({ pinHash: "" });
                  setDialog(null);
                  actions.notify("تم إيقاف قفل التطبيق");
                }}
                className="mt-2 w-full rounded-2xl border border-red-200 py-3.5 font-bold text-red-600 dark:border-red-900"
              >
                إيقاف القفل
              </button>
            </>
          ) : (
            <>
              <p className="leading-relaxed text-[var(--dim)]">
                اختر رقمًا سريًا من 4 إلى 6 أرقام. سيُطلب عند كل فتح للتطبيق. احفظه جيدًا:
                لا يمكن استرجاعه.
              </p>
              <label htmlFor="pin-input" className="mt-3 block font-bold">
                الرقم السري
              </label>
              <input
                id="pin-input"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                className="mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-center text-xl font-black tracking-[0.4em] outline-none focus:border-[var(--accent)]"
                dir="ltr"
              />
              {pinError && (
                <p role="alert" className="mt-2 text-sm font-semibold text-red-600">
                  {pinError}
                </p>
              )}
              <button
                type="button"
                onClick={savePin}
                className="mt-4 w-full rounded-2xl py-3.5 font-bold text-white shadow-md"
                style={{ background: "var(--grad)" }}
              >
                تفعيل القفل
              </button>
            </>
          )}
        </Modal>
      )}

      {dialog === "privacy" && (
        <Modal title="سياسة الخصوصية" onClose={() => setDialog(null)}>
          <div className="space-y-3 leading-relaxed text-[var(--dim)]">
            <p>
              «أدواتي» يعالج ملفاتك على جهازك: التحويل والضغط والدمج والمسح واستخراج النص
              تتم داخل المتصفح، ولا تُرفع ملفاتك إلى أي خادم.
            </p>
            <p>
              ملفاتك المحفوظة تبقى في ذاكرة المتصفح على هذا الجهاز (IndexedDB) حتى تحذفها
              نهائيًا بنفسك من «سلة المحذوفات».
            </p>
            <p>
              محركات PDF وOCR وQR تُحمَّل مرة واحدة عند أول استعمال من شبكة توصيل المحتوى،
              لكن ملفاتك نفسها لا تغادر الجهاز أبدًا.
            </p>
            <p>لا حسابات، لا تتبّع، لا إعلانات.</p>
          </div>
        </Modal>
      )}

      {dialog === "rate" && (
        <Modal title="تقييم التطبيق" onClose={() => setDialog(null)}>
          <p className="text-center text-[var(--dim)]">كيف تجد «أدواتي»؟</p>
          <div className="mt-3 flex justify-center gap-2" dir="ltr">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`تقييم ${n} من 5`}
                aria-pressed={prefs.rating === n}
                onClick={() => {
                  setPrefs({ rating: n });
                  setDialog(null);
                  actions.notify("شكرًا على تقييمك!");
                }}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--surface-2)] transition active:scale-90"
              >
                <Star
                  size={28}
                  className={n <= prefs.rating ? "fill-amber-400 text-amber-400" : "text-[var(--dim)]"}
                />
              </button>
            ))}
          </div>
        </Modal>
      )}

      {dialog === "about" && (
        <Modal title="حول أدواتي" onClose={() => setDialog(null)}>
          <div className="space-y-3 leading-relaxed text-[var(--dim)]">
            <p>
              <strong className="text-[var(--text)]">أدواتي — صندوق الأدوات المتكامل</strong>{" "}
              (الإصدار 2.0)
            </p>
            <p>
              مدير ملفات، ماسح مستندات، محول ملفات، أدوات PDF، ضاغط ومحول صور، قارئ QR،
              استخراج نص OCR، وتحرير وتوقيع — كلها على جهازك دون رفع أي ملف.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
