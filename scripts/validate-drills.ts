#!/usr/bin/env tsx
/**
 * Drill validator — run with: npx tsx scripts/validate-drills.ts
 * Checks all drills in data/drills.json for schema integrity.
 */

import * as fs from "fs";
import * as path from "path";

// Kept in line with the Drill type in lib/types.ts (context is optional there).
const REQUIRED_FIELDS = [
  "id", "channel", "pattern_family", "difficulty",
  "ground_truth", "ai_amplified",
  "message", "red_flags", "correct_red_flag_ids", "explanation", "tags",
];
// from_name is `string | null` in the type (SMS short codes have no display name).
const REQUIRED_MESSAGE_FIELDS = ["from_handle", "body"];
const REQUIRED_EXPLANATION_FIELDS = ["short", "tells", "safe_move", "consequence", "behavioral_reinforcement"];
const VALID_CHANNELS = ["sms", "email", "dm", "phone"];
const VALID_VERDICTS = ["scam", "legit"];
const VALID_DIFFICULTIES = [1, 2, 3, 4, 5];
const VALID_CONTEXTS = ["personal", "small_business", "job_seeker", "family_safety"];
const VALID_DRILL_TYPES = ["standard", "spot_flag", "preview", "thread", "comparison"];
// Legacy shapes the app cannot render; scripts/migrate-drill-formats.ts converts them.
const LEGACY_FIELDS = ["messages", "scam_label"];

/** Must match the A/B slot logic in app/drill/page.tsx (comparisonPair). */
function scamSlotForId(id: string): "A" | "B" {
  const sum = id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return sum % 2 === 0 ? "A" : "B";
}
const MAX_BODY_LENGTH = 1000;
const MIN_BODY_LENGTH = 20;
const MIN_BR_LENGTH = 10;
const MAX_BR_LENGTH = 300;
const MIN_AI_AMPLIFIED_COUNT = 10;

// Real brand names that should not appear in new drills
const REAL_BRANDS = [
  "Chase", "Wells Fargo", "Bank of America", "BofA",
  "FedEx", "UPS", "USPS", "DHL",
  "Apple", "Google", "Microsoft", "Amazon", "Netflix",
  "PayPal", "Venmo", "LinkedIn", "Coinbase", "DocuSign",
  "SunPass", "E-ZPass",
  "Instagram", "Facebook", "Steam", "Zoom",
  "Delta Air Lines", "Marriott", "Ticketmaster", "Dropbox",
  "Norton", "McAfee", "Geek Squad", "Best Buy", "QuickBooks",
  "Stripe", "Notion", "Figma",
];

type AnyDrill = Record<string, unknown>;

let errors = 0;
let warnings = 0;

function error(drillId: string, msg: string) {
  console.error(`  ❌ [${drillId}] ${msg}`);
  errors++;
}

function warn(drillId: string, msg: string) {
  console.warn(`  ⚠️  [${drillId}] ${msg}`);
  warnings++;
}

function validateDrill(drill: AnyDrill, index: number) {
  const id = (drill.id as string) ?? `drill[${index}]`;

  // Required top-level fields
  for (const field of REQUIRED_FIELDS) {
    if (drill[field] === undefined || drill[field] === null) {
      error(id, `Missing required field: ${field}`);
    }
  }

  // Channel
  if (!VALID_CHANNELS.includes(drill.channel as string)) {
    error(id, `Invalid channel: "${drill.channel}". Must be: ${VALID_CHANNELS.join(", ")}`);
  }

  // Ground truth
  if (!VALID_VERDICTS.includes(drill.ground_truth as string)) {
    error(id, `Invalid ground_truth: "${drill.ground_truth}". Must be: ${VALID_VERDICTS.join(", ")}`);
  }

  // Difficulty
  if (!VALID_DIFFICULTIES.includes(drill.difficulty as number)) {
    error(id, `Invalid difficulty: ${drill.difficulty}. Must be 1–5.`);
  }

  // Context (optional)
  if (drill.context !== undefined && !VALID_CONTEXTS.includes(drill.context as string)) {
    error(id, `Invalid context: "${drill.context}". Must be: ${VALID_CONTEXTS.join(", ")}`);
  }

  // ai_amplified
  if (typeof drill.ai_amplified !== "boolean") {
    error(id, `ai_amplified must be a boolean (got: ${typeof drill.ai_amplified})`);
  }

  // Message fields
  if (drill.message && typeof drill.message === "object") {
    const msg = drill.message as Record<string, unknown>;
    for (const field of REQUIRED_MESSAGE_FIELDS) {
      if (!msg[field]) error(id, `Missing message.${field}`);
    }
    if (msg.from_name !== null && typeof msg.from_name !== "string") {
      error(id, `message.from_name must be a string or null`);
    }
    const body = msg.body as string;
    if (body) {
      if (body.length < MIN_BODY_LENGTH) warn(id, `message.body is very short (${body.length} chars)`);
      if (body.length > MAX_BODY_LENGTH) error(id, `message.body too long (${body.length} chars, max ${MAX_BODY_LENGTH})`);
    }
  }

  // Drill type + format-specific structure
  const drillType = (drill.drill_type as string | undefined) ?? "standard";
  if (!VALID_DRILL_TYPES.includes(drillType)) error(id, `Invalid drill_type: "${drillType}"`);
  for (const f of LEGACY_FIELDS) {
    if (drill[f] !== undefined) error(id, `Legacy field "${f}" — run scripts/migrate-drill-formats.ts`);
  }
  if (drillType === "thread") {
    const thread = drill.thread as { sender?: string; body?: string }[] | undefined;
    if (!Array.isArray(thread) || thread.length === 0) {
      error(id, `Thread drill has no thread[] items`);
    } else {
      thread.forEach((t, i) => {
        if (t.sender !== "them" && t.sender !== "you") error(id, `thread[${i}].sender must be "them" or "you"`);
        if (!t.body) error(id, `thread[${i}] missing body`);
      });
    }
  }

  // Red flags
  const redFlags = (drill.red_flags as { id: string; label: string }[]) ?? [];
  const redFlagIds = new Set(redFlags.map((f) => f.id));
  for (const rf of redFlags) {
    if (!rf.id) error(id, "Red flag missing id");
    if (!rf.label) error(id, "Red flag missing label");
  }

  // correct_red_flag_ids reference valid red_flags
  const correctIds = (drill.correct_red_flag_ids as string[]) ?? [];
  for (const cid of correctIds) {
    if (!redFlagIds.has(cid)) {
      error(id, `correct_red_flag_ids contains "${cid}" which is not in red_flags`);
    }
  }

  // Legit drills should have empty correct_red_flag_ids
  if (drill.ground_truth === "legit" && correctIds.length > 0) {
    warn(id, `Legit drill has ${correctIds.length} correct_red_flag_ids — expected empty array`);
  }

  // Scam drills should have at least one correct red flag
  if (drill.ground_truth === "scam" && correctIds.length === 0) {
    warn(id, `Scam drill has no correct_red_flag_ids — users can't learn what to look for`);
  }

  // Explanation fields
  if (drill.explanation && typeof drill.explanation === "object") {
    const exp = drill.explanation as Record<string, unknown>;
    for (const field of REQUIRED_EXPLANATION_FIELDS) {
      if (!exp[field]) error(id, `Missing explanation.${field}`);
    }
    const tells = exp.tells as unknown[];
    if (!Array.isArray(tells) || tells.length < 2) {
      warn(id, `explanation.tells should have at least 2 items`);
    }
    const br = exp.behavioral_reinforcement as string;
    if (br) {
      if (br.length < MIN_BR_LENGTH) warn(id, `explanation.behavioral_reinforcement is very short (${br.length} chars)`);
      if (br.length > MAX_BR_LENGTH) error(id, `explanation.behavioral_reinforcement too long (${br.length} chars, max ${MAX_BR_LENGTH})`);
    }
  }

  // Tags
  const tags = drill.tags as string[];
  if (!Array.isArray(tags) || tags.length === 0) {
    warn(id, `No tags defined`);
  }

  // Brand name warning (warn only — not error)
  const drillStr = JSON.stringify(drill);
  for (const brand of REAL_BRANDS) {
    if (drillStr.includes(`"${brand}`) || drillStr.includes(` ${brand} `) || drillStr.includes(` ${brand}.`)) {
      warn(id, `Possible real brand name detected: "${brand}" — use fictional equivalent`);
      break; // one warning per drill
    }
  }
}

/** Comparison drills must form mutual scam/legit pairs or the pool drops them. */
function validatePairs(drills: AnyDrill[]) {
  const byId = new Map(drills.map((d) => [d.id as string, d]));
  for (const d of drills) {
    if (d.drill_type !== "comparison") continue;
    const id = d.id as string;
    const role = d.comparison_role as string | undefined;
    const pairId = d.paired_drill_id as string | undefined;
    if (role !== "scam" && role !== "legit") { error(id, `comparison_role must be "scam" or "legit"`); continue; }
    if (role !== d.ground_truth) error(id, `comparison_role "${role}" does not match ground_truth "${d.ground_truth}"`);
    const pair = pairId ? byId.get(pairId) : undefined;
    if (!pair) { error(id, `paired_drill_id "${pairId}" does not resolve to a drill`); continue; }
    if (pair.paired_drill_id !== id) error(id, `Pair ${pairId} does not point back`);
    if (pair.comparison_role === role) error(id, `Pair ${pairId} has the same comparison_role`);
    // Texts that name messages "A:"/"B:" only read correctly if the scam lands in that slot.
    if (role === "scam") {
      const correct = new Set(d.correct_red_flag_ids as string[]);
      const letters = new Set(
        (d.red_flags as { id: string; label: string }[])
          .filter((f) => correct.has(f.id))
          .map((f) => f.label.trim().match(/^([AB]):/)?.[1])
          .filter(Boolean),
      );
      if (letters.size === 1 && !letters.has(scamSlotForId(id))) {
        error(id, `Red flags call the scam "${[...letters][0]}" but the app shows it in slot ${scamSlotForId(id)}`);
      }
    }
  }
}

function main() {
  const drillsPath = path.join(process.cwd(), "data", "drills.json");

  if (!fs.existsSync(drillsPath)) {
    console.error(`❌ Cannot find data/drills.json at ${drillsPath}`);
    process.exit(1);
  }

  let drills: AnyDrill[];
  try {
    drills = JSON.parse(fs.readFileSync(drillsPath, "utf-8"));
  } catch (e) {
    console.error("❌ Failed to parse drills.json:", e);
    process.exit(1);
  }

  if (!Array.isArray(drills)) {
    console.error("❌ drills.json must be a JSON array");
    process.exit(1);
  }

  console.log(`\nValidating ${drills.length} drills…\n`);

  // Check for duplicate IDs
  const ids = drills.map((d) => d.id as string);
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) error(id, `Duplicate ID`);
    seen.add(id);
  }

  // Validate each drill
  drills.forEach((drill, i) => validateDrill(drill, i));
  validatePairs(drills);

  // Content balance report
  const scamCount = drills.filter((d) => d.ground_truth === "scam").length;
  const legitCount = drills.filter((d) => d.ground_truth === "legit").length;
  const ratio = scamCount / drills.length;

  console.log("\n── Content balance ─────────────────────────");
  console.log(`  Scam:  ${scamCount} (${Math.round(ratio * 100)}%)`);
  console.log(`  Legit: ${legitCount} (${Math.round((1 - ratio) * 100)}%)`);
  if (ratio < 0.55 || ratio > 0.70) {
    warn("content", `Scam/legit ratio is ${Math.round(ratio * 100)}% — target 60–65% scam`);
  }

  // Channel distribution
  const channelCounts: Record<string, number> = {};
  for (const d of drills) {
    const ch = d.channel as string;
    channelCounts[ch] = (channelCounts[ch] ?? 0) + 1;
  }
  console.log("\n── Channel distribution ────────────────────");
  for (const [ch, count] of Object.entries(channelCounts)) {
    console.log(`  ${ch}: ${count}`);
  }

  // Family coverage
  const families = new Set(drills.map((d) => d.pattern_family as string));
  console.log(`\n── Pattern families (${families.size}) ─────────────────`);
  for (const f of [...families].sort()) {
    const count = drills.filter((d) => d.pattern_family === f).length;
    const hasLegit = drills.some((d) => d.pattern_family === f && d.ground_truth === "legit");
    console.log(`  ${f}: ${count} drills ${hasLegit ? "" : "⚠️  NO LEGIT TWIN"}`);
  }

  // Context distribution
  const contextCounts: Record<string, number> = {};
  for (const d of drills) {
    const ctx = (d.context as string) ?? "unset";
    contextCounts[ctx] = (contextCounts[ctx] ?? 0) + 1;
  }
  console.log("\n── Context distribution ────────────────────");
  for (const [ctx, count] of Object.entries(contextCounts)) {
    console.log(`  ${ctx}: ${count}`);
  }

  // AI-amplified coverage
  const aiCount = drills.filter((d) => d.ai_amplified === true).length;
  console.log("\n── AI-amplified coverage ───────────────────");
  console.log(`  ai_amplified: true  → ${aiCount} drills (${Math.round((aiCount / drills.length) * 100)}%)`);
  console.log(`  ai_amplified: false → ${drills.length - aiCount} drills`);
  if (aiCount < MIN_AI_AMPLIFIED_COUNT) {
    warn("content", `Only ${aiCount} drills are ai_amplified — target ≥${MIN_AI_AMPLIFIED_COUNT} for meaningful AI comparison stats`);
  }

  // Summary
  console.log("\n────────────────────────────────────────────");
  if (errors === 0 && warnings === 0) {
    console.log(`✅ All ${drills.length} drills valid — no errors or warnings.\n`);
  } else {
    if (errors > 0) console.log(`❌ ${errors} error(s) found`);
    if (warnings > 0) console.log(`⚠️  ${warnings} warning(s) found`);
    console.log();
    if (errors > 0) process.exit(1);
  }
}

main();
