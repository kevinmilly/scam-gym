/**
 * Journey: Free user vs. Premium user experience
 * Covers: premium gating, the removed ?premium=1 unlock, premium button visibility,
 * and the one-free-session trial gate.
 */
import { test, expect } from "@playwright/test";
import { clearAllStorage, setOnboarded, setPremium, completeDrill } from "./helpers";

test.describe("Free user experience", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    await expect(page.getByRole("button", { name: /Start quick check-in/ })).toBeVisible();
  });

  test("home page does NOT show Weak Spots for free user", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Weak Spots" })).not.toBeVisible();
  });

  test("home page does NOT show 10-Drill Session for free user", async ({ page }) => {
    await expect(page.getByRole("button", { name: "10-Drill Session" })).not.toBeVisible();
  });

  test("streak badge is hidden for free user", async ({ page }) => {
    await expect(page.getByText(/day streak/)).not.toBeVisible();
  });

  test("settings page shows Upgrade to Pro card for free user", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Upgrade to Pro")).toBeVisible();
    await expect(page.getByText("Pro Unlocked")).not.toBeVisible();
  });

  test("settings page header does NOT show Pro badge for free user", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Upgrade to Pro")).toBeVisible();
    await expect(page.getByText("Pro", { exact: true })).toHaveCount(0);
  });

  test("result page shows an upgrade link for free user (after reveal)", async ({ page }) => {
    await page.goto("/drill");
    await completeDrill(page);
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await page.getByRole("button", { name: /More details/ }).click();
    await expect(page.locator('main a[href="/upgrade"]').first()).toBeVisible();
  });

  test("result page shows bookmark button for free user (3 free bookmarks)", async ({ page }) => {
    await page.goto("/drill");
    await completeDrill(page);
    await expect(page.getByRole("button", { name: "Bookmark this drill" })).toBeVisible();
  });

  test("free user gets one trial session and it survives answering a drill", async ({ page }) => {
    await page.goto("/session");
    const submit1 = page.getByRole("button", { name: "Submit (1/10)" });
    await expect(submit1).toBeVisible({ timeout: 8_000 });
    await page.getByRole("button", { name: "Scam", exact: true }).click();
    await page.getByRole("button", { name: /^50%/ }).click();
    await submit1.click();
    // Regression: the trial gate re-ran after each answer and ejected the user to /upgrade.
    await expect(page.getByRole("button", { name: "Submit (2/10)" })).toBeVisible();
    await expect(page).toHaveURL(/\/session/);
  });

  test("free user who used the trial session is sent to /upgrade", async ({ page }) => {
    await page.goto("/session");
    await expect(page.getByRole("button", { name: "Submit (1/10)" })).toBeVisible({ timeout: 8_000 });
    // Abandon the session (it lives in sessionStorage), then try to start another.
    await page.evaluate(() => sessionStorage.clear());
    await page.goto("/session");
    await expect(page).toHaveURL(/\/upgrade/, { timeout: 8_000 });
  });
});

test.describe("Legacy ?premium=1 unlock is disabled", () => {
  test("?premium=1 does not unlock premium", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?premium=1&from=drill");
    await expect(page.getByRole("button", { name: /Start quick check-in/ })).toBeVisible();
    await expect(page.getByText("Premium Unlocked!")).not.toBeVisible();
    await expect(page.getByRole("button", { name: "10-Drill Session" })).not.toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("scamgym_premium_token"))).toBeNull();
  });
});

test.describe("Premium user experience", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await setPremium(page);
    await page.goto("/?from=drill");
    await expect(page.getByRole("button", { name: /Start quick check-in/ })).toBeVisible();
  });

  test("home page shows Weak Spots for premium user", async ({ page }) => {
    await expect(page.getByRole("button", { name: "Weak Spots" })).toBeVisible();
  });

  test("home page shows 10-Drill Session for premium user", async ({ page }) => {
    await expect(page.getByRole("button", { name: "10-Drill Session" })).toBeVisible();
  });

  test("settings page shows Pro Unlocked for premium user", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Pro Unlocked")).toBeVisible();
  });

  test("settings page header shows Pro badge for premium user", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Pro", { exact: true })).toBeVisible();
  });

  test("session page loads for premium user (not redirected)", async ({ page }) => {
    await page.goto("/session");
    await expect(page).toHaveURL(/\/session/);
    await expect(page.getByRole("button", { name: "Submit (1/10)" })).toBeVisible({ timeout: 8_000 });
  });

  test("premium session can be started again after one is abandoned", async ({ page }) => {
    await page.goto("/session");
    await expect(page.getByRole("button", { name: "Submit (1/10)" })).toBeVisible({ timeout: 8_000 });
    await page.evaluate(() => sessionStorage.clear());
    await page.goto("/session");
    await expect(page.getByRole("button", { name: "Submit (1/10)" })).toBeVisible({ timeout: 8_000 });
  });
});
