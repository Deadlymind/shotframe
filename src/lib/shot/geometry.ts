import { CANVAS_MAX, CANVAS_MIN, fontStack, MAX_EXPORT_PIXELS, MAX_EXPORT_SIDE, titleFace } from "./defaults";
import { frameInsets, type FrameInsets } from "./frames";
import { graphemes } from "./text";
import type { Doc, Point, Rect } from "./types";

/** Row-major 3 by 3 matrix. */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

export function applyMat(m: Mat3, x: number, y: number): Point {
  const w = m[6] * x + m[7] * y + m[8];
  return { x: (m[0] * x + m[1] * y + m[2]) / w, y: (m[3] * x + m[4] * y + m[5]) / w };
}

export function invertMat(m: Mat3): Mat3 {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C || 1e-12;
  return [
    A / det,
    -(b * i - c * h) / det,
    (b * f - c * e) / det,
    B / det,
    (a * i - c * g) / det,
    -(a * f - c * d) / det,
    C / det,
    -(a * h - b * g) / det,
    (a * e - b * d) / det,
  ];
}

export type CaptionLine = { text: string; font: string; size: number; y: number; width: number };

export type Layout = {
  W: number;
  H: number;
  /** Canvas unit: 1 on a 1920 by 1080 canvas. Frame chrome, shadows and text scale with it. */
  u: number;
  pad: number;
  /** `box` is the area the text takes up, for its colour. */
  caption: { lines: CaptionLine[]; x: number; align: CanvasTextAlign; box: Rect } | null;
  watermark: { font: string; x: number; y: number; align: CanvasTextAlign; most: number; box: Rect } | null;
  stage: Rect;
  cardW: number;
  cardH: number;
  insets: FrameInsets;
  /** Area inside the frame, in card coordinates. */
  content: Rect;
  /** The screenshot, in card coordinates. */
  image: Rect;
  imageW: number;
  imageH: number;
  /** Screenshot pixels to card units. */
  s: number;
  /** User scale. */
  k: number;
  /** Card coordinates to canvas coordinates. */
  M: Mat3;
  Minv: Mat3;
  /** True when there is no 3D tilt, so `M` is a plain affine transform. */
  flat: boolean;
  /** Largest magnification the perspective applies to any part of the card. */
  magnify: number;
};

let measureCtx: CanvasRenderingContext2D | null = null;
export function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (measureCtx) return measureCtx;
  if (typeof document === "undefined") return null;
  measureCtx = document.createElement("canvas").getContext("2d");
  return measureCtx;
}

export function wrapText(ctx: CanvasRenderingContext2D | null, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (!ctx || ctx.measureText(next).width <= maxWidth) {
        line = next;
        continue;
      }
      if (line) out.push(line);
      line = word;
      // A Chinese or Japanese headline can be one long run without any spaces.
      if (ctx.measureText(word).width > maxWidth) {
        line = "";
        for (const part of graphemes(word)) {
          if (line && ctx.measureText(line + part).width > maxWidth) {
            out.push(line);
            line = "";
          }
          line += part;
        }
      }
    }
    out.push(line);
  }
  return out;
}

type CaptionBlock = { lines: CaptionLine[]; height: number };

function measureCaption(doc: Doc, W: number, u: number, pad: number): CaptionBlock | null {
  const c = doc.caption;
  if (!c.enabled || (!c.title.trim() && !c.subtitle.trim())) return null;
  const ctx = getMeasureCtx();
  const maxWidth = Math.max(40, W - 2 * Math.max(pad, 48 * u));
  const stack = fontStack(c.font);
  const lines: CaptionLine[] = [];
  const wide = (text: string) => ctx?.measureText(text).width ?? maxWidth;
  let y = 0;
  if (c.title.trim()) {
    const size = c.size * u;
    const font = `${titleFace(c.font)} ${size.toFixed(2)}px ${stack}`;
    if (ctx) ctx.font = font;
    for (const text of wrapText(ctx, c.title, maxWidth)) {
      lines.push({ text, font, size, y: y + size * 0.86, width: wide(text) });
      y += size * 1.16;
    }
  }
  if (c.subtitle.trim()) {
    const size = c.size * u * 0.46;
    const font = `400 ${size.toFixed(2)}px ${stack}`;
    if (ctx) ctx.font = font;
    if (lines.length > 0) y += size * 0.35;
    for (const text of wrapText(ctx, c.subtitle, maxWidth)) {
      lines.push({ text, font, size, y: y + size * 0.9, width: wide(text) });
      y += size * 1.34;
    }
  }
  return { lines, height: y };
}

/** A small text in a corner, or in the middle of a side. */
function placeWatermark(doc: Doc, W: number, H: number, u: number): Layout["watermark"] {
  const { enabled, text, size: units, position } = doc.watermark;
  if (!enabled || !text.trim()) return null;
  const size = units * u;
  const margin = 22 * u;
  const most = Math.max(1, W - margin * 2);
  const font = `600 ${size.toFixed(2)}px ${fontStack("sans")}`;
  const ctx = getMeasureCtx();
  if (ctx) ctx.font = font;
  const width = Math.min(most, ctx?.measureText(text).width ?? most);
  const side = position[1];
  const align = side === "l" ? "left" : side === "r" ? "right" : "center";
  const x = side === "l" ? margin : side === "r" ? W - margin : W / 2;
  const y = position[0] === "t" ? margin + size * 0.8 : H - margin - size * 0.2;
  return { font, x, y, align, most, box: { x: startOf(x, width, align), y: y - size * 0.8, w: width, h: size } };
}

/** Where a text of this width begins that is written at `x`. */
const startOf = (x: number, width: number, align: CanvasTextAlign) => (align === "left" ? x : align === "right" ? x - width : x - width / 2);

const PLACEHOLDER = { width: 1440, height: 900 };

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** A canvas wrapped around its screenshot, which has `s` times its own size. `p` is the margin as a share of the shorter side. */
function wrapped(doc: Doc, iw: number, ih: number, s: number, p: number) {
  const [w, h] = [iw * s, ih * s];
  // Frame and text go with the size of the screenshot, and on a long page with its width.
  const u = clamp(Math.min((w + h) / 3000, Math.max(1, w / 864)), 0.35, 8);
  const inset = doc.layout.inset * u;
  const insets = frameInsets(doc.frame.kind, w + 2 * inset, u);
  const cardW = w + 2 * inset + insets.l + insets.r;
  const cardH = h + 2 * inset + insets.t + insets.b;
  const pad = (p * Math.min(cardW, cardH)) / (1 - 2 * p);
  const W = Math.max(CANVAS_MIN, Math.round(cardW + 2 * pad));
  const captionBlock = measureCaption(doc, W, u, pad);
  const forCaption = captionBlock ? Math.max(pad, 40 * u) - pad + captionBlock.height + 26 * u : 0;
  return { W, H: Math.max(CANVAS_MIN, Math.round(cardH + 2 * pad + forCaption)), u, inset, insets, cardW, cardH, pad, captionBlock };
}

/** Works out the whole arrangement of a document for a screenshot of the given size. */
export function computeLayout(doc: Doc, image: { width: number; height: number } | null): Layout {
  const iw = Math.max(1, (image ?? PLACEHOLDER).width);
  const ih = Math.max(1, (image ?? PLACEHOLDER).height);
  const fit = doc.canvas.mode === "fit";
  const p = clamp(doc.layout.padding, 0, 30) / 100;
  const kind = doc.frame.kind;

  let W: number;
  let H: number;
  let u: number;
  let pad: number;
  let s = 1;
  let cardW = 0;
  let cardH = 0;
  let insets: FrameInsets = { l: 0, t: 0, r: 0, b: 0 };
  let inset = 0;
  let captionBlock: CaptionBlock | null;

  if (fit) {
    // The screenshot keeps its own size and the canvas grows around it, as long as a browser can write the file.
    let around = wrapped(doc, iw, ih, s, p);
    for (let i = 0; i < 20; i++) {
      const over = Math.max(around.W / MAX_EXPORT_SIDE, around.H / MAX_EXPORT_SIDE, Math.sqrt((around.W * around.H) / MAX_EXPORT_PIXELS));
      if (over <= 1) break;
      s *= 0.998 / over;
      around = wrapped(doc, iw, ih, s, p);
    }
    ({ W, H, u, pad, inset, insets, cardW, cardH, captionBlock } = around);
  } else {
    W = clamp(Math.round(doc.canvas.width), CANVAS_MIN, CANVAS_MAX);
    H = clamp(Math.round(doc.canvas.height), CANVAS_MIN, CANVAS_MAX);
    u = (W + H) / 3000;
    pad = p * Math.min(W, H);
    inset = doc.layout.inset * u;
    captionBlock = measureCaption(doc, W, u, pad);
  }

  const capMargin = Math.max(pad, 40 * u);
  const captionSpace = captionBlock ? capMargin + captionBlock.height + 26 * u : pad;
  const top = captionBlock && doc.caption.position === "top";
  const bottom = captionBlock && doc.caption.position === "bottom";
  const stage: Rect = {
    x: pad,
    y: top ? captionSpace : pad,
    w: Math.max(20, W - 2 * pad),
    h: Math.max(20, H - (top ? captionSpace : pad) - (bottom ? captionSpace : pad)),
  };

  if (!fit) {
    for (let i = 0; i < 10; i++) {
      insets = frameInsets(kind, iw * s + 2 * inset, u);
      s = Math.min((stage.w - insets.l - insets.r - 2 * inset) / iw, (stage.h - insets.t - insets.b - 2 * inset) / ih);
      s = Math.max(s, 8 / Math.max(iw, ih));
    }
    insets = frameInsets(kind, iw * s + 2 * inset, u);
    cardW = iw * s + 2 * inset + insets.l + insets.r;
    cardH = ih * s + 2 * inset + insets.t + insets.b;
  }

  const content: Rect = { x: insets.l, y: insets.t, w: cardW - insets.l - insets.r, h: cardH - insets.t - insets.b };
  const imageRect: Rect = { x: content.x + inset, y: content.y + inset, w: iw * s, h: ih * s };

  // Card to canvas: scale, rotate in 3D, project, then move to its place on the stage.
  const k = clamp(doc.layout.scale, 5, 400) / 100;
  const rad = Math.PI / 180;
  const cz = Math.cos(doc.layout.rotate * rad);
  const sz = Math.sin(doc.layout.rotate * rad);
  const cx = Math.cos(doc.layout.tiltX * rad);
  const sx = Math.sin(doc.layout.tiltX * rad);
  const cy = Math.cos(doc.layout.tiltY * rad);
  const sy = Math.sin(doc.layout.tiltY * rad);
  const r1 = [(cy * cz + sy * sz * sx) * k, sz * cx * k, (-sy * cz + cy * sz * sx) * k];
  const r2 = [(-cy * sz + sy * cz * sx) * k, cz * cx * k, (sy * sz + cy * cz * sx) * k];
  const flat = doc.layout.tiltX === 0 && doc.layout.tiltY === 0;

  const hw = cardW / 2;
  const hh = cardH / 2;
  const depth = Math.abs(r1[2]) * hw + Math.abs(r2[2]) * hh;
  const d = Math.max(Math.max(W, H) * (3.6 - 2.8 * (clamp(doc.layout.perspective, 0, 100) / 100)), depth * 1.35, 1);
  let px = stage.x + stage.w / 2 + (doc.layout.x / 100) * W;
  let py = stage.y + stage.h / 2 + (doc.layout.y / 100) * H;
  if (flat && doc.layout.rotate === 0) {
    // Land the screenshot on whole pixels so a 1:1 screenshot stays perfectly sharp.
    const ox = px - hw * k + imageRect.x * k;
    const oy = py - hh * k + imageRect.y * k;
    px += Math.round(ox) - ox;
    py += Math.round(oy) - oy;
  }
  const m0 = r1[0] - (px * r1[2]) / d;
  const m1 = r2[0] - (px * r2[2]) / d;
  const m3 = r1[1] - (py * r1[2]) / d;
  const m4 = r2[1] - (py * r2[2]) / d;
  const m6 = -r1[2] / d;
  const m7 = -r2[2] / d;
  const M: Mat3 = [m0, m1, px - m0 * hw - m1 * hh, m3, m4, py - m3 * hw - m4 * hh, m6, m7, 1 - m6 * hw - m7 * hh];
  const magnify = flat ? 1 : 1 / Math.max(0.2, 1 - depth / d);

  let caption: Layout["caption"] = null;
  if (captionBlock) {
    const side = Math.max(pad, 48 * u);
    const align = doc.caption.align;
    const startY = top ? capMargin : H - capMargin - captionBlock.height;
    const x = align === "left" ? side : align === "right" ? W - side : W / 2;
    const width = Math.max(...captionBlock.lines.map((l) => l.width));
    caption = {
      lines: captionBlock.lines.map((l) => ({ ...l, y: l.y + startY })),
      x,
      align,
      box: { x: startOf(x, width, align), y: startY, w: width, h: captionBlock.height },
    };
  }

  return {
    W,
    H,
    u,
    pad,
    caption,
    watermark: placeWatermark(doc, W, H, u),
    stage,
    cardW,
    cardH,
    insets,
    content,
    image: imageRect,
    imageW: iw,
    imageH: ih,
    s,
    k,
    M,
    Minv: invertMat(M),
    flat,
    magnify,
  };
}

/** Canvas point to a position on the screenshot, as fractions of its width and height. */
export function canvasToImage(layout: Layout, x: number, y: number): Point {
  const c = applyMat(layout.Minv, x, y);
  return { x: (c.x - layout.image.x) / layout.image.w, y: (c.y - layout.image.y) / layout.image.h };
}

/** Screenshot fraction to canvas point. */
export function imageToCanvas(layout: Layout, fx: number, fy: number): Point {
  return applyMat(layout.M, layout.image.x + fx * layout.image.w, layout.image.y + fy * layout.image.h);
}

/** Size of one annotation unit in screenshot pixels. */
export function annotationUnit(imageW: number, imageH: number): number {
  return Math.max(0.3, Math.sqrt(imageW * imageH) / 1000);
}
