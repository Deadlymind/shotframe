import { describe, expect, it } from "vitest";
import { contrast } from "./color";
import { defaultLook, defaultStyle } from "./defaults";
import { computeLayout } from "./geometry";
import { builtInPresets } from "./presets";
import type { Background, Look } from "./types";
import { backdropColors, backdropIn, CHALK, INK, textColors } from "./wall";

const shot = { width: 1440, height: 900 };
const titled = (change: Partial<Look> = {}): Look => {
  const look = defaultLook();
  return { ...look, caption: { ...look.caption, enabled: true, title: "Monday" }, watermark: { ...look.watermark, enabled: true }, ...change };
};
const colorsOf = (look: Look, pictureColor?: string) => textColors(look, computeLayout({ ...look, annotations: [] }, shot), pictureColor);
const backdrop = (change: Partial<Background>): Background => ({ ...defaultStyle.background, ...change });

describe("title and watermark on the backdrop", () => {
  it("keep the colours of every built-in look", () => {
    for (const { style } of builtInPresets) {
      const look = titled({ background: style.background });
      const worn = { ...look, caption: { ...look.caption, ...style.caption }, watermark: { ...look.watermark, color: style.watermark.color } };
      expect(colorsOf(worn)).toEqual({ caption: style.caption.color, watermark: style.watermark.color });
    }
  });

  it("change on a backdrop that swallows them", () => {
    const dark = titled({ background: backdrop({ kind: "solid", color: "#003347" }) });
    expect(colorsOf(dark)).toEqual({ caption: CHALK, watermark: CHALK });
    expect(contrast("#003347", colorsOf(dark).caption)).toBeGreaterThan(4.5);
  });

  it("stay as they are once somebody has picked a colour", () => {
    const look = titled({ background: backdrop({ kind: "solid", color: "#003347" }) });
    const picked = { ...look, caption: { ...look.caption, color: "#1e293b", autoColor: false } };
    expect(colorsOf(picked)).toEqual({ caption: "#1e293b", watermark: CHALK });
  });

  it("go by the part of a gradient they stand on", () => {
    // Dark at the top, light at the bottom.
    const look = titled({ background: backdrop({ kind: "gradient", gradient: { stops: ["#0b0b20", "#fdf6d8"], angle: 180 } }) });
    expect(colorsOf(look)).toEqual({ caption: CHALK, watermark: INK });
  });

  it("go by the edge of an own picture, with its dimming", () => {
    const look = titled({ background: backdrop({ kind: "image", imageDim: 0 }) });
    expect(colorsOf(look, "#f2f0e6").caption).toBe(INK);
    expect(colorsOf(look, "#23301f").caption).toBe(CHALK);
    expect(colorsOf({ ...look, background: { ...look.background, imageDim: 80 } }, "#f2f0e6").caption).toBe(CHALK);
  });

  it("keep their colour where there is no backdrop", () => {
    expect(colorsOf(titled({ background: backdrop({ kind: "transparent" }) })).caption).toBe(INK);
  });
});

describe("the colours behind an area", () => {
  it("run along a gradient the way it is drawn", () => {
    const bg = backdrop({ kind: "gradient", gradient: { stops: ["#000000", "#ffffff"], angle: 90 } });
    const left = backdropIn(bg, { x: 0, y: 0, w: 10, h: 100 }, 1000, 500) ?? [];
    const right = backdropIn(bg, { x: 990, y: 0, w: 10, h: 100 }, 1000, 500) ?? [];
    expect(contrast(left[0], "#ffffff")).toBeGreaterThan(18);
    expect(contrast(right[6], "#000000")).toBeGreaterThan(18);
  });

  it("are the same everywhere on one flat colour", () => {
    const bg = backdrop({ kind: "solid", color: "#1f4d3a" });
    expect(backdropIn(bg, { x: 0, y: 0, w: 1, h: 1 }, 100, 100)).toEqual(backdropColors(bg));
  });
});
