"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import { useDrillContext } from "@/lib/DrillContext";
import MessageCard from "@/components/MessageCard";
import PreviewCard from "@/components/PreviewCard";
import ThreadCard from "@/components/ThreadCard";
import ComparisonLayout from "@/components/ComparisonLayout";
import SpotFlagPicker from "@/components/SpotFlagPicker";
import { brierScore, redFlagRecall, calibrationVerdict } from "@/lib/scoring";
import { saveAttempt } from "@/lib/db";
import type { Verdict, Drill } from "@/lib/types";
import { tap } from "@/lib/haptics";
import { playCorrect, playIncorrect } from "@/lib/audio";
import { fireDrillArrival, arrivalAnimationClass, isAlertsEnabled } from "@/lib/alerts";
import { track, openPractice, closePractice, markPracticeCompleted } from "@/lib/analytics";
import { computePostDrillReward } from "@/lib/progression";
import { allDrills } from "@/lib/DrillContext";
import { completeDailyChallenge } from "@/lib/dailyChallenge";
import { markScamOfWeekDone, SOTW_SESSION_KEY } from "@/lib/scamOfWeek";
import { checkinFor } from "@/lib/checkin";
import CheckinProgress from "@/components/CheckinProgress";
import { Loader2, ShieldAlert, ShieldCheck, Lock, Inbox, X as XIcon, ChevronDown } from "lucide-react";

const CONFIDENCE_OPTIONS = [50, 60, 70, 85, 95];


export default function DrillPage() {
  const router = useRouter();
  const { currentDrill, advance, recordAttempt, poolExhausted, attempts: contextAttempts, focusLabel, focusFamilies, setFocusFamilies, setFocusLabel } = useDrillContext();

  const [verdict, setVerdict] = useState<Verdict | null>(null);
  // Position in a Quick check-in, read after mount (sessionStorage) so server and client render match.
  const [checkinPos, setCheckinPos] = useState<{ current: number; total: number } | null>(null);
  useEffect(() => {
    const c = checkinFor(currentDrill?.id);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCheckinPos(c ? { current: c.index + 1, total: c.drills.length } : null);
  }, [currentDrill?.id]);
  const [confidence, setConfidence] = useState<number | null>(null);
  // Below-the-fold cue: the answer controls start under the message, which can fill the screen.
  const answersRef = useRef<HTMLDivElement>(null);
  const [answersSeen, setAnswersSeen] = useState(true);
const [submitting, setSubmitting] = useState(false);
  const leavingRef = useRef(false);
  const [practiceId, setPracticeId] = useState<string | null>(null);

  // New format states
  const [spotFlagPick, setSpotFlagPick] = useState<string | null>(null);
  const [threadSusIndex, setThreadSusIndex] = useState<number | null>(null);
  const [comparisonPick, setComparisonPick] = useState<"A" | "B" | null>(null);

  const bannerHidden = contextAttempts.length >= 5;

  const drillType = currentDrill?.drill_type ?? "standard";

  // Resolve comparison pair — randomize A/B order, stable per drill
  const comparisonPair = useMemo(() => {
    if (drillType !== "comparison" || !currentDrill?.paired_drill_id) return null;
    const paired = allDrills.find((d) => d.id === currentDrill.paired_drill_id);
    if (!paired) return null;
    // Use drill ID char sum for stable randomization
    const sum = currentDrill.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const scamFirst = sum % 2 === 0;
    return {
      drillA: scamFirst ? currentDrill : paired,
      drillB: scamFirst ? paired : currentDrill,
      scamSlot: scamFirst ? "A" as const : "B" as const,
    };
  }, [currentDrill, drillType]);

  // Reset state when drill changes
  useEffect(() => {
    // Submitting loads the next drill just before the result page opens; nobody has seen it yet.
    if (leavingRef.current) return;
    setVerdict(null);
    setConfidence(null);
setSpotFlagPick(null);
    setThreadSusIndex(null);
    setComparisonPick(null);
    setSubmitting(false);
    if (currentDrill) {
      // One practice per drill shown; returning to /drill with the same drill reuses its ID.
      const { practiceId: pid, isNew } = openPractice(currentDrill.id);
      setPracticeId(pid);
      if (isNew) {
        track("drill_started", {
          practice_id: pid,
          scenario_id: currentDrill.id,
          drillId: currentDrill.id,
          patternFamily: currentDrill.pattern_family,
          mode: "single",
        });
      }
      fireDrillArrival(currentDrill.channel);
    }
  }, [currentDrill?.id]);

  // Show the "Scroll to answer" cue until the answer controls have come into view once.
  // The bottom margin covers the cue + nav plus the first row of answer buttons,
  // so a heading peeking above the cue doesn't count as seen.
  useEffect(() => {
    const el = answersRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setAnswersSeen(true); return; }
    setAnswersSeen(false);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          setAnswersSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -260px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [currentDrill?.id]);

  if (!currentDrill) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh px-6 text-center">
        <Loader2 size={32} strokeWidth={1.75} className="mb-4 animate-spin" style={{ color: "var(--text-muted)" }} />
        <p style={{ color: "var(--text-muted)" }}>Loading your first drill…</p>
      </div>
    );
  }

  // canSubmit varies by format
  const canSubmitBase = confidence !== null;
  let canSubmit = false;
  if (drillType === "comparison") {
    canSubmit = canSubmitBase && comparisonPick !== null;
  } else {
    canSubmit = canSubmitBase && verdict !== null;
  }

  async function handleSubmit() {
    if (!canSubmit || submitting) return;
    setSubmitting(true);

    let isCorrect: boolean;
    let effectiveVerdict: Verdict;

    if (drillType === "comparison" && comparisonPair) {
      isCorrect = comparisonPick === comparisonPair.scamSlot;
      effectiveVerdict = isCorrect ? "scam" : "legit";
    } else {
      effectiveVerdict = verdict!;
      isCorrect = effectiveVerdict === currentDrill!.ground_truth;
    }

    const brier = brierScore(confidence!, isCorrect);
    const flagRecall = redFlagRecall([], currentDrill!.correct_red_flag_ids);
    const calVerdict = calibrationVerdict(confidence!, isCorrect);

    const attempt = {
      id: uuidv4(),
      drillId: currentDrill!.id,
      timestamp: Date.now(),
      userVerdict: effectiveVerdict,
      confidence: confidence!,
      selectedRedFlagIds: [],
      isCorrect,
      brierScore: brier,
      redFlagRecall: flagRecall,
      syncedAt: null,
drill_type: drillType === "standard" ? undefined : drillType,
      spot_flag_pick: spotFlagPick ?? undefined,
      spot_flag_correct: spotFlagPick ? spotFlagPick === currentDrill!.spot_flag_correct_id : undefined,
      thread_sus_index: threadSusIndex ?? undefined,
      comparison_pick_id: comparisonPick && comparisonPair
        ? (comparisonPick === "A" ? comparisonPair.drillA.id : comparisonPair.drillB.id)
        : undefined,
    };

    if (isCorrect) playCorrect();
    else playIncorrect();

    try {
      await saveAttempt(attempt);
      recordAttempt(attempt);

      // Fired only after the attempt is persisted, so a failed save + retry can't double-count.
      const completion = {
        practice_id: practiceId,
        scenario_id: currentDrill!.id,
        drillId: currentDrill!.id,
        patternFamily: currentDrill!.pattern_family,
        mode: "single",
        isCorrect,
        confidence: confidence!,
        calVerdict,
      };
      track("drill_completed", completion);
      if (markPracticeCompleted(contextAttempts.length)) track("first_practice_completed", completion);
      closePractice();

      const allAttempts = [...contextAttempts, attempt];
      let reward = computePostDrillReward(allAttempts, allDrills);

      // Apply 2× XP bonus for daily challenge
      const dailyChallengeId = sessionStorage.getItem("dailyChallengeId");
      const isDailyChallenge = dailyChallengeId === currentDrill!.id;
      if (isDailyChallenge) {
        completeDailyChallenge(currentDrill!.id);
        sessionStorage.removeItem("dailyChallengeId");
        const bonus = reward.xpBreakdown.total;
        reward = {
          ...reward,
          xpBreakdown: { ...reward.xpBreakdown, total: reward.xpBreakdown.total + bonus },
          totalXp: reward.totalXp + bonus,
        };
      }

      sessionStorage.removeItem("streakUpdated");
      sessionStorage.setItem("lastAttempt", JSON.stringify(attempt));
      sessionStorage.setItem("lastDrill", JSON.stringify(currentDrill));
      sessionStorage.setItem("calVerdict", calVerdict);
      sessionStorage.setItem("lastReward", JSON.stringify(reward));
      if (isDailyChallenge) sessionStorage.setItem("isDailyChallenge", "1");
      else sessionStorage.removeItem("isDailyChallenge");

      // Scam of the week: remember it's done and tell the result page to show its source.
      let isScamOfWeek = false;
      try {
        const sotw = JSON.parse(sessionStorage.getItem(SOTW_SESSION_KEY) ?? "null");
        isScamOfWeek = sotw?.drill?.id === currentDrill!.id;
      } catch { /* ignore */ }
      if (isScamOfWeek) {
        markScamOfWeekDone(currentDrill!.id);
        sessionStorage.setItem("isScamOfWeek", "1");
      } else {
        sessionStorage.removeItem("isScamOfWeek");
      }
      if (comparisonPair) {
        sessionStorage.setItem("comparisonPair", JSON.stringify(comparisonPair));
      }

      leavingRef.current = true;
      advance();
      router.push("/result");
    } catch (err) {
      leavingRef.current = false;
      track("error_save_attempt", { practice_id: practiceId, error_name: err instanceof Error ? err.name : "unknown" });
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col min-h-dvh">
      {/* Header */}
      <div
        className="flex items-center justify-center px-4 py-3 border-b relative"
        style={{ borderColor: "var(--border)" }}
      >
        <div className={`flex items-center gap-2 ${checkinPos ? "w-full min-w-0" : ""}`}>
          {focusLabel && (
            <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
              {focusLabel}
            </span>
          )}
          {focusFamilies.length > 0 && (
            <button
              onClick={() => { setFocusFamilies([]); setFocusLabel(null); }}
              aria-label="Clear focus filter"
              className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: "var(--surface-2)", color: "var(--text-muted)" }}
            >
              ✕ Clear focus
            </button>
          )}
          {checkinPos ? (
            <CheckinProgress current={checkinPos.current} total={checkinPos.total} />
          ) : !focusLabel && (
            <span className="text-sm font-semibold" style={{ color: "var(--text-muted)" }}>
              Scam Gym
            </span>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-4 py-5 pb-24 space-y-8">
        <h1 className="sr-only">Practice round: is this message a scam or legit?</h1>
        {/* Scenario framing + training notice, merged into one slim card so the message sits higher */}
        <div
          className="px-3 py-2.5 rounded-xl"
          style={{ background: "var(--surface-2)", color: "var(--text-muted)", border: "1px solid var(--border)" }}
        >
          <p className="flex items-start gap-2 text-sm">
            <Inbox size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{currentDrill.framing ?? ({ sms: "This text just came in.", email: "This just hit your inbox.", dm: "This message just came in.", phone: "You just got this call." } as const)[currentDrill.channel] + " Scam or legit?"}</span>
          </p>
          {!bannerHidden && (
            <p className="flex items-center gap-2 text-xs mt-1.5 pt-1.5 border-t" style={{ borderColor: "var(--border)" }}>
              <Lock size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              <span>Simulated training message — never use any links or numbers shown</span>
            </p>
          )}
        </div>

        {/* Message — varies by drill type. Keyed by drill.id so the entrance
            animation re-fires for each new drill. */}
        <div
          key={currentDrill.id}
          className={isAlertsEnabled() ? arrivalAnimationClass(currentDrill.channel) : undefined}
        >
          {drillType === "preview" && (
            <PreviewCard drill={currentDrill} />
          )}
          {drillType === "thread" && (
            <ThreadCard drill={currentDrill} />
          )}
          {drillType === "comparison" && comparisonPair && (
            <ComparisonLayout
              drillA={comparisonPair.drillA}
              drillB={comparisonPair.drillB}
              selected={comparisonPick}
              onSelect={setComparisonPick}
            />
          )}
          {(drillType === "standard" || drillType === "spot_flag") && (
            <MessageCard drill={currentDrill} />
          )}
        </div>

        {/* Marks where the answer controls begin; drives the "answer below" cue. */}
        <div ref={answersRef} aria-hidden="true" className="h-0 -mt-5" />

        {/* Thread suspicion picker */}
        {drillType === "thread" && currentDrill.thread && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--text-muted)" }}>
              At which point did it get suspicious?
            </p>
            <div className="flex flex-wrap gap-2">
              {currentDrill.thread.filter(m => m.sender === "them").map((_, i) => {
                const msgIndex = i + 1;
                const selected = threadSusIndex === msgIndex;
                return (
                  <button
                    key={msgIndex}
                    onClick={() => { tap(); setThreadSusIndex(selected ? null : msgIndex); }}
                    aria-pressed={selected}
                    className="px-4 py-2.5 rounded-xl font-semibold text-sm border-2 transition-colors duration-150 active:scale-95"
                    style={{
                      borderColor: selected ? "var(--accent)" : "var(--border)",
                      background: selected ? "var(--accent-subtle)" : "var(--surface)",
                      color: selected ? "var(--accent)" : "var(--text-muted)",
                    }}
                  >
                    Message {msgIndex}
                  </button>
                );
              })}
              <button
                onClick={() => { tap(); setThreadSusIndex(0); }}
                aria-pressed={threadSusIndex === 0}
                className="px-4 py-2.5 rounded-xl font-semibold text-sm border-2 transition-colors duration-150 active:scale-95"
                style={{
                  borderColor: threadSusIndex === 0 ? "var(--success)" : "var(--border)",
                  background: threadSusIndex === 0 ? "var(--success-bg)" : "var(--surface)",
                  color: threadSusIndex === 0 ? "var(--success)" : "var(--text-muted)",
                }}
              >
                None — seems fine
              </button>
            </div>
          </div>
        )}

        {/* Verdict — not shown for comparison (picking A/B IS the verdict) */}
        {drillType !== "comparison" && (
          <div>
            <p className="font-display text-3xl font-extrabold mb-4" style={{ color: "var(--text)", lineHeight: 1.1 }}>
              Scam or legit?
            </p>
            <div className="grid grid-cols-2 gap-3">
              {(["scam", "legit"] as Verdict[]).map((v) => {
                const selected = verdict === v;
                const isScam = v === "scam";
                const tone = isScam ? "var(--danger)" : "var(--success)";
                const toneBg = isScam ? "var(--danger-bg)" : "var(--success-bg)";
                return (
                  <button
                    key={v}
                    onClick={() => { tap(); setVerdict(v); }}
                    aria-pressed={selected}
                    className="rounded-2xl font-display font-extrabold text-xl border-2 transition-all duration-150 active:scale-95 flex flex-col items-center justify-center gap-2"
                    style={{
                      borderColor: selected ? tone : "var(--border)",
                      background: selected ? toneBg : "var(--surface)",
                      color: selected ? tone : "var(--text)",
                      paddingTop: "20px",
                      paddingBottom: "20px",
                      boxShadow: selected
                        ? `0 0 0 3px ${isScam ? "rgba(180,35,24,0.15)" : "rgba(47,122,74,0.15)"}, 0 4px 12px rgba(13,31,60,0.08)`
                        : "var(--shadow-sm)",
                    }}
                  >
                    {isScam
                      ? <ShieldAlert size={32} strokeWidth={2} aria-hidden="true" style={{ color: selected ? tone : "var(--text-muted)" }} />
                      : <ShieldCheck size={32} strokeWidth={2} aria-hidden="true" style={{ color: selected ? tone : "var(--text-muted)" }} />}
                    <span style={{ letterSpacing: "-0.01em" }}>{isScam ? "Scam" : "Legit"}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Spot the flag — shown only after user commits to "scam", so we don't bias them. Sits below the verdict buttons so they don't jump. */}
        {drillType === "spot_flag" && verdict === "scam" && currentDrill.spot_flag_options && (
          <SpotFlagPicker
            options={currentDrill.spot_flag_options}
            selected={spotFlagPick}
            onSelect={setSpotFlagPick}
          />
        )}

        {/* Confidence */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: "var(--text-muted)" }}>
            How confident are you?
          </p>
          {/* Grid wraps onto a second row at large text sizes instead of running off-screen. */}
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(3.5rem, 1fr))" }}>
            {CONFIDENCE_OPTIONS.map((c) => {
              const selected = confidence === c;
              const labels: Record<number, string> = { 50: "Just guessing", 60: "Leaning", 70: "Pretty sure", 85: "Very sure", 95: "Certain" };
              return (
                <button
                  key={c}
                  onClick={() => { tap(); setConfidence(c); }}
                  aria-pressed={selected}
                  className="py-2.5 px-1 rounded-xl font-semibold text-sm border-2 btn-press flex flex-col items-center justify-center gap-0.5 min-w-0"
                  style={{
                    borderColor: selected ? "var(--accent)" : "var(--border)",
                    background: selected ? "var(--accent-subtle)" : "var(--surface)",
                    color: selected ? "var(--accent)" : "var(--text-muted)",
                    minHeight: "52px",
                    boxShadow: selected ? "0 0 0 3px var(--accent-subtle)" : "none",
                    transition: "border-color 200ms, background 200ms, color 200ms, box-shadow 200ms",
                  }}
                >
                  <span className="font-bold">{c}%</span>
                  <span className="text-[11px] font-medium text-center leading-tight" style={{ opacity: selected ? 1 : 0.85 }}>{labels[c]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Submit sits right under the confidence row, so there's no empty gap above a pinned bar. */}
        <button
          onClick={() => { tap(); handleSubmit(); }}
          disabled={!canSubmit || submitting}
          className="w-full py-4 rounded-full font-display font-extrabold text-lg transition-all active:scale-95"
          style={{
            background: canSubmit ? "var(--signature)" : "var(--surface-2)",
            color: canSubmit ? "var(--on-signature)" : "var(--text-muted)",
            cursor: canSubmit ? "pointer" : "not-allowed",
            boxShadow: canSubmit ? "0 8px 24px rgba(247,122,15,0.38)" : "none",
            letterSpacing: "-0.01em",
          }}
        >
          {submitting ? "Submitting…" : "Submit"}
        </button>

      </div>

      {/* "Scroll to answer" cue until the answer buttons have been seen (sits above the 57px nav). */}
      {!answersSeen && (
        <div className="fixed bottom-[57px] left-0 right-0 flex justify-center pb-3 pt-10 pointer-events-none"
          style={{ background: "linear-gradient(to bottom, transparent, var(--background))" }}>
          <button
            onClick={() => { tap(); answersRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
            className="chip-btn pointer-events-auto shadow-md"
          >
            Scroll to answer
            <ChevronDown size={18} strokeWidth={2.25} aria-hidden="true" className="animate-bounce" />
          </button>
        </div>
      )}
    </div>
  );
}
