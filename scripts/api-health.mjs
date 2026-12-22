#!/usr/bin/env node
// Live check that scamgym.com still answers the Android app the way it must.
// Sends only harmless requests: preflights, a fake purchase ID, and a restore with no sign-in.
// Writes nothing to the database. Exits 1 if any check fails (GitHub then emails the repo owner).
//
//   node scripts/api-health.mjs                 # checks https://www.scamgym.com
//   node scripts/api-health.mjs https://preview.example.vercel.app

const BASE = (process.argv[2] || "https://www.scamgym.com").replace(/\/$/, "");
const APP_ORIGIN = "https://localhost"; // the Android WebView's origin

const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (e) {
    results.push({ name, ok: false, why: e.message });
  }
}
function expect(cond, why) {
  if (!cond) throw new Error(why);
}
async function timed(url, init = {}) {
  return fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(15000) });
}

const ROUTES = [
  ["/api/verify-play-purchase", "POST"],
  ["/api/verify-purchase", "POST"],
  ["/api/push-token", "POST"],
  ["/api/push-token", "DELETE"],
  ["/api/unlock", "POST"],
];

for (const [path, method] of ROUTES) {
  await check(`App may call ${method} ${path}`, async () => {
    const r = await timed(BASE + path, {
      method: "OPTIONS",
      headers: {
        Origin: APP_ORIGIN,
        "Access-Control-Request-Method": method,
        "Access-Control-Request-Headers": "content-type",
      },
    });
    expect(r.status >= 200 && r.status < 300, `preflight returned ${r.status}`);
    const allow = r.headers.get("access-control-allow-origin");
    expect(allow === APP_ORIGIN || allow === "*", `Allow-Origin is ${allow ?? "missing"}`);
    const methods = (r.headers.get("access-control-allow-methods") || "").toUpperCase();
    expect(methods.includes(method), `Allow-Methods "${methods}" lacks ${method}`);
  });
}

await check("Purchase check answers the app (fake purchase ID → not verified)", async () => {
  const r = await timed(BASE + "/api/verify-play-purchase", {
    method: "POST",
    headers: { Origin: APP_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ appUserID: "health-check-not-a-real-user" }),
  });
  expect(r.headers.get("access-control-allow-origin") === APP_ORIGIN, "response lacks Allow-Origin for the app");
  expect(r.status === 200, `status ${r.status}`);
  const data = await r.json();
  expect(data.verified === false, `expected verified:false, got ${JSON.stringify(data).slice(0, 120)}`);
  expect(!data.token, "returned a token for a fake purchase ID");
});

await check("Website restore refuses a typed email with no Google sign-in", async () => {
  const r = await timed(BASE + "/api/verify-purchase", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "health-check@example.com" }),
  });
  expect(r.status >= 400 && r.status < 500, `status ${r.status} (should refuse)`);
  const data = await r.json().catch(() => ({}));
  expect(!data.token && !data.verified, "granted Pro without sign-in");
});

await check("Scam of the week feed loads for the app", async () => {
  const r = await timed(BASE + "/feed/scam-of-the-week.json", { headers: { Origin: APP_ORIGIN } });
  expect(r.status === 200, `status ${r.status}`);
  const allow = r.headers.get("access-control-allow-origin");
  expect(allow === APP_ORIGIN || allow === "*", `Allow-Origin is ${allow ?? "missing"}`);
  const data = await r.json();
  const entries = Array.isArray(data) ? data : data.entries || data.weeks || [];
  expect(entries.length > 0 || data.current || data.drill, "feed has no entries");
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : `  — ${r.why}`}`);
console.log(`\n${results.length - failed.length}/${results.length} checks passed against ${BASE}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import("node:fs");
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### API health (${BASE})\n\n${results.map((r) => `- ${r.ok ? "✅" : "❌"} ${r.name}${r.ok ? "" : ` — ${r.why}`}`).join("\n")}\n`,
  );
}
process.exit(failed.length ? 1 : 0);
