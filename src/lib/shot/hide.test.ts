import { describe, expect, it } from "vitest";
import { holdsMore } from "./clean";
import { groundOf, touched, type Veil, veilsOf } from "./hide";
import type { Annotation, RedactAnn, Shot } from "./types";

const mark = (id: string, type: RedactAnn["type"], x: number, w: number): RedactAnn => ({ id, type, color: "#14153a", x, y: 0.1, w, h: 0.2, strength: 14 });
const names = (veils: readonly Veil[]) => veils.map(({ type, area }) => `${type} ${area.x}`);

describe("the order in which things are hidden", () => {
  const cover = mark("c", "cover", 0.1, 0.1);
  const blur = mark("b", "blur", 0.2, 0.1);
  const blocks = mark("p", "pixelate", 0.3, 0.1);

  it("puts covers last, wherever they lie among the marks", () => {
    for (const marks of [
      [cover, blur, blocks],
      [blur, cover, blocks],
      [blur, blocks, cover],
    ])
      expect(names(veilsOf(marks, 1000, 1000))).toEqual(["blur 200", "pixelate 300", "cover 100"]);
  });

  it("keeps blur and pixelation as the marks lie and leaves out everything that hides nothing", () => {
    const arrow: Annotation = { id: "a", type: "arrow", color: "#e8344a", x1: 0, y1: 0, x2: 1, y2: 1, width: 6 };
    expect(names(veilsOf([blocks, arrow, blur, { ...cover, x: 2 }], 1000, 1000))).toEqual(["pixelate 300", "blur 200"]);
    expect(veilsOf([arrow], 1000, 1000)).toEqual([]);
  });

  it("takes in every pixel that an area only touches", () => {
    expect(touched({ x: 10.9, y: 4.2, w: 5.2, h: 0.3 }, 100, 100)).toEqual({ x: 10, y: 4, w: 7, h: 1 });
    expect(touched({ x: -20, y: 90, w: 500, h: 500 }, 100, 100)).toEqual({ x: 0, y: 90, w: 100, h: 10 });
    expect(touched({ x: 100, y: 0, w: 5, h: 5 }, 100, 100)).toBeNull();
  });

  it("takes a little more from a small copy, where the pixels have run into each other", () => {
    expect(veilsOf([cover], 420, 280, 2).map(({ area }) => area)).toEqual([{ x: 40, y: 26, w: 46, h: 60 }]);
    expect(veilsOf([mark("e", "blur", 0, 1)], 420, 280, 2).map(({ area }) => area)).toEqual([{ x: 0, y: 26, w: 420, h: 60 }]);
  });
});

describe("what a blurred area is computed from", () => {
  it("includes what lies under it, and what lies under that", () => {
    const veils = veilsOf([mark("1", "pixelate", 0, 0.2), mark("2", "blur", 0.15, 0.2), mark("3", "blur", 0.3, 0.2), mark("far", "pixelate", 0.8, 0.1), mark("4", "blur", 0.45, 0.2), mark("c", "cover", 0.05, 0.02), mark("d", "cover", 0.9, 0.05)], 1000, 1000);
    const last = veils.findIndex(({ area }) => area.x === 450);
    expect(names(groundOf(veils, last))).toEqual(["pixelate 0", "blur 150", "blur 300", "blur 450", "cover 50"]);
  });

  it("is nothing but itself when it stands alone", () => {
    const veils = veilsOf([mark("1", "blur", 0, 0.1), mark("2", "blur", 0.1, 0.1), mark("c", "cover", 0.5, 0.1)], 1000, 1000);
    expect(groundOf(veils, 1)).toEqual([veils[1]]);
  });
});

describe("a project file", () => {
  const shot = (change: Partial<Shot>): Shot => ({ id: "s", name: "s", source: { kind: "sample", id: "code" }, crop: null, annotations: [], ...change });

  it("holds more than its picture shows once something is hidden or cropped", () => {
    const light: Annotation = { id: "l", type: "spotlight", color: "#14153a", x: 0, y: 0, w: 1, h: 1, strength: 60, round: false };
    expect(holdsMore(shot({}))).toBe(false);
    expect(holdsMore(shot({ annotations: [light] }))).toBe(false);
    expect(holdsMore(shot({ crop: { x: 0, y: 0, w: 0.5, h: 0.5 } }))).toBe(true);
    for (const type of ["cover", "blur", "pixelate"] as const) expect(holdsMore(shot({ annotations: [light, mark("x", type, 0.1, 0.1)] }))).toBe(true);
  });
});
