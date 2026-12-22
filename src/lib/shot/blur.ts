/**
 * Blur and pixelation done on pixel data, not with CSS or canvas filters, so the result is the
 * same in every browser and is baked into whatever is exported. Both work in the pixels of the
 * picture they are given and return a small canvas that the caller stretches over the region,
 * which makes the result independent of the preview or export resolution.
 */

function clampInt(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function blurPass(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number, horizontal: boolean): void {
  const win = r * 2 + 1;
  const lines = horizontal ? h : w;
  const len = horizontal ? w : h;
  const step = horizontal ? 4 : w * 4;
  for (let line = 0; line < lines; line++) {
    const start = horizontal ? line * w * 4 : line * 4;
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += src[start + clampInt(i, 0, len - 1) * step + c];
      for (let i = 0; i < len; i++) {
        dst[start + i * step + c] = sum / win;
        const leaving = clampInt(i - r, 0, len - 1);
        const entering = clampInt(i + r + 1, 0, len - 1);
        sum += src[start + entering * step + c] - src[start + leaving * step + c];
      }
    }
  }
}

/** Three box-blur passes, which is a close approximation of a Gaussian blur. */
export function boxBlur(data: Uint8ClampedArray, w: number, h: number, radius: number): void {
  const r = Math.max(1, Math.round(radius));
  const tmp = new Uint8ClampedArray(data.length);
  for (let pass = 0; pass < 3; pass++) {
    blurPass(data, tmp, w, h, r, true);
    blurPass(tmp, data, w, h, r, false);
  }
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export type SourceRegion = { sx: number; sy: number; sw: number; sh: number };

/** A blurred, reduced copy of a region of `source`. `radius` is in source pixels. */
export function blurredRegion(source: HTMLCanvasElement, region: SourceRegion, radius: number): HTMLCanvasElement {
  const { sx, sy, sw, sh } = region;
  let factor = Math.max(1, radius / 3);
  const maxPixels = 400_000;
  if ((sw / factor) * (sh / factor) > maxPixels) factor = Math.sqrt((sw * sh) / maxPixels);
  const tiny = makeCanvas(sw / factor, sh / factor);
  const ctx = tiny.getContext("2d", { willReadFrequently: true });
  if (!ctx) return tiny;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, tiny.width, tiny.height);
  if (radius > 0.01) {
    const img = ctx.getImageData(0, 0, tiny.width, tiny.height);
    const px = img.data;
    // Blur premultiplied colour, or transparent (black) neighbours darken the edges.
    for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3] / 255;
      if (a === 1) continue;
      px[i] *= a;
      px[i + 1] *= a;
      px[i + 2] *= a;
    }
    boxBlur(px, tiny.width, tiny.height, radius / factor);
    for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3];
      if (a > 0 && a < 255) {
        px[i] = (px[i] * 255) / a;
        px[i + 1] = (px[i + 1] * 255) / a;
        px[i + 2] = (px[i + 2] * 255) / a;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
  return tiny;
}

/** A region of `source` reduced to one pixel per block. `block` is in source pixels. */
export function pixelatedRegion(source: HTMLCanvasElement, region: SourceRegion, block: number): HTMLCanvasElement {
  const { sx, sy, sw, sh } = region;
  const cols = Math.max(1, Math.round(sw / block));
  const rows = Math.max(1, Math.round(sh / block));
  // Reduce in two steps so that every source pixel contributes to its block's colour.
  const mid = makeCanvas(Math.min(sw, cols * 4), Math.min(sh, rows * 4));
  const mctx = mid.getContext("2d");
  const tiny = makeCanvas(cols, rows);
  const tctx = tiny.getContext("2d");
  if (!mctx || !tctx) return tiny;
  mctx.imageSmoothingEnabled = true;
  mctx.imageSmoothingQuality = "high";
  mctx.drawImage(source, sx, sy, sw, sh, 0, 0, mid.width, mid.height);
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = "high";
  tctx.drawImage(mid, 0, 0, mid.width, mid.height, 0, 0, cols, rows);
  return tiny;
}

/** A tiny keyed cache, so dragging unrelated sliders does not redo every blur. */
export class RegionCache {
  private map = new Map<string, HTMLCanvasElement>();

  get(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
    const hit = this.map.get(key);
    if (hit) return hit;
    if (this.map.size > 60) this.map.clear();
    const made = make();
    this.map.set(key, made);
    return made;
  }
}
