import type { Attempt, Drill } from "./types";
import { isSingleMessageDrill } from "./drillMessage";
import { selectNextDrill } from "./drillEngine";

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

/** Pick the set: this week's scam first (if given and not done yet), then single-message drills. */
export function buildCheckinDrills(pool: Drill[], attempts: Attempt[], sotwDrill?: Drill | null): Drill[] {
  const picks: Drill[] = [];
  const used = new Set<string>();
  if (sotwDrill) {
    picks.push(sotwDrill);
    used.add(sotwDrill.id);
  }
  // Single-message drills only: quick to read on a phone, and no comparison pairs to juggle.
  const singles = pool.filter((d) => isSingleMessageDrill(d) && d.comparison_role !== "legit");
  while (picks.length < CHECKIN_SIZE) {
    const available = singles.filter((d) => !used.has(d.id));
    if (available.length === 0) break;
    const pick = selectNextDrill(available, attempts);
    if (used.has(pick.id)) break;
    picks.push(pick);
    used.add(pick.id);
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
