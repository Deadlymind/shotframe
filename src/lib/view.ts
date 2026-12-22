import { clamp } from "./shot/geometry";
import type { Point } from "./shot/types";

type Size = { w: number; h: number };

/**
 * What is seen of a picture: how many pixels of the page one of its own takes, and which spot of it is in the
 * middle of the room, from 0 to 1. A zoom of 0 stands for the whole picture, however large that may be.
 */
export type View = { zoom: number; x: number; y: number };
export const WHOLE: View = { zoom: 0, x: 0.5, y: 0.5 };

/** The picture, the room it hangs in, the zoom at which it just fits, and the largest one. */
export type Sight = { canvas: Size; room: Size; fit: number; most: number };

/** Keeps the room filled with the picture. Almost the whole picture is the whole picture. */
export function onPicture({ zoom, x, y }: View, { canvas, room, fit, most }: Sight): View {
  if (zoom < fit * 1.04) return WHOLE;
  const near = Math.min(zoom, most);
  const hold = (spot: number, size: number, space: number) => {
    const half = space / (size * near) / 2;
    return half >= 0.5 ? 0.5 : clamp(spot, half, 1 - half);
  };
  return { zoom: near, x: hold(x, canvas.w, room.w), y: hold(y, canvas.h, room.h) };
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
