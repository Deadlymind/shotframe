export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = Number.parseInt(h.slice(0, 6), 16);
  if (h.length < 6 || Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** A CSS colour with the given opacity (0 to 1). */
export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

const toLinear = (v: number): number => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v: number): number => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast between two colours, from 1 to 21, as the accessibility guidelines measure it. */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Ink or white for text on the given colour. White stays the choice on reds and blues, where it still reads well. */
export function readableOn(hex: string): string {
  return luminance(hex) > 0.3 ? "#14153a" : "#ffffff";
}

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

/** Expands `#abc` and adds a missing `#`; returns null when the text is not a hex colour. */
export function normalizeHex(text: string): string | null {
  let h = text.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(h)) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return /^[0-9a-fA-F]{6}$/.test(h) ? `#${h.toLowerCase()}` : null;
}

/*
 * OKLab and its polar form OKLCH: equal steps look equally large, so averages, darker and lighter
 * versions and opposite hues come out the way a painter would expect.
 */
export type Oklab = { l: number; a: number; b: number };
/** Lightness 0 to 1, chroma 0 to about 0.32, hue in degrees. */
export type Oklch = { l: number; c: number; h: number };

export function rgbToOklab(r: number, g: number, b: number): Oklab {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function oklabToLinear({ l, a, b }: Oklab): [number, number, number] {
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
}

export const hexToOklab = (hex: string): Oklab => rgbToOklab(...hexToRgb(hex));

export function oklabToHex(color: Oklab): string {
  const [r, g, b] = oklabToLinear(color).map((v) => fromLinear(Math.max(0, Math.min(1, v))));
  return rgbToHex(r, g, b);
}

export function hexToOklch(hex: string): Oklch {
  const { l, a, b } = hexToOklab(hex);
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

/** Colours a screen cannot show lose chroma until it can; lightness and hue stay. */
export function oklchToHex({ l, c, h }: Oklch): string {
  const rad = (h * Math.PI) / 180;
  const at = (chroma: number): Oklab => ({ l, a: chroma * Math.cos(rad), b: chroma * Math.sin(rad) });
  const fits = (chroma: number) => oklabToLinear(at(chroma)).every((v) => v >= -0.0005 && v <= 1.0005);
  if (fits(c)) return oklabToHex(at(c));
  let low = 0;
  let high = c;
  for (let i = 0; i < 18; i++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return oklabToHex(at(low));
}

/** `t` = 0 gives `a`, `t` = 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const x = hexToOklab(a);
  const y = hexToOklab(b);
  return oklabToHex({ l: x.l + (y.l - x.l) * t, a: x.a + (y.a - x.a) * t, b: x.b + (y.b - x.b) * t });
}

/** The colour the eye averages from several, each with a weight. */
export function average(colors: readonly { hex: string; weight: number }[]): string {
  let l = 0;
  let a = 0;
  let b = 0;
  let total = 0;
  for (const { hex, weight } of colors) {
    const lab = hexToOklab(hex);
    l += lab.l * weight;
    a += lab.a * weight;
    b += lab.b * weight;
    total += weight;
  }
  return total > 0 ? oklabToHex({ l: l / total, a: a / total, b: b / total }) : "#808080";
}
