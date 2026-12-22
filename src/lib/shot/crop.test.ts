import { describe, expect, it } from "vitest";
import { cropPixels, remapAnnotations, tidyCrop, within } from "./crop";
import { annotationUnit } from "./geometry";
import { trimmedRect } from "./trim";
import type { Annotation, Rect } from "./types";

type Rgba = [number, number, number, number];

/** Paints a plain picture with one box in it and hands out its pixels. */
function painted(width: number, height: number, plain: Rgba, box: Rect, inside: Rgba) {
  const at = (x: number, y: number) => (x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h ? inside : plain);
  return (x0: number, y0: number, w: number, h: number) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(at(x0 + x, y0 + y), (y * w + x) * 4);
    return data;
  };
}

describe("trimming plain borders", () => {
  const box = { x: 40, y: 25, w: 120, h: 60 };

  it("keeps exactly the content", () => {
    const rect = trimmedRect(painted(200, 100, [255, 255, 255, 255], box, [20, 21, 58, 255]), 200, 100);
    expect(rect && cropPixels({ width: 200, height: 100 }, rect)).toEqual(box);
  });

  it("sees transparent borders as plain, whatever colour hides in them", () => {
    const rect = trimmedRect(painted(200, 100, [0, 0, 0, 0], box, [250, 250, 250, 255]), 200, 100);
    expect(rect && cropPixels({ width: 200, height: 100 }, rect)).toEqual(box);
  });

  it("forgives slight noise but not a pale line", () => {
    const noisy = painted(200, 100, [250, 250, 250, 255], box, [244, 244, 244, 255]);
    expect(trimmedRect(noisy, 200, 100)).toBeNull();
    const line = painted(200, 100, [250, 250, 250, 255], box, [225, 225, 235, 255]);
    expect(trimmedRect(line, 200, 100)).not.toBeNull();
  });

  it("leaves a picture alone that has no border or nothing else", () => {
    const whole = { x: 0, y: 0, w: 200, h: 100 };
    const read = (x0: number, y0: number, w: number, h: number) => {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([((x0 + x) * 37) % 256, ((y0 + y) * 91) % 256, 0, 255], (y * w + x) * 4);
      return data;
    };
    expect(trimmedRect(read, 200, 100)).toBeNull();
    expect(trimmedRect(painted(200, 100, [9, 9, 9, 255], whole, [9, 9, 9, 255]), 200, 100)).toBeNull();
  });
});

describe("crops", () => {
  const size = { width: 1000, height: 500 };

  it("stay inside the picture and at least one pixel large", () => {
    expect(cropPixels(size, { x: 0.99999, y: 2, w: 0.5, h: -1 })).toEqual({ x: 999, y: 499, w: 1, h: 1 });
  });

  it("have one way to say that nothing is cut", () => {
    expect(tidyCrop(size, { x: 0, y: 0, w: 1, h: 1 })).toBeNull();
    expect(tidyCrop(size, { x: 0.0001, y: 0, w: 0.9999, h: 1 })).toBeNull();
    expect(tidyCrop(size, { x: 0.1, y: 0, w: 0.5, h: 1 })).toEqual({ x: 0.1, y: 0, w: 0.5, h: 1 });
  });

  it("can be cropped again", () => {
    expect(within({ x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 })).toEqual({ x: 0.75, y: 0.25, w: 0.25, h: 0.25 });
  });

  const marks: Annotation[] = [
    { id: "arrow", type: "arrow", color: "#e8344a", x1: 0.2, y1: 0.2, x2: 0.6, y2: 0.7, width: 6 },
    { id: "lens", type: "magnifier", color: "#e8344a", x: 0.7, y: 0.3, sx: 0.4, sy: 0.5, size: 200, zoom: 2 },
    { id: "box", type: "cover", color: "#14153a", x: 0.3, y: 0.4, w: 0.2, h: 0.1, strength: 14 },
  ];

  it("leave every mark on the same pixels and at the same size", () => {
    const crop = { x: 0.25, y: 0.1, w: 0.5, h: 0.8 };
    const [arrow, lens, box] = remapAnnotations(marks, size, null, crop);
    const cut = cropPixels(size, crop);
    const x = (v: number) => cut.x + v * cut.w;
    const y = (v: number) => cut.y + v * cut.h;
    if (arrow.type !== "arrow" || lens.type !== "magnifier" || box.type !== "cover") throw new Error("The types have changed.");
    expect([x(arrow.x1), y(arrow.y1), x(arrow.x2), y(arrow.y2)]).toEqual([200, 100, 600, 350].map((v) => expect.closeTo(v, 2)));
    expect([x(lens.sx), y(lens.sy)]).toEqual([400, 250].map((v) => expect.closeTo(v, 2)));
    expect([x(box.x), y(box.y), box.w * cut.w, box.h * cut.h]).toEqual([300, 200, 200, 50].map((v) => expect.closeTo(v, 2)));
    expect(lens.size * annotationUnit(cut.w, cut.h)).toBeCloseTo(200 * annotationUnit(1000, 500), 0);
  });

  it("can be undone without moving a mark", () => {
    const crop = { x: 0.25, y: 0.1, w: 0.5, h: 0.8 };
    const back = remapAnnotations(remapAnnotations(marks, size, null, crop), size, crop, null);
    for (const [i, mark] of back.entries()) {
      for (const [key, value] of Object.entries(mark)) {
        const before = marks[i][key as keyof Annotation];
        if (typeof value === "number") expect(value).toBeCloseTo(Number(before), key === "size" || key === "width" || key === "strength" ? 0 : 4);
        else expect(value).toBe(before);
      }
    }
  });
});
