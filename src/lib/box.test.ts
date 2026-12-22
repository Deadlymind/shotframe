import { describe, expect, it } from "vitest";
import { reshape } from "./box";

const box = { x: 0.2, y: 0.2, w: 0.4, h: 0.4 };

describe("reshaping a box", () => {
  it("moves it and stops at the edges of the picture", () => {
    expect(reshape(box, null, 0.1, -0.1)).toEqual({ ...box, x: expect.closeTo(0.3) as number, y: expect.closeTo(0.1) as number });
    expect(reshape(box, null, 5, 5)).toEqual({ ...box, x: 0.6, y: 0.6 });
    expect(reshape(box, null, -5, -5)).toEqual({ ...box, x: 0, y: 0 });
  });

  it("moves only the edges that are held", () => {
    const wider = reshape(box, "e", 0.1, 0.3);
    expect(wider.w).toBeCloseTo(0.5);
    expect(wider.h).toBeCloseTo(0.4);
    const corner = reshape(box, "nw", 0.1, 0.1);
    expect(corner.x).toBeCloseTo(0.3);
    expect(corner.y).toBeCloseTo(0.3);
    expect(corner.x + corner.w).toBeCloseTo(0.6);
    expect(corner.y + corner.h).toBeCloseTo(0.6);
  });

  it("never turns the box inside out", () => {
    expect(reshape(box, "w", 5, 0).w).toBeCloseTo(0.03);
    expect(reshape(box, "s", 0, -5, { x: 0.1, y: 0.1 }).h).toBeCloseTo(0.1);
  });
});
