// Document scanning on-device: automatic paper/card edge detection,
// perspective-corrected crop (only the sheet remains), and colour cleanup
// (enhanced colour / black & white / grey / original) with shadow removal.
// Pure pixel functions work on ImageData-like buffers so they can be tested
// outside the browser; thin canvas wrappers adapt them for the UI.

export interface Pt {
  x: number;
  y: number;
}
/** Corners in order: top-left, top-right, bottom-right, bottom-left (0..1). */
export type Quad = [Pt, Pt, Pt, Pt];

export type ScanColorMode = "enhanced" | "bw" | "gray" | "original";

export interface PixelImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export const DEFAULT_QUAD: Quad = [
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// ------------------------------------------------------------------ helpers

function toGray(img: PixelImage): Float32Array {
  const { data, width, height } = img;
  const gray = new Float32Array(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = 0.299 * (data[p] ?? 0) + 0.587 * (data[p + 1] ?? 0) + 0.114 * (data[p + 2] ?? 0);
  }
  return gray;
}

/** Separable box blur with sliding window, O(n) regardless of radius. */
function boxBlur(src: Float32Array, w: number, h: number, radius: number): Float32Array {
  if (radius < 1) return src.slice();
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const win = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let x = -radius; x <= radius; x++) acc += src[row + Math.max(0, Math.min(w - 1, x))] ?? 0;
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / win;
      const leave = src[row + Math.max(0, x - radius)] ?? 0;
      const enter = src[row + Math.min(w - 1, x + radius + 1)] ?? 0;
      acc += enter - leave;
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -radius; y <= radius; y++) acc += tmp[Math.max(0, Math.min(h - 1, y)) * w + x] ?? 0;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / win;
      const leave = tmp[Math.max(0, y - radius) * w + x] ?? 0;
      const enter = tmp[Math.min(h - 1, y + radius + 1) * w + x] ?? 0;
      acc += enter - leave;
    }
  }
  return out;
}

function sobelMagnitude(gray: Float32Array, w: number, h: number): Float32Array {
  const mag = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx =
        -(gray[i - w - 1] ?? 0) - 2 * (gray[i - 1] ?? 0) - (gray[i + w - 1] ?? 0) +
        (gray[i - w + 1] ?? 0) + 2 * (gray[i + 1] ?? 0) + (gray[i + w + 1] ?? 0);
      const gy =
        -(gray[i - w - 1] ?? 0) - 2 * (gray[i - w] ?? 0) - (gray[i - w + 1] ?? 0) +
        (gray[i + w - 1] ?? 0) + 2 * (gray[i + w] ?? 0) + (gray[i + w + 1] ?? 0);
      mag[i] = Math.hypot(gx, gy);
    }
  }
  return mag;
}

function otsuThreshold(gray: Float32Array): number {
  const hist = new Float64Array(256);
  for (const v of gray) hist[Math.max(0, Math.min(255, Math.round(v)))]!++;
  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * (hist[i] ?? 0);
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let threshold = 127;
  for (let i = 0; i < 256; i++) {
    wB += hist[i] ?? 0;
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += i * (hist[i] ?? 0);
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      threshold = i;
    }
  }
  return threshold;
}

/** Connected components (4-neighbour) over a binary mask; returns point lists. */
function components(mask: Uint8Array, w: number, h: number, minSize: number): Pt[][] {
  const seen = new Uint8Array(w * h);
  const result: Pt[][] = [];
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || seen[start]) continue;
    const pts: Pt[] = [];
    stack.length = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w;
      const y = (i / w) | 0;
      pts.push({ x, y });
      if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); }
      if (x < w - 1 && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); }
      if (y > 0 && mask[i - w] && !seen[i - w]) { seen[i - w] = 1; stack.push(i - w); }
      if (y < h - 1 && mask[i + w] && !seen[i + w]) { seen[i + w] = 1; stack.push(i + w); }
    }
    if (pts.length >= minSize) result.push(pts);
  }
  return result;
}

function convexHull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function polygonArea(pts: Pt[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    area += a.x * b.y - b.x * a.y;
  }
  return Math.abs(area) / 2;
}

/** Douglas–Peucker on a closed hull, growing epsilon until 4 points remain. */
function approxQuad(hull: Pt[]): Pt[] | null {
  if (hull.length < 4) return null;
  if (hull.length === 4) return hull;
  const perimeter = hull.reduce((s, p, i) => {
    const q = hull[(i + 1) % hull.length]!;
    return s + Math.hypot(q.x - p.x, q.y - p.y);
  }, 0);
  for (let f = 0.005; f <= 0.2; f += 0.005) {
    const eps = perimeter * f;
    // Split the closed hull at its two farthest points, simplify both chains.
    let far = 0;
    let farDist = -1;
    for (let i = 1; i < hull.length; i++) {
      const d = Math.hypot(hull[i]!.x - hull[0]!.x, hull[i]!.y - hull[0]!.y);
      if (d > farDist) { farDist = d; far = i; }
    }
    const chainA = hull.slice(0, far + 1);
    const chainB = [...hull.slice(far), hull[0]!];
    const simplify = (chain: Pt[]): Pt[] => {
      if (chain.length <= 2) return chain;
      const a = chain[0]!;
      const b = chain[chain.length - 1]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      let idx = -1;
      let maxD = 0;
      for (let i = 1; i < chain.length - 1; i++) {
        const p = chain[i]!;
        const d = Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / len;
        if (d > maxD) { maxD = d; idx = i; }
      }
      if (maxD <= eps || idx < 0) return [a, b];
      return [...simplify(chain.slice(0, idx + 1)).slice(0, -1), ...simplify(chain.slice(idx))];
    };
    const quad = [...simplify(chainA).slice(0, -1), ...simplify(chainB).slice(0, -1)];
    if (quad.length === 4) return quad;
    if (quad.length < 4) break;
  }
  // Fallback: extreme corners of the hull.
  const bySum = [...hull].sort((a, b) => a.x + a.y - (b.x + b.y));
  const byDiff = [...hull].sort((a, b) => a.x - a.y - (b.x - b.y));
  const cand = [bySum[0]!, byDiff[byDiff.length - 1]!, bySum[bySum.length - 1]!, byDiff[0]!];
  return new Set(cand.map((p) => `${p.x},${p.y}`)).size === 4 ? cand : null;
}

function orderQuad(pts: Pt[], w: number, h: number): Quad {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const sorted = [...pts].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  // Rotate so the first point is the top-left-most (smallest x+y).
  let start = 0;
  let best = Infinity;
  sorted.forEach((p, i) => {
    if (p.x + p.y < best) { best = p.x + p.y; start = i; }
  });
  const ordered = [...sorted.slice(start), ...sorted.slice(0, start)];
  return ordered.map((p) => ({ x: clamp01(p.x / w), y: clamp01(p.y / h) })) as Quad;
}

function quadScore(quad: Quad, edgeNear: Uint8Array, w: number, h: number): number {
  const px = quad.map((p) => ({ x: p.x * w, y: p.y * h }));
  const areaRatio = polygonArea(px) / (w * h);
  if (areaRatio < 0.05 || areaRatio > 0.98) return -1;
  // Side lengths must be plausible (no slivers).
  const sides = px.map((p, i) => {
    const q = px[(i + 1) % 4]!;
    return Math.hypot(q.x - p.x, q.y - p.y);
  });
  if (Math.min(...sides) < Math.min(w, h) * 0.12) return -1;
  // Angles near 90 degrees.
  let anglePenalty = 0;
  for (let i = 0; i < 4; i++) {
    const prev = px[(i + 3) % 4]!;
    const cur = px[i]!;
    const next = px[(i + 1) % 4]!;
    const v1 = { x: prev.x - cur.x, y: prev.y - cur.y };
    const v2 = { x: next.x - cur.x, y: next.y - cur.y };
    const cos = (v1.x * v2.x + v1.y * v2.y) / ((Math.hypot(v1.x, v1.y) || 1) * (Math.hypot(v2.x, v2.y) || 1));
    anglePenalty += Math.abs(cos);
  }
  if (anglePenalty > 1.6) return -1;
  // Edge support: fraction of perimeter samples sitting on/near an edge.
  let hit = 0;
  let total = 0;
  for (let i = 0; i < 4; i++) {
    const a = px[i]!;
    const b = px[(i + 1) % 4]!;
    const steps = Math.max(8, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 3));
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(a.x + ((b.x - a.x) * s) / steps);
      const y = Math.round(a.y + ((b.y - a.y) * s) / steps);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      total++;
      if (edgeNear[y * w + x]) hit++;
    }
  }
  const support = total ? hit / total : 0;
  return support * 2 + Math.min(areaRatio, 0.9) - anglePenalty * 0.25;
}

/**
 * Detect the sheet/card quadrilateral. Works best on a downscaled copy
 * (≤ ~560px). Returns normalized corners or null when nothing convincing
 * is found (caller falls back to DEFAULT_QUAD for manual adjustment).
 */
export function detectDocumentQuad(img: PixelImage): Quad | null {
  const { width: w, height: h } = img;
  if (w < 40 || h < 40) return null;
  const gray = boxBlur(toGray(img), w, h, 1);
  const mag = sobelMagnitude(gray, w, h);

  // Edge threshold from the magnitude distribution.
  const sortedMag = Float32Array.from(mag).sort();
  const p92 = sortedMag[Math.floor(sortedMag.length * 0.92)] ?? 0;
  const edgeThresh = Math.max(45, p92 * 0.55);
  const edges = new Uint8Array(w * h);
  for (let i = 0; i < mag.length; i++) if ((mag[i] ?? 0) > edgeThresh) edges[i] = 1;
  // Dilate once: connects the paper border and gives perimeter tolerance.
  const edgeNear = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!edges[y * w + x]) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) edgeNear[ny * w + nx] = 1;
        }
      }
    }
  }

  const candidates: Quad[] = [];
  const addCandidate = (pts: Pt[]) => {
    if (pts.length < 40) return;
    const step = Math.max(1, Math.floor(pts.length / 4000));
    const sample = pts.filter((_, i) => i % step === 0);
    const hull = convexHull(sample);
    const quadPts = approxQuad(hull);
    if (quadPts && quadPts.length === 4) candidates.push(orderQuad(quadPts, w, h));
  };

  // 1) Long edge components — the sheet border is usually the longest loop.
  const edgeComps = components(edgeNear, w, h, Math.round(Math.min(w, h) * 0.35));
  edgeComps
    .sort((a, b) => b.length - a.length)
    .slice(0, 6)
    .forEach(addCandidate);

  // 2) Bright-region components (paper/card lighter than the table).
  const thresh = otsuThreshold(gray);
  const bright = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) if ((gray[i] ?? 0) > thresh) bright[i] = 1;
  const brightComps = components(bright, w, h, Math.round(w * h * 0.04));
  brightComps
    .sort((a, b) => b.length - a.length)
    .slice(0, 4)
    .forEach((pts) => {
      // Ignore a component that is basically the whole frame (no contrast).
      if (pts.length > w * h * 0.97) return;
      addCandidate(pts);
    });

  let best: Quad | null = null;
  let bestScore = 0.55; // minimum convincing score
  for (const cand of candidates) {
    const score = quadScore(cand, edgeNear, w, h);
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

// ------------------------------------------------------- perspective warp

function solveLinear(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i] ?? 0]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(m[r]![col]!) > Math.abs(m[pivot]![col]!)) pivot = r;
    }
    if (Math.abs(m[pivot]![col]!) < 1e-12) return null;
    [m[col], m[pivot]] = [m[pivot]!, m[col]!];
    const div = m[col]![col]!;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = m[r]![col]! / div;
      for (let c = col; c <= n; c++) m[r]![c]! -= factor * m[col]![c]!;
    }
  }
  return m.map((row, i) => (row[n] ?? 0) / (row[i] ?? 1));
}

/** Homography mapping destination rectangle corners onto the source quad. */
function homography(dst: Pt[], src: Pt[]): number[] | null {
  const a: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = dst[i]!;
    const { x: u, y: v } = src[i]!;
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return solveLinear(a, b);
}

export function quadOutputSize(quad: Quad, srcW: number, srcH: number, maxDim = 2200): { width: number; height: number } {
  const px = quad.map((p) => ({ x: p.x * srcW, y: p.y * srcH }));
  const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
  let width = Math.round(Math.max(dist(px[0]!, px[1]!), dist(px[3]!, px[2]!)));
  let height = Math.round(Math.max(dist(px[0]!, px[3]!), dist(px[1]!, px[2]!)));
  width = Math.max(40, width);
  height = Math.max(40, height);
  const scale = Math.min(1, maxDim / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Warp the quad region into a straight rectangle — only the sheet remains. */
export function warpPerspective(img: PixelImage, quad: Quad, outW: number, outH: number): PixelImage {
  const src = quad.map((p) => ({ x: p.x * (img.width - 1), y: p.y * (img.height - 1) }));
  const dst: Pt[] = [
    { x: 0, y: 0 },
    { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 },
    { x: 0, y: outH - 1 },
  ];
  const h = homography(dst, src);
  const out = new Uint8ClampedArray(outW * outH * 4);
  if (!h) return { data: out, width: outW, height: outH };
  const { data, width: sw, height: sh } = img;
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const denom = h[6]! * x + h[7]! * y + 1;
      const sx = (h[0]! * x + h[1]! * y + h[2]!) / denom;
      const sy = (h[3]! * x + h[4]! * y + h[5]!) / denom;
      const o = (y * outW + x) * 4;
      if (sx < 0 || sy < 0 || sx > sw - 1 || sy > sh - 1) {
        out[o] = out[o + 1] = out[o + 2] = 255;
        out[o + 3] = 255;
        continue;
      }
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(sw - 1, x0 + 1);
      const y1 = Math.min(sh - 1, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;
      for (let c = 0; c < 3; c++) {
        const top = (data[(y0 * sw + x0) * 4 + c] ?? 0) * (1 - fx) + (data[(y0 * sw + x1) * 4 + c] ?? 0) * fx;
        const bottom = (data[(y1 * sw + x0) * 4 + c] ?? 0) * (1 - fx) + (data[(y1 * sw + x1) * 4 + c] ?? 0) * fx;
        out[o + c] = top * (1 - fy) + bottom * fy;
      }
      out[o + 3] = 255;
    }
  }
  return { data: out, width: outW, height: outH };
}

// ------------------------------------------------------------ colour modes

/**
 * Colour cleanup with shadow removal: estimate the background illumination
 * with a large blur and divide it out, so the paper turns white and ink
 * stays dark even under uneven light.
 */
export function applyScanColor(img: PixelImage, mode: ScanColorMode): PixelImage {
  const { width: w, height: h } = img;
  const out = new Uint8ClampedArray(img.data);
  if (mode === "original") return { data: out, width: w, height: h };

  const radius = Math.max(8, Math.round(Math.min(w, h) / 18));
  const gray = toGray(img);
  const bg = boxBlur(gray, w, h, radius);

  if (mode === "bw" || mode === "gray") {
    for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
      const g = gray[i] ?? 0;
      const b = Math.max(30, bg[i] ?? 255);
      let v: number;
      if (mode === "bw") {
        // Adaptive threshold against local background: clean black/white.
        v = g > b * 0.86 ? 255 : 0;
      } else {
        v = Math.max(0, Math.min(255, (g / b) * 255));
        v = Math.max(0, Math.min(255, (v - 18) * 1.12));
      }
      out[p] = out[p + 1] = out[p + 2] = v;
      out[p + 3] = 255;
    }
    return { data: out, width: w, height: h };
  }

  // Enhanced colour: per-channel background division + saturation/contrast.
  const channels: Float32Array[] = [0, 1, 2].map((c) => {
    const arr = new Float32Array(w * h);
    for (let i = 0, p = c; i < arr.length; i++, p += 4) arr[i] = img.data[p] ?? 0;
    return boxBlur(arr, w, h, radius);
  });
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    const vals = [0, 1, 2].map((c) => {
      const bgc = Math.max(30, channels[c]![i] ?? 255);
      const norm = ((img.data[p + c] ?? 0) / bgc) * 255;
      // Blend toward the normalized value so real colours survive.
      return (img.data[p + c] ?? 0) * 0.35 + Math.min(255, norm) * 0.65;
    });
    const mean = (vals[0]! + vals[1]! + vals[2]!) / 3;
    for (let c = 0; c < 3; c++) {
      let v = mean + (vals[c]! - mean) * 1.18; // saturation
      v = (v - 128) * 1.08 + 132; // gentle contrast + lift
      out[p + c] = Math.max(0, Math.min(255, v));
    }
    out[p + 3] = 255;
  }
  return { data: out, width: w, height: h };
}

// ---------------------------------------------------------- canvas wrappers

function canvasPixels(canvas: HTMLCanvasElement, maxDim?: number): PixelImage | null {
  let source = canvas;
  if (maxDim && Math.max(canvas.width, canvas.height) > maxDim) {
    const scale = maxDim / Math.max(canvas.width, canvas.height);
    source = document.createElement("canvas");
    source.width = Math.max(2, Math.round(canvas.width * scale));
    source.height = Math.max(2, Math.round(canvas.height * scale));
    source.getContext("2d")?.drawImage(canvas, 0, 0, source.width, source.height);
  }
  const ctx = source.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const img = ctx.getImageData(0, 0, source.width, source.height);
  return { data: img.data, width: img.width, height: img.height };
}

function pixelsToCanvas(img: PixelImage): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const imageData = ctx.createImageData(img.width, img.height);
    imageData.data.set(img.data);
    ctx.putImageData(imageData, 0, 0);
  }
  return canvas;
}

/** Detect on a downscaled copy (fast); corners are normalized 0..1. */
export function detectQuadInCanvas(canvas: HTMLCanvasElement): Quad | null {
  const small = canvasPixels(canvas, 560);
  return small ? detectDocumentQuad(small) : null;
}

/**
 * Full scan render: perspective crop to the quad, then colour cleanup.
 * maxDim caps the long side (previews small, export large).
 */
export function renderScanCanvas(
  source: HTMLCanvasElement,
  quad: Quad,
  mode: ScanColorMode,
  maxDim = 2200,
): HTMLCanvasElement {
  const size = quadOutputSize(quad, source.width, source.height, maxDim);
  const pixels = canvasPixels(source);
  if (!pixels) return source;
  const warped = warpPerspective(pixels, quad, size.width, size.height);
  return pixelsToCanvas(applyScanColor(warped, mode));
}

export function isQuadUsable(quad: Quad): boolean {
  const area = polygonArea(quad);
  if (area < 0.02 || area > 1) return false;
  // Convexity: all cross products share a sign.
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = quad[i]!;
    const b = quad[(i + 1) % 4]!;
    const c = quad[(i + 2) % 4]!;
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-6) return false;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}
