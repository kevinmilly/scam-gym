"use client";

import posthog from "posthog-js";
import { PostHogProvider as PHProvider } from "posthog-js/react";
import { useEffect, useState } from "react";
import { initAnalytics, startAppLifecycleTracking } from "@/lib/analytics";

export default function PostHogProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // initAnalytics() is idempotent; child effects may already have triggered it via track().
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReady(initAnalytics());
    // Runs even when PostHog is disabled so tests can observe the in-page event log.
    return startAppLifecycleTracking();
  }, []);

  if (!ready) return <>{children}</>;

  return <PHProvider client={posthog}>{children}</PHProvider>;
}
