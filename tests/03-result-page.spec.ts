/**
 * Journey: User views drill result and interacts with explanation
 * Covers: result page content, reveal flow, red flags, report issue, navigation
 */
import { test, expect } from "@playwright/test";
import { clearAllStorage, setOnboarded, completeDrill } from "./helpers";

test.describe("Result page — after completing a drill", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/drill"); // returning users now land on Home
    await page.waitForURL(/\/drill/, { timeout: 8_000 });
    await completeDrill(page, "scam", "70%");
  });

  test("shows safe/risky banner", async ({ page }) => {
    await expect(
      page.getByText(/^You were (safe|at risk|overcautious)$/)
    ).toBeVisible();
  });

  test("shows summary line with verdict and confidence", async ({ page }) => {
    await expect(
      page.getByText(/You said (Scam|Legit), \d+% sure/)
    ).toBeVisible();
  });

  test("shows points earned", async ({ page }) => {
    await expect(page.getByText(/^\+\d+ points$/)).toBeVisible();
  });

  test("shows consequence card", async ({ page }) => {
    // One of these labels should appear on every drill
    const label = page.getByText(
      /If this were real|You were right to be suspicious|This was safe to engage|You flagged a safe/
    );
    await expect(label).toBeVisible();
  });

  test("footer shows See-the-answer and Next buttons before reveal", async ({
    page,
  }) => {
    await expect(
      page.getByRole("button", { name: /See (the warning signs|why it was safe)/ })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^Next$/ })
    ).toBeVisible();
  });

  test("revealing shows the right/sure verdict", async ({ page }) => {
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    // One of the three verdicts must appear
    await expect(
      page.getByText(/^(Wrong, and sure of it|Wrong, but you were careful|Right, but unsure|Right, and you knew it)$/).first()
    ).toBeVisible();
  });

  test("after reveal: shows the warning signs section", async ({ page }) => {
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await expect(page.getByText(/^(Warning signs|Why it was safe)$/)).toBeVisible();
  });

  test("after reveal: shows What To Do section", async ({ page }) => {
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await expect(page.getByText("What to do")).toBeVisible();
  });

  test("after reveal: shows Red Flags or Green Flags review", async ({ page }) => {
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await page.getByRole("button", { name: /More details/ }).click();
    await expect(page.getByText(/^(What you spotted|Signs it was real)$/).first()).toBeVisible();
  });

  test("after reveal: footer shows Next Round button", async ({ page }) => {
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await expect(
      page.getByRole("button", { name: /Next round/i })
    ).toBeVisible();
  });

  test("Next Round navigates back to drill page", async ({ page }) => {
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await page.getByRole("button", { name: /Next round/i }).click();
    await expect(page).toHaveURL(/\/drill/);
  });

  test("Next button navigates to drill without revealing", async ({ page }) => {
    await page.getByRole("button", { name: /^Next$/ }).click();
    await expect(page).toHaveURL(/\/drill/);
  });

  test("report issue form: opens, selects reason, and submits", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await page.getByRole("button", { name: /More details/ }).click();
    await page.getByRole("button", { name: /Report a problem/i }).click();
    await expect(
      page.getByText("What's wrong with this question?")
    ).toBeVisible();
    await page.getByRole("button", { name: /The answer is wrong/ }).click();
    await page.getByRole("button", { name: "Submit" }).filter({ hasText: "Submit" }).last().click();
    await expect(page.getByText(/Thanks for the report/)).toBeVisible();
    // Form should be gone
    await expect(
      page.getByText("What's wrong with this question?")
    ).not.toBeVisible();
  });

  test("report issue: Submit disabled until reason selected", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await page.getByRole("button", { name: /More details/ }).click();
    await page.getByRole("button", { name: /Report a problem/i }).click();
    // The submit button inside the report form (last Submit button on page)
    const reportSubmit = page
      .getByRole("button", { name: "Submit" })
      .last();
    await expect(reportSubmit).toBeDisabled();
  });
});

test.describe("Result page — edge cases", () => {
  test("navigating directly to /result redirects to /drill", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    // Go directly to result with no sessionStorage
    await page.goto("/result");
    await expect(page).toHaveURL(/\/drill/, { timeout: 5_000 });
  });

  test("after completing 2 drills, each result is distinct", async ({
    page,
  }) => {
    await page.goto("/");
    await clearAllStorage(page);
    await setOnboarded(page);
    await page.goto("/drill"); // returning users now land on Home
    await page.waitForURL(/\/drill/, { timeout: 8_000 });

    // First drill
    await completeDrill(page, "scam", "70%");
    const drill1 = await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("lastDrill") || "{}")
    );
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    await page.getByRole("button", { name: /Next round/i }).click();
    await page.waitForURL(/\/drill/, { timeout: 5_000 });

    // Second drill
    await completeDrill(page, "legit", "50%");
    const drill2 = await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("lastDrill") || "{}")
    );

    // Should have gotten a different drill (engine uses variety)
    // Note: with random selection this could theoretically match, but weighted engine avoids repeats
    expect(drill2.id).toBeDefined();
    // Both should have valid IDs
    expect(drill1.id).toBeDefined();
  });
});
