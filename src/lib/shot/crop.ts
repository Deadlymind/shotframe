import { annotationUnit } from "./geometry";
import type { Annotation, Rect } from "./types";

/** A crop is kept as fractions of the whole picture, next to the untouched original. */

export const WHOLE: Rect = { x: 0, y: 0, w: 1, h: 1 };

type Size = { width: number; height: number };

/** The crop in whole pixels, inside the picture and at least one pixel large. */
export function cropPixels({ width, height }: Size, crop: Rect | null): Rect {
  if (!crop) return { x: 0, y: 0, w: width, h: height };
  const x = Math.min(width - 1, Math.max(0, Math.round(crop.x * width)));
  const y = Math.min(height - 1, Math.max(0, Math.round(crop.y * height)));
  const w = Math.max(1, Math.min(width - x, Math.round(crop.w * width)));
  const h = Math.max(1, Math.min(height - y, Math.round(crop.h * height)));
  return { x, y, w, h };
}

/** Null for a crop that keeps everything, so that "no crop" is written one way only. */
export function tidyCrop(size: Size, crop: Rect | null): Rect | null {
  if (!crop) return null;
  const { x, y, w, h } = cropPixels(size, crop);
  if (x === 0 && y === 0 && w === size.width && h === size.height) return null;
  return { x: x / size.width, y: y / size.height, w: w / size.width, h: h / size.height };
}

/** A crop inside another crop, as a crop of the whole picture. */
export function within(outer: Rect | null, inner: Rect): Rect {
  const o = outer ?? WHOLE;
  return { x: o.x + inner.x * o.w, y: o.y + inner.y * o.h, w: inner.w * o.w, h: inner.h * o.h };
}

const round = (v: number, to: number) => Math.round(v * to) / to;

/**
 * Marks are stored relative to the part that shows. When that part changes, this keeps every mark on
 * the same pixels and at the same size.
 */
export function remapAnnotations(annotations: readonly Annotation[], size: Size, from: Rect | null, to: Rect | null): Annotation[] {
  const a = cropPixels(size, from);
  const b = cropPixels(size, to);
  if (a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h) return [...annotations];
  const x = (v: number) => round((a.x + v * a.w - b.x) / b.w, 1e6);
  const y = (v: number) => round((a.y + v * a.h - b.y) / b.h, 1e6);
  const w = (v: number) => round((v * a.w) / b.w, 1e6);
  const h = (v: number) => round((v * a.h) / b.h, 1e6);
  const grow = annotationUnit(a.w, a.h) / annotationUnit(b.w, b.h);
  const sized = (v: number) => round(v * grow, 100);
  return annotations.map((mark): Annotation => {
    switch (mark.type) {
      case "arrow":
        return { ...mark, x1: x(mark.x1), y1: y(mark.y1), x2: x(mark.x2), y2: y(mark.y2), width: sized(mark.width) };
      case "rect":
      case "ellipse":
        return { ...mark, x: x(mark.x), y: y(mark.y), w: w(mark.w), h: h(mark.h), width: sized(mark.width) };
      case "blur":
      case "pixelate":
      case "cover":
        return { ...mark, x: x(mark.x), y: y(mark.y), w: w(mark.w), h: h(mark.h), strength: sized(mark.strength) };
      case "highlight":
      case "spotlight":
        return { ...mark, x: x(mark.x), y: y(mark.y), w: w(mark.w), h: h(mark.h) };
      case "magnifier":
        return { ...mark, x: x(mark.x), y: y(mark.y), sx: x(mark.sx), sy: y(mark.sy), size: sized(mark.size) };
      case "text":
      case "step":
        return { ...mark, x: x(mark.x), y: y(mark.y), size: sized(mark.size) };
    }
  });
}
