import { test, expect } from "@playwright/test";

test("a friend opening the quiz link can finish it and sees no made-up ranking", async ({ page }) => {
  await page.goto("/quiz?utm_source=text&utm_campaign=friends");
  await expect(page.getByText("10 realistic messages")).toBeVisible();
  type Logged = { event: string; properties: Record<string, unknown> };
  const log = (name: string) => page.evaluate((n) =>
    ((window as unknown as { __scamgymAnalytics?: Logged[] }).__scamgymAnalytics ?? []).filter((e) => e.event === n).map((e) => e.properties), name);
  expect((await log("quiz_viewed")).length).toBeGreaterThan(0);
  expect(await log("quiz_started"), "opening the page is not starting the quiz").toHaveLength(0);
  const start = await page.getByRole("button", { name: /Start Quiz/ }).boundingBox();
  const nav = await page.getByRole("navigation").last().boundingBox();
  expect(start!.y + start!.height, "Start button is behind the menu").toBeLessThanOrEqual(nav!.y);
  await page.getByRole("button", { name: /Start Quiz/ }).click();
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`${i} / 10`, { exact: true })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `question ${i} scrolls sideways`).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Scam", exact: true }).click();
    await page.getByRole("button", { name: i === 10 ? /See my score/ : /^Next/ }).click();
  }
  await expect(page.getByRole("button", { name: "Share result" })).toBeVisible();
  await expect(page.getByText(/^[4-6]\/10$/)).toBeInViewport();
  const text = await page.locator("body").innerText();
  expect(text).toMatch(/[4-6]\/10/);
  expect(text).not.toMatch(/top \d+%|bottom \d+%|sharper than most|most people/i);
  expect(await log("quiz_started")).toMatchObject([{ trigger: "button" }]);
  expect(await log("quiz_answered")).toHaveLength(10);
  const shown = Number(text.match(/(\d+)\/10/)![1]);
  expect(await log("quiz_completed")).toMatchObject([{ score: shown, total: 10 }]);
  await page.screenshot({ path: "test-results/quiz-result.png" });
});
