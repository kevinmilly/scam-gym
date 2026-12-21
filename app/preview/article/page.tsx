"use client";

import articlesBatch1 from "@/data/drills-batch-articles-1.json";
import MessageCard from "@/components/MessageCard";
import type { Drill } from "@/lib/types";

// Dev-only review page for "fake article" drills (news pages drawn in HTML, no image files).
// Reads the unmerged batch file so the owner can review before merging. Production renders nothing.
export default function ArticlePreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    return <main className="p-6 text-sm">Not available.</main>;
  }
  const drills = articlesBatch1 as unknown as Drill[];

  return (
    <main className="max-w-lg mx-auto px-4 py-6 space-y-10">
      <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>
        Article drill preview ({drills.length})
      </h1>
      {drills.map((d) => (
        <section key={d.id} className="space-y-3" data-testid={`article-${d.id}`}>
          <div className="text-xs font-mono break-all" style={{ color: "var(--text-muted)" }}>
            {d.id} · <strong>{d.ground_truth.toUpperCase()}</strong> · difficulty {d.difficulty}
            {d.ai_amplified && " · AI-amplified"}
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
