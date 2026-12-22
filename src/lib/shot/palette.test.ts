import { describe, expect, it } from "vitest";
import { hexToOklch, hexToRgb, isHexColor } from "./color";
import { defaultLook } from "./defaults";
import { hasBackdrop, paletteOf, suggestBackdrops } from "./palette";

/** A picture made of areas of plain colour, given as parts of the whole. */
function picture(areas: [hex: string, share: number][], pixels = 10_000): Uint8ClampedArray {
  const data = new Uint8ClampedArray(pixels * 4);
  let at = 0;
  for (const [hex, share] of areas) {
    for (let n = Math.round(share * pixels); n > 0 && at < data.length; n--, at += 4) data.set([...hexToRgb(hex), 255], at);
  }
  return data;
}

describe("the palette of a picture", () => {
  it("finds the colours and how much of the picture they cover", () => {
    const palette = paletteOf(picture([["#ffffff", 0.7], ["#12694d", 0.2], ["#f5a83c", 0.1]]));
    expect(palette.map((swatch) => swatch.hex)).toEqual(["#ffffff", "#12694d", "#f5a83c"]);
    expect(palette.map((swatch) => swatch.share)).toEqual([0.7, 0.2, 0.1].map((share) => expect.closeTo(share, 3)));
  });

  it("finds a small strong accent in a sea of near-whites", () => {
    const palette = paletteOf(picture([["#ffffff", 0.5], ["#fdfdfd", 0.2], ["#fafafa", 0.14], ["#f5f5f7", 0.15], ["#e8344a", 0.01]]));
    const red = palette.find((swatch) => hexToOklch(swatch.hex).c > 0.15);
    expect(red?.share).toBeCloseTo(0.01, 3);
  });

  it("ignores what is transparent", () => {
    const data = picture([["#ff0000", 1]], 100);
    for (let i = 3; i < 200; i += 4) data[i] = 0;
    expect(paletteOf(data)).toEqual([{ hex: "#ff0000", share: 1 }]);
    expect(paletteOf(new Uint8ClampedArray(400))).toEqual([]);
  });
});

describe("backdrops from the picture", () => {
  const cases: [name: string, areas: [string, number][], edge: string][] = [
    ["a white page with a green accent", [["#ffffff", 0.8], ["#12694d", 0.15], ["#f5a83c", 0.05]], "#ffffff"],
    ["a dark editor", [["#1b1f2d", 0.9], ["#8e9bff", 0.1]], "#1b1f2d"],
    ["a middle grey page", [["#808080", 0.7], ["#c02020", 0.3]], "#808080"],
    ["a photo of the sea", [["#3a7ca5", 0.6], ["#81c3d7", 0.4]], "#3a7ca5"],
  ];

  it.each(cases)("suggests five for %s, none of which melts into its edge", (_, areas, edge) => {
    const suggestions = suggestBackdrops(paletteOf(picture(areas)), edge);
    expect(new Set(suggestions.map((one) => one.id)).size).toBe(5);
    for (const { colors } of suggestions) {
      expect(colors.every(isHexColor)).toBe(true);
      expect(Math.abs(hexToOklch(colors[0]).l - hexToOklch(edge).l)).toBeGreaterThan(0.12);
    }
  });

  it("takes the hue of the accent, and the opposite one for the contrast", () => {
    const suggestions = suggestBackdrops(paletteOf(picture([["#ffffff", 0.8], ["#12694d", 0.2]])), "#ffffff");
    const hue = (id: string) => hexToOklch(suggestions.find((one) => one.id === id)?.colors[0] ?? "").h;
    const accent = hexToOklch("#12694d").h;
    const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    expect(gap(hue("dark"), accent)).toBeLessThan(12);
    expect(gap(hue("contrast"), accent)).toBeGreaterThan(160);
  });

  it("stays grey for a grey picture", () => {
    const suggestions = suggestBackdrops(paletteOf(picture([["#ffffff", 0.6], ["#222222", 0.4]])));
    for (const { id, colors } of suggestions) if (id !== "blend") expect(hexToOklch(colors[0]).c).toBeLessThan(0.03);
  });

  it("knows which suggestion is on the wall", () => {
    const [first, second] = suggestBackdrops(paletteOf(picture(cases[0][1])));
    const background = { ...defaultLook().background, ...first.background };
    expect(hasBackdrop(background, first)).toBe(true);
    expect(hasBackdrop(background, second)).toBe(false);
  });
});
