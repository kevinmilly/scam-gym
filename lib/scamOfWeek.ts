"use client";

import { useEffect, useState } from "react";
import type { Drill } from "./types";

/**
 * "Scam of the week": one drill based on a scam that is being reported right now.
 *
 * The feed is a static JSON file on scamgym.com, so new weeks go live with a website
 * deploy and reach the Android app without a Play release. The app downloads it
 * (sending nothing about the user), keeps the last good copy for offline use, and
 * falls back to the copy bundled with the build.
 */

export type ScamOfWeekEntry = {
  week_of: string; // YYYY-MM-DD (Monday of the week)
  title: string; // short card title, e.g. "Fake toll-road texts"
  summary: string; // one line on what's going on
  source: { name: string; url: string; date: string };
  if_you_responded: string; // what to do if you already replied, paid or clicked
  drill: Drill;
};

export type ScamOfWeekFeed = {
  version: 1;
  updated: string;
  current: ScamOfWeekEntry | null;
  archive: ScamOfWeekEntry[];
};

const REMOTE_URL = "https://www.scamgym.com/feed/scam-of-the-week.json";
const BUNDLED_URL = "/feed/scam-of-the-week.json";
const CACHE_KEY = "scamgym_sotw_cache";
const DONE_KEY = "scamgym_sotw_done";
export const SOTW_SESSION_KEY = "scamOfWeek";

function isEntry(e: unknown): e is ScamOfWeekEntry {
  const x = e as ScamOfWeekEntry;
  return Boolean(
    x && typeof x.week_of === "string" && typeof x.title === "string" &&
    x.source && typeof x.source.name === "string" &&
    x.drill && typeof x.drill.id === "string" && x.drill.message && typeof x.drill.message.body === "string" &&
    (x.drill.ground_truth === "scam" || x.drill.ground_truth === "legit") &&
    x.drill.explanation && typeof x.drill.explanation.safe_move === "string" &&
    Array.isArray(x.drill.red_flags) && Array.isArray(x.drill.correct_red_flag_ids)
  );
}

function parseFeed(data: unknown): ScamOfWeekFeed | null {
  const f = data as ScamOfWeekFeed;
  if (!f || f.version !== 1) return null;
  if (f.current !== null && !isEntry(f.current)) return null;
  return { ...f, archive: Array.isArray(f.archive) ? f.archive.filter(isEntry) : [] };
}

async function fetchFeed(url: string, timeoutMs: number): Promise<ScamOfWeekFeed | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { cache: "no-store", signal: ctrl.signal, credentials: "omit" });
    if (!res.ok) return null;
    return parseFeed(await res.json());
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function readCache(): ScamOfWeekFeed | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? parseFeed(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** Newest feed wins (by `updated`), so a stale remote copy never replaces a newer bundled one. */
function newest(...feeds: (ScamOfWeekFeed | null)[]): ScamOfWeekFeed | null {
  return feeds.filter((f): f is ScamOfWeekFeed => f !== null)
    .sort((a, b) => b.updated.localeCompare(a.updated))[0] ?? null;
}

export async function loadScamOfWeek(): Promise<ScamOfWeekFeed | null> {
  const cached = readCache();
  // On scamgym.com itself the bundled path is the live file; elsewhere (Android app, local dev) ask the site.
  const onSite = typeof location !== "undefined" && /(^|\.)scamgym\.com$/.test(location.hostname);
  const remote = onSite ? null : await fetchFeed(REMOTE_URL, 4000);
  const bundled = await fetchFeed(BUNDLED_URL, 3000);
  const best = newest(remote, bundled, cached);
  if (best && best !== cached) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(best)); } catch { /* storage full: fine */ }
  }
  return best;
}

export function isScamOfWeekDone(entry: ScamOfWeekEntry): boolean {
  try { return localStorage.getItem(DONE_KEY) === entry.drill.id; } catch { return false; }
}

export function markScamOfWeekDone(drillId: string): void {
  try { localStorage.setItem(DONE_KEY, drillId); } catch { /* ignore */ }
}

/** Returns the current entry once loaded, or null (no feed, offline with no copy, or none this week). */
export function useScamOfWeek(): ScamOfWeekEntry | null {
  const [entry, setEntry] = useState<ScamOfWeekEntry | null>(null);
  useEffect(() => {
    let alive = true;
    loadScamOfWeek().then((f) => { if (alive) setEntry(f?.current ?? null); });
    return () => { alive = false; };
  }, []);
  return entry;
}
