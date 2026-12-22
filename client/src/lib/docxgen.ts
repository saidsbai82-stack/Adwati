// Minimal DOCX writer built on JSZip (a .docx is a zip of XML parts).
// Supports paragraphs with styled runs, headings, lists, tables, images,
// page breaks and right-to-left Arabic text.

import { createZip, type ZipEntryInput } from "./zip";
import { hasArabic } from "./util";

export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  sizePt?: number;
  color?: string; // hex without #
}

export type Block =
  | {
      type: "p";
      runs: Run[];
      heading?: 1 | 2 | 3;
      align?: "left" | "center" | "right" | "justify";
      list?: "bullet" | "number";
    }
  | { type: "table"; rows: string[][] }
  | { type: "image"; data: Uint8Array; ext: "png" | "jpg"; widthPx: number; heightPx: number }
  | { type: "pagebreak" };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function runXml(run: Run): string {
  const rtl = hasArabic(run.text);
  const props: string[] = [
    `<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>`,
  ];
  if (run.bold) props.push("<w:b/><w:bCs/>");
  if (run.italic) props.push("<w:i/><w:iCs/>");
  if (run.underline) props.push('<w:u w:val="single"/>');
  if (run.color) props.push(`<w:color w:val="${run.color}"/>`);
  const half = Math.round((run.sizePt ?? 12) * 2);
  props.push(`<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>`);
  if (rtl) props.push("<w:rtl/>");
  const parts = run.text.split("\n");
  const body = parts
    .map((p, i) => `${i > 0 ? "<w:br/>" : ""}<w:t xml:space="preserve">${esc(p)}</w:t>`)
    .join("");
  return `<w:r><w:rPr>${props.join("")}</w:rPr>${body}</w:r>`;
}

function paragraphXml(block: Extract<Block, { type: "p" }>): string {
  const text = block.runs.map((r) => r.text).join("");
  const rtl = hasArabic(text);
  const props: string[] = [];
  if (block.heading) props.push(`<w:pStyle w:val="Heading${block.heading}"/>`);
  if (block.list) {
    const numId = block.list === "bullet" ? 1 : 2;
    props.push(`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${numId}"/></w:numPr>`);
  }
  if (rtl) props.push("<w:bidi/>");
  const align = block.align ?? (rtl ? "right" : undefined);
  if (align) props.push(`<w:jc w:val="${align === "justify" ? "both" : align}"/>`);
  props.push('<w:spacing w:after="120" w:line="360" w:lineRule="auto"/>');
  const runs = block.runs.length ? block.runs : [{ text: "" }];
  return `<w:p><w:pPr>${props.join("")}</w:pPr>${runs.map(runXml).join("")}</w:p>`;
}

function tableXml(rows: string[][]): string {
  const cols = Math.max(1, ...rows.map((r) => r.length));
  const grid = Array.from({ length: cols }, () => '<w:gridCol w:w="1500"/>').join("");
  const trs = rows
    .map((row) => {
      const tcs = Array.from({ length: cols }, (_, i) => {
        const cell = row[i] ?? "";
        return `<w:tc><w:tcPr><w:tcBorders><w:top w:val="single" w:sz="4" w:color="B9C0D4"/><w:left w:val="single" w:sz="4" w:color="B9C0D4"/><w:bottom w:val="single" w:sz="4" w:color="B9C0D4"/><w:right w:val="single" w:sz="4" w:color="B9C0D4"/></w:tcBorders></w:tcPr>${paragraphXml({ type: "p", runs: [{ text: cell }] })}</w:tc>`;
      }).join("");
      return `<w:tr>${tcs}</w:tr>`;
    })
    .join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="autofit"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${trs}</w:tbl>`;
}

function imageXml(relId: string, widthPx: number, heightPx: number, id: number): string {
  const maxW = 600;
  const scale = widthPx > maxW ? maxW / widthPx : 1;
  const cx = Math.round(widthPx * scale * 9525);
  const cy = Math.round(heightPx * scale * 9525);
  return `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Image ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="image"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="ar-SA" w:bidi="ar-SA"/></w:rPr></w:rPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="160"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="40"/><w:szCs w:val="40"/><w:color w:val="1D4ED8"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="300" w:after="120"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="100"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
</w:styles>`;

const NUMBERING_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol"/></w:rPr></w:lvl></w:abstractNum>
<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
<w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
</w:numbering>`;

export async function blocksToDocx(blocks: Block[]): Promise<Blob> {
  const entries: ZipEntryInput[] = [];
  const zip = {
    file: (name: string, data: Uint8Array | string) => entries.push({ name, data }),
  };
  const rels: string[] = [
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>',
  ];
  const contentTypes: string[] = [
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>',
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>',
    '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>',
  ];
  const exts = new Set<string>();
  let imgSeq = 0;
  const bodyParts: string[] = [];

  for (const block of blocks) {
    if (block.type === "p") bodyParts.push(paragraphXml(block));
    else if (block.type === "table") bodyParts.push(tableXml(block.rows));
    else if (block.type === "pagebreak")
      bodyParts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    else if (block.type === "image") {
      imgSeq += 1;
      const relId = `rIdImg${imgSeq}`;
      const fileName = `image${imgSeq}.${block.ext}`;
      zip.file(`word/media/${fileName}`, block.data);
      rels.push(
        `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${fileName}"/>`,
      );
      exts.add(block.ext);
      bodyParts.push(imageXml(relId, block.widthPx, block.heightPx, imgSeq));
    }
  }
  if (bodyParts.length === 0) bodyParts.push(paragraphXml({ type: "p", runs: [{ text: "" }] }));

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${bodyParts.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`;

  const defaults = [
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    ...[...exts].map(
      (e) => `<Default Extension="${e}" ContentType="image/${e === "jpg" ? "jpeg" : e}"/>`,
    ),
  ];

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${defaults.join("")}${contentTypes.join("")}</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file("word/document.xml", documentXml);
  zip.file("word/styles.xml", STYLES_XML);
  zip.file("word/numbering.xml", NUMBERING_XML);
  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`,
  );

  return createZip(
    entries,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
}

export function textToBlocks(text: string): Block[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => ({ type: "p" as const, runs: [{ text: p }] }));
}

// ---- HTML (from the editor / mammoth) -> blocks ---------------------------

function collectRuns(node: Node, inherited: Partial<Run>, out: Run[]) {
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent ?? "";
      if (text) out.push({ ...inherited, text });
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === "br") {
      out.push({ ...inherited, text: "\n" });
      return;
    }
    const next: Partial<Run> = { ...inherited };
    if (tag === "strong" || tag === "b") next.bold = true;
    if (tag === "em" || tag === "i") next.italic = true;
    if (tag === "u") next.underline = true;
    const style = el.getAttribute("style") ?? "";
    if (/font-weight\s*:\s*(bold|[6-9]00)/.test(style)) next.bold = true;
    if (/font-style\s*:\s*italic/.test(style)) next.italic = true;
    if (/text-decoration[^;]*underline/.test(style)) next.underline = true;
    const colorMatch = style.match(/color\s*:\s*#([0-9a-fA-F]{6})/);
    if (colorMatch?.[1]) next.color = colorMatch[1].toUpperCase();
    const rgbMatch = style.match(/color\s*:\s*rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/);
    if (rgbMatch?.[1] && rgbMatch[2] && rgbMatch[3]) {
      next.color = [rgbMatch[1], rgbMatch[2], rgbMatch[3]]
        .map((v) => Number(v).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
    }
    const sizeMatch = style.match(/font-size\s*:\s*([\d.]+)px/);
    if (sizeMatch?.[1]) next.sizePt = Math.round(parseFloat(sizeMatch[1]) * 0.75);
    collectRuns(el, next, out);
  });
}

function alignOf(el: HTMLElement): "left" | "center" | "right" | "justify" | undefined {
  const style = el.getAttribute("style") ?? "";
  const m = style.match(/text-align\s*:\s*(left|center|right|justify)/);
  if (m?.[1]) return m[1] as "left" | "center" | "right" | "justify";
  const attr = el.getAttribute("align");
  if (attr === "left" || attr === "center" || attr === "right" || attr === "justify") return attr;
  return undefined;
}

async function imageBlock(img: HTMLImageElement): Promise<Block | null> {
  const src = img.getAttribute("src") ?? "";
  const m = src.match(/^data:image\/(png|jpe?g);base64,(.+)$/);
  if (!m?.[1] || !m[2]) return null;
  const binary = atob(m[2]);
  const data = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i);
  const dims = await new Promise<{ w: number; h: number }>((resolve) => {
    const probe = new Image();
    probe.onload = () => resolve({ w: probe.naturalWidth || 600, h: probe.naturalHeight || 400 });
    probe.onerror = () => resolve({ w: 600, h: 400 });
    probe.src = src;
  });
  return {
    type: "image",
    data,
    ext: m[1] === "png" ? "png" : "jpg",
    widthPx: dims.w,
    heightPx: dims.h,
  };
}

export async function htmlToBlocks(html: string): Promise<Block[]> {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const blocks: Block[] = [];

  const INLINE_TAGS = new Set([
    "span", "strong", "b", "em", "i", "u", "a", "font", "br", "sub", "sup", "s", "small",
  ]);

  async function walk(el: HTMLElement) {
    // Bare text / inline nodes (typical of contentEditable) accumulate
    // into a paragraph; block elements flush it first.
    let pending: Run[] = [];
    const flush = () => {
      if (pending.some((r) => r.text.trim())) {
        blocks.push({ type: "p", runs: pending });
      }
      pending = [];
    };
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent ?? "";
        if (text) pending.push({ text });
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const node = child as HTMLElement;
      const tag = node.tagName.toLowerCase();
      if (INLINE_TAGS.has(tag)) {
        const wrapper = document.createElement("div");
        wrapper.appendChild(node.cloneNode(true));
        collectRuns(wrapper, {}, pending);
        continue;
      }
      flush();
      if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
        const runs: Run[] = [];
        collectRuns(node, {}, runs);
        blocks.push({
          type: "p",
          runs,
          heading: (tag === "h1" ? 1 : tag === "h2" ? 2 : 3) as 1 | 2 | 3,
          align: alignOf(node),
        });
      } else if (tag === "p" || tag === "blockquote") {
        const img = node.querySelector("img");
        const runs: Run[] = [];
        collectRuns(node, {}, runs);
        if (runs.some((r) => r.text.trim())) {
          blocks.push({ type: "p", runs, align: alignOf(node) });
        }
        if (img) {
          const b = await imageBlock(img as HTMLImageElement);
          if (b) blocks.push(b);
        }
      } else if (tag === "ul" || tag === "ol") {
        for (const li of Array.from(node.children)) {
          const runs: Run[] = [];
          collectRuns(li, {}, runs);
          blocks.push({ type: "p", runs, list: tag === "ul" ? "bullet" : "number" });
        }
      } else if (tag === "table") {
        const rows: string[][] = [];
        node.querySelectorAll("tr").forEach((tr) => {
          const cells: string[] = [];
          tr.querySelectorAll("td, th").forEach((td) => cells.push((td.textContent ?? "").trim()));
          if (cells.length) rows.push(cells);
        });
        if (rows.length) blocks.push({ type: "table", rows });
      } else if (tag === "img") {
        const b = await imageBlock(node as HTMLImageElement);
        if (b) blocks.push(b);
      } else if (tag === "hr") {
        blocks.push({ type: "pagebreak" });
      } else {
        // div / section / article / unknown wrappers: recurse; bare text becomes a paragraph
        if (node.children.length === 0 && (node.textContent ?? "").trim()) {
          blocks.push({ type: "p", runs: [{ text: (node.textContent ?? "").trim() }] });
        } else {
          await walk(node);
        }
      }
    }
    flush();
  }

  await walk(doc.body);
  return blocks.length ? blocks : [{ type: "p", runs: [{ text: "" }] }];
}

export async function htmlToDocx(html: string): Promise<Blob> {
  return blocksToDocx(await htmlToBlocks(html));
}
