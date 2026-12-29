/**
 * Quick check-in: a finite set of 5 messages with full explanations and a finish screen.
 */
import { test, expect, type Page } from "@playwright/test";
import { clearAllStorage, setOnboarded, clickNav } from "./helpers";

async function answer(page: Page) {
  const scam = page.getByRole("button", { name: "Scam", exact: true });
  await expect(scam).toBeVisible({ timeout: 10_000 });
  await scam.click();
  await page.getByRole("button", { name: /^70%/ }).click();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.waitForURL(/\/result/, { timeout: 10_000 });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await clearAllStorage(page);
  await setOnboarded(page);
  await page.goto("/");
});

test("check-in runs 5 messages with a counter, then a finish screen", async ({ page }) => {
  await page.getByRole("button", { name: /Start check-in/ }).click();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`Message ${i} of 5`)).toBeVisible({ timeout: 10_000 });
    await answer(page);
    await expect(page.getByText(`Message ${i} of 5`)).toBeVisible();
    await page.getByRole("button", { name: /See (the warning signs|why it was safe)/ }).click();
    const next = page.getByRole("button", { name: i < 5 ? `Next message (${i + 1} of 5) →` : "See how you did →" });
    await next.first().click();
  }
  await page.waitForURL(/\/checkin/, { timeout: 10_000 });
  await expect(page.getByText(/You're done\./)).toBeVisible();
  await expect(page.getByText(/You spotted \d of 5 correctly/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Every day" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Every Monday" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Do another 5" })).toBeVisible();

  await page.getByRole("button", { name: "Back to home" }).click();
  await expect(page.getByRole("button", { name: /Start check-in/ })).toBeVisible();
});

test("check-in explains every message even after the free daily limit", async ({ page }) => {
  await page.evaluate(() => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    localStorage.setItem("scamgym_daily_explains", JSON.stringify({ date: today, count: 3, ids: ["a", "b", "c"] }));
  });
  await page.getByRole("button", { name: /Start check-in/ }).click();
  await answer(page);
  await expect(page.getByText(/used today.s 3 free full explanations/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /See (the warning signs|why it was safe)/ })).toBeVisible();
});

test("free practice after a check-in is endless again (no counter)", async ({ page }) => {
  await page.getByRole("button", { name: /Start check-in/ }).click();
  await expect(page.getByText("Message 1 of 5")).toBeVisible({ timeout: 10_000 });
  await page.goto("/?from=drill");
  await clickNav(page, "Practice");
  await page.waitForURL(/\/drill/);
  await answer(page);
  await expect(page.getByText(/Message \d of 5/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
});

test("opening the finish screen with no check-in goes home", async ({ page }) => {
  await page.goto("/checkin");
  await expect(page).not.toHaveURL(/\/checkin/, { timeout: 8_000 });
});

test("check-in fits a small phone with large text (nothing runs off the side)", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.getByRole("button", { name: /Start check-in/ }).click();
  await expect(page.getByText("Message 1 of 5")).toBeVisible({ timeout: 10_000 });
  await page.addStyleTag({ content: "html { font-size: 27px !important; }" });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await expect.poll(overflow).toBeLessThanOrEqual(0);
  const box = await page.getByRole("group", { name: /Quick check-in, message/ }).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(360);
});

test("Scam of the week from its card ends after one message instead of rolling into practice", async ({ page }) => {
  await page.getByRole("button", { name: /Try this week.s scam/ }).click();
  await expect(page.getByText(/Scam of the week · 1 message/)).toBeVisible({ timeout: 10_000 });
  await answer(page);
  await page.getByRole("button", { name: "See the warning signs" }).click();
  await page.getByRole("button", { name: "Finish →" }).click();
  await page.waitForURL(/\/checkin/, { timeout: 10_000 });
  await expect(page.getByText(/That was this week's scam/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Do a check-in/ })).toBeVisible();
  await page.getByRole("button", { name: "Back to home" }).click();
  await expect(page.getByText(/practiced this week's scam/)).toBeVisible();
});

test("only messages someone actually sees are counted as started", async ({ page }) => {
  await page.getByRole("button", { name: /Start check-in/ }).click();
  await answer(page);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Message 2 of 5")).toBeVisible({ timeout: 10_000 });
  await answer(page);
  const log = await page.evaluate(() => (window as unknown as { __scamgymAnalytics?: { event: string }[] }).__scamgymAnalytics ?? []);
  expect(log.filter((e) => e.event === "drill_started")).toHaveLength(2);
  expect(log.filter((e) => e.event === "drill_completed")).toHaveLength(2);
});
