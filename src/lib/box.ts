import type { Point, Rect } from "./shot/types";

/** The part of a box that somebody has hold of: one or two of n, e, s and w, or null for the box itself. */
export type BoxGrip = string | null;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Moves or resizes a box by a distance and keeps it inside the picture. All in fractions of the picture. */
export function reshape(box: Rect, grip: BoxGrip, dx: number, dy: number, least: Point = { x: 0.03, y: 0.03 }): Rect {
  if (!grip) return { ...box, x: clamp(box.x + dx, 0, 1 - box.w), y: clamp(box.y + dy, 0, 1 - box.h) };
  let [x0, y0, x1, y1] = [box.x, box.y, box.x + box.w, box.y + box.h];
  if (grip.includes("w")) x0 = clamp(x0 + dx, 0, x1 - least.x);
  if (grip.includes("e")) x1 = clamp(x1 + dx, x0 + least.x, 1);
  if (grip.includes("n")) y0 = clamp(y0 + dy, 0, y1 - least.y);
  if (grip.includes("s")) y1 = clamp(y1 + dy, y0 + least.y, 1);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
