// The main journeys through the editor and the home page: frame a sample, change it, undo, export, come back to the
// draft, crop, cover what is private, and frame many screenshots at once.
import { expect, type Page, test } from "@playwright/test";
import { board, bytesOf, colorAt, drag, exported, handOver, intake, item, middleOf, namesIn, near, open, picture, placard, placeOf, pngSize, section, shot, stage } from "./editor";
import { png } from "./samples";
import { overflow, settle, shoot, sizes, watch } from "./site";

test("frames the sample, undoes, redoes and exports what is on the wall", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  expect(near(await colorAt(picture(page), 0.02, 0.5), "#8e9bff")).toBe(true);

  await item(page, "Bottle green").click();
  await expect.poll(async () => near(await colorAt(picture(page), 0.02, 0.5), "#1f4d3a")).toBe(true);
  await expect.poll(() => page.locator(".room").evaluate((room) => getComputedStyle(room).backgroundColor)).toBe("rgb(31, 77, 58)");
  await shoot(page, "shotframe-look");

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect.poll(async () => near(await colorAt(picture(page), 0.02, 0.5), "#8e9bff")).toBe(true);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect.poll(async () => near(await colorAt(picture(page), 0.02, 0.5), "#1f4d3a")).toBe(true);

  const download = await exported(page, () => page.getByRole("button", { name: "Export", exact: true }).click());
  expect(download.suggestedFilename()).toBe("Dashboard-3840x2160.png");
  const bytes = await bytesOf(download);
  expect(pngSize(bytes)).toEqual({ width: 3840, height: 2160 });
  // The file has the same colours as the wall.
  const corner = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]));
    const canvas = new OffscreenCanvas(1, 1);
    const ctx = canvas.getContext("2d");
    ctx?.drawImage(bitmap, -40, -1080);
    return [...(ctx?.getImageData(0, 0, 1, 1).data ?? [])];
  }, bytes.toString("base64"));
  expect(near(corner, "#1f4d3a", 1)).toBe(true);
  await expect(page.getByText("Saved Dashboard-3840x2160.png")).toBeVisible();
  await shoot(page, "shotframe-exported");
  expect(problems).toEqual([]);
});

test("writes JPEG and WebP files as well", async ({ page }) => {
  await open(page);
  for (const [format, ending, mark] of [["JPEG", "jpg", "ffd8ff"], ["WebP", "webp", "52494646"]] as const) {
    await page.getByRole("button", { name: "Export options" }).click();
    const options = page.getByRole("dialog", { name: "Export options" });
    await options.locator(".segments label", { hasText: format }).click();
    await options.locator(".segments label", { hasText: "1x" }).click();
    await expect(options.getByRole("slider", { name: "Quality" })).toBeVisible();
    const download = await exported(page, () => options.getByRole("button", { name: "Export", exact: true }).click());
    expect(download.suggestedFilename()).toBe(`Dashboard-1920x1080.${ending}`);
    const bytes = await bytesOf(download);
    expect(bytes.toString("hex", 0, mark.length / 2)).toBe(mark);
    // A browser can open the file again, and it shows the wall in its own colour.
    const file = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]));
      const ctx = new OffscreenCanvas(1, 1).getContext("2d");
      ctx?.drawImage(bitmap, -20, -540);
      return { size: [bitmap.width, bitmap.height], wall: [...(ctx?.getImageData(0, 0, 1, 1).data ?? [])] };
    }, bytes.toString("base64"));
    expect(file.size).toEqual([1920, 1080]);
    expect(near(file.wall, "#8e9bff")).toBe(true);
  }
});

test("finds the draft again after a reload", async ({ page }) => {
  await open(page);
  await intake(page).setInputFiles([shot("Invoice list.png", "#d9e4ff")]);
  await expect(page.getByText("Added 900 × 600 screenshot")).toBeVisible();
  await section(page, "Frame").click();
  await item(page, "Walnut").click();
  await stage(page).focus();
  await page.keyboard.press("r");
  await page.keyboard.press("Enter");
  await expect(placard(page).getByRole("heading", { name: "Rectangle" })).toBeVisible();
  await page.waitForTimeout(1200);

  await page.reload();
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await expect(page.locator(".switcher-name")).toContainText("Invoice list");
  await expect(section(page, "Frame")).toContainText("Picture frame");
  await expect(section(page, "Annotations")).toContainText("1 mark");
  await section(page, "Frame").click();
  await expect(page.getByRole("radio", { name: "Walnut" })).toBeChecked();
  await shoot(page, "shotframe-frames");

  // The privacy page counts it and clears it.
  await page.goto("/privacy/");
  await expect(page.getByText("1 screenshot with its look and marks")).toBeVisible();
  await page.getByRole("button", { name: "Clear saved work" }).click();
  await expect(page.getByText("No work and no looks of your own.")).toBeVisible();
  await open(page);
  await expect(page.locator(".switcher-name")).toContainText("Dashboard");
});

/** What lies in the store of this browser: the names of all entries, the number of pictures, and the time of the draft. */
async function stored(page: Page): Promise<{ names: string[]; pictures: number; at: number }> {
  return page.evaluate(
    () =>
      new Promise((done, fail) => {
        const opening = indexedDB.open("loadout");
        opening.onerror = () => fail(opening.error);
        opening.onsuccess = () => {
          const db = opening.result;
          const store = db.transaction("drafts").objectStore("drafts");
          const [names, pictures, draft] = [store.getAllKeys(), store.get("editor-pictures"), store.get("editor")];
          store.transaction.oncomplete = () => {
            db.close();
            done({ names: names.result.map(String), pictures: Object.keys(pictures.result ?? {}).length, at: draft.result?.at ?? 0 });
          };
        };
      }),
  );
}

test("keeps the work of two tabs apart, hands both back and clears both", async ({ page, context }) => {
  const problems = [watch(page)];
  const title = (where: Page) => expect(where.locator(".switcher-name"));
  const middleIs = (where: Page, color: string) => expect.poll(async () => near(await colorAt(picture(where), 0.5, 0.5), color, 2)).toBe(true);
  const saved = (where: Page, since: number) => expect.poll(async () => (await stored(where)).at).toBeGreaterThan(since);
  const pictures = (where: Page, count: number) => expect.poll(async () => (await stored(where)).pictures).toBe(count);

  await open(page);
  let since = Date.now();
  await handOver(intake(page), "Morning.svg", "#e8344a");
  await middleIs(page, "#e8344a");
  await saved(page, since);

  // The second tab starts from there and replaces the screenshot. Changes in its first second count as its own doing.
  const second = await context.newPage();
  problems.push(watch(second));
  await open(second);
  await title(second).toContainText("Morning");
  await second.waitForTimeout(1100);
  since = Date.now();
  await section(second, "Screenshots").click();
  await handOver(placard(second).locator('input[type="file"]'), "Evening.svg", "#1f4d3a");
  await middleIs(second, "#1f4d3a");
  await saved(second, since);
  await pictures(second, 1);
  await second.close();

  // Back in the first one: a last change, and it is closed at once. A test browser does not notice the return by itself.
  await title(page).toContainText("Morning");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await pictures(page, 2);
  await item(page, "Poster").click();
  await expect(section(page, "Look")).toContainText("Poster");
  await page.reload();
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await title(page).toContainText("Morning");
  await expect(section(page, "Look")).toContainText("Poster");
  await middleIs(page, "#e8344a");

  // The next visit offers the other version, and then the way back.
  const offer = page.locator(".k-toast", { hasText: "other" });
  await expect(offer).toBeVisible();
  await settle(page, 200);
  await shoot(page, "shotframe-two-tabs");
  await page.setViewportSize(sizes.phone);
  await settle(page, 200);
  await shoot(page, "shotframe-phone-two-tabs");
  await page.setViewportSize({ width: 1280, height: 720 });
  await offer.getByRole("button", { name: "Show the other one" }).click();
  await title(page).toContainText("Evening");
  await middleIs(page, "#1f4d3a");
  await page.waitForTimeout(1200);
  await offer.getByRole("button", { name: "Switch back" }).click();
  await title(page).toContainText("Morning");
  await expect(section(page, "Look")).toContainText("Poster");
  await middleIs(page, "#e8344a");
  await page.waitForTimeout(1200);

  // Another tab clears both, while the editor is still open here.
  const policy = await context.newPage();
  problems.push(watch(policy));
  await policy.goto("/privacy/");
  await expect(policy.getByText("1 screenshot with its look and marks")).toBeVisible();
  await expect(policy.getByText("Another version, from a second tab")).toBeVisible();
  await policy.getByRole("button", { name: "Clear saved work" }).click();
  await expect(policy.getByText("No work and no looks of your own.")).toBeVisible();
  expect((await stored(policy)).names).toEqual([]);
  await policy.close();

  // Whoever goes on working is kept again, together with the picture.
  await item(page, "Bottle green").click();
  await pictures(page, 1);
  await page.reload();
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await title(page).toContainText("Morning");
  await expect(section(page, "Look")).toContainText("Bottle green");
  await middleIs(page, "#e8344a");
  expect(problems.flat()).toEqual([]);
});

test("draws marks with the mouse and really covers what is below", async ({ page }) => {
  const problems = watch(page);
  await open(page, "/editor/?sample=code");
  expect(new URL(page.url()).search).toBe("");
  const before = await colorAt(picture(page), 0.5, 0.5);

  await page.keyboard.press("x");
  await expect(placard(page).getByRole("heading", { name: "Cover a region" })).toBeVisible();
  await drag(page, [0.4, 0.4], [0.62, 0.6]);
  await expect(placard(page).getByRole("heading", { name: "Cover", exact: true })).toBeVisible();
  await expect.poll(async () => near(await colorAt(picture(page), 0.5, 0.5), "#14153a", 1)).toBe(true);
  expect(near(before, "#14153a", 1)).toBe(false);

  await page.keyboard.press("m");
  await drag(page, [0.3, 0.32], [0.72, 0.34]);
  await expect(placard(page).getByRole("heading", { name: "Magnifier" })).toBeVisible();
  await shoot(page, "shotframe-magnifier");

  await page.keyboard.press("t");
  await drag(page, [0.3, 0.7], [0.3, 0.7]);
  await page.keyboard.type("Nobody reads this key");
  await expect(placard(page).getByRole("textbox", { name: "Label text" })).toHaveValue("Nobody reads this key");
  // Out of the field, away from the mark and on to the next tool, faster than a screen can show it.
  await page.evaluate(() => {
    for (const key of ["Escape", "Escape", "s"]) document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
  await expect(placard(page).getByRole("heading", { name: "Spotlight" })).toBeVisible();
  await drag(page, [0.25, 0.3], [0.75, 0.75]);
  await expect(placard(page).getByRole("slider", { name: "Darkness" })).toBeVisible();
  await section(page, "Annotations").click();
  await expect(section(page, "Annotations")).toContainText("4 marks");
  await shoot(page, "shotframe-marks");

  await page.getByRole("button", { name: "Delete Spotlight" }).click();
  await expect(section(page, "Annotations")).toContainText("3 marks");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(section(page, "Annotations")).toContainText("4 marks");
  expect(problems).toEqual([]);
});

test("opens a label with a double click, although its card moves the picture in between", async ({ page }) => {
  await open(page);
  await page.keyboard.press("t");
  await drag(page, [0.45, 0.5], [0.45, 0.5]);
  await page.keyboard.type("Look here");
  await page.keyboard.press("Escape");
  await section(page, "Look").click();
  await expect(placard(page)).toBeHidden();
  await settle(page, 200);
  const hand = await middleOf(stage(page));
  await page.mouse.click(hand.x + 0.45 * hand.width + 8, hand.y + 0.5 * hand.height + 6);
  await page.waitForTimeout(120);
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  const words = placard(page).getByRole("textbox", { name: "Label text" });
  await expect(words).toBeFocused();
  await expect(words).toHaveValue("Look here");
  expect(hand.x - (await middleOf(stage(page))).x).toBeGreaterThan(20);
});

test("looks closer to hide one small word exactly", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  const red: [number, number, number] = [180, 20, 20];
  const isWord = (x: number, y: number) => x >= 880 && x < 940 && y >= 300 && y < 316;
  await intake(page).setInputFiles([png(1200, 800, (x, y) => (isWord(x, y) ? [180, 20, 20, 255] : [255, 255, 255, 255]), "Invoice.png")]);
  await expect(page.locator(".switcher-name")).toContainText("Invoice");
  await expect.poll(() => placeOf(picture(page), red)).not.toBeNull();
  const word = await placeOf(picture(page), red);
  const whole = await stage(page).boundingBox();
  if (!word || !whole) throw new Error("The word is nowhere.");
  const level = page.locator(".zoom .num");
  const percent = async () => Number.parseInt(await level.innerText(), 10);
  const first = await percent();

  // Ctrl and the wheel look closer at what is under the pointer, and leave it there.
  const at = { x: whole.x + (word.x + word.width / 2) * whole.width, y: whole.y + (word.y + word.height / 2) * whole.height };
  await page.mouse.move(at.x, at.y);
  await page.keyboard.down("Control");
  for (let i = 0; i < 5; i += 1) await page.mouse.wheel(0, -120);
  await page.keyboard.up("Control");
  await expect.poll(percent).toBeGreaterThan(first * 3);
  await settle(page, 400);
  const close = await stage(page).boundingBox();
  if (!close) throw new Error("The picture is gone.");
  expect(Math.abs(close.x + (word.x + word.width / 2) * close.width - at.x)).toBeLessThan(2.5);
  expect(Math.abs(close.y + (word.y + word.height / 2) * close.height - at.y)).toBeLessThan(2.5);

  // Now it is large enough to be covered to the pixel. The card of the tool moves the picture aside first.
  await page.keyboard.press("x");
  await settle(page, 200);
  const held = await middleOf(stage(page));
  const [left, top] = [held.x + word.x * held.width - 3, held.y + word.y * held.height - 3];
  const [right, bottom] = [left + word.width * held.width + 6, top + word.height * held.height + 6];
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move((left + right) / 2, (top + bottom) / 2, { steps: 3 });
  await page.mouse.move(right, bottom, { steps: 3 });
  await shoot(page, "shotframe-closer");
  await page.mouse.up();
  await expect(placard(page).getByRole("heading", { name: "Cover", exact: true })).toBeVisible();
  await page.keyboard.press("0");
  await expect.poll(percent).toBe(first);
  await expect.poll(() => placeOf(picture(page), red)).toBeNull();
  const cover = await placeOf(picture(page), [20, 21, 58]);
  expect(cover?.width).toBeLessThan(word.width * 1.35);
  expect(cover?.x).toBeGreaterThan(word.x - word.width * 0.2);

  // The keys and the buttons do the same, and dragging moves what is seen instead of the picture on its wall.
  await page.keyboard.press("Escape");
  await page.keyboard.press("+");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(percent).toBeGreaterThan(first * 2);
  await settle(page, 200);
  const before = await stage(page).boundingBox();
  await page.mouse.move(at.x - 60, at.y + 40);
  await page.mouse.down();
  await page.mouse.move(at.x - 100, at.y + 60, { steps: 4 });
  await page.mouse.up();
  const after = await stage(page).boundingBox();
  expect(Math.round((after?.x ?? 0) - (before?.x ?? 0))).toBe(-40);
  await expect(section(page, "Position")).toContainText("Straight");
  await page.getByTitle("Show the whole picture").click();
  await expect.poll(percent).toBe(first);
  expect(problems).toEqual([]);
});

test("tilts a picture without seams", async ({ page }) => {
  await open(page);
  await intake(page).setInputFiles([png(900, 600, () => [255, 255, 255, 255], "Blank page.png")]);
  await expect(page.locator(".switcher-name")).toContainText("Blank page");
  await item(page, "Sunset tilt").click();
  await expect(section(page, "Position")).toContainText("Custom");
  const bytes = await bytesOf(await exported(page));
  // The middle of the file lies well inside the white picture, so nothing of the orange wall may shine through.
  const darkest = await page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))]));
    const w = Math.floor(bitmap.width * 0.4);
    const h = Math.floor(bitmap.height * 0.4);
    const ctx = new OffscreenCanvas(w, h).getContext("2d");
    ctx?.drawImage(bitmap, -Math.floor(bitmap.width * 0.3), -Math.floor(bitmap.height * 0.3));
    return (ctx?.getImageData(0, 0, w, h).data ?? new Uint8ClampedArray(1)).reduce((least, value) => Math.min(least, value), 255);
  }, bytes.toString("base64"));
  expect(darkest).toBeGreaterThanOrEqual(253);
});

test("crops, and trims a plain border by itself", async ({ page }) => {
  await open(page);
  const bordered = png(800, 600, (x, y) => (x >= 100 && x < 700 && y >= 60 && y < 540 ? [(x * 7) % 256, (y * 5) % 256, 120, 255] : [240, 240, 240, 255]), "With a border.png");
  await intake(page).setInputFiles([bordered]);
  await page.getByRole("button", { name: "Trim it" }).click();
  await expect(page.getByText("Trimmed the plain border")).toBeVisible();

  await stage(page).focus();
  await page.keyboard.press("c");
  const fields = placard(page);
  await expect(fields.getByRole("spinbutton", { name: "Width" })).toHaveValue("600");
  await expect(fields.getByRole("spinbutton", { name: "From the top" })).toHaveValue("60");
  await shoot(page, "shotframe-crop");

  await page.getByRole("group", { name: "The part that stays" }).focus();
  await page.keyboard.press("Alt+Shift+ArrowLeft");
  await expect(fields.getByRole("spinbutton", { name: "Width" })).toHaveValue("580");
  await page.keyboard.press("Enter");
  await expect(stage(page)).toBeVisible();
  await page.keyboard.press("c");
  await expect(fields.getByRole("spinbutton", { name: "Width" })).toHaveValue("580");
  await page.keyboard.press("Escape");
  await expect(stage(page)).toBeVisible();
});

test("frames many screenshots at once and writes one ZIP", async ({ page }) => {
  test.setTimeout(120_000);
  const problems = watch(page);
  await open(page);
  await intake(page).setInputFiles([shot("Orders.png", "#ffd9c2"), shot("Orders.png", "#c2ffd9"), shot("Größen & Preise.png", "#d9c2ff", 500, 900)]);
  await expect(page.getByText("Added 3 screenshots")).toBeVisible();
  await expect(page.locator(".switcher-name")).toContainText("1 of 3");
  await page.keyboard.press("]");
  await expect(page.locator(".switcher-name")).toContainText("2 of 3");
  await section(page, "Screenshots").click();
  await expect(page.locator(".shot")).toHaveCount(3);
  await settle(page, 600);
  await shoot(page, "shotframe-batch");

  await page.getByRole("button", { name: "Export options" }).click();
  await page.getByRole("checkbox", { name: /Story or short video/ }).check();
  await page.locator(".segments label", { hasText: "1x" }).click();
  await shoot(page, "shotframe-export");
  const download = await exported(page, () => page.getByRole("dialog", { name: "Export options" }).getByRole("button", { name: "Export 6 pictures" }).click());
  expect(download.suggestedFilename()).toBe("framed-screenshots.zip");
  expect((await namesIn(await bytesOf(download))).sort()).toEqual(
    [
      "Größen & Preise-1920x1080.png",
      "Größen & Preise-story-1080x1920.png",
      "Orders-1920x1080 (2).png",
      "Orders-1920x1080.png",
      "Orders-story-1080x1920 (2).png",
      "Orders-story-1080x1920.png",
    ].sort(),
  );
  expect(problems).toEqual([]);
});

test("saves a project and opens it again", async ({ page }, info) => {
  await open(page);
  await intake(page).setInputFiles([shot("Roadmap.png", "#ffe9a8")]);
  await item(page, "Poster").click();
  const saved = await exported(page, () => page.keyboard.press("ControlOrMeta+Shift+s"));
  expect(saved.suggestedFilename()).toBe("Roadmap.shotframe");
  const file = info.outputPath("Roadmap.shotframe");
  await saved.saveAs(file);

  await page.getByRole("button", { name: "Project" }).click();
  await shoot(page, "shotframe-project");
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.locator(".switcher-name")).toContainText("Dashboard");
  // The message brings the whole work back, whatever has been done since.
  await item(page, "Bottle green").click();
  await expect(section(page, "Look")).toContainText("Bottle green");
  await page.locator(".k-toast", { hasText: "Started again" }).getByRole("button", { name: "Bring back the last one" }).click();
  await expect(page.locator(".switcher-name")).toContainText("Roadmap");
  await expect(section(page, "Look")).toContainText("Poster");

  await page.getByRole("button", { name: "Project" }).click();
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(page.locator(".switcher-name")).toContainText("Dashboard");
  await intake(page).setInputFiles([file]);
  await expect(page.locator(".switcher-name")).toContainText("Roadmap");
  await expect(section(page, "Look")).toContainText("Poster");
});

test("replaces a screenshot and a backdrop picture, and takes every step back", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  const field = placard(page).locator('input[type="file"]');
  const middleIs = (color: string) => expect.poll(async () => near(await colorAt(picture(page), 0.5, 0.5), color, 2));
  const wallIs = (color: string) => expect.poll(async () => near(await colorAt(picture(page), 0.02, 0.5), color, 2));

  await section(page, "Screenshots").click();
  await handOver(field, "Plan.svg", "#e8344a");
  await expect(page.locator(".switcher-name")).toContainText("Plan");
  await middleIs("#e8344a").toBe(true);
  const message = page.getByText("Replaced the screenshot");
  await expect(message).toBeVisible();
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.locator(".switcher-name")).toContainText("Dashboard");
  await middleIs("#e8344a").toBe(false);
  // Its button would take back something else from now on, so it does not wait for its nine seconds.
  await expect(message).toBeHidden({ timeout: 3000 });

  await section(page, "Backdrop").click();
  await placard(page).locator(".segments label", { hasText: /^Image$/ }).click();
  await handOver(field, "Linen.svg", "#ffc93c");
  await wallIs("#ffc93c").toBe(true);
  await handOver(field, "Slate.svg", "#1f4d3a");
  await wallIs("#1f4d3a").toBe(true);
  await page.keyboard.press("ControlOrMeta+z");
  await wallIs("#ffc93c").toBe(true);
  await placard(page).getByRole("button", { name: "Remove background image" }).click();
  await wallIs("#8e9bff").toBe(true);
  await page.keyboard.press("ControlOrMeta+z");
  await wallIs("#ffc93c").toBe(true);
  await settle(page, 300);
  await shoot(page, "shotframe-backdrop-picture");
  expect(problems).toEqual([]);
});

test("keeps looks of your own", async ({ page }) => {
  await open(page);
  await section(page, "Shadow and border").click();
  await item(page, "Hard").click();
  await section(page, "Look").click();
  await expect(section(page, "Look")).toContainText("Your own mix");
  // The looks have no settings, so nothing lies beside the picture until somebody wants to keep one.
  await expect(placard(page)).toBeHidden();
  const keep = async (name: string) => {
    await page.getByRole("button", { name: "Save this look" }).click();
    await expect(placard(page).getByRole("textbox", { name: "Name of your own look" })).toBeFocused();
    await page.keyboard.type(name);
    await page.keyboard.press("Enter");
    await expect(placard(page)).toBeHidden();
    await expect(item(page, name)).toBeVisible();
  };
  await keep("Release notes");
  await item(page, "Orchid").click();
  await page.reload();
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await item(page, "Release notes").click();
  await expect(section(page, "Look")).toContainText("Release notes");
  await expect(section(page, "Shadow and border")).toContainText("Hard");

  // One that was deleted by mistake comes back, and one that was saved in the meantime stays.
  await page.getByRole("button", { name: "Delete Release notes" }).click();
  await expect(item(page, "Release notes")).toBeHidden();
  await keep("Handbook");
  await shoot(page, "shotframe-own-looks");
  await page.locator(".k-toast", { hasText: "Deleted" }).getByRole("button", { name: "Undo" }).click();
  await expect(item(page, "Release notes")).toBeVisible();
  await expect(item(page, "Handbook")).toBeVisible();
});

test("offers to take a step back only as long as it is the last one", async ({ page }) => {
  await open(page);
  await intake(page).setInputFiles([shot("Orders.png", "#ffd9c2"), shot("Invoices.png", "#c2ffd9")]);
  await expect(page.getByText("Added 2 screenshots")).toBeVisible();
  await section(page, "Screenshots").click();
  const removed = page.locator(".k-toast", { hasText: "Removed" });
  const remove = placard(page).getByRole("button", { name: "Remove", exact: true });

  await remove.click();
  await expect(page.locator(".shot")).toHaveCount(1);
  await removed.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".shot")).toHaveCount(2);

  await remove.click();
  await expect(removed).toBeVisible();
  await section(page, "Look").click();
  await item(page, "Poster").click();
  await expect(section(page, "Look")).toContainText("Poster");
  await expect(removed).toBeHidden({ timeout: 3000 });
  // The way back is still there, one step after the other.
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await section(page, "Screenshots").click();
  await expect(page.locator(".shot")).toHaveCount(2);
});

test("copies the picture to the clipboard and takes one from there", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Copy image" }).click();
  await expect(page.getByText("Copied a 3840 × 2160 PNG to the clipboard")).toBeVisible();
  await page.getByRole("button", { name: "Add screenshots" }).first().click();
  await shoot(page, "shotframe-add");
  await page.getByRole("button", { name: "Paste from clipboard" }).click();
  await expect(page.locator(".switcher-name")).toContainText("Pasted screenshot");
});

test("works from the first press of the Tab key to the file without a mouse", async ({ page }) => {
  await open(page);
  // The rail is one stop, and the arrow keys go through the tools.
  await page.getByRole("button", { name: /^Select and move/ }).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("button", { name: /^Arrow/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^Arrow/ })).toHaveAttribute("aria-pressed", "true");
  // With a tool in hand the next key belongs to the picture.
  await expect(stage(page)).toBeFocused();
  await expect(placard(page)).toContainText("Enter puts one in the middle.");
  await page.keyboard.press("Enter");
  await expect(section(page, "Annotations")).toContainText("1 mark");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Delete");
  await expect(section(page, "Annotations")).toContainText("None");
  // The same with the key of the tool, wherever the focus is.
  await section(page, "Look").focus();
  await page.keyboard.press("x");
  await page.keyboard.press("Enter");
  await expect(placard(page).getByRole("heading", { name: "Cover", exact: true })).toBeVisible();
  await page.keyboard.press("Delete");
  await expect(section(page, "Annotations")).toContainText("None");
  await page.keyboard.press("ArrowRight");
  await expect(section(page, "Position")).toContainText("Custom");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(section(page, "Position")).toContainText("Straight");
  await page.keyboard.press(".");
  await expect(page.getByRole("button", { name: "Back to work" })).toBeVisible();
  await settle(page, 300);
  await shoot(page, "shotframe-away");
  await page.keyboard.press("Escape");
  await expect(board(page)).toBeVisible();
  const download = await exported(page);
  expect(pngSize(await bytesOf(download)).width).toBe(3840);
});

test("shows every shortcut at once, also with a mark in hand", async ({ page }) => {
  await open(page);
  await page.keyboard.press("r");
  await drag(page, [0.35, 0.4], [0.6, 0.6]);
  await expect(section(page, "Annotations")).toContainText("1 mark");
  await page.keyboard.press("Shift+?");
  const list = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await expect(list.getByText("Duplicate the chosen mark")).toBeVisible();
  await expect(list.getByRole("heading", { level: 3 })).toHaveText(["File", "Work", "Tools", "Annotations", "View", "Everywhere"]);
  await settle(page, 400);
  await shoot(page, "shotframe-shortcuts");
  const unseen = await list.locator(".k-shortcut-groups").evaluate((area) => [area.scrollWidth - area.clientWidth, area.scrollHeight - area.clientHeight]);
  expect(Math.max(...unseen)).toBeLessThanOrEqual(1);
});

test("says what is wrong with a file it cannot open", async ({ page }) => {
  await open(page);
  await intake(page).setInputFiles([{ name: "Broken.png", mimeType: "image/png", buffer: Buffer.from("not a picture") }]);
  await expect(page.getByText("That file could not be read as an image.")).toBeVisible();
  await expect(page.locator(".switcher-name")).toContainText("Dashboard");
  await shoot(page, "shotframe-error");
});

test("has every section on a phone, within reach of the thumb", async ({ page }) => {
  await page.setViewportSize(sizes.phone);
  const problems = watch(page);
  await open(page);
  // Nothing is open at first, and what is opened later never takes more than two fifths of the screen.
  const [shelf, dock] = [page.locator(".shelf-row"), page.locator(".dock")];
  const sheet = () => middleOf(page.locator(".sheet"));
  const small = async () => {
    await expect(dock).toBeVisible();
    await settle(page, 200);
    const [{ height }, { width }] = [await middleOf(dock), await sheet()];
    expect(height).toBeLessThanOrEqual(sizes.phone.height * 0.4 + 1);
    expect(width).toBeGreaterThan(sizes.phone.width * 0.94);
  };
  await expect(shelf).toBeHidden();
  expect((await sheet()).width).toBeGreaterThan(sizes.phone.width * 0.94);
  await shoot(page, "shotframe-phone-start");
  await section(page, "Look").click();
  await small();
  await item(page, "Poster").click();
  await expect.poll(async () => near(await colorAt(picture(page), 0.02, 0.5), "#ffc93c")).toBe(true);
  await settle(page, 300);
  await shoot(page, "shotframe-phone-look");
  await section(page, "Annotations").click();
  await page.getByRole("button", { name: /^Text label/ }).click();
  await small();
  // While marks are made, the screenshot is as wide as the screen. What hangs around it can wait.
  const hand = await sheet();
  expect(hand.width).toBeGreaterThan(sizes.phone.width * 1.25);
  await shoot(page, "shotframe-phone-tool");
  await stage(page).click({ position: { x: Math.round(hand.width * 0.36), y: Math.round(hand.height * 0.4) } });
  await page.keyboard.type("Hello from a phone");
  await expect(placard(page).getByRole("textbox", { name: "Label text" })).toHaveValue("Hello from a phone");
  await small();
  await shoot(page, "shotframe-phone-text");
  // What can be done with a mark stands beside its name.
  await placard(page).getByRole("button", { name: "Duplicate" }).click();
  await expect(section(page, "Annotations")).toContainText("2 marks");
  await placard(page).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(section(page, "Annotations")).toContainText("1 mark");
  // The buttons that end a slip lie right on the tabs, however much stands above them.
  await page.getByRole("button", { name: /^Crop/ }).click();
  await settle(page, 200);
  const [end, tabs] = [await middleOf(placard(page).locator(".slip-end")), await middleOf(page.locator(".board"))];
  expect(Math.abs(end.y + end.height - tabs.y)).toBeLessThanOrEqual(2);
  await placard(page).getByRole("button", { name: "Cancel" }).click();
  // The settings take the place of the shelf, and give it back.
  await section(page, "Backdrop").click();
  await small();
  expect((await sheet()).width).toBeLessThanOrEqual(sizes.phone.width);
  await shoot(page, "shotframe-phone-backdrop");
  await shelf.getByRole("button", { name: "Settings" }).click();
  await expect(placard(page).getByRole("heading", { name: "Backdrop" })).toBeVisible();
  await expect(shelf).toBeHidden();
  await small();
  await shoot(page, "shotframe-phone-settings");
  await placard(page).getByRole("button", { name: "Close" }).click();
  await expect(shelf).toBeVisible();
  await section(page, "Backdrop").click();
  await expect(shelf).toBeHidden();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await expect(section(page, "Look")).toBeVisible();
  await expect.poll(async () => near(await colorAt(picture(page), 0.02, 0.5), "#ffc93c")).toBe(true);
  await page.getByRole("button", { name: "Export options" }).click();
  const square = page.getByRole("checkbox", { name: /Square post/ });
  await expect(square).toBeHidden();
  await shoot(page, "shotframe-phone-export");
  await page.locator("summary", { hasText: "Sizes" }).click();
  await square.check();
  await expect(page.getByRole("dialog", { name: "Export options" }).getByRole("button", { name: "Export 2 pictures" })).toBeVisible();
  await shoot(page, "shotframe-phone-sizes");
  await square.uncheck();
  await page.keyboard.press("Escape");
  const download = await exported(page, () => page.getByRole("button", { name: "Export", exact: true }).click());
  expect(pngSize(await bytesOf(download)).width).toBe(3840);
  expect(problems).toEqual([]);
});

test("keeps the pages in one menu where the header has no room for them", async ({ page }) => {
  const problems = watch(page);
  const tools = page.locator(".site-tools > :visible");
  const order = ["ld-lang", "theme-button", "pages-button", "k-loadout"];
  for (const [width, height] of [[390, 844], [360, 640], [320, 568]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    expect(await tools.evaluateAll((all, known) => all.map(({ className }) => known.find((name) => className.includes(name)) ?? className), order)).toEqual(order);
    expect(await overflow(page)).toEqual([]);
    for (const box of await tools.evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      expect(box.right).toBeLessThanOrEqual(width);
    }
  }
  await page.setViewportSize(sizes.phone);
  const opener = page.getByRole("button", { name: "Menu", exact: true });
  await opener.click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("link")).toHaveText(["Editor", "FAQ", "Privacy", "Classic design"]);
  await settle(page, 200);
  // It hangs below its button.
  const [button, hung] = [await middleOf(opener), await middleOf(menu)];
  expect(hung.y).toBeGreaterThanOrEqual(button.y + button.height);
  expect(hung.x).toBeLessThanOrEqual(button.x);
  expect(hung.x + hung.width).toBeGreaterThanOrEqual(button.x + button.width);
  await shoot(page, "shotframe-phone-menu");
  await menu.getByRole("link", { name: "FAQ" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Frequently asked questions");
  await expect(menu).toBeHidden();
  await opener.click();
  await expect(menu.getByRole("link", { name: "FAQ" })).toHaveAttribute("aria-current", "page");
  // Also in the editor on a phone held sideways, where the bar and the header share one row.
  for (const width of [844, 667, 568]) {
    await page.setViewportSize({ width, height: 340 });
    await page.goto("/editor/");
    await expect(opener).toBeVisible();
    const boxes = await page.locator(".brand, .bar button:visible, .site-tools > :visible").evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON() as DOMRect).sort((a, b) => a.left - b.left));
    for (const [i, box] of boxes.entries()) if (i) expect(box.left, `button ${i} at ${width}`).toBeGreaterThanOrEqual(boxes[i - 1].right - 1);
    expect(boxes.at(-1)?.right).toBeLessThanOrEqual(width);
  }
  expect(problems).toEqual([]);
});

test("keeps the picture large on a phone held sideways", async ({ page }) => {
  const problems = watch(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page);
  expect((await middleOf(picture(page))).height).toBeGreaterThan(215);
  await shoot(page, "shotframe-sideways");
  await section(page, "Frame").click();
  await settle(page, 200);
  expect((await middleOf(picture(page))).height).toBeGreaterThan(215);
  await shoot(page, "shotframe-sideways-frames");
  await page.locator(".shelf-row").getByRole("button", { name: "Settings" }).click();
  await expect(placard(page)).toBeInViewport({ ratio: 0.95 });
  await settle(page, 200);
  await shoot(page, "shotframe-sideways-settings");
  await section(page, "Annotations").click();
  await settle(page, 300);
  for (const tool of await page.getByRole("toolbar", { name: "Tools" }).getByRole("button").all()) await expect(tool).toBeInViewport({ ratio: 0.95 });
  await shoot(page, "shotframe-sideways-marks");
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(page.getByRole("button", { name: "Export options" })).toBeInViewport({ ratio: 0.95 });
  expect(await overflow(page)).toEqual([]);
  await settle(page, 300);
  await shoot(page, "shotframe-sideways-small");
  // The home page shows the picture and its first button without scrolling.
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/");
  await expect(page.locator(".hang[data-hung]")).toBeVisible();
  await expect(page.locator(".hang")).toBeInViewport({ ratio: 0.95 });
  await expect(page.getByRole("link", { name: "Open this in the editor" })).toBeInViewport({ ratio: 0.95 });
  expect(await overflow(page)).toEqual([]);
  await settle(page, 300);
  await shoot(page, "shotframe-sideways-home");
  expect(problems).toEqual([]);
});

test.describe("with two fingers", () => {
  test.use({ hasTouch: true, viewport: sizes.phone });

  test("looks closer on a phone", async ({ page }) => {
    await open(page);
    const box = await stage(page).boundingBox();
    if (!box) throw new Error("There is no picture.");
    const level = page.locator(".zoom .num");
    const percent = async () => Number.parseInt(await level.innerText(), 10);
    const first = await percent();
    const fingers = await page.context().newCDPSession(page);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...points: number[]) =>
      fingers.send("Input.dispatchTouchEvent", { type, touchPoints: points.map((by, id) => ({ x: x + by, y, id })) });
    await touch("touchStart", -30);
    await touch("touchStart", -30, 30);
    for (const by of [45, 60, 75, 90]) await touch("touchMove", -by, by);
    await touch("touchEnd");
    await expect.poll(percent).toBeGreaterThan(first * 2.5);
    await settle(page, 400);
    await shoot(page, "shotframe-phone-closer");
    await expect(section(page, "Position")).toContainText("Straight");
    await level.tap();
    await expect.poll(percent).toBe(first);
  });
});

test("frames the picture on the home page with the keys alone and takes it to the editor", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".hang[data-hung]")).toBeVisible();
  await page.getByRole("radio", { name: "Gallery wall" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Poster" })).toBeChecked();
  await expect(page.getByRole("heading", { name: "Poster" })).toBeVisible();
  const angle = page.getByRole("slider", { name: "Angle of the picture" });
  await angle.focus();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("Shift+ArrowRight");
  await expect(angle).toHaveAttribute("aria-valuenow", "6");
  await settle(page, 400);
  await shoot(page, "shotframe-home-poster");
  // However far it is turned, no corner is cut off.
  await angle.press("End");
  await expect(angle).toHaveAttribute("aria-valuenow", "14");
  await settle(page, 300);
  await shoot(page, "shotframe-home-turned");
  const edge = await page.locator(".hang canvas").evaluate((canvas) => {
    const { width, height } = canvas as HTMLCanvasElement;
    const ctx = (canvas as HTMLCanvasElement).getContext("2d");
    const strips = [[0, 0, width, 1], [0, height - 1, width, 1], [0, 0, 1, height], [width - 1, 0, 1, height]];
    return Math.max(...strips.flatMap(([x, y, w, h]) => [...(ctx?.getImageData(x, y, w, h).data ?? [255])].filter((_, i) => i % 4 === 3)));
  });
  expect(edge).toBeLessThan(4);
  for (let i = 0; i < 4; i += 1) await angle.press("Shift+ArrowLeft");
  await expect(angle).toHaveAttribute("aria-valuenow", "6");
  await page.getByRole("link", { name: "Open this in the editor" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/editor\/$/);
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await expect(section(page, "Backdrop")).toContainText("Solid");
  await section(page, "Position").click();
  await expect(placard(page).getByRole("slider", { name: "Rotation" })).toHaveValue("6");
});

test("counts what is left of a hidden key on the home page: all of it, or nothing", async ({ page }) => {
  await page.goto("/");
  const part = page.getByRole("region", { name: "Hidden means gone" });
  const box = part.getByRole("group", { name: /^Box that hides the key/ });
  await part.scrollIntoViewIfNeeded();
  await expect(box).toBeVisible();
  const left = part.locator(".opened-count strong");
  await expect(left).toHaveText(/^\d,\d{3}$/);

  await part.locator(".segments label", { hasText: "Cover" }).click();
  await part.getByRole("button", { name: "Put the box over the key" }).click();
  await expect(left).toHaveText("0");
  await settle(page, 300);
  await shoot(page, "shotframe-home-hidden");
  // By now the browser has counted the letters itself. Until then a figure stands there that was made earlier.
  const all = (await part.locator(".opened-count span").textContent())?.match(/[\d,]+/)?.[0] ?? "";
  expect(all).toMatch(/^\d,\d{3}$/);

  // Pulled away from the key, the box hides nothing, and the whole key is in the file again.
  await box.scrollIntoViewIfNeeded();
  const [at, bench] = [await box.boundingBox(), await part.locator(".bench-picture").boundingBox()];
  if (!at || !bench) throw new Error("There is no box to move.");
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2 - bench.height * 0.35, { steps: 5 });
  await page.mouse.up();
  await expect(left).toHaveText(all);
});

test("hangs up a screenshot dropped on the wall and downloads it in the marked sizes", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/");
  await expect(page.locator(".hang[data-hung]")).toBeVisible();
  const { name, mimeType, buffer } = shot("Release.png", "#e8344a");
  // What a browser hands over when a file is dragged in from another window.
  const dataTransfer = await page.evaluateHandle(
    ([data, title, type]) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))], title, { type }));
      return transfer;
    },
    [buffer.toString("base64"), name, mimeType] as const,
  );
  const wall = page.locator(".shop");
  await wall.dispatchEvent("dragenter", { dataTransfer });
  await expect(page.getByText("Drop screenshots to frame them")).toBeVisible();
  await wall.dispatchEvent("drop", { dataTransfer });
  await expect(page.getByText("Drop screenshots to frame them")).toBeHidden();
  await expect.poll(async () => (await placeOf(page.locator(".hang canvas"), [232, 52, 74]))?.width ?? 0).toBeGreaterThan(0.4);
  await settle(page, 300);
  await shoot(page, "shotframe-home-own");

  await page.locator('.proof[data-size="banner"]').click();
  const download = await exported(page, () => page.getByRole("button", { name: "Download 4 marked sizes" }).click());
  expect(download.suggestedFilename()).toBe("Release-4-sizes.zip");
  expect((await namesIn(await bytesOf(download))).sort()).toEqual(["Release-1080x1080.png", "Release-1080x1920.png", "Release-1200x630.png", "Release-1500x500.png"]);

  await page.getByRole("link", { name: "Open this in the editor" }).click();
  await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
  await expect(page.locator(".switcher-name")).toContainText("Release");
  expect(problems).toEqual([]);
});
