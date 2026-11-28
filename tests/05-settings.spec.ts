/**
 * Journey: User adjusts app settings
 * Covers: slow mode, theme, analytics opt-out, reset (with confirmation), back navigation
 * (The Training Mode / context picker was removed from the app.)
 */
import { test, expect, type Page } from "@playwright/test";
import { clearAllStorage, setOnboarded } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await clearAllStorage(page);
  await setOnboarded(page);
  await page.goto("/settings");
  await page.waitForLoadState("networkidle"); // mount effect sets toggle state from storage
});

/** The switch in the settings row whose title is `title`. */
function rowSwitch(page: Page, title: string) {
  return page
    .locator("div")
    .filter({ has: page.getByText(title, { exact: true }) })
    .filter({ has: page.getByRole("switch") })
    .last()
    .getByRole("switch");
}

test("settings page renders all sections", async ({ page }) => {
  for (const text of ["Accessibility", "Larger text & spacing", "Sound effects", "Theme", "Export Data", "Reset All Data", "About Scam Gym"]) {
    await expect(page.getByText(text, { exact: true })).toBeVisible();
  }
});

test("slow mode toggle: OFF by default, turns ON, persists", async ({ page }) => {
  const toggle = rowSwitch(page, "Larger text & spacing");
  await expect(toggle).toHaveText("OFF");

  await toggle.click();
  await expect(toggle).toHaveText("ON");
  expect(await page.evaluate(() => localStorage.getItem("scamgym_slowmode"))).toBe("1");

  await toggle.click();
  await expect(toggle).toHaveText("OFF");
  expect(await page.evaluate(() => localStorage.getItem("scamgym_slowmode"))).toBe("0");
});

test("theme toggle: starts light, switches to dark", async ({ page }) => {
  const toggle = rowSwitch(page, "Theme");
  // Default is light; the button offers "Dark"
  await expect(page.getByText("Light mode")).toBeVisible();
  await expect(toggle).toHaveText(/Dark/);

  await toggle.click();
  await expect(page.getByText("Dark mode")).toBeVisible();
  await expect(toggle).toHaveText(/Light/);
  expect(await page.evaluate(() => localStorage.getItem("scamgym_theme"))).toBe("dark");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
});

test("analytics toggle: turns OFF, persists", async ({ page }) => {
  const toggle = rowSwitch(page, "Help improve Scam Gym with anonymous usage data");
  await expect(toggle).toHaveText("ON");

  await toggle.click();
  await expect(toggle).toHaveText("OFF");
  expect(await page.evaluate(() => localStorage.getItem("scamgym_analytics"))).toBe("0");

  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(rowSwitch(page, "Help improve Scam Gym with anonymous usage data")).toHaveText("OFF");
});

test("reset data: shows confirm step on first click", async ({ page }) => {
  await page.getByRole("button", { name: "Reset all data" }).click();
  await expect(page.getByRole("button", { name: "Yes, delete everything" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
});

test("reset data: cancel hides the confirm step", async ({ page }) => {
  await page.getByRole("button", { name: "Reset all data" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Yes, delete everything" })).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Reset all data" })).toBeVisible();
});

test("reset data: confirming clears onboarded flag and streak", async ({ page }) => {
  // The streak used to survive a reset; it's now in the cleared key list.
  await page.evaluate(() => {
    localStorage.setItem("scamgym_streak", JSON.stringify({ current: 5, lastDate: "2026-03-07" }));
  });
  await page.getByRole("button", { name: "Reset all data" }).click();
  await page.getByRole("button", { name: "Yes, delete everything" }).click();

  await expect(page.getByText("All data reset.")).toBeVisible();
  const [onboarded, streak] = await page.evaluate(() => [
    localStorage.getItem("scamgym_onboarded"),
    localStorage.getItem("scamgym_streak"),
  ]);
  expect(onboarded).toBeNull();
  expect(streak).toBeNull();
});

test("back button navigates away from settings", async ({ page }) => {
  await page.goto("/?from=drill");
  await page.getByRole("main").getByRole("link", { name: "Settings" }).click();
  await page.waitForURL(/\/settings/);
  await page.getByRole("button", { name: /← Back/ }).click();
  await expect(page).not.toHaveURL(/\/settings/);
});
