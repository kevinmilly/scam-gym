import type { Drill } from "./types";

const QUIZ_SIZE = 10;

/** Seeded pseudo-random — same seed gives same sequence. */
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

/** Local calendar day as a number, so the quiz changes at midnight and is the same for everyone that day. */
function dayNumber(now: Date): number {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
}

/** Fisher-Yates. sort(() => rand() - 0.5) gives different orders in different browsers. */
function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Ten single-message drills, the same for everyone on a given day.
 * 4-6 are scams, so always answering "scam" doesn't score well, and message types vary.
 */
export function getDailyQuizDrills(allDrills: Drill[], now: Date = new Date()): Drill[] {
  // Threads, comparisons, previews and spot-the-flag drills need their own screens.
  const pool = allDrills.filter(
    (d) => d.difficulty >= 2 && d.difficulty <= 4 && !d.ai_amplified &&
      ((d.drill_type as string | undefined) ?? "standard") === "standard"
  );
  const rand = seededRandom(dayNumber(now) * 7919); // prime multiplier for variety
  const scamCount = 4 + Math.min(2, Math.floor(rand() * 3));
  const perFamily: Record<string, number> = {};
  const selected: Drill[] = [];

  for (const [truth, count] of [["scam", scamCount], ["legit", QUIZ_SIZE - scamCount]] as const) {
    let left = shuffle(pool.filter((d) => d.ground_truth === truth), rand);
    for (let n = 0; n < count && left.length > 0; n++) {
      // Take from the least-used family so far.
      const fewest = Math.min(...left.map((d) => perFamily[d.pattern_family] ?? 0));
      const pick = left.find((d) => (perFamily[d.pattern_family] ?? 0) === fewest)!;
      perFamily[pick.pattern_family] = fewest + 1;
      selected.push(pick);
      left = left.filter((d) => d.id !== pick.id);
    }
  }
  return shuffle(selected, rand);
}

export type QuizTier = {
  description: string;
  color: string;
};

/** Describes the score only. We have no data on how players compare, so never claim a rank. */
export function getScoreTier(score: number, total: number): QuizTier {
  const pct = score / total;
  if (pct >= 0.9) return { description: "Expert Scam Spotter", color: "var(--success)" };
  if (pct >= 0.8) return { description: "Sharp Eye", color: "var(--success)" };
  if (pct >= 0.7) return { description: "Getting Sharp", color: "var(--info)" };
  if (pct >= 0.5) return { description: "Building Awareness", color: "var(--warning)" };
  return { description: "Room to Grow", color: "var(--danger)" };
}
