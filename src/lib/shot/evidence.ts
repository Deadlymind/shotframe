import type { Rect } from "./types";

/**
 * Looks into an exported picture for what a blurred, pixelated or covered area was meant to hide.
 * Everything works on plain pixel data of the original and of the opened file, both of the same size.
 */

type Pixels = { data: Uint8ClampedArray; width: number };

const apart = (a: ArrayLike<number>, i: number, r: number, g: number, b: number) => Math.abs(a[i] - r) + Math.abs(a[i + 1] - g) + Math.abs(a[i + 2] - b);

/**
 * The pixels of the letters inside an area: those that stand out from the most common colour there. Edges
 * that are half letter and half paper are left out, because a blur can produce their colour by chance.
 */
export function letterPixels({ data, width }: Pixels, area: Rect): Uint32Array {
  const counts = new Map<number, number>();
  const spots: number[] = [];
  for (let y = area.y; y < area.y + area.h; y++) {
    for (let x = area.x; x < area.x + area.w; x++) {
      const i = (y * width + x) * 4;
      spots.push(i);
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  let paper = 0;
  let most = 0;
  for (const [key, count] of counts) {
    if (count > most) {
      most = count;
      paper = key;
    }
  }
  const [r, g, b] = [paper >> 16, (paper >> 8) & 255, paper & 255];
  const strongest = spots.reduce((max, i) => Math.max(max, apart(data, i, r, g, b)), 0);
  if (strongest < 60) return new Uint32Array();
  return Uint32Array.from(spots.filter((i) => apart(data, i, r, g, b) >= strongest * 0.75));
}

/** How many of these pixels still have their colour in the opened file. */
export function survivors(original: ArrayLike<number>, opened: ArrayLike<number>, letters: Uint32Array, tolerance = 48): number {
  let left = 0;
  for (const i of letters) if (apart(opened, i, original[i], original[i + 1], original[i + 2]) <= tolerance) left += 1;
  return left;
}
