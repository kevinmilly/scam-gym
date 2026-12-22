// Stage 0 automated sweep. Finds mechanical UI defects across screens, phone
// widths, text sizes and browser engines, plus an every-drill pass.
//
//   node audit/sweep.mjs --run R001                 # screens + drills
//   node audit/sweep.mjs --run R001 --only screens
//   node audit/sweep.mjs --run R001 --only drills --workers 4 --limit 50
//
// Needs a fresh `npm run build:mobile` (serves out/). Writes audit/runs/<run>/sweep/.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilderPkg from "@axe-core/playwright";
import { startServer } from "./serve.mjs";
import { detectIssues, HIGHLIGHT_CSS } from "./checks.mjs";
import {
  REPO, POOL, DRILLS, drillKind, launch, newPhoneContext, watchErrors, clearState, setFlags,
  seedAttempts, prepareForcedDrill, answerCurrentDrill, revealResult, lastAttemptDrillId,
} from "./harness.mjs";

const AxeBuilder = AxeBuilderPkg.default || AxeBuilderPkg;
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const RUN = arg("run", "R000");
const ONLY = arg("only", "all");
const WORKERS = Number(arg("workers", 4));
const LIMIT = Number(arg("limit", 0));
const PORT = Number(arg("port", 4610));
const BASE = `http://localhost:${PORT}`;
const OUT = join(REPO, "audit", "runs", RUN, "sweep");
const SHOTS = join(OUT, "shots");
mkdirSync(SHOTS, { recursive: true });

const CONFIGS = [
  ...[360, 390, 412].flatMap((w) => [100, 130, 200].map((t) => ({ engine: "chromium", width: w, height: w === 360 ? 740 : w === 390 ? 844 : 915, textPct: t }))),
  { engine: "webkit", width: 390, height: 844, textPct: 100 },
  { engine: "webkit", width: 390, height: 844, textPct: 130 },
];
const cfgName = (c) => `${c.engine}-${c.width}-t${c.textPct}`;
const CFG_FILTER = arg("cfg", "");
if (CFG_FILTER) CONFIGS.splice(0, CONFIGS.length, ...CONFIGS.filter((c) => cfgName(c).includes(CFG_FILTER)));
const axeHere = (c) => c.engine === "chromium" && c.width === 390 && (c.textPct === 100 || c.textPct === 200);

// One representative drill per format, for the screen sweep.
const sample = {};
for (const d of POOL) { const k = drillKind(d); if (!sample[k]) sample[k] = d; }
const sampleDrills = Object.values(sample);
const wrongDemo = POOL.find((d) => d.drill_type !== "comparison" && d.channel === "email" && d.ground_truth === "scam" && !d.audio) || POOL[0];
const rightDemo = POOL.find((d) => d.drill_type !== "comparison" && d.channel === "sms" && d.ground_truth === "legit") || POOL[1];

/** Each scenario sets up state, then yields named captures via cap(name). */
const SCENARIOS = [
  { name: "onboarding", run: async (p, cap) => {
    await clearState(p, BASE); await p.goto(BASE + "/"); await p.waitForTimeout(800); await cap("onboarding-fresh");
    const demo = p.getByRole("button", { name: "Scam", exact: true }).first();
    if (await demo.isVisible().catch(() => false)) { await demo.click(); await p.waitForTimeout(400); await cap("onboarding-demo-answered"); }
  } },
  { name: "first-drill", run: async (p, cap) => {
    await clearState(p, BASE); await setFlags(p, { onboarded: true });
    await p.goto(BASE + "/drill/"); await p.getByText(/How (confident|sure) are you\?/i).first().waitFor({ timeout: 15_000 }); await p.waitForTimeout(500);
    await cap("drill-first-ever");
    const id = await p.evaluate(() => null); void id;
    // Answer whatever the engine served, then the first-ever result screen.
    const scam = p.getByRole("button", { name: "Scam", exact: true });
    if (await scam.isVisible().catch(() => false)) await scam.click(); else await p.getByRole("button", { name: /^A Message A/ }).first().click();
    await p.getByRole("button", { name: /^95%/ }).first().click();
    await p.getByRole("button", { name: "Submit", exact: true }).click();
    await p.waitForURL(/\/result/); await p.waitForTimeout(700); await cap("result-first-ever-before-reveal");
    await revealResult(p, { details: false }); await cap("result-first-ever-revealed");
  } },
  { name: "home-and-stats-empty", run: async (p, cap) => {
    await clearState(p, BASE); await setFlags(p, { onboarded: true });
    await p.goto(BASE + "/?from=drill"); await p.waitForTimeout(900); await cap("home-new-user");
    await p.goto(BASE + "/stats/"); await p.waitForTimeout(900); await cap("stats-empty");
  } },
  { name: "returning-user", run: async (p, cap) => {
    await clearState(p, BASE); await setFlags(p, { onboarded: true }); await p.reload(); await p.waitForTimeout(500);
    await seedAttempts(p, POOL.slice(0, 40));
    await p.goto(BASE + "/?from=drill"); await p.waitForTimeout(900); await cap("home-returning");
    await p.goto(BASE + "/stats/"); await p.waitForTimeout(1200); await cap("stats-40-attempts");
    await p.goto(BASE + "/settings/"); await p.waitForTimeout(700); await cap("settings");
    await p.goto(BASE + "/upgrade/"); await p.waitForTimeout(700); await cap("upgrade-free");
    await p.goto(BASE + "/help/"); await p.waitForTimeout(700); await cap("help");
    await p.goto(BASE + "/help/scripts/"); await p.waitForTimeout(700); await cap("help-scripts");
    await p.goto(BASE + "/help/vault/"); await p.waitForTimeout(700); await cap("help-vault");
    await p.goto(BASE + "/quiz/"); await p.waitForTimeout(700); await cap("quiz-start");
    await p.goto(BASE + "/privacy/"); await p.waitForTimeout(500); await cap("privacy");
    await p.goto(BASE + "/delete-account/"); await p.waitForTimeout(500); await cap("delete-account");
  } },
  { name: "pro-user", run: async (p, cap) => {
    await clearState(p, BASE); await setFlags(p, { onboarded: true, premium: true }); await p.reload(); await p.waitForTimeout(500);
    await seedAttempts(p, POOL.slice(0, 40));
    await p.goto(BASE + "/stats/"); await p.waitForTimeout(1200); await cap("stats-pro");
    await p.goto(BASE + "/session/"); await p.waitForTimeout(1200); await cap("session-start-pro");
  } },
  { name: "drill-formats", run: async (p, cap) => {
    await clearState(p, BASE); await setFlags(p, { onboarded: true }); await p.reload(); await p.waitForTimeout(500);
    const seeded = { done: false };
    for (const d of sampleDrills) {
      await prepareForcedDrill(p, BASE, d, { seeded }); await p.waitForTimeout(500);
      await cap(`drill-${drillKind(d)}`, d.id);
      await seedAttempts(p, [d]); // mark it seen again so the next forced drill is served
    }
  } },
  { name: "result-states", run: async (p, cap) => {
    await clearState(p, BASE); await setFlags(p, { onboarded: true }); await p.reload(); await p.waitForTimeout(500);
    const seeded = { done: false };
    await prepareForcedDrill(p, BASE, wrongDemo, { seeded });
    await answerCurrentDrill(p, wrongDemo, { wantCorrect: false, confidence: "95%" });
    await cap("result-wrong-sure-before-reveal", wrongDemo.id);
    await revealResult(p, { details: false }); await cap("result-wrong-sure-revealed", wrongDemo.id);
    await revealResult(p, { details: true }); await cap("result-wrong-sure-details", wrongDemo.id);
    await prepareForcedDrill(p, BASE, rightDemo, { seeded });
    await answerCurrentDrill(p, rightDemo, { wantCorrect: true, confidence: "50%" });
    await cap("result-right-unsure-before-reveal", rightDemo.id);
    await revealResult(p, { details: true }); await cap("result-right-unsure-details", rightDemo.id);
  } },
];

async function inspect(page, { screen, config, drillId, withAxe, shotAlways }) {
  const { issues, truncated } = await page.evaluate(detectIssues);
  let axe = [];
  if (withAxe) {
    try {
      const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      axe = res.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, targets: v.nodes.slice(0, 5).map((n) => n.target.join(" ")), sample: (v.nodes[0]?.failureSummary || "").split("\n").slice(0, 2).join(" ") }));
    } catch (e) { axe = [{ id: "axe-failed", impact: "n/a", help: String(e).slice(0, 120), nodes: 0, targets: [] }]; }
  }
  let shot = null;
  if (issues.some((i) => i.type !== "small-tap-target") || shotAlways) {
    await page.addStyleTag({ content: HIGHLIGHT_CSS });
    shot = `${screen}__${config}${drillId ? "__" + drillId : ""}.png`.replace(/[^\w.-]+/g, "_");
    await page.screenshot({ path: join(SHOTS, shot), fullPage: true });
  }
  await page.evaluate(() => document.querySelectorAll("[data-audit-issue]").forEach((e) => e.removeAttribute("data-audit-issue")));
  return { issues, truncated, axe, shot };
}

async function sweepScreens() {
  const results = [];
  const queue = [...CONFIGS];
  async function worker() {
    for (let c; (c = queue.shift()); ) {
      const browser = await launch(c.engine);
      for (const sc of SCENARIOS) {
        const ctx = await newPhoneContext(browser, c);
        const page = await ctx.newPage();
        const errs = watchErrors(page);
        const cap = async (screen, drillId) => {
          const r = await inspect(page, { screen, config: cfgName(c), drillId, withAxe: axeHere(c), shotAlways: c.width === 390 && c.textPct === 100 && c.engine === "chromium" });
          results.push({ screen, config: cfgName(c), drillId: drillId || null, url: page.url().replace(BASE, ""), errors: errs.take(), ...r });
        };
        try { await sc.run(page, cap); }
        catch (e) { results.push({ screen: `${sc.name} (scenario failed)`, config: cfgName(c), url: page.url().replace(BASE, ""), errors: [`harness: ${String(e.message).split("\n")[0]}`], issues: [], axe: [], shot: null }); }
        await ctx.close();
      }
      await browser.close();
      console.log(`screens: ${cfgName(c)} done`);
    }
  }
  await Promise.all(Array.from({ length: Math.min(WORKERS, CONFIGS.length) }, worker));
  return results;
}

async function sweepDrills() {
  const cfg = { engine: "chromium", width: 360, height: 740, textPct: 130 };
  let targets = POOL.slice();
  if (LIMIT) targets = targets.slice(0, LIMIT);
  const results = [];
  const chunks = Array.from({ length: WORKERS }, (_, i) => targets.filter((_, j) => j % WORKERS === i));
  const browser = await launch("chromium");
  let done = 0;
  await Promise.all(chunks.map(async (chunk, w) => {
    const ctx = await newPhoneContext(browser, cfg);
    const page = await ctx.newPage();
    const errs = watchErrors(page);
    await clearState(page, BASE); await setFlags(page, { onboarded: true, premium: true }); await page.reload(); await page.waitForTimeout(500);
    const seeded = { done: false };
    for (const [i, d] of chunk.entries()) {
      const rec = { drillId: d.id, kind: drillKind(d), steps: [] };
      try {
        await prepareForcedDrill(page, BASE, d, { seeded });
        await page.waitForTimeout(300);
        rec.steps.push({ step: "drill", ...(await inspect(page, { screen: "drill", config: cfgName(cfg), drillId: d.id })), errors: errs.take() });
        const wantCorrect = (i + w) % 2 === 1;
        await answerCurrentDrill(page, d, { wantCorrect, confidence: wantCorrect ? "70%" : "95%" });
        const served = await lastAttemptDrillId(page);
        if (served !== d.id) rec.harnessNote = `engine served ${served} instead of ${d.id}`;
        rec.steps.push({ step: "result-before-reveal", ...(await inspect(page, { screen: "result-before", config: cfgName(cfg), drillId: d.id })), errors: errs.take() });
        await revealResult(page, { details: true });
        rec.steps.push({ step: "result-details", ...(await inspect(page, { screen: "result-details", config: cfgName(cfg), drillId: d.id })), errors: errs.take() });
      } catch (e) {
        rec.harnessError = String(e.message).split("\n")[0];
        await page.screenshot({ path: join(SHOTS, `harness-fail__${d.id}.png`.replace(/[^\w.-]+/g, "_")), fullPage: true }).catch(() => {});
        rec.harnessShot = `harness-fail__${d.id}.png`.replace(/[^\w.-]+/g, "_");
      }
      results.push(rec);
      if (++done % 50 === 0) console.log(`drills: ${done}/${targets.length}`);
    }
    await ctx.close();
  }));
  await browser.close();
  return { cfg: cfgName(cfg), results };
}

function writeReport(screens, drills) {
  const L = [];
  L.push(`# Stage 0 sweep · ${RUN}`, "", `Build: static export in \`out/\` (1.0.11 bundle). Generated ${new Date().toISOString()}.`, "");
  L.push("Automated findings are leads, not verdicts: each needs a human or role reviewer to confirm. Pink outlines in screenshots mark flagged elements.", "");
  if (screens) {
    L.push("## Screen sweep", "", `Configurations: ${CONFIGS.map(cfgName).join(", ")}. Text sizes emulate Android font scaling by scaling the root font size.`, "");
    const groups = new Map();
    for (const r of screens) for (const it of r.issues) {
      const key = `${r.screen}|${it.type}|${it.text.slice(0, 40)}`;
      const g = groups.get(key) || { screen: r.screen, type: it.type, text: it.text, detail: it.detail, selector: it.selector, configs: [], shot: null };
      g.configs.push(r.config); if (!g.shot && r.shot) g.shot = r.shot; groups.set(key, g);
    }
    const byType = {};
    for (const g of groups.values()) (byType[g.type] ||= []).push(g);
    const order = ["page-sideways-scroll", "text-off-screen", "text-outside-card", "text-clipped", "text-overlap", "hidden-under-bottom-bar", "broken-image", "broken-media", "blank-screen", "small-tap-target"];
    L.push("### Layout findings", "");
    if (!groups.size) L.push("None.", "");
    for (const t of order.concat(Object.keys(byType).filter((k) => !order.includes(k)))) {
      const gs = byType[t]; if (!gs) continue;
      L.push(`#### ${t} (${gs.length})`, "");
      for (const g of gs.sort((a, b) => new Set(b.configs).size - new Set(a.configs).size).slice(0, 60)) {
        L.push(`- **${g.screen}** · "${g.text}" · ${g.detail} · in ${new Set(g.configs).size}/${CONFIGS.length} configs (${[...new Set(g.configs)].slice(0, 6).join(", ")}${new Set(g.configs).size > 6 ? "…" : ""})${g.shot ? ` · shot \`shots/${g.shot}\`` : ""}`);
      }
      if (gs.length > 60) L.push(`- …${gs.length - 60} more in issues.json`);
      L.push("");
    }
    L.push("### Accessibility rules (axe-core, chromium 390px at 100% and 200% text)", "");
    const ax = new Map();
    for (const r of screens) for (const v of r.axe || []) {
      const g = ax.get(v.id) || { ...v, screens: new Set() }; g.screens.add(`${r.screen} (${r.config.split("-").pop()})`); ax.set(v.id, g);
    }
    if (!ax.size) L.push("No violations.", "");
    for (const g of [...ax.values()].sort((a, b) => ["critical", "serious", "moderate", "minor"].indexOf(a.impact) - ["critical", "serious", "moderate", "minor"].indexOf(b.impact))) {
      L.push(`- **${g.id}** (${g.impact}): ${g.help}. Screens: ${[...g.screens].slice(0, 8).join(", ")}${g.screens.size > 8 ? "…" : ""}. Example target: \`${g.targets[0] || ""}\`. ${g.sample}`);
    }
    L.push("", "### Errors and failed scenarios", "");
    const errs = new Map();
    for (const r of screens) for (const e of r.errors || []) { const g = errs.get(e) || new Set(); g.add(`${r.screen}@${r.config}`); errs.set(e, g); }
    if (!errs.size) L.push("None.", "");
    for (const [e, where] of errs) L.push(`- ${e} · ${[...where].slice(0, 5).join(", ")}${where.size > 5 ? ` (+${where.size - 5})` : ""}`);
    L.push("", "### Reference screenshots", "", "Every screen at chromium-390-t100 is saved in `shots/` even without findings, for role reviewers.", "");
  }
  if (drills) {
    const withIssues = drills.results.filter((r) => r.steps.some((s) => s.issues.length) || r.harnessError || r.harnessNote);
    L.push("## Every-drill sweep", "", `Config: ${drills.cfg}. Each drill: practice screen, result before reveal, result with warning signs and details open. ${drills.results.length} drills checked, ${withIssues.length} with findings or harness problems.`, "");
    const typeCount = {};
    for (const r of drills.results) for (const s of r.steps) for (const it of s.issues) typeCount[it.type] = (typeCount[it.type] || 0) + 1;
    L.push(`Counts by type: ${Object.entries(typeCount).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}.`, "");
    // Separate drill-specific problems from template-wide ones (same text/selector on most drills).
    const sig = new Map();
    for (const r of drills.results) for (const s of r.steps) for (const it of s.issues) { const k = `${s.step}|${it.type}|${it.selector}`; sig.set(k, (sig.get(k) || 0) + 1); }
    const templ = [...sig.entries()].filter(([, n]) => n >= Math.max(10, drills.results.length * 0.2));
    if (templ.length) { L.push("### Template-wide (appears on many drills)", ""); for (const [k, n] of templ) L.push(`- ${k.replace(/\|/g, " · ")} · ${n} drills`); L.push(""); }
    const templSet = new Set(templ.map(([k]) => k));
    L.push("### Drill-specific findings", "");
    let n = 0;
    for (const r of withIssues) {
      const own = r.steps.flatMap((s) => s.issues.filter((it) => !templSet.has(`${s.step}|${it.type}|${it.selector}`)).map((it) => ({ ...it, step: s.step, shot: s.shot })));
      if (!own.length && !r.harnessError && !r.harnessNote) continue;
      n++;
      L.push(`- **${r.drillId}** (${r.kind})${r.harnessError ? ` · harness error: ${r.harnessError} (shot \`shots/${r.harnessShot}\`)` : ""}${r.harnessNote ? ` · ${r.harnessNote}` : ""}`);
      for (const it of own.slice(0, 4)) L.push(`  - ${it.step}: ${it.type} · "${it.text}" · ${it.detail}${it.shot ? ` · \`shots/${it.shot}\`` : ""}`);
    }
    if (!n) L.push("None beyond template-wide items.");
    L.push("");
  }
  writeFileSync(join(OUT, "report.md"), L.join("\n"));
}

const server = await startServer(PORT);
console.log(`serving out/ at ${BASE}; ${POOL.length} servable drills of ${DRILLS.length}`);
const t0 = Date.now();
let screens = null, drills = null;
if (ONLY === "all" || ONLY === "screens") screens = await sweepScreens();
if (ONLY === "all" || ONLY === "drills") drills = await sweepDrills();
writeFileSync(join(OUT, "issues.json"), JSON.stringify({ run: RUN, configs: CONFIGS.map(cfgName), screens, drills }, null, 1));
writeReport(screens, drills);
server.close();
console.log(`done in ${Math.round((Date.now() - t0) / 1000)}s → ${join(OUT, "report.md")}`);
