// Draws what the home page and the editor show before the browser has drawn anything of its own: the same pictures and
// figures, made by the app from its sample. After a change to the sample or a look, copy the files from
// e2e/.shots/first into public/first and the figures into src/lib/first.ts.
import { mkdirSync, writeFileSync } from "node:fs";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { settle, sizes } from "./site";

const folder = "e2e/.shots/first";

async function open(browser: Browser, size: keyof typeof sizes, density: number): Promise<Page> {
  const context = await browser.newContext({ viewport: sizes[size], deviceScaleFactor: density });
  const page = await context.newPage();
  await page.goto("/");
  await settle(page, 1500);
  await expect(page.locator(".hang[data-hung]")).toBeVisible();
  return page;
}

/** The pixels of a canvas on the page as WebP, with their transparency. */
async function keep(page: Page, selector: string, name: string, quality = 0.86): Promise<void> {
  const address = await page.locator(selector).evaluate((canvas, q) => (canvas as HTMLCanvasElement).toDataURL("image/webp", q), quality);
  expect(address.length, `${name} is empty`).toBeGreaterThan(500);
  writeFileSync(`${folder}/${name}.webp`, Buffer.from(address.slice(address.indexOf(",") + 1), "base64"));
}

test("first pictures", async ({ browser }) => {
  test.setTimeout(120_000);
  mkdirSync(folder, { recursive: true });

  const wide = await open(browser, "desktop", 1.5);
  await keep(wide, ".hang canvas", "wall-wide");
  const shelf = await wide.locator(".shelf-frame canvas").evaluateAll((all) => {
    const canvases = all as HTMLCanvasElement[];
    const [{ width, height }] = canvases;
    const sheet = document.createElement("canvas");
    sheet.width = width * canvases.length;
    sheet.height = height;
    canvases.forEach((canvas, i) => sheet.getContext("2d")?.drawImage(canvas, i * width, 0, width, height));
    return sheet.toDataURL("image/webp", 0.82);
  });
  writeFileSync(`${folder}/shelf.webp`, Buffer.from(shelf.slice(shelf.indexOf(",") + 1), "base64"));
  await keep(wide, ".strip-picture canvas", "strip");
  await keep(wide, ".bench-picture canvas", "code", 0.8);
  await keep(wide, ".opened canvas", "opened", 0.95);
  for (const size of ["story", "post-portrait", "post-square", "og", "thumbnail", "banner"]) await keep(wide, `.proof[data-size="${size}"] canvas`, size, 0.82);

  const figures = await wide.evaluate(() => {
    const texts = (selector: string) => [...document.querySelectorAll(selector)].map((element) => (element.textContent ?? "").trim());
    return { tones: texts(".tones li"), paints: texts(".strip-name .num"), finding: texts(".opened-count") };
  });
  writeFileSync(`${folder}/figures.json`, `${JSON.stringify(figures, null, 2)}\n`);

  const tall = await open(browser, "phone", 2);
  await keep(tall, ".hang canvas", "wall-tall");

  await wide.goto("/editor/");
  await expect(wide.locator(".sheet[data-drawn]")).toBeVisible();
  await settle(wide, 500);
  await keep(wide, ".sheet canvas", "editor");
});
