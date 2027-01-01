import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as quizModule from "../../lib/quiz";
import type { Drill } from "../../lib/types";

const { getDailyQuizDrills, isQuizOpener } = quizModule;
const raw = JSON.parse(readFileSync("data/drills.json", "utf8"));
const drills: Drill[] = Array.isArray(raw) ? raw : raw.drills;
const ids = (d: Date) => getDailyQuizDrills(drills, d).map((x) => x.id);

test("every day of a year gives 5 different single-message drills with 2 or 3 scams", () => {
  for (let i = 0; i < 365; i++) {
    const quiz = getDailyQuizDrills(drills, new Date(2026, 11, 23 + i, 12));
    assert.equal(quiz.length, 5);
    assert.equal(new Set(quiz.map((d) => d.id)).size, 5);
    const scams = quiz.filter((d) => d.ground_truth === "scam").length;
    assert.ok(scams >= 2 && scams <= 3, `day ${i}: ${scams} scams`);
    for (const d of quiz) {
      assert.equal((d.drill_type as string | undefined) ?? "standard", "standard");
      assert.ok(d.message?.body, `${d.id} has no message to show`);
    }
  }
});

test("same quiz all day, different quiz tomorrow", () => {
  assert.deepEqual(ids(new Date(2026, 11, 24, 0, 5)), ids(new Date(2026, 11, 24, 23, 55)));
  assert.deepEqual(ids(new Date(2027, 6, 4, 0, 5)), ids(new Date(2027, 6, 4, 23, 55)));
  assert.notDeepEqual(ids(new Date(2026, 11, 24)), ids(new Date(2026, 11, 25)));
});

test("every day of a year opens with 3 short everyday texts of both kinds, and the order isn't predictable", () => {
  const patterns = new Set<string>();
  for (let i = 0; i < 365; i++) {
    const first = getDailyQuizDrills(drills, new Date(2026, 11, 23 + i, 12)).slice(0, 3);
    assert.ok(first.every(isQuizOpener), `day ${i}: ${first.map((d) => d.id)}`);
    const pattern = first.map((d) => d.ground_truth[0]).join("");
    assert.equal(new Set(pattern).size, 2, `day ${i}: ${pattern}`);
    patterns.add(pattern);
  }
  assert.equal(patterns.size, 6);
});
