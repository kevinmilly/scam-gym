#!/usr/bin/env tsx
/**
 * Format-only migration for data/drills.json → the `Drill` type in lib/types.ts.
 * Idempotent: running it on already-migrated data changes nothing.
 *
 *   npx tsx scripts/migrate-drill-formats.ts          # write data/drills.json
 *   npx tsx scripts/migrate-drill-formats.ts --check  # exit 1 if a migration is pending
 *
 * What it does (no ground truth, red flags, tells or explanation text is rewritten):
 *
 * 1. Legacy thread drills (thread items shaped {from_handle, from_name, body}, no top-level
 *    `message`): items become {sender: "them", body}. Every legacy item is from the other
 *    party. A top-level `message` header is added from the first item's sender, with
 *    body "<first sentence of thread[0]>... [Thread: <framing>]", matching the
 *    "<opening>... [summary]" convention of the hand-written thread drills while reusing
 *    the drill's own framing text instead of inventing a summary. When a later item comes
 *    from a different sender than the header (e.g. a fake escrow service joining the
 *    chat), its body is prefixed "Name (handle): ", the same convention existing thread
 *    drills use, so who sent it is not lost.
 *
 * 2. Legacy comparison drills (`messages[]` + `scam_label`, no pair): split into the
 *    paired form the app renders, a scam half (comparison_role "scam") and a legit
 *    half (comparison_role "legit"), linked through `paired_drill_id`.
 *    - The scam half keeps red_flags, correct_red_flag_ids, explanation, tags, tricks
 *      and framing verbatim. Those texts say "A" and "B", so the scam must land in the slot
 *      its text names. app/drill/page.tsx picks the slot from the scam drill's id
 *      (char-code sum even → scam in slot A). The scam half keeps the original id when
 *      that already gives the right slot; otherwise it gets the id "<id>_scam" (the
 *      suffix has an odd char sum, so it flips the slot). These drills were never
 *      shown before (the pool dropped them as orphans), so no stored attempt refers to them.
 *    - The legit half gets the id "<original id>_legit", the legit message, the same
 *      explanation (it already describes both messages), red_flags [] and
 *      correct_red_flag_ids [], and as green_flags the parent's flags whose label
 *      starts with the legit message's letter ("B: Uses the real domain").
 *
 * 3. `context: "work"` (not a UserContext) → "small_business". `context` is metadata
 *    only; nothing in the app reads it at runtime.
 */

import * as fs from "fs";
import * as path from "path";

type Obj = Record<string, unknown>;
type LegacyItem = { label?: string; from_name?: string | null; from_handle?: string; subject?: string | null; body: string };

const DRILLS_PATH = path.join(process.cwd(), "data", "drills.json");
const checkOnly = process.argv.includes("--check");

/** Must match the slot logic in app/drill/page.tsx (comparisonPair). */
export function scamSlotForId(id: string): "A" | "B" {
  const sum = id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return sum % 2 === 0 ? "A" : "B";
}

function firstSentence(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const m = flat.match(/^.{20,}?[.!?](?=\s|$)/);
  const s = m ? m[0] : flat;
  return s.length > 120 ? s.slice(0, 117).trimEnd() : s.replace(/[.!?]$/, "");
}

/** Rebuild with keys in the order the hand-written drills use, so diffs stay readable. */
function ordered(d: Obj, order: string[]): Obj {
  const out: Obj = {};
  for (const k of order) if (d[k] !== undefined) out[k] = d[k];
  for (const k of Object.keys(d)) if (!(k in out) && d[k] !== undefined) out[k] = d[k];
  return out;
}

const KEY_ORDER = [
  "id", "channel", "pattern_family", "difficulty", "ground_truth", "context", "ai_amplified",
  "drill_type", "comparison_role", "paired_drill_id", "framing", "thread", "message",
  "red_flags", "green_flags", "correct_red_flag_ids", "explanation", "tags", "tricks",
];

function isLegacyThread(d: Obj): boolean {
  const t = d.thread as Obj[] | undefined;
  return d.drill_type === "thread" && Array.isArray(t) && t.some((i) => i.sender === undefined);
}

function migrateThread(d: Obj): Obj {
  const items = d.thread as LegacyItem[];
  const head = items[0];
  const headName = head.from_name ?? null;
  const headHandle = head.from_handle ?? "";
  const thread = items.map((i) => {
    const sameSender = (i.from_name ?? null) === headName && (i.from_handle ?? "") === headHandle;
    const body = sameSender ? i.body : `${i.from_name ?? i.from_handle} (${i.from_handle}): ${i.body}`;
    return { sender: "them" as const, body };
  });
  const framing = typeof d.framing === "string" ? d.framing.trim().replace(/\.$/, "") : null;
  const summary = framing ? ` [Thread: ${framing}]` : "";
  const message = d.message ?? {
    from_name: headName,
    from_handle: headHandle,
    subject: null,
    body: `${firstSentence(head.body)}...${summary}`,
  };
  return ordered({ ...d, thread, message }, KEY_ORDER);
}

function isLegacyComparison(d: Obj): boolean {
  return d.drill_type === "comparison" && Array.isArray(d.messages);
}

function toMessage(m: LegacyItem) {
  return { from_name: m.from_name ?? null, from_handle: m.from_handle ?? "", subject: m.subject ?? null, body: m.body };
}

function migrateComparison(d: Obj, takenIds: Set<string>): [Obj, Obj] {
  const id = d.id as string;
  const msgs = d.messages as LegacyItem[];
  const scamLabel = d.scam_label as string;
  const scamMsg = msgs.find((m) => m.label === scamLabel);
  const legitMsg = msgs.find((m) => m.label !== scamLabel);
  if (msgs.length !== 2 || !scamMsg || !legitMsg || d.ground_truth !== "scam") {
    throw new Error(`[${id}] unexpected comparison shape — migrate by hand`);
  }

  const scamId = scamSlotForId(id) === scamLabel ? id : `${id}_scam`;
  const legitId = `${id}_legit`;
  if (scamSlotForId(scamId) !== scamLabel) throw new Error(`[${id}] could not align A/B slot`);
  for (const nid of [scamId, legitId]) {
    if (nid !== id && takenIds.has(nid)) throw new Error(`[${id}] id collision: ${nid}`);
  }

  const { messages: _m, scam_label: _s, ...rest } = d;
  void _m; void _s;

  const scam = ordered(
    { ...rest, id: scamId, comparison_role: "scam", paired_drill_id: legitId, message: toMessage(scamMsg) },
    KEY_ORDER,
  );

  const legitPrefix = `${legitMsg.label}:`;
  const greenFlags = (d.red_flags as { id: string; label: string }[]).filter((f) => f.label.trim().startsWith(legitPrefix));
  const legit = ordered(
    {
      id: legitId,
      channel: d.channel,
      pattern_family: d.pattern_family,
      difficulty: d.difficulty,
      ground_truth: "legit",
      context: d.context,
      ai_amplified: d.ai_amplified,
      drill_type: "comparison",
      comparison_role: "legit",
      paired_drill_id: scamId,
      message: toMessage(legitMsg),
      red_flags: [],
      green_flags: greenFlags,
      correct_red_flag_ids: [],
      explanation: d.explanation,
      tags: d.tags,
      tricks: [],
    },
    KEY_ORDER,
  );
  return [scam, legit];
}

function main() {
  const raw = fs.readFileSync(DRILLS_PATH, "utf-8");
  const drills = JSON.parse(raw) as Obj[];
  const takenIds = new Set(drills.map((d) => d.id as string));
  const counts = { thread: 0, comparison: 0, context: 0 };

  const out: Obj[] = [];
  for (const d of drills) {
    if (isLegacyThread(d)) {
      out.push(migrateThread(d));
      counts.thread++;
    } else if (isLegacyComparison(d)) {
      const [scam, legit] = migrateComparison(d, takenIds);
      takenIds.add(scam.id as string);
      takenIds.add(legit.id as string);
      out.push(scam, legit);
      counts.comparison++;
    } else if (d.context === "work") {
      out.push({ ...d, context: "small_business" });
      counts.context++;
    } else {
      out.push(d);
    }
  }

  const pending = counts.thread + counts.comparison + counts.context;
  console.log(
    `threads migrated: ${counts.thread}, comparisons split: ${counts.comparison} (+${counts.comparison} legit halves), ` +
      `context fixes: ${counts.context}; drills ${drills.length} → ${out.length}`,
  );
  if (checkOnly) process.exit(pending > 0 ? 1 : 0);
  if (pending === 0) {
    console.log("Nothing to migrate — data/drills.json unchanged.");
    return;
  }
  // Keep the file's existing formatting (2-space JSON, trailing newline if present).
  const trailing = raw.endsWith("\n") ? "\n" : "";
  fs.writeFileSync(DRILLS_PATH, JSON.stringify(out, null, 2) + trailing);
  console.log("Wrote data/drills.json");
}

main();
