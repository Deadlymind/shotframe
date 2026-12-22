import { describe, expect, it } from "vitest";
import { type Bench, freshBench, onlySample, roomOn, sampleShot, shotOf, whereToLook, withoutShot, withShot, withShots } from "./bench";
import { keyOf, listOf, packBench, picturesOf, unpackBench } from "./draft";
import { createAnnotation } from "./shot/defaults";
import { MAX_SHOTS } from "./shot/project";
import type { Shot } from "./shot/types";

const file = (id: string): Shot => ({ id, name: id, source: { kind: "file", blob: new Blob([id], { type: "image/png" }) }, crop: null, annotations: [] });
const benchOf = (...ids: string[]): Bench => ({ ...freshBench(), shots: ids.map(file) });

describe("the bench", () => {
  it("gives the place of an untouched sample to the first real screenshot", () => {
    const fresh = freshBench();
    expect(onlySample(fresh)).toBe(true);
    expect(withShots(fresh, [file("a")]).shots.map(({ id }) => id)).toEqual(["a"]);
  });

  it("keeps a sample that somebody has drawn on", () => {
    const drawn = withShot(freshBench(), "first", (shot) => ({ ...shot, annotations: [createAnnotation("step", 0.5, 0.5, "#e8344a", [])] }));
    expect(onlySample(drawn)).toBe(false);
    expect(withShots(drawn, [file("a")]).shots.map(({ id }) => id)).toEqual(["first", "a"]);
  });

  it("never holds more screenshots than it has room for", () => {
    const many = withShots(benchOf("a"), Array.from({ length: MAX_SHOTS + 5 }, (_, i) => file(`n${i}`)));
    expect(many.shots).toHaveLength(MAX_SHOTS);
    expect(roomOn(many)).toBe(0);
    expect(roomOn(freshBench())).toBe(MAX_SHOTS);
  });

  it("shows the sample again after the last screenshot is gone", () => {
    const empty = withoutShot(benchOf("a"), "a");
    expect(empty.shots).toHaveLength(1);
    expect(empty.shots[0].source).toEqual({ kind: "sample", id: "dashboard" });
  });

  it("falls back to the first screenshot for an unknown id", () => {
    expect(shotOf(benchOf("a", "b"), "nowhere").id).toBe("a");
  });
});

describe("where to look after a change", () => {
  const before = benchOf("a", "b", "c");

  it("stays while the look or this screenshot changes", () => {
    expect(whereToLook(before, { ...before, look: { ...before.look } }, "b")).toBe("b");
    expect(whereToLook(before, withShot(before, "b", (shot) => ({ ...shot, name: "new" })), "b")).toBe("b");
  });

  it("goes to the first new one", () => {
    expect(whereToLook(before, withShots(before, [file("d"), file("e")]), "a")).toBe("d");
  });

  it("goes to the one that undo has changed", () => {
    const after = withShot(before, "c", (shot) => ({ ...shot, name: "new" }));
    expect(whereToLook(after, before, "a")).toBe("c");
  });

  it("goes to the neighbour of one that is gone", () => {
    expect(whereToLook(before, withoutShot(before, "b"), "b")).toBe("c");
    expect(whereToLook(before, withoutShot(before, "c"), "c")).toBe("b");
  });
});

describe("the stored draft", () => {
  it("holds no pictures in the part that is written often, and finds them again", () => {
    const bench: Bench = { ...benchOf("a", "b"), backdrop: { blob: new Blob(["wall"], { type: "image/png" }), name: "wall" } };
    const mixed = { ...bench, shots: [...bench.shots, sampleShot("code", "s")] };
    const stored = JSON.parse(JSON.stringify(packBench(mixed, "b"))) as unknown;
    const pictures = picturesOf(mixed);
    expect(Object.keys(pictures)).toHaveLength(3);
    const back = unpackBench(stored, pictures);
    expect(back?.current).toBe("b");
    expect(back?.shots.map(({ id }) => id)).toEqual(["a", "b", "s"]);
    expect(back?.shots[0].source).toEqual(mixed.shots[0].source);
    expect(back?.backdrop?.name).toBe("wall");
  });

  it("gives a picture the same key every time", () => {
    const blob = new Blob(["x"]);
    expect(keyOf(blob)).toBe(keyOf(blob));
    expect(keyOf(new Blob(["x"]))).not.toBe(keyOf(blob));
  });

  it("gathers the pictures of two versions, each of them once", () => {
    const one = { ...benchOf("a", "b"), backdrop: { blob: new Blob(["wall"]), name: "wall" } };
    const other: Bench = { ...one, shots: [one.shots[1], file("c")] };
    const all = picturesOf(one, null, other);
    expect(Object.keys(all)).toHaveLength(4);
    expect(listOf(all)).toBe(listOf(picturesOf(other, one)));
    expect(listOf(all)).not.toBe(listOf(picturesOf(one)));
    expect(picturesOf(null)).toEqual({});
  });

  it("leaves out screenshots whose picture is lost", () => {
    const bench = benchOf("a", "b");
    const [first] = Object.entries(picturesOf(bench));
    expect(unpackBench(packBench(bench, "a"), Object.fromEntries([first]))?.shots.map(({ id }) => id)).toEqual(["a"]);
    expect(unpackBench(packBench(bench, "a"), {})).toBeNull();
    expect(unpackBench("nonsense", {})).toBeNull();
  });
});
