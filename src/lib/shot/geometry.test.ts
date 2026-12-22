import { describe, expect, it } from "vitest";
import { defaultLook, defaultStyle, MAX_EXPORT_PIXELS, withFrame } from "./defaults";
import { exportTooLarge } from "./export";
import { frameOptions } from "./frames";
import { computeLayout, imageToCanvas } from "./geometry";
import type { Assets, Doc, FrameKind, ShotImage } from "./types";

const fitted = (kind: FrameKind, change: Partial<Doc> = {}): Doc => ({ ...withFrame(defaultLook(), kind), canvas: { mode: "fit", presetId: "", width: 0, height: 0 }, annotations: [], ...change });

describe("a canvas that fits its image", () => {
  const sizes = [
    { width: 3840, height: 2160 },
    { width: 1440, height: 12_000 },
    { width: 1170, height: 2532 },
    { width: 320, height: 200 },
  ];

  it.each(frameOptions.map(({ id }) => id))("shows every pixel of the screenshot in a %s frame", (kind) => {
    for (const size of sizes) {
      const layout = computeLayout(fitted(kind), size);
      expect(layout.s).toBe(1);
      expect([layout.image.w, layout.image.h]).toEqual([size.width, size.height]);
      const corner = imageToCanvas(layout, 0, 0);
      expect(corner.x).toBeCloseTo(Math.round(corner.x), 6);
      expect(corner.y).toBeCloseTo(Math.round(corner.y), 6);
    }
  });

  it("only gives way where no browser could write the file, and then no more than it has to", () => {
    const wide = { ...defaultLook().layout, padding: 30 };
    for (const size of [
      { width: 8000, height: 5000 },
      { width: 1440, height: 27_000 },
    ]) {
      const doc = fitted("moulding", { layout: wide });
      const layout = computeLayout(doc, size);
      expect(layout.s).toBeLessThan(1);
      expect(exportTooLarge(doc, { image: size as ShotImage, bgImage: null } satisfies Assets, 1)).toBe(false);
      expect(Math.max((layout.W * layout.H) / MAX_EXPORT_PIXELS, layout.W / 16_000, layout.H / 16_000)).toBeGreaterThan(0.95);
    }
  });

  it("gives a long page a frame that suits its width", () => {
    const long = computeLayout(fitted("browser"), { width: 1440, height: 12_000 });
    expect(long.insets.t).toBeGreaterThan(50);
    expect(long.insets.t).toBeLessThan(90);
    const usual = computeLayout(fitted("browser"), { width: 1920, height: 1080 });
    expect(usual.insets.t).toBe(46);
  });

  it("makes room for a title", () => {
    const { caption } = defaultLook();
    const plain = computeLayout(fitted("none"), sizes[0]);
    const titled = computeLayout(fitted("none", { caption: { ...caption, ...defaultStyle.caption, enabled: true, title: "A title" } }), sizes[0]);
    expect(titled.H).toBeGreaterThan(plain.H);
    expect(titled.s).toBe(1);
  });
});
