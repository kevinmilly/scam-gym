/**
 * Data/render invariants for data/drills.json (no browser needed).
 * Regression: 37 thread drills had no top-level `message`, so ThreadCard, MessageCard,
 * Stats and AttemptHistory crashed with "Cannot read properties of undefined".
 */
import { test, expect } from "@playwright/test";
import drillsData from "../data/drills.json";
import type { Drill } from "../lib/types";
import { drillMessage, isSingleMessageDrill } from "../lib/drillMessage";

const drills = drillsData as unknown as Drill[];

test("every drill yields a displayable message with a body", () => {
  const missing = drills.filter((d) => !drillMessage(d).body).map((d) => d.id);
  expect(missing).toEqual([]);
});

test("every thread drill has a header sender and at least one message", () => {
  const bad = drills
    .filter((d) => d.drill_type === "thread")
    .filter((d) => !(d.thread?.length) || !(drillMessage(d).from_name || drillMessage(d).from_handle))
    .map((d) => d.id);
  expect(bad).toEqual([]);
});

test("session pool contains only single-message drills", () => {
  const pool = drills.filter(isSingleMessageDrill);
  expect(pool.length).toBeGreaterThan(100);
  expect(pool.some((d) => d.drill_type === "thread" || d.drill_type === "comparison")).toBe(false);
});
