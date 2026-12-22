import { clamp } from "./shot/geometry";
import type { Point, Rect } from "./shot/types";

type Size = { w: number; h: number };

/**
 * What is seen of a picture: how many pixels of the page one of its own takes, and which spot of it is in the
 * middle of the room, from 0 to 1. A zoom of 0 stands for the whole picture, however large that may be.
 */
export type View = { zoom: number; x: number; y: number };
export const WHOLE: View = { zoom: 0, x: 0.5, y: 0.5 };
const AIR = 1.04;

/** The picture, the room it hangs in, the zoom at which it just fits, and the largest one. */
export type Sight = { canvas: Size; room: Size; fit: number; most: number };

/**
 * Keeps the place covered where the whole picture hung, so that nobody loses it on the wall. No more than that:
 * what is under the pointer can then stay there at every zoom, also beside a picture that is narrower than the
 * room. Almost the whole picture is the whole picture.
 */
export function onPicture({ zoom, x, y }: View, { fit, most }: Sight): View {
  if (zoom < fit * 1.04) return WHOLE;
  const near = Math.min(zoom, most);
  const half = Math.min(0.5, fit / near / 2);
  return { zoom: near, x: clamp(x, half, 1 - half), y: clamp(y, half, 1 - half) };
}

/** The view in which a part of the picture is as large as the room allows, with a little air around it. */
export function closeTo({ x, y, w, h }: Rect, sight: Sight): View {
  const { canvas, room, most } = sight;
  const zoom = Math.min(room.w / (w * AIR), room.h / (h * AIR), most);
  return onPicture({ zoom, x: (x + w / 2) / canvas.w, y: (y + h / 2) / canvas.h }, sight);
}

/** What is seen of one side of the picture: how long that is, and how far its middle lies from the middle of the room. */
export function seenOf(size: number, spot: number, space: number): { size: number; shift: number } {
  const from = Math.max(-space / 2, -spot * size);
  const to = Math.min(space / 2, (1 - spot) * size);
  return { size: Math.max(0, to - from), shift: (from + to) / 2 };
}

/** Looks closer, or less close. What is `at` pixels from the middle of the room stays where it is. */
export function stepped(view: View, zoom: number, at: Point, sight: Sight): View {
  const { canvas, fit, most } = sight;
  const next = clamp(zoom, fit, most);
  const shift = 1 / (view.zoom || fit) - 1 / next;
  return onPicture({ zoom: next, x: view.x + (at.x * shift) / canvas.w, y: view.y + (at.y * shift) / canvas.h }, sight);
}

/** Moves the picture by pixels of the page. */
export function shifted(view: View, by: Point, sight: Sight): View {
  if (!view.zoom) return view;
  const { w, h } = sight.canvas;
  return onPicture({ ...view, x: view.x - by.x / (w * view.zoom), y: view.y - by.y / (h * view.zoom) }, sight);
}
