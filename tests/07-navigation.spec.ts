/**
 * Journey: Navigation integrity and routing edge cases
 * Covers: Home landing, returning user screen, stats page, full loop
 */
import { test, expect } from "@playwright/test";
import { clearAllStorage, setOnboarded, setPremium, completeDrill, clickNav } from "./helpers";

test.describe("Home page routing", () => {
  test("onboarded user lands on Home (no auto-redirect to /drill)", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.reload();
    await expect(page.getByRole("button", { name: /Start check-in/ })).toBeVisible({ timeout: 8_000 });
    await expect(page).not.toHaveURL(/\/drill/);
  });

  test("Practice in the menu on home goes to /drill", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    await clickNav(page, "Practice");
    await expect(page).toHaveURL(/\/drill/);
  });

  test("Stats in the menu on home goes to /stats", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    await clickNav(page, "Stats");
    await expect(page).toHaveURL(/\/stats/);
  });

  test("Settings in the menu on home goes to /settings", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/?from=drill");
    await clickNav(page, "Settings");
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

test.describe("Menu on Home", () => {
  test("shows for returning users, with Home marked as the current page", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.reload();
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(nav.getByRole("link")).toHaveCount(4);
    await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  });

  test("stays hidden on the first-time welcome screen", async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await page.reload();
    await expect(page.getByText("Would you catch this?")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toHaveCount(0);
  });
});

test.describe("Full drill loop", () => {
  test("home → drill → result → next drill completes without errors", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/drill"); // returning users now land on Home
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

  test("drill → home (nav) → free practice → drill", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/drill"); // returning users now land on Home
    await page.waitForURL(/\/drill/, { timeout: 8_000 });

    // Go back home from drill via the bottom nav
    await clickNav(page, "Home");
    await expect(page).toHaveURL(/\?from=drill/);
    await expect(page.getByRole("button", { name: /Start check-in/ })).toBeVisible();

    await clickNav(page, "Practice");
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
    await page.goto("/drill"); // returning users now land on Home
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
    await expect(page.getByText("Understand every scam.")).toBeVisible();
    await expect(page.getByText("Every round explained")).toBeVisible();
    // Two buy buttons: one near the top (on screen without scrolling) and one after the feature cards.
    const buy = page.getByRole("link", { name: /^Unlock Pro for \$9\.99/ });
    await expect(buy).toHaveCount(2);
    await expect(buy.first()).toBeInViewport();
    await expect(page.getByText("$9.99 once. No subscription.")).toBeVisible();
    await expect(page.getByText(/^Pay once, keep it\./).first()).toBeVisible();
  });

  test("upgrade page shows Already purchased link for restore", async ({
    page,
  }) => {
    await page.goto("/upgrade");
    await expect(
      page.getByText(/Already purchased|Restore/)
    ).toBeVisible();
  });

  test("restore section asks for Google sign-in, not a typed email", async ({ page }) => {
    await page.goto("/upgrade");
    await page.getByText(/Already purchased|Restore here/i).click();
    // A typed email is never trusted: restore uses the Google-verified email.
    await expect(page.getByPlaceholder(/your@email.com/i)).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Sign in with Google and restore/i })
    ).toBeEnabled();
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
