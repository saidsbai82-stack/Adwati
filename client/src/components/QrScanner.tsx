// قارئ رمز QR — live camera scanning + decode from image, result card with
// open/copy/share, and an on-device history.

import {
  Camera,
  Copy,
  ExternalLink,
  Flashlight,
  History,
  Image as ImageIcon,
  QrCode,
  Share2,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clearQrHistory, logQr, qrHistory, type QrEntry } from "../lib/prefs";
import { decodeQrCanvas, decodeQrImage } from "../lib/qr";
import { relativeDate } from "../lib/util";
import { ErrorNote, ScreenHeader, type AppActions } from "./ui";

const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

export function QrScanner({ actions }: { actions: AppActions }) {
  const [result, setResult] = useState("");
  const [history, setHistory] = useState<QrEntry[]>(() => qrHistory());
  const [cameraOn, setCameraOn] = useState(false);
  const [error, setError] = useState("");
  const [torch, setTorch] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const resultRef = useRef("");

  const stopCamera = () => {
    if (scanTimer.current) clearInterval(scanTimer.current);
    scanTimer.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
    setTorch(false);
  };

  useEffect(() => stopCamera, []);

  const accept = (text: string) => {
    if (!text || text === resultRef.current) return;
    resultRef.current = text;
    setResult(text);
    logQr(text);
    setHistory(qrHistory());
    if (navigator.vibrate) navigator.vibrate(80);
  };

  const startCamera = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
      const canvas = document.createElement("canvas");
      scanTimer.current = setInterval(() => {
        const video = videoRef.current;
        if (!video || video.videoWidth === 0) return;
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        void decodeQrCanvas(canvas)
          .then((text) => {
            if (text) accept(text);
          })
          .catch(() => undefined);
      }, 450);
    } catch {
      setError("تعذّر فتح الكاميرا هنا. اختر صورة فيها رمز QR من المعرض بدلًا من ذلك.");
    }
  };

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({
        advanced: [{ torch: !torch } as MediaTrackConstraintSet],
      });
      setTorch(!torch);
    } catch {
      actions.notify("الفلاش غير متاح على هذه الكاميرا");
    }
  };

  const fromImage = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    try {
      const text = await decodeQrImage(file);
      if (text) {
        resultRef.current = "";
        accept(text);
      } else {
        setError("لم يتم العثور على رمز QR في هذه الصورة. جرّب صورة أوضح.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّرت قراءة الصورة.");
    }
  };

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text: result });
        return;
      }
      throw new Error("no share");
    } catch {
      await navigator.clipboard.writeText(result).catch(() => undefined);
      actions.notify("تم نسخ النص للمشاركة");
    }
  };

  const corner = "absolute h-12 w-12 border-[5px] border-[#a78bfa] drop-shadow-[0_0_10px_rgba(167,139,250,0.9)]";

  return (
    <div className="pb-10">
      <ScreenHeader
        dark
        title="قارئ رمز QR"
        subtitle="Lecteur de code QR"
        onBack={actions.goBack}
        right={
          <>
            <button
              type="button"
              aria-label="تشغيل أو إطفاء الفلاش"
              aria-pressed={torch}
              onClick={toggleTorch}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95 ${torch ? "bg-amber-400 text-black" : "bg-white/15 text-white"}`}
            >
              <Flashlight size={19} />
            </button>
            <button
              type="button"
              aria-label="اختر صورة فيها رمز QR"
              onClick={() => imageInput.current?.click()}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white transition active:scale-95"
            >
              <ImageIcon size={21} />
            </button>
          </>
        }
      />
      <main className="mx-auto max-w-[560px] px-4 pt-4">
        <section
          aria-label="إطار مسح QR"
          className="relative overflow-hidden rounded-[16px] bg-[#14101f] shadow-md"
        >
          <div className="relative aspect-square max-h-[520px] w-full">
            {cameraOn ? (
              <video
                ref={videoRef}
                playsInline
                muted
                aria-label="معاينة الكاميرا"
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-white">
                <QrCode size={56} className="text-[#a78bfa]" />
                <p className="leading-relaxed text-white/80">
                  ضع رمز QR داخل الإطار للمسح الضوئي، أو اختر صورة من المعرض.
                </p>
              </div>
            )}
            <div aria-hidden className="pointer-events-none absolute inset-[16%]">
              <span className={`${corner} start-0 top-0 rounded-tl-[24px] border-b-0 border-e-0`} />
              <span className={`${corner} end-0 top-0 rounded-tr-[24px] border-b-0 border-s-0`} />
              <span className={`${corner} bottom-0 start-0 rounded-bl-[24px] border-e-0 border-t-0`} />
              <span className={`${corner} bottom-0 end-0 rounded-br-[24px] border-s-0 border-t-0`} />
              {cameraOn && (
                <span className="absolute inset-x-2 top-1/2 h-[3px] -translate-y-1/2 rounded bg-[#a78bfa] shadow-[0_0_18px_#a78bfa]" />
              )}
            </div>
            {cameraOn && (
              <button
                type="button"
                onClick={toggleTorch}
                aria-label="تشغيل أو إطفاء الفلاش"
                aria-pressed={torch}
                className={`absolute end-3 top-3 flex h-11 w-11 items-center justify-center rounded-full shadow ${
                  torch ? "bg-amber-400 text-black" : "bg-black/55 text-white"
                }`}
              >
                <Flashlight size={20} />
              </button>
            )}
          </div>
          <div className="flex gap-3 bg-[#171321] p-3">
            {cameraOn ? (
              <button
                type="button"
                onClick={stopCamera}
                className="flex-1 rounded-full bg-white/15 py-3 font-extrabold text-white transition active:scale-[0.98]"
              >
                إيقاف الكاميرا
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="flex flex-1 items-center justify-center gap-2 rounded-full py-3 font-extrabold text-white shadow-md transition active:scale-[0.98]"
                style={{ background: "var(--grad)" }}
              >
                <Camera size={20} />
                مسح بالكاميرا
              </button>
            )}
            <button
              type="button"
              onClick={() => imageInput.current?.click()}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-white/15 py-3 font-extrabold text-white transition active:scale-[0.98]"
            >
              <ImageIcon size={20} />
              من صورة
            </button>
            <input
              ref={imageInput}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="اختر صورة فيها رمز QR"
              onChange={(e) => {
                void fromImage(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        </section>

        <ErrorNote message={error} />

        {result && (
          <section
            aria-label="نتيجة المسح"
            className="rise-in mt-4 rounded-[22px] border border-[var(--border)] bg-[#f4f4f8] p-4 shadow-sm dark:bg-[var(--surface)]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-2)] text-[var(--accent)]">
                <QrCode size={22} />
              </span>
              <div>
                <h2 className="font-extrabold">تم اكتشاف رمز QR</h2>
                <p className="text-sm text-[var(--dim)]">أدواتي - مسح سريع</p>
              </div>
            </div>
            <p
              dir="auto"
              className="mt-3 break-all rounded-2xl bg-[var(--surface-2)]/60 px-4 py-3 font-semibold"
            >
              {result}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {isUrl(result) && (
                <a
                  href={result.trim()}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 rounded-full px-5 py-2.5 font-extrabold text-white shadow-md transition active:scale-95"
                  style={{ background: "var(--grad)" }}
                >
                  <ExternalLink size={17} />
                  فتح الرابط
                </a>
              )}
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(result).catch(() => undefined);
                  actions.notify("تم نسخ النص");
                }}
                className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 font-extrabold shadow-sm transition active:scale-95"
              >
                <Copy size={17} />
                نسخ
              </button>
              <button
                type="button"
                onClick={share}
                className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 font-extrabold shadow-sm transition active:scale-95"
              >
                <Share2 size={17} />
                مشاركة
              </button>
            </div>
          </section>
        )}

        <section aria-label="سجل المسح" className="mt-7">
          <div className="flex items-center gap-2">
            <History size={19} className="text-[var(--dim)]" />
            <h2 className="flex-1 text-[19px] font-extrabold">السجل</h2>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearQrHistory();
                  setHistory([]);
                  actions.notify("تم مسح سجل QR");
                }}
                className="flex items-center gap-1.5 text-sm font-bold text-red-600"
              >
                <Trash2 size={15} />
                مسح السجل
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className="mt-3 rounded-[20px] bg-[var(--surface)] px-4 py-6 text-center text-[var(--dim)] shadow-sm">
              لا رموز ممسوحة بعد. ستظهر هنا بعد أول مسح.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {history.map((h) => (
                <li key={`${h.text}-${h.at}`}>
                  <button
                    type="button"
                    aria-label={`عرض ${h.text}`}
                    onClick={() => {
                      resultRef.current = h.text;
                      setResult(h.text);
                    }}
                    className="w-full rounded-2xl bg-[var(--surface)] p-3.5 text-start shadow-sm transition active:scale-[0.99]"
                  >
                    <span className="block truncate font-semibold" dir="auto">
                      {h.text}
                    </span>
                    <span className="block text-xs text-[var(--dim)]">{relativeDate(h.at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
