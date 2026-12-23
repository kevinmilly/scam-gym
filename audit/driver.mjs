// Live driver for blind first-use walkthroughs. A phone-sized browser with a
// fresh install state, controlled over HTTP one screen at a time. It exposes
// only what a person would see (a screenshot plus the visible controls) and
// logs every action to trace.jsonl in --out.
//
//   node audit/driver.mjs --port 4701 --serve 4801 --out <folder> [--text 200] [--width 412 --height 915] [--returning]
//   --returning starts as someone who has finished onboarding before (no practice history).
//
//   GET  /screen            -> current screen (screenshot saved as S01.png, S02.png…)
//   POST /act {"action":"tap","control":3}
//        {"action":"scroll","direction":"down"|"up"}
//        {"action":"back"} | {"action":"wait"} | {"action":"stop","reason":"…"}
import http from "node:http";
import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { startServer } from "./serve.mjs";
import { launch, newPhoneContext } from "./harness.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const PORT = Number(arg("port", 4701));
const SERVE = Number(arg("serve", PORT + 100));
const OUT = resolve(arg("out", `audit/runs/driver-${PORT}`));
const TEXT = Number(arg("text", 100));
const W = Number(arg("width", 412)), H = Number(arg("height", 915));
const RETURNING = process.argv.includes("--returning");
mkdirSync(OUT, { recursive: true });

const server = await startServer(SERVE);
const BASE = `http://localhost:${SERVE}`;
const browser = await launch("chromium");
const ctx = await newPhoneContext(browser, { width: W, height: H, textPct: TEXT, scale: 2 });
const page = await ctx.newPage();
if (RETURNING) {
  // Set once before the first load; later reloads keep whatever the app itself stored.
  await page.goto(BASE + "/legal").catch(() => {});
  await page.evaluate(() => localStorage.setItem("scamgym_onboarded", "1"));
}
await page.goto(BASE + "/");
await page.waitForTimeout(1200);

let n = 0, step = 0, current = null, stopped = false;
writeFileSync(join(OUT, "README.txt"), `Driver trace. Phone ${W}x${H}, text ${TEXT}%, ${RETURNING ? "returning user (onboarded, no history)" : "fresh install"}, network outside the app blocked.\nScreens are numbered in the order they were shown.\n`);

async function snapshot() {
  await page.waitForTimeout(700);
  const controls = await page.evaluate(() => {
    const vh = window.innerHeight, vw = window.innerWidth;
    const out = [];
    const els = document.querySelectorAll("button, a[href], [role=button], input:not([type=hidden]), select, textarea, summary, audio[controls]");
    for (const el of els) {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 3 || r.height < 3 || r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw) continue;
      const x = Math.min(Math.max(r.left + r.width / 2, 1), vw - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), vh - 1);
      const top = document.elementFromPoint(x, y);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) continue; // covered by something else
      const label = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || el.getAttribute("placeholder") || el.value || "").trim().replace(/\s+/g, " ").slice(0, 80);
      out.push({ label: label || "(unlabeled control)", kind: el.tagName === "A" ? "link" : el.tagName === "INPUT" ? `input:${el.type}` : el.tagName.toLowerCase(), x, y, top: r.top });
    }
    out.sort((a, b) => a.top - b.top || a.x - b.x);
    const scroller = [...document.querySelectorAll("*")].some((e) => { const st = getComputedStyle(e); return /(auto|scroll)/.test(st.overflowY) && e.scrollHeight > e.clientHeight + 20 && e.scrollTop + e.clientHeight < e.scrollHeight - 10; });
    const moreBelow = scroller || window.scrollY + vh < document.documentElement.scrollHeight - 10;
    const moreAbove = window.scrollY > 10 || [...document.querySelectorAll("*")].some((e) => e.scrollTop > 10);
    return { controls: out, moreBelow, moreAbove };
  });
  n += 1;
  const id = `S${String(n).padStart(2, "0")}`;
  const file = join(OUT, `${id}.png`);
  await page.screenshot({ path: file });
  current = { screen: id, file, ...controls, controls: controls.controls.map((c, i) => ({ control: i + 1, label: c.label, kind: c.kind, _x: c.x, _y: c.y })) };
  return publicView();
}
const publicView = () => ({
  screen: current.screen,
  screenshot: current.file,
  visible_controls: current.controls.map(({ control, label, kind }) => ({ control, label, kind })),
  more_content_below: current.moreBelow,
  more_content_above: current.moreAbove,
  stopped,
});

async function act(body) {
  if (stopped) return { error: "walkthrough already stopped", ...publicView() };
  const before = current?.screen;
  let label = null;
  if (body.action === "tap") {
    const c = current?.controls.find((x) => x.control === Number(body.control));
    if (!c) return { error: `no control ${body.control} on ${before}`, ...publicView() };
    label = c.label;
    await page.mouse.click(c._x, c._y);
  } else if (body.action === "scroll") {
    await page.mouse.move(W / 2, H / 2);
    await page.mouse.wheel(0, (body.direction === "up" ? -1 : 1) * H * 0.7);
  } else if (body.action === "back") {
    await page.goBack().catch(() => {});
  } else if (body.action === "wait") {
    await page.waitForTimeout(2000);
  } else if (body.action === "stop") {
    stopped = true;
    appendFileSync(join(OUT, "trace.jsonl"), JSON.stringify({ step: ++step, screen: before, action: "stop", reason: body.reason || null, at: new Date().toISOString() }) + "\n");
    return publicView();
  } else {
    return { error: `unknown action ${body.action}`, ...publicView() };
  }
  const view = await snapshot();
  appendFileSync(join(OUT, "trace.jsonl"), JSON.stringify({ step: ++step, screen: before, action: body.action, control: body.control ?? null, label, direction: body.direction ?? null, note: body.note ?? null, next_screen: view.screen, at: new Date().toISOString() }) + "\n");
  return view;
}

http.createServer(async (req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    try {
      let out;
      if (req.method === "GET" && req.url.startsWith("/screen")) out = current ? publicView() : await snapshot();
      else if (req.method === "POST" && req.url.startsWith("/act")) out = await act(JSON.parse(body || "{}"));
      else if (req.url.startsWith("/shutdown")) { res.end("{}"); await browser.close(); server.close(); process.exit(0); }
      else out = { error: "use GET /screen or POST /act" };
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(out, null, 1));
    } catch (e) {
      res.writeHead(500); res.end(JSON.stringify({ error: String(e.message || e) }));
    }
  });
}).listen(PORT, () => console.log(`driver ready on http://localhost:${PORT} (app on ${BASE}, text ${TEXT}%, out ${OUT})`));
