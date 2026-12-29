"use client";

/** "Message 2 of 5" with a segmented bar, shown during a Quick check-in. A one-message set is this week's scam. */
export default function CheckinProgress({ current, total }: { current: number; total: number }) {
  if (total === 1) {
    return (
      <p className="w-full text-center text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
        Scam of the week <span style={{ color: "var(--text)" }}>· 1 message</span>
      </p>
    );
  }
  return (
    <div className="w-full max-w-64 mx-auto" role="group" aria-label={`Quick check-in, message ${current} of ${total}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs font-semibold mb-1.5" style={{ color: "var(--text-muted)" }}>
        <span>Quick check-in</span>
        <span style={{ color: "var(--text)" }}>Message {current} of {total}</span>
      </div>
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <div
            key={i}
            className="flex-1 h-1.5 rounded-full"
            style={{ background: i < current ? "var(--signature)" : "var(--surface-2)", border: i < current ? "none" : "1px solid var(--border)" }}
          />
        ))}
      </div>
    </div>
  );
}
