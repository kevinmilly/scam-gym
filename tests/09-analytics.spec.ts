/**
 * Analytics firing rules (see docs/ANALYTICS.md).
 * Under Playwright (navigator.webdriver) the wrapper never initialises PostHog and
 * instead records every track() call in window.__scamgymAnalytics. These tests verify
 * OUR firing rules and payload hygiene — not PostHog delivery, which needs a device.
 */
import { test, expect, type Page } from "@playwright/test";
import { clearAllStorage, setOnboarded } from "./helpers";

// Local helper: the shared completeDrill() targets older emoji button labels.
async function completeDrill(page: Page) {
  const scam = page.getByRole("button", { name: "Scam", exact: true });
  if (await scam.isVisible().catch(() => false)) await scam.click();
  else await page.getByRole("button", { name: /^A Message A/ }).click(); // comparison drill
  await page.getByRole("button", { name: /^70%/ }).click();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.waitForURL(/\/result/, { timeout: 10_000 });
}
const drillReady = (page: Page) => expect(page.getByText("Scam or legit?").first()).toBeVisible();

type Logged = { event: string; properties: Record<string, unknown> };

async function events(page: Page): Promise<Logged[]> {
  return page.evaluate(() => (window as unknown as { __scamgymAnalytics?: Logged[] }).__scamgymAnalytics ?? []);
}
const named = (log: Logged[], name: string) => log.filter((e) => e.event === name);

const posthogRequests: string[] = [];

test.beforeEach(async ({ page }) => {
  posthogRequests.length = 0;
  page.on("request", (r) => { if (/posthog\.com/.test(r.url())) posthogRequests.push(r.url()); });
  await page.goto("/");
  await clearAllStorage(page);
  await page.evaluate(() => localStorage.removeItem("scamgym_first_practice_at"));
  await setOnboarded(page);
  await page.goto("/drill"); // returning users now land on Home
  await page.waitForURL(/\/drill/, { timeout: 8_000 });
  await drillReady(page);
});

test("cold launch fires one app_opened and one drill_started with a practice_id", async ({ page }) => {
  const log = await events(page);
  const opened = named(log, "app_opened");
  expect(opened).toHaveLength(1);
  expect(opened[0].properties.trigger).toBe("cold_start");

  const started = named(log, "drill_started");
  expect(started).toHaveLength(1);
  expect(started[0].properties.practice_id).toEqual(expect.any(String));
  expect(started[0].properties.scenario_id).toEqual(expect.any(String));
  expect(started[0].properties.mode).toBe("single");
  expect(started[0].properties.local_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test("completion carries the same practice_id; first_practice_completed fires once", async ({ page }) => {
  const startedId = named(await events(page), "drill_started")[0].properties.practice_id;
  await completeDrill(page);

  let log = await events(page);
  const completed = named(log, "drill_completed");
  expect(completed).toHaveLength(1);
  expect(completed[0].properties.practice_id).toBe(startedId);
  expect(named(log, "first_practice_completed")).toHaveLength(1);

  // Second practice: new practice_id, no second activation event.
  await page.goto("/drill");
  await drillReady(page);
  await completeDrill(page);
  log = await events(page); // new page context after goto: only the 2nd practice is in the log
  const second = named(log, "drill_completed");
  expect(second).toHaveLength(1);
  expect(second[0].properties.practice_id).not.toBe(startedId);
  expect(named(log, "first_practice_completed")).toHaveLength(0);
});

test("background and resume fire app_backgrounded then app_opened(resume)", async ({ page }) => {
  await page.evaluate(() => {
    const set = (v: string) => {
      Object.defineProperty(document, "visibilityState", { value: v, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    set("hidden");
    set("visible");
  });
  const log = await events(page);
  expect(named(log, "app_backgrounded")).toHaveLength(1);
  const resumes = named(log, "app_opened").filter((e) => e.properties.trigger === "resume");
  expect(resumes).toHaveLength(1);
  expect(resumes[0].properties.background_sec).toEqual(expect.any(Number));
});

test("pilot code: valid code is stored and tracked, invalid is rejected", async ({ page }) => {
  await page.goto("/settings");
  await page.waitForLoadState("networkidle"); // let hydration finish so the mount effect can't overwrite the fill
  const input = page.getByLabel(/Pilot tester code/);
  await input.fill("bad code!");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/letters, numbers or dashes/)).toBeVisible();

  await input.fill("p03");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved: P03")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("scamgym_pilot_code"))).toBe("P03");
  const set = named(await events(page), "pilot_code_set");
  expect(set.at(-1)?.properties.pilot_code).toBe("P03");
});

test("no sensitive keys in any payload and no requests to PostHog under automation", async ({ page }) => {
  await completeDrill(page);
  const log = await events(page);
  const forbidden = /^(email|name|message|text|body|phone|password)$/i;
  for (const e of log) {
    for (const key of Object.keys(e.properties)) expect(key).not.toMatch(forbidden);
  }
  expect(posthogRequests).toHaveLength(0);
});

test("session mode: session_id on events; reload does not re-fire slot 0 start", async ({ page }) => {
  // Client-side premium check only inspects token shape; a test-shaped token avoids the session gate.
  await page.evaluate(() => localStorage.setItem("scamgym_premium_token", `${btoa("premium:cs_test")}.sig`));
  await page.goto("/session");
  await expect(page.getByText(/1\/10/).first()).toBeVisible({ timeout: 8_000 });
  let log = await events(page);
  const sessionStarted = named(log, "session_started");
  expect(sessionStarted).toHaveLength(1);
  const sessionId = sessionStarted[0].properties.session_id;
  const slot0 = named(log, "drill_started").filter((e) => e.properties.mode === "session");
  expect(slot0).toHaveLength(1);
  expect(slot0[0].properties.session_id).toBe(sessionId);
  expect(slot0[0].properties.practice_id).toBe(`${sessionId}:0`);

  await page.reload();
  await expect(page.getByText(/1\/10/).first()).toBeVisible({ timeout: 8_000 });
  log = await events(page);
  expect(named(log, "session_started")).toHaveLength(0);
  expect(named(log, "drill_started").filter((e) => e.properties.mode === "session")).toHaveLength(0);
});

test("reaching the daily explanation limit fires explanation_limit_hit once per round", async ({ page }) => {
  // Pretend 3 free explanations were already used today.
  await page.evaluate(() => {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    localStorage.setItem("scamgym_daily_explains", JSON.stringify({ date: today, count: 3, ids: ["a", "b", "c"] }));
  });
  await completeDrill(page);
  await expect(page.getByText(/used today.s 3 free full explanations/)).toBeVisible();
  await expect.poll(async () => named(await events(page), "explanation_limit_hit").length).toBe(1);
  const hit = named(await events(page), "explanation_limit_hit")[0];
  expect(hit.properties.limit).toBe(3);
  expect(hit.properties.drillId).toEqual(expect.any(String));
});

test("under the limit, explanation_limit_hit does not fire", async ({ page }) => {
  await completeDrill(page);
  await expect(page.getByText(/Loading result/)).toHaveCount(0);
  expect(named(await events(page), "explanation_limit_hit")).toHaveLength(0);
});
