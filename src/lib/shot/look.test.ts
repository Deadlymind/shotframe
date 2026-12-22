import { describe, expect, it } from "vitest";
import { applyStyle, canvasPresets, defaultLook, defaultStyle, styleOf, withFrame } from "./defaults";
import { backdropFacts, canvasName, frameName, shadowName } from "./describe";
import { letterPixels, survivors } from "./evidence";
import { frameOptions } from "./frames";
import { canvasToImage, computeLayout, imageToCanvas } from "./geometry";
import { builtInPresets, sanitizeStyle, wallPresets, wearing } from "./presets";
import type { Doc, StylePreset } from "./types";

const doc = (over: Partial<Doc> = {}): Doc => ({ ...defaultLook(), annotations: [], ...over });
const picture = { width: 1440, height: 900 };

describe("built-in looks", () => {
  it("hang eight on the wall of the home page", () => {
    expect(wallPresets).toHaveLength(8);
    expect(new Set(builtInPresets.map((preset) => preset.id)).size).toBe(builtInPresets.length);
    expect(new Set(builtInPresets.map((preset) => preset.name)).size).toBe(builtInPresets.length);
  });

  it.each(builtInPresets.map((preset): [string, StylePreset] => [preset.name, preset]))("%s survives being stored and read again", (_, preset) => {
    expect(sanitizeStyle(JSON.parse(JSON.stringify(preset.style)))).toEqual(preset.style);
  });

  it("change the look and keep what the visitor has written", () => {
    const start = doc();
    const mine = { ...start, frame: { ...start.frame, url: "kettlepine.example" }, caption: { ...start.caption, enabled: true, title: "Mine", autoTitle: false } };
    const next = applyStyle(mine, builtInPresets[1].style, true);
    expect(next.frame).toMatchObject({ kind: "browser", url: "kettlepine.example" });
    expect(next.caption).toMatchObject({ enabled: true, title: "Mine" });
    expect(applyStyle(next, defaultStyle).layout).toEqual(defaultStyle.layout);
  });

  it("can be saved from the current state and applied again", () => {
    const tilted = doc({ layout: { ...defaultStyle.layout, tiltX: 12 } });
    expect(applyStyle(doc(), styleOf(tilted)).layout.tiltX).toBe(12);
    expect(styleOf(tilted)).not.toHaveProperty("annotations");
  });
});

describe("trying on a look", () => {
  const [, poster] = builtInPresets;
  const square = { mode: "preset", presetId: "post-square", width: 1080, height: 1080 } as const;

  it("leaves a canvas size alone that was chosen by hand", () => {
    const next = wearing({ ...defaultLook(), canvas: square }, poster, []);
    expect(next.canvas).toEqual(square);
    expect(next.background).toEqual(poster.style.background);
  });

  it("brings a canvas of its own and takes it away again while nobody has chosen one", () => {
    const tall = builtInPresets.filter((preset) => preset.style.canvas.height > preset.style.canvas.width);
    expect(tall).not.toHaveLength(0);
    for (const preset of tall) {
      const worn = wearing(defaultLook(), preset, []);
      expect(worn.canvas).toEqual(preset.style.canvas);
      expect(wearing(worn, poster, []).canvas).toEqual(poster.style.canvas);
    }
  });

  it("brings the canvas that was saved with a look of your own", () => {
    const mine: StylePreset = { id: "mine", name: "Mine", style: { ...defaultStyle, canvas: square } };
    const byHand = { ...defaultLook(), canvas: { mode: "custom", presetId: "", width: 700, height: 500 } as const };
    expect(wearing(byHand, mine, [mine]).canvas).toEqual(square);
  });
});

describe("looks from before the texts could follow the backdrop", () => {
  const old = (enabled: boolean) => sanitizeStyle({ background: { kind: "solid", color: "#003347" }, caption: { enabled, color: "#14153a" }, watermark: { enabled, color: "#14153a" } });

  it("keep the colours that somebody has seen on them", () => {
    expect(old(true).caption).toMatchObject({ color: "#14153a", autoColor: false });
    expect(old(true).watermark.autoColor).toBe(false);
  });

  it("follow it as soon as a text is turned on for the first time", () => {
    expect(old(false).caption.autoColor).toBe(true);
    expect(old(false).watermark.autoColor).toBe(true);
    expect(sanitizeStyle({ caption: { enabled: true, autoColor: true } }).caption.autoColor).toBe(true);
    expect(sanitizeStyle({ caption: { enabled: false, autoColor: false } }).caption.autoColor).toBe(false);
  });
});

describe("stored looks that are not what they should be", () => {
  it("lose numbers that would freeze the page", () => {
    const style = sanitizeStyle({ canvas: { mode: "custom", width: 1e9, height: -4 }, layout: { scale: 1e6, radius: -3 }, shadow: { blur: 1e9 }, border: { width: 1e4 } });
    expect(style.canvas).toMatchObject({ width: 4096, height: 200 });
    expect(style.layout).toMatchObject({ scale: 400, radius: 0 });
    expect(style.shadow.blur).toBe(300);
    expect(style.border.width).toBe(40);
  });

  it("lose colours and choices that do not exist", () => {
    const style = sanitizeStyle({ background: { kind: "gradient", gradient: { stops: ["#123456", "tomato"] } }, frame: { kind: "gold", paint: 7 }, caption: { font: "wingdings" } });
    expect(style.background.gradient.stops).toEqual(["#123456", "#ffffff"]);
    expect(style.frame).toMatchObject({ kind: "none", paint: "#ffffff" });
    expect(style.caption.font).toBe("sans");
    expect(sanitizeStyle("rubbish")).toEqual(sanitizeStyle({}));
  });
});

describe("frames", () => {
  it("bring their mat and corners with them and take them away again", () => {
    const framed = defaultLook();
    const browser = withFrame(framed, "browser");
    expect(browser.layout).toMatchObject({ inset: 0, radius: 14 });
    expect(withFrame(browser, "moulding").layout).toMatchObject({ inset: 34, radius: 0 });
    expect(withFrame(framed, "moulding")).toBe(framed);
  });

  it("keep a space around the screenshot that belongs to no picture frame", () => {
    const browser = withFrame(defaultLook(), "browser");
    const spaced = { ...browser, layout: { ...browser.layout, inset: 20 } };
    expect(withFrame(spaced, "window").layout.inset).toBe(20);
  });

  it.each(frameOptions.map((frame) => frame.id))("%s fits into every canvas", (kind) => {
    for (const { width, height } of canvasPresets) {
      const layout = computeLayout(doc({ ...withFrame(defaultLook(), kind), canvas: { mode: "preset", presetId: "", width, height } }), picture);
      expect(layout.cardW).toBeLessThanOrEqual(layout.stage.w + 1);
      expect(layout.cardH).toBeLessThanOrEqual(layout.stage.h + 1);
      expect(layout.s).toBeGreaterThan(0);
    }
  });

  it("find the way from the canvas to the screenshot and back, tilted or not", () => {
    for (const change of [{}, { rotate: 12 }, { tiltX: 20, tiltY: -30, perspective: 80, scale: 80 }]) {
      const layout = computeLayout(doc({ layout: { ...defaultStyle.layout, ...change } }), picture);
      const there = imageToCanvas(layout, 0.2, 0.7);
      expect(canvasToImage(layout, there.x, there.y)).toEqual({ x: expect.closeTo(0.2, 6), y: expect.closeTo(0.7, 6) });
    }
  });

  it("wrap the canvas around the screenshot at its own size", () => {
    const layout = computeLayout(doc({ canvas: { mode: "fit", presetId: "", width: 0, height: 0 }, layout: { ...defaultStyle.layout, padding: 0, inset: 0 }, frame: { ...defaultStyle.frame, kind: "none" } }), picture);
    expect([layout.W, layout.H, layout.s]).toEqual([1440, 900, 1]);
  });
});

describe("what a look is called", () => {
  it("names its parts", () => {
    const [gallery] = builtInPresets;
    expect(backdropFacts(gallery.style.background)).toEqual({ name: "Solid", colors: ["#8e9bff"] });
    expect(frameName("moulding")).toBe("Picture frame");
    expect(shadowName({ ...gallery.style.shadow, preset: "custom" })).toBe("Custom");
    expect(canvasName({ mode: "fit", presetId: "", width: 1, height: 1 })).toBe("Fit to image");
    expect(canvasName({ mode: "preset", presetId: "gone", width: 1, height: 1 })).toBe("Custom");
  });
});

describe("evidence that hidden letters are gone", () => {
  // Three dark letter pixels and one half-dark edge on paper.
  const paper = [244, 244, 255, 255];
  const ink = [20, 21, 58, 255];
  const original = new Uint8ClampedArray([paper, ink, ink, paper, paper, ink, [140, 140, 160, 255], paper].flat());
  const letters = letterPixels({ data: original, width: 4 }, { x: 0, y: 0, w: 4, h: 2 });

  it("counts only pixels that are clearly letters", () => {
    expect([...letters]).toEqual([4, 8, 20]);
    expect(letterPixels({ data: new Uint8ClampedArray(64).fill(255), width: 4 }, { x: 0, y: 0, w: 4, h: 4 })).toHaveLength(0);
  });

  it("finds what is left of them", () => {
    expect(survivors(original, original, letters)).toBe(3);
    const covered = original.slice().fill(142);
    expect(survivors(original, covered, letters)).toBe(0);
    const half = original.slice();
    half.set([140, 140, 140, 255], 4);
    expect(survivors(original, half, letters)).toBe(2);
  });
});
