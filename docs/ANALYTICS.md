# Scam Gym analytics — pilot measurement spec

Scope: a five-person Android pilot. Questions: **can people get started, complete a practice, and come back on another day?**
Five people cannot establish product-market fit or any rate with meaningful precision. Report counts with denominators ("3 of 5"), never bare percentages.

SDK: `posthog-js` 1.359.0 (web SDK inside the Capacitor 8 Android WebView). All calls go through [lib/analytics.ts](../lib/analytics.ts).

---

## 1. Units of analysis

| Term | Definition | Starts | Ends |
|---|---|---|---|
| **Tester** | One consenting pilot participant, keyed by `pilot_code` (e.g. `P03`), entered in Settings → Data → Pilot tester code. | Code saved | — |
| **App visit** | One period of the app in the foreground. | `app_opened` (cold start, resume, or notification tap) | `app_backgrounded`, or the process is killed (no event). PostHog's own `$session_id` (30-min inactivity) is a separate, coarser concept; don't mix them. |
| **Practice** | One scenario (drill) attempt, identified by `practice_id`. Both normal drills (`mode: "single"`) and drills inside a 10-drill session (`mode: "session"`) count. | `drill_started` (the scenario is shown) | `drill_completed` (answer submitted and saved locally). If neither fires before the app closes, it's an abandoned practice. |
| **Practice session** | The optional 10-drill session mode, `session_id`. | `session_started` | `session_completed`. A session left midway is resumed from storage later (no new `session_started`). |
| **Calendar day** | The tester's **device-local** date, sent on every event as `local_date` (`YYYY-MM-DD`) with `tz_offset_min`. All "later day" rules use `local_date`, not UTC and not the PostHog project timezone. | | |

## 2. Event dictionary

Properties on **every** event (super properties + per-event): `app_version` (e.g. `1.0.5 (6)`), `app_platform` (`android`/`web`), `build_env` (`production`/`development`), `is_internal` (bool), `pilot_code` (or null), `pilot_source` (or null), `isPro`, `local_date`, `tz_offset_min`.

| Event | Fires exactly when | Does not fire when | Key properties |
|---|---|---|---|
| `app_opened` | Once per JS context on cold start (`trigger: "cold_start"`, or `"notification"` if launched via the reminder-tap redirect); and every time `document.visibilityState` returns to `visible` (`trigger: "resume"`). | StrictMode double-mount; tab focus changes that don't change visibility. | `trigger`, `background_sec` (resume only), `has_practiced` |
| `app_backgrounded` | `visibilityState` becomes `hidden` (home button, app switch, screen off). | Process killed while visible. | — |
| `drill_started` | A scenario appears on `/drill` (first time for that drill in this tab session), or a session slot is shown for the first time. | Returning to `/drill` with the same drill still open; reloading a restored session slot. | `practice_id`, `scenario_id`, `mode`, `session_id` (session mode), `patternFamily` |
| `drill_completed` | After the attempt is **saved to IndexedDB** successfully. | Save fails (see `error_save_attempt`); user leaves without submitting. | `practice_id`, `scenario_id`, `mode`, `session_id`, `isCorrect`, `confidence`, `calVerdict` |
| `first_practice_completed` | Same moment as the install's first `drill_completed`. Guarded by a localStorage flag and "no prior attempts", so upgraders who practised before this build don't fire it. | Any later completion. Fires again after reinstall or Clear data (new install). | same as `drill_completed` |
| `session_started` | A new 10-drill session is created. | A stored session is resumed. | `session_id`, `planned_drills` |
| `session_completed` | The 10th drill of a session is saved. | Session abandoned. | `session_id`, `duration_sec`, `total`, `correct`, `accuracy`, `xpEarned` |
| `checkin_started` | A Quick check-in begins (Home button, the onboarding demo, or "Do another 5"). | Free practice. | `checkin_id`, `planned`, `has_scam_of_week`, `again`, `from` (`"quiz"` when started from the quiz score screen) |
| `checkin_completed` | The finish screen opens after the last message of a check-in. | Check-in left midway. | `checkin_id`, `total`, `correct`, `duration_sec` |
| `scam_of_week_completed` | The finish screen opens after the Scam of the week is played from its own card. | Played as part of a check-in. | `drillId`, `isCorrect`, `duration_sec` |
| `checkin_calendar_added` | "Every day" or "Every Monday" calendar reminder is tapped on the finish screen. | — | `platform`, `cadence` |
| `explanation_limit_hit` | A free user opens a result after using today's 3 full explanations, so the breakdown is held back (once per round). | Pro users; a round already explained today. | `drillId`, `isCorrect`, `limit` |
| `purchase_success` | Pro is unlocked after a purchase: web after Stripe checkout, Android after Google Play and our server verify it (Android from 1.0.16). | Cancelled or failed purchase. | `platform` (`web`/`android`) |
| `purchase_restored` | Android Restore purchases finds and unlocks Pro (from 1.0.16). | No purchase found. | `platform` |
| `error_save_attempt` | IndexedDB save throws. | — | `practice_id`, `error_name` (no message text) |
| `pilot_code_set` | Tester saves or clears a code in Settings. | Invalid input (rejected in UI). | `pilot_code` |
| `push_permission_result` | Right after the OS notification-permission prompt. | Permission was already decided. | `result` (`granted`/`denied`) |
| `notification_opened` | The tester taps a reminder notification while the listener is registered (see gaps). | Notification delivered but not tapped. | `kind` |
| `landing_viewed` | Home/onboarding screen rendered (existing). | Onboarded users are redirected straight to `/drill`. | `isOnboarded` |
| `$pageview` / `$pageleave` | Every client-side route change (`capture_pageview: "history_change"`). | — | — |
| `$autocapture` | Clicks. **Element text is masked** (`mask_all_text`); input values are never captured. | — | — |

Quiz funnel (from web 2026-12-23): `quiz_viewed` = page opened, `quiz_started` with `trigger: "button"` = tapped Start, then `quiz_answered` (`questionIndex` 0–9) and `quiz_completed`. Before that date `quiz_started` fired on page load, so only count it when `trigger = 'button'`. `quiz_completed.score` was one too high when the last answer was right.

Links are told apart by `utm_source` / `utm_campaign`, which PostHog records by itself. In use: `text/friends` (personal texts), `facebook/quiz-test-1` (paid ad test).

`android_app_link_clicked` = tapped "Get the free Android app" (`from`: `quiz`); shown only on Android phones using the website.

Existing events kept unchanged: `result_viewed`, `quiz_shared`, `panic_mode_used`, `upgrade_*`, `purchase_*`, `signin_*`, `install_prompt_*`, settings toggles, `streak_milestone`, `bookmark_added`, `conversion_interstitial_*`.

**Never sent:** scenario/message text, help-wizard free text, emails, names, error messages, passwords, phone numbers. Signed-in users are identified by Firebase UID only. Session replay is disabled in code (`disable_session_recording: true`) regardless of the project setting.

## 3. Identity

- **Anonymous ID** lives in WebView localStorage (`persistence: "localStorage"`). It survives app relaunch, backgrounding, and app updates.
- **Sign-in** → `identify(firebaseUid)` merges the anonymous history into the UID's person. **Sign-out during the app run** → `reset()` (new anonymous ID, so the next person on a shared device is separate).
- Limitations:
  - **Reinstall / Clear storage**: new anonymous ID and lost `pilot_code`. The tester shows up as a new person unless they re-enter their code, or sign in with the same Google account. **Use `pilot_code` as the tester key in all pilot queries**, not `person_id`.
  - **Shared device without sign-in**: two people look like one person. Ask testers not to share devices during the pilot.
  - **Sign-out then sign back in**: history before sign-out stays on the UID. Activity while signed out goes to a new anonymous person (still carrying `pilot_code`).
  - **Opt-out** (Settings → Analytics OFF): nothing is sent. Respect it, and record that tester as "not measurable" rather than "not returned".

## 4. Excluding developer / QE traffic

Traffic is marked `is_internal = true` and gets person property `$internal_or_test_user` when either of these holds:
- it's the `npm run dev` build (`build_env = development`), or
- the device has a pilot code starting with `DEV` or `QE` (e.g. `DEV1`, `QE-KM`), or was opened once with `?internal=1` (web).

Playwright runs (`navigator.webdriver`) **never initialise PostHog**. They record events in `window.__scamgymAnalytics` instead.

Recommended (you, in PostHog. Not done, and no access was used):
1. Project settings → *Filter out internal and test users*: add `is_internal` = `true` (event property) and `build_env` = `development`. **Do not add a "host contains localhost" rule.** The Android app is served from `https://localhost` and that rule would drop every real tester.
2. Better still: create a separate PostHog project for development and put its key in `.env.development.local` (Next.js uses it only for `next dev`).

## 5. Pilot testers and recruitment sources

- Give each consenting tester a code (`P01`–`P05`) and enter it in **Settings → Data → Pilot tester code** during setup (10 seconds, no onboarding change).
- Keep the recruitment source and consent date in the roster ([pilot-roster.csv](pilot-roster.csv)), not in the app. Optional: web links may carry `?pilot=P03&src=flyer`, and that `src` lands in `pilot_source`.
- The code is pseudonymous. Never put names or initials in it.

## 6. Metric definitions

Base filter for every metric: `pilot_code IN (roster)`, `is_internal = false`, `build_env = 'production'`, `timestamp >= pilot start`. **Activity** means any of `app_opened`, `drill_started`, `drill_completed` (not `$pageview`/`$autocapture`).

| # | Metric | Numerator | Denominator |
|---|---|---|---|
| 1 | **Activation** | Testers with ≥1 `drill_completed` | Testers who installed and opened (≥1 `app_opened`) |
| 2 | **Start → completion funnel** | Testers at each step: `app_opened` → `drill_started` → `drill_completed`. Also practice-level: completed `practice_id`s / started `practice_id`s | Previous step |
| 3 | **Return** | Activated testers with any activity on a `local_date` **later than** the `local_date` of their first `drill_completed` | Activated testers |
| 4 | **Meaningful return** | Activated testers with another `drill_completed` on a later `local_date` | Activated testers |
| 5 | **7-day return** | Activated testers with activity on local days D+1 … D+7, where D = local date of first completion. Same-day activity never counts. | **Eligible** testers only (row 6) |
| 6 | **Observation eligibility** | A tester is eligible for #5 once `now() ≥ first_completion_timestamp + 8 days`. This guarantees local day D+7 has fully ended in any timezone, with ~1 day for delayed or offline events. Before that they are **"still in window"**, never "non-returner". | — |

## 7. Queries (PostHog → SQL editor, HogQL)

Replace the date and code list. These have not been run against your project. Check the first result by hand against the Activity tab.

```sql
-- Per-tester pilot table: activation, return, meaningful return, 7-day status
WITH base AS (
  SELECT
    toString(properties.pilot_code) AS tester,
    event,
    timestamp,
    toDate(toString(properties.local_date)) AS d
  FROM events
  WHERE timestamp >= toDateTime('2026-12-01 00:00:00')
    AND toString(properties.pilot_code) IN ('P01','P02','P03','P04','P05')
    AND toString(properties.is_internal) != 'true'
    AND toString(properties.build_env) = 'production'
    AND event IN ('app_opened', 'drill_started', 'drill_completed')
),
firsts AS (
  SELECT
    tester,
    minIf(timestamp, event = 'app_opened') AS first_open_at,
    minIf(timestamp, event = 'drill_started') AS first_start_at,
    minIf(timestamp, event = 'drill_completed') AS first_done_at,
    argMinIf(d, timestamp, event = 'drill_completed') AS first_done_day,
    countIf(event = 'drill_completed') AS completions
  FROM base
  GROUP BY tester
)
SELECT
  f.tester,
  f.first_open_at,
  f.first_done_at,
  f.first_done_day,
  f.completions,
  f.completions > 0 AS activated,
  countIf(b.d > f.first_done_day) > 0 AS returned,
  countIf(b.event = 'drill_completed' AND b.d > f.first_done_day) > 0 AS meaningful_return,
  minIf(b.timestamp, b.d > f.first_done_day) AS first_return_at,
  multiIf(
    f.completions = 0, 'not activated',
    countIf(b.d > f.first_done_day AND b.d <= addDays(f.first_done_day, 7)) > 0, 'returned within 7d',
    now() < f.first_done_at + INTERVAL 8 DAY, 'still in window',
    'no return within 7d'
  ) AS seven_day_status
FROM firsts f
LEFT JOIN base b ON b.tester = f.tester
GROUP BY f.tester, f.first_open_at, f.first_start_at, f.first_done_at, f.first_done_day, f.completions
ORDER BY f.tester
```

The summary is read off the five rows: `activated` x of 5 that opened, `returned` y of x, `seven_day_status` counts by value, with "still in window" kept as its own bucket.

```sql
-- Practice-level drop-off (started vs completed practice_ids)
SELECT
  toString(properties.mode) AS mode,
  uniqIf(toString(properties.practice_id), event = 'drill_started') AS started,
  uniqIf(toString(properties.practice_id), event = 'drill_completed') AS completed
FROM events
WHERE timestamp >= toDateTime('2026-12-01 00:00:00')
  AND toString(properties.pilot_code) IN ('P01','P02','P03','P04','P05')
  AND toString(properties.is_internal) != 'true'
  AND event IN ('drill_started', 'drill_completed')
GROUP BY mode
```

**Dashboard (optional, not created).** If you want one: Product analytics → New dashboard "Pilot". Add (a) the two SQL insights above, (b) a Funnel `app_opened → drill_started → drill_completed`, aggregated by unique users, 1-day conversion window, broken down by `pilot_code`, filtered `is_internal ≠ true`. Don't rely on the built-in Retention insight for this pilot. It uses project-timezone days, not `local_date`, and its denominators don't apply eligibility.

## 8. Reminders and attribution

There is **already an automated reminder**: `vercel.json` sends a push to every registered token daily at **18:00 UTC**. Any tester whose `push_permission_result = granted` gets a nudge every day. Don't call any return by such a tester "unprompted".

Keep a manual log of every human nudge (text, call, in-person) in [pilot-reminder-log.csv](pilot-reminder-log.csv): `participant_code, reminder_at_utc, channel, note`.

Label each tester's **first return** (`first_return_at` from the query):
- **before recorded reminder**: push not granted, and no manual reminder logged between first completion and `first_return_at`.
- **after reminder**: a manual reminder was logged before `first_return_at`, or push was granted and at least one reminder send happened (daily 18:00 UTC until 2026-12-23, then Mondays 15:00 UTC) between first completion and the return. If `notification_opened` / `trigger: "notification"` is present, it's direct evidence of a reminder-led open.
- **unknown**: push status unknown (no `push_permission_result` event), or the log is incomplete for that window.

This labelling is descriptive. "After reminder" does not mean the reminder caused the return, and "before reminder" doesn't prove intrinsic motivation.

## 9. Verifying on an Android device

Use an internal build with a `DEV…` pilot code, so you can see events in PostHog **Activity** (filter `pilot_code = DEV1`) without polluting results. For raw traffic, `adb logcat | grep -i chromium` or `chrome://inspect` (requires `webContentsDebuggingEnabled: true` in a debug build only).

| Check | Steps | Expect |
|---|---|---|
| Cold start | Force-stop, launch | 1× `app_opened` `trigger=cold_start`, `app_version` = gradle version |
| First practice | Fresh install → onboarding → answer first drill | `drill_started` then `drill_completed` with same `practice_id`, plus 1× `first_practice_completed` |
| Relaunch | Force-stop, launch | Same `distinct_id` as before (Activity → person), no new `first_practice_completed` |
| Background / resume | Home button, wait 30 s, reopen | `app_backgrounded`, then `app_opened` `trigger=resume`, `background_sec≈30` |
| No double start | Open drill → Settings tab → back to Drill | No second `drill_started` for the same drill |
| Offline / reconnect | Airplane mode → complete a drill → disable airplane mode **without closing the app** | Events arrive after reconnect (SDK retries in memory up to 10× and flushes on `online`) |
| Offline + kill | Airplane mode → complete a drill → force-stop → reconnect → relaunch | **Expected loss.** The retry queue is in memory only, so those events never arrive. Note it as a known gap. |
| Pilot code | Settings → enter `p03` → Save code | Shows `Saved: P03`; later events carry `pilot_code=P03` |
| Opt-out | Analytics OFF → complete a drill | Nothing new in Activity |
| Notification | Grant push, wait for the Monday 15:00 UTC push, tap it | `notification_opened` (if listener registered, see gaps), then `app_opened trigger=notification` |

**Verified locally (Playwright, desktop + Pixel-5 emulation, dev server):** firing rules for `app_opened` (cold/resume), `app_backgrounded`, `drill_started`/`drill_completed` `practice_id` matching, single `first_practice_completed`, session `session_id` and no duplicate on reload, pilot-code validation, no sensitive property keys, zero PostHog requests under automation. **Still needs device + production verification:** real delivery to PostHog, WebView visibility events on real pause/resume, offline behavior, notification attribution, version string on the installed build.

## 10. What app analytics cannot see

Analytics starts only after the app's JavaScript runs. It sees nothing about finding the Play Store listing, opt-in to the internal/closed testing track, Google account mismatches, "app not available", download/install failures, permission confusion, or someone who installed and never opened. It also can't see *why* someone stopped, confusion that didn't produce a click, or reminders from other apps or people.

**Observation checklist for each tester (facilitator fills in, 1 row each):**
1. Date/time invite sent; channel.
2. Could they open the test opt-in link? (Y/N, what blocked)
3. Found the app in Play Store with the right Google account? (Y/N)
4. Install completed? Time from invite to install.
5. First open: did they understand what to do within ~30 s? (watch or ask)
6. Pilot code entered (by whom)?
7. Notification permission: granted / denied / not asked.
8. Completed first practice in the setup sitting? Any hesitation points?
9. Day-3 and day-8 check-in: "Have you opened it since? What made you open it?" Record their words, don't lead.
10. Any reinstall, device change, shared device, or opt-out (they make the analytics row unreliable).

## 11. Known gaps

- Offline events are lost if the app is killed before reconnecting (SDK has no persistent queue).
- `app_backgrounded` may not be delivered if Android kills the WebView soon after pausing; visits can look open-ended.
- Push listeners are registered only when the Home screen runs `initPushNotifications`. From 1.0.17 onboarded users land on Home (no redirect to `/drill`) and a reminder tap opens Home, so `notification_opened` should be reliable from then on.
- `first_practice_completed` re-fires after reinstall. Pilot queries use the earliest `drill_completed` per `pilot_code`, which is unaffected.
- IP-based geolocation is still applied by PostHog unless the project's IP capture setting is disabled (project setting, not changed).
- The privacy page says no personal information is sent. That's now true of event content, but the Firebase UID, pilot code and (by default) IP still reach PostHog. Review the wording.
