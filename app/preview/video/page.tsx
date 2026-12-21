"use client";

import drillsData from "@/data/drills.json";
import videoBatch1 from "@/data/drills-batch-video-1.json";
import MessageCard from "@/components/MessageCard";
import type { Drill } from "@/lib/types";

// Dev-only review page: every drill that has a video clip, with its answer.
// Includes the unmerged batch files, so layouts can be reviewed before the mp4s exist
// (a missing clip shows the "Read the words" fallback). Production builds render nothing here.
export default function VideoPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    return <main className="p-6 text-sm">Not available.</main>;
  }
  const merged = (drillsData as unknown as Drill[]).filter((d) => d.video);
  const mergedIds = new Set(merged.map((d) => d.id));
  const batch = (videoBatch1 as unknown as Drill[]).filter((d) => d.video && !mergedIds.has(d.id));
  const drills = [...merged, ...batch];

  return (
    <main className="max-w-lg mx-auto px-4 py-6 space-y-8">
      <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>
        Video drill preview ({drills.length})
      </h1>
      {drills.map((d) => (
        <section key={d.id} className="space-y-2">
          <div className="text-xs font-mono break-all" style={{ color: "var(--text-muted)" }}>
            {d.id} · <strong>{d.ground_truth.toUpperCase()}</strong> · {d.video?.kind}
            {!mergedIds.has(d.id) && " · not in drills.json yet"}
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
