import { meshPresets } from "./backgrounds";
import { average, contrast, hexToOklch, mix, oklchToHex } from "./color";
import type { Background, PatternId } from "./types";

/**
 * The wall around the picture is painted in the colours of its backdrop. These functions find those
 * colours, keep text on them readable, and turn them down for the dark theme.
 */

export const INK = "#14153a";
export const CHALK = "#f4f4ff";
/** The wall while there is no backdrop to take a colour from. */
export const PERIWINKLE = "#8e9bff";

/** Part of the surface that the marks of a pattern cover, from the sizes that `drawBackground` uses. */
const covered: Record<PatternId, number> = { dots: 0.023, grid: 0.069, lines: 0.114, cross: 0.028, waves: 0.079, checks: 0.5 };

/** The colour of a mesh gradient at a point, computed the way the canvas blends it. */
function meshAt(id: string, x: number, y: number): string {
  const mesh = meshPresets.find((m) => m.id === id) ?? meshPresets[0];
  let color = mesh.base;
  for (const blob of mesh.blobs) {
    const far = Math.hypot(x - blob.x, (y - blob.y) * (9 / 16)) / blob.r;
    if (far >= 1) continue;
    const alpha = far < 0.45 ? 0.95 - ((0.95 - 0.5) * far) / 0.45 : 0.5 * (1 - (far - 0.45) / 0.55);
    color = mix(color, blob.color, alpha);
  }
  return color;
}

/** Colours the wall shows, spread over its surface. Null when the backdrop is transparent. */
export function backdropColors(bg: Background, pictureColor?: string): string[] | null {
  switch (bg.kind) {
    case "transparent":
      return null;
    case "solid":
      return [bg.color];
    case "gradient": {
      const stops = bg.gradient.stops.length ? bg.gradient.stops : [bg.color];
      if (stops.length === 1) return stops;
      return Array.from({ length: 9 }, (_, i) => {
        const at = (i / 8) * (stops.length - 1);
        const from = Math.min(stops.length - 2, Math.floor(at));
        return mix(stops[from], stops[from + 1], at - from);
      });
    }
    case "mesh":
      return Array.from({ length: 32 }, (_, i) => meshAt(bg.meshId, ((i % 8) + 0.5) / 8, (Math.floor(i / 8) + 0.5) / 4));
    case "pattern":
      return [mix(bg.pattern.bg, bg.pattern.fg, covered[bg.pattern.id])];
    case "image":
      return [mix(pictureColor ?? bg.color, "#000000", pictureColor ? bg.imageDim / 100 : 0)];
  }
}

/** One colour for the whole backdrop. */
export function averageBackdrop(bg: Background, pictureColor?: string): string | null {
  const colors = backdropColors(bg, pictureColor);
  return colors && average(colors.map((hex) => ({ hex, weight: 1 })));
}

/** Ink or chalk, whichever stays more readable on the worst of these colours. */
export function textOn(colors: readonly string[]): string {
  const worst = (text: string) => Math.min(...colors.map((color) => contrast(color, text)));
  return worst(INK) >= worst(CHALK) ? INK : CHALK;
}

/** The same paint in a room at night. Periwinkle becomes the deep blue of the dark theme. */
export function nightColor(hex: string): string {
  const { l, c, h } = hexToOklch(hex);
  return oklchToHex({ l: Math.min(l, 0.248 + 0.12 * l), c: c * 0.715, h });
}

export function nightBackground(bg: Background): Background {
  switch (bg.kind) {
    case "solid":
      return { ...bg, color: nightColor(bg.color) };
    case "gradient":
      return { ...bg, gradient: { ...bg.gradient, stops: bg.gradient.stops.map(nightColor) } };
    case "pattern":
      return { ...bg, pattern: { ...bg.pattern, bg: nightColor(bg.pattern.bg), fg: mix(nightColor(bg.pattern.bg), nightColor(bg.pattern.fg), 0.9) } };
    default:
      return bg;
  }
}

export type WallPaint = {
  /** The paint. */
  wall: string;
  /** Text and lines on it. */
  on: string;
  /** The opposite of `on`, for text on a button that is filled with it. */
  other: string;
};

/**
 * A flat wall for the workspace, close to the average colour of the backdrop. Medium greys on which
 * neither ink nor chalk reads well are moved a little lighter or darker until one of them does.
 */
export function wallPaint(color: string | null, night: boolean): WallPaint {
  let wall = color ?? PERIWINKLE;
  if (night) wall = nightColor(wall);
  const on = textOn([wall]);
  const tone = hexToOklch(wall);
  const step = on === INK ? 0.01 : -0.01;
  for (let i = 0; i < 60 && contrast(wall, on) < 4.6; i++) {
    tone.l += step;
    wall = oklchToHex(tone);
  }
  return { wall, on, other: on === INK ? CHALK : INK };
}
