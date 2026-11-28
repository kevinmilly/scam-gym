import posthog from "posthog-js";
import { Capacitor } from "@capacitor/core";
import { isPremium } from "./premium";

/**
 * Analytics wrapper. Every PostHog call in the app goes through this file.
 * Design rules (see docs/ANALYTICS.md for the event dictionary):
 *  - Analytics must never break the app: every SDK call is wrapped in try/catch.
 *  - No raw message text, emails, names, error messages, or free-form input.
 *  - Init is idempotent and happens on first use, so events fired from child
 *    components' effects (which run BEFORE the provider's effect) are not dropped.
 */

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "unknown";
const BUILD_ENV = process.env.NODE_ENV === "production" ? "production" : "development";

export const ANALYTICS_KEY = "scamgym_analytics";
const PILOT_CODE_KEY = "scamgym_pilot_code";
const PILOT_SOURCE_KEY = "scamgym_pilot_source";
const INTERNAL_KEY = "scamgym_internal";
const FIRST_PRACTICE_KEY = "scamgym_first_practice_at";
const OPENED_FROM_NOTIFICATION_KEY = "scamgym_opened_from_notification";

let initialized = false;
let coldStartTracked = false; // once per JS context (guards React StrictMode double effects)
let lastAuthUid: string | null | undefined; // undefined = auth state not yet known this launch

type LoggedEvent = { event: string; properties: Record<string, unknown> };

/** Automated browsers (Playwright) never send to PostHog; calls are logged in-page for tests. */
function isAutomated(): boolean {
  return typeof navigator !== "undefined" && navigator.webdriver === true;
}

function testLog(event: string, properties: Record<string, unknown>) {
  if (!isAutomated()) return;
  const w = window as unknown as { __scamgymAnalytics?: LoggedEvent[] };
  (w.__scamgymAnalytics ??= []).push({ event, properties });
}

function safeGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeSet(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* storage unavailable */ }
}

/** Device-local calendar date, YYYY-MM-DD. This is the "day" used by return metrics. */
export function localDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Pilot codes: 1–12 chars, letters/digits/dash. Codes starting DEV or QE mark internal traffic. */
export function normalizePilotCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9-]{1,12}$/.test(code) ? code : null;
}
export function isInternalCode(code: string | null): boolean {
  return !!code && /^(DEV|QE)/.test(code);
}

function isInternal(): boolean {
  if (BUILD_ENV === "development") return true;
  if (safeGet(INTERNAL_KEY) === "1") return true;
  return isInternalCode(safeGet(PILOT_CODE_KEY));
}

function platform(): string {
  try { return Capacitor.getPlatform(); } catch { return "web"; }
}

function superProperties(): Record<string, unknown> {
  return {
    app_version: APP_VERSION,
    app_platform: platform(),
    build_env: BUILD_ENV,
    is_internal: isInternal(),
    pilot_code: safeGet(PILOT_CODE_KEY),
    pilot_source: safeGet(PILOT_SOURCE_KEY),
  };
}

/** Read ?pilot=P03&src=flyer once (web links). Values are validated; invalid input is ignored. */
function capturePilotParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("pilot");
    const src = params.get("src");
    if (code && normalizePilotCode(code)) safeSet(PILOT_CODE_KEY, normalizePilotCode(code));
    if (src && /^[a-z0-9_-]{1,24}$/i.test(src)) safeSet(PILOT_SOURCE_KEY, src.toLowerCase());
    if (params.get("internal") === "1") safeSet(INTERNAL_KEY, "1");
  } catch { /* ignore */ }
}

/** Idempotent. Safe to call from anywhere on the client. */
export function initAnalytics(): boolean {
  if (initialized) return true;
  if (typeof window === "undefined" || !POSTHOG_KEY || isAutomated()) return false;
  try {
    capturePilotParams();
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      persistence: "localStorage",
      opt_out_capturing_by_default: safeGet(ANALYTICS_KEY) === "0",
      // Pageviews on client-side navigation too (default `true` only fires on full page load).
      capture_pageview: "history_change",
      capture_pageleave: true,
      // Explicitly off for the pilot, regardless of the project-level replay setting.
      disable_session_recording: true,
      disable_surveys: true,
      // Autocapture keeps click/rage-click signals but never element text.
      mask_all_text: true,
      // Do NOT set internal_or_test_user_hostname: Capacitor serves the Android app
      // from https://localhost, so a localhost rule would flag every real tester.
    });
    posthog.register(superProperties());
    if (isInternal()) posthog.setInternalOrTestUser();
    initialized = true;
  } catch {
    initialized = false;
  }
  return initialized;
}

/** Capture an analytics event with common properties. Never throws. */
export function track(event: string, properties?: Record<string, unknown>) {
  const now = new Date();
  const props = {
    isPro: safeIsPremium(),
    local_date: localDate(now),
    tz_offset_min: -now.getTimezoneOffset(),
    ...properties,
  };
  testLog(event, props);
  try {
    if (!initAnalytics()) return;
    posthog.capture(event, props);
  } catch {
    // PostHog blocked or failed — analytics must never break the app
  }
}

function safeIsPremium(): boolean {
  try { return isPremium(); } catch { return false; }
}

/**
 * Called on every Firebase auth state change. Only a real sign-in or sign-out
 * transition touches identity. Firebase reports `null` on every launch for
 * signed-out users; resetting on that would mint a new anonymous ID per launch.
 * Only the Firebase UID (pseudonymous) is sent — never email or name.
 */
export function handleAuthIdentity(uid: string | null) {
  const prev = lastAuthUid;
  lastAuthUid = uid;
  if (prev === uid) return;
  try {
    if (!initAnalytics()) return;
    if (uid) {
      if (posthog.get_distinct_id() !== uid) posthog.identify(uid);
    } else if (prev) {
      // Genuine sign-out during this launch: separate the next person on a shared device.
      posthog.reset();
      // reset() also clears consent state; re-apply the user's opt-out.
      if (safeGet(ANALYTICS_KEY) === "0") posthog.opt_out_capturing();
      posthog.register(superProperties());
    }
  } catch { /* ignore */ }
}

/** Opt the user in or out of analytics */
export function setAnalyticsEnabled(enabled: boolean) {
  safeSet(ANALYTICS_KEY, enabled ? "1" : "0");
  try {
    if (!initAnalytics()) return;
    if (enabled) posthog.opt_in_capturing();
    else posthog.opt_out_capturing();
  } catch { /* ignore */ }
}

export function isAnalyticsEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return safeGet(ANALYTICS_KEY) !== "0";
}

export function getPilotCode(): string | null {
  return typeof window === "undefined" ? null : safeGet(PILOT_CODE_KEY);
}

/** Set (or clear with "") the consenting pilot tester's code. Returns the stored code or null. */
export function setPilotCode(raw: string): string | null {
  const code = raw.trim() === "" ? null : normalizePilotCode(raw);
  if (raw.trim() !== "" && !code) return null;
  safeSet(PILOT_CODE_KEY, code);
  try {
    if (initAnalytics()) {
      posthog.register(superProperties());
      if (code) {
        posthog.setPersonProperties({ pilot_code: code, is_internal: isInternal() });
        if (isInternal()) posthog.setInternalOrTestUser();
      }
    }
  } catch { /* ignore */ }
  track("pilot_code_set", { pilot_code: code });
  return code;
}

/**
 * Called once per completed practice. Returns true the first time this
 * install completes a practice. `priorAttempts` guards installs that had
 * practised before this instrumentation shipped (they are not re-activated).
 */
export function markPracticeCompleted(priorAttempts: number): boolean {
  if (safeGet(FIRST_PRACTICE_KEY)) return false;
  safeSet(FIRST_PRACTICE_KEY, String(Date.now()));
  return priorAttempts === 0;
}

export function markOpenedFromNotification() {
  try { sessionStorage.setItem(OPENED_FROM_NOTIFICATION_KEY, "1"); } catch { /* ignore */ }
}

function consumeOpenedFromNotification(): boolean {
  try {
    const v = sessionStorage.getItem(OPENED_FROM_NOTIFICATION_KEY) === "1";
    sessionStorage.removeItem(OPENED_FROM_NOTIFICATION_KEY);
    return v;
  } catch { return false; }
}

/**
 * app_opened on cold start and on every return to the foreground;
 * app_backgrounded when the app leaves the foreground. Returns a cleanup fn.
 */
export function startAppLifecycleTracking(): () => void {
  if (typeof window === "undefined") return () => {};
  let backgroundedAt: number | null = null;
  let visible = document.visibilityState === "visible";

  if (!coldStartTracked) {
    coldStartTracked = true;
    track("app_opened", {
      trigger: consumeOpenedFromNotification() ? "notification" : "cold_start",
      has_practiced: !!safeGet(FIRST_PRACTICE_KEY),
    });
  }

  const onVisibility = () => {
    const nowVisible = document.visibilityState === "visible";
    if (nowVisible === visible) return;
    visible = nowVisible;
    if (!nowVisible) {
      backgroundedAt = Date.now();
      track("app_backgrounded", {});
    } else {
      track("app_opened", {
        trigger: consumeOpenedFromNotification() ? "notification" : "resume",
        background_sec: backgroundedAt ? Math.round((Date.now() - backgroundedAt) / 1000) : null,
        has_practiced: !!safeGet(FIRST_PRACTICE_KEY),
      });
    }
  };
  // Android WebView (Capacitor) fires visibilitychange on pause/resume.
  document.addEventListener("visibilitychange", onVisibility);
  return () => document.removeEventListener("visibilitychange", onVisibility);
}

/** Stable per-practice ID for the drill currently on screen, so remounts don't re-fire practice_started. */
const OPEN_PRACTICE_KEY = "scamgym_open_practice";
export function openPractice(drillId: string): { practiceId: string; isNew: boolean } {
  try {
    const raw = sessionStorage.getItem(OPEN_PRACTICE_KEY);
    if (raw) {
      const open = JSON.parse(raw) as { drillId: string; practiceId: string };
      if (open.drillId === drillId) return { practiceId: open.practiceId, isNew: false };
    }
  } catch { /* ignore */ }
  const practiceId = newId();
  try { sessionStorage.setItem(OPEN_PRACTICE_KEY, JSON.stringify({ drillId, practiceId })); } catch { /* ignore */ }
  return { practiceId, isNew: true };
}
export function closePractice() {
  try { sessionStorage.removeItem(OPEN_PRACTICE_KEY); } catch { /* ignore */ }
}

export function newId(): string {
  try { return crypto.randomUUID(); } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
}
