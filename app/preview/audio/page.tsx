"use client";

import drillsData from "@/data/drills.json";
import MessageCard from "@/components/MessageCard";
import type { Drill } from "@/lib/types";

// Dev-only review page: every drill that has a recorded clip, with its answer.
// Production builds render nothing here.
export default function AudioPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    return <main className="p-6 text-sm">Not available.</main>;
  }
  const drills = (drillsData as unknown as Drill[]).filter((d) => d.audio);

  return (
    <main className="max-w-lg mx-auto px-4 py-6 space-y-8">
      <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>
        Audio drill preview ({drills.length})
      </h1>
      {drills.map((d) => (
        <section key={d.id} className="space-y-2">
          <div className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>
            {d.id} · <strong>{d.ground_truth.toUpperCase()}</strong>
          </div>
          {d.framing && (
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              {d.framing}
            </p>
          )}
          <MessageCard drill={d} />
        </section>
      ))}
    </main>
  );
}
