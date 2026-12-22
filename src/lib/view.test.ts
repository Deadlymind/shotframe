import { describe, expect, it } from "vitest";
import { closeTo, onPicture, seenOf, shifted, type Sight, stepped, type View, WHOLE } from "./view";

const sight: Sight = { canvas: { w: 1920, h: 1080 }, room: { w: 960, h: 600 }, fit: 0.5, most: 2 };
/** Where a spot of the canvas is seen, in pixels from the middle of the room. */
const seen = (view: View, spot: { x: number; y: number }) => {
  const zoom = view.zoom || sight.fit;
  return { x: (spot.x - view.x) * sight.canvas.w * zoom, y: (spot.y - view.y) * sight.canvas.h * zoom };
};

describe("looking closer", () => {
  it.each([
    ["a room of its own shape", { w: 960, h: 600 }],
    ["a much wider room", { w: 1500, h: 540 }],
    ["a much higher room", { w: 960, h: 1400 }],
  ])("keeps what is under the pointer where it is, in %s", (_, room) => {
    for (const at of [{ x: -210, y: 96 }, { x: 470, y: -260 }, { x: -480, y: 270 }]) {
      const spot = { x: 0.5 + at.x / 960, y: 0.5 + at.y / 540 };
      let view = WHOLE;
      for (const zoom of [0.56, 0.75, 1.1, 1.9, 1.3]) {
        view = stepped(view, zoom, at, { ...sight, room });
        expect(view.zoom).toBe(zoom);
        expect(seen(view, spot).x).toBeCloseTo(at.x, 6);
        expect(seen(view, spot).y).toBeCloseTo(at.y, 6);
      }
    }
  });

  it("stops at the largest zoom and comes back to the whole picture", () => {
    const near = stepped(WHOLE, 40, { x: 0, y: 0 }, sight);
    expect(near.zoom).toBe(2);
    expect(stepped(near, 0.51, { x: 300, y: 200 }, sight)).toEqual(WHOLE);
    expect(stepped(near, 0.01, { x: 300, y: 200 }, sight)).toEqual(WHOLE);
  });

  it("always covers the place where the whole picture hung", () => {
    const corner = shifted(stepped(WHOLE, 1, { x: 0, y: 0 }, sight), { x: 9000, y: 9000 }, sight);
    // The upper left corner of the picture is where it was before anybody looked closer.
    expect(seen(corner, { x: 0, y: 0 }).x).toBeCloseTo(-480, 6);
    expect(seen(corner, { x: 0, y: 0 }).y).toBeCloseTo(-270, 6);
    const other = shifted(corner, { x: -9000, y: -9000 }, sight);
    expect(seen(other, { x: 1, y: 1 }).x).toBeCloseTo(480, 6);
    expect(seen(other, { x: 1, y: 1 }).y).toBeCloseTo(270, 6);
  });

  it("shows one part as large as the room allows", () => {
    // A phone: the picture is wide, the room is not, and the screenshot takes up a part of the canvas.
    const phone: Sight = { canvas: { w: 1920, h: 1080 }, room: { w: 374, h: 310 }, fit: 374 / 1920, most: 2 };
    const part = { x: 340, y: 160, w: 1240, h: 760 };
    const view = closeTo(part, phone);
    expect(part.w * view.zoom).toBeCloseTo(374 / 1.04, 6);
    expect(view.x).toBeCloseTo(0.5, 6);
    expect(view.y).toBeCloseTo(0.5, 6);
    // A part that is as large as the picture is the whole picture, and a tiny one is not blown up without end.
    expect(closeTo({ x: 0, y: 0, w: 1920, h: 1080 }, phone)).toEqual(WHOLE);
    expect(closeTo({ x: 10, y: 10, w: 4, h: 4 }, phone).zoom).toBe(2);
  });

  it("knows what is seen of the picture", () => {
    expect(seenOf(400, 0.5, 1000)).toEqual({ size: 400, shift: 0 });
    // Twice as wide as the room, and its first quarter is in the middle: its edge is just at the edge of the room.
    expect(seenOf(2000, 0.25, 1000)).toEqual({ size: 1000, shift: 0 });
    // Narrower than the room, and pushed to one side.
    expect(seenOf(600, 0.25, 1000)).toEqual({ size: 600, shift: 150 });
    expect(seenOf(1200, 0.75, 1000)).toEqual({ size: 800, shift: -100 });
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
