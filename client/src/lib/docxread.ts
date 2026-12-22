// DOCX reader built on the local ZIP reader + DOMParser (a .docx is a zip of XML).
// Converts Word documents to HTML / plain text locally, preserving
// headings, bold/italic/underline, colors, alignment, lists, tables,
// hyperlinks and embedded images. Arabic RTL paragraphs are detected.

import { ZipArchive } from "./zip";
import { escapeHtml, extOf, hasArabic } from "./util";

const NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function children(el: Element, tag: string): Element[] {
  return Array.from(el.getElementsByTagName(tag));
}
function child(el: Element, tag: string): Element | undefined {
  // Direct children only.
  for (const c of Array.from(el.children)) {
    if (c.tagName === tag) return c;
  }
  return undefined;
}
function attr(el: Element | undefined, name: string): string | undefined {
  return el?.getAttribute(name) ?? undefined;
}
function val(el: Element | undefined): string | undefined {
  return attr(el, "w:val");
}

interface DocxParts {
  zip: ZipArchive;
  rels: Map<string, { target: string; type: string }>;
  styleNames: Map<string, string>;
  listFormats: Map<string, string>; // numId -> "bullet" | "decimal" | ...
  imageCache: Map<string, string>;
}

async function loadParts(blob: Blob): Promise<{ parts: DocxParts; body: Element }> {
  const zip = await ZipArchive.load(blob);
  const parser = new DOMParser();
  const docFile = zip.file("word/document.xml");
  if (!docFile) throw new Error("ملف Word غير صالح");
  const doc = parser.parseFromString(await docFile.text(), "application/xml");
  const body = doc.getElementsByTagName("w:body")[0];
  if (!body) throw new Error("ملف Word غير صالح");

  const rels = new Map<string, { target: string; type: string }>();
  const relFile = zip.file("word/_rels/document.xml.rels");
  if (relFile) {
    const relDoc = parser.parseFromString(await relFile.text(), "application/xml");
    Array.from(relDoc.getElementsByTagName("Relationship")).forEach((rel) => {
      const id = rel.getAttribute("Id");
      const target = rel.getAttribute("Target");
      const type = rel.getAttribute("Type") ?? "";
      if (id && target) rels.set(id, { target, type });
    });
  }

  const styleNames = new Map<string, string>();
  const stylesFile = zip.file("word/styles.xml");
  if (stylesFile) {
    const stylesDoc = parser.parseFromString(await stylesFile.text(), "application/xml");
    Array.from(stylesDoc.getElementsByTagName("w:style")).forEach((style) => {
      const id = style.getAttribute("w:styleId");
      const name = val(child(style, "w:name"));
      if (id && name) styleNames.set(id, name);
    });
  }

  const listFormats = new Map<string, string>();
  const numberingFile = zip.file("word/numbering.xml");
  if (numberingFile) {
    const numDoc = parser.parseFromString(await numberingFile.text(), "application/xml");
    const abstractFormats = new Map<string, string>();
    Array.from(numDoc.getElementsByTagName("w:abstractNum")).forEach((abs) => {
      const id = abs.getAttribute("w:abstractNumId");
      const lvl = child(abs, "w:lvl");
      const fmt = val(lvl ? child(lvl, "w:numFmt") : undefined);
      if (id && fmt) abstractFormats.set(id, fmt);
    });
    Array.from(numDoc.getElementsByTagName("w:num")).forEach((num) => {
      const id = num.getAttribute("w:numId");
      const absId = val(child(num, "w:abstractNumId"));
      if (id && absId) listFormats.set(id, abstractFormats.get(absId) ?? "bullet");
    });
  }

  return { parts: { zip, rels, styleNames, listFormats, imageCache: new Map() }, body };
}

async function imageDataUrl(parts: DocxParts, relId: string): Promise<string | null> {
  const cached = parts.imageCache.get(relId);
  if (cached) return cached;
  const rel = parts.rels.get(relId);
  if (!rel) return null;
  const path = rel.target.startsWith("word/")
    ? rel.target
    : `word/${rel.target.replace(/^\//, "")}`;
  const file = parts.zip.file(path) ?? parts.zip.file(rel.target);
  if (!file) return null;
  const ext = extOf(path);
  const mime =
    ext === "png" ? "image/png" : ext === "gif" ? "image/gif" : ext === "bmp" ? "image/bmp" : "image/jpeg";
  const url = `data:${mime};base64,${await file.base64()}`;
  parts.imageCache.set(relId, url);
  return url;
}

async function runToHtml(parts: DocxParts, run: Element): Promise<string> {
  const rPr = child(run, "w:rPr");
  const bold = !!rPr && !!child(rPr, "w:b") && val(child(rPr, "w:b")) !== "false";
  const italic = !!rPr && !!child(rPr, "w:i") && val(child(rPr, "w:i")) !== "false";
  const underline = !!rPr && !!child(rPr, "w:u") && val(child(rPr, "w:u")) !== "none";
  const color = rPr ? val(child(rPr, "w:color")) : undefined;
  const szRaw = rPr ? val(child(rPr, "w:sz")) : undefined;
  const fontPx = szRaw ? Math.round((parseInt(szRaw, 10) / 2) * (96 / 72)) : undefined;

  let inner = "";
  for (const node of Array.from(run.children)) {
    if (node.tagName === "w:t") inner += escapeHtml(node.textContent ?? "");
    else if (node.tagName === "w:tab") inner += "&emsp;";
    else if (node.tagName === "w:br" || node.tagName === "w:cr") inner += "<br/>";
    else if (node.tagName === "w:drawing" || node.tagName === "w:pict") {
      const blips = children(node, "a:blip");
      for (const blip of blips) {
        const embed = blip.getAttributeNS(NS_R, "embed") ?? blip.getAttribute("r:embed");
        if (embed) {
          const url = await imageDataUrl(parts, embed);
          if (url) inner += `<img src="${url}" alt=""/>`;
        }
      }
    }
  }
  if (!inner) return "";
  const styles: string[] = [];
  if (color && color !== "auto") styles.push(`color:#${color}`);
  if (fontPx && fontPx !== 16) styles.push(`font-size:${fontPx}px`);
  let html = inner;
  if (styles.length) html = `<span style="${styles.join(";")}">${html}</span>`;
  if (underline) html = `<u>${html}</u>`;
  if (italic) html = `<em>${html}</em>`;
  if (bold) html = `<strong>${html}</strong>`;
  return html;
}

async function inlineToHtml(parts: DocxParts, para: Element): Promise<string> {
  let html = "";
  for (const node of Array.from(para.children)) {
    if (node.tagName === "w:r") {
      html += await runToHtml(parts, node);
    } else if (node.tagName === "w:hyperlink") {
      const relId = node.getAttributeNS(NS_R, "id") ?? node.getAttribute("r:id");
      const target = relId ? parts.rels.get(relId)?.target : undefined;
      let linkInner = "";
      for (const r of children(node, "w:r")) linkInner += await runToHtml(parts, r);
      html += target
        ? `<a href="${escapeHtml(target)}" target="_blank" rel="noreferrer">${linkInner}</a>`
        : linkInner;
    } else if (node.tagName === "w:smartTag" || node.tagName === "w:sdt") {
      const content = node.tagName === "w:sdt" ? child(node, "w:sdtContent") : node;
      if (content) html += await inlineToHtml(parts, content);
    }
  }
  return html;
}

interface ParaInfo {
  html: string;
  tag: string;
  list?: "ul" | "ol";
  align?: string;
  rtl: boolean;
}

async function paragraphInfo(parts: DocxParts, para: Element): Promise<ParaInfo> {
  const pPr = child(para, "w:pPr");
  const styleId = pPr ? val(child(pPr, "w:pStyle")) : undefined;
  const styleName = (styleId ? parts.styleNames.get(styleId) : undefined) ?? styleId ?? "";
  const jc = pPr ? val(child(pPr, "w:jc")) : undefined;
  const align =
    jc === "center" ? "center" : jc === "right" || jc === "end" ? "right" : jc === "both" ? "justify" : jc === "left" || jc === "start" ? "left" : undefined;

  let list: "ul" | "ol" | undefined;
  const numPr = pPr ? child(pPr, "w:numPr") : undefined;
  if (numPr) {
    const numId = val(child(numPr, "w:numId"));
    const fmt = numId ? parts.listFormats.get(numId) : undefined;
    list = fmt && fmt !== "bullet" ? "ol" : "ul";
  }

  const html = await inlineToHtml(parts, para);
  const text = para.textContent ?? "";
  const rtl = hasArabic(text) || !!(pPr && child(pPr, "w:bidi"));

  let tag = "p";
  const lower = styleName.toLowerCase();
  if (lower === "title") tag = "h1";
  else if (/^heading\s*1$/.test(lower) || lower === "titre 1") tag = "h1";
  else if (/^heading\s*2$/.test(lower) || lower === "titre 2") tag = "h2";
  else if (/^heading\s*[3-6]$/.test(lower)) tag = "h3";
  else if (lower.includes("quote")) tag = "blockquote";

  return { html, tag, list, align, rtl };
}

async function tableToHtml(parts: DocxParts, tbl: Element): Promise<string> {
  const rows: string[] = [];
  for (const tr of children(tbl, "w:tr")) {
    const cells: string[] = [];
    for (const tc of children(tr, "w:tc")) {
      const paras: string[] = [];
      for (const p of children(tc, "w:p")) {
        const info = await paragraphInfo(parts, p);
        if (info.html.trim()) paras.push(info.html);
      }
      cells.push(`<td>${paras.join("<br/>")}</td>`);
    }
    if (cells.length) rows.push(`<tr>${cells.join("")}</tr>`);
  }
  return rows.length ? `<table>${rows.join("")}</table>` : "";
}

export async function docxToHtml(blob: Blob): Promise<string> {
  const { parts, body } = await loadParts(blob);
  const out: string[] = [];
  let openList: "ul" | "ol" | null = null;
  const closeList = () => {
    if (openList) {
      out.push(`</${openList}>`);
      openList = null;
    }
  };

  for (const node of Array.from(body.children)) {
    if (node.tagName === "w:p") {
      const info = await paragraphInfo(parts, node);
      if (info.list) {
        if (openList !== info.list) {
          closeList();
          out.push(`<${info.list}>`);
          openList = info.list;
        }
        out.push(`<li${info.rtl ? ' dir="rtl"' : ""}>${info.html || "&nbsp;"}</li>`);
      } else {
        closeList();
        const style = info.align ? ` style="text-align:${info.align}"` : "";
        const dir = info.rtl ? ' dir="rtl"' : "";
        out.push(`<${info.tag}${style}${dir}>${info.html || "&nbsp;"}</${info.tag}>`);
      }
    } else if (node.tagName === "w:tbl") {
      closeList();
      out.push(await tableToHtml(parts, node));
    }
  }
  closeList();
  return out.join("\n");
}

export async function docxToText(blob: Blob): Promise<string> {
  const { body } = await loadParts(blob);
  const lines: string[] = [];
  for (const node of Array.from(body.children)) {
    if (node.tagName === "w:p") {
      const text = children(node, "w:t")
        .map((t) => t.textContent ?? "")
        .join("");
      lines.push(text);
    } else if (node.tagName === "w:tbl") {
      for (const tr of children(node, "w:tr")) {
        const cells = children(tr, "w:tc").map((tc) =>
          children(tc, "w:t")
            .map((t) => t.textContent ?? "")
            .join(""),
        );
        lines.push(cells.join("\t"));
      }
    }
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
