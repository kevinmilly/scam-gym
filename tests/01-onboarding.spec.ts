/**
 * Journey: Brand-new user opens the app for the first time
 * Covers: welcome screen, demo drill interaction, start training
 * (The context picker was removed: the demo's "Try 5 more" starts a quick check-in.)
 */
import { test, expect } from "@playwright/test";
import { clearAllStorage } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await clearAllStorage(page);
  await page.goto("/"); // re-navigate so app reads fresh storage
});

const demoScam = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: "Scam", exact: true });
const demoLegit = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: "Legit", exact: true });

test("new user sees onboarding welcome screen", async ({ page }) => {
  await expect(page.getByText("Practice spotting scams before they hit you.")).toBeVisible();
  await expect(page.getByText("Free · No account needed")).toBeVisible();
  await expect(page.getByText("Would you catch this?")).toBeVisible();
});

test("new user is not auto-redirected to /drill", async ({ page }) => {
  await expect(demoScam(page)).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("demo drill: scam answer shows correct feedback", async ({ page }) => {
  await demoScam(page).click();
  await expect(page.getByText("✓ Correct! This is a scam.")).toBeVisible();
  await expect(page.getByText("Warning signs:")).toBeVisible();
  await expect(page.getByText(/Fake web address/)).toBeVisible();
});

test("demo drill: legit answer shows wrong feedback", async ({ page }) => {
  await demoLegit(page).click();
  await expect(page.getByText("✗ Not quite — this is a scam.")).toBeVisible();
});

test("demo drill: Try 5 more starts a check-in on /drill", async ({ page }) => {
  await demoScam(page).click();
  await page.getByRole("button", { name: /Try 5 more/i }).click();
  await expect(page).toHaveURL(/\/drill/);
  await expect(page.getByText("Scam or legit?").first()).toBeVisible();
});

test("onboarded key is set in localStorage after start", async ({ page }) => {
  await demoScam(page).click();
  await page.getByRole("button", { name: /Try 5 more/i }).click();
  await page.waitForURL(/\/drill/);
  const onboarded = await page.evaluate(() => localStorage.getItem("scamgym_onboarded"));
  expect(onboarded).toBe("1");
});

test("onboarded user opening / lands on Home with the quick check-in", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("scamgym_onboarded", "1"));
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Start quick check-in/ })).toBeVisible({ timeout: 8_000 });
  await expect(page).not.toHaveURL(/\/drill/);
});
