"use client";

import { useRouter } from "next/navigation";
import { Megaphone } from "lucide-react";
import { tap } from "@/lib/haptics";
import { track, newId } from "@/lib/analytics";
import { startCheckin } from "@/lib/checkin";
import { useDrillContext } from "@/lib/DrillContext";
import { useScamOfWeek, isScamOfWeekDone, SOTW_SESSION_KEY } from "@/lib/scamOfWeek";

function shortDate(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Home-screen card for the weekly drill based on a scam being reported right now. Renders nothing without a feed. */
export default function ScamOfWeekCard() {
  const entry = useScamOfWeek();
  const router = useRouter();
  const { playSpecific } = useDrillContext();
  if (!entry) return null;

  const done = isScamOfWeekDone(entry);

  return (
    <section
      aria-labelledby="sotw-title"
      className="card-base p-4 mb-4"
      style={{ border: `1.5px solid ${done ? "var(--success)" : "var(--signature)"}`, background: "var(--surface)" }}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-2">
        <Megaphone size={16} strokeWidth={1.75} aria-hidden="true" style={{ color: done ? "var(--success)" : "var(--signature)" }} />
        <span className="text-xs font-bold uppercase tracking-widest" style={{ color: done ? "var(--success)" : "var(--signature-text)" }}>
          Scam of the week
        </span>
        <span className="text-xs" style={{ color: "var(--text-muted)" }}>
          {done ? "· Done ✓" : "· 1 message"}
        </span>
      </div>
      <h2 id="sotw-title" className="text-base font-semibold mb-1" style={{ color: "var(--text)" }}>
        {entry.title}
      </h2>
      <p className="text-sm leading-relaxed mb-1" style={{ color: "var(--text-muted)" }}>
        {entry.summary}
      </p>
      <p className="text-xs mb-3" style={{ color: "var(--text-muted)" }}>
        Reported by {entry.source.name}, {shortDate(entry.source.date)}
      </p>
      {done ? (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          You&apos;ve practiced this week&apos;s scam. A new one arrives every Monday.
        </p>
      ) : (
        <button
          onClick={() => {
            tap();
            sessionStorage.setItem(SOTW_SESSION_KEY, JSON.stringify(entry));
            // A one-message set, so it finishes with an ending instead of rolling into practice.
            startCheckin([entry.drill], newId(), entry.drill.id);
            playSpecific(entry.drill);
            track("scam_of_week_started", { drillId: entry.drill.id, week_of: entry.week_of });
            router.push("/drill");
          }}
          className="w-full py-3 min-h-[48px] rounded-xl font-bold text-sm transition-all active:scale-95"
          style={{ background: "var(--accent)", color: "var(--on-accent)" }}
        >
          Try this week&apos;s scam →
        </button>
      )}
    </section>
  );
}
