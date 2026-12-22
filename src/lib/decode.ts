import { loadImage, reducedImage } from "./shot/image";
import type { ShotImage } from "./shot/types";

/**
 * Decoded pictures take thirty times the room of their files, so only the ones used last are kept. A
 * picture that has to be decoded again is there within a moment.
 */
const KEEP = 4;
type Decoded = { image: ShotImage; reduced: boolean };
const kept = new Map<Blob, Promise<Decoded>>();

export function decode(blob: Blob, name: string): Promise<Decoded> {
  const work = kept.get(blob) ?? loadImage(blob, name);
  kept.delete(blob);
  kept.set(blob, work);
  work.catch(() => kept.delete(blob));
  for (const oldest of kept.keys()) {
    if (kept.size <= KEEP) break;
    kept.delete(oldest);
  }
  return work;
}

/** Side of the small copies, enough for the prints on the skirting board. */
const SMALL = 420;
const small = new WeakMap<Blob, Promise<ShotImage>>();
let queue: Promise<unknown> = Promise.resolve();

/** A small copy for a print. They are made one after the other, so sixty screenshots never have to fit into memory at once. */
export function decodeSmall(blob: Blob, name: string): Promise<ShotImage> {
  const known = small.get(blob);
  if (known) return known;
  const work = queue.then(() => decode(blob, name)).then(({ image }) => reducedImage(image, SMALL));
  queue = work.catch(() => undefined);
  small.set(blob, work);
  return work;
}
