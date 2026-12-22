import { drawAnnotation, drawSpotlights, overhang, type DrawContext } from "./annotations";
import { drawBackground } from "./backgrounds";
import { RegionCache } from "./blur";
import { luminance, rgba } from "./color";
import { MAX_EXPORT_SIDE, shadowPresets, type ShadowLayer } from "./defaults";
import { clipToPicture, drawFrame, roundRectPath } from "./frames";
import { applyMat, clamp, computeLayout, type Layout } from "./geometry";
import { type HiddenCopy, hiddenCopy, veilsOf } from "./hide";
import { textDirection } from "./text";
import type { Assets, Doc, Point } from "./types";
import { textColors } from "./wall";

/**
 * One renderer draws both the on-screen preview and the exported file; only the scale differs.
 * That is what keeps exported pixels identical to what the preview shows.
 *
 * Order: background, then the "card" (frame, screenshot without what is hidden, spotlights, other marks)
 * with its shadow, then caption and watermark. A card that hangs straight is drawn where it hangs, so
 * that a screenshot at its own size keeps every pixel. A turned or tilted one is drawn flat on a
 * canvas of its own first and then placed.
 */

export type RenderCache = {
  regions: RegionCache;
  card: HTMLCanvasElement | null;
  placed: HTMLCanvasElement | null;
  hidden: HiddenCopy | null;
};

export function createRenderCache(): RenderCache {
  return { regions: new RegionCache(), card: null, placed: null, hidden: null };
}

function sized(existing: HTMLCanvasElement | null, w: number, h: number): HTMLCanvasElement {
  const c = existing ?? document.createElement("canvas");
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  return c;
}

/** Gives the pixels of a canvas back at once. */
export function release(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

const CARD_MARGIN = 2;
/** The canvas of a turned or tilted card never gets more pixels than this. */
const CARD_PIXELS = 40_000_000;

function drawPlaceholder(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, w, h);
  const m = Math.min(w, h) * 0.07;
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  roundRectPath(ctx, m, m, w * 0.3, m * 0.7, m * 0.2);
  roundRectPath(ctx, m, m * 2.4, w - 2 * m, h * 0.42, m * 0.3);
  roundRectPath(ctx, m, m * 3 + h * 0.42, w * 0.55, m * 0.5, m * 0.2);
  roundRectPath(ctx, m, m * 4 + h * 0.42, w * 0.4, m * 0.5, m * 0.2);
  ctx.fill();
}

/** Draws the card: frame, screenshot and marks. The context is in card units. `picture` is the screenshot without what is hidden. */
function drawCard(ctx: CanvasRenderingContext2D, doc: Doc, layout: Layout, picture: HTMLCanvasElement | null, edgeColor: string): void {
  const { image, imageW: iw, imageH: ih, s } = layout;
  const dc: DrawContext = { picture, edgeColor, iw, ih, lightImage: luminance(edgeColor) > 0.2 };
  const inPicture = (draw: () => void) => {
    ctx.save();
    ctx.translate(image.x, image.y);
    ctx.scale(s, s);
    draw();
    ctx.restore();
  };
  drawFrame(ctx, doc, layout, doc.layout.insetColor === "auto" ? edgeColor : doc.layout.insetColor, () =>
    inPicture(() => {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (picture) ctx.drawImage(picture, 0, 0, iw, ih);
      else drawPlaceholder(ctx, iw, ih);
      drawSpotlights(ctx, doc.annotations, dc);
    }),
  );
  for (const mark of doc.annotations) {
    ctx.save();
    // The highlighter dyes the screenshot. Everything else lies on top and may hang over the frame.
    if (mark.type === "highlight") clipToPicture(ctx, doc, layout);
    inPicture(() => drawAnnotation(ctx, mark, dc));
    ctx.restore();
  }
}

/** How far a triangle reaches over its edges: more than half the diagonal of a pixel, so that one side covers every pixel on an edge fully. */
const OVERLAP = 0.75;

/**
 * Draws `src` through a projective map by splitting it into a grid of small triangles, each
 * drawn with the affine transform that matches its three corners. With enough cells the result
 * is indistinguishable from a true perspective transform.
 */
function warpImage(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, map: (x: number, y: number) => Point, cells: number): void {
  const cw = src.width / cells;
  const ch = src.height / cells;
  const corners: Point[][] = [];
  for (let j = 0; j <= cells; j++) {
    corners.push([]);
    for (let i = 0; i <= cells; i++) corners[j].push(map(i * cw, j * ch));
  }

  const triangle = (a: Point, b: Point, c: Point, p: Point, q: Point, r: Point) => {
    const den = a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y);
    const m11 = (p.x * (b.y - c.y) + q.x * (c.y - a.y) + r.x * (a.y - b.y)) / den;
    const m12 = (p.x * (c.x - b.x) + q.x * (a.x - c.x) + r.x * (b.x - a.x)) / den;
    const m13 = p.x - m11 * a.x - m12 * a.y;
    const m21 = (p.y * (b.y - c.y) + q.y * (c.y - a.y) + r.y * (a.y - b.y)) / den;
    const m22 = (p.y * (c.x - b.x) + q.y * (a.x - c.x) + r.y * (b.x - a.x)) / den;
    const m23 = p.y - m21 * a.x - m22 * a.y;
    const det = m11 * m22 - m12 * m21;
    // Seen exactly from the side there is nothing to draw.
    if (!(Math.abs(det) > 1e-9)) return;

    const turn = Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();
    ctx.beginPath();
    for (const [from, to] of [
      [p, q],
      [q, r],
      [r, p],
    ]) {
      const reach = (turn * OVERLAP) / (Math.hypot(to.x - from.x, to.y - from.y) || 1);
      const ox = (to.y - from.y) * reach;
      const oy = (from.x - to.x) * reach;
      ctx.lineTo(from.x + ox, from.y + oy);
      ctx.lineTo(to.x + ox, to.y + oy);
    }
    ctx.closePath();
    ctx.clip();

    // Take away what the neighbour drew under this side and add this side in its place, both through the same soft
    // edge. Drawn over each other instead, a seam would show the backdrop or double what is half transparent.
    const left = Math.min(p.x, q.x, r.x) - 2;
    const top = Math.min(p.y, q.y, r.y) - 2;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillRect(left, top, Math.max(p.x, q.x, r.x) + 2 - left, Math.max(p.y, q.y, r.y) + 2 - top);
    ctx.globalCompositeOperation = "lighter";
    ctx.setTransform(m11, m21, m12, m22, m13, m23);
    const mx = (OVERLAP * Math.hypot(m22, m12)) / Math.abs(det) + 2;
    const my = (OVERLAP * Math.hypot(m21, m11)) / Math.abs(det) + 2;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x) - mx));
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y) - my));
    const x1 = Math.min(src.width, Math.ceil(Math.max(a.x, b.x, c.x) + mx));
    const y1 = Math.min(src.height, Math.ceil(Math.max(a.y, b.y, c.y) + my));
    ctx.drawImage(src, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    ctx.restore();
  };

  ctx.fillStyle = "#000000";
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const nw = { x: i * cw, y: j * ch };
      const ne = { x: nw.x + cw, y: nw.y };
      const sw = { x: nw.x, y: nw.y + ch };
      const se = { x: ne.x, y: sw.y };
      triangle(nw, ne, sw, corners[j][i], corners[j][i + 1], corners[j + 1][i]);
      triangle(ne, se, sw, corners[j][i + 1], corners[j + 1][i + 1], corners[j + 1][i]);
    }
  }
}

export function shadowLayers(doc: Doc): ShadowLayer[] {
  const sh = doc.shadow;
  if (sh.preset === "custom") return sh.opacity > 0 ? [{ blur: sh.blur, x: sh.x, y: sh.y, opacity: sh.opacity }] : [];
  return (shadowPresets.find((p) => p.id === sh.preset) ?? shadowPresets[0]).layers;
}

export type RenderOptions = {
  cache?: RenderCache;
  /** Painted under everything; used for JPEG, which cannot be transparent. */
  matte?: string;
  /** Canvas units that are drawn around the document too, for a picture that may swing over its edge. */
  bleed?: number;
};

/**
 * Renders the document onto `target` at `scale` device pixels per canvas unit and returns the
 * layout it used.
 */
export function renderScene(target: HTMLCanvasElement, doc: Doc, assets: Assets, scale: number, options: RenderOptions = {}): Layout {
  const { cache, bleed = 0 } = options;
  const layout = computeLayout(doc, assets.image);
  const { W, H, u } = layout;
  const [across, down] = [W + 2 * bleed, H + 2 * bleed];
  const pw = Math.max(1, Math.round(across * scale));
  const ph = Math.max(1, Math.round(down * scale));
  if (target.width !== pw) target.width = pw;
  if (target.height !== ph) target.height = ph;
  const ctx = target.getContext("2d");
  if (!ctx) return layout;
  const sx = pw / across;
  const sy = ph / down;
  const [ox, oy] = [bleed * sx, bleed * sy];

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.shadowColor = "transparent";
  ctx.clearRect(0, 0, pw, ph);
  if (options.matte) {
    ctx.fillStyle = options.matte;
    ctx.fillRect(0, 0, pw, ph);
  }
  ctx.setTransform(sx, 0, 0, sy, ox, oy);
  drawBackground(ctx, doc.background, W, H, u, assets.bgImage, cache?.regions);

  // From here on nothing sees the original any more.
  const { image } = assets;
  const veils = image ? veilsOf(doc.annotations, layout.imageW, layout.imageH) : [];
  const hidden = image && veils.length ? hiddenCopy(image, veils, cache?.hidden ?? null, cache?.regions) : null;
  if (cache) {
    if (cache.hidden && !hidden) release(cache.hidden.canvas);
    cache.hidden = hidden;
  }
  const picture = hidden?.canvas ?? image?.source ?? null;
  const edgeColor = image?.edgeColor ?? "#ffffff";

  // The card, on a transparent layer the size of the output.
  const placed = sized(cache?.placed ?? null, pw, ph);
  if (cache) cache.placed = placed;
  const pctx = placed.getContext("2d");
  if (pctx) {
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.clearRect(0, 0, pw, ph);
    pctx.imageSmoothingEnabled = true;
    pctx.imageSmoothingQuality = "high";
    const M = layout.M;
    if (layout.flat && doc.layout.rotate === 0) {
      pctx.setTransform(sx * M[0], 0, 0, sy * M[4], ox + sx * M[2], oy + sy * M[5]);
      drawCard(pctx, doc, layout, picture, edgeColor);
    } else {
      // Flat on its own canvas first, at the resolution its most magnified part needs.
      const over = overhang(doc.annotations, layout);
      const [cw, ch] = [layout.cardW + over.l + over.r, layout.cardH + over.t + over.b];
      const rho = Math.min(scale * layout.k * layout.magnify, MAX_EXPORT_SIDE / cw, MAX_EXPORT_SIDE / ch, Math.sqrt(CARD_PIXELS / (cw * ch)));
      const [left, top] = [CARD_MARGIN + over.l * rho, CARD_MARGIN + over.t * rho];
      const card = sized(cache?.card ?? null, Math.ceil(cw * rho) + CARD_MARGIN * 2, Math.ceil(ch * rho) + CARD_MARGIN * 2);
      if (cache) cache.card = card;
      const cctx = card.getContext("2d");
      if (cctx) {
        cctx.setTransform(1, 0, 0, 1, 0, 0);
        cctx.clearRect(0, 0, card.width, card.height);
        cctx.setTransform(rho, 0, 0, rho, left, top);
        drawCard(cctx, doc, layout, picture, edgeColor);
      }
      if (layout.flat) {
        const a = (sx * M[0]) / rho;
        const b = (sy * M[3]) / rho;
        const c = (sx * M[1]) / rho;
        const d = (sy * M[4]) / rho;
        pctx.setTransform(a, b, c, d, ox + sx * M[2] - a * left - c * top, oy + sy * M[5] - b * left - d * top);
        pctx.drawImage(card, 0, 0);
      } else {
        warpImage(
          pctx,
          card,
          (x, y) => {
            const p = applyMat(M, (x - left) / rho, (y - top) / rho);
            return { x: ox + p.x * sx, y: oy + p.y * sy };
          },
          // Large files get smaller pieces, so that straight lines stay straight.
          Math.round(clamp(Math.max(pw, ph) / 100, 28, 56)),
        );
      }
      // Two canvases the size of the export would otherwise wait for the garbage collector, one pair per picture of a batch.
      if (!cache) release(card);
    }
    pctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  if (!cache && hidden) release(hidden.canvas);

  // Shadows come from the placed layer's own outline, so they follow rotation and tilt.
  // Each one is drawn by moving the layer off-canvas and offsetting its shadow back.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const far = pw + ph + 4096;
  const unit = u * layout.k * scale;
  for (const layer of shadowLayers(doc)) {
    ctx.save();
    ctx.shadowColor = rgba(doc.shadow.color, layer.opacity / 100);
    ctx.shadowBlur = layer.blur * unit;
    ctx.shadowOffsetX = layer.x * unit + far;
    ctx.shadowOffsetY = layer.y * unit;
    ctx.drawImage(placed, -far, 0);
    ctx.restore();
  }
  ctx.drawImage(placed, 0, 0);

  ctx.setTransform(sx, 0, 0, sy, ox, oy);
  const colors = textColors(doc, layout, assets.bgImage?.edgeColor);
  if (layout.caption) {
    ctx.fillStyle = colors.caption;
    ctx.textAlign = layout.caption.align;
    ctx.textBaseline = "alphabetic";
    for (const line of layout.caption.lines) {
      ctx.font = line.font;
      ctx.direction = textDirection(line.text);
      ctx.fillText(line.text, layout.caption.x, line.y);
    }
  }
  if (layout.watermark) {
    const { font, x, y, align, most } = layout.watermark;
    ctx.font = font;
    ctx.fillStyle = rgba(colors.watermark, doc.watermark.opacity / 100);
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    ctx.direction = textDirection(doc.watermark.text);
    ctx.fillText(doc.watermark.text, x, y, most);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!cache) release(placed);
  return layout;
}
