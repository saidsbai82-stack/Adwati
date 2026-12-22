// Sanitize document-derived HTML before rendering it (viewer, editor,
// HTML→PDF). A file received from someone else must never run script
// in this page: strip scripts, event handlers, unsafe URLs and
// external resource references.

const FORBIDDEN_TAGS = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "form",
  "link",
  "meta",
  "base",
  "style",
  "title",
  "noscript",
  "template",
  "svg",
  "math",
  "video",
  "audio",
  "source",
  "track",
  "button",
  "input",
  "select",
  "textarea",
]);

function safeUrl(value: string, isImage: boolean): string | null {
  const v = value.trim();
  if (isImage) {
    // Only embedded images; no external loads (tracking / mixed content).
    return /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i.test(v) ? v : null;
  }
  if (/^(https?:|mailto:|tel:|#)/i.test(v)) return v;
  return null;
}

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const body = doc.body;
  if (!body) return "";

  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      if (FORBIDDEN_TAGS.has(child.tagName.toLowerCase())) {
        child.remove();
        continue;
      }
      const ALLOWED_ATTRS = new Set([
        "href", "src", "alt", "title", "dir", "style", "colspan", "rowspan",
        "align", "width", "height",
      ]);
      for (const attr of Array.from(child.attributes)) {
        const name = attr.name.toLowerCase();
        if (!ALLOWED_ATTRS.has(name)) {
          child.removeAttribute(attr.name);
        } else if (name === "href") {
          const safe = safeUrl(attr.value, false);
          if (safe) child.setAttribute("href", safe);
          else child.removeAttribute("href");
        } else if (name === "src") {
          const safe = safeUrl(attr.value, child.tagName.toLowerCase() === "img");
          if (safe) child.setAttribute("src", safe);
          else child.removeAttribute("src");
        } else if (name === "style") {
          const cleaned = attr.value
            .replace(/url\s*\([^)]*\)/gi, "")
            .replace(/image-set\s*\([^)]*\)/gi, "")
            .replace(/-webkit-image-set\s*\([^)]*\)/gi, "")
            .replace(/expression\s*\([^)]*\)/gi, "")
            .replace(/javascript\s*:/gi, "")
            .replace(/behavior\s*:[^;]*/gi, "")
            .replace(/-moz-binding\s*:[^;]*/gi, "");
          child.setAttribute("style", cleaned);
        }
      }
      walk(child);
    }
  };
  walk(body);
  return body.innerHTML;
}
