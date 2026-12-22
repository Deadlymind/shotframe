import { describe, expect, it } from "vitest";
import { average, contrast, hexToOklch, hexToRgb, mix, normalizeHex, oklchToHex, readableOn } from "./color";
import { defaultLook } from "./defaults";
import type { Background } from "./types";
import { averageBackdrop, backdropColors, CHALK, INK, nightBackground, nightColor, PERIWINKLE, textOn, wallPaint } from "./wall";

const away = (a: string, b: string) => Math.max(...hexToRgb(a).map((v, i) => Math.abs(v - hexToRgb(b)[i])));
const sweep = ["00", "33", "66", "99", "cc", "ff"].flatMap((r) => ["00", "55", "aa", "ff"].flatMap((g) => ["00", "40", "80", "c0", "ff"].map((b) => `#${r}${g}${b}`)));

describe("colour maths", () => {
  it("comes back from OKLCH as the same colour", () => {
    for (const hex of sweep) expect(away(oklchToHex(hexToOklch(hex)), hex)).toBeLessThanOrEqual(1);
  });

  it("gives up chroma, not lightness, for colours a screen cannot show", () => {
    const hex = oklchToHex({ l: 0.7, c: 0.4, h: 150 });
    expect(hexToOklch(hex).l).toBeCloseTo(0.7, 1);
    expect(hexToOklch(hex).c).toBeLessThan(0.3);
  });

  it("measures contrast like the accessibility guidelines", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("mixes and averages between its ends", () => {
    expect(mix("#123456", "#fedcba", 0)).toBe("#123456");
    expect(mix("#123456", "#fedcba", 1)).toBe("#fedcba");
    expect(average([{ hex: "#336699", weight: 3 }])).toBe("#336699");
    expect(average([])).toBe("#808080");
  });

  it("reads hex colours the way people type them", () => {
    expect(normalizeHex(" abc ")).toBe("#aabbcc");
    expect(normalizeHex("#A1B2C3")).toBe("#a1b2c3");
    expect(normalizeHex("#12")).toBeNull();
    expect(normalizeHex("red")).toBeNull();
  });

  it("puts ink on light labels and white on the reds and blues", () => {
    expect(readableOn("#ffc93c")).toBe(INK);
    expect(readableOn("#ff7a3d")).toBe(INK);
    expect(readableOn("#e8344a")).toBe("#ffffff");
    expect(readableOn("#5b61e8")).toBe("#ffffff");
  });
});

describe("the wall", () => {
  const backdrop = (over: Partial<Background>): Background => ({ ...defaultLook().background, ...over });

  it("turns periwinkle into the deep blue of the dark theme", () => {
    expect(away(nightColor(PERIWINKLE), "#2b2e6b")).toBeLessThanOrEqual(4);
  });

  it("keeps text on every wall readable, by day and by night", () => {
    for (const hex of sweep) {
      for (const night of [false, true]) {
        const paint = wallPaint(hex, night);
        expect(contrast(paint.wall, paint.on), `${hex} ${night ? "at night" : "by day"}`).toBeGreaterThanOrEqual(4.5);
        expect(paint.other).not.toBe(paint.on);
      }
    }
  });

  it("paints periwinkle when there is no backdrop", () => {
    expect(averageBackdrop(backdrop({ kind: "transparent" }))).toBeNull();
    expect(wallPaint(null, false)).toEqual({ wall: PERIWINKLE, on: INK, other: CHALK });
  });

  it("finds the colours that a gradient, a pattern and a dimmed picture show", () => {
    const stops = ["#ff0000", "#0000ff"];
    const gradient = backdropColors(backdrop({ kind: "gradient", gradient: { stops, angle: 0 } }));
    expect(gradient?.[0]).toBe(stops[0]);
    expect(gradient?.at(-1)).toBe(stops[1]);
    expect(averageBackdrop(backdrop({ kind: "pattern", pattern: { id: "checks", bg: "#000000", fg: "#ffffff", scale: 100 } }))).toBe(mix("#000000", "#ffffff", 0.5));
    expect(averageBackdrop(backdrop({ kind: "image", imageDim: 50 }), "#ffffff")).toBe(mix("#ffffff", "#000000", 0.5));
  });

  it("darkens every stop of a gradient at night and leaves the original alone", () => {
    const day = backdrop({ kind: "gradient", gradient: { stops: ["#fde68a", "#fb923c"], angle: 90 } });
    const night = nightBackground(day);
    expect(night.gradient.stops.every((stop) => hexToOklch(stop).l < 0.42)).toBe(true);
    expect(day.gradient.stops).toEqual(["#fde68a", "#fb923c"]);
  });

  it("chooses the text for the worst part of a wall", () => {
    expect(textOn(["#ffffff", "#8e9bff"])).toBe(INK);
    expect(textOn(["#101010", "#30307a"])).toBe(CHALK);
  });
});
