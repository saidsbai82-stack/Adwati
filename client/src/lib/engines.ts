// Conversion engines — everything runs locally in the browser.

import { PDFDocument, degrees } from "pdf-lib";
import { openPdf, type PdfDocProxy } from "./pdfjs";
import { docxToHtml as readDocxHtml, docxToText as readDocxText } from "./docxread";
import * as XLSX from "xlsx";
import { createZip, ZipArchive, type ZipEntryInput } from "./zip";
import html2canvas from "html2canvas";
import {
  baseName,
  canvasToBlob,
  escapeHtml,
  extOf,
  hasArabic,
  kindOf,
  loadImage,
  textToHtml,
  type NamedBlob,
} from "./util";
import { blocksToDocx, textToBlocks, type Block } from "./docxgen";
import { sanitizeHtml } from "./sanitize";

export type Progress = (done: number, total: number) => void;

const A4 = { w: 595.28, h: 841.89 };

// ---------------------------------------------------------------- PDF read

export type PdfDoc = PdfDocProxy;

export async function loadPdf(blob: Blob): Promise<PdfDoc> {
  return openPdf(blob);
}

export async function renderPdfPage(
  pdf: PdfDoc,
  pageNum: number,
  scale: number,
): Promise<HTMLCanvasElement> {
  const page = await pdf.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas;
}

export async function extractPdfText(blob: Blob): Promise<{ pages: string[]; text: string }> {
  const pdf = await loadPdf(blob);
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const lines: { y: number; parts: { x: number; str: string }[] }[] = [];
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const x = item.transform[4] ?? 0;
      const y = Math.round(item.transform[5] ?? 0);
      const line = lines.find((l) => Math.abs(l.y - y) <= 2);
      if (line) line.parts.push({ x, str: item.str });
      else lines.push({ y, parts: [{ x, str: item.str }] });
    }
    lines.sort((a, b) => b.y - a.y);
    const pageText = lines
      .map((l) =>
        l.parts
          .sort((a, b) => a.x - b.x)
          .map((p) => p.str)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim(),
      )
      .filter(Boolean)
      .join("\n");
    pages.push(pageText);
  }
  return { pages, text: pages.join("\n\n") };
}

export async function pdfToImages(
  blob: Blob,
  format: "jpg" | "png",
  scale: number,
  onProgress?: Progress,
): Promise<NamedBlob[]> {
  const pdf = await loadPdf(blob);
  const out: NamedBlob[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const canvas = await renderPdfPage(pdf, i, scale);
    const img = await canvasToBlob(canvas, format === "jpg" ? "image/jpeg" : "image/png", 0.92);
    out.push({ name: `page-${String(i).padStart(2, "0")}.${format}`, blob: img });
    onProgress?.(i, pdf.numPages);
  }
  return out;
}

export async function pdfToDocx(blob: Blob): Promise<Blob> {
  const { pages } = await extractPdfText(blob);
  const blocks: Block[] = [];
  pages.forEach((pageText, idx) => {
    if (idx > 0) blocks.push({ type: "pagebreak" });
    if (pageText.trim()) blocks.push(...textToBlocks(pageText));
    else
      blocks.push({
        type: "p",
        runs: [{ text: "(صفحة بدون نص قابل للاستخراج — قد تكون صورة ممسوحة)", italic: true }],
      });
  });
  return blocksToDocx(blocks);
}

// ------------------------------------------------------------- PDF writing

async function imageToJpegBytes(
  blob: Blob,
  maxDim = 2200,
  quality = 0.9,
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const img = await loadImage(blob);
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const jpg = await canvasToBlob(canvas, "image/jpeg", quality);
  return {
    bytes: new Uint8Array(await jpg.arrayBuffer()),
    width: canvas.width,
    height: canvas.height,
  };
}

export async function imagesToPdf(
  blobs: Blob[],
  opts: { fitPage: boolean; margin: number } = { fitPage: false, margin: 24 },
  onProgress?: Progress,
): Promise<Blob> {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < blobs.length; i++) {
    const blob = blobs[i];
    if (!blob) continue;
    const { bytes, width, height } = await imageToJpegBytes(blob);
    const embedded = await pdf.embedJpg(bytes);
    if (opts.fitPage) {
      const page = pdf.addPage([width * 0.75, height * 0.75]);
      page.drawImage(embedded, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    } else {
      const landscape = width > height;
      const page = pdf.addPage(landscape ? [A4.h, A4.w] : [A4.w, A4.h]);
      const availW = page.getWidth() - opts.margin * 2;
      const availH = page.getHeight() - opts.margin * 2;
      const s = Math.min(availW / width, availH / height);
      const w = width * s;
      const h = height * s;
      page.drawImage(embedded, {
        x: (page.getWidth() - w) / 2,
        y: (page.getHeight() - h) / 2,
        width: w,
        height: h,
      });
    }
    onProgress?.(i + 1, blobs.length);
  }
  const bytes = await pdf.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

/** Render HTML (Arabic-safe, browser shaping) into an A4 PDF. */
export async function htmlToPdf(
  html: string,
  opts: { landscape?: boolean; rtl?: boolean } = {},
): Promise<Blob> {
  const landscape = opts.landscape ?? false;
  const pageWpx = landscape ? 1123 : 794;
  const container = document.createElement("div");
  container.style.cssText = [
    "position:fixed",
    "left:-10000px",
    "top:0",
    `width:${pageWpx}px`,
    "background:#ffffff",
    "color:#141824",
    "padding:48px 52px",
    "box-sizing:border-box",
    'font-family:"Segoe UI",Tahoma,"Noto Sans Arabic",sans-serif',
  ].join(";");
  container.dir = opts.rtl ?? hasArabic(html) ? "rtl" : "ltr";
  container.className = "doc-body";
  container.innerHTML = sanitizeHtml(html);
  document.body.appendChild(container);
  try {
    // Wait for any images to decode before capture.
    await Promise.all(
      Array.from(container.querySelectorAll("img")).map((img) =>
        img.complete ? Promise.resolve() : img.decode().catch(() => undefined),
      ),
    );
    const canvas = await html2canvas(container, {
      scale: 2,
      backgroundColor: "#ffffff",
      logging: false,
      useCORS: true,
    });
    const pdf = await PDFDocument.create();
    const pagePt = landscape ? { w: A4.h, h: A4.w } : A4;
    const sliceH = Math.floor((canvas.width * pagePt.h) / pagePt.w);
    for (let y = 0; y < canvas.height; y += sliceH) {
      const h = Math.min(sliceH, canvas.height - y);
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = h;
      const ctx = slice.getContext("2d");
      if (!ctx) throw new Error("canvas unavailable");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      const jpg = await canvasToBlob(slice, "image/jpeg", 0.92);
      const embedded = await pdf.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
      const page = pdf.addPage([pagePt.w, pagePt.h]);
      const drawH = (h / canvas.width) * pagePt.w;
      page.drawImage(embedded, { x: 0, y: pagePt.h - drawH, width: pagePt.w, height: drawH });
    }
    if (pdf.getPageCount() === 0) pdf.addPage([pagePt.w, pagePt.h]);
    const bytes = await pdf.save();
    return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
  } finally {
    container.remove();
  }
}

// ------------------------------------------------------------------- Word

export async function docxToHtml(blob: Blob): Promise<string> {
  return readDocxHtml(blob);
}

export async function docxToText(blob: Blob): Promise<string> {
  return readDocxText(blob);
}

export function wrapHtmlDocument(title: string, bodyHtml: string): string {
  const rtl = hasArabic(bodyHtml);
  return `<!doctype html>
<html lang="${rtl ? "ar" : "fr"}" dir="${rtl ? "rtl" : "ltr"}">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>${escapeHtml(title)}</title>
<style>body{font-family:"Segoe UI",Tahoma,sans-serif;line-height:1.9;max-width:800px;margin:24px auto;padding:0 20px;color:#141824}table{border-collapse:collapse}td,th{border:1px solid #b9c0d4;padding:6px 9px}img{max-width:100%}</style>
</head><body>${bodyHtml}</body></html>`;
}

// ------------------------------------------------------------------ Excel

export interface SheetData {
  name: string;
  html: string;
  csv: string;
  rows: string[][];
  colCount: number;
}

export async function readWorkbook(blob: Blob): Promise<SheetData[]> {
  const data = new Uint8Array(await blob.arrayBuffer());
  const wb = XLSX.read(data, { type: "array" });
  return wb.SheetNames.map((name) => {
    const sheet = wb.Sheets[name];
    if (!sheet) return { name, html: "", csv: "", rows: [], colCount: 0 };
    const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      defval: "",
      raw: false,
    }) as string[][];
    return {
      name,
      html: XLSX.utils.sheet_to_html(sheet),
      csv: XLSX.utils.sheet_to_csv(sheet),
      rows,
      colCount: Math.max(0, ...rows.map((r) => r.length)),
    };
  });
}

export async function csvToXlsx(blob: Blob): Promise<Blob> {
  const text = await blob.text();
  const wb = XLSX.read(text, { type: "string" });
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export async function workbookToPdf(blob: Blob): Promise<Blob> {
  const sheets = await readWorkbook(blob);
  const landscape = sheets.some((s) => s.colCount > 6);
  const html = sheets
    .map(
      (s) =>
        `<h2>${escapeHtml(s.name)}</h2><div style="overflow:hidden">${s.html.replace(
          "<table",
          '<table style="font-size:13px;width:100%"',
        )}</div>`,
    )
    .join('<div style="page-break-after:always"></div>');
  return htmlToPdf(html, { landscape, rtl: hasArabic(html) });
}

// ------------------------------------------------------------- PowerPoint

export interface SlideData {
  title: string;
  paragraphs: string[];
  images: string[]; // data URLs
}

export async function readPptx(blob: Blob): Promise<SlideData[]> {
  const zip = await ZipArchive.load(blob);
  const slidePaths = zip.names()
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)/)?.[1] ?? "0", 10);
      const nb = parseInt(b.match(/slide(\d+)/)?.[1] ?? "0", 10);
      return na - nb;
    });
  const parser = new DOMParser();
  const slides: SlideData[] = [];

  for (const path of slidePaths) {
    const xmlText = await zip.file(path)?.text();
    if (!xmlText) continue;
    const doc = parser.parseFromString(xmlText, "application/xml");

    // Relationships for images
    const relPath = path.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels";
    const relMap = new Map<string, string>();
    const relText = await zip.file(relPath)?.text();
    if (relText) {
      const relDoc = parser.parseFromString(relText, "application/xml");
      relDoc.querySelectorAll("Relationship").forEach((rel) => {
        const id = rel.getAttribute("Id");
        const target = rel.getAttribute("Target");
        if (id && target) relMap.set(id, target.replace(/^\.\.\//, "ppt/"));
      });
    }

    interface Shape {
      y: number;
      x: number;
      paragraphs: string[];
      image?: string;
    }
    const shapes: Shape[] = [];
    const shapeEls = doc.getElementsByTagName("p:sp");
    for (let i = 0; i < shapeEls.length; i++) {
      const sp = shapeEls[i];
      if (!sp) continue;
      const off = sp.getElementsByTagName("a:off")[0];
      const paras: string[] = [];
      const pEls = sp.getElementsByTagName("a:p");
      for (let j = 0; j < pEls.length; j++) {
        const p = pEls[j];
        if (!p) continue;
        const texts: string[] = [];
        const tEls = p.getElementsByTagName("a:t");
        for (let k = 0; k < tEls.length; k++) texts.push(tEls[k]?.textContent ?? "");
        const line = texts.join("").trim();
        if (line) paras.push(line);
      }
      if (paras.length) {
        shapes.push({
          x: parseInt(off?.getAttribute("x") ?? "0", 10),
          y: parseInt(off?.getAttribute("y") ?? "0", 10),
          paragraphs: paras,
        });
      }
    }
    const picEls = doc.getElementsByTagName("p:pic");
    for (let i = 0; i < picEls.length; i++) {
      const pic = picEls[i];
      if (!pic) continue;
      const blip = pic.getElementsByTagName("a:blip")[0];
      const embed =
        blip?.getAttribute("r:embed") ??
        blip?.getAttributeNS(
          "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
          "embed",
        );
      const target = embed ? relMap.get(embed) : undefined;
      if (!target) continue;
      const file = zip.file(target);
      if (!file) continue;
      const ext = extOf(target);
      const mime = ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : "image/jpeg";
      const base64 = await file.base64();
      const off = pic.getElementsByTagName("a:off")[0];
      shapes.push({
        x: parseInt(off?.getAttribute("x") ?? "0", 10),
        y: parseInt(off?.getAttribute("y") ?? "0", 10),
        paragraphs: [],
        image: `data:${mime};base64,${base64}`,
      });
    }

    shapes.sort((a, b) => a.y - b.y || a.x - b.x);
    const paragraphs = shapes.flatMap((s) => s.paragraphs);
    const images = shapes.map((s) => s.image).filter((v): v is string => !!v);
    slides.push({
      title: paragraphs[0] ?? `شريحة ${slides.length + 1}`,
      paragraphs,
      images,
    });
  }
  return slides;
}

export function slidesToHtml(slides: SlideData[]): string {
  return slides
    .map((slide, i) => {
      const [first, ...rest] = slide.paragraphs;
      const title = first ? `<h2>${escapeHtml(first)}</h2>` : `<h2>شريحة ${i + 1}</h2>`;
      const body = rest.map((p) => `<p>${escapeHtml(p)}</p>`).join("");
      const imgs = slide.images
        .map((src) => `<p style="text-align:center"><img src="${src}" style="max-width:90%"/></p>`)
        .join("");
      return `<div>${title}${body}${imgs}</div>`;
    })
    .join('<hr style="border:none;border-top:2px solid #d5dae8;margin:28px 0"/>');
}

// ------------------------------------------------------- merge / page ops

export async function fileToPdfBlob(file: NamedBlob): Promise<Blob> {
  const kind = kindOf(file.name, file.blob.type);
  switch (kind) {
    case "pdf":
      return file.blob;
    case "image":
      return imagesToPdf([file.blob], { fitPage: false, margin: 24 });
    case "word":
      return htmlToPdf(await docxToHtml(file.blob));
    case "excel":
    case "csv":
      return kind === "excel"
        ? workbookToPdf(file.blob)
        : htmlToPdf(textToHtml(await file.blob.text()));
    case "ppt":
      return htmlToPdf(slidesToHtml(await readPptx(file.blob)), { landscape: true });
    case "text":
    case "html": {
      const text = await file.blob.text();
      return htmlToPdf(kind === "html" ? text : textToHtml(text));
    }
    default:
      throw new Error(`صيغة غير مدعومة للدمج: ${file.name}`);
  }
}

export async function mergeToPdf(files: NamedBlob[], onProgress?: Progress): Promise<Blob> {
  const out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (!file) continue;
    const pdfBlob = await fileToPdfBlob(file);
    const src = await PDFDocument.load(await pdfBlob.arrayBuffer(), { ignoreEncryption: true });
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
    onProgress?.(i + 1, files.length);
  }
  const bytes = await out.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

export interface PageOp {
  index: number; // original 0-based page index
  rotation: number; // extra degrees 0/90/180/270
}

export async function rebuildPdf(blob: Blob, ops: PageOp[]): Promise<Blob> {
  const src = await PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    src,
    ops.map((o) => o.index),
  );
  copied.forEach((page, i) => {
    const op = ops[i];
    if (op && op.rotation % 360 !== 0) {
      page.setRotation(degrees((page.getRotation().angle + op.rotation) % 360));
    }
    out.addPage(page);
  });
  const bytes = await out.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

/** Replace some PDF pages with flattened annotated images, keep the rest as-is. */
export async function replacePdfPages(
  blob: Blob,
  replacements: Map<number, Blob>,
): Promise<Blob> {
  const src = await PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const total = src.getPageCount();
  for (let i = 0; i < total; i++) {
    const replacement = replacements.get(i);
    if (replacement) {
      const { bytes, width, height } = await imageToJpegBytes(replacement, 2400, 0.92);
      const embedded = await out.embedJpg(bytes);
      const orig = src.getPage(i);
      const { width: pw, height: ph } = orig.getSize();
      const page = out.addPage([pw, ph]);
      page.drawImage(embedded, { x: 0, y: 0, width: pw, height: ph });
      void width;
      void height;
    } else {
      const [copied] = await out.copyPages(src, [i]);
      if (copied) out.addPage(copied);
    }
  }
  const bytes = await out.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

// ------------------------------------------------------------------ images

export type ImageFormat = "jpg" | "png" | "webp" | "bmp";

export async function convertImage(
  blob: Blob,
  format: ImageFormat,
  quality: number,
  maxDim: number,
): Promise<Blob> {
  const img = await loadImage(blob);
  const scale = maxDim > 0 ? Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight)) : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  if (format === "jpg" || format === "bmp") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  if (format === "bmp") return canvasToBmp(canvas);
  const mime = format === "jpg" ? "image/jpeg" : format === "png" ? "image/png" : "image/webp";
  return canvasToBlob(canvas, mime, quality);
}

function canvasToBmp(canvas: HTMLCanvasElement): Blob {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelSize = rowSize * height;
  const fileSize = 54 + pixelSize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);
  view.setUint8(0, 0x42); // B
  view.setUint8(1, 0x4d); // M
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelSize, true);
  const bytes = new Uint8Array(buffer);
  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const s = srcRow + x * 4;
      const d = dstRow + x * 3;
      bytes[d] = imageData.data[s + 2] ?? 0;
      bytes[d + 1] = imageData.data[s + 1] ?? 0;
      bytes[d + 2] = imageData.data[s] ?? 0;
    }
  }
  return new Blob([buffer], { type: "image/bmp" });
}

/** Document-scan cleanup filters applied in place on a canvas copy. */
export function applyScanFilter(source: HTMLCanvasElement, mode: "color" | "doc" | "bw"): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.drawImage(source, 0, 0);
  if (mode === "color") return canvas;
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] ?? 0;
    const g = d[i + 1] ?? 0;
    const b = d[i + 2] ?? 0;
    let gray = 0.299 * r + 0.587 * g + 0.114 * b;
    if (mode === "doc") {
      // Brighten paper, deepen ink (soft contrast stretch).
      gray = Math.max(0, Math.min(255, (gray - 40) * 1.35));
      d[i] = d[i + 1] = d[i + 2] = gray;
    } else {
      const v = gray > 165 ? 255 : 0;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

export function rotateCanvas(source: HTMLCanvasElement, degreesTurn: number): HTMLCanvasElement {
  const turns = ((degreesTurn % 360) + 360) % 360;
  if (turns === 0) return source;
  const canvas = document.createElement("canvas");
  const swap = turns === 90 || turns === 270;
  canvas.width = swap ? source.height : source.width;
  canvas.height = swap ? source.width : source.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((turns * Math.PI) / 180);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

export async function zipResults(results: NamedBlob[], zipName: string): Promise<NamedBlob> {
  const entries: ZipEntryInput[] = [];
  const used = new Map<string, number>();
  for (const r of results) {
    let name = r.name;
    const count = used.get(name) ?? 0;
    if (count > 0) name = `${baseName(name)} (${count + 1}).${extOf(name)}`;
    used.set(r.name, count + 1);
    entries.push({ name, data: r.blob });
  }
  const blob = await createZip(entries);
  return { name: zipName, blob };
}

/** Page count of a PDF without rendering it. */
export async function pdfPageCount(blob: Blob): Promise<number> {
  const doc = await PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true });
  return doc.getPageCount();
}

export type PdfCompressLevel = "quality" | "balanced" | "max";

/**
 * Compress a PDF by re-rendering pages as JPEG at a lower resolution.
 * Great for scanned/photo PDFs; text becomes part of the image.
 */
export async function compressPdf(
  blob: Blob,
  level: PdfCompressLevel,
  onProgress?: Progress,
): Promise<Blob> {
  const settings: Record<PdfCompressLevel, { scale: number; quality: number }> = {
    quality: { scale: 2, quality: 0.85 },
    balanced: { scale: 1.5, quality: 0.72 },
    max: { scale: 1.05, quality: 0.55 },
  };
  const { scale, quality } = settings[level];
  const pdf = await loadPdf(blob);
  const pages: Blob[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const canvas = await renderPdfPage(pdf, i, scale);
    pages.push(await canvasToBlob(canvas, "image/jpeg", quality));
    onProgress?.(i, pdf.numPages);
  }
  return imagesToPdf(pages, { fitPage: true, margin: 0 });
}
