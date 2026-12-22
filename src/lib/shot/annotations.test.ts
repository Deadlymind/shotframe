import { describe, expect, it } from "vitest";
import { annBounds, annHandles, annotationAt, defaultAnnotationAt, evenly, hitTest, moveAnnotation, nudgeSize, overhang, paintedBounds, resizeAnnotation } from "./annotations";
import { createAnnotation, defaultLook, toolLabels, withFrame } from "./defaults";
import { annotationUnit, computeLayout } from "./geometry";
import type { Annotation, AnnotationType, LayoutSettings } from "./types";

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

describe("marks that hang over the edge", () => {
  const plain = withFrame(defaultLook(), "none");
  const layoutWith = (change: Partial<LayoutSettings> = {}) => computeLayout({ ...plain, layout: { ...plain.layout, ...change }, annotations: [] }, { width: iw, height: ih });
  const NOTHING = { l: 0, t: 0, r: 0, b: 0 };

  it("get as much room as they paint", () => {
    const layout = layoutWith();
    const step = { ...createAnnotation("step", 1, 0.5, "#e8344a", []), size: 100 } as Annotation;
    expect(overhang([step], layout)).toEqual({ ...NOTHING, r: expect.closeTo(50 * annotationUnit(iw, ih) * layout.s, 6) });
    expect(overhang([{ ...step, x: 0.5 } as Annotation], layout)).toEqual(NOTHING);
  });

  it("include the head of an arrow and the ring of a lens", () => {
    const arrow = { ...createAnnotation("arrow", 0.5, 0.5, "#e8344a", []), x2: 1, y2: 0.5, width: 10 } as Annotation;
    expect(paintedBounds(arrow, iw, ih).x + paintedBounds(arrow, iw, ih).w).toBeGreaterThan(iw + 10);
    const lens = { ...createAnnotation("magnifier", 0.5, 0.5, "#e8344a", []), sx: 0, sy: 0 } as Annotation;
    const bounds = paintedBounds(lens, iw, ih);
    expect(bounds.x).toBeLessThan(0);
    expect(bounds.x + bounds.w).toBeGreaterThan(500 + (220 * annotationUnit(iw, ih)) / 2);
  });

  it("do not count when they belong to the picture itself", () => {
    const wide = (type: AnnotationType) => box({ id: type, type, x: -1, w: 3 } as Partial<Annotation> & { id: string });
    expect(overhang((["cover", "blur", "pixelate", "spotlight", "highlight"] as const).map(wide), layoutWith())).toEqual(NOTHING);
  });

  it("never bring a tilted card behind the camera", () => {
    const far = { ...createAnnotation("arrow", -50, -50, "#e8344a", []), x2: 50, y2: 50 } as Annotation;
    for (const change of [{}, { tiltX: 60, tiltY: 60, perspective: 100 }, { tiltY: -20 }]) {
      const layout = layoutWith(change);
      const { l, t, r, b } = overhang([far], layout);
      const depths = [
        [-l, -t],
        [layout.cardW + r, -t],
        [-l, layout.cardH + b],
        [layout.cardW + r, layout.cardH + b],
      ].map(([x, y]) => layout.M[6] * x + layout.M[7] * y + layout.M[8]);
      expect(Math.min(...depths)).toBeGreaterThan(0.05);
      expect(l).toBeGreaterThan(0);
    }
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
