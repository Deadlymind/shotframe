import type { Rect } from "./types";

/** Reads a part of the picture as RGBA. Strips are asked for one by one, so a large picture is never read whole. */
export type ReadPixels = (x: number, y: number, w: number, h: number) => Uint8ClampedArray;

const STRIP = 24;
/** A picture is never trimmed to less than this many pixels a side. */
const LEAST = 16;

/** Whether all pixels but a few stray ones look like `ref`. */
function lineMatches(data: Uint8ClampedArray, start: number, step: number, count: number, ref: ArrayLike<number>, tolerance: number): boolean {
  let strays = Math.floor(count * 0.002);
  for (let i = 0; i < count; i++) {
    const p = start + i * step;
    const a = data[p + 3];
    // Two invisible pixels are the same, whatever colour they carry.
    const same =
      (a < 8 && ref[3] < 8) ||
      (Math.abs(data[p] - ref[0]) <= tolerance && Math.abs(data[p + 1] - ref[1]) <= tolerance && Math.abs(data[p + 2] - ref[2]) <= tolerance && Math.abs(a - ref[3]) <= tolerance);
    if (!same && --strays < 0) return false;
  }
  return true;
}

/**
 * How much of each side is one plain colour, as fractions of the picture that remain. Returns null when
 * there is nothing to trim, or when the whole picture is plain.
 */
export function trimmedRect(read: ReadPixels, width: number, height: number, tolerance = 10): Rect | null {
  const sweep = (across: boolean, fromEnd: boolean, x0: number, x1: number): number => {
    const length = across ? height : width;
    let ref: number[] | null = null;
    for (let done = 0; done < length; done += STRIP) {
      const size = Math.min(STRIP, length - done);
      const at = fromEnd ? length - done - size : done;
      const data = across ? read(x0, at, x1 - x0, size) : read(at, x0, size, x1 - x0);
      for (let i = 0; i < size; i++) {
        const line = fromEnd ? size - 1 - i : i;
        const start = across ? line * (x1 - x0) * 4 : line * 4;
        ref ??= Array.from(data.subarray(start, start + 4));
        if (!lineMatches(data, start, across ? 4 : size * 4, x1 - x0, ref, tolerance)) return done + i;
      }
    }
    return length;
  };
  const top = sweep(true, false, 0, width);
  if (top >= height) return null;
  const bottom = sweep(true, true, 0, width);
  const y1 = height - bottom;
  // The sides are measured between the trimmed top and bottom, where the content is.
  const left = sweep(false, false, top, y1);
  const right = sweep(false, true, top, y1);
  if (top + bottom + left + right === 0) return null;
  const w = width - left - right;
  const h = y1 - top;
  if (w < LEAST || h < LEAST) return null;
  return { x: left / width, y: top / height, w: w / width, h: h / height };
}
