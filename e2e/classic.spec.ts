// Looks that people save in one design and look for in the other. Runs with both designs behind the real web server.
import { expect, test } from "@playwright/test";
import { listen, open, stored } from "./both/steps";

test("looks saved in the classic design are there in the new one, and stay in both", async ({ page }) => {
  const faults = listen(page);
  const presets = async () => (await stored(page))["local shotframe:presets:v1"];
  const saveClassic = async (name: string) => {
    await open(page, "/editor/", "classic");
    await page.getByRole("tab", { name: "Presets" }).click();
    await page.getByRole("textbox", { name: "Preset name" }).fill(name);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  };
  const look = (name: string) => page.locator(".item", { has: page.getByRole("radio", { name, exact: true }) });
  await saveClassic("Release notes");
  const first = await presets();

  await open(page, "/editor/", "new");
  await expect(look("Release notes")).toBeVisible();
  await page.getByRole("button", { name: "Save this look" }).click();
  const name = page.getByRole("textbox", { name: "Name of your own look" });
  await expect(name).toBeFocused();
  await name.fill("Handbook");
  await name.press("Enter");
  await expect(look("Handbook")).toBeVisible();
  await page.reload();
  await expect(look("Release notes")).toHaveCount(1);
  await expect(look("Handbook")).toHaveCount(1);
  // The classic design keeps its own list, letter by letter.
  expect(await presets()).toBe(first);

  // Later one more there: it arrives here, and nothing comes twice.
  await saveClassic("Changelog");
  await open(page, "/editor/", "new");
  for (const name of ["Release notes", "Handbook", "Changelog"]) await expect(look(name)).toHaveCount(1);
  expect(faults).toEqual([]);
});
