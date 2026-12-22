"use client";

import { useEffect } from "react";

/**
 * Sets a title that depends on page state (e.g. "Result: You were safe · Scam Gym").
 * Pages with a fixed title use a layout's metadata instead. Next.js can rewrite the <title>
 * after hydration, so this reapplies the title if something else changes it.
 */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => {
    if (!title) return;
    const full = `${title} · Scam Gym`;
    document.title = full;
    const obs = new MutationObserver(() => {
      if (document.title !== full) document.title = full;
    });
    obs.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => obs.disconnect();
  }, [title]);
}
