import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { crc32, readZip, uniqueNames, writeZip } from "./zip";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("ZIP files", () => {
  it("compute the standard checksum", () => {
    expect(crc32(bytes("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it("come back as they went in, with any name", async () => {
    const picture = new Uint8Array(5000).map((_, i) => (i * 31) % 256);
    const zip = await writeZip([
      { name: "project.json", data: bytes("{}") },
      { name: "pictures/لوحة القيادة.png", data: new Blob([picture]) },
      { name: "empty.txt", data: new Uint8Array() },
    ]);
    const files = await readZip(zip);
    expect(files.map((file) => file.name)).toEqual(["project.json", "pictures/لوحة القيادة.png", "empty.txt"]);
    expect(files[1].data).toEqual(picture);
    expect(files[2].data).toHaveLength(0);
  });

  it("never hold two files with one name", () => {
    expect(uniqueNames(["shot.png", "Shot.png", "shot.png", "shot (2).png", "plan"])).toEqual(["shot.png", "Shot (2).png", "shot (3).png", "shot (2) (2).png", "plan"]);
  });

  it("are read when another program has packed them again with compression", async () => {
    const text = bytes("the same line again and again\n".repeat(50));
    const packed = new Uint8Array(deflateRawSync(text));
    const zip = new Uint8Array(await (await writeZip([{ name: "a.txt", data: packed }])).arrayBuffer());
    // Say in the central directory that the entry is deflated, and what it unpacks to.
    const view = new DataView(zip.buffer);
    const directory = view.getUint32(zip.length - 6, true);
    view.setUint16(directory + 10, 8, true);
    view.setUint32(directory + 16, crc32(text), true);
    view.setUint32(directory + 24, text.length, true);
    const [file] = await readZip(new Blob([zip]));
    expect(new TextDecoder().decode(file.data)).toBe(new TextDecoder().decode(text));
  });

  it("are refused when they are damaged, cut off or something else", async () => {
    const zip = new Uint8Array(await (await writeZip([{ name: "a.txt", data: bytes("hello") }])).arrayBuffer());
    const changed = zip.slice();
    changed[36] ^= 255;
    await expect(readZip(new Blob([changed]))).rejects.toThrow("damaged");
    await expect(readZip(new Blob([zip.subarray(10)]))).rejects.toThrow("damaged");
    await expect(readZip(new Blob(["just some text that is longer than the end record"]))).rejects.toThrow("damaged");
    await expect(readZip(new Blob([]))).rejects.toThrow("damaged");
  });

  it("are refused when they unpack to more than allowed", async () => {
    const zip = await writeZip([{ name: "a", data: new Uint8Array(600) }, { name: "b", data: new Uint8Array(600) }]);
    await expect(readZip(zip, 1000)).rejects.toThrow("more than this browser can hold");
  });
});
