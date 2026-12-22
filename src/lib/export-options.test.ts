import { describe, expect, it } from "vitest";
import { AS_SET, choicesFor, firstOptions, nameWith, onCanvas, readOptions, sizesToPick, toggled } from "./export-options";
import { defaultDoc } from "./shot/defaults";
import type { ShotImage } from "./shot/types";

describe("export settings a browser has kept", () => {
  it("come back as they were", () => {
    const options = { format: "webp" as const, scale: 3, quality: 0.6 };
    expect(readOptions(JSON.stringify(options))).toEqual(options);
  });

  it("fall back one by one when they make no sense", () => {
    expect(readOptions(null)).toEqual(firstOptions);
    expect(readOptions("{broken")).toEqual(firstOptions);
    expect(readOptions('"png"')).toEqual(firstOptions);
    expect(readOptions('{"format":"toString","scale":40,"quality":0.5}')).toEqual({ ...firstOptions, quality: 0.5 });
  });
});

describe("the sizes of one export", () => {
  it("never end up empty", () => {
    expect(toggled([AS_SET], "story")).toEqual([AS_SET, "story"]);
    expect(toggled([AS_SET, "story"], AS_SET)).toEqual(["story"]);
    expect(toggled(["story"], "story")).toEqual([AS_SET]);
  });
});

describe("what every size becomes", () => {
  const assets = { image: { width: 1440, height: 900 } as ShotImage, bgImage: null };
  const doc = defaultDoc();
  const sizeOf = (scale: number, id: string, picture = doc) => {
    const { width, height, tooLarge } = choicesFor(picture, assets, scale).find((one) => one.id === id) ?? {};
    return { width, height, tooLarge };
  };

  it("is counted at the chosen scale", () => {
    expect(sizeOf(1, "post-square")).toEqual({ width: 1080, height: 1080, tooLarge: false });
    expect(sizeOf(2, "post-square")).toEqual({ width: 2160, height: 2160, tooLarge: false });
    expect(sizeOf(3, AS_SET)).toEqual({ width: 5760, height: 3240, tooLarge: false });
  });

  it("is judged one by one: a canvas that is too large does not stop the others", () => {
    const huge = { ...doc, canvas: { mode: "custom", presetId: "", width: 4096, height: 4096 } as const };
    expect(sizeOf(3, AS_SET, huge)).toEqual({ width: 12_288, height: 12_288, tooLarge: true });
    expect(sizeOf(3, "post-square", huge)).toEqual({ width: 3240, height: 3240, tooLarge: false });
    expect(sizeOf(1, AS_SET, huge).tooLarge).toBe(false);
  });

  it("is measured on the canvas it is drawn on, the current one first", () => {
    const choices = choicesFor(doc, assets, 1);
    expect(choices.map(({ id }) => id)).toEqual([AS_SET, ...sizesToPick.map(({ id }) => id)]);
    expect(onCanvas(doc, null)).toBe(doc);
    expect(onCanvas(doc, choices[1].canvas).canvas).toMatchObject({ width: 1200, height: 630, mode: "preset" });
  });
});

describe("the names of the files", () => {
  it("never lose the size to a long name", () => {
    const long = "Checkout, third draft with the new summary and every field open ".repeat(3);
    const name = nameWith(long, "-post-portrait-2160x2700");
    expect(name.endsWith("-post-portrait-2160x2700")).toBe(true);
    expect(name).toHaveLength(80);
    expect(nameWith(long, "-1920x1080")).not.toBe(nameWith(long, "-2160x2160"));
  });

  it("stay whole when there is room", () => {
    expect(nameWith("checkout", "-1920x1080")).toBe("checkout-1920x1080");
  });

  it("do not cut a letter in half", () => {
    const name = nameWith("👩‍🚀".repeat(40), "-1920x1080");
    expect(name.replace("-1920x1080", "")).toBe("👩‍🚀".repeat(14));
  });
});
