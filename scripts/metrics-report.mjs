#!/usr/bin/env node
/**
 * Plain-English usage report from PostHog. Read-only: it only runs queries.
 *
 *   npm run metrics            # last 14 days
 *   npm run metrics -- 30      # last 30 days
 *
 * Needs in .env.local (never commit it):
 *   POSTHOG_PERSONAL_API_KEY=phx_...   PostHog → Settings → Personal API keys, scope "Query: Read" only
 *   POSTHOG_PROJECT_ID=12345           optional; defaults to your current project
 *
 * Internal traffic (is_internal / dev builds) is excluded, as in docs/ANALYTICS.md.
 */
import { readFileSync, existsSync } from "node:fs";

const days = Math.max(1, Math.min(365, parseInt(process.argv[2] ?? "14", 10) || 14));

function loadEnv() {
  const env = { ...process.env };
  if (existsSync(".env.local")) {
    for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
}

const env = loadEnv();
const KEY = env.POSTHOG_PERSONAL_API_KEY;
const PROJECT = env.POSTHOG_PROJECT_ID || "@current";
// The app sends to the ingest host (us.i.posthog.com); queries go to the app host.
const HOST = (env.POSTHOG_API_HOST || (env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com").replace("://us.i.", "://us.").replace("://eu.i.", "://eu."));

if (!KEY) {
  console.error("Missing POSTHOG_PERSONAL_API_KEY in .env.local (PostHog → Settings → Personal API keys, scope Query: Read).");
  process.exit(2);
}

async function hogql(query) {
  const res = await fetch(`${HOST}/api/projects/${PROJECT}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 300);
    throw new Error(`PostHog query failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return data.results.map((row) => Object.fromEntries(data.columns.map((c, i) => [c, row[i]])));
}

const WHERE = `
  timestamp >= now() - INTERVAL ${days} DAY
  AND coalesce(toString(properties.is_internal), 'false') != 'true'
  AND coalesce(toString(properties.build_env), '') != 'development'`;

// Device-local day when the app sent one, else the UTC day.
const DAY = `toDate(coalesce(nullIf(toString(properties.local_date), ''), toString(toDate(timestamp))))`;

const people = await hogql(`
  SELECT
    toString(person_id) AS id,
    any(toString(properties.app_platform)) AS platform,
    countIf(event = 'drill_completed') AS done,
    uniqIf(${DAY}, event = 'drill_completed') AS practice_days,
    toString(minIf(${DAY}, event = 'drill_completed')) AS first_done,
    toString(max(${DAY})) AS last_day,
    countIf(event = 'upgrade_prompt_shown') > 0 AS saw_gate,
    countIf(event = 'explanation_limit_hit') > 0 AS hit_explain_limit,
    countIf(event = 'upgrade_screen_viewed' OR (event = '$pageview' AND toString(properties.$pathname) LIKE '/upgrade%')) > 0 AS saw_upgrade,
    countIf(event = 'purchase_started') > 0 AS started_buy,
    countIf(event = 'purchase_success') > 0 AS bought,
    countIf(event = 'scam_of_week_started') > 0 AS sotw,
    countIf(event = 'checkin_started') > 0 AS checkin_started,
    countIf(event = 'checkin_completed') > 0 AS checkin_done,
    uniqIf(${DAY}, event = 'checkin_completed') AS checkin_days,
    countIf(event = 'checkin_calendar_added') > 0 AS calendar_added,
    countIf(event = 'panic_mode_used') > 0 AS help_now,
    argMaxIf(toString(properties.$pathname), timestamp, event = '$pageview') AS last_page,
    countIf(event = 'app_opened' OR event = 'drill_started' OR (event = '$pageview' AND NOT match(toString(properties.$pathname), '^/(privacy|delete-account|terms)'))) > 0 AS used_app,
    countIf(toString(properties.app_platform) = 'web' AND coalesce(toString(properties.$browser), '') = '') = count() AS no_browser
  FROM events
  WHERE ${WHERE}
  GROUP BY person_id
  LIMIT 10000`);

// Quiz steps per person, with the first labeled link (utm) that brought them.
const quizPeople = await hogql(`
  SELECT
    toString(person_id) AS id,
    argMinIf(concat(toString(properties.utm_source), ' / ', coalesce(toString(properties.utm_campaign), '-')), timestamp, coalesce(toString(properties.utm_source), '') != '') AS link,
    countIf(event = 'quiz_viewed' OR event = 'quiz_started' OR (event = '$pageview' AND toString(properties.$pathname) LIKE '/quiz%')) > 0 AS opened,
    countIf((event = 'quiz_started' AND toString(properties.trigger) = 'button') OR event = 'quiz_answered') > 0 AS started,
    uniqIf(toString(properties.questionIndex), event = 'quiz_answered') AS answered,
    countIf(event = 'quiz_completed') > 0 AS finished,
    countIf(event = 'quiz_shared') > 0 AS shared
  FROM events
  WHERE ${WHERE}
  GROUP BY person_id
  LIMIT 10000`);

const daily = await hogql(`
  SELECT toString(toDate(timestamp)) AS d, uniq(person_id) AS people, countIf(event = 'drill_completed') AS rounds
  FROM events
  WHERE ${WHERE}
  GROUP BY d ORDER BY d
  LIMIT 400`);

// ── Numbers ───────────────────────────────────────────────────────
const truthy = (v) => v === true || v === 1 || v === "true";
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "–");
const count = (f) => people.filter(f).length;

// Not counted as people:
// - only loaded the privacy / delete-account / terms pages: mostly Play reviewers and crawlers following store links
// - web visits with no browser recorded: bots, link previews and headless checkers
const allPeople = people.splice(0, people.length);
const legalOnly = allPeople.filter((p) => !truthy(p.used_app)).length;
const bots = allPeople.filter((p) => truthy(p.used_app) && truthy(p.no_browser)).length;
people.push(...allPeople.filter((p) => truthy(p.used_app) && !truthy(p.no_browser)));
const visitors = people.length;
const activated = people.filter((p) => p.done > 0);
const five = count((p) => p.done >= 5);
const ten = count((p) => p.done >= 10);
const returned = activated.filter((p) => p.last_day > p.first_done).length;
const practicedAgain = activated.filter((p) => p.practice_days > 1).length;
const today = new Date().toISOString().slice(0, 10);
const eligible7 = activated.filter((p) => (Date.parse(today) - Date.parse(p.first_done)) / 864e5 >= 8);
const returned7 = eligible7.filter((p) => p.last_day > p.first_done).length;

const byPlatform = {};
for (const p of people) {
  const k = p.platform || "unknown";
  byPlatform[k] ??= { visitors: 0, activated: 0 };
  byPlatform[k].visitors++;
  if (p.done > 0) byPlatform[k].activated++;
}

const quitters = people.filter((p) => p.done === 0 && p.last_page);
const quitPages = {};
for (const p of quitters) quitPages[p.last_page] = (quitPages[p.last_page] ?? 0) + 1;
const topQuit = Object.entries(quitPages).sort((a, b) => b[1] - a[1]).slice(0, 4);

const maxRounds = Math.max(1, ...daily.map((r) => r.rounds));
const bar = (n) => "█".repeat(Math.round((12 * n) / maxRounds)) || (n ? "▏" : "");

// ── Report ────────────────────────────────────────────────────────
const L = [];
L.push(`Scam Gym — last ${days} days (to ${today}), internal traffic excluded`);
L.push(`Not counted: ${bots} bot / link-preview visits, and ${legalOnly} that only opened the privacy or delete-account pages (store reviewers).`);
L.push(`Note: Android numbers on release days include Google's own test devices, which open and tap through every new version.`);
L.push("");
L.push("GETTING STARTED");
L.push(`  People who opened it ........ ${visitors}  (${Object.entries(byPlatform).map(([k, v]) => `${k} ${v.visitors}`).join(", ")})`);
L.push(`  Finished 1+ round ........... ${activated.length}  ${pct(activated.length, visitors)}`);
L.push(`  Finished 5+ rounds .......... ${five}  ${pct(five, visitors)}`);
L.push(`  Finished 10+ rounds ......... ${ten}  ${pct(ten, visitors)}`);
L.push("");
L.push("COMING BACK (of people who finished a round)");
L.push(`  Came back on a later day .... ${returned} of ${activated.length}  ${pct(returned, activated.length)}`);
L.push(`  Practiced on 2+ days ........ ${practicedAgain} of ${activated.length}  ${pct(practicedAgain, activated.length)}`);
L.push(`  Back within 7 days .......... ${eligible7.length ? `${returned7} of ${eligible7.length}  ${pct(returned7, eligible7.length)}` : "nobody old enough to judge yet (needs 8 days)"}`);
L.push("");
L.push("QUICK CHECK-IN (from 1.0.17 / web 2026-12-23)");
L.push(`  Started one ................. ${count((p) => truthy(p.checkin_started))}`);
L.push(`  Finished one ................ ${count((p) => truthy(p.checkin_done))}  ${pct(count((p) => truthy(p.checkin_done)), count((p) => truthy(p.checkin_started)))} of starters`);
L.push(`  Finished on 2+ days ......... ${count((p) => p.checkin_days > 1)}`);
L.push(`  Added the calendar reminder . ${count((p) => truthy(p.calendar_added))}`);
L.push("");
const real = new Map(people.map((p) => [p.id, p]));
const quiz = quizPeople.filter((q) => real.has(q.id));
const quizRow = (rows) => {
  const n = (f) => rows.filter(f).length;
  const opened = n((q) => truthy(q.opened)), started = n((q) => truthy(q.started)), finished = n((q) => truthy(q.finished));
  return { opened, started, half: n((q) => q.answered >= 5), finished, shared: n((q) => truthy(q.shared)) };
};
const q = quizRow(quiz);
L.push("SCAM IQ QUIZ");
L.push(`  Opened it ................... ${q.opened}`);
L.push(`  Started ..................... ${q.started}  ${pct(q.started, q.opened)} of openers`);
L.push(`  Got through 5+ questions .... ${q.half}  ${pct(q.half, q.started)} of starters`);
L.push(`  Finished .................... ${q.finished}  ${pct(q.finished, q.opened)} of openers`);
L.push(`  Shared their score .......... ${q.shared}`);
L.push("");
L.push("WHERE PEOPLE CAME FROM (labeled links only)");
const links = {};
for (const r of quiz) if (r.link) (links[r.link] ??= []).push(r);
for (const [link, rows] of Object.entries(links).sort((a, b) => b[1].length - a[1].length)) {
  const r = quizRow(rows);
  const rounds = rows.filter((x) => real.get(x.id).done > 0).length;
  L.push(`  ${link}: ${rows.length} people → quiz opened ${r.opened}, started ${r.started}, finished ${r.finished} (${pct(r.finished, r.opened)}); also finished a practice round: ${rounds}`);
}
if (!Object.keys(links).length) L.push("  Nobody yet.");
L.push("");
L.push("PRO");
L.push(`  Hit the 3-a-day explanation limit  ${count((p) => truthy(p.hit_explain_limit))}  (recorded from 1.0.16 / web 2026-12-23)`);
L.push(`  Saw another Pro lock ........ ${count((p) => truthy(p.saw_gate))}`);
L.push(`  Opened the upgrade page ..... ${count((p) => truthy(p.saw_upgrade))}`);
L.push(`  Tapped buy .................. ${count((p) => truthy(p.started_buy))}`);
L.push(`  Bought ...................... ${count((p) => truthy(p.bought))}  (Android purchases recorded from 1.0.16)`);
L.push("");
L.push("OTHER");
L.push(`  Tried Scam of the week ...... ${count((p) => truthy(p.sotw))}`);
L.push(`  Used Get help now ........... ${count((p) => truthy(p.help_now))}`);
if (topQuit.length) {
  L.push(`  Last page for people who never finished a round:`);
  for (const [page, n] of topQuit) L.push(`    ${page}  ×${n}`);
}
L.push("");
L.push("DAY BY DAY (rounds finished)");
for (const r of daily) L.push(`  ${r.d}  ${String(r.people).padStart(3)} people  ${String(r.rounds).padStart(4)} rounds  ${bar(r.rounds)}`);
if (!daily.length) L.push("  (no activity)");

console.log(L.join("\n"));
