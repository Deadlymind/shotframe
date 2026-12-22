import { describe, expect, it } from "vitest";
import { exportBatch, type Job } from "./batch";
import { defaultDoc } from "./defaults";
import type { ExportOptions } from "./export";

const options: ExportOptions = { format: "png", scale: 2, quality: 0.9 };
const job = (name: string): Job => ({ name, make: async () => ({ doc: defaultDoc(), assets: { image: null, bgImage: null } }) });
const render = async () => ({ blob: new Blob(["x"]), width: 200, height: 100, format: "png" as const });
const named = (one: Job, { width, height }: { width: number; height: number }) => `${one.name} ${width}x${height}.png`;

describe("exporting many screenshots", () => {
  it("names each file after its picture and its real size", async () => {
    const seen: number[] = [];
    const report = await exportBatch([job("a"), job("b")], options, named, { render, onProgress: (done) => seen.push(done) });
    expect(report.files.map((file) => file.name)).toEqual(["a 200x100.png", "b 200x100.png"]);
    expect(report).toMatchObject({ failed: [], stopped: false });
    expect(seen).toEqual([1, 2]);
  });

  it("goes on after a picture that fails, and says which one it was", async () => {
    const broken: Job = { name: "broken", make: () => Promise.reject(new Error("That file could not be read as an image.")) };
    const report = await exportBatch([job("a"), broken, job("c")], options, named, { render });
    expect(report.files).toHaveLength(2);
    expect(report.failed).toEqual([{ name: "broken", reason: "That file could not be read as an image." }]);
  });

  it("stops between two pictures when asked to", async () => {
    const stop = new AbortController();
    const report = await exportBatch([job("a"), job("b"), job("c")], options, named, { render, signal: stop.signal, onProgress: () => stop.abort() });
    expect(report.stopped).toBe(true);
    expect(report.files).toHaveLength(1);
  });
});
