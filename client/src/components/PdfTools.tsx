// أدوات PDF — banner + colored tool cards + latest saved PDFs, per mockup.

import {
  FileArchive,
  FileText,
  Image as ImageIcon,
  Images,
  Lock,
  Bookmark,
  Merge,
  PenLine,
  Search,
  Scissors,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { listLibrary, type StoredFile } from "../lib/store";
import { Modal, ScreenHeader, StoredFileRow, type AppActions } from "./ui";

interface PdfCard {
  label: string;
  icon: LucideIcon;
  gradient: string;
  badge?: string;
  onClick: () => void;
}

export function PdfTools({ actions }: { actions: AppActions }) {
  const [pdfs, setPdfs] = useState<StoredFile[]>([]);
  const [showLockNote, setShowLockNote] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const all = await listLibrary();
        setPdfs(all.filter((f) => f.kind === "pdf"));
      } catch {
        /* IndexedDB unavailable */
      }
    })();
  }, []);

  const cards: PdfCard[] = [
    {
      label: "دمج الملفات",
      icon: Merge,
      gradient: "linear-gradient(135deg,#a855f7,#7c3aed)",
      badge: "الأكثر استخدامًا",
      onClick: () => actions.openTool("merge"),
    },
    {
      label: "حذف وإعادة ترتيب الصفحات",
      icon: Scissors,
      gradient: "linear-gradient(135deg,#fb7185,#f97316)",
      onClick: () => actions.openTool("pages"),
    },
    {
      label: "ضغط ملفات PDF",
      icon: FileArchive,
      gradient: "linear-gradient(135deg,#38bdf8,#2563eb)",
      onClick: () => actions.openTool("pdf-compress"),
    },
    {
      label: "اكتب ووقّع على الملفات",
      icon: PenLine,
      gradient: "linear-gradient(135deg,#c084fc,#9333ea)",
      onClick: () => actions.openTool("annotate"),
    },
    {
      label: "PDF إلى Word",
      icon: FileText,
      gradient: "linear-gradient(135deg,#3b82f6,#1d4ed8)",
      onClick: () => actions.openTool("pdf-word"),
    },
    {
      label: "PDF إلى صور",
      icon: ImageIcon,
      gradient: "linear-gradient(135deg,#f59e0b,#f97316)",
      onClick: () => actions.openTool("pdf-images"),
    },
    {
      label: "PDF إلى نص",
      icon: FileText,
      gradient: "linear-gradient(135deg,#64748b,#334155)",
      onClick: () => actions.openTool("pdf-text"),
    },
    {
      label: "الصور إلى PDF",
      icon: Images,
      gradient: "linear-gradient(135deg,#34d399,#059669)",
      onClick: () => actions.openTool("images-pdf"),
    },
    {
      label: "حماية بكلمة مرور",
      icon: Lock,
      gradient: "linear-gradient(135deg,#2563eb,#1e3a8a)",
      onClick: () => setShowLockNote(true),
    },
  ];

  return (
    <div className="pb-10">
      <ScreenHeader
        title="أدوات PDF"
        subtitle="Outils PDF"
        onBack={actions.goBack}
        right={
          <>
            <button
              type="button"
              aria-label="بحث في الأدوات"
              onClick={actions.openTools}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <Search size={21} />
            </button>
            <button
              type="button"
              aria-label="ملفات PDF المحفوظة"
              onClick={() => actions.openLibrary("pdf")}
              className="flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95"
            >
              <Bookmark size={21} />
            </button>
          </>
        }
      />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <section
          aria-label="أدوات PDF احترافية ومتكاملة"
          className="relative overflow-hidden rounded-[20px] p-5 shadow-sm"
          style={{ background: "linear-gradient(120deg,#f0eafd,#e2e4fb 55%,#dbeafe)" }}
        >
          <div className="relative flex items-center gap-4">
            <span
              aria-hidden
              className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-[18px] bg-white/70 shadow-sm"
            >
              <FileText size={42} className="text-[#7c3aed]" />
              <Sparkles size={20} className="absolute -end-1 -top-1 text-[#f59e0b]" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[19px] font-black leading-snug text-[#2e1065]">
                أدوات PDF احترافية ومتكاملة
              </h2>
              <p className="mt-1 leading-relaxed text-[#4c1d95]">
                كل ما تحتاجه لتعديل ودمج وضغط ملفات PDF في مكان واحد.
              </p>
            </div>
          </div>
        </section>

        <div className="mt-4 grid grid-cols-2 gap-3">
          {cards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={card.onClick}
              aria-label={card.label}
              className={`relative flex min-h-[98px] flex-col items-center justify-center gap-2 rounded-[18px] p-4 text-center text-white shadow-md transition active:scale-[0.98] ${card.badge ? "pt-8" : ""} ${card.label === "حماية بكلمة مرور" ? "col-span-2" : ""}`}
              style={{ background: card.gradient }}
            >
              {card.badge && (
                <span className="absolute end-2 top-2 rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-bold">
                  {card.badge}
                </span>
              )}
              <card.icon size={34} strokeWidth={1.8} />
              <span className="text-[15px] font-extrabold leading-tight">{card.label}</span>
            </button>
          ))}
        </div>

        <section aria-label="آخر ملفات PDF" className="mt-7">
          <div className="flex items-center gap-3">
            <h2 className="flex-1 text-[19px] font-extrabold">آخر ملفات PDF</h2>
            <button
              type="button"
              onClick={() => actions.openLibrary("pdf")}
              className="text-sm font-bold text-[var(--accent)]"
            >
              عرض الكل
            </button>
          </div>
          {pdfs.length === 0 ? (
            <p className="mt-3 rounded-[20px] bg-[var(--surface)] px-4 py-6 text-center text-[var(--dim)] shadow-sm">
              لا ملفات PDF محفوظة بعد. ادمج أو امسح أو حوّل وستظهر هنا.
            </p>
          ) : (
            <ul className="mt-1 divide-y divide-[var(--border)]">
              {pdfs.slice(0, 4).map((f) => (
                <StoredFileRow
                  key={f.id}
                  file={f}
                  onOpen={() => actions.openViewer({ name: f.name, blob: f.blob })}
                />
              ))}
            </ul>
          )}
        </section>
      </main>

      {showLockNote && (
        <Modal title="حماية PDF بكلمة مرور" onClose={() => setShowLockNote(false)}>
          <p className="leading-relaxed text-[var(--dim)]">
            تشفير ملفات PDF بكلمة مرور غير متاح حاليًا في نسخة المتصفح من «أدواتي»، لأن
            مكتبات PDF التي تعمل على الجهاز لا تدعم التشفير. لن نخدعك بزر لا يعمل.
          </p>
          <p className="mt-2 leading-relaxed text-[var(--dim)]">
            في المقابل يمكنك قفل التطبيق نفسه برقم سري من الإعدادات، حتى لا يفتح أحد
            ملفاتك المحفوظة هنا.
          </p>
          <button
            type="button"
            onClick={() => {
              setShowLockNote(false);
              actions.openSettings();
            }}
            className="mt-4 w-full rounded-2xl py-3.5 font-bold text-white shadow-md"
            style={{ background: "var(--grad)" }}
          >
            قفل التطبيق برقم سري
          </button>
        </Modal>
      )}
    </div>
  );
}
