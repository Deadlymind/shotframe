/** How large a picture becomes when it is added. Everything here is plain arithmetic on numbers and text. */

type Size = { width: number; height: number };

/** Pictures with more pixels than this are scaled down when they are added. The shape does not matter: a long page keeps its text. */
export const MAX_IMAGE_PIXELS = 40_000_000;
/** No side may be longer than this, because some browsers draw nothing on a longer canvas. */
const MAX_IMAGE_SIDE = 32_000;

/** The size at which a picture is kept, and whether it had to be scaled down for that. */
export function keptSize({ width, height }: Size, most = MAX_IMAGE_PIXELS): Size & { reduced: boolean } {
  const ratio = Math.min(1, MAX_IMAGE_SIDE / Math.max(width, height), Math.sqrt(most / (width * height)));
  const kept = (side: number) => Math.max(1, ratio < 1 ? Math.floor(side * ratio) : Math.round(side));
  return { width: kept(width), height: kept(height), reduced: ratio < 1 };
}

/** A drawing has no pixels of its own, so it gets enough of them on its longer side to be shown large. */
const DRAWING_SIDE = 2000;
const units: Record<string, number> = { "": 1, px: 1, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 };

const real = (length: number) => length > 0 && Number.isFinite(length);

/** A length in pixels, or null for a share of the page and for anything else that means nothing on its own. */
function pixels(length: string | undefined): number | null {
  const [, figure, unit] = /^\s*\+?(\d*\.?\d+(?:e[+-]?\d+)?)\s*([a-z]*|%)\s*$/i.exec(length ?? "") ?? [];
  const value = Number(figure) * (units[unit?.toLowerCase() ?? "%"] ?? Number.NaN);
  return real(value) ? value : null;
}

/**
 * Writes a size in pixels into an SVG file. Without one, browsers make 225 × 150 pixels of a drawing that only has a
 * viewBox, or none at all. Null when the file says nothing about its size or is no SVG.
 */
export function sizedSvg(svg: string): (Size & { svg: string }) | null {
  const [tag] = /<svg(?=[\s>/])(?:[^>"']|"[^"]*"|'[^']*')*>/i.exec(svg) ?? [];
  if (!tag) return null;
  const read = (name: string) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag)?.slice(1).find((value) => value !== undefined);
  const [, , boxWidth = 0, boxHeight = 0] = (read("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  const boxed = real(boxWidth) && real(boxHeight);
  const shape = boxed ? boxWidth / boxHeight : null;
  const [width, height] = [pixels(read("width")), pixels(read("height"))];
  const own: Size | null =
    width && height ? { width, height } : shape ? (width ? { width, height: width / shape } : height ? { width: height * shape, height } : { width: boxWidth, height: boxHeight }) : null;
  if (!own) return null;
  const grown = Math.max(1, DRAWING_SIDE / Math.max(own.width, own.height));
  const size = { width: Math.max(1, Math.round(own.width * grown)), height: Math.max(1, Math.round(own.height * grown)) };
  const sized = tag
    .replace(/\s(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/g, "")
    // Without a viewBox a larger size would only give the drawing more empty paper.
    .replace(/^<svg/i, (start) => `${start} width="${size.width}" height="${size.height}"${boxed ? "" : ` viewBox="0 0 ${own.width} ${own.height}"`}`);
  return { ...size, svg: svg.replace(tag, () => sized) };
}
