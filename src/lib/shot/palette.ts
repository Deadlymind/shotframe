import { hexToOklch, mix, oklabToHex, oklchToHex, rgbToOklab, type Oklab } from "./color";
import type { Background } from "./types";

/**
 * Finds the main colours of a screenshot and mixes backdrops from them. Works on plain pixel data, so
 * the same code runs in the browser and in the tests.
 */

/** A colour of the picture and the part of its area that has it (0 to 1). */
export type Swatch = { hex: string; share: number };

type Bin = Oklab & { weight: number };

const distance = (a: Oklab, b: Oklab): number => (a.l - b.l) ** 2 + (a.a - b.a) ** 2 + (a.b - b.b) ** 2;

/** Joins equal and nearly equal pixels first, so the clustering has hundreds of points instead of thousands. */
function binsOf(pixels: Uint8ClampedArray): Bin[] {
  const bins = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const key = ((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3);
    const bin = bins.get(key);
    if (bin) {
      bin.r += pixels[i];
      bin.g += pixels[i + 1];
      bin.b += pixels[i + 2];
      bin.n += 1;
    } else bins.set(key, { r: pixels[i], g: pixels[i + 1], b: pixels[i + 2], n: 1 });
  }
  return [...bins.values()].map(({ r, g, b, n }) => ({ ...rgbToOklab(r / n, g / n, b / n), weight: n }));
}

/** The main colours, largest area first. */
export function paletteOf(pixels: Uint8ClampedArray, limit = 6): Swatch[] {
  const bins = binsOf(pixels);
  if (!bins.length) return [];
  const total = bins.reduce((sum, bin) => sum + bin.weight, 0);

  // Start from the largest colour, then always from the one that is worst served so far.
  let centres: Oklab[] = [bins.reduce((a, b) => (b.weight > a.weight ? b : a))];
  while (centres.length < limit) {
    let next: Bin | null = null;
    let worst = 0;
    for (const bin of bins) {
      const miss = Math.min(...centres.map((centre) => distance(centre, bin))) * Math.sqrt(bin.weight);
      if (miss > worst) {
        worst = miss;
        next = bin;
      }
    }
    if (!next) break;
    centres = [...centres, next];
  }

  let groups: Bin[] = [];
  for (let round = 0; round < 12; round++) {
    const sums = centres.map(() => ({ l: 0, a: 0, b: 0, weight: 0 }));
    for (const bin of bins) {
      let best = 0;
      let near = Infinity;
      centres.forEach((centre, i) => {
        const d = distance(centre, bin);
        if (d < near) {
          near = d;
          best = i;
        }
      });
      const sum = sums[best];
      sum.l += bin.l * bin.weight;
      sum.a += bin.a * bin.weight;
      sum.b += bin.b * bin.weight;
      sum.weight += bin.weight;
    }
    groups = sums.filter((sum) => sum.weight > 0).map((sum) => ({ l: sum.l / sum.weight, a: sum.a / sum.weight, b: sum.b / sum.weight, weight: sum.weight }));
    centres = groups;
  }

  // Two shades of the same white are one colour to the eye.
  groups.sort((a, b) => b.weight - a.weight);
  const merged: Bin[] = [];
  for (const group of groups) {
    const twin = merged.find((other) => distance(other, group) < 0.0014);
    if (!twin) merged.push({ ...group });
    else {
      const weight = twin.weight + group.weight;
      twin.l = (twin.l * twin.weight + group.l * group.weight) / weight;
      twin.a = (twin.a * twin.weight + group.a * group.weight) / weight;
      twin.b = (twin.b * twin.weight + group.b * group.weight) / weight;
      twin.weight = weight;
    }
  }
  return merged.sort((a, b) => b.weight - a.weight).map((group) => ({ hex: oklabToHex(group), share: group.weight / total }));
}

export type SuggestionId = "accent" | "dark" | "blend" | "contrast" | "dots";
export type Suggestion = { id: SuggestionId; name: string; background: Partial<Background> & Pick<Background, "kind">; colors: string[] };

const suggestionNames: Record<SuggestionId, string> = { accent: "Accent", dark: "Dark tone", blend: "Blend", contrast: "Opposite", dots: "Dotted" };

/** The backdrop that is made from the colours of a suggestion. */
export function suggestionOf(id: SuggestionId, colors: string[]): Suggestion {
  const [first, second = first] = colors;
  const background: Suggestion["background"] =
    id === "blend"
      ? { kind: "gradient", gradient: { stops: [first, second], angle: 160 } }
      : id === "dots"
        ? { kind: "pattern", pattern: { id: "dots", bg: first, fg: second, scale: 110 } }
        : { kind: "solid", color: first };
  return { id, name: suggestionNames[id], background, colors };
}

const hueGap = (a: number, b: number): number => {
  const gap = Math.abs(a - b) % 360;
  return gap > 180 ? 360 - gap : gap;
};

/** Moves a backdrop away from the tone of the screenshot's edge, so that the picture never melts into it. */
function clear(l: number, edge: number): number {
  const gap = 0.16;
  if (Math.abs(l - edge) >= gap) return l;
  const lighter = edge + gap;
  const darker = edge - gap;
  return (l >= edge && lighter <= 0.95) || darker < 0.16 ? Math.min(0.95, lighter) : darker;
}

/**
 * Five backdrops mixed from the colours of the picture: its accent in a light tone, the accent as a dark
 * room, a blend of two of its colours, the opposite hue, and a pale pattern. A picture without any
 * colour gets greys and its own tones.
 */
export function suggestBackdrops(palette: readonly Swatch[], edgeHex = "#ffffff"): Suggestion[] {
  const tones = palette.map((swatch) => ({ ...swatch, ...hexToOklch(swatch.hex) }));
  const colorful = tones.filter((tone) => tone.c > 0.045).sort((a, b) => b.c * b.share ** 0.3 - a.c * a.share ** 0.3);
  const accent = colorful[0] ?? { h: tones.find((tone) => tone.c > 0.004)?.h ?? 280, c: 0.012, l: 0.6 };
  const chroma = (wanted: number) => (colorful.length ? Math.min(wanted, Math.max(accent.c, 0.06)) : accent.c);
  const second = colorful.find((tone) => hueGap(tone.h, accent.h) > 28);
  const edge = hexToOklch(edgeHex).l;

  const light = oklchToHex({ l: clear(0.79, edge), c: chroma(0.11), h: accent.h });
  const dark = oklchToHex({ l: clear(0.3, edge), c: chroma(0.09), h: accent.h });
  const from = oklchToHex({ l: clear(0.74, edge), c: chroma(0.14), h: accent.h });
  const to = second ? oklchToHex({ l: clear(0.84, edge), c: Math.min(0.13, second.c), h: second.h }) : oklchToHex({ l: clear(0.88, edge), c: chroma(0.07), h: accent.h + 35 });
  const opposite = colorful.length ? oklchToHex({ l: clear(0.82, edge), c: 0.1, h: accent.h + 180 }) : oklchToHex({ l: clear(0.55, edge), c: 0.01, h: accent.h });
  const pale = oklchToHex({ l: clear(0.93, edge), c: chroma(0.03), h: accent.h });
  const marks = mix(pale, oklchToHex({ l: 0.6, c: chroma(0.13), h: accent.h }), 0.7);

  return [suggestionOf("accent", [light]), suggestionOf("dark", [dark]), suggestionOf("blend", [from, to]), suggestionOf("contrast", [opposite]), suggestionOf("dots", [pale, marks])];
}

/** Whether the document already has this backdrop. */
export function hasBackdrop(bg: Background, suggestion: Suggestion): boolean {
  const wanted = suggestion.background;
  if (bg.kind !== wanted.kind) return false;
  if (wanted.kind === "solid") return bg.color === wanted.color;
  if (wanted.kind === "gradient") return String(bg.gradient.stops) === String(wanted.gradient?.stops);
  return bg.pattern.id === wanted.pattern?.id && bg.pattern.bg === wanted.pattern.bg && bg.pattern.fg === wanted.pattern.fg;
}
