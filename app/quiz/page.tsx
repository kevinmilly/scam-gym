"use client";

import { useState, useEffect, useRef } from "react";
import { shareText, PUBLIC_SITE } from "@/lib/share";
import { useRouter } from "next/navigation";
import { allDrills, useDrillContext } from "@/lib/DrillContext";
import { getAllAttempts } from "@/lib/db";
import { buildCheckinDrills, startCheckin, CHECKIN_SIZE } from "@/lib/checkin";
import { SOTW_SESSION_KEY } from "@/lib/scamOfWeek";
import { isWeb } from "@/lib/platform";
import { getDailyQuizDrills, getScoreTier, QUIZ_SIZE } from "@/lib/quiz";
import MessageCard from "@/components/MessageCard";
import type { Drill } from "@/lib/types";
import { tap } from "@/lib/haptics";
import { track, newId } from "@/lib/analytics";
import { Share2, CheckCircle, XCircle } from "lucide-react";

const PLAY_URL = "https://play.google.com/store/apps/details?id=com.scamgym.app&referrer=utm_source%3Dscamgym.com%26utm_medium%3Dquiz";

type QuizState = "intro" | "question" | "reveal" | "results";

export default function QuizPage() {
  const router = useRouter();
  const { attempts, playSpecific } = useDrillContext();
  const [quizDrills, setQuizDrills] = useState<Drill[]>([]);
  const [state, setState] = useState<QuizState>("intro");
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]); // true = correct
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied">("idle");
  const [nextReady, setNextReady] = useState(false);
  const revealRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const drills = getDailyQuizDrills(allDrills);
    setQuizDrills(drills);
    track("quiz_viewed");
  }, []);

  // Next and "See my score" sit at the bottom, so start each question and the score at the top.
  useEffect(() => {
    if (state !== "reveal") window.scrollTo(0, 0);
  }, [state, current]);

  // A long message can push the answer off screen, so bring it into view. Next appears where the
  // answer buttons were, so it waits a moment: a double tap must not skip the explanation.
  useEffect(() => {
    if (state !== "reveal") return;
    revealRef.current?.scrollIntoView({ block: "nearest" });
    const t = setTimeout(() => setNextReady(true), 500);
    return () => { clearTimeout(t); setNextReady(false); };
  }, [state]);

  function handleAnswer(verdict: "scam" | "legit") {
    tap();
    const drill = quizDrills[current];
    const correct = verdict === drill.ground_truth;
    setLastCorrect(correct);
    setAnswers((prev) => [...prev, correct]);
    setState("reveal");
    track("quiz_answered", { drillId: drill.id, correct, questionIndex: current });
  }

  function handleNext() {
    tap();
    if (current + 1 >= quizDrills.length) {
      setState("results");
      track("quiz_completed", { score: answers.filter(Boolean).length, total: quizDrills.length });
    } else {
      setCurrent((c) => c + 1);
      setLastCorrect(null);
      setState("question");
    }
  }

  const score = answers.filter(Boolean).length;
  const finalScore = state === "results" ? score : score; // captured at results

  /** Straight into a check-in, skipping the welcome page and any message they just saw in the quiz. */
  async function handleCheckin() {
    tap();
    const history = await getAllAttempts().catch(() => attempts);
    const inQuiz = new Set(quizDrills.map((d) => d.id));
    const drills = buildCheckinDrills(allDrills.filter((d) => !inQuiz.has(d.id)), history);
    if (drills.length === 0) { router.push("/"); return; }
    try { localStorage.setItem("scamgym_onboarded", "1"); } catch { /* storage unavailable */ }
    sessionStorage.removeItem(SOTW_SESSION_KEY);
    const next = startCheckin(drills, newId());
    track("checkin_started", { checkin_id: next.id, planned: drills.length, has_scam_of_week: false, from: "quiz" });
    playSpecific(drills[0]);
    router.push("/drill");
  }

  async function handleShare() {
    tap();
    const tier = getScoreTier(finalScore, quizDrills.length);
    const text = `I scored ${finalScore}/${quizDrills.length} on the Scam IQ quiz (${tier.description}). Can you beat me?\n\nTry it free: ${PUBLIC_SITE}/quiz`;

    track("quiz_shared", { score: finalScore });

    if ((await shareText(text)) === "copied") {
      setShareStatus("copied");
      setTimeout(() => setShareStatus("idle"), 2500);
    }
  }

  if (quizDrills.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-dvh">
        <p style={{ color: "var(--text-muted)" }}>Loading quiz…</p>
      </div>
    );
  }

  const drill = quizDrills[current];
  const tier = getScoreTier(finalScore, quizDrills.length);

  // ── Intro ──────────────────────────────────────────────────────
  if (state === "intro") {
    return (
      <div className="flex flex-col min-h-[calc(100dvh-5rem)] px-5 py-4">
        <button
          onClick={() => router.push("/")}
          className="back-btn mb-4 self-start"
        >
          ← Back
        </button>

        <div className="flex-1 flex flex-col justify-center">
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--accent)" }}>
            Daily · Resets at midnight
          </p>
          <h1 className="text-[32px] font-bold leading-tight tracking-tight mb-4" style={{ color: "var(--text)" }}>
            Scam IQ Quiz
          </h1>
          <p className="text-base leading-relaxed mb-5" style={{ color: "var(--text-muted)" }}>
            {QUIZ_SIZE} realistic messages. Scam or legit? Takes about 2 minutes. No account needed.
          </p>

          <div className="space-y-3 mb-5">
            {[
              "One message at a time — just like real life",
              `Everyone gets the same ${QUIZ_SIZE} today, so you can compare scores`,
              "Share your result with family or friends",
            ].map((item) => (
              <div key={item} className="flex items-start gap-3">
                <CheckCircle size={18} strokeWidth={1.75} style={{ color: "var(--accent)", marginTop: 2, flexShrink: 0 }} />
                <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>{item}</p>
              </div>
            ))}
          </div>
        </div>

        <button
          onClick={() => { tap(); setState("question"); track("quiz_started", { trigger: "button" }); }}
          className="w-full py-4 rounded-full font-bold text-lg transition-all active:scale-95"
          style={{ background: "var(--signature)", color: "var(--on-signature)", boxShadow: "0 6px 20px rgba(247,122,15,0.35)" }}
        >
          Start Quiz →
        </button>
      </div>
    );
  }

  // ── Results ────────────────────────────────────────────────────
  if (state === "results") {
    // Only Android phones on the website: the app isn't available elsewhere, and app users already have it.
    const offerAndroidApp = isWeb() && /android/i.test(navigator.userAgent);

    return (
      <div className="flex flex-col min-h-[calc(100dvh-5rem)] px-5 py-6">
        <div className="flex flex-col items-center text-center">
          {/* Score ring */}
          <div
            className="w-28 h-28 rounded-full flex flex-col items-center justify-center mb-4 border-4"
            style={{
              borderColor: tier.color,
              background: "var(--surface)",
            }}
          >
            <span className="text-3xl font-extrabold" style={{ color: tier.color, letterSpacing: "-0.03em" }}>
              {finalScore}/{quizDrills.length}
            </span>
          </div>

          <h1 className="text-2xl font-bold mb-2" style={{ color: "var(--text)" }}>
            {tier.description}
          </h1>
          <p className="text-base leading-relaxed mb-5 max-w-sm" style={{ color: "var(--text-muted)" }}>
            {finalScore / quizDrills.length >= 0.8
              ? "You caught nearly all of them. Scammers keep changing their tricks, so keep practicing."
              : finalScore / quizDrills.length >= 0.5
              ? "You got at least half. A few tricky ones still slipped through."
              : "These were tricky. Better to miss them here than in real life, and practice helps."}
          </p>

          {/* Main next step, kept above the menu on a phone */}
          <section
            aria-labelledby="quiz-next-title"
            className="w-full rounded-2xl border p-4 mb-6 text-left"
            style={{ background: "var(--surface)", borderColor: "var(--signature)" }}
          >
            <h2 id="quiz-next-title" className="text-lg font-bold" style={{ color: "var(--text)" }}>
              Keep your scam radar sharp
            </h2>
            <p className="text-sm mb-3" style={{ color: "var(--text-muted)" }}>
              {CHECKIN_SIZE} messages, new every day. About 3 minutes. Free.
            </p>
            <button
              onClick={handleCheckin}
              className="w-full px-4 py-3 min-h-[52px] rounded-full font-bold text-lg transition-transform active:scale-95"
              style={{ background: "var(--signature)", color: "var(--on-signature)" }}
            >
              Try {CHECKIN_SIZE} more →
            </button>
            {offerAndroidApp && (
              <a
                href={PLAY_URL}
                onClick={() => track("android_app_link_clicked", { from: "quiz" })}
                className="flex items-center justify-center min-h-[44px] mt-2 text-sm font-semibold underline"
                style={{ color: "var(--text)" }}
              >
                Get the free Android app
              </a>
            )}
          </section>

          {/* Answer review row */}
          <div className="grid grid-cols-5 gap-2 mb-6" aria-label="Answer summary">
            {answers.map((correct, i) => (
              <div
                key={i}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ background: correct ? "var(--success-bg)" : "var(--danger-bg)" }}
                aria-label={`Question ${i + 1}: ${correct ? "correct" : "incorrect"}`}
              >
                {correct
                  ? <CheckCircle size={16} strokeWidth={2} style={{ color: "var(--success)" }} />
                  : <XCircle size={16} strokeWidth={2} style={{ color: "var(--danger)" }} />
                }
              </div>
            ))}
          </div>

          {/* Share card preview */}
          <div
            className="w-full rounded-2xl border px-5 py-4 mb-6 text-left"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "var(--text-muted)" }}>
              Share your result
            </p>
            <p className="text-sm leading-relaxed mb-3" style={{ color: "var(--text)" }}>
              &ldquo;I scored {finalScore}/{quizDrills.length} on the Scam IQ quiz. Can you beat me?&rdquo;
            </p>
            <button
              onClick={handleShare}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold min-h-[44px] transition-all active:scale-95"
              style={{ background: "var(--accent)", color: "var(--on-accent)" }}
            >
              <Share2 size={16} strokeWidth={1.75} />
              {shareStatus === "copied" ? "Link copied!" : "Share result"}
            </button>
          </div>

          <button
            onClick={() => { tap(); setState("intro"); setCurrent(0); setAnswers([]); setLastCorrect(null); }}
            className="w-full py-3 min-h-[44px] text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Retake today&apos;s quiz
          </button>
        </div>
      </div>
    );
  }

  // ── Question / Reveal ──────────────────────────────────────────
  const progress = (current / quizDrills.length) * 100;

  return (
    <div className="flex flex-col min-h-[calc(100dvh-5rem)]">
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--border)" }}
      >
        <button
          onClick={() => { tap(); router.push("/"); }}
          className="back-btn"
        >
          ← Quit
        </button>
        <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>
          {current + 1} / {quizDrills.length}
        </span>
        <div className="w-14" />
      </div>

      {/* Progress bar */}
      <div className="h-1.5" style={{ background: "var(--surface-2)" }}>
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${progress}%`, background: "var(--accent)" }}
        />
      </div>

      <div className="flex-1 px-4 py-5 space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
          Scam or legit?
        </p>

        <MessageCard drill={drill} />

        {state === "reveal" && lastCorrect !== null && (
          <div ref={revealRef} className="space-y-4 animate-revealIn scroll-mb-[calc(160px+env(safe-area-inset-bottom))]">
            {/* Result banner */}
            <div
              className="rounded-2xl px-4 py-4 border"
              style={{
                background: lastCorrect ? "var(--success-bg)" : "var(--danger-bg)",
                borderColor: lastCorrect ? "var(--success)" + "44" : "var(--danger)" + "44",
              }}
            >
              <div className="flex items-center gap-2">
                {lastCorrect
                  ? <CheckCircle size={22} strokeWidth={1.75} style={{ color: "var(--success)" }} />
                  : <XCircle size={22} strokeWidth={1.75} style={{ color: "var(--danger)" }} />
                }
                <span className="text-lg font-bold" style={{ color: lastCorrect ? "var(--success)" : "var(--danger)" }}>
                  {lastCorrect ? "Correct!" : "Missed it"}
                </span>
                <span className="ml-auto text-sm font-semibold capitalize px-2 py-0.5 rounded-full"
                  style={{
                    background: drill.ground_truth === "scam" ? "var(--danger-bg)" : "var(--success-bg)",
                    color: drill.ground_truth === "scam" ? "var(--danger)" : "var(--success)",
                  }}
                >
                  {drill.ground_truth}
                </span>
              </div>
            </div>

            {/* Short explanation */}
            <div
              className="rounded-2xl px-4 py-4 border"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>
                Why
              </p>
              <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>
                {drill.explanation.short}
              </p>
              {drill.explanation.tells.length > 0 && (
                <p className="text-xs mt-2 leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  Key tell: {drill.explanation.tells[0]}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Always in reach, however long the message is: sits just above the menu */}
      <div
        className="sticky bottom-[calc(57px+env(safe-area-inset-bottom))] px-4 py-3 border-t"
        style={{ background: "var(--background)", borderColor: "var(--border)" }}
      >
        {state === "question" ? (
          <div className="flex gap-3">
            <button
              onClick={() => handleAnswer("scam")}
              className="flex-1 py-4 min-h-[56px] rounded-2xl font-bold text-base transition-all active:scale-95 border-2"
              style={{ borderColor: "var(--danger)", color: "var(--danger)", background: "var(--danger-bg)" }}
            >
              Scam
            </button>
            <button
              onClick={() => handleAnswer("legit")}
              className="flex-1 py-4 min-h-[56px] rounded-2xl font-bold text-base transition-all active:scale-95 border-2"
              style={{ borderColor: "var(--success)", color: "var(--success)", background: "var(--success-bg)" }}
            >
              Legit
            </button>
          </div>
        ) : (
          <button
            onClick={handleNext}
            disabled={!nextReady}
            className="w-full py-4 min-h-[56px] rounded-full font-bold text-base transition-all active:scale-95"
            style={{ background: "var(--signature)", color: "var(--on-signature)" }}
          >
            {current + 1 >= quizDrills.length ? "See my score →" : "Next →"}
          </button>
        )}
      </div>
    </div>
  );
}
