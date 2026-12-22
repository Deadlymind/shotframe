// What several tests of the editor need: where its parts are, what is in its files, and made-up screenshots.
import { readFileSync } from "node:fs";
import { type Download, expect, type Locator, type Page } from "@playwright/test";
import { readZip, writeZip } from "../src/lib/shot/zip";
import { png, type Sample } from "./samples";
import { settle } from "./site";

export const stage = (page: Page) => page.getByRole("application");
export const picture = (page: Page) => stage(page).locator("canvas");
export const board = (page: Page) => page.getByRole("toolbar", { name: "What to change" });
export const placard = (page: Page) => page.getByRole("region", { name: "Settings" });
export const section = (page: Page, name: string) => board(page).getByRole("button", { name });
/** A thing on the shelf. Its radio button is hidden, so the label is what a mouse reaches. */
export const item = (page: Page, name: string) => page.locator(".item", { has: page.getByRole("radio", { name, exact: true }) });
/** The field that takes screenshots and projects. */
export const intake = (page: Page) => page.locator('input[type="file"][multiple]');

export async function open(page: Page, address = "/editor/"): Promise<void> {
  await page.goto(address);
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await settle(page, 200);
}

/** The colour of the picture at a point, in fractions of the canvas. */
export async function colorAt(canvas: Locator, x: number, y: number): Promise<number[]> {
  return canvas.evaluate(
    (element, [fx, fy]) => {
      const { width, height } = element as HTMLCanvasElement;
      const copy = document.createElement("canvas");
      copy.width = 1;
      copy.height = 1;
      const ctx = copy.getContext("2d");
      ctx?.drawImage(element as HTMLCanvasElement, -Math.floor(fx * width), -Math.floor(fy * height));
      return [...(ctx?.getImageData(0, 0, 1, 1).data ?? [])];
    },
    [x, y] as const,
  );
}

export type Box = { x: number; y: number; width: number; height: number };
/** Where the pixels of a colour lie, in fractions of the canvas. Null when there are none. */
export async function placeOf(canvas: Locator, color: [number, number, number]): Promise<Box | null> {
  return canvas.evaluate((element, wanted) => {
    const { width, height } = element as HTMLCanvasElement;
    const ctx = Object.assign(document.createElement("canvas"), { width, height }).getContext("2d");
    ctx?.drawImage(element as HTMLCanvasElement, 0, 0);
    const { data } = ctx?.getImageData(0, 0, width, height) ?? new ImageData(1, 1);
    let [left, top, right, bottom] = [width, height, -1, -1];
    for (let i = 0; i < data.length; i += 4) {
      if (wanted.some((value, at) => Math.abs(data[i + at] - value) > 24)) continue;
      const x = (i / 4) % width;
      const y = Math.floor(i / 4 / width);
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
    }
    return right < 0 ? null : { x: left / width, y: top / height, width: (right - left) / width, height: (bottom - top) / height };
  }, color);
}

export const near = (found: number[], hex: string, by = 6) => [1, 3, 5].every((at, i) => Math.abs(found[i] - Number.parseInt(hex.slice(at, at + 2), 16)) <= by);

export async function bytesOf(download: Download): Promise<Buffer> {
  return readFileSync(await download.path());
}
export const pngSize = (bytes: Buffer) => {
  expect(bytes.subarray(1, 4).toString("latin1")).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};
/** The files in a ZIP by their names. */
export async function filesIn(zip: Buffer): Promise<Map<string, Buffer>> {
  return new Map((await readZip(new Blob([new Uint8Array(zip)]))).map(({ name, data }) => [name, Buffer.from(data)]));
}
export const namesIn = async (zip: Buffer): Promise<string[]> => [...(await filesIn(zip)).keys()];

export async function exported(page: Page, press: () => Promise<void> = () => page.keyboard.press("ControlOrMeta+s")): Promise<Download> {
  // A ZIP with many pictures takes its time. Only the limit of the test counts.
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 0 }), press()]);
  return download;
}

/** Drags from one point of the picture to another, in fractions of its canvas. */
export async function drag(page: Page, from: [number, number], to: [number, number], target = stage(page)): Promise<void> {
  // A card that has just opened moves the picture aside.
  await settle(page, 100);
  const box = await middleOf(target);
  await page.mouse.move(box.x + from[0] * box.width, box.y + from[1] * box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + ((from[0] + to[0]) / 2) * box.width, box.y + ((from[1] + to[1]) / 2) * box.height, { steps: 4 });
  await page.mouse.move(box.x + to[0] * box.width, box.y + to[1] * box.height, { steps: 4 });
  await page.mouse.up();
}

/** Where something is on the page, with its middle. It has to be there. */
export async function middleOf(target: Locator): Promise<Box & { left: number; top: number }> {
  const box = await target.boundingBox();
  if (!box) throw new Error("There is nothing to point at.");
  return { ...box, left: box.x + box.width / 2, top: box.y + box.height / 2 };
}

/** A screenshot of one colour with something busy in its middle. */
export const shot = (name: string, color: string, width = 900, height = 600) =>
  png(
    width,
    height,
    (x, y) => {
      const value = Number.parseInt(color.slice(1), 16);
      const inside = x > width * 0.2 && x < width * 0.8 && y > height * 0.2 && y < height * 0.8;
      return inside ? [255 - (x % 40), 255 - (y % 60), 240, 255] : [value >> 16, (value >> 8) & 255, value & 255, 255];
    },
    name,
  );

/** Hands over an SVG of one colour without saying what kind of file it is, as some systems do. */
export async function handOver(field: Locator, name: string, color: string, size = 'width="900" height="600"'): Promise<void> {
  await field.evaluate(
    (element, [title, fill, size]) => {
      const files = new DataTransfer();
      files.items.add(new File([`<svg xmlns="http://www.w3.org/2000/svg" ${size}><rect width="900" height="600" fill="${fill}"/></svg>`], title));
      (element as HTMLInputElement).files = files.files;
      element.dispatchEvent(new Event("change", { bubbles: true }));
    },
    [name, color, size] as const,
  );
}

/** A project file with these screenshots. Everything that is left out gets the values of a new one. */
export async function project(name: string, look: object, shots: readonly { name: string; image: Sample; crop?: object; marks?: readonly object[] }[]): Promise<Sample> {
  const pictures = [...new Set(shots.map(({ image }) => image))];
  const fileOf = (image: Sample) => `pictures/${pictures.indexOf(image) + 1}.png`;
  const document = {
    format: "shotframe-project",
    version: 1,
    look,
    backdrop: null,
    shots: shots.map(({ name: title, image, crop = null, marks = [] }, i) => ({ id: `s${i}`, name: title, source: { kind: "file", file: fileOf(image) }, crop, annotations: marks.map((mark, j) => ({ id: `m${i}-${j}`, ...mark })) })),
  };
  const zip = await writeZip([
    { name: "project.json", data: new TextEncoder().encode(JSON.stringify(document)) },
    ...pictures.map((image) => ({ name: fileOf(image), data: new Uint8Array(image.buffer) })),
  ]);
  return { name: `${name}.shotframe`, mimeType: "application/zip", buffer: Buffer.from(await zip.arrayBuffer()) };
}
