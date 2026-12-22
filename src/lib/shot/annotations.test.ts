import { describe, expect, it } from "vitest";
import { annBounds, annHandles, annotationAt, defaultAnnotationAt, evenly, hitTest, moveAnnotation, nudgeSize, resizeAnnotation } from "./annotations";
import { createAnnotation, toolLabels } from "./defaults";
import { annotationUnit } from "./geometry";
import type { Annotation, AnnotationType } from "./types";

const [iw, ih] = [1000, 1000];
const box = (over: Partial<Annotation> & { id: string }) => ({ type: "rect", color: "#e8344a", x: 0.2, y: 0.2, w: 0.6, h: 0.6, width: 5, fill: false, ...over }) as Annotation;
const types = Object.keys(toolLabels) as AnnotationType[];

describe("choosing a mark with a click", () => {
  const frame = box({ id: "frame" });
  const cover = box({ id: "cover", type: "cover", x: 0.4, y: 0.4, w: 0.1, h: 0.1 });

  it("reaches a mark that lies inside a hollow shape drawn later", () => {
    expect(annotationAt([cover, frame], { x: 450, y: 450 }, iw, ih, 6)?.id).toBe("cover");
  });

  it("still takes the hollow shape when there is nothing else inside it", () => {
    expect(annotationAt([cover, frame], { x: 700, y: 700 }, iw, ih, 6)?.id).toBe("frame");
    expect(annotationAt([cover, frame], { x: 201, y: 500 }, iw, ih, 6)?.id).toBe("frame");
    expect(annotationAt([cover, frame], { x: 950, y: 950 }, iw, ih, 6)).toBeNull();
  });

  it("takes the topmost of two that overlap", () => {
    const upper = box({ id: "upper", fill: true });
    expect(annotationAt([cover, upper], { x: 450, y: 450 }, iw, ih, 6)?.id).toBe("upper");
  });

  it("follows the outline of ellipses and round spotlights", () => {
    const ellipse = box({ id: "e", type: "ellipse" });
    expect(hitTest(ellipse, { x: 500, y: 202 }, iw, ih, 6, false)).toBe(true);
    expect(hitTest(ellipse, { x: 230, y: 230 }, iw, ih, 6, false)).toBe(false);
    const light = box({ id: "s", type: "spotlight", round: true, strength: 60 } as Partial<Annotation> & { id: string });
    expect(hitTest(light, { x: 800, y: 500 }, iw, ih, 6, false)).toBe(true);
    expect(hitTest(light, { x: 500, y: 500 }, iw, ih, 6, false)).toBe(false);
  });

  it("measures arrows by their line, not by the box around them", () => {
    const arrow = { ...createAnnotation("arrow", 0.1, 0.1, "#e8344a", []), x2: 0.9, y2: 0.9 } as Annotation;
    expect(hitTest(arrow, { x: 500, y: 505 }, iw, ih, 6)).toBe(true);
    expect(hitTest(arrow, { x: 200, y: 800 }, iw, ih, 6)).toBe(false);
  });
});

describe("placing and changing marks", () => {
  it.each(types)("puts a %s of a useful size where it was asked for", (type) => {
    const mark = defaultAnnotationAt(type, 0.5, 0.5, "#e8344a", [], iw, ih);
    const bounds = annBounds(mark, iw, ih);
    expect(bounds.w).toBeGreaterThan(20);
    expect(bounds.x + bounds.w).toBeGreaterThan(300);
    expect(bounds.x).toBeLessThan(700);
    expect(annHandles(mark, iw, ih).length).toBeGreaterThan(0);
  });

  it("counts numbered steps on", () => {
    const first = createAnnotation("step", 0.1, 0.1, "#e8344a", []);
    const second = createAnnotation("step", 0.2, 0.2, "#e8344a", [first]);
    expect(second).toMatchObject({ type: "step", n: 2 });
  });

  it("turns a box over when a corner is dragged past the opposite one", () => {
    const mark = resizeAnnotation(box({ id: "b" }), "se", { x: 0.1, y: 0.1 }, iw, ih);
    expect(mark).toMatchObject({ x: 0.1, y: 0.1, w: expect.closeTo(0.1), h: expect.closeTo(0.1) });
  });

  it("moves the lens of a magnifier without moving what it shows", () => {
    const lens = defaultAnnotationAt("magnifier", 0.3, 0.3, "#e8344a", [], iw, ih);
    const moved = moveAnnotation(lens, 0.1, 0);
    expect(moved).toMatchObject({ sx: 0.3, sy: 0.3 });
    expect(resizeAnnotation(moved, "source", { x: 0.7, y: 2 }, iw, ih)).toMatchObject({ sx: 0.7, sy: 1 });
    expect(resizeAnnotation({ ...lens, x: 0.5, y: 0.5 } as Annotation, "size", { x: 0.65, y: 0.5 }, iw, ih)).toMatchObject({ size: Math.round(300 / annotationUnit(iw, ih)) });
  });

  it("grows with Alt and an arrow key, but never to nothing", () => {
    expect(nudgeSize(box({ id: "b", w: 0.006 }), -0.005, 0)).toMatchObject({ w: 0.005 });
    expect(nudgeSize(createAnnotation("step", 0, 0, "#e8344a", []), 0.005, 0)).toMatchObject({ size: 48 });
  });
});

describe("dragging with Shift", () => {
  it("keeps an arrow on steps of 45 degrees, measured on the screen and not in fractions", () => {
    const end = evenly("arrow", { x: 0, y: 0 }, { x: 0.5, y: 0.02 }, 1000, 500);
    expect(end.y).toBeCloseTo(0);
    const slanted = evenly("arrow", { x: 0, y: 0 }, { x: 0.2, y: 0.36 }, 1000, 500);
    expect(slanted.x * 1000).toBeCloseTo(slanted.y * 500);
  });

  it("makes a box as high as it is wide, in the direction of the drag", () => {
    const end = evenly("rect", { x: 0.5, y: 0.5 }, { x: 0.4, y: 0.52 }, 1000, 500);
    expect(end.x).toBeCloseTo(0.4);
    expect(end.y).toBeCloseTo(0.7);
  });
});
