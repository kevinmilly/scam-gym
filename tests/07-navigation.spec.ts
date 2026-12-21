/**
 * Journey: Navigation integrity and routing edge cases
 * Covers: auto-redirect, ?from=drill guard, returning user screen, stats page, full loop
 */
import { test, expect } from "@playwright/test";
import { clearAllStorage, setOnboarded, setPremium, completeDrill, clickNav } from "./helpers";

test.describe("Home page routing", () => {
  test("onboarded user auto-redirects to /drill on home load", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.reload();
    await expect(page).toHaveURL(/\/drill/, { timeout: 5_000 });
  });

  test("?from=drill prevents auto-redirect — shows returning user screen", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    // Should stay and show home content
    await expect(page.getByRole("button", { name: "Start Practice →" })).toBeVisible();
    await expect(page).not.toHaveURL(/\/drill/);
  });

  test("Start Practice from home goes to /drill", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    await page.getByRole("button", { name: "Start Practice →" }).click();
    await expect(page).toHaveURL(/\/drill/);
  });

  test("My Stats link from home goes to /stats", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    await page.getByRole("main").getByRole("link", { name: "My Stats" }).click();
    await expect(page).toHaveURL(/\/stats/);
  });

  test("Settings link from home goes to /settings", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    await page.getByRole("main").getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/settings/);
  });

  test("Panic button from home goes to /help", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    await page.getByRole("link", { name: /Got a suspicious message right now\?/ }).click();
    await expect(page).toHaveURL(/\/help/);
  });
});

test.describe("Full drill loop", () => {
  test("home → drill → result → next drill completes without errors", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.reload();
    await page.waitForURL(/\/drill/, { timeout: 8_000 });

    // Drill 1
    await completeDrill(page, "scam", "70%");
    await expect(page.getByText(/You were (safe|at risk|overcautious)/)).toBeVisible();

    // Reveal and go next
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await page.getByRole("button", { name: /Next round/ }).click();
    await page.waitForURL(/\/drill/, { timeout: 5_000 });

    // Drill 2 — verify a new drill loaded and can be answered
    await expect(page.getByText("How confident are you?")).toBeVisible();
    await completeDrill(page, "legit", "50%");
  });

  test("drill → home (nav) → start practice → drill", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.reload();
    await page.waitForURL(/\/drill/, { timeout: 8_000 });

    // Go back home from drill via the bottom nav
    await clickNav(page, "Home");
    await expect(page).toHaveURL(/\?from=drill/);
    await expect(page.getByRole("button", { name: "Start Practice →" })).toBeVisible();

    await page.getByRole("button", { name: "Start Practice →" }).click();
    await expect(page).toHaveURL(/\/drill/);
  });
});

test.describe("Stats page", () => {
  test("stats page loads with zero drills", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await page.goto("/stats");
    await expect(page.getByText("Your stats will appear here")).toBeVisible();
    await page.getByRole("button", { name: "Start Your First Drill" }).click();
    await expect(page).toHaveURL(/\/drill/);
  });

  test("stats page shows drill count after completing drills", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.reload();
    await page.waitForURL(/\/drill/, { timeout: 8_000 });

    await completeDrill(page, "scam", "70%");
    await page.goto("/stats");
    await expect(page.getByText(/^1 practice rounds? · \d+% overall accuracy$/)).toBeVisible();
  });

  test("stats page Keep Training button navigates to /drill", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/drill");
    await completeDrill(page);
    await page.goto("/stats");
    await page.getByRole("button", { name: /Keep Training/i }).click();
    await expect(page).toHaveURL(/\/drill/);
  });

  test("stats page Settings button navigates to /settings", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/drill");
    await completeDrill(page);
    await page.goto("/stats");
    await page.getByRole("main").getByRole("button", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/settings/);
  });
  // The free-user "Unlock Full Profile" upsell needs per-family history with misses
  // (lib/stats.ts topVulnerabilities); random drill selection can't reach it reliably via the UI.
});

test.describe("Upgrade page", () => {
  test("upgrade page shows feature list and price", async ({ page }) => {
    await page.goto("/upgrade");
    await expect(page.getByText("Know your blind spots.")).toBeVisible();
    await expect(page.getByRole("link", { name: /^Unlock Pro for \$9\.99/ })).toBeVisible();
    await expect(page.getByText(/^One-time payment\./)).toBeVisible();
  });

  test("upgrade page shows Already purchased link for restore", async ({
    page,
  }) => {
    await page.goto("/upgrade");
    await expect(
      page.getByText(/Already purchased|Restore/)
    ).toBeVisible();
  });

  test("restore section expands and shows email input", async ({ page }) => {
    await page.goto("/upgrade");
    await page.getByText(/Already purchased|Restore here/i).click();
    await expect(
      page.getByPlaceholder(/your@email.com/i)
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Restore/i })
    ).toBeVisible();
  });

  test("restore button disabled until email entered", async ({ page }) => {
    await page.goto("/upgrade");
    await page.getByText(/Already purchased|Restore here/i).click();
    const restoreBtn = page.getByRole("button", { name: /^Restore$/i });
    await expect(restoreBtn).toBeDisabled();

    // Enter email
    await page.getByPlaceholder(/your@email.com/i).fill("test@example.com");
    await expect(restoreBtn).not.toBeDisabled();
  });

  test("upgrade page shows Pro Active for premium user", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setPremium(page);
    await page.goto("/upgrade");
    await expect(page.getByText("Pro Active")).toBeVisible();
    // Should NOT show the upsell price
    await expect(page.getByRole("link", { name: /Unlock Pro/ })).not.toBeVisible();
  });
});
