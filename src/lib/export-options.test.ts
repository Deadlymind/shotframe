import { describe, expect, it } from "vitest";
import { AS_SET, canvasesOf, firstOptions, readOptions, toggled } from "./export-options";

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

  it("are drawn in the order of the list, the canvas on the wall first", () => {
    expect(canvasesOf(["story", "og", AS_SET]).map((one) => one?.id ?? null)).toEqual([null, "og", "story"]);
  });
});
