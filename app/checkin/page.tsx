"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, CheckCircle2, RotateCcw, Home as HomeIcon } from "lucide-react";
import { useDrillContext, allDrills } from "@/lib/DrillContext";
import { getAllAttempts } from "@/lib/db";
import {
  getCheckin, clearCheckin, isCheckinFinished, checkinTakeaway, buildCheckinDrills, startCheckin, isSotwOnly,
  googleCalendarUrl, calendarIcs, CHECKIN_SIZE, type CheckinState, type CalendarCadence,
} from "@/lib/checkin";
import { SOTW_SESSION_KEY } from "@/lib/scamOfWeek";
import { isNativeAndroid } from "@/lib/platform";
import { track, newId } from "@/lib/analytics";
import { tap } from "@/lib/haptics";

export default function CheckinDonePage() {
  const router = useRouter();
  const { attempts, playSpecific } = useDrillContext();
  const [state, setState] = useState<CheckinState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [calendarNote, setCalendarNote] = useState<string | null>(null);
  const tracked = useRef(false);

  useEffect(() => {
    const s = getCheckin();
    document.title = isSotwOnly(s) ? "Scam of the week complete · Scam Gym" : "Check-in complete · Scam Gym";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(isCheckinFinished(s) ? s : null);
    setLoaded(true);
    if (s && isCheckinFinished(s) && !tracked.current) {
      tracked.current = true;
      const correct = s.results.filter((r) => r.isCorrect).length;
      const duration_sec = Math.round((Date.now() - s.startedAt) / 1000);
      if (isSotwOnly(s)) track("scam_of_week_completed", { drillId: s.sotwDrillId, isCorrect: correct === 1, duration_sec });
      else track("checkin_completed", { checkin_id: s.id, total: s.results.length, correct, duration_sec });
    }
  }, []);

  useEffect(() => {
    if (loaded && !state) router.replace("/?from=drill");
  }, [loaded, state, router]);

  async function anotherFive() {
    tap();
    sessionStorage.removeItem(SOTW_SESSION_KEY);
    const history = await getAllAttempts().catch(() => attempts);
    const drills = buildCheckinDrills(allDrills, history);
    if (drills.length === 0) { router.push("/drill"); return; }
    const next = startCheckin(drills, newId());
    track("checkin_started", { checkin_id: next.id, planned: drills.length, has_scam_of_week: false, again: true });
    playSpecific(drills[0]);
    router.push("/drill");
  }

  function addToCalendar(cadence: CalendarCadence) {
    tap();
    const when = cadence === "daily" ? "every day" : "every Monday";
    if (isNativeAndroid()) {
      window.open(googleCalendarUrl(cadence), "_system");
      setCalendarNote(`Opening your calendar. Save the event to get a reminder ${when}.`);
    } else {
      const blob = new Blob([calendarIcs(cadence)], { type: "text/calendar" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "scam-gym-check-in.ics";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setCalendarNote(`Open the downloaded file to add a reminder ${when} to your calendar.`);
    }
    track("checkin_calendar_added", { platform: isNativeAndroid() ? "android" : "web", cadence });
  }

  if (!state) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <p style={{ color: "var(--text-muted)" }}>Loading…</p>
      </div>
    );
  }

  const total = state.results.length;
  const correct = state.results.filter((r) => r.isCorrect).length;
  const takeaway = checkinTakeaway(state);
  const sotwOnly = isSotwOnly(state);
  const headline = sotwOnly ? (correct === 1 ? "You spotted it!" : "Now you know this one.") : correct === total ? "Perfect score!" : correct >= total - 1 ? "Nice work!" : "Good practice!";

  return (
    <div className="flex flex-col min-h-dvh px-6 py-10">
      <div className="flex-1 flex flex-col items-center text-center max-w-sm mx-auto w-full">
        <CheckCircle2 size={44} strokeWidth={1.75} style={{ color: "var(--success)" }} aria-hidden="true" />
        <h1 className="font-display text-[30px] font-extrabold leading-tight mt-3" style={{ color: "var(--text)" }}>
          {headline} You&apos;re done.
        </h1>
        <p className="text-base mt-2" role="status" style={{ color: "var(--text-muted)" }}>
          {sotwOnly
            ? "That was this week's scam. A new one arrives every Monday."
            : <>You spotted <strong style={{ color: "var(--text)" }}>{correct} of {total}</strong> correctly.</>}
        </p>

        {takeaway && (
          <div
            className="w-full rounded-2xl border px-4 py-3 mt-6 text-left"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            <p className="text-xs font-semibold uppercase tracking-widest mb-1" style={{ color: "var(--signature)" }}>
              One thing to remember
            </p>
            <p className="text-base leading-relaxed" style={{ color: "var(--text)" }}>{takeaway}</p>
          </div>
        )}

        <div
          className="w-full rounded-2xl border px-4 py-4 mt-4 text-left"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <p className="font-bold text-base" style={{ color: "var(--text)" }}>Make it a habit</p>
          <p className="text-sm mt-1 mb-3" style={{ color: "var(--text-muted)" }}>
            A quick check-in every day or two keeps your scam radar sharp.{!sotwOnly && " A new Scam of the week arrives every Monday."}
          </p>
          <p className="text-sm font-semibold mb-2" style={{ color: "var(--text)" }}>Add a reminder to my calendar:</p>
          <div className="grid grid-cols-2 gap-2">
            {([["daily", "Every day"], ["weekly", "Every Monday"]] as const).map(([cadence, label]) => (
              <button
                key={cadence}
                onClick={() => addToCalendar(cadence)}
                className="py-3 min-h-[48px] rounded-xl font-semibold text-sm border flex items-center justify-center gap-2 transition-all active:scale-95"
                style={{ borderColor: "var(--border)", background: "var(--surface-2)", color: "var(--text)" }}
              >
                <CalendarPlus size={18} strokeWidth={1.75} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <p className="text-sm mt-2" aria-live="polite" style={{ color: "var(--text-muted)" }}>{calendarNote ?? ""}</p>
        </div>

        <div className="w-full space-y-3 mt-6">
          <button
            onClick={() => { tap(); clearCheckin(); router.push("/?from=drill"); }}
            className="w-full py-4 rounded-full font-bold text-lg flex items-center justify-center gap-2 transition-all active:scale-95"
            style={{ background: "var(--signature)", color: "var(--on-signature)" }}
          >
            <HomeIcon size={20} strokeWidth={2} aria-hidden="true" />
            Back to home
          </button>
          <button
            onClick={anotherFive}
            className="w-full px-5 py-3 min-h-[48px] rounded-full font-semibold text-base border flex items-center justify-center gap-2 transition-all active:scale-95"
            style={{ borderColor: "var(--border)", color: "var(--text)", background: "var(--surface)" }}
          >
            <RotateCcw size={18} strokeWidth={2} className="shrink-0" aria-hidden="true" />
            {sotwOnly ? `Do a check-in (${CHECKIN_SIZE} messages)` : `Do another ${CHECKIN_SIZE}`}
          </button>
        </div>
      </div>
    </div>
  );
}
