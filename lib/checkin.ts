import type { Attempt, Drill } from "./types";
import { isSingleMessageDrill } from "./drillMessage";
import { getCurrentTier, selectNextDrill } from "./drillEngine";
import { dailySet } from "./dailySet";

/**
 * Quick check-in: a short, finite set of messages (CHECKIN_SIZE) with full explanations
 * and a clear finish screen. It replaces "practice forever" as the main thing on Home,
 * so people know how long it takes and get a natural stopping point.
 *
 * State lives in sessionStorage. Drills are stored whole because the Scam of the week
 * drill comes from the feed and isn't in the bundled drill list.
 */

export const CHECKIN_SIZE = 5;
const KEY = "scamgym_checkin";

export type CheckinResult = { attemptId: string; drillId: string; isCorrect: boolean };

export type CheckinState = {
  id: string;
  drills: Drill[];
  index: number; // the message being played now (0-based)
  results: CheckinResult[];
  startedAt: number;
  sotwDrillId?: string;
};

/** Scam of the week played from its own card: a one-message set, so it ends instead of rolling into practice. */
export function isSotwOnly(s: CheckinState | null): boolean {
  return !!s && s.drills.length === 1 && !!s.sotwDrillId;
}

// Families that read alike on a phone ("your bank account…", "your package…"). A check-in
// uses each theme once, so two near-identical texts don't repeat.
const THEME: Record<string, string> = {
  account_verification: "account", bank_fraud_alert: "account", credential_phishing: "account", otp_sim_swap: "account",
  package_delivery: "delivery", delivery_toll: "delivery",
  crypto_investment: "crypto", crypto_wallet: "crypto",
};
const themeOf = (d: Drill) => THEME[d.pattern_family] ?? d.pattern_family;

/**
 * The one theme someone needs more practice on, if any: at least 2 misses and under 60%
 * correct across their last 30 answers. That theme may appear twice in a check-in.
 */
export function weakTheme(pool: Drill[], attempts: Attempt[]): string | null {
  const byId = new Map(pool.map((d) => [d.id, d]));
  const tally = new Map<string, { n: number; wrong: number }>();
  for (const a of attempts.slice(-30)) {
    const d = byId.get(a.drillId);
    if (!d) continue;
    const t = tally.get(themeOf(d)) ?? { n: 0, wrong: 0 };
    t.n++;
    if (!a.isCorrect) t.wrong++;
    tally.set(themeOf(d), t);
  }
  let worst: string | null = null, worstRate = 0.4;
  for (const [theme, t] of tally) {
    const rate = t.wrong / t.n;
    if (t.wrong >= 2 && rate > worstRate) { worst = theme; worstRate = rate; }
  }
  return worst;
}

/**
 * Pick the set: this week's scam first (if given and not done yet), then single-message drills.
 * Each check-in has 1–2 genuine messages so "Scam" is never automatically right, placed at
 * random positions after the first. No theme repeats, except the person's weak theme, which
 * may appear twice for extra practice.
 *
 * Messages come from today's set first (see dailySet), and never repeat until everything has
 * been seen. The daily set keeps days different even if the phone lost its history.
 *
 * Now and then the only messages left in today's set are too hard for the person. Then the
 * whole set is drawn again, rather than borrowing from another day, which would bring repeats.
 */
export function buildCheckinDrills(
  pool: Drill[], attempts: Attempt[], sotwDrill?: Drill | null, rng: () => number = Math.random,
  now: Date = new Date(),
): Drill[] {
  // Single-message drills only: quick to read on a phone, and no comparison pairs to juggle.
  const singles = pool.filter((d) => isSingleMessageDrill(d) && !d.comparison_role);
  const today = new Set(dailySet(singles, now).map((d) => d.id));
  const limit = getCurrentTier(attempts).maxDifficulty + 1; // one step up is an allowed stretch
  // The first message is chosen on purpose (easy opener or this week's scam), so it isn't judged.
  const tooHard = (set: Drill[]) => set.slice(1).reduce((sum, d) => sum + Math.max(0, d.difficulty - limit), 0);

  let best = drawSet(singles, today, pool, attempts, sotwDrill, rng);
  for (let i = 1; i < MAX_DRAWS && tooHard(best) > 0; i++) {
    const next = drawSet(singles, today, pool, attempts, sotwDrill, rng);
    if (tooHard(next) < tooHard(best)) best = next;
  }
  return best;
}

const MAX_DRAWS = 20;

function drawSet(
  singles: Drill[], today: Set<string>, pool: Drill[], attempts: Attempt[], sotwDrill: Drill | null | undefined,
  rng: () => number,
): Drill[] {
  const picks: Drill[] = [];
  const used = new Set<string>();
  const themeCount = new Map<string, number>();
  const weak = weakTheme(pool, attempts);
  const themeFull = (d: Drill) => (themeCount.get(themeOf(d)) ?? 0) >= (themeOf(d) === weak ? 2 : 1);
  const remember = (d: Drill) => {
    picks.push(d);
    used.add(d.id);
    themeCount.set(themeOf(d), (themeCount.get(themeOf(d)) ?? 0) + 1);
  };
  if (sotwDrill) remember(sotwDrill);

  // Answer type for each remaining slot: 1 or 2 legit, the rest scams, in random order.
  const slots = CHECKIN_SIZE - picks.length;
  const wantLegit = Math.min(slots, (rng() < 0.5 ? 1 : 2) - (sotwDrill?.ground_truth === "legit" ? 1 : 0));
  const plan: Drill["ground_truth"][] = Array.from({ length: slots }, (_, i) => (i < wantLegit ? "legit" : "scam"));
  for (let i = plan.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [plan[i], plan[j]] = [plan[j], plan[i]];
  }
  // Without a Scam of the week, don't open on a genuine message: lead with a scam.
  if (!sotwDrill && plan[0] === "legit") {
    const k = plan.indexOf("scam");
    if (k > 0) [plan[0], plan[k]] = [plan[k], plan[0]];
  }

  const seen = new Set(attempts.map((a) => a.drillId));
  for (const truth of plan) {
    const ofType = singles.filter((d) => d.ground_truth === truth && !used.has(d.id));
    const unseen = ofType.filter((d) => !seen.has(d.id));
    const unseenFresh = unseen.filter((d) => !themeFull(d));
    // Best option first; each step only loosens the rules when nothing is left.
    const choices = [
      // A weak theme draws on every unseen message, so extra practice isn't limited to today's set.
      unseenFresh.filter((d) => today.has(d.id) || (weak !== null && themeOf(d) === weak)),
      unseenFresh,
      unseen,
      ofType.filter((d) => !themeFull(d)),
      ofType,
    ].find((c) => c.length > 0);
    if (!choices) continue;
    // Only the opening message gets the "easy first win" pick.
    remember(selectNextDrill(choices, attempts, undefined, picks.length === 0));
  }
  return picks;
}

export function startCheckin(drills: Drill[], id: string, sotwDrillId?: string): CheckinState {
  const state: CheckinState = { id, drills, index: 0, results: [], startedAt: Date.now(), sotwDrillId };
  saveCheckin(state);
  return state;
}

export function getCheckin(): CheckinState | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as CheckinState;
    return Array.isArray(s?.drills) && typeof s.index === "number" ? s : null;
  } catch {
    return null;
  }
}

function saveCheckin(state: CheckinState) {
  try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full: fine */ }
}

export function clearCheckin() {
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}

/** The check-in this drill belongs to, if it's the message being played right now. */
export function checkinFor(drillId: string | undefined): CheckinState | null {
  const s = getCheckin();
  if (!s || !drillId) return null;
  return s.drills[s.index]?.id === drillId ? s : null;
}

/** True while this attempt's round is part of a check-in (before or after it was recorded). */
export function isCheckinAttempt(drillId: string | undefined, attemptId: string | undefined): boolean {
  const s = getCheckin();
  if (!s || !drillId) return false;
  if (attemptId && s.results.some((r) => r.attemptId === attemptId)) return true;
  return s.drills[s.index]?.id === drillId;
}

/** Record an answer once (reloading the result page must not count it twice). */
export function recordCheckinResult(result: CheckinResult): CheckinState | null {
  const s = getCheckin();
  if (!s) return null;
  if (s.results.some((r) => r.attemptId === result.attemptId)) return s;
  if (s.drills[s.index]?.id !== result.drillId) return s;
  const next = { ...s, results: [...s.results, result] };
  saveCheckin(next);
  return next;
}

/** Move to the next message. Returns it, or null when the check-in is finished. */
export function advanceCheckin(): Drill | null {
  const s = getCheckin();
  if (!s) return null;
  const index = s.index + 1;
  if (index >= s.drills.length) return null;
  saveCheckin({ ...s, index });
  return s.drills[index];
}

export function isCheckinFinished(s: CheckinState | null): boolean {
  return !!s && s.results.length >= s.drills.length;
}

/** One thing to remember: the safe move from a scam they missed, else from the first scam. */
export function checkinTakeaway(s: CheckinState): string | null {
  const byId = new Map(s.drills.map((d) => [d.id, d]));
  const missedScam = s.results.map((r) => (!r.isCorrect ? byId.get(r.drillId) : undefined)).find((d) => d?.ground_truth === "scam");
  const anyScam = s.drills.find((d) => d.ground_truth === "scam");
  const pick = missedScam ?? anyScam ?? s.drills[0];
  return pick?.explanation?.safe_move ?? null;
}

// ── Calendar reminder ─────────────────────────────────────────────

const CAL_TITLE = "Scam Gym quick check-in (3 min)";
const CAL_DETAILS = "5 practice messages to keep your scam radar sharp: https://www.scamgym.com";

export type CalendarCadence = "daily" | "weekly";

/** Daily: tomorrow at 10am. Weekly: the coming Monday at 10am. */
function firstReminder(cadence: CalendarCadence, now = new Date()): Date {
  const d = new Date(now);
  d.setHours(10, 0, 0, 0);
  const add = cadence === "daily" ? 1 : (8 - d.getDay()) % 7 || 7;
  d.setDate(d.getDate() + add);
  return d;
}

const RRULE: Record<CalendarCadence, string> = {
  daily: "RRULE:FREQ=DAILY",
  weekly: "RRULE:FREQ=WEEKLY;BYDAY=MO",
};

const pad = (n: number) => String(n).padStart(2, "0");
const localStamp = (d: Date) =>
  `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

/** Google Calendar link for a repeating 10am event (used on Android, where file downloads are awkward). */
export function googleCalendarUrl(cadence: CalendarCadence = "weekly", now = new Date()): string {
  const start = firstReminder(cadence, now);
  const end = new Date(start.getTime() + 10 * 60 * 1000);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: CAL_TITLE,
    details: CAL_DETAILS,
    dates: `${localStamp(start)}/${localStamp(end)}`,
    recur: RRULE[cadence],
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** A repeating .ics event (opens in Apple Calendar, Outlook and Google on the web). Floating local time. */
export function calendarIcs(cadence: CalendarCadence = "weekly", now = new Date()): string {
  const start = firstReminder(cadence, now);
  const end = new Date(start.getTime() + 10 * 60 * 1000);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Scam Gym//Check-in//EN",
    "BEGIN:VEVENT",
    `UID:checkin-${cadence}-${start.getTime()}@scamgym.com`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${localStamp(start)}`,
    `DTEND:${localStamp(end)}`,
    RRULE[cadence],
    `SUMMARY:${CAL_TITLE}`,
    `DESCRIPTION:${CAL_DETAILS}`,
    "BEGIN:VALARM",
    "TRIGGER:PT0M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${CAL_TITLE}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
