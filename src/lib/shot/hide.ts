import { blurredRegion, pixelatedRegion, type RegionCache } from "./blur";
import { annotationUnit } from "./geometry";
import type { Annotation, Rect, RedactAnn, ShotImage } from "./types";

/**
 * What hides may only ever hide more. So nothing is painted over the screenshot: a copy of it is made in which the
 * hidden pixels no longer exist, and the frame, the lens and the file only ever get to see that copy.
 *
 * Covers go into the copy first, so that no blur spreads what they hide into the pixels around them, and once
 * more at the end, so that nothing lies over them. Blur and pixelation are computed from the copy as it stands and
 * never from the original: a weak blur over strong pixelation takes a little more away and brings nothing back.
 */

export function isRedaction(a: Annotation): a is RedactAnn {
  return a.type === "blur" || a.type === "pixelate" || a.type === "cover";
}

/** One hidden area in whole picture pixels. `amount` is the size of a block, or the radius of the blur. */
export type Veil = { type: RedactAnn["type"]; area: Rect; amount: number; color: string };

/** All pixels that an area touches, so that none on its edge stays half visible. Null outside the picture. */
export function touched(r: Rect, iw: number, ih: number): Rect | null {
  const x0 = Math.max(0, Math.floor(r.x));
  const y0 = Math.max(0, Math.floor(r.y));
  const x1 = Math.min(iw, Math.ceil(r.x + r.w));
  const y1 = Math.min(ih, Math.ceil(r.y + r.h));
  return x1 - x0 >= 1 && y1 - y0 >= 1 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/**
 * What hides something, in the order in which it is applied: blur and pixelation as the marks lie, covers last.
 * `more` is how many pixels go around each area as well.
 */
export function veilsOf(annotations: readonly Annotation[], iw: number, ih: number, more = 0): Veil[] {
  const unit = annotationUnit(iw, ih);
  const veils = annotations.filter(isRedaction).flatMap(({ type, x, y, w, h, strength, color }): Veil[] => {
    const area = touched({ x: x * iw - more, y: y * ih - more, w: w * iw + 2 * more, h: h * ih + 2 * more }, iw, ih);
    if (!area) return [];
    if (type === "cover") return [{ type, area, amount: 0, color }];
    return [{ type, area, amount: type === "pixelate" ? Math.max(4, strength * unit) : Math.max(2, strength * unit * 1.1), color: "" }];
  });
  return [...veils.filter(({ type }) => type !== "cover"), ...veils.filter(({ type }) => type === "cover")];
}

const meet = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** A blurred or pixelated area together with everything that has changed the pixels it is computed from. */
export function groundOf(veils: readonly Veil[], index: number): Veil[] {
  const ground = [veils[index]];
  for (let i = index - 1; i >= 0; i--) if (ground.some(({ area }) => meet(area, veils[i].area))) ground.unshift(veils[i]);
  return [...ground, ...veils.filter((veil) => veil.type === "cover" && ground.some(({ area }) => meet(area, veil.area)))];
}

/** The copy, and what was hidden in it, so that the next one only has to mend the areas that were touched. */
export type HiddenCopy = { canvas: HTMLCanvasElement; version: number; veils: readonly Veil[]; state: string };

/** The screenshot without what is hidden. `last` is the copy from the last drawing, and it is used again. */
export function hiddenCopy(image: ShotImage, veils: readonly Veil[], last: HiddenCopy | null, regions?: RegionCache): HiddenCopy {
  const state = JSON.stringify(veils);
  const same = last?.version === image.version ? last : null;
  if (same?.state === state) return same;
  const canvas = last?.canvas ?? document.createElement("canvas");
  if (!same) {
    canvas.width = image.width;
    canvas.height = image.height;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  // Without the copy there is no picture either: the original must not stand in for it.
  if (!ctx) throw new Error("This browser could not create a canvas.");

  const original = ({ x, y, w, h }: Rect) => {
    ctx.clearRect(x, y, w, h);
    ctx.drawImage(image.source, x, y, w, h, x, y, w, h);
  };
  const cover = ({ area: { x, y, w, h }, color }: Veil) => {
    ctx.clearRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  if (same) for (const { area } of same.veils) original(area);
  else original({ x: 0, y: 0, w: image.width, h: image.height });

  for (const veil of veils) if (veil.type === "cover") cover(veil);
  veils.forEach((veil, i) => {
    if (veil.type === "cover") {
      cover(veil);
      return;
    }
    const { x, y, w, h } = veil.area;
    const make = () => (veil.type === "pixelate" ? pixelatedRegion : blurredRegion)(canvas, { sx: x, sy: y, sw: w, sh: h }, veil.amount);
    const small = regions ? regions.get(`${image.version}:${JSON.stringify(groundOf(veils, i))}`, make) : make();
    ctx.clearRect(x, y, w, h);
    ctx.imageSmoothingEnabled = veil.type === "blur";
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small, x, y, w, h);
  });
  return { canvas, version: image.version, veils, state };
}
