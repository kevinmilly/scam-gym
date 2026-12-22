// Shared helpers for the sweep and the driver: browser contexts that match a
// phone, text-size emulation, state seeding and drill forcing.
import { chromium, webkit } from "playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO = join(fileURLToPath(new URL(".", import.meta.url)), "..");
export const DRILLS = JSON.parse(readFileSync(join(REPO, "data", "drills.json"), "utf8"));
const byId = new Map(DRILLS.map((d) => [d.id, d]));

/** Drills the engine can serve directly (mirrors buildPool in lib/DrillContext.tsx). */
export const POOL = DRILLS.filter((d) => {
  if (d.comparison_role === "legit") return false;
  if (d.drill_type === "comparison") return Boolean(d.paired_drill_id && byId.get(d.paired_drill_id));
  return true;
});

export function drillKind(d) {
  if (d.ad) return "ad";
  if (d.article) return "article";
  if (d.audio) return d.drill_type === "comparison" ? "comparison-call" : "call";
  return `${d.drill_type || "standard"}-${d.channel}`;
}

/** Comparison drills put the scam in slot A when the id's char-code sum is even (app/drill/page.tsx). */
export function comparisonScamSlot(d) {
  const sum = d.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return sum % 2 === 0 ? "A" : "B";
}

export async function launch(engine = "chromium") {
  return (engine === "webkit" ? webkit : chromium).launch();
}

/** A phone-shaped context with external network blocked (no analytics, auth or payments leave the machine). */
export async function newPhoneContext(browser, { width = 390, height = 844, textPct = 100, scale = 1.5, engine = "chromium" } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    isMobile: engine !== "firefox",
    hasTouch: true,
    serviceWorkers: "block",
    reducedMotion: "reduce",
    userAgent: engine === "webkit"
      ? "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
      : "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36",
  });
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:") return route.continue();
    return route.abort("blockedbyclient");
  });
  if (textPct !== 100) {
    // Approximates Android "Font size" / browser text zoom by scaling the root font size.
    await ctx.addInitScript((k) => {
      const apply = () => {
        const el = document.documentElement;
        if (el.dataset.auditTextScale) return;
        const base = parseFloat(getComputedStyle(el).fontSize) || 16;
        el.style.setProperty("font-size", `${base * k}px`, "important");
        el.dataset.auditTextScale = String(k);
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply);
      else apply();
    }, textPct / 100);
  }
  return ctx;
}

/** Console errors and failed local requests, minus noise from the blocked network. */
export function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message.split("\n")[0]}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (/ERR_BLOCKED_BY_CLIENT|blockedbyclient|net::ERR_FAILED|vibrate|posthog|firebase|googleapis|Failed to load resource: the server responded with a status of 4\d\d \(\)$/i.test(t)) return;
    errors.push(`console: ${t.slice(0, 200)}`);
  });
  page.on("response", (r) => {
    const u = new URL(r.url());
    if ((u.hostname === "localhost" || u.hostname === "127.0.0.1") && r.status() >= 400 && !u.pathname.includes("__next")) errors.push(`http ${r.status()}: ${u.pathname}`);
  });
  return {
    take() { return errors.splice(0); },
  };
}

export async function clearState(page, base) {
  await page.goto(base + "/privacy/");
  await page.evaluate(async () => {
    Object.keys(localStorage).filter((k) => k.startsWith("scamgym_")).forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
    await new Promise((ok) => { const r = indexedDB.deleteDatabase("ScamGymDB"); r.onsuccess = r.onerror = r.onblocked = () => ok(); });
  });
}

export async function setFlags(page, { onboarded = false, premium = false, extra = {} } = {}) {
  await page.evaluate(({ onboarded, premium, extra }) => {
    if (onboarded) { localStorage.setItem("scamgym_onboarded", "1"); localStorage.setItem("scamgym_context", "personal"); }
    if (premium) localStorage.setItem("scamgym_premium_token", `${btoa("premium:cs_audit")}.sig`);
    localStorage.removeItem("scamgym_daily_explains");
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  }, { onboarded, premium, extra });
}

function fakeAttempt(d, i, n) {
  const correct = i % 3 !== 0;
  return {
    id: `audit-seed-${d.id}`, drillId: d.id, timestamp: Date.now() - (n - i) * 90_000,
    userVerdict: correct ? d.ground_truth : d.ground_truth === "scam" ? "legit" : "scam",
    confidence: [50, 60, 70, 85, 95][i % 5], selectedRedFlagIds: [], isCorrect: correct,
    brierScore: correct ? 0.09 : 0.49, redFlagRecall: 0.5, syncedAt: null, drill_type: d.drill_type || "standard",
  };
}

/** Write attempts straight into the app's IndexedDB (Dexie "ScamGymDB", store "attempts"). Page must already have loaded the app once. */
export async function seedAttempts(page, drills) {
  const rows = drills.map((d, i) => fakeAttempt(d, i, drills.length));
  await page.waitForFunction(() => new Promise((ok) => {
    const r = indexedDB.open("ScamGymDB");
    r.onsuccess = () => { const ok2 = r.result.objectStoreNames.contains("attempts"); r.result.close(); ok(ok2); };
    r.onerror = () => ok(false);
  }), null, { timeout: 10_000 });
  await page.evaluate((rows) => new Promise((ok, bad) => {
    const r = indexedDB.open("ScamGymDB");
    r.onsuccess = () => {
      const tx = r.result.transaction("attempts", "readwrite");
      const st = tx.objectStore("attempts");
      for (const row of rows) st.put(row);
      tx.oncomplete = () => { r.result.close(); ok(); };
      tx.onerror = () => bad(tx.error);
    };
  }), rows);
}

export async function deleteAttemptsFor(page, drillId) {
  await page.evaluate((id) => new Promise((ok) => {
    const r = indexedDB.open("ScamGymDB");
    r.onsuccess = () => {
      const tx = r.result.transaction("attempts", "readwrite");
      const idx = tx.objectStore("attempts").index("drillId");
      const cur = idx.openCursor(IDBKeyRange.only(id));
      cur.onsuccess = () => { const c = cur.result; if (c) { c.delete(); c.continue(); } };
      tx.oncomplete = () => { r.result.close(); ok(); };
    };
  }), drillId);
}

export async function lastAttemptDrillId(page) {
  return page.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open("ScamGymDB");
    r.onsuccess = () => {
      const cur = r.result.transaction("attempts").objectStore("attempts").index("timestamp").openCursor(null, "prev");
      cur.onsuccess = () => { ok(cur.result ? cur.result.value.drillId : null); r.result.close(); };
    };
  }));
}

/**
 * Put the app in a state where /drill serves `target` next: every other pool drill
 * counts as attempted, so the engine's "unseen" pool is just the target.
 */
export async function prepareForcedDrill(page, base, target, { seeded }) {
  if (!seeded.done) {
    await seedAttempts(page, POOL);
    seeded.done = true;
  }
  await deleteAttemptsFor(page, target.id);
  await page.evaluate(() => localStorage.removeItem("scamgym_daily_explains"));
  await page.goto(base + "/drill/");
  await page.getByText(/How (confident|sure) are you\?/i).first().waitFor({ timeout: 15_000 });
}

/** Answer the drill on screen. wantCorrect decides the verdict from ground truth. */
export async function answerCurrentDrill(page, d, { wantCorrect = true, confidence = "70%" } = {}) {
  if (d.drill_type === "comparison") {
    const scam = comparisonScamSlot(d);
    const slot = wantCorrect ? scam : scam === "A" ? "B" : "A";
    await page.getByRole("button", { name: new RegExp(`^${slot} Message ${slot}`) }).first().click();
  } else {
    const truth = d.ground_truth === "scam" ? "Scam" : "Legit";
    const pick = wantCorrect ? truth : truth === "Scam" ? "Legit" : "Scam";
    await page.getByRole("button", { name: pick, exact: true }).click();
  }
  await page.getByRole("button", { name: new RegExp(`^${confidence.replace("%", "%")}`) }).first().click();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.waitForURL(/\/result/, { timeout: 15_000 });
  await page.waitForTimeout(600);
}

export async function revealResult(page, { details = true } = {}) {
  const btn = page.getByRole("button", { name: /See the warning signs|See why it was safe/ }).first();
  if (await btn.isVisible({ timeout: 3_000 }).catch(() => false)) { await btn.click(); await page.waitForTimeout(400); }
  if (details) {
    const more = page.getByRole("button", { name: /More details/ }).first();
    if (await more.isVisible({ timeout: 2_000 }).catch(() => false)) { await more.click(); await page.waitForTimeout(300); }
  }
}
