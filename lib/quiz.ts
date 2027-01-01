import type { Drill } from "./types";

// People leave a few at a time: at 10, about half of those who started never saw their score.
export const QUIZ_SIZE = 5;

// The first few questions decide whether people stay, so they are short texts anyone might get.
const OPENERS = 3;
const OPENER_MAX_CHARS = 200;
const EVERYDAY = new Set([
  "delivery_toll", "package_delivery", "bank_fraud_alert", "account_verification", "marketplace", "payment_reversal",
  "prize_lottery", "subscription_renewal", "otp_sim_swap", "qr_code", "charity_fraud", "government_impersonation",
]);

export function isQuizOpener(d: Drill): boolean {
  return (d.channel === "sms" || d.channel === "dm") && EVERYDAY.has(d.pattern_family) &&
    (d.message?.body?.length ?? Infinity) <= OPENER_MAX_CHARS;
}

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
 * Five single-message drills, the same for everyone on a given day.
 * 2 or 3 are scams, so always answering "scam" doesn't score well, and message types vary.
 * Opens with three short everyday texts, at least one a scam and one genuine.
 */
export function getDailyQuizDrills(allDrills: Drill[], now: Date = new Date()): Drill[] {
  // Threads, comparisons, previews and spot-the-flag drills need their own screens.
  const pool = allDrills.filter(
    (d) => d.difficulty >= 2 && d.difficulty <= 4 && !d.ai_amplified &&
      ((d.drill_type as string | undefined) ?? "standard") === "standard"
  );
  const rand = seededRandom(dayNumber(now) * 7919); // prime multiplier for variety
  const scamCount = rand() < 0.5 ? 2 : 3;
  const perFamily: Record<string, number> = {};

  const pick = (truth: Drill["ground_truth"], count: number, from: Drill[], taken: Drill[]): Drill[] => {
    const selected: Drill[] = [];
    let left = shuffle(from.filter((d) => d.ground_truth === truth && !taken.includes(d)), rand);
    for (let n = 0; n < count && left.length > 0; n++) {
      // Take from the least-used family so far.
      const fewest = Math.min(...left.map((d) => perFamily[d.pattern_family] ?? 0));
      const next = left.find((d) => (perFamily[d.pattern_family] ?? 0) === fewest)!;
      perFamily[next.pattern_family] = fewest + 1;
      selected.push(next);
      left = left.filter((d) => d.id !== next.id);
    }
    return selected;
  };

  const short = pool.filter(isQuizOpener);
  const openerScams = rand() < 0.5 ? 1 : 2;
  const openers = [...pick("scam", openerScams, short, []), ...pick("legit", OPENERS - openerScams, short, [])];
  const openerCount = (truth: Drill["ground_truth"]) => openers.filter((d) => d.ground_truth === truth).length;
  const rest = [
    ...pick("scam", scamCount - openerCount("scam"), pool, openers),
    ...pick("legit", QUIZ_SIZE - scamCount - openerCount("legit"), pool, openers),
  ];
  return [...shuffle(openers, rand), ...shuffle(rest, rand)];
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
