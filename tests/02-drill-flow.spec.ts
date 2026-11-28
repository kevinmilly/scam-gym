/**
 * Journey: Returning user completes a drill
 * Covers: drill page load, verdict/confidence selection, submit, navigation to result
 */
import { test, expect } from "@playwright/test";
import { clearAllStorage, setOnboarded, completeDrill, answerDrill, clickNav } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await clearAllStorage(page);
  await setOnboarded(page);
  await page.goto("/"); // re-navigate so auto-redirect to /drill fires
  await page.waitForURL(/\/drill/, { timeout: 8_000 });
  await expect(page.getByText("How confident are you?")).toBeVisible();
});

const scamOrPick = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: "Scam", exact: true }).or(page.getByRole("button", { name: /^A Message A/ })).first();

test("drill page: message card is visible", async ({ page }) => {
  await expect(page.getByText("Simulated training message — never use any links or numbers shown")).toBeVisible();
  await expect(page.getByText(/Scam or legit\?|Which one is the scam/i).first()).toBeVisible();
});

test("drill page: verdict buttons are rendered", async ({ page }) => {
  // Standard drills show Scam/Legit; comparison drills show Message A/B instead.
  const standard = page.getByRole("button", { name: "Scam", exact: true });
  const comparison = page.getByRole("button", { name: /^A Message A/ });
  await expect(standard.or(comparison).first()).toBeVisible();
  if (await standard.isVisible()) {
    await expect(page.getByRole("button", { name: "Legit", exact: true })).toBeVisible();
  } else {
    await expect(page.getByRole("button", { name: /^B Message B/ })).toBeVisible();
  }
});

test("drill page: confidence buttons are rendered", async ({ page }) => {
  await expect(page.getByText("How confident are you?")).toBeVisible();
  for (const pct of ["50%", "60%", "70%", "85%", "95%"]) {
    await expect(page.getByRole("button", { name: pct })).toBeVisible();
  }
});

test("Submit button disabled before verdict is picked", async ({ page }) => {
  const submit = page.getByRole("button", { name: "Submit" });
  await expect(submit).toBeDisabled();
});

test("Submit button disabled with verdict but no confidence", async ({ page }) => {
  await scamOrPick(page).click();
  const submit = page.getByRole("button", { name: "Submit" });
  await expect(submit).toBeDisabled();
});

test("Submit button disabled with confidence but no verdict", async ({ page }) => {
  await page.getByRole("button", { name: "70%" }).click();
  const submit = page.getByRole("button", { name: "Submit" });
  await expect(submit).toBeDisabled();
});

test("Submit button enabled when verdict AND confidence selected", async ({ page }) => {
  await answerDrill(page, "scam", "70%");
  const submit = page.getByRole("button", { name: "Submit" });
  await expect(submit).not.toBeDisabled();
});

test("submitting navigates to result page", async ({ page }) => {
  await completeDrill(page, "scam", "70%");
  await expect(page).toHaveURL(/\/result/);
});

test("changing the verdict keeps submit available once confidence is set", async ({ page }) => {
  await answerDrill(page, "scam", "50%");
  await answerDrill(page, "legit", "50%");
  await expect(page.getByRole("button", { name: "Submit" })).not.toBeDisabled();
});

test("bottom nav Home link navigates to home with ?from=drill", async ({ page }) => {
  await clickNav(page, "Home");
  await expect(page).toHaveURL(/\?from=drill/);
});

test("sessionStorage is populated after drill submission", async ({ page }) => {
  await completeDrill(page, "scam", "70%");
  const lastAttempt = await page.evaluate(() =>
    sessionStorage.getItem("lastAttempt")
  );
  const lastDrill = await page.evaluate(() =>
    sessionStorage.getItem("lastDrill")
  );
  const calVerdict = await page.evaluate(() =>
    sessionStorage.getItem("calVerdict")
  );
  expect(lastAttempt).not.toBeNull();
  expect(lastDrill).not.toBeNull();
  expect(calVerdict).not.toBeNull();

  // Validate structure
  const attempt = JSON.parse(lastAttempt!);
  expect(attempt).toHaveProperty("id");
  expect(attempt).toHaveProperty("drillId");
  expect(attempt).toHaveProperty("isCorrect");
  expect(attempt).toHaveProperty("confidence", 70);
});
