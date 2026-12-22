import { describe, expect, it } from "vitest";
import { defaultLook, newId } from "./defaults";
import { packProject, sanitizeAnnotation, sanitizeCrop, sanitizeLook, sanitizeProject, unpackProject } from "./project";
import type { Project } from "./types";
import { writeZip } from "./zip";

const blob = (text: string, type = "image/png") => new Blob([text], { type });

function project(): Project {
  const look = defaultLook();
  return {
    look: { ...look, layout: { ...look.layout, rotate: 3, tiltY: -12 }, caption: { ...look.caption, enabled: true, title: "Größer\nals zuvor", autoTitle: false } },
    backdrop: { blob: blob("a photo", "image/jpeg"), name: "beach" },
    shots: [
      { id: "one", name: "dashboard", source: { kind: "sample", id: "dashboard" }, crop: null, annotations: [] },
      {
        id: "two",
        name: "لقطة",
        label: "Pasted screenshot",
        source: { kind: "file", blob: blob("<svg/>", "image/svg+xml") },
        crop: { x: 0.1, y: 0.1, w: 0.5, h: 0.5 },
        annotations: [{ id: "m", type: "cover", color: "#14153a", x: 0.1, y: 0.2, w: 0.3, h: 0.1, strength: 14 }],
      },
    ],
    current: "two",
  };
}

describe("project files", () => {
  it("bring back everything, pictures included", async () => {
    const before = project();
    const after = await unpackProject(await packProject(before));
    expect(after.look).toEqual(before.look);
    expect(after.current).toBe("two");
    expect(after.shots.map(({ source, ...rest }) => ({ ...rest, kind: source.kind }))).toEqual(before.shots.map(({ source, ...rest }) => ({ ...rest, kind: source.kind })));
    const picture = after.shots[1].source;
    if (picture.kind !== "file") throw new Error("The picture is missing.");
    expect(picture.blob.type).toBe("image/svg+xml");
    expect(await picture.blob.text()).toBe("<svg/>");
    expect(await after.backdrop?.blob.text()).toBe("a photo");
    expect(after.backdrop?.name).toBe("beach");
  });

  it("say what is wrong with a file that is none", async () => {
    await expect(unpackProject(blob("not a zip"))).rejects.toThrow("not a ShotFrame project");
    await expect(unpackProject(await writeZip([{ name: "project.json", data: new TextEncoder().encode("{oops") }]))).rejects.toThrow("not a ShotFrame project");
    const packed = (content: object) => writeZip([{ name: "project.json", data: new TextEncoder().encode(JSON.stringify(content)) }]);
    await expect(unpackProject(await packed({ format: "shotframe-project", version: 99 }))).rejects.toThrow("newer version");
    await expect(unpackProject(await packed({ format: "shotframe-project", version: 1, shots: [{ source: { kind: "file", file: "pictures/gone.png" } }] }))).rejects.toThrow("no screenshot");
  });

  it("repair what has been edited by hand", () => {
    const repaired = sanitizeProject(
      {
        look: { layout: { padding: 9999, rotate: "a lot" }, background: { kind: "lava", color: "javascript:" }, caption: { title: 5 } },
        shots: [
          { id: "same", source: { kind: "sample", id: "dashboard" }, annotations: [{ type: "laser" }, null, { type: "step", n: 5000, x: 0.5, y: 0.5, size: 40, color: "#ff0000" }] },
          { id: "same", source: { kind: "sample", id: "code" }, crop: { x: 0.9, w: 0.9 } },
          { source: { kind: "sample", id: "unknown" } },
          "nonsense",
        ],
        current: "nobody",
      },
      () => null,
    );
    expect(repaired?.shots).toHaveLength(2);
    const [first, second] = repaired?.shots ?? [];
    expect(first.id).not.toBe(second.id);
    expect(repaired?.current).toBe(first.id);
    expect(first.annotations).toEqual([expect.objectContaining({ type: "step", n: 999 })]);
    expect(second.crop).toEqual({ x: 0.9, y: 0, w: expect.closeTo(0.1), h: 1 });
    expect(repaired?.look.layout).toMatchObject({ padding: 30, rotate: 0 });
    expect(repaired?.look.background).toMatchObject({ kind: "solid", color: "#8e9bff" });
    expect(repaired?.look.caption.title).toBe("Your headline goes here");
  });

  it("refuse marks and crops that cannot be drawn", () => {
    expect(sanitizeAnnotation({ type: "toString" })).toBeNull();
    expect(sanitizeAnnotation("arrow")).toBeNull();
    expect(sanitizeAnnotation({ type: "arrow", x1: Number.NaN, y1: Infinity, x2: 99, y2: -99 })).toMatchObject({ x1: 0.5, y1: 0.5, x2: 3, y2: -2 });
    expect(sanitizeCrop({ x: 0, y: 0, w: 0, h: 1 })).toBeNull();
    expect(sanitizeCrop(null)).toBeNull();
    expect(sanitizeLook(undefined)).toEqual(defaultLook());
  });

  it("give every new thing its own id", () => {
    expect(new Set(Array.from({ length: 500 }, newId)).size).toBe(500);
  });
});
