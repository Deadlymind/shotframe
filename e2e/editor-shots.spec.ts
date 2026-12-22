// Pictures for people to look at: other languages, small and large windows. Nothing here can fail a release.
import { expect, test } from "@playwright/test";
import { settle, shoot } from "./site";

test("pictures of the editor in other languages and windows", async ({ browser }) => {
  test.setTimeout(240_000);
  const visits: { name: string; lang?: string; width: number; height: number; dark?: boolean; open?: number; look?: number }[] = [
    { name: "de", lang: "de", width: 1440, height: 900, open: 7 },
    { name: "ar", lang: "ar", width: 1440, height: 900, open: 5, look: 1 },
    { name: "ja", lang: "ja", width: 1280, height: 720, open: 2 },
    { name: "de-phone", lang: "de", width: 390, height: 844, open: 6 },
    { name: "ar-phone", lang: "ar", width: 390, height: 844, look: 2 },
    { name: "small-phone", width: 360, height: 640, open: 4 },
    { name: "1024", width: 1024, height: 768, open: 5, look: 5 },
    { name: "tablet-dark", width: 820, height: 1180, dark: true, open: 3, look: 9 },
    { name: "wide", width: 1920, height: 1080, open: 2, look: 3 },
    { name: "wide-dark", width: 1920, height: 1080, dark: true, look: 5 },
    { name: "canvas", width: 1440, height: 900, open: 7 },
    { name: "caption", width: 1440, height: 900, open: 8 },
    { name: "watermark", width: 1440, height: 900, open: 9 },
    { name: "shadow", width: 1440, height: 900, open: 6, look: 4 },
    { name: "spacing", width: 1440, height: 900, open: 4, look: 8 },
  ];
  for (const { name, lang = "en", width, height, dark = false, open: section = 1, look } of visits) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", hasTouch: width < 900, isMobile: width < 900 });
    const page = await context.newPage();
    await page.addInitScript((code) => localStorage.setItem("loadout.language", code), lang);
    await page.goto("/editor/");
    await expect(page.locator(".sheet[data-drawn]")).toBeVisible();
    if (look !== undefined) await page.locator(".shelf-row .item").nth(look).click();
    if (section !== 1) await page.locator(".label").nth(section).click();
    await settle(page, 900);
    await shoot(page, `editor-${name}`);
    await context.close();
  }
});

test("pictures of the pages in other languages and windows", async ({ browser }) => {
  test.setTimeout(240_000);
  const visits: { name: string; path?: string; lang?: string; width: number; height: number; dark?: boolean; whole?: boolean }[] = [
    { name: "home-de", lang: "de", width: 1440, height: 900, whole: true },
    { name: "home-ar", lang: "ar", width: 1440, height: 900, whole: true },
    { name: "home-ja", lang: "ja", width: 1280, height: 720 },
    { name: "home-de-phone", lang: "de", width: 390, height: 844, whole: true },
    { name: "home-ar-phone", lang: "ar", width: 390, height: 844 },
    { name: "home-small-phone", width: 360, height: 640 },
    { name: "home-1024", width: 1024, height: 768, whole: true },
    { name: "home-wide", width: 1920, height: 1080 },
    { name: "faq-de", path: "/faq/", lang: "de", width: 1440, height: 900 },
    { name: "faq-ar", path: "/faq/", lang: "ar", width: 1440, height: 900 },
    { name: "privacy-de", path: "/privacy/", lang: "de", width: 1024, height: 768 },
    { name: "privacy-de-phone", path: "/privacy/", lang: "de", width: 390, height: 844 },
    { name: "lost", path: "/nothing-here/", width: 1440, height: 900 },
    { name: "lost-phone", path: "/nothing-here/", width: 390, height: 844, dark: true },
  ];
  for (const { name, path = "/", lang = "en", width, height, dark = false, whole = false } of visits) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", hasTouch: width < 900, isMobile: width < 900 });
    const page = await context.newPage();
    await page.addInitScript((code) => localStorage.setItem("loadout.language", code), lang);
    await page.goto(path);
    await settle(page, 900);
    await shoot(page, `page-${name}`);
    if (whole) {
      // Everything below the first screen, once it has been scrolled into sight.
      for (let y = 0; y < 9000; y += 500) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(60);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await settle(page, 500);
      await shoot(page, `page-${name}-whole`, true);
    }
    await context.close();
  }
});
