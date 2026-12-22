"use client";

import { LifeBuoy } from "lucide-react";

/** General next steps for someone who already replied to a message like this one. Shown on scam results. */
export default function AlreadyRespondedHelp() {
  return (
    <details
      className="rounded-2xl px-4 py-3 border group"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      <summary
        className="cursor-pointer list-none flex items-center gap-2 text-sm font-semibold min-h-[44px]"
        style={{ color: "var(--text)" }}
      >
        <LifeBuoy size={18} strokeWidth={1.75} aria-hidden="true" />
        <span className="flex-1">Already replied, paid or shared a code?</span>
        <span aria-hidden="true" className="transition-transform group-open:rotate-90">›</span>
      </summary>
      <ul className="mt-2 space-y-2 text-sm leading-relaxed" style={{ color: "var(--text)" }}>
        <li>
          <strong>Sent money or paid?</strong> Call your bank or card company now, using the number on your card,
          and ask them to stop or reverse it. For gift cards, call the number on the back of the card.
        </li>
        <li>
          <strong>Shared a code or password?</strong> Change that password in the official app, turn on two-step sign-in,
          and tell the company.
        </li>
        <li>
          <strong>Clicked a link or installed something?</strong> Don&apos;t enter anything more. Run your phone&apos;s
          security check, or ask someone you trust to look.
        </li>
        <li>
          Report it at <strong>ReportFraud.ftc.gov</strong>. If someone is coming to pick up money, call the police.
        </li>
        <li style={{ color: "var(--text-muted)" }}>It happens to careful people. Acting quickly is what helps most.</li>
      </ul>
    </details>
  );
}
