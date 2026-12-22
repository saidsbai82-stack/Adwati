// الأدوات — all tool sections as colored icons; tap a section to reveal
// its tools (keeps every existing tool reachable).

import {
  ArrowLeft,
  ArrowLeftRight,
  ChevronDown,
  Eye,
  FileArchive,
  FileSpreadsheet,
  FileText,
  FileType,
  Image as ImageIcon,
  PenLine,
  Presentation,
  ScanLine,
  Type,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePrefs } from "../lib/prefs";
import { GROUPS, TOOLS, type ToolDef } from "../tools";
import { Badge, type AppActions } from "./ui";

const SECTION_STYLE: Record<string, { icon: LucideIcon; from: string; to: string }> = {
  open: { icon: Eye, from: "#475569", to: "#1e293b" },
  scanner: { icon: ScanLine, from: "#14b8a6", to: "#0f766e" },
  edit: { icon: PenLine, from: "#f97316", to: "#c2410c" },
  pdf: { icon: FileText, from: "#f0524f", to: "#c81e1e" },
  word: { icon: FileType, from: "#3b82f6", to: "#1d4ed8" },
  images: { icon: ImageIcon, from: "#a855f7", to: "#7e22ce" },
  excel: { icon: FileSpreadsheet, from: "#22c55e", to: "#15803d" },
  ppt: { icon: Presentation, from: "#fb923c", to: "#ea580c" },
  text: { icon: Type, from: "#64748b", to: "#334155" },
  archives: { icon: FileArchive, from: "#d946ef", to: "#a21caf" },
};

const fallbackStyle = { icon: FileText, from: "#7c3aed", to: "#6d28d9" };

function ToolCard({
  tool,
  index,
  showFr,
  onOpen,
}: {
  tool: ToolDef;
  index: number;
  showFr: boolean;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={tool.ar}
      className="rise-in flex flex-col items-start gap-2 rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-4 text-start shadow-sm transition active:scale-[0.98]"
      style={{ animationDelay: `${index * 45}ms` }}
    >
      <span className="flex items-center gap-1.5" dir="ltr">
        <Badge label={tool.from.label} bg={tool.from.bg} />
        <ArrowLeft size={16} className="text-[var(--dim)] rtl:-scale-x-100" />
        <Badge label={tool.to.label} bg={tool.to.bg} />
      </span>
      <span className="text-[17px] font-extrabold leading-snug">{tool.ar}</span>
      {showFr && (
        <span dir="ltr" className="-mt-1 text-left text-xs font-medium text-[var(--dim)]">
          {tool.fr}
        </span>
      )}
      <span className="text-sm leading-relaxed text-[var(--dim)]">{tool.desc}</span>
    </button>
  );
}

export function Tools({ actions }: { actions: AppActions }) {
  const prefs = usePrefs();
  const showFr = prefs.lang === "ar" && prefs.showFr;
  const panelRef = useRef<HTMLDivElement>(null);
  const [openSection, setOpenSection] = useState<string | null>(null);

  const activeGroup = GROUPS.find((g) => g.id === openSection);
  const activeTools = activeGroup ? TOOLS.filter((t) => t.group === activeGroup.id) : [];
  const activeStyle = activeGroup
    ? (SECTION_STYLE[activeGroup.id] ?? fallbackStyle)
    : fallbackStyle;

  useEffect(() => {
    if (openSection && panelRef.current) {
      panelRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [openSection]);

  return (
    <div className="mx-auto max-w-[560px] px-4 pb-10 pt-safe-offset-3">
      <h1 className="text-center text-[20px] font-extrabold">الأدوات</h1>
      <p className="mt-1 text-center text-sm text-[var(--dim)]">
        اضغط على قسم لعرض أدواته.
        {showFr && <span dir="ltr"> · Tous les outils</span>}
      </p>

      {/* محول الملفات العام: مدخله الوحيد في قائمة الأدوات */}
      <button
        type="button"
        onClick={actions.openConverter}
        aria-label="محول الملفات"
        className="mt-4 flex min-h-[64px] w-full items-center gap-3 rounded-[18px] p-4 text-start text-white shadow-md transition active:scale-[0.98]"
        style={{ background: "linear-gradient(135deg,#a855f7,#9333ea)" }}
      >
        <ArrowLeftRight size={26} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-extrabold leading-tight">محول الملفات</span>
          <span className="block text-[13px] font-medium text-white/85">
            حوّل أي ملف من صيغة إلى أخرى
          </span>
        </span>
      </button>

      <div className="mt-5 grid grid-cols-3 gap-3 md:grid-cols-5" role="list">
        {GROUPS.map((group) => {
          const style = SECTION_STYLE[group.id] ?? fallbackStyle;
          const count =
            group.id === "pdf" ? 8 : TOOLS.filter((t) => t.group === group.id).length;
          const selected = openSection === group.id;
          const Icon = style.icon;
          return (
            <button
              key={group.id}
              type="button"
              role="listitem"
              aria-expanded={group.id === "pdf" ? undefined : selected}
              aria-controls={group.id === "pdf" ? undefined : "section-tools"}
              aria-label={`${group.ar}، ${count} أدوات`}
              onClick={() =>
                group.id === "pdf"
                  ? actions.openPdfTools()
                  : setOpenSection(selected ? null : group.id)
              }
              className={`relative flex flex-col items-center gap-2 rounded-[18px] border-2 px-2 pb-3.5 pt-4 text-center shadow-sm transition active:scale-[0.96] ${
                selected ? "" : "border-transparent bg-[var(--surface)]"
              }`}
              style={
                selected
                  ? {
                      borderColor: style.from,
                      background: `linear-gradient(160deg, ${style.from}26, ${style.to}14)`,
                    }
                  : undefined
              }
            >
              <span
                className={`flex h-14 w-14 items-center justify-center rounded-[20px] text-white shadow-md transition-transform ${
                  selected ? "scale-110" : ""
                }`}
                style={{ background: `linear-gradient(135deg, ${style.from}, ${style.to})` }}
              >
                <Icon size={27} />
              </span>
              <span className="text-[15px] font-extrabold leading-tight">{group.ar}</span>
              {showFr && (
                <span dir="ltr" className="-mt-1 text-[11px] font-medium text-[var(--dim)]">
                  {group.fr}
                </span>
              )}
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
                style={{ background: style.from }}
              >
                {count} {count === 1 ? "أداة" : "أدوات"}
              </span>
              {group.id !== "pdf" && (
                <ChevronDown
                  size={16}
                  aria-hidden
                  className={`absolute bottom-1.5 end-2 text-[var(--dim)] transition-transform duration-300 ${
                    selected ? "rotate-180" : ""
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {activeGroup && (
        <div
          key={activeGroup.id}
          id="section-tools"
          ref={panelRef}
          className="rise-in mt-4 scroll-mt-4 rounded-[16px] border border-[var(--border)] bg-[var(--surface-2)]/60 p-4"
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${activeStyle.from}, ${activeStyle.to})`,
              }}
            >
              <activeStyle.icon size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold leading-tight">{activeGroup.ar}</h2>
              <p className="text-xs font-medium text-[var(--dim)]">
                {activeTools.length} {activeTools.length === 1 ? "أداة" : "أدوات"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenSection(null)}
              aria-label="إغلاق القسم"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--dim)] shadow-sm"
            >
              <X size={17} />
            </button>
          </div>
          <div className="mt-3.5 grid grid-cols-2 gap-3 max-[380px]:grid-cols-1 sm:grid-cols-3">
            {activeTools.map((tool, i) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                index={i}
                showFr={showFr}
                onOpen={() => actions.openTool(tool.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
