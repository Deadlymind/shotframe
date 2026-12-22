import { describe, expect, it } from "vitest";
import { onPicture, shifted, type Sight, stepped, type View, WHOLE } from "./view";

const sight: Sight = { canvas: { w: 1920, h: 1080 }, room: { w: 960, h: 600 }, fit: 0.5, most: 2 };
/** Where a spot of the canvas is seen, in pixels from the middle of the room. */
const seen = (view: View, spot: { x: number; y: number }) => {
  const zoom = view.zoom || sight.fit;
  return { x: (spot.x - view.x) * sight.canvas.w * zoom, y: (spot.y - view.y) * sight.canvas.h * zoom };
};

describe("looking closer", () => {
  it("keeps what is under the pointer where it is", () => {
    const at = { x: -210, y: 96 };
    const spot = { x: 0.5 + at.x / 960, y: 0.5 + at.y / 540 };
    let view = WHOLE;
    for (const zoom of [0.75, 1.1, 1.9, 1.3]) {
      view = stepped(view, zoom, at, sight);
      expect(view.zoom).toBe(zoom);
      expect(seen(view, spot).x).toBeCloseTo(at.x, 6);
      expect(seen(view, spot).y).toBeCloseTo(at.y, 6);
    }
  });

  it("stops at the largest zoom and comes back to the whole picture", () => {
    const near = stepped(WHOLE, 40, { x: 0, y: 0 }, sight);
    expect(near.zoom).toBe(2);
    expect(stepped(near, 0.51, { x: 300, y: 200 }, sight)).toEqual(WHOLE);
    expect(stepped(near, 0.01, { x: 300, y: 200 }, sight)).toEqual(WHOLE);
  });

  it("never shows the wall beside a picture that is larger than the room", () => {
    const corner = shifted(stepped(WHOLE, 1, { x: 0, y: 0 }, sight), { x: 9000, y: 9000 }, sight);
    // The upper left corner of the picture lies in the upper left corner of the room.
    expect(seen(corner, { x: 0, y: 0 }).x).toBeCloseTo(-480, 6);
    expect(seen(corner, { x: 0, y: 0 }).y).toBeCloseTo(-300, 6);
    const other = shifted(corner, { x: -9000, y: -9000 }, sight);
    expect(seen(other, { x: 1, y: 1 }).x).toBeCloseTo(480, 6);
    expect(seen(other, { x: 1, y: 1 }).y).toBeCloseTo(300, 6);
  });

  it("keeps a side that still fits in the middle", () => {
    const tall: Sight = { canvas: { w: 1080, h: 1920 }, room: { w: 960, h: 600 }, fit: 0.3125, most: 2 };
    const view = shifted(stepped(WHOLE, 0.6, { x: 400, y: 0 }, tall), { x: 500, y: 100 }, tall);
    expect(view.x).toBe(0.5);
    expect(view.y).toBeLessThan(0.5);
  });

  it("moves the picture with the hand", () => {
    const view = stepped(WHOLE, 1, { x: 0, y: 0 }, sight);
    const moved = shifted(view, { x: 96, y: -54 }, sight);
    expect(moved.x).toBeCloseTo(0.45, 6);
    expect(moved.y).toBeCloseTo(0.55, 6);
    expect(shifted(WHOLE, { x: 96, y: -54 }, sight)).toBe(WHOLE);
  });

  it("shows the whole picture again when the room has grown beyond the zoom", () => {
    const view = { zoom: 0.6, x: 0.4, y: 0.5 };
    expect(onPicture(view, sight).zoom).toBe(0.6);
    expect(onPicture(view, { ...sight, room: { w: 1900, h: 1060 }, fit: 0.98 })).toEqual(WHOLE);
  });
});
