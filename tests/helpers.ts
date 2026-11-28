import type { Page } from "@playwright/test";

/** Clear all scamgym localStorage keys and IndexedDB */
export async function clearAllStorage(page: Page) {
  await page.evaluate(async () => {
    // Clear all scamgym localStorage keys
    Object.keys(localStorage)
      .filter((k) => k.startsWith("scamgym_"))
      .forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
    // Clear IndexedDB
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase("ScamGymDB");
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });
}

/** Set user as onboarded with a given context (bypasses welcome screen) */
export async function setOnboarded(page: Page, context: string = "personal") {
  await page.evaluate((ctx) => {
    localStorage.setItem("scamgym_onboarded", "1");
    localStorage.setItem("scamgym_context", ctx);
  }, context);
}

/**
 * Unlock premium in localStorage. The client only checks the token's shape
 * (base64 "premium:cs_…" + "." + signature); the server verifies real purchases.
 */
export async function setPremium(page: Page) {
  await page.evaluate(() => {
    localStorage.setItem("scamgym_premium_token", `${btoa("premium:cs_test")}.sig`);
  });
}

/**
 * Answer the drill on screen and land on /result.
 * Standard drills: pick the verdict. Comparison drills ("which one is the scam?"):
 * pick Message A when verdict is "scam", B otherwise.
 */
export async function answerDrill(
  page: Page,
  verdict: "scam" | "legit" = "scam",
  confidence = "70%"
) {
  const verdictBtn = page.getByRole("button", { name: verdict === "scam" ? "Scam" : "Legit", exact: true });
  const comparisonBtn = page.getByRole("button", { name: verdict === "scam" ? /^A Message A/ : /^B Message B/ });
  await verdictBtn.or(comparisonBtn).first().waitFor({ timeout: 8_000 });
  if (await verdictBtn.isVisible()) await verdictBtn.click();
  else await comparisonBtn.click();
  // A selected confidence button's name gains a caption ("50% Just guessing"), so match the prefix.
  await page.getByRole("button", { name: new RegExp(`^${confidence}`) }).click();
}

/** Complete one drill and land on result page */
export async function completeDrill(
  page: Page,
  verdict: "scam" | "legit" = "scam",
  confidence = "70%"
) {
  await answerDrill(page, verdict, confidence);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.waitForURL(/\/result/, { timeout: 10_000 });
}

/** Click Skip through all optional help wizard steps until they stop appearing */
export async function skipOptionalSteps(page: Page) {
  const btn = page.getByRole("button", { name: /Skip/i });
  while (await btn.isVisible({ timeout: 800 }).catch(() => false)) {
    await btn.click();
  }
}

/** Complete all 10 drills in a session (always picks Scam + 50%) */
export async function completeSession(page: Page) {
  for (let i = 1; i <= 10; i++) {
    const submit = page.getByRole("button", { name: `Submit (${i}/10)` });
    await submit.waitFor({ timeout: 8_000 });
    await page.getByRole("button", { name: "Scam", exact: true }).click();
    await page.getByRole("button", { name: "50%", exact: true }).click();
    await submit.click();
  }
  await page.getByText("Session Complete").waitFor({ timeout: 8_000 });
}

/**
 * Click a bottom-nav link. Under `next dev`, the Next.js dev-tools badge overlaps the
 * bottom-left nav item on phone viewports and swallows real pointer clicks, so this
 * dispatches the click on the link element itself. (The badge doesn't exist in builds.)
 */
export async function clickNav(page: Page, name: "Home" | "Practice" | "Stats" | "Settings") {
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name }).dispatchEvent("click");
}
