# R001 combined report · Scam Gym 1.0.11 (commit bafd1b3)

Run date: 2026-12-22. Kit 1.2-sg. Owner synthesis of 8 independent reports plus the Stage 0 sweep.
Individual reports: `reviews/U01.md`, `U03.md`, `C03.md`, `E01.md`, `E03.md`, `E05.md`, `E06.md`, `E07.md`. Sweep: `sweep/report.md`.
These are simulated reviews: plausible defects to fix and verify, not evidence about real users. Items marked **verified** were re-checked by the owner's assistant against code or data after the reports came in.

## Verdicts

| Role | Type | Verdict | Score (coverage) |
|---|---|---|---|
| U01 Eleanor, cautious retiree | simulated user | continue | 4/5 scored, no total |
| U03 Samuel, 82, 200% text | simulated user | continue | 4/5 scored, no total |
| C03 Linda, past scam victim | simulated user | continue | 70 (5/5) |
| E01 UX researcher | audit | HOLD | 50 (5/5) |
| E03 Fraud-prevention specialist | audit | BLOCK (two gates) | 50 (5/5) |
| E05 Quality engineer | audit | HOLD | see report |
| E06 Security & privacy | audit | PASS WITH CONDITIONS | 50 (5/5) |
| E07 Accessibility | audit | HOLD | 40 (5/5) |

Scores are per role and must not be averaged. Agreement across roles is counted once below.

## Fix first (verified, high consequence)

1. **Lessons that teach the wrong thing.**
   - Onboarding demo: message from "MegaShop / megash0p-secure-login.com", but the revealed red flag says "Domain mismatch (amaz0n vs amazon)" (`app/page.tsx:265`). Every new user sees it. Raised independently by U01, U03, C03, E01, E05, E07. **Verified.**
   - First-drill candidate `bank_fraud_d1_gen_001` (about 1 in 6 new users get it first): message says "National Trust Bank", but the flags and explanation cite an "Amerrica" misspelling and "bankofamerica.com" that aren't in the message (E01). **Verified.** Same leftover-rename pattern as the Wells Fargo fix in 5e86392.
   - About 90 items with half-finished brand replacement: real phone numbers and domains (Apple, Google, Bank of America, Verizon, T-Mobile), a real Chase routing number, "Tax Agency.gov", a legit item from columbia.edu under a fictional college name (E03). Needs a scripted scan plus a fix pass.
   - `comp_email_crypto_invest_vs_legit_001`: the "legit" half is a pig-butchering crypto pitch ("my uncle in Hong Kong taught me… $500 to $3,200 in three weeks"). Users who correctly call it a scam are marked wrong (E03). **Verified.**
   - Two legit items claim a card's last 4 digits prove a message is genuine (E03).
2. **Invented statistics shown as fact.** "This one fools N% of people" comes from a hard-coded table commented "seeded; replace with real stats post-launch" (`app/result/page.tsx:29-48`). E03, E01. **Verified.** Remove, or reword as clearly illustrative, until real data exists.
3. **Pro 10-round session.**
   - Submit hidden under the bottom nav: the nav hides only when the path is exactly `/session`, but the static build uses `/session/` (`components/BottomNav.tsx:17`). The same check means no nav tab ever shows as active. Also explains 6 of 7 existing Playwright failures against `out/` (E05). **Verified.**
   - Session summary counts wrong answers under 70% confidence as "Right + sure" (`app/session/page.tsx:205-208`: everything not overconfident-miss or cautious-win falls into wellCalibrated) (E05). **Verified.** After a reload mid-session it summarises only the items answered since.
4. **Large text breaks the core screens** (all at emulated 130–200% text; confirm on the Android emulator with system font size raised). This is the class of bug the owner spotted.
   - Long words and web addresses in message cards run past the card and are hidden with no way to scroll (`components/MessageCard.tsx`: overflow hidden, no word-break) (E07 measured 40–257 px; sweep; U03).
   - The 95% confidence button runs off-screen; "Dead certain" sits under the wrong buttons (U03, E07, sweep).
   - "You were overcautious" headline overflows its card (E05, E07, sweep).
   - At 200% the pinned Next-round panel plus nav covers about half the result screen and part of the warning signs is never seen (U03).
5. **Free users lose the safety advice.** After 3 explanations a day, a wrong answer shows "You were at risk" with no warning signs and no "What to do" (E01 live, E03). Reloading or going back re-charges an explanation; one item used all 3 (E05). Recommendation from reviewers: always show the safe action, gate only the deeper detail.
6. **"What gave it away?" picker** silently allows only one choice; a second tap clears the first, then the result says the user missed the key flag they had picked first (C03). Tapping Scam on spot-the-flag items inserts the list above the answer controls and pushes them about 660 px down (C03, E01).

## Fix next

- **Wording and feedback logic.**
  - Right at 70% ("Pretty sure") is labelled "Right, but unsure" because well-calibrated needs ≥85% (`lib/scoring.ts:30`) (U01). **Verified.**
  - "This is when scams get people" shown to someone who wrongly flagged a real message (E01).
  - One legit item says "Safe to tap the link" next to "Never click links in unexpected shipping texts" (E01).
  - Jargon in explanations ("registered alphanumeric sender ID", "transactional email domain"); "delivery toll" tag on non-toll messages; "This just hit your inbox" on a text (U01).
  - 120 "What to do" texts say to search for the company, which the app's own content shows can lead to fake support numbers via search ads (E03). Prefer "use the number on your card / the official app".
  - Absolute claims ("bank alerts always come from short codes", ".gov only", "No risk from this message") (E03, C03).
  - Little guidance for someone who already clicked, paid or shared a code (E03).
- **Privacy and disclosures** (E06).
  - The "someone is contacting me" help wizard sends the user's situation (channel, what is being asked for, "happening right now") to PostHog; not mentioned on the privacy page.
  - Settings tells signed-in users "no personal information is stored on our servers", but email is stored in Firestore.
  - "Reset all data" leaves vault entries and the Pro token.
  - Notification permission is requested from Home after onboarding, there is no reminders switch, and push tokens aren't linked to accounts, so the delete-account page's promise to delete the reminder token can't be kept.
  - `play-store/data-safety.md` in the repo is stale (the live Play form was corrected on 2026-12-21); update the file so it can't mislead.
  - Pro status: client trusts any token of the right shape; email restore grants Pro to anyone who types a buyer's email and reveals whether that email bought. Low money at stake, but worth closing.
  - **Decisive open check:** Firestore security rules aren't in the repo. If one signed-in user can read another's `users/*` document, this becomes HOLD or BLOCK.
- **Accessibility** (E07).
  - Results aren't announced to screen readers: focus drops to the page body after Submit / reveal / Next, every page title is "Scam Gym", no live regions or headings on drill and result screens.
  - Contrast: white on orange Submit/Next 2.71:1 (2.28:1 dark mode); "If this were real…" label 2.66:1; "(you missed this)" 2.01:1; "+N points" 2.54:1. axe flags color-contrast on most screens.
  - Comparison A/B buttons expose no selected state and read the whole message as their name; result flag chips expose no state; Settings switches are named "ON"/"OFF".
  - Small targets: "Report a problem with this question" (214×18), interstitial close icon (20 px), home "Dismiss" (34 px).
- **Reliability** (E05).
  - Streak and daily reset use UTC dates (US Eastern users see wrong streaks; countdown off by 5 hours).
  - Browser back is trapped on the result screen; Android hardware back not yet tested.
  - Offline on the website, a submitted answer is saved but the result is replaced by the offline page.

## What holds up (several roles)

- No account, permission or paywall before the first practice item; no personal details asked.
- Every drill is marked "Simulated training message — never use any links or numbers shown"; links can't be clicked.
- Verdicts always come in words, not colour alone; phone-call drills have transcripts; reduced motion is respected.
- The whole loop can be completed by keyboard at 100% and 200% text, with a visible focus ring and skip link.
- The free single-item loop is reliable: double-tap Submit saves once, progress survives reloads, all 756 servable items render and can be answered.
- 74 of 75 sampled labels are defensible; good coverage of newer threats (voice cloning, deepfakes, invoice fraud); flagging a real message counts as overcautious, not dangerous.
- All three simulated users would continue; none felt talked down to.

## Not covered in R001

Real Android device or emulator (hardware back, system font scale, app killed and restored), TalkBack and Switch Access, Google sign-in, purchases, notifications, the Play listing page, and any consumer-role walkthrough of a wrong answer (none of the three simulated users answered wrongly; experts covered those screens).

## Recommended next steps

1. Fix the "Fix first" list (content fixes are mostly data edits; the nav, summary and overflow fixes are small code changes).
2. Run the decisive checks: Firestore rules with a second test user; on the emulator, raise system font size and repeat a drill; start a Pro session and submit item 1; press hardware back three times from a result screen.
3. Rerun as R002 with the same roles, keeping R001 reports for comparison. Add a scripted wrong-answer probe for Eleanor and Linda.
4. Sweep improvements from E05: the bottom-bar check skips fixed elements (it missed the hidden session Submit); print the URL of 404s (the recurring one is a harmless prefetch filename mismatch); suppress false positives on blurred locked previews.

## Fix status (2026-12-22, uncommitted)

Fixed: onboarding demo warning sign; `bank_fraud_d1_gen_001`; ~95 drills with real-brand domains, phone numbers (now 555-01xx) and the real routing number; crypto comparison pair (legit half rewritten as a genuine safety notice); last-4 and "safe to tap/click" lessons; columbia.edu/youtube.com legit items; invented "fools N%" line removed; session nav hidden on `/session/` and active tab now works; session summary counts all four outcomes and survives reloads; message text and long words wrap at large text; confidence buttons wrap and always show their label; result footer unpins when tall; result headline fits; free users always see "What to do"; reloads no longer use up free explanations; spot-the-flag picker says "Pick one", is a radio group, and sits below the verdict buttons.
Verified: validator clean, 107/107 Playwright (chromium), browser check of large-text drill, gated result and Pro session, sweep R002 (drills with layout findings 222 → 172).
Still open: "Fix next" list above; home Daily Challenge card and Stats tabs overflow at 200% text; Android emulator checks; Firestore rules.

## Fix status (2026-12-22, second pass, uncommitted)

Fixed from "Fix next":
- Wording: 70% "Pretty sure" and up now counts as "Right, and you knew it"; confident false alarms get their own line instead of "This is when scams get people"; the drill prompt matches the channel (text, email, message, call); category tags use plain names ("Delivery or toll", "Verification code"); jargon ("alphanumeric sender", "transactional email domain") and absolute claims ("No risk from this…", "Bank alerts always come from short codes") rewritten in 23 places; 66 "What to do" texts that said to search for the company now point to the official app, a saved bookmark or the number on the card; one real charity name removed.
- Already responded: scam results now have "Already replied, paid or shared a code?" with concrete steps (bank via card number, change password, ReportFraud.ftc.gov, police if a courier is coming).
- Privacy: help-wizard analytics disclosed on the privacy page; Settings no longer says nothing personal is stored; Reset all data clears every Scam Gym key except a Pro purchase and deletes the reminder token; new Daily reminder switch (off deletes the token server-side via DELETE /api/push-token); delete-account page explains tokens are removed from the phone; play-store/data-safety.md rewritten to match the approved form.
- Pro: website restore now requires Google sign-in and uses the Google-verified email (no typed email, no hard-coded admin email; admin Pro needs ADMIN_EMAILS set in Vercel).
- Accessibility: result heading takes focus and each page has its own title; drill screen has a heading; orange buttons use navy text (6.1:1); small coloured labels use darker tokens; comparison A/B are a radio group with short names; Settings switches are named; Stats tabs are a tablist that wraps at 200% text; small close/report buttons are 44px.
- Reliability: streaks, Daily Challenge and free-explanation counts use local dates, not UTC; Back from the result screen goes Home instead of being trapped; the service worker caches the practice pages so an offline answer still shows its result.

Found during this pass (not in R001): the Android app's calls to scamgym.com (purchase verification, restore, reminder token) were blocked by the browser cross-origin check (no CORS headers, and the bare domain redirects). Fixed with CORS headers for the app origin in vercel.json and API_BASE = https://www.scamgym.com. Needs Android 1.0.13 to reach phones.

Checked: Firestore refuses unauthenticated reads of `users` and `push_tokens`. Still open: whether one signed-in user can read another's `users` document (needs a second test account), Android emulator checks (system font size, hardware back, TalkBack), and three pre-existing lint errors (unescaped apostrophes).
Verified: validator clean, brand check clean, 106/106 Playwright (chromium), browser checks of result focus/title, false-alarm copy, help section, Stats tabs at 200%, Settings switch names; mobile build passes.
