// What hides may only ever hide more. These tests read the pixels of the files that ShotFrame writes: whatever lies over
// or under a cover, the picture must be the same as if something else had been written below it.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Box, bytesOf, drag, exported, filesIn, intake, item, middleOf, open, picture, placard, placeOf, project, section, stage } from "./editor";
import { png } from "./samples";
import { settle, shoot, watch } from "./site";

type Mark = Record<string, unknown>;
const [width, height] = [600, 400];
/** The words that nobody may read, to the pixel, and areas that lie over all of them or over one end. */
const written = { left: 180, top: 160, right: 420, bottom: 220 };
const words = { x: written.left / width, y: written.top / height, w: (written.right - written.left) / width, h: (written.bottom - written.top) / height };
const around = { x: 0.22, y: 0.3, w: 0.56, h: 0.36 };
const oneEnd = { x: 0.1, y: 0.35, w: 0.4, h: 0.12 };

const cover = (area: object = words): Mark => ({ type: "cover", color: "#14153a", ...area });
const blur = (strength: number, area: object = around): Mark => ({ type: "blur", strength, ...area });
const blocks = (strength: number, area: object = around): Mark => ({ type: "pixelate", strength, ...area });
const lens: Mark = { type: "magnifier", color: "#e8344a", x: 0.75, y: 0.75, sx: 0.5, sy: 0.475, size: 260, zoom: 2.5 };
const light: Mark = { type: "spotlight", ...around, strength: 60 };
const pen: Mark = { type: "highlight", color: "#ffe14d", ...around };
const box: Mark = { type: "rect", color: "#e8344a", ...around, width: 5, fill: true };

/** Marks from the back to the front. The first ones come from the report that a blur had brought a covered key back. */
const covered: Record<string, Mark[]> = {
  "a cover": [cover()],
  "blur over a cover": [cover(), blur(4)],
  "a cover over blur": [blur(4), cover()],
  "blocks over a cover": [cover(), blocks(6)],
  "a cover over blocks": [blocks(6), cover()],
  "blur and blocks over a cover": [cover(), blur(4), blocks(6)],
  "a cover between blur and blocks": [blur(4), cover(), blocks(6)],
  "a cover over blocks and blur": [blocks(6), blur(4), cover()],
  "blur over one end of a cover": [cover(), blur(4, oneEnd), blocks(6, oneEnd)],
  "two covers with blur between": [cover({ ...words, w: 0.2 }), blur(4), cover({ ...words, x: 0.45, w: 0.25 })],
  "a lens over a cover": [cover(), lens],
  "a lens over blur over a cover": [cover(), blur(4), lens],
  "a lens at the very back": [lens, blocks(6), cover()],
  "everything over a cover": [cover(), light, pen, box, blur(4), lens],
};
/** Here the words can be seen, or what is left of them. */
const uncovered: Record<string, Mark[]> = { "nothing hidden": [], "only blur": [blur(4)], "only a lens": [lens], "a cover beside it": [cover({ ...words, y: 0.7 })] };

/** A page full of something like small print. In the place of the words it is another text for each seed. */
const printed = (seed: number) =>
  png(width, height, (x, y) => {
    const inWords = x >= written.left && x < written.right && y >= written.top && y < written.bottom;
    const noise = Math.imul((x >> 2) + 1, 73_856_093) ^ Math.imul((y >> 2) + 1, 19_349_663) ^ Math.imul(inWords ? seed : 0, 83_492_791);
    return (Math.imul(noise ^ (noise >>> 13), 1_274_126_177) >>> 28) % 2 ? [24, 26, 40, 255] : [250, 248, 244, 255];
  });
const texts = [printed(1), printed(2)];

const plain = { canvas: { mode: "custom", width: 900, height: 600 }, background: { kind: "solid", color: "#ffffff" }, frame: { kind: "none" }, shadow: { preset: "none" }, layout: { padding: 4, inset: 0, radius: 0 } };
const tilted = { ...plain, layout: { ...plain.layout, tiltX: 12, tiltY: -18, rotate: 3, perspective: 50 } };

/** Opens a project and writes all of it as one ZIP. */
async function write(page: Page, name: string, look: object, shots: Parameters<typeof project>[2], scale = 1): Promise<Map<string, Buffer>> {
  await page.addInitScript(inFiles, scale);
  await open(page);
  await intake(page).setInputFiles([await project(name, look, shots)]);
  await expect(page.getByText(`Opened ${name}.shotframe`)).toBeVisible();
  await expect(page.locator(".switcher-name")).toContainText(`1 of ${shots.length}`);
  const files = await filesIn(await bytesOf(await exported(page, () => page.locator(".bar-run").click())));
  expect(files.size).toBe(shots.length);
  return new Map([...files].map(([file, bytes]) => [file.replace(/-\d+x\d+\.png$/, ""), bytes]));
}

/** Null for two pictures that are the same, byte for byte. Otherwise how many values differ, and where. */
async function difference(page: Page, one: Buffer | undefined, other: Buffer | undefined): Promise<string | null> {
  if (!one || !other) return "There is no such picture.";
  if (one.equals(other)) return null;
  return page.evaluate(
    async (files) => {
      const [a, b] = await Promise.all(
        files.map(async (data) => {
          const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]));
          const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
          ctx?.drawImage(bitmap, 0, 0);
          return ctx?.getImageData(0, 0, bitmap.width, bitmap.height) ?? new ImageData(1, 1);
        }),
      );
      let [count, left, top, right, bottom] = [0, a.width, a.height, 0, 0];
      a.data.forEach((value, i) => {
        if (value === b.data[i]) return;
        const [x, y] = [(i >> 2) % a.width, Math.floor((i >> 2) / a.width)];
        [count, left, top, right, bottom] = [count + 1, Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
      });
      return `${count} values between ${left}, ${top} and ${right}, ${bottom}`;
    },
    [one.toString("base64"), other.toString("base64")],
  );
}

for (const [name, look, scale] of [["straight", plain, 1], ["tilted", tilted, 2]] as const) {
  test(`writes nothing of what is covered, whatever lies over it: ${name}`, async ({ page }) => {
    test.setTimeout(120_000);
    const problems = watch(page);
    const cases = Object.entries({ ...covered, ...uncovered });
    const files = await write(
      page,
      name,
      look,
      cases.flatMap(([title, marks]) => texts.map((image, i) => ({ name: `${title} ${i + 1}`, image, marks }))),
      scale,
    );
    // Two pictures that only differ in the words become the same file. Without a cover they do not.
    const found: Record<string, string> = {};
    for (const [title] of cases) {
      const differs = await difference(page, files.get(`${title} 1`), files.get(`${title} 2`));
      if (differs) found[title] = differs;
    }
    for (const title of Object.keys(uncovered)) {
      expect(found[title], title).toMatch(/^\d{4,} values/);
      delete found[title];
    }
    expect(found).toEqual({});
    await settle(page, 300);
    await shoot(page, `shotframe-hidden-${name}`);
    expect(problems).toEqual([]);
  });
}

/** How much the brightness still differs in the place of the words: large for letters, small for a grey area. */
async function contrast(page: Page, file: Buffer | undefined): Promise<number> {
  return page.evaluate(
    async ([data, area]) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]));
      // The picture stands in the middle and is as high as the canvas without its margin.
      const h = bitmap.height - 2 * 0.04 * Math.min(bitmap.width, bitmap.height);
      const w = Math.min(bitmap.width - (bitmap.height - h), (h * 600) / 400);
      const tall = (w * 400) / 600;
      const [left, top] = [(bitmap.width - w) / 2 + (area.x + 0.02) * w, (bitmap.height - tall) / 2 + (area.y + 0.02) * tall];
      const [across, down] = [Math.floor((area.w - 0.04) * w), Math.floor((area.h - 0.04) * tall)];
      const ctx = new OffscreenCanvas(across, down).getContext("2d");
      ctx?.drawImage(bitmap, -Math.round(left), -Math.round(top));
      const { data: pixels } = ctx?.getImageData(0, 0, across, down) ?? new ImageData(1, 1);
      const values = Array.from({ length: pixels.length / 4 }, (_, i) => 0.3 * pixels[i * 4] + 0.6 * pixels[i * 4 + 1] + 0.1 * pixels[i * 4 + 2]);
      const middle = values.reduce((sum, value) => sum + value, 0) / values.length;
      return Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / values.length);
    },
    [file?.toString("base64") ?? "", words] as const,
  );
}

test("shows no more through two veils than through the stronger one", async ({ page }) => {
  test.setTimeout(120_000);
  const [image] = texts;
  const singles = { "weak blur": blur(4), "strong blur": blur(30), "small blocks": blocks(8), "large blocks": blocks(48) };
  const pairs: [keyof typeof singles, keyof typeof singles][] = [
    ["large blocks", "weak blur"],
    ["weak blur", "large blocks"],
    ["strong blur", "small blocks"],
    ["small blocks", "strong blur"],
    ["large blocks", "small blocks"],
    ["small blocks", "large blocks"],
    ["strong blur", "weak blur"],
    ["weak blur", "strong blur"],
  ];
  const files = await write(page, "veils", plain, [
    { name: "nothing", image },
    ...Object.entries(singles).map(([name, mark]) => ({ name, image, marks: [mark] })),
    ...pairs.map(([below, above]) => ({ name: `${above} over ${below}`, image, marks: [singles[below], singles[above]] })),
  ]);
  const left = Object.fromEntries(await Promise.all([...files].map(async ([name, bytes]) => [name, await contrast(page, bytes)] as const)));
  // The scale works: letters stand out, and a weak veil leaves clearly more of them than a strong one.
  expect(left.nothing).toBeGreaterThan(80);
  expect(left["weak blur"]).toBeGreaterThan(left["large blocks"] * 1.5);
  expect(left["small blocks"]).toBeGreaterThan(left["strong blur"] * 1.5);
  const worse = pairs.flatMap(([below, above]) => {
    const [both, stronger] = [left[`${above} over ${below}`], Math.min(left[below], left[above])];
    return both <= stronger * 1.1 + 0.5 ? [] : [`${above} over ${below}: ${both.toFixed(1)}, the stronger one alone ${stronger.toFixed(1)}`];
  });
  expect(worse).toEqual([]);
});

/** How many pixels have something of the pink in which the key is written, on the wall or in a file. White has 0 of it, the key 255. */
async function pink(page: Page, source: Locator | Buffer | undefined, least = 40): Promise<number> {
  if (!source) throw new Error("There is no such picture.");
  const data = Buffer.isBuffer(source) ? source.toString("base64") : (await source.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL())).split(",")[1];
  return page.evaluate(async ([file, most]) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(file), (letter) => letter.charCodeAt(0))]));
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
    ctx?.drawImage(bitmap, 0, 0);
    const { data: pixels } = ctx?.getImageData(0, 0, bitmap.width, bitmap.height) ?? new ImageData(1, 1);
    let found = 0;
    for (let i = 0; i < pixels.length; i += 4) if (Math.min(pixels[i], pixels[i + 2]) - pixels[i + 1] > most) found += 1;
    return found;
  }, [data, least] as const);
}

/** Where the pink key lies on the wall, once it hangs there. */
async function findKey(page: Page): Promise<Box> {
  await expect.poll(() => pink(page, picture(page))).toBeGreaterThan(300);
  const key = await placeOf(picture(page), [255, 0, 255]);
  if (!key) throw new Error("The key is nowhere.");
  return key;
}
/** From one corner of it to the other, and a little more on each side. */
const across = ({ x, y, width: w, height: h }: Box, more: number): [[number, number], [number, number]] => [
  [x - more, y - more],
  [x + w + more, y + h + more],
];
const inFiles = (scale: number) => localStorage.setItem("shotframe:export:v1", JSON.stringify({ format: "png", scale, quality: 1 }));

test("keeps a key covered while marks are laid over it, sent to the back and taken away again", async ({ page }) => {
  test.setTimeout(120_000);
  const problems = watch(page);
  await page.addInitScript(inFiles, 1);
  await open(page);
  const inKey = (x: number, y: number) => x >= 480 && x < 720 && y >= 360 && y < 440;
  await intake(page).setInputFiles([png(1200, 800, (x, y) => (inKey(x, y) && (x >> 3) % 2 ? [255, 0, 255, 255] : [255, 255, 255, 255]), "Keys.png")]);
  await expect(page.locator(".switcher-name")).toContainText("Keys");
  const key = await findKey(page);
  /** Nothing of it is left, neither on the wall nor in the file. */
  const gone = async () => {
    await settle(page, 150);
    expect(await pink(page, picture(page))).toBe(0);
    expect(await pink(page, await bytesOf(await exported(page)))).toBe(0);
  };
  const choose = async (name: string) => {
    if ((await section(page, "Annotations").getAttribute("aria-expanded")) !== "true") await section(page, "Annotations").click();
    await page.getByRole("list", { name: "Annotations" }).getByRole("button", { name, exact: true }).click();
    await expect(placard(page).getByRole("heading", { name, exact: true })).toBeVisible();
  };

  // A weak blur, then a cover, then the cover goes to the back, below the blur.
  await page.locator(".k-toast", { hasText: "It has a plain border around it." }).getByRole("button", { name: "Close" }).click();
  await page.keyboard.press("b");
  await drag(page, ...across(key, 0.06));
  await placard(page).getByRole("slider", { name: "Strength" }).press("Home");
  expect(await pink(page, await bytesOf(await exported(page)))).toBeGreaterThan(300);
  await page.keyboard.press("x");
  await drag(page, ...across(key, 0.02));
  await expect(placard(page).getByRole("heading", { name: "Cover", exact: true })).toBeVisible();
  await gone();
  await choose("Cover");
  await placard(page).getByRole("button", { name: "Send to back" }).click();
  await gone();
  await shoot(page, "shotframe-covered");

  // More on top of it, and each step back.
  await page.keyboard.press("p");
  await drag(page, ...across(key, 0.08));
  await placard(page).getByRole("slider", { name: "Block size" }).press("Home");
  await gone();
  await page.keyboard.press("m");
  await drag(page, [key.x + key.width / 2, key.y + key.height / 2], [key.x + key.width, key.y + key.height + 0.2]);
  await expect(placard(page).getByRole("heading", { name: "Magnifier" })).toBeVisible();
  await gone();
  await section(page, "Look").click();
  await item(page, "Bottle green").click();
  await gone();
  for (let i = 0; i < 2; i += 1) {
    await page.keyboard.press("ControlOrMeta+z");
    await settle(page, 100);
    expect(await pink(page, picture(page))).toBe(0);
  }
  // Without the cover it is really there again, so the count was not zero for another reason.
  await choose("Cover");
  await placard(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect.poll(() => pink(page, picture(page))).toBeGreaterThan(300);
  expect(problems).toEqual([]);
});

test("says that a project still holds what is covered, and saves one that does not", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  const secret = (x: number, y: number) => x >= 300 && x < 600 && y >= 200 && y < 260;
  await intake(page).setInputFiles([png(900, 600, (x, y) => (secret(x, y) ? [255, 0, 255, 255] : [255, 255, 255, 255]), "Customers.png")]);
  await expect(page.locator(".switcher-name")).toContainText("Customers");
  const key = await findKey(page);
  // The key can be seen on every small print of the shelf. Some of the looks are a little pink themselves, up to 80.
  const prints = page.locator(".shelf-row .print canvas");
  expect(await prints.count()).toBeGreaterThan(8);
  const inPrints = async () => Promise.all((await prints.all()).map((print) => pink(page, print, 100)));
  await expect.poll(async () => Math.min(...(await inPrints()))).toBeGreaterThan(3);
  await page.keyboard.press("x");
  await drag(page, ...across(key, 0.02));
  await expect.poll(() => pink(page, picture(page))).toBe(0);
  // Once it is covered, it is gone from them too, and from the table on which the screenshot is cut.
  await expect.poll(async () => Math.max(...(await inPrints()))).toBe(0);
  expect(await pink(page, prints.first(), 5)).toBe(0);
  await page.keyboard.press("c");
  const table = page.locator(".crop-table canvas");
  await expect.poll(() => placeOf(table, [20, 21, 58])).not.toBeNull();
  expect(await pink(page, table)).toBe(0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("t");
  await drag(page, [0.5, 0.8], [0.5, 0.8]);
  await page.keyboard.type("Two customers");

  const whole = await exported(page, () => page.keyboard.press("ControlOrMeta+Shift+s"));
  expect(whole.suggestedFilename()).toBe("Customers.shotframe");
  const warning = page.locator(".k-toast", { hasText: "still holds everything that is hidden" });
  await expect(warning).toContainText("To share, export the picture.");
  expect(await pink(page, (await filesIn(await bytesOf(whole))).get("pictures/01.png"))).toBe(300 * 60);
  await settle(page, 300);
  await shoot(page, "shotframe-project-saved");

  const clean = await exported(page, () => warning.getByRole("button", { name: "Save without it" }).click());
  expect(clean.suggestedFilename()).toBe("Customers-redacted.shotframe");
  const files = await filesIn(await bytesOf(clean));
  expect(await pink(page, files.get("pictures/01.png"))).toBe(0);
  const { shots } = JSON.parse(files.get("project.json")?.toString("utf8") ?? "{}") as { shots: { annotations: { type: string }[] }[] };
  expect(shots[0].annotations.map(({ type }) => type)).toEqual(["text"]);

  // Opened again, it looks the same, and there is nothing to warn about any more.
  await intake(page).setInputFiles([{ name: "Customers-redacted.shotframe", mimeType: "application/zip", buffer: await bytesOf(clean) }]);
  await expect(page.getByText("Opened Customers-redacted.shotframe")).toBeVisible();
  await expect(section(page, "Annotations")).toContainText("1 mark");
  expect((await placeOf(picture(page), [20, 21, 58]))?.width).toBeGreaterThan(key.width);
  await exported(page, () => page.keyboard.press("ControlOrMeta+Shift+s"));
  await expect(page.getByText("Saved Customers.shotframe")).toBeVisible();
  await expect(warning).toBeHidden();
  expect(problems).toEqual([]);
});

type Edges = { left: number; top: number; right: number; bottom: number };
/** Where the line around the chosen mark and its handles lie on the page, without the thickness of their strokes. */
const outlineOf = (page: Page): Promise<{ line: Edges; handles: Edges[] }> =>
  page.locator(".outline").evaluate((element) => {
    const svg = element as unknown as SVGSVGElement;
    const matrix = svg.getScreenCTM() ?? new DOMMatrix();
    const edges = (points: { x: number; y: number }[]) => {
      const seen = points.map(({ x, y }) => new DOMPoint(x, y).matrixTransform(matrix));
      const [xs, ys] = [seen.map(({ x }) => x), seen.map(({ y }) => y)];
      return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
    };
    const handles = [...svg.querySelectorAll("rect")].map(({ x, y, width, height }) => [x, y, width, height].map(({ baseVal }) => baseVal.value));
    return { line: edges([...(svg.querySelector("polygon")?.points ?? [])]), handles: handles.map(([x, y, w, h]) => edges([{ x, y }, { x: x + w, y: y + h }])) };
  });

test("leaves a small area in sight between its handles", async ({ page }) => {
  await open(page);
  await stage(page).focus();
  await page.keyboard.press("x");
  await settle(page, 200);
  const sheet = await middleOf(stage(page));
  const [width, height] = [66, 18];
  await drag(page, [0.5 - width / 2 / sheet.width, 0.5 - height / 2 / sheet.height], [0.5 + width / 2 / sheet.width, 0.5 + height / 2 / sheet.height]);
  await expect(placard(page).getByRole("heading", { name: "Cover", exact: true })).toBeVisible();
  const handles = page.locator(".outline rect");
  await expect(handles).toHaveCount(2);
  const small = await outlineOf(page);
  // The line leaves air around the area, and both handles lie beyond the line.
  expect(Math.abs(small.line.right - small.line.left - width - 7)).toBeLessThan(2);
  expect(Math.abs(small.line.bottom - small.line.top - height - 7)).toBeLessThan(2);
  const [first, second] = small.handles;
  expect(first.right).toBeLessThan(small.line.left + 0.5);
  expect(second.left).toBeGreaterThan(small.line.right - 0.5);
  await shoot(page, "shotframe-small-cover");

  // They still pull the corners, without a jump at the start. A larger area gets all eight of them.
  const [x, y] = [(second.left + second.right) / 2, (second.top + second.bottom) / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 5, y + 5, { steps: 2 });
  await page.mouse.move(x + 80, y + 90, { steps: 4 });
  await page.mouse.up();
  await expect(handles).toHaveCount(8);
  const { line } = await outlineOf(page);
  expect(Math.abs(line.right - small.line.right - 80)).toBeLessThan(2);
  expect(Math.abs(line.bottom - small.line.bottom - 90)).toBeLessThan(2);
  expect(Math.abs(line.left - small.line.left) + Math.abs(line.top - small.line.top)).toBeLessThan(1);
});
