import type { Drill } from "./types";

/**
 * Splits drills into daily sets, so a check-in offers different messages each day even when
 * the phone has forgotten what the person already saw (Private tabs, cleared browser data).
 * Sets don't overlap: with no saved history, nothing comes back for DAILY_SETS days.
 */
export const DAILY_SETS = 14;

/** Local calendar day as a number: changes at the person's own midnight. */
export function dayNumber(now: Date = new Date()): number {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
}

/** Stable, well-mixed number for an ID, so order doesn't follow the drill file (which groups look-alikes). */
function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Fixed mixed-up order: the same for everyone, unrelated to the file order. */
export function mixedOrder(drills: Drill[]): Drill[] {
  return [...drills].sort((a, b) => hashId(a.id) - hashId(b.id) || a.id.localeCompare(b.id));
}

/** Mixed-up order with each channel (email, text, call…) spread evenly, so one kind doesn't come up for days in a row. */
export function spreadByChannel(drills: Drill[]): Drill[] {
  const groups = new Map<string, Drill[]>();
  for (const d of mixedOrder(drills)) groups.set(d.channel, [...(groups.get(d.channel) ?? []), d]);
  return [...groups.values()]
    .flatMap((g) => g.map((d, i) => ({ d, at: (i + 0.5) / g.length })))
    .sort((a, b) => a.at - b.at || a.d.id.localeCompare(b.d.id))
    .map((x) => x.d);
}

/** Today's share of the drills. Each set gets a similar mix of scam/genuine, difficulty and topic. */
export function dailySet(drills: Drill[], now: Date = new Date()): Drill[] {
  const today = dayNumber(now) % DAILY_SETS;
  return mixedOrder(drills)
    .sort((a, b) =>
      a.ground_truth.localeCompare(b.ground_truth) ||
      a.difficulty - b.difficulty ||
      a.pattern_family.localeCompare(b.pattern_family))
    .filter((_, i) => i % DAILY_SETS === today);
}
