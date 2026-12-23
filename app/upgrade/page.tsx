"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { isPremium, unlockPremiumWithToken, PREMIUM_PRICE, PREMIUM_TAGLINE, PREMIUM_SUBTEXT, STRIPE_PAYMENT_URL } from "@/lib/premium";
import { isNativeAndroid } from "@/lib/platform";
import { purchasePremium, restorePurchases } from "@/lib/playBilling";
import { track } from "@/lib/analytics";
import { FREE_SCRIPT_COUNT, TOTAL_SCRIPT_COUNT } from "@/lib/replyScripts";
import { Search, TrendingUp, BookOpen, Sparkles, ChevronRight, Check, Target, Zap, Bookmark, Flame, MessageCircle, ShieldCheck } from "lucide-react";

// Ordered by what free users feel first: the daily explanation limit, then personal training, then real-world tools.
const UPGRADE_OUTCOMES = [
  {
    icon: <BookOpen size={24} strokeWidth={1.75} />,
    headline: "Every round explained",
    description: "Free gives you 3 full explanations a day. Pro explains every round: the warning signs, which ones you caught, and which ones you missed.",
    features: ["The full breakdown after every round", "See exactly which warning signs you missed", "No daily limit"],
  },
  {
    icon: <Target size={24} strokeWidth={1.75} />,
    headline: "Your weak spots, trained",
    description: "Most people have a scam type that keeps catching them, often while they feel sure. As you practice, Pro finds yours and drills it, so you can see yourself getting safer.",
    features: ["Your scam blind spots, by type", "One-tap practice on your weak spots", "Progress chart, full history and 10-round check-ups"],
  },
  {
    icon: <MessageCircle size={24} strokeWidth={1.75} />,
    headline: "Ready for the real thing",
    description: "When a real scam reaches you, know what to say and who to call. Pro gives you every reply script and room for all your trusted contacts.",
    features: [`All ${TOTAL_SCRIPT_COUNT} reply scripts (free has ${FREE_SCRIPT_COUNT})`, "Unlimited trusted contacts: your bank's real number and more", "Save rounds to show your family"],
  },
];

export default function UpgradePage() {
  const router = useRouter();
  const [premium, setPremium] = useState(false);
  const [onAndroid, setOnAndroid] = useState(false);

  // Web-only restore (Stripe email lookup)
  const [restoreStatus, setRestoreStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [restoreMessage, setRestoreMessage] = useState("");
  const [showRestore, setShowRestore] = useState(false);

  // Android-only purchase / restore state
  const [playStatus, setPlayStatus] = useState<"idle" | "purchasing" | "restoring">("idle");
  const [playMessage, setPlayMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  // Which buy button was tapped, so its message shows next to it.
  const [ctaWhere, setCtaWhere] = useState<"top" | "bottom" | "restore">("top");

  useEffect(() => {
    setPremium(isPremium());
    setOnAndroid(isNativeAndroid());
    track("upgrade_screen_viewed");

    // When Stripe completes in another tab (web only), localStorage updates there.
    function onStorage(e: StorageEvent) {
      if (e.key === "scamgym_premium_token") {
        setPremium(isPremium());
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Settings' "Already purchased? Restore access" links to /upgrade#restore: go straight to restoring.
  useEffect(() => {
    if (window.location.hash !== "#restore" || isPremium()) return;
    if (isNativeAndroid()) {
      handlePlayRestore();
    } else {
      setShowRestore(true);
    }
    requestAnimationFrame(() => document.getElementById("restore")?.scrollIntoView({ block: "center" }));
  }, []);

  async function handleRestore() {
    setRestoreStatus("loading");
    setRestoreMessage("");
    const { restoreWebPurchase } = await import("@/lib/auth");
    const result = await restoreWebPurchase();
    if (result.ok) {
      setPremium(true);
      setRestoreStatus("success");
      setRestoreMessage("Pro restored. All features are now unlocked.");
    } else {
      setRestoreStatus("error");
      setRestoreMessage(result.message ?? "No purchase found for this Google account.");
    }
  }

  async function handlePlayPurchase(where: "top" | "bottom") {
    setCtaWhere(where);
    setPlayStatus("purchasing");
    setPlayMessage(null);
    track("purchase_started", { platform: "android" });
    const result = await purchasePremium();
    if (result.ok) {
      unlockPremiumWithToken(result.token);
      setPremium(true);
      track("purchase_success", { platform: "android" });
      setPlayMessage({ kind: "success", text: "Pro unlocked. Thanks for supporting Scam Gym!" });
    } else if (result.reason !== "cancelled") {
      setPlayMessage({ kind: "error", text: result.message || "Could not complete purchase. Please try again." });
    }
    setPlayStatus("idle");
  }

  async function handlePlayRestore() {
    setCtaWhere("restore");
    setPlayStatus("restoring");
    setPlayMessage(null);
    const result = await restorePurchases();
    if (result.found) {
      unlockPremiumWithToken(result.token);
      setPremium(true);
      track("purchase_restored", { platform: "android" });
      setPlayMessage({ kind: "success", text: "Pro restored. All features are now unlocked." });
    } else {
      setPlayMessage({ kind: "error", text: result.reason || "No previous purchase found on this account." });
    }
    setPlayStatus("idle");
  }

  function renderCta(where: "top" | "bottom") {
    return onAndroid ? (
              <div className="space-y-3">
                <button
                  onClick={() => handlePlayPurchase(where)}
                  disabled={playStatus !== "idle"}
                  aria-label={`Unlock Pro for ${PREMIUM_PRICE}`}
                  className="block w-full text-center py-4 rounded-2xl font-bold text-base transition-all active:scale-95 disabled:opacity-60"
                  style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                >
                  {playStatus === "purchasing" && ctaWhere === where ? "Opening Google Play…" : `Unlock Pro — ${PREMIUM_PRICE}`}
                </button>
                <p className="text-xs text-center" style={{ color: "var(--text-muted)" }}>
                  {PREMIUM_SUBTEXT}
                </p>
                {playMessage && ctaWhere === where && (
                  <p
                    className="text-xs text-center"
                    style={{ color: playMessage.kind === "success" ? "var(--success)" : "var(--danger)" }}
                  >
                    {playMessage.text}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <a
                  href={STRIPE_PAYMENT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Unlock Pro for ${PREMIUM_PRICE} — opens checkout in a new tab`}
                  onClick={() => track("purchase_started", { platform: "web" })}
                  className="block w-full text-center py-4 rounded-2xl font-bold text-base transition-all active:scale-95"
                  style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                >
                  Unlock Pro — {PREMIUM_PRICE}
                </a>
                <p className="text-xs text-center" style={{ color: "var(--text-muted)" }}>
                  {PREMIUM_SUBTEXT}
                </p>
              </div>
            );
  }

  return (
    <div className="flex flex-col min-h-dvh">
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b"
        style={{ borderColor: "var(--border)" }}
      >
        <button
          onClick={() => router.back()}
          className="back-btn"
        >
          ← Back
        </button>
        <span className="font-semibold text-sm" style={{ color: "var(--text)" }}>
          Upgrade
        </span>
        <div className="w-12" />
      </div>

      <div className="px-4 py-6 space-y-6">
        {premium ? (
          <div className="space-y-5">
            <div
              className="rounded-2xl border px-5 py-6 text-center"
              style={{ background: "rgba(13,31,60,0.06)", borderColor: "var(--accent)" }}
            >
              <Sparkles size={32} strokeWidth={1.5} className="mb-3" style={{ color: "var(--accent)" }} />
              <p className="font-bold text-lg mb-1" style={{ color: "var(--accent)" }}>
                Pro Active
              </p>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                All features are unlocked. Thank you for supporting Scam Gym!
              </p>
            </div>

            <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
              Your pro features
            </p>
            {[
              { icon: <TrendingUp size={20} strokeWidth={1.75} />, label: "Accuracy trend chart", href: "/stats" },
              { icon: <Search size={20} strokeWidth={1.75} />, label: "Your scam blind spots", href: "/stats" },
              { icon: <Target size={20} strokeWidth={1.75} />, label: "Custom practice focus", href: "/settings" },
              { icon: <Zap size={20} strokeWidth={1.75} />, label: "10-round check-up session", href: "/session" },
              { icon: <Bookmark size={20} strokeWidth={1.75} />, label: "Saved rounds", href: "/stats" },
              { icon: <Flame size={20} strokeWidth={1.75} />, label: "Streak tracking", href: "/stats" },
              { icon: <MessageCircle size={20} strokeWidth={1.75} />, label: "All reply scripts", href: "/help/scripts" },
              { icon: <ShieldCheck size={20} strokeWidth={1.75} />, label: "Unlimited trusted contacts", href: "/help/vault" },
            ].map(({ icon, label, href }) => (
              <button
                key={label}
                onClick={() => router.push(href)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all active:scale-[0.98]"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <span style={{ color: "var(--accent)" }}>{icon}</span>
                <span className="text-sm font-semibold flex-1" style={{ color: "var(--text)" }}>{label}</span>
                <ChevronRight size={16} strokeWidth={1.75} style={{ color: "var(--text-muted)" }} />
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className="text-center">
              <h1 className="text-[28px] font-bold leading-tight tracking-tight mb-2" style={{ color: "var(--text)" }}>
                Understand every scam.
              </h1>
              <p className="text-sm mb-1" style={{ color: "var(--text-muted)" }}>
                Free practice keeps you sharp. Pro explains every round, trains your weak spots and gets you ready for a real one.
              </p>
              <p className="text-sm font-bold" style={{ color: "var(--accent)" }}>
                {PREMIUM_TAGLINE}
              </p>
            </div>

            {/* Buy button near the top, so it is on screen without scrolling */}
            {renderCta("top")}

            <div className="space-y-4">
              {UPGRADE_OUTCOMES.map((outcome) => (
                <div
                  key={outcome.headline}
                  className="rounded-2xl px-5 py-5 border"
                  style={{ background: "var(--surface)", borderColor: "var(--border)" }}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <span style={{ color: "var(--accent)" }}>{outcome.icon}</span>
                    <p className="text-base font-bold leading-tight" style={{ color: "var(--text)" }}>
                      {outcome.headline}
                    </p>
                  </div>
                  <p className="text-sm leading-relaxed mb-3" style={{ color: "var(--text-muted)" }}>
                    {outcome.description}
                  </p>
                  <ul className="space-y-1">
                    {outcome.features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                        <Check size={14} strokeWidth={2} style={{ color: "var(--accent)" }} />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Purchase CTA, repeated after the feature cards */}
            {renderCta("bottom")}

            {/* Restore section — branches on platform */}
            {onAndroid ? (
              <div
                id="restore"
                className="rounded-2xl border px-4 py-4 space-y-2"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>
                  Already purchased?
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  If you bought Pro on this Google account before, tap restore and we&apos;ll re-activate it on this device.
                </p>
                <button
                  onClick={handlePlayRestore}
                  disabled={playStatus !== "idle"}
                  className="px-4 py-2 rounded-xl text-sm font-semibold transition-all active:scale-95 disabled:opacity-60"
                  style={{ background: "var(--surface-2)", color: "var(--text)", border: "1px solid var(--border)" }}
                >
                  {playStatus === "restoring" ? "Checking…" : "Restore purchases"}
                </button>
                {playMessage && ctaWhere === "restore" && playStatus === "idle" && (
                  <p
                    role="status"
                    className="text-xs"
                    style={{ color: playMessage.kind === "success" ? "var(--success)" : "var(--danger)" }}
                  >
                    {playMessage.text}
                  </p>
                )}
              </div>
            ) : (
              <div
                id="restore"
                className="rounded-2xl border px-4 py-4"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                {!showRestore ? (
                  <button
                    onClick={() => setShowRestore(true)}
                    className="text-sm w-full text-center"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Already purchased? Restore here
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>
                      Restore your purchase
                    </p>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                      Sign in with the Google account that has the email you paid with. We&apos;ll find your purchase and turn Pro back on for this device.
                    </p>
                    <button
                      onClick={handleRestore}
                      disabled={restoreStatus === "loading"}
                      className="px-4 py-2 min-h-11 rounded-xl text-sm font-semibold transition-all active:scale-95"
                      style={{ background: "var(--accent)", color: "var(--on-accent)" }}
                    >
                      {restoreStatus === "loading" ? "Checking…" : "Sign in with Google and restore"}
                    </button>
                    {restoreMessage && (
                      <p
                        className="text-xs"
                        style={{ color: restoreStatus === "success" ? "var(--success)" : "var(--danger)" }}
                      >
                        {restoreMessage}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
