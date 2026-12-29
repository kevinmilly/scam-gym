// Unit tests for how a Quick check-in picks its 5 messages.
// Run: npm run test:unit
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCheckinDrills, weakTheme, CHECKIN_SIZE } from "../../lib/checkin";
import { dailySet, DAILY_SETS } from "../../lib/dailySet";
import { getDailyChallengeDrill } from "../../lib/dailyChallenge";
import type { Attempt } from "../../lib/types";
import type { Drill } from "../../lib/types";

const raw = JSON.parse(readFileSync(new URL("../../data/drills.json", import.meta.url), "utf8"));
const pool: Drill[] = Array.isArray(raw) ? raw : raw.drills;
const THEME: Record<string, string> = {
  account_verification: "account", bank_fraud_alert: "account", credential_phishing: "account", otp_sim_swap: "account",
  package_delivery: "delivery", delivery_toll: "delivery", crypto_investment: "crypto", crypto_wallet: "crypto",
};
const theme = (d: Drill) => THEME[d.pattern_family] ?? d.pattern_family;

function check(set: Drill[], label: string, allowTwice: string | null = null) {
  assert.equal(set.length, CHECKIN_SIZE, `${label}: size`);
  const legit = set.filter((d) => d.ground_truth === "legit").length;
  assert.ok(legit >= 1 && legit <= 2, `${label}: ${legit} legit`);
  assert.equal(new Set(set.map((d) => d.id)).size, set.length, `${label}: duplicate drill`);
  const counts = new Map<string, number>();
  for (const d of set) counts.set(theme(d), (counts.get(theme(d)) ?? 0) + 1);
  for (const [t, n] of counts) assert.ok(n <= (t === allowTwice ? 2 : 1), `${label}: theme ${t} x${n}`);
}

test("every check-in has 1-2 genuine messages and no repeated theme, scam or genuine (200 runs, no Scam of the week)", () => {
  for (let i = 0; i < 200; i++) {
    const set = buildCheckinDrills(pool, []);
    check(set, `run ${i}`);
    assert.equal(set[0].ground_truth, "scam", `run ${i}: opens on a genuine message`);
  }
});

test("with a scam Scam of the week first, the mix still holds (200 runs)", () => {
  const sotw = pool.find((d) => d.ground_truth === "scam" && d.pattern_family === "government_impersonation")!;
  for (let i = 0; i < 200; i++) {
    const set = buildCheckinDrills(pool, [], sotw);
    assert.equal(set[0].id, sotw.id);
    check(set, `sotw run ${i}`);
  }
});

test("over many check-ins, both 1 and 2 genuine messages occur", () => {
  const counts = new Set<number>();
  for (let i = 0; i < 100; i++) counts.add(buildCheckinDrills(pool, []).filter((d) => d.ground_truth === "legit").length);
  assert.deepEqual([...counts].sort(), [1, 2]);
});

test("a theme someone keeps missing may appear twice; others still never repeat", () => {
  const delivery = pool.filter((d) => theme(d) === "delivery").slice(0, 4);
  const attempts = delivery.map((d, i) => ({ id: `a${i}`, drillId: d.id, isCorrect: i === 0 } as unknown as Attempt));
  assert.equal(weakTheme(pool, attempts), "delivery");
  let sawTwice = false;
  for (let i = 0; i < 200; i++) {
    const set = buildCheckinDrills(pool, attempts);
    check(set, `weak run ${i}`, "delivery");
    if (set.filter((d) => theme(d) === "delivery").length === 2) sawTwice = true;
  }
  assert.ok(sawTwice, "weak theme never got a second message");
});

test("no weak theme without at least 2 misses", () => {
  const d = pool.filter((x) => theme(x) === "delivery").slice(0, 2);
  const attempts = [{ id: "a", drillId: d[0].id, isCorrect: false }, { id: "b", drillId: d[1].id, isCorrect: true }] as unknown as Attempt[];
  assert.equal(weakTheme(pool, attempts), null);
});

const day = (n: number) => new Date(2026, 11, 24 + n, 9);

test("a phone with no saved history gets no repeats across two weeks of days (Rhonda's bug)", () => {
  for (let run = 0; run < 15; run++) {
    const seen = new Set<string>();
    for (let n = 0; n < DAILY_SETS; n++) {
      const set = buildCheckinDrills(pool, [], null, Math.random, day(n));
      check(set, `day ${n}`);
      for (const d of set) { assert.ok(!seen.has(d.id), `day ${n}: ${d.id} came back`); seen.add(d.id); }
    }
  }
});

test("a new person gets an easy scam first and nothing far too hard after it", () => {
  for (let n = 0; n < DAILY_SETS; n++) for (let i = 0; i < 10; i++) {
    const set = buildCheckinDrills(pool, [], null, Math.random, day(n));
    assert.ok(set[0].difficulty <= 1, `day ${n}: opens at difficulty ${set[0].difficulty}`);
    assert.ok(set.every((d) => d.difficulty <= 3), `day ${n}: ${set.map((d) => d.difficulty)}`);
  }
});

test("with saved history, 40 check-ins never repeat a message, even on the same day", () => {
  const attempts: Attempt[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    for (const d of buildCheckinDrills(pool, attempts, null, Math.random, day(Math.floor(i / 8)))) {
      assert.ok(!seen.has(d.id), `check-in ${i}: ${d.id} came back`);
      seen.add(d.id);
      attempts.push({ id: `${i}-${d.id}`, drillId: d.id, isCorrect: Math.random() < 0.8, brierScore: 0.1, timestamp: attempts.length } as unknown as Attempt);
    }
  }
});

test("daily sets don't overlap and together cover every message", () => {
  const all = Array.from({ length: DAILY_SETS }, (_, n) => dailySet(pool, day(n))).flat();
  assert.equal(all.length, pool.length);
  assert.equal(new Set(all.map((d) => d.id)).size, pool.length);
});

test("the Daily Challenge doesn't repeat for 60 days, and isn't the same kind of message day after day", () => {
  const days = Array.from({ length: 60 }, (_, n) => getDailyChallengeDrill(pool, day(n)));
  assert.equal(new Set(days.map((d) => d.id)).size, 60);
  let run = 1, longest = 1;
  for (let i = 1; i < days.length; i++) { run = days[i].channel === days[i - 1].channel ? run + 1 : 1; longest = Math.max(longest, run); }
  assert.ok(longest <= 3, `same channel ${longest} days in a row`);
});
