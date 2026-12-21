import { blurredRegion, pixelatedRegion, type RegionCache } from "./blur";
import { readableOn, rgba } from "./color";
import { createAnnotation, fontStack, toolLabels } from "./defaults";
import { annotationUnit, getMeasureCtx } from "./geometry";
import { roundRectPath } from "./frames";
import { graphemes, textDirection } from "./text";
import { t } from "../../i18n";
import type { Annotation, AnnotationType, BoxAnn, Point, Rect, ShotImage, TextAnn } from "./types";

/** Everything here works in screenshot pixels: (0, 0) is the screenshot's top-left corner. */

export function isBox(a: Annotation): a is BoxAnn {
  return a.type === "rect" || a.type === "ellipse" || a.type === "highlight" || a.type === "blur" || a.type === "pixelate";
}

function textMetrics(a: TextAnn, unit: number): { fs: number; lines: string[]; lineH: number; padX: number; padY: number; width: number; font: string } {
  const fs = a.size * unit;
  const font = `700 ${fs.toFixed(2)}px ${fontStack("sans")}`;
  const lines = (a.text || " ").split("\n");
  const ctx = getMeasureCtx();
  let width = 0;
  if (ctx) {
    ctx.font = font;
    for (const line of lines) width = Math.max(width, ctx.measureText(line || " ").width);
  } else {
    width = Math.max(...lines.map((l) => l.length)) * fs * 0.6;
  }
  return { fs, lines, lineH: fs * 1.25, padX: fs * 0.45, padY: fs * 0.26, width, font };
}

export function annBounds(a: Annotation, iw: number, ih: number): Rect {
  const unit = annotationUnit(iw, ih);
  switch (a.type) {
    case "arrow": {
      const x = Math.min(a.x1, a.x2) * iw;
      const y = Math.min(a.y1, a.y2) * ih;
      return { x, y, w: Math.abs(a.x2 - a.x1) * iw, h: Math.abs(a.y2 - a.y1) * ih };
    }
    case "text": {
      const m = textMetrics(a, unit);
      return { x: a.x * iw, y: a.y * ih, w: m.width + m.padX * 2, h: m.lines.length * m.lineH + m.padY * 2 };
    }
    case "step": {
      const d = a.size * unit;
      return { x: a.x * iw - d / 2, y: a.y * ih - d / 2, w: d, h: d };
    }
    default:
      return { x: a.x * iw, y: a.y * ih, w: a.w * iw, h: a.h * ih };
  }
}

export type DrawContext = { image: ShotImage | null; iw: number; ih: number; cache?: RegionCache; lightImage: boolean };

function clipRegion(r: Rect, iw: number, ih: number): Rect | null {
  const x0 = Math.max(0, Math.floor(r.x));
  const y0 = Math.max(0, Math.floor(r.y));
  const x1 = Math.min(iw, Math.ceil(r.x + r.w));
  const y1 = Math.min(ih, Math.ceil(r.y + r.h));
  return x1 - x0 >= 1 && y1 - y0 >= 1 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** Blur and pixelate regions. They replace screenshot pixels, so they are painted first. */
export function drawRedaction(ctx: CanvasRenderingContext2D, a: Annotation, dc: DrawContext): void {
  if (a.type !== "blur" && a.type !== "pixelate") return;
  const { image, iw, ih } = dc;
  const region = clipRegion(annBounds(a, iw, ih), iw, ih);
  if (!region) return;
  if (!image) {
    ctx.fillStyle = "rgba(120, 120, 130, 0.6)";
    ctx.fillRect(region.x, region.y, region.w, region.h);
    return;
  }
  const unit = annotationUnit(iw, ih);
  const src = { sx: region.x, sy: region.y, sw: region.w, sh: region.h };
  const key = `${a.type}:${image.version}:${region.x},${region.y},${region.w},${region.h}:${a.strength}`;
  ctx.save();
  ctx.beginPath();
  ctx.rect(region.x, region.y, region.w, region.h);
  ctx.clip();
  // Replace the pixels: drawn over a picture with transparency, the original stayed readable underneath.
  ctx.globalCompositeOperation = "copy";
  if (a.type === "pixelate") {
    const block = Math.max(4, a.strength * unit);
    const make = () => pixelatedRegion(image.source, src, block);
    const tiny = dc.cache ? dc.cache.get(key, make) : make();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tiny, region.x, region.y, region.w, region.h);
  } else {
    const radius = Math.max(2, a.strength * unit * 1.1);
    const make = () => blurredRegion(image.source, src, radius);
    const tiny = dc.cache ? dc.cache.get(key, make) : make();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(tiny, region.x, region.y, region.w, region.h);
  }
  ctx.restore();
}

export function drawAnnotation(ctx: CanvasRenderingContext2D, a: Annotation, dc: DrawContext): void {
  const { iw, ih } = dc;
  const unit = annotationUnit(iw, ih);
  ctx.save();
  switch (a.type) {
    case "blur":
    case "pixelate":
      break;
    case "arrow": {
      const x1 = a.x1 * iw;
      const y1 = a.y1 * ih;
      const x2 = a.x2 * iw;
      const y2 = a.y2 * ih;
      const len = Math.hypot(x2 - x1, y2 - y1);
      const w = a.width * unit;
      if (len < 0.5) break;
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      const head = Math.min(len * 0.6, w * 3.4);
      const half = head * 0.58;
      const bx = x2 - ux * head;
      const by = y2 - uy * head;
      ctx.strokeStyle = a.color;
      ctx.fillStyle = a.color;
      ctx.lineWidth = w;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2 - ux * head * 0.8, y2 - uy * head * 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(bx - uy * half, by + ux * half);
      ctx.lineTo(bx + uy * half, by - ux * half);
      ctx.closePath();
      ctx.lineJoin = "round";
      ctx.lineWidth = w * 0.4;
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "rect":
    case "ellipse": {
      const b = annBounds(a, iw, ih);
      const w = a.width * unit;
      ctx.beginPath();
      if (a.type === "rect") roundRectPath(ctx, b.x, b.y, b.w, b.h, w * 1.3);
      else ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
      if (a.fill) {
        ctx.fillStyle = rgba(a.color, 0.2);
        ctx.fill();
      }
      ctx.strokeStyle = a.color;
      ctx.lineWidth = w;
      ctx.lineJoin = "round";
      ctx.stroke();
      break;
    }
    case "highlight": {
      const b = annBounds(a, iw, ih);
      ctx.globalCompositeOperation = dc.lightImage ? "multiply" : "screen";
      ctx.fillStyle = rgba(a.color, dc.lightImage ? 0.6 : 0.42);
      ctx.beginPath();
      roundRectPath(ctx, b.x, b.y, b.w, b.h, Math.min(b.w, b.h) * 0.12);
      ctx.fill();
      break;
    }
    case "text": {
      const m = textMetrics(a, unit);
      const b = annBounds(a, iw, ih);
      const contrast = readableOn(a.color);
      ctx.font = m.font;
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      if (a.bg) {
        ctx.fillStyle = a.color;
        ctx.beginPath();
        roundRectPath(ctx, b.x, b.y, b.w, b.h, m.fs * 0.38);
        ctx.fill();
      } else {
        ctx.strokeStyle = rgba(contrast, 0.85);
        ctx.lineWidth = m.fs * 0.16;
        ctx.lineJoin = "round";
      }
      ctx.fillStyle = a.bg ? contrast : a.color;
      m.lines.forEach((line, i) => {
        ctx.direction = textDirection(line);
        ctx.textAlign = ctx.direction === "rtl" ? "right" : "left";
        const tx = b.x + m.padX + (ctx.direction === "rtl" ? m.width : 0);
        const ty = b.y + m.padY + i * m.lineH + m.fs * 0.94;
        if (!a.bg) ctx.strokeText(line, tx, ty);
        ctx.fillText(line, tx, ty);
      });
      break;
    }
    case "step": {
      const d = a.size * unit;
      const cx = a.x * iw;
      const cy = a.y * ih;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(cx, cy, d / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(readableOn(a.color), 0.9);
      ctx.lineWidth = d * 0.07;
      ctx.beginPath();
      ctx.arc(cx, cy, d / 2 - d * 0.035, 0, Math.PI * 2);
      ctx.stroke();
      const label = String(a.n);
      ctx.fillStyle = readableOn(a.color);
      ctx.font = `700 ${(d * (label.length > 1 ? 0.44 : 0.54)).toFixed(2)}px ${fontStack("sans")}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, cx, cy + d * 0.03);
      break;
    }
  }
  ctx.restore();
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** `p` and `tolerance` are in screenshot pixels. */
export function hitTest(a: Annotation, p: Point, iw: number, ih: number, tolerance: number): boolean {
  if (a.type === "arrow") {
    const unit = annotationUnit(iw, ih);
    return distToSegment(p, { x: a.x1 * iw, y: a.y1 * ih }, { x: a.x2 * iw, y: a.y2 * ih }) <= (a.width * unit) / 2 + tolerance;
  }
  const b = annBounds(a, iw, ih);
  if (a.type === "step") return Math.hypot(p.x - (b.x + b.w / 2), p.y - (b.y + b.h / 2)) <= b.w / 2 + tolerance;
  return p.x >= b.x - tolerance && p.x <= b.x + b.w + tolerance && p.y >= b.y - tolerance && p.y <= b.y + b.h + tolerance;
}

export type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "p1" | "p2" | "size";

export function annHandles(a: Annotation, iw: number, ih: number): { id: HandleId; x: number; y: number }[] {
  if (a.type === "arrow") {
    return [
      { id: "p1", x: a.x1 * iw, y: a.y1 * ih },
      { id: "p2", x: a.x2 * iw, y: a.y2 * ih },
    ];
  }
  const b = annBounds(a, iw, ih);
  if (a.type === "text" || a.type === "step") return [{ id: "size", x: b.x + b.w, y: b.y + b.h }];
  const mx = b.x + b.w / 2;
  const my = b.y + b.h / 2;
  return [
    { id: "nw", x: b.x, y: b.y },
    { id: "n", x: mx, y: b.y },
    { id: "ne", x: b.x + b.w, y: b.y },
    { id: "e", x: b.x + b.w, y: my },
    { id: "se", x: b.x + b.w, y: b.y + b.h },
    { id: "s", x: mx, y: b.y + b.h },
    { id: "sw", x: b.x, y: b.y + b.h },
    { id: "w", x: b.x, y: my },
  ];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Resizes `start` (the annotation as it was when the drag began) towards `p`, a screenshot fraction. */
export function resizeAnnotation(start: Annotation, handle: HandleId, p: Point, iw: number, ih: number): Annotation {
  if (start.type === "arrow") {
    return handle === "p1" ? { ...start, x1: p.x, y1: p.y } : { ...start, x2: p.x, y2: p.y };
  }
  if (start.type === "text") {
    const b = annBounds(start, iw, ih);
    const ratio = Math.hypot(p.x * iw - b.x, p.y * ih - b.y) / Math.max(1, Math.hypot(b.w, b.h));
    return { ...start, size: clamp(Math.round(start.size * ratio), 10, 240) };
  }
  if (start.type === "step") {
    const unit = annotationUnit(iw, ih);
    const dist = Math.hypot(p.x * iw - start.x * iw, p.y * ih - start.y * ih);
    return { ...start, size: clamp(Math.round((dist * Math.SQRT2) / unit), 18, 240) };
  }
  let x0 = start.x;
  let y0 = start.y;
  let x1 = start.x + start.w;
  let y1 = start.y + start.h;
  if (handle.includes("w")) x0 = p.x;
  if (handle.includes("e")) x1 = p.x;
  if (handle.includes("n")) y0 = p.y;
  if (handle.includes("s")) y1 = p.y;
  return { ...start, x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
}

export function moveAnnotation(start: Annotation, dx: number, dy: number): Annotation {
  if (start.type === "arrow") return { ...start, x1: start.x1 + dx, y1: start.y1 + dy, x2: start.x2 + dx, y2: start.y2 + dy };
  return { ...start, x: start.x + dx, y: start.y + dy };
}

/** Grows or shrinks an annotation by a step, for keyboard resizing. */
export function nudgeSize(a: Annotation, dw: number, dh: number): Annotation {
  if (a.type === "arrow") return { ...a, x2: a.x2 + dw, y2: a.y2 + dh };
  if (a.type === "text" || a.type === "step") return { ...a, size: clamp(a.size + Math.sign(dw || dh) * 2, 10, 240) };
  return { ...a, w: Math.max(0.005, a.w + dw), h: Math.max(0.005, a.h + dh) };
}

export function annotationLabel(a: Annotation): string {
  if (a.type === "text") return t("Text: {text}", { text: graphemes(a.text.split("\n")[0]).slice(0, 24).join("") || t("(empty)") });
  if (a.type === "step") return t("Step {number}", { number: a.n });
  return t(toolLabels[a.type]);
}

/** A sensibly sized annotation placed at a point, for a click without a drag or for the keyboard. */
export function defaultAnnotationAt(type: AnnotationType, x: number, y: number, color: string, existing: Annotation[], iw: number, ih: number): Annotation {
  const a = createAnnotation(type, x, y, color, existing);
  const unit = annotationUnit(iw, ih);
  if (a.type === "arrow") {
    const len = 0.16 * Math.min(iw, ih);
    return { ...a, x1: x - len / iw, y1: y + len / ih, x2: x, y2: y };
  }
  if (a.type === "text" || a.type === "step") return a;
  const bw = (a.type === "rect" || a.type === "ellipse" ? 0.26 : 0.3) * iw;
  const bh =
    a.type === "highlight"
      ? Math.max(0.045 * ih, 30 * unit)
      : a.type === "rect" || a.type === "ellipse"
        ? Math.min(bw * 0.55, ih * 0.5)
        : Math.max(0.06 * ih, 40 * unit);
  return { ...a, x: x - bw / iw / 2, y: y - bh / ih / 2, w: bw / iw, h: bh / ih };
}
