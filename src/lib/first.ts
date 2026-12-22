import { suggestionOf, type Suggestion, type Swatch } from "./shot/palette";

/**
 * What the home page shows before the browser has drawn anything: the app's own results for its sample.
 * The test "first pictures" measures and draws them again; its files belong into public/first.
 */
export const firstPicture = (name: string): string => `/first/${name}.webp`;

export const firstTones: Swatch[] = [
  { hex: "#fbfcfb", share: 0.75 },
  { hex: "#133b2e", share: 0.16 },
  { hex: "#abc9ba", share: 0.052 },
  { hex: "#2d6751", share: 0.028 },
  { hex: "#eb9540", share: 0.003 },
];

export const firstPaints: Suggestion[] = [
  suggestionOf("accent", ["#bff2de"]),
  suggestionOf("dark", ["#003728"]),
  suggestionOf("blend", ["#5c8c7a", "#ffdec3"]),
  suggestionOf("contrast", ["#ffd8ea"]),
  suggestionOf("dots", ["#d6efe4", "#7fa999"]),
];

/** Letter pixels of the key that are left with the box where it starts, and how many there were. */
export const firstFinding = { left: 1752, all: 3495 };
