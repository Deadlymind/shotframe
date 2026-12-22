// Sizes, names and numbers: every one that the app promises is the one in the file.
import { expect, type Page, test } from "@playwright/test";
import { bytesOf, colorAt, exported, handOver, intake, item, middleOf, namesIn, near, open, picture, placard, placeOf, pngSize, project, section, shot, stage } from "./editor";
import { png } from "./samples";
import { settle, shoot, sizes, watch } from "./site";

const sheet = (page: Page) => page.getByRole("dialog", { name: "Export options" });
const size = (page: Page, name: RegExp) => sheet(page).getByRole("checkbox", { name });
const scale = (page: Page, times: string) => sheet(page).locator(".segments label", { hasText: times });
const options = (page: Page) => page.getByRole("button", { name: "Export options" });

test("exports even when somebody clicks twice, and stops only on Stop", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  await options(page).click();
  await size(page, /Square post/).check();
  await page.keyboard.press("Escape");
  const run = page.locator(".bar-run");
  await expect(run).toHaveText("Export 2 pictures");
  const before = await middleOf(run);
  const download = await exported(page, () => run.dblclick());
  expect(download.suggestedFilename()).toBe("Dashboard-2-sizes.zip");
  expect((await namesIn(await bytesOf(download))).sort()).toEqual(["Dashboard-3840x2160.png", "Dashboard-post-square-2160x2160.png"]);
  await expect(page.getByText("Stopped. Nothing was saved.")).toBeHidden();

  // Stop lies beside it, and nothing moves meanwhile.
  await options(page).click();
  for (const box of await sheet(page).getByRole("checkbox").all()) await box.check();
  await scale(page, "3x").click();
  await page.keyboard.press("Escape");
  await expect(run).toHaveText("Export 11 pictures");
  const wide = await middleOf(run);
  await run.click();
  const stop = page.getByRole("button", { name: "Stop the export" });
  await expect(stop).toBeVisible();
  await expect(run).toHaveAttribute("aria-busy", "true");
  expect((await middleOf(run)).width).toBeCloseTo(wide.width, 0);
  expect((await middleOf(run)).height).toBeCloseTo(before.height, 0);
  await shoot(page, "shotframe-exporting");
  await stop.click();
  await expect(page.getByText("Stopped. Nothing was saved.")).toBeVisible();
  await expect(stop).toBeHidden();
  await expect(run).toBeFocused();
  await expect(run).toHaveText("Export 11 pictures");
  expect(problems).toEqual([]);
});

test("copies the ticked size, and says why something cannot be exported", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  /** Width and height of the picture on the clipboard. */
  const copied = () =>
    page.evaluate(async () => {
      const [entry] = await navigator.clipboard.read();
      const { width, height } = await createImageBitmap(await entry.getType("image/png"));
      return [width, height];
    });
  await options(page).click();
  await scale(page, "1x").click();
  await size(page, /Square post/).check();
  await size(page, /Current canvas/).uncheck();
  await expect(sheet(page).getByTestId("export-size")).toHaveText("1080 × 1080");
  await sheet(page).getByRole("button", { name: "Copy image" }).click();
  await expect(page.getByText("Copied a 1080 × 1080 PNG to the clipboard")).toBeVisible();
  expect(await copied()).toEqual([1080, 1080]);
  // The sheet has made room for the message. Of two ticked sizes it says which one it takes.
  await expect(sheet(page)).toBeHidden();
  await options(page).click();
  await scale(page, "2x").click();
  await size(page, /Story or short video/).check();
  await expect(sheet(page)).toContainText("Copy takes only the first size, Square post");
  await sheet(page).getByRole("button", { name: "Copy image" }).click();
  await expect(page.getByText("Copied “Square post” as a PNG, 2160 × 2160")).toBeVisible();
  expect(await copied()).toEqual([2160, 2160]);
  await options(page).click();
  await size(page, /Story or short video/).uncheck();
  await page.keyboard.press("Escape");

  // A canvas that no browser can write at 3x. The square one it can.
  await section(page, "Canvas size").click();
  for (const side of ["Canvas width in pixels", "Canvas height in pixels"]) {
    await placard(page).getByRole("spinbutton", { name: side }).fill("4096");
    await page.keyboard.press("Enter");
  }
  await options(page).click();
  await scale(page, "3x").click();
  await expect(size(page, /Current canvas/)).not.toBeChecked();
  await expect(sheet(page)).toContainText("12288 × 12288");
  const run = sheet(page).getByRole("button", { name: "Export", exact: true });
  await expect(run).toBeEnabled();
  await expect(sheet(page).getByRole("alert")).toBeHidden();
  await size(page, /Current canvas/).check();
  await expect(sheet(page).getByRole("alert")).toHaveText("Too large for a browser at this scale, so it is left out: Current canvas");
  await shoot(page, "shotframe-too-large");
  await size(page, /Square post/).uncheck();
  await expect(sheet(page).getByRole("alert")).toContainText("Pick a smaller scale or canvas size.");
  for (const name of ["Export", "Copy image"]) await expect(sheet(page).getByRole("button", { name, exact: true })).toBeDisabled();
  await size(page, /Square post/).check();
  const file = await bytesOf(await exported(page, () => run.click()));
  expect(pngSize(file)).toEqual({ width: 3240, height: 3240 });
});

test("wraps the canvas around a large screenshot without changing one of its pixels", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem("shotframe:export:v1", JSON.stringify({ format: "png", scale: 1, quality: 1 })));
  await open(page);
  // One dark line, one bright line, and a red area whose size can be counted.
  const [width, height] = [3840, 2160];
  const red = (x: number, y: number) => x >= 1000 && x < 1400 && y >= 700 && y < 1000;
  await intake(page).setInputFiles([png(width, height, (x, y) => (red(x, y) ? [232, 52, 74, 255] : x % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255]), "Lines.png")]);
  await expect(page.getByText("Added 3840 × 2160 screenshot")).toBeVisible();
  await item(page, "Poster").click();
  await section(page, "Canvas size").click();
  await page.locator(".item", { hasText: "Fit to image" }).click();
  await expect(section(page, "Canvas size")).toContainText("Fit to image");
  await expect(page.locator(".sheet-share")).toHaveCount(0);
  const file = await bytesOf(await exported(page));
  const found = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]));
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
    ctx?.drawImage(bitmap, 0, 0);
    const { data: pixels } = ctx?.getImageData(0, 0, bitmap.width, bitmap.height) ?? new ImageData(1, 1);
    let [left, top, right, bottom] = [bitmap.width, bitmap.height, -1, -1];
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] !== 232 || pixels[i + 1] !== 52 || pixels[i + 2] !== 74) continue;
      const [x, y] = [(i / 4) % bitmap.width, Math.floor(i / 4 / bitmap.width)];
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
    }
    // The lines to the right of the red area, in the same row.
    const row = Array.from({ length: 1200 }, (_, i) => pixels[((top + 40) * bitmap.width + right + i) * 4]);
    return { area: [right - left, bottom - top], lines: [...new Set(row.map((value, i) => `${i % 2} ${value}`))].sort() };
  }, file.toString("base64"));
  expect(found).toEqual({ area: [400, 300], lines: ["0 0", "1 255"] });
  const { width: across, height: down } = pngSize(file);
  expect(across).toBeGreaterThan(width);
  expect(down).toBeGreaterThan(height);
});

test("keeps every pixel of a long page, and says so when a picture is really too large", async ({ page }) => {
  test.setTimeout(120_000);
  const problems = watch(page);
  await open(page);
  // The page of a shop, 17 megapixels: long, but not large.
  await intake(page).setInputFiles([png(1440, 12_000, (x, y) => (y % 400 < 40 && x > 100 && x < 900 ? [20, 21, 58, 255] : [255, 255, 255, 255]), "Whole page.png")]);
  await expect(page.getByText("Added 1440 × 12000 screenshot")).toBeVisible();
  // It is far taller than wide, so the canvas goes around it, and one click brings the wide one back.
  const message = page.locator(".k-toast", { hasText: "Added 1440 × 12000" });
  await expect(message).toContainText("It is very tall, so the canvas now fits around it.");
  await expect(section(page, "Canvas size")).toContainText("Fit to image");
  await settle(page, 300);
  await shoot(page, "shotframe-long-page");
  await message.getByRole("button", { name: "Back to 16:9" }).click();
  await expect(section(page, "Canvas size")).toContainText("1920 × 1080");

  // From close up one part of it can be cut out exactly.
  await stage(page).focus();
  await page.keyboard.press("c");
  const table = page.locator(".crop-table");
  const whole = await middleOf(table);
  for (let i = 0; i < 6; i += 1) await page.getByRole("button", { name: "Zoom in" }).click();
  const close = await middleOf(table);
  expect(close.width).toBeGreaterThan(whole.width * 6);
  // While everything stays, a drag moves the page under the glass.
  const wall = await middleOf(page.locator(".stage"));
  await page.mouse.move(wall.left - 150, wall.top);
  await page.mouse.down();
  await page.mouse.move(wall.left - 150, wall.top + 60, { steps: 3 });
  await page.mouse.up();
  expect(Math.abs((await middleOf(table)).y - close.y - 60)).toBeLessThan(1.5);
  await placard(page).getByRole("spinbutton", { name: "Height" }).fill("900");
  await placard(page).getByRole("spinbutton", { name: "From the top" }).fill("5600");
  await expect(page.locator(".sheet-note")).toContainText("1440 × 900");
  await settle(page, 200);
  await shoot(page, "shotframe-crop-close");
  await page.getByTitle("Show the whole picture").click();
  expect((await middleOf(table)).width).toBeCloseTo(whole.width, 0);
  await placard(page).getByRole("button", { name: "Crop", exact: true }).click();
  await expect(stage(page)).toBeVisible();

  // 45 megapixels are too many. That is said for one picture and for several.
  await handOver(intake(page), "Poster wall.svg", "#1f4d3a", 'width="9000" height="5000"');
  await expect(page.getByText(/^That image was very large, so it was scaled down to 8\d\d\d × 4\d\d\d\.$/)).toBeVisible({ timeout: 20_000 });
  await intake(page).evaluate((field) => {
    const files = new DataTransfer();
    for (const [name, size] of [["Small.svg", 'width="900" height="600"'], ["Large.svg", 'width="9000" height="5000"']]) files.items.add(new File([`<svg xmlns="http://www.w3.org/2000/svg" ${size}><circle cx="300" cy="300" r="200"/></svg>`], name, { type: "image/svg+xml" }));
    (field as HTMLInputElement).files = files.files;
    field.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const both = page.locator(".k-toast", { hasText: "Added 2 screenshots" });
  await expect(both).toBeVisible({ timeout: 20_000 });
  await expect(both).toContainText("1 of them was very large, so it was scaled down.");
  expect(problems).toEqual([]);
});

test("opens a drawing without a size large enough, and keeps the size in a long name", async ({ page }) => {
  await open(page);
  await handOver(intake(page), "Logo.svg", "#1f4d3a", 'viewBox="0 0 1200 800"');
  await expect(page.getByText("Added 2000 × 1333 screenshot")).toBeVisible();

  const long = "The complete list of all orders that were placed in the shop during the last month".slice(0, 80);
  await section(page, "Screenshots").click();
  await placard(page).getByRole("textbox", { name: "Name" }).fill(long);
  await options(page).click();
  await scale(page, "1x").click();
  await size(page, /Square post/).check();
  const download = await exported(page, () => sheet(page).getByRole("button", { name: "Export 2 pictures" }).click());
  const names = await namesIn(await bytesOf(download));
  expect(names).toEqual([expect.stringMatching(/^The complete list of all orders .+-1920x1080\.png$/), expect.stringMatching(/^The complete list of all orders .+-post-square-1080x1080\.png$/)]);
  for (const name of names) expect(name.length).toBe(84);
  expect(download.suggestedFilename()).toMatch(/-2-sizes\.zip$/);
});

test("hangs a phone screenshot on a tall canvas, and takes that back", async ({ page }) => {
  await page.setViewportSize(sizes.phone);
  await open(page);
  await intake(page).setInputFiles([shot("Checkout.png", "#d9e4ff", 1170, 2532)]);
  const message = page.locator(".k-toast", { hasText: "Added 1170 × 2532 screenshot" });
  await expect(message).toContainText("It is taller than it is wide, so the canvas is 4:5 now.");
  await expect(page.locator(".sheet-note")).toContainText("1080 × 1350");
  await settle(page, 300);
  await shoot(page, "shotframe-phone-portrait");
  expect((await middleOf(page.locator(".sheet"))).width).toBeGreaterThan(sizes.phone.width * 0.94);
  await message.getByRole("button", { name: "Back to 16:9" }).click();
  await expect(page.locator(".sheet-note")).toContainText("1920 × 1080");
  // It was one step together with the new screenshot, and the way back is another.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".sheet-note")).toContainText("1080 × 1350");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".sheet-note")).toContainText("1920 × 1080");
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
});

test("writes a title that can be read on every backdrop, and never cuts a label at the edge", async ({ page }) => {
  await open(page);
  await section(page, "Caption").click();
  await item(page, "Wide").click();
  await expect(placard(page).getByRole("textbox", { name: "Title text", exact: true })).toBeVisible();
  const colour = placard(page).locator('.colour-value input[type="text"]');
  await expect(colour).toHaveValue("#14153a");
  await section(page, "Backdrop").click();
  await item(page, "Dark tone").click();
  await section(page, "Caption").click();
  await expect(colour).toHaveValue("#f4f4ff");
  // The letters on the wall have that colour, above the frame.
  const letters = await placeOf(picture(page), [244, 244, 255]);
  expect(letters?.y).toBeLessThan(0.12);
  await settle(page, 200);
  await shoot(page, "shotframe-title-dark");
  // A colour that somebody has picked stays, whatever hangs behind it.
  await colour.fill("#ff7a3d");
  await section(page, "Backdrop").click();
  await item(page, "Accent").click();
  await section(page, "Caption").click();
  await expect(colour).toHaveValue("#ff7a3d");

  // A label that starts close to the right edge of the screenshot hangs over the frame.
  const label = { type: "text", color: "#1f4d3a", x: 0.92, y: 0.5, size: 34, text: "Click here first", bg: true };
  const look = { canvas: { mode: "custom", width: 1200, height: 800 }, background: { kind: "solid", color: "#ffffff" }, frame: { kind: "browser" }, shadow: { preset: "none" }, layout: { padding: 20, inset: 0 } };
  await intake(page).setInputFiles([await project("Edge", look, [{ name: "Edge", image: png(1200, 800, () => [255, 255, 255, 255], "Edge.png"), marks: [label] }])]);
  await expect(page.getByText("Opened Edge.shotframe")).toBeVisible();
  await settle(page, 200);
  // The screenshot ends at 0.78 of the canvas. Cut off there, the label would be 0.05 wide.
  const box = await placeOf(picture(page), [31, 77, 58]);
  expect(box?.width).toBeGreaterThan(0.1);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeGreaterThan(0.82);
  await shoot(page, "shotframe-label-edge");
});

test("takes every screenshot dropped on the home page to the editor", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  await expect(page.locator(".hang[data-hung]")).toBeVisible();
  // Before anybody has brought a picture, the loud button asks for one.
  await expect(page.getByRole("button", { name: "Use my own screenshot" })).toHaveClass(/btn-main/);
  await expect(page.getByRole("link", { name: "Open this in the editor" })).not.toHaveClass(/btn-main/);
  await intake(page).setInputFiles([shot("First.png", "#e8344a"), shot("Second.png", "#c2ffd9"), shot("Third.png", "#d9c2ff")]);
  await expect(page.getByText("The first of 3 screenshots hangs here. All of them go to the editor with you.")).toBeVisible();
  await expect.poll(async () => (await placeOf(page.locator(".hang canvas"), [232, 52, 74]))?.width ?? 0).toBeGreaterThan(0.4);
  // The words beside the picture say it. Nothing hangs over the frames, which come next.
  await expect(page.locator(".k-toast")).toHaveCount(0);
  const onward = page.getByRole("link", { name: "Open 3 screenshots in the editor" });
  await expect(onward).toHaveClass(/btn-main/);
  await settle(page, 300);
  await shoot(page, "shotframe-home-three");
  await onward.click();
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await expect(page.locator(".switcher-name")).toContainText("First");
  await expect(page.locator(".switcher-name")).toContainText("1 of 3");
  await expect(section(page, "Screenshots")).toContainText("3 open");
  expect(problems).toEqual([]);
});

test("only speaks of work that was kept when there was some", async ({ page }) => {
  const kept = page.getByText("The work you had here is kept.");
  const visit = async (look: string) => {
    await page.goto("/");
    await expect(page.locator(".hang[data-hung]")).toBeVisible();
    await page.locator(".shelf-item", { hasText: look }).click();
    await page.getByRole("link", { name: "Open this in the editor" }).click();
    await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
    await expect(section(page, "Look")).toContainText(look);
    await page.waitForTimeout(1200);
  };
  await visit("Poster");
  await visit("Bottle green");
  await expect(kept).toBeHidden();
  // One mark is work.
  await stage(page).focus();
  await page.keyboard.press("x");
  await page.keyboard.press("Enter");
  await expect(section(page, "Annotations")).toContainText("1 mark");
  await page.waitForTimeout(1200);
  await visit("Poster");
  await expect(kept).toBeVisible();
  await page.locator(".k-toast", { hasText: "The work you had here is kept." }).getByRole("button", { name: "Bring it back" }).click();
  await expect(section(page, "Annotations")).toContainText("1 mark");
  expect(near(await colorAt(picture(page), 0.02, 0.5), "#1f4d3a")).toBe(true);
});
