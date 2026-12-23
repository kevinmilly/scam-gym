# R003 · U07 whole sittings (Quick check-in, 1.0.17)

Two blind sittings with U07 (Walter, conscientious and time-aware, attention budget 10) on the 1.0.17 web build, via the live driver. Fresh install and returning (onboarded, no history). Traces in `sitting/U07-fresh/` and `sitting/U07-returning/`. Simulated: these are hypotheses, not user evidence.

## Outcome
| | First-time | Returning |
|---|---|---|
| Length known | After the teaser (S04, "Try 5 more (about 3 minutes)") | Before starting (Home button) |
| Progress visible each item | Yes ("Message N of 5" + bar) | Yes |
| Why it ended | Natural end ("You're done") | Natural end |
| Attention at end | 6 / 10 | 7 / 10 |
| Accuracy | 5 / 5 (+ teaser) | 5 / 5 |
| Legit messages in the 5 | 1 | 0 |
| Calendar reminder added | No | No |

The pilot problem (no length, no end, fatigue errors) did not reproduce: both sittings ended deliberately with attention to spare.

## Findings
1. **Check-in mix can be all scams (returning: 5 scams, 0 legit; first-time: 4 and 1).** OBS. A set where "Scam" is always right rewards a habit, not judgment, and the simulator noted being "a little wary" by the end. Suggest: every check-in includes at least one, ideally two, legit messages. Acceptance: 50 generated check-ins each contain 1–2 legit messages.
2. **Two near-identical fake-bank texts back to back** (misspelled bank name + link) appeared in both sittings. OBS; "a little repetitive" is HYP. Suggest: no two messages from the same scam family in one check-in. Acceptance: no repeated family across 50 generated check-ins.
3. **Landing page doesn't state the session length.** "A few minutes a day" is vague; the length shows only after the teaser. OBS, low severity. Suggest: say "5 messages, about 3 minutes" near the teaser.
4. Minor: on some messages an optional "biggest giveaway" list appears after choosing Scam and pushes the confidence row down, which caught one blind tap. OBS (driver artifact partly), low.

Not a defect: neither sitting added a calendar reminder. Real data (`checkin_calendar_added`) will show whether people use it.

## Scorecard (U07 criteria, both sittings)
| Criterion | Score | Evidence |
|---|---|---|
| Length visible before and during | 3 | Returning 4 (Home), first-time 3 (after teaser) |
| Clear end reached without strain | 4 | S32 / S41 "You're done", attention 6–7 |
| Accuracy holds across the sitting | NE | 10/10 correct, but items were easy and mostly scams |
| Respectful, useful feedback | 4 | "What to do" on each item, no childish tone observed |
| Low-pressure reason to return | 3 | "every day or two", Monday Scam of the week, optional calendar |
