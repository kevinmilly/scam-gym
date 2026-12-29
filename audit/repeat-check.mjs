// Replays "phone forgot everything" check-ins on several days, and takes phone-size pictures.
// Usage (dev server on :3000): node audit/repeat-check.mjs <output folder>
import { chromium } from "playwright";
const out = process.argv[2];
const URL0 = "http://localhost:3000/";
const b = await chromium.launch();
async function open(opts = {}, day) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...opts });
  const page = await ctx.newPage();
  if (day) await page.clock.setFixedTime(new Date(day));
  await page.addInitScript(() => localStorage.setItem("scamgym_onboarded", "1"));
  await page.goto(URL0);
  return { ctx, page };
}
const start = async (p) => { await p.getByRole("button", { name: /Start check-in/ }).click(); await p.waitForURL(/drill/); };
const days = ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-05"];
const sets = await Promise.all(days.map(async (d) => {
  const { ctx, page } = await open({}, d + "T09:00:00");
  await start(page);
  const s = await page.evaluate(() => JSON.parse(sessionStorage.getItem("scamgym_checkin")).drills.map((x) => x.id));
  await ctx.close();
  return s;
}));
sets.forEach((s, i) => console.log(days[i], s.join(", ")));
const all = sets.flat();
console.log("messages", all.length, "different", new Set(all).size);

async function pictures(name, opts, big) {
  const { ctx, page } = await open(opts);
  const grow = async () => { if (big) await page.addStyleTag({ content: "html{font-size:24px!important}" }); };
  const shot = async (n, full = false) => {
    await page.waitForTimeout(900);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(name, n, "sideways overflow:", over);
    await page.screenshot({ path: `${out}/${name}-${n}.png`, fullPage: full });
  };
  await grow(); await page.getByRole("button", { name: /Try this week/ }).waitFor(); await shot("1-home", true);
  await page.getByRole("button", { name: /Try this week/ }).click();
  await page.getByText(/1 message/).first().waitFor(); await shot("2-message");
  await page.getByRole("button", { name: "Scam", exact: true }).click();
  await page.getByRole("button", { name: /^70%/ }).click();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.waitForURL(/result/);
  await page.getByRole("button", { name: "See the warning signs" }).click(); await shot("3-result");
  await page.getByRole("button", { name: "Finish →" }).click();
  await page.waitForURL(/checkin/); await shot("4-finish", true);
  await ctx.close();
}
await Promise.all([pictures("phone", {}, false), pictures("small-large-text", { viewport: { width: 360, height: 640 } }, true)]);
await b.close();
