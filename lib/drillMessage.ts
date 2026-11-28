import type { Drill } from "./types";

type Message = Drill["message"];
type LooseItem = { from_name?: string | null; from_handle?: string | null; subject?: string | null; body?: string };

/**
 * The single message to display for a drill. Some newer drills in drills.json have no
 * top-level `message` (thread drills keep it on thread[0]; unpaired comparison drills use
 * `messages[]`). Every component that reads `drill.message` must go through this, or it
 * crashes on those drills.
 */
export function drillMessage(drill: Drill): Message {
  if (drill.message) return drill.message;
  const loose = drill as unknown as { thread?: LooseItem[]; messages?: LooseItem[] };
  const first = loose.thread?.[0] ?? loose.messages?.[0];
  return {
    from_name: first?.from_name ?? null,
    from_handle: first?.from_handle ?? "",
    subject: first?.subject ?? null,
    body: first?.body ?? "",
  } as Message;
}

/** Drills that render as one message. Session mode can only show these. */
export function isSingleMessageDrill(drill: Drill): boolean {
  const type = drill.drill_type ?? "standard";
  return !!drill.message && (type === "standard" || type === "spot_flag" || type === "preview");
}
