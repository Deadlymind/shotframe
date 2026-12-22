// Two designs at one address, and the button that changes between them. Runs against the packed site behind
// the real web server, right before it is published: see .github/workflows/publish.yml on the branch main.
import { readdirSync } from "node:fs";
import path from "node:path";
import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";

type Design = "classic" | "new";
const site = path.resolve(process.env.SITE_FOLDER ?? "../site");
const home = process.env.SITE_URL ?? "";
const beside = process.env.OTHER_URL ?? "";
const languages = "en fr ar tr es de it pt nl pl ru uk hi bn id vi ja ko zh ur".split(" ");
const other = (design: Design): Design => (design === "new" ? "classic" : "new");

/** Every page of a design, by its folder. */
function pagesOf(folder: string, at = "/"): string[] {
  return readdirSync(path.join(folder, at), { withFileTypes: true }).flatMap((entry) => {
    if (entry.isFile()) return entry.name === "index.html" ? [at] : /^(?!404|_)[^.]+\.html$/.test(entry.name) ? [`${at}${entry.name.slice(0, -5)}`] : [];
    return entry.isDirectory() && !entry.name.startsWith("_") && entry.name !== "404" ? pagesOf(folder, `${at}${entry.name}/`) : [];
  });
}
const plain = (route: string) => (route === "/" ? route : route.replace(/\/$/, ""));
const pages = { classic: pagesOf(site), new: pagesOf(path.join(site, "_new")) };
const inBoth = pages.new.filter((route) => pages.classic.some((one) => plain(one) === plain(route)));
const onlyIn = (design: Design) => pages[design].filter((route) => !pages[other(design)].some((one) => plain(one) === plain(route)));
/** The page where people work, if it is not the home page. */
const tool = inBoth.find((route) => /^\/(editor|generator|app|lab|compress|viewer|builder|calculator|optimize|tester|bulk|merge-pdf|tools\/[^/]+)\/?$/.test(route)) ?? "/";

const button = (page: Page, here: Design) => page.locator(`[data-design="${other(here)}"]`);
const shows = (page: Page, design: Design) => expect(button(page, design).first(), `the ${design} design`).toBeAttached();
const cookie = async (context: BrowserContext, address = home) => (await context.cookies(address)).filter(({ name }) => name === "loadout-look");

/** Presses the button. In the new design it stands in the menu on a phone. */
async function press(page: Page, here: Design): Promise<void> {
  await shows(page, here);
  const seen = button(page, here).filter({ visible: true }).first();
  if (!(await seen.isVisible())) await page.getByRole("button", { name: /^menu$|^pages$|open menu/i }).first().click();
  await seen.click();
  await shows(page, other(here));
  // The picture change is over, and nothing of it is left for the next page.
  await expect(page.locator("style[data-design-change]")).toHaveCount(0);
}

/** Everything that went wrong on a page, for the end of a test. */
function listen(page: Page): string[] {
  const faults: string[] = [];
  page.on("pageerror", (error) => faults.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") faults.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) faults.push(`${response.status()} ${response.url()}`);
  });
  return faults;
}

test("a visitor sees the classic design first", async ({ page, context }) => {
  const faults = listen(page);
  for (const route of new Set(["/", tool])) {
    await page.goto(route);
    await shows(page, "classic");
  }
  expect(await cookie(context)).toEqual([]);
  expect(faults).toEqual([]);
});

for (const route of new Set(["/", tool]))
  test(`the button changes the design of ${route}, stays on the page and is remembered`, async ({ page, context }) => {
    const faults = listen(page);
    await page.goto(`${route}?lang=en#part`);
    await press(page, "classic");
    await expect(page).toHaveURL((address) => address.pathname === route && !address.searchParams.has("look") && address.hash === "#part");
    const [kept] = await cookie(context);
    expect(kept).toMatchObject({ value: "new", domain: ".deadlymind.com", path: "/", secure: true });
    expect(kept.expires).toBeGreaterThan(Date.now() / 1000 + 360 * 86_400);

    await page.reload();
    await shows(page, "new");
    // Another app keeps to the choice.
    await page.goto(beside);
    await shows(page, "new");

    await page.goto(route);
    await press(page, "new");
    await expect(page).toHaveURL((address) => address.pathname === route && !address.searchParams.has("look"));
    expect(await cookie(context)).toEqual([]);
    await page.reload();
    await shows(page, "classic");
    expect(faults).toEqual([]);
  });

test("open work in the classic design is not lost", async ({ page, context }) => {
  await page.goto(tool);
  await shows(page, "classic");
  const keeps = await page.locator("script[data-keeps]").count();
  const field = page.locator("textarea, input, canvas, [contenteditable]").first();
  test.skip(!keeps && !(await field.count()), "nobody can work on this page");
  if (!keeps) {
    await field.dispatchEvent("input", { bubbles: true });
    const opened = context.waitForEvent("page");
    await button(page, "classic").filter({ visible: true }).first().click();
    const beside = await opened;
    await shows(beside, "new");
    expect(new URL(beside.url()).pathname).toBe(tool);
    await shows(page, "classic");
    await expect(page).toHaveURL((address) => !address.searchParams.has("look"));
  } else {
    await press(page, "classic");
    expect(context.pages()).toHaveLength(1);
  }
});

test("the button works before the page is awake", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: home });
  const page = await context.newPage();
  await page.goto("/");
  await button(page, "classic").first().click();
  await shows(page, "new");
  await context.close();
});

test("language and theme stay when the design changes", async ({ page }) => {
  await page.goto("/?lang=ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.evaluate(() => localStorage.setItem("theme", "dark"));
  await page.reload();
  const isDark = () => page.evaluate(() => /(^|\s)dark(\s|$)/.test(document.documentElement.className) || document.documentElement.dataset.theme === "dark" || getComputedStyle(document.documentElement).colorScheme === "dark");
  await expect.poll(isDark).toBe(true);
  for (const here of ["classic", "new"] as const) {
    await press(page, here);
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect.poll(isDark).toBe(true);
  }
});

test("a shared link opens the new design for one visit", async ({ page, context }) => {
  await page.goto(`${tool}?look=new`);
  await shows(page, "new");
  await expect(page).toHaveURL((address) => !address.searchParams.has("look"));
  const [kept] = await cookie(context);
  expect(kept).toMatchObject({ value: "new-visit", expires: -1 });
  await page.goto("/");
  await shows(page, "new");
  await page.goto(beside);
  await shows(page, "classic");
  await page.goto("/");
  await press(page, "new");
  expect(await cookie(context)).toEqual([]);
});

test("a page that one design does not have gives way to the one above it", async ({ page }) => {
  for (const here of ["classic", "new"] as const) {
    const route = onlyIn(here).at(-1);
    if (!route) continue;
    await page.goto(here === "new" ? `${route}?look=new-kept` : route);
    await press(page, here);
    expect(route.startsWith(new URL(page.url()).pathname)).toBe(true);
    if (here === "classic") await press(page, "new");
  }
});

test("every page answers in the design that was asked for", async ({ request }) => {
  test.setTimeout(180_000);
  const wrong: string[] = [];
  const looks = async (route: string, design: Design) => {
    const response = await request.get(route, { headers: design === "new" ? { cookie: "loadout-look=new" } : {} });
    const found = /data-design="(new|classic)"/.exec(await response.text())?.[1];
    if (response.status() !== 200) wrong.push(`${route} ${design}: ${response.status()}`);
    else if (found && found !== other(design)) wrong.push(`${route} ${design}: shows the ${design === "new" ? "classic" : "new"} one`);
    if (!/cookie/i.test(response.headers().vary ?? "")) wrong.push(`${route}: no Vary`);
  };
  for (const design of ["classic", "new"] as const) for (const route of pages[design]) await looks(route, design);
  // What only one design has is there for everybody, and nobody sees the inner folder.
  for (const route of onlyIn("new")) if ((await request.get(route)).status() !== 200) wrong.push(`${route} is missing without the cookie`);
  for (const route of onlyIn("classic")) if ((await request.get(route, { headers: { cookie: "loadout-look=new" } })).status() !== 200) wrong.push(`${route} is missing with the cookie`);
  const inner = await request.get("/_new/", { maxRedirects: 0 });
  expect([inner.status(), inner.headers().location]).toEqual([302, "/?look=new"]);
  expect((await request.get("/no-such-page/")).status()).toBe(404);
  expect(wrong).toEqual([]);
});

test("the classic design clears away what the new one kept for working offline", async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: "allow", baseURL: home, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const kept = () => page.evaluate(async () => [(await navigator.serviceWorker.getRegistrations()).length, (await caches.keys()).filter((name) => name.startsWith("loadout-")).length]);
  await page.goto(`${tool}?look=new-kept`);
  await expect.poll(kept, { timeout: 40_000 }).toEqual([1, 1]);
  await page.reload();
  await press(page, "new");
  await expect.poll(kept).toEqual([0, 0]);
  await page.reload();
  await shows(page, "classic");
  await expect.poll(kept).toEqual([0, 0]);
  await context.close();
});

/** What the button does to the header at one width: it may take room, but not from anything else. */
function squeezed(): string[] {
  const buttons = [...document.querySelectorAll<HTMLElement>("[data-design]")].filter((one) => one.getClientRects().length);
  const shown = buttons[0];
  if (!shown) return [];
  const bar = shown.closest("header, [role=toolbar], [class*=head], [class*=bar]") ?? shown.parentElement?.parentElement ?? document.body;
  const things = [...bar.querySelectorAll<HTMLElement>("a, button, label, select, input, h1, p, strong")].filter((one) => !one.closest("[data-design], [popover], dialog") && one.getClientRects().length);
  const measure = () => ({
    wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    bar: Math.round(bar.getBoundingClientRect().height),
    high: things.map((one) => Math.round(one.getBoundingClientRect().height)),
    wider: things.map((one) => one.scrollWidth - one.clientWidth),
    out: things.map((one) => Math.max(0, -one.getBoundingClientRect().left, one.getBoundingClientRect().right - innerWidth)),
  });
  const now = measure();
  const mine = shown.getBoundingClientRect();
  const name = (one: Element) => (one.getAttribute("aria-label") ?? one.textContent ?? "").trim().slice(0, 24) || one.tagName;
  const faults: string[] = [];
  if (mine.left < 0 || mine.right > innerWidth + 0.5) faults.push("the button leaves the window");
  if (mine.width < 24 || mine.height < 24) faults.push(`the button is only ${Math.round(mine.width)} x ${Math.round(mine.height)}`);
  for (const one of things) {
    const box = one.getBoundingClientRect();
    if (box.width && box.height && Math.min(box.right, mine.right) - Math.max(box.left, mine.left) > 1 && Math.min(box.bottom, mine.bottom) - Math.max(box.top, mine.top) > 1 && !one.contains(shown)) faults.push(`it lies on "${name(one)}"`);
  }
  // Taken out for a moment, because styles may look for it with :has().
  const gap = document.createComment("");
  shown.replaceWith(gap);
  const without = measure();
  gap.replaceWith(shown);
  if (now.wide > Math.max(0, without.wide) + 1) faults.push(`it makes the page ${now.wide} px too wide`);
  if (now.bar > without.bar + 1) faults.push(`the bar grows from ${without.bar} to ${now.bar}`);
  things.forEach((one, index) => {
    if (now.high[index] > without.high[index] + 1) faults.push(`"${name(one)}" wraps`);
    if (now.wider[index] > Math.max(0, without.wider[index]) + 1) faults.push(`"${name(one)}" is cut off`);
    if (now.out[index] > without.out[index] + 1) faults.push(`"${name(one)}" leaves the window by ${Math.round(now.out[index])}`);
  });
  return faults;
}

const widths = [1440, 1280, 1180, 1100, 1024, 900, 768, 640, 480, 430, 390, 360, 320];
async function visit(browser: Browser, design: Design, route: string): Promise<Page> {
  const context = await browser.newContext({ baseURL: home, ignoreHTTPSErrors: true, viewport: { width: 1440, height: 800 } });
  if (design === "new") await context.addCookies([{ name: "loadout-look", value: "new", domain: ".deadlymind.com", path: "/" }]);
  const page = await context.newPage();
  await page.goto(route);
  await shows(page, design);
  return page;
}
async function speak(page: Page, language: string): Promise<void> {
  await page.evaluate((lang) => window.dispatchEvent(new CustomEvent("loadout-select", { detail: lang })), language);
  await expect(page.locator("html")).toHaveAttribute("lang", language);
  await page.waitForTimeout(120);
}

for (const design of ["classic", "new"] as const)
  for (const route of new Set(["/", tool]))
    test(`the button has room in the header: ${design} design, ${route}`, async ({ browser }) => {
      test.setTimeout(240_000);
      const page = await visit(browser, design, route);
      const faults: string[] = [];
      for (const language of languages) {
        await page.setViewportSize({ width: 1440, height: 800 });
        await speak(page, language);
        for (const width of widths) {
          await page.setViewportSize({ width, height: 800 });
          await page.waitForTimeout(40);
          for (const fault of await page.evaluate(squeezed)) faults.push(`${language} ${width}: ${fault}`);
          // Somebody with a small phone finds it, too. A full tool bar may leave it to the home page.
          if (language === "en" && (route === "/" || width >= 390) && !(await button(page, design).filter({ visible: true }).count())) {
            await page.getByRole("button", { name: /^menu$|^pages$|open menu/i }).first().click();
            if (!(await button(page, design).filter({ visible: true }).count())) faults.push(`${width}: no button`);
            await page.keyboard.press("Escape");
          }
        }
      }
      test.info().annotations.push({ type: "faults", description: faults.join("\n") });
      expect(faults).toEqual([]);
      await page.context().close();
    });

for (const design of ["classic", "new"] as const)
  test(`pictures of both designs: ${design}`, async ({ browser }) => {
    test.setTimeout(180_000);
    for (const [name, route] of new Map([["home", "/"], ["tool", tool]])) {
      if (name === "tool" && route === "/") continue;
      const page = await visit(browser, design, route);
      const shot = (file: string, high?: number) => page.screenshot({ path: `../.shots/both-${design}-${name}-${file}.jpg`, type: "jpeg", quality: 82, animations: "disabled", ...(high ? { clip: { x: 0, y: 0, width: page.viewportSize()?.width ?? 390, height: high } } : {}) });
      for (const [width, height, size] of [[1440, 900, "desktop"], [390, 844, "phone"]] as const) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(900);
        await shot(size);
      }
      for (const language of ["en", "de", "ru", "ar", "bn", "ja"]) {
        await speak(page, language);
        for (const width of [1440, 1100, 768, 390, 320]) {
          await page.setViewportSize({ width, height: 800 });
          await page.waitForTimeout(150);
          await shot(`bar-${language}-${width}`, 84);
        }
      }
      await page.context().close();
    }
  });
