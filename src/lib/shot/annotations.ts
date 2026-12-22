import { readableOn, rgba } from "./color";
import { createAnnotation, fontStack, toolLabels } from "./defaults";
import { annotationUnit, clamp, getMeasureCtx, type Layout } from "./geometry";
import { type FrameInsets, roundRectPath } from "./frames";
import { isRedaction } from "./hide";
import { graphemes, textDirection } from "./text";
import { t } from "../../i18n";
import type { Annotation, AnnotationType, BoxAnn, MagnifierAnn, Point, Rect, SpotlightAnn, TextAnn } from "./types";

/** Everything here works in screenshot pixels: (0, 0) is the screenshot's top-left corner. */

export function isBox(a: Annotation): a is BoxAnn {
  return a.type === "rect" || a.type === "ellipse" || a.type === "highlight" || a.type === "spotlight" || isRedaction(a);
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
    case "step":
    case "magnifier": {
      const d = a.size * unit;
      return { x: a.x * iw - d / 2, y: a.y * ih - d / 2, w: d, h: d };
    }
    default:
      return { x: a.x * iw, y: a.y * ih, w: a.w * iw, h: a.h * ih };
  }
}

const ARROW_HEAD = 3.4;
const ARROW_HEAD_HALF = 0.58;
const LENS_LINE = 3;

/** Where the ring lies that shows what a lens enlarges. */
const ringOf = (a: MagnifierAnn, iw: number, ih: number) => ({ x: a.sx * iw, y: a.sy * ih, r: (a.size * annotationUnit(iw, ih)) / 2 / a.zoom });

/** Everything a mark paints, with its outline: marks may hang over the edge of the screenshot, and there has to be room for them. */
export function paintedBounds(a: Annotation, iw: number, ih: number): Rect {
  const unit = annotationUnit(iw, ih);
  const { x, y, w, h } = annBounds(a, iw, ih);
  const grown = (by: number): Rect => ({ x: x - by, y: y - by, w: w + 2 * by, h: h + 2 * by });
  switch (a.type) {
    case "arrow":
      return grown(a.width * unit * (ARROW_HEAD * ARROW_HEAD_HALF + 0.2));
    case "rect":
    case "ellipse":
      return grown((a.width * unit) / 2);
    case "magnifier": {
      const lens = grown(LENS_LINE * unit * 1.7);
      const ring = ringOf(a, iw, ih);
      const reach = ring.r + LENS_LINE * unit;
      const left = Math.min(lens.x, ring.x - reach);
      const top = Math.min(lens.y, ring.y - reach);
      return { x: left, y: top, w: Math.max(lens.x + lens.w, ring.x + reach) - left, h: Math.max(lens.y + lens.h, ring.y + reach) - top };
    }
    default:
      return { x, y, w, h };
  }
}

/**
 * How far marks hang over the card on each side, in card units. A tilted card only grows as far as that does not
 * bring its nearest corner behind the camera.
 */
export function overhang(annotations: readonly Annotation[], { cardW, cardH, image, imageW, imageH, s, magnify }: Layout): FrameInsets {
  const most = Math.min(2, 0.92 / (1 - 1 / magnify) - 1) / 2;
  const over = { l: 0, t: 0, r: 0, b: 0 };
  for (const mark of annotations) {
    // These belong to the screenshot and end where it ends.
    if (isRedaction(mark) || mark.type === "spotlight" || mark.type === "highlight") continue;
    const { x, y, w, h } = paintedBounds(mark, imageW, imageH);
    over.l = Math.max(over.l, -image.x - x * s);
    over.t = Math.max(over.t, -image.y - y * s);
    over.r = Math.max(over.r, image.x + (x + w) * s - cardW);
    over.b = Math.max(over.b, image.y + (y + h) * s - cardH);
  }
  return { l: Math.min(over.l, most * cardW), t: Math.min(over.t, most * cardH), r: Math.min(over.r, most * cardW), b: Math.min(over.b, most * cardH) };
}

/** What the marks are drawn from. `picture` is the screenshot without what is hidden in it, never the original. */
export type DrawContext = { picture: HTMLCanvasElement | null; edgeColor: string; iw: number; ih: number; lightImage: boolean };

function lightPath(ctx: CanvasRenderingContext2D, a: SpotlightAnn, iw: number, ih: number): void {
  const b = annBounds(a, iw, ih);
  if (a.round) ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
  else roundRectPath(ctx, b.x, b.y, b.w, b.h, Math.min(8 * annotationUnit(iw, ih), Math.min(b.w, b.h) / 2));
}

/** Dims the picture once, with a hole for every spotlight. Two lights that overlap both stay bright. */
export function drawSpotlights(ctx: CanvasRenderingContext2D, annotations: readonly Annotation[], dc: DrawContext): void {
  const lights = annotations.filter((a): a is SpotlightAnn => a.type === "spotlight" && a.w > 0 && a.h > 0);
  if (!lights.length) return;
  const { iw, ih } = dc;
  ctx.save();
  // Each clip keeps what is outside one light, so together they keep what is outside all of them.
  for (const light of lights) {
    ctx.beginPath();
    ctx.rect(0, 0, iw, ih);
    lightPath(ctx, light, iw, ih);
    ctx.clip("evenodd");
  }
  ctx.fillStyle = `rgba(12, 13, 38, ${(Math.max(...lights.map((light) => light.strength)) / 100).toFixed(3)})`;
  ctx.fillRect(0, 0, iw, ih);
  ctx.restore();
}

/** A lens over the screenshot. What other marks hide is not in its picture, so it cannot enlarge it. */
function drawMagnifier(ctx: CanvasRenderingContext2D, a: MagnifierAnn, dc: DrawContext): void {
  const { iw, ih, picture } = dc;
  const unit = annotationUnit(iw, ih);
  const cx = a.x * iw;
  const cy = a.y * ih;
  const { x: sx, y: sy, r: sr } = ringOf(a, iw, ih);
  const r = (a.size * unit) / 2;
  const apart = Math.hypot(cx - sx, cy - sy);
  const line = LENS_LINE * unit;
  if (apart > r) {
    // Two lines that touch both circles, from the small ring to the lens.
    const turn = Math.atan2(cy - sy, cx - sx);
    const lean = Math.acos(Math.max(-1, Math.min(1, (sr - r) / apart)));
    ctx.beginPath();
    for (const side of [lean, -lean]) {
      ctx.moveTo(sx + Math.cos(turn + side) * sr, sy + Math.sin(turn + side) * sr);
      ctx.lineTo(cx + Math.cos(turn + side) * r, cy + Math.sin(turn + side) * r);
    }
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = line * 2;
    ctx.stroke();
    ctx.strokeStyle = a.color;
    ctx.lineWidth = line * 0.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = line * 2;
    ctx.stroke();
    ctx.strokeStyle = a.color;
    ctx.lineWidth = line;
    ctx.stroke();
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = dc.edgeColor;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.translate(cx, cy);
  ctx.scale(a.zoom, a.zoom);
  ctx.translate(-sx, -sy);
  if (picture) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // Only the part under the lens: a whole large screenshot drawn enlarged would be slow.
    const x0 = Math.max(0, Math.floor(sx - sr) - 1);
    const y0 = Math.max(0, Math.floor(sy - sr) - 1);
    const x1 = Math.min(iw, Math.ceil(sx + sr) + 1);
    const y1 = Math.min(ih, Math.ceil(sy + sr) + 1);
    if (x1 > x0 && y1 > y0) ctx.drawImage(picture, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = line * 3.4;
  ctx.stroke();
  ctx.strokeStyle = a.color;
  ctx.lineWidth = line * 1.7;
  ctx.stroke();
}

/** Draws one mark. What hides and what dims is not drawn here: it belongs to the picture below the marks. */
export function drawAnnotation(ctx: CanvasRenderingContext2D, a: Annotation, dc: DrawContext): void {
  const { iw, ih } = dc;
  const unit = annotationUnit(iw, ih);
  ctx.save();
  switch (a.type) {
    case "blur":
    case "pixelate":
    case "cover":
    case "spotlight":
      break;
    case "magnifier":
      drawMagnifier(ctx, a, dc);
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
      const head = Math.min(len * 0.6, w * ARROW_HEAD);
      const half = head * ARROW_HEAD_HALF;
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

/**
 * Whether a click at `p` means this mark. `p` and `tolerance` are in screenshot pixels. A shape without a
 * fill and a spotlight are only hit on their outline, unless `inside` says that their middle counts too.
 */
export function hitTest(a: Annotation, p: Point, iw: number, ih: number, tolerance: number, inside = true): boolean {
  const unit = annotationUnit(iw, ih);
  if (a.type === "arrow") {
    return distToSegment(p, { x: a.x1 * iw, y: a.y1 * ih }, { x: a.x2 * iw, y: a.y2 * ih }) <= (a.width * unit) / 2 + tolerance;
  }
  const b = annBounds(a, iw, ih);
  if (a.type === "step" || a.type === "magnifier") return Math.hypot(p.x - (b.x + b.w / 2), p.y - (b.y + b.h / 2)) <= b.w / 2 + tolerance;
  const within = (by: number) => p.x >= b.x - by && p.x <= b.x + b.w + by && p.y >= b.y - by && p.y <= b.y + b.h + by;
  if (!within(tolerance)) return false;
  const hollow = a.type === "spotlight" || ((a.type === "rect" || a.type === "ellipse") && !a.fill);
  if (!hollow || inside) return true;
  const band = tolerance + (a.type === "spotlight" ? 0 : (a.width * unit) / 2);
  if (a.type === "ellipse" || (a.type === "spotlight" && a.round)) {
    const rx = b.w / 2;
    const ry = b.h / 2;
    const far = Math.hypot((p.x - b.x - rx) / Math.max(1, rx), (p.y - b.y - ry) / Math.max(1, ry));
    return Math.abs(far - 1) * Math.min(rx, ry) <= band;
  }
  return !within(-band);
}

/** The mark a click means: the topmost one that is really under it, or else the one it is inside of. */
export function annotationAt(annotations: readonly Annotation[], p: Point, iw: number, ih: number, tolerance: number): Annotation | null {
  const topFirst = [...annotations].reverse();
  return topFirst.find((a) => hitTest(a, p, iw, ih, tolerance, false)) ?? topFirst.find((a) => hitTest(a, p, iw, ih, tolerance)) ?? null;
}

export type HandleId = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "p1" | "p2" | "size" | "source";

export function annHandles(a: Annotation, iw: number, ih: number): { id: HandleId; x: number; y: number }[] {
  if (a.type === "arrow") {
    return [
      { id: "p1", x: a.x1 * iw, y: a.y1 * ih },
      { id: "p2", x: a.x2 * iw, y: a.y2 * ih },
    ];
  }
  const b = annBounds(a, iw, ih);
  if (a.type === "text" || a.type === "step") return [{ id: "size", x: b.x + b.w, y: b.y + b.h }];
  if (a.type === "magnifier") {
    const reach = (b.w / 2) * Math.SQRT1_2;
    return [
      { id: "size", x: b.x + b.w / 2 + reach, y: b.y + b.h / 2 + reach },
      { id: "source", x: a.sx * iw, y: a.sy * ih },
    ];
  }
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
  if (start.type === "magnifier") {
    if (handle === "source") return { ...start, sx: clamp(p.x, 0, 1), sy: clamp(p.y, 0, 1) };
    const far = Math.hypot((p.x - start.x) * iw, (p.y - start.y) * ih);
    return { ...start, size: clamp(Math.round((far * 2) / annotationUnit(iw, ih)), 60, 800) };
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
  if (a.type === "magnifier") return { ...a, size: clamp(a.size + Math.sign(dw || dh) * 10, 60, 800) };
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
  if (a.type === "magnifier") {
    // The lens hangs next to the spot it enlarges, on the side with more room.
    const reach = (a.size * unit) / 2 / a.zoom + (a.size * unit) / 2 + 30 * unit;
    const lx = x + ((x < 0.5 ? 1 : -1) * reach * 0.8) / iw;
    const ly = y + ((y < 0.5 ? 1 : -1) * reach * 0.6) / ih;
    return { ...a, x: clamp(lx, 0, 1), y: clamp(ly, 0, 1) };
  }
  const bw = (a.type === "rect" || a.type === "ellipse" ? 0.26 : 0.3) * iw;
  const bh =
    a.type === "highlight"
      ? Math.max(0.045 * ih, 30 * unit)
      : a.type === "rect" || a.type === "ellipse" || a.type === "spotlight"
        ? Math.min(bw * 0.55, ih * 0.5)
        : Math.max(0.06 * ih, 40 * unit);
  return { ...a, x: x - bw / iw / 2, y: y - bh / ih / 2, w: bw / iw, h: bh / ih };
}

/**
 * Where a drag from `from` to `to` ends while Shift is held: an arrow keeps to steps of 45 degrees, and
 * everything else is as high as it is wide. All in fractions of the picture.
 */
export function evenly(type: AnnotationType, from: Point, to: Point, iw: number, ih: number): Point {
  const dx = (to.x - from.x) * iw;
  const dy = (to.y - from.y) * ih;
  if (type === "arrow") {
    const step = Math.PI / 4;
    const turn = Math.round(Math.atan2(dy, dx) / step) * step;
    const length = Math.hypot(dx, dy);
    return { x: from.x + (Math.cos(turn) * length) / iw, y: from.y + (Math.sin(turn) * length) / ih };
  }
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return { x: from.x + ((dx < 0 ? -1 : 1) * side) / iw, y: from.y + ((dy < 0 ? -1 : 1) * side) / ih };
}
