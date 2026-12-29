import type { Drill } from "./types";
import { localDateStr } from "./localDate";
import { dayNumber, spreadByChannel } from "./dailySet";

const CHALLENGE_KEY = "scamgym_daily_challenge";

type ChallengeData = {
  date: string; // YYYY-MM-DD
  drillId: string;
  completed: boolean;
};

function today(): string {
  return localDateStr();
}

// Home redraws often (it shows a countdown), so today's pick is worked out once.
let cached: { day: number; from: Drill[]; drill: Drill } | null = null;

/** Today's challenge drill, the same for everyone. Works through every drill before any comes back. */
export function getDailyChallengeDrill(allDrills: Drill[], now: Date = new Date()): Drill {
  const day = dayNumber(now);
  if (cached?.day === day && cached.from === allDrills) return cached.drill;
  // Only drills that can be served on their own (the "legit" half of a comparison pair can't).
  const pool = allDrills.filter((d) => d.comparison_role !== "legit");
  const drill = spreadByChannel(pool)[day % pool.length];
  cached = { day, from: allDrills, drill };
  return drill;
}

/** Load the persisted challenge state for today. Returns null if no data or stale date. */
export function getDailyChallengeState(): ChallengeData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CHALLENGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as ChallengeData;
    if (data.date !== today()) return null;
    return data;
  } catch {
    return null;
  }
}

/** Mark today's challenge as completed. */
export function completeDailyChallenge(drillId: string): void {
  if (typeof window === "undefined") return;
  const data: ChallengeData = { date: today(), drillId, completed: true };
  localStorage.setItem(CHALLENGE_KEY, JSON.stringify(data));
}

/** How many seconds until midnight (when the next challenge unlocks). */
export function secondsUntilMidnight(): number {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return Math.floor((midnight.getTime() - now.getTime()) / 1000);
}

/** Format seconds as "Hh Mm" countdown string. */
export function formatCountdown(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
