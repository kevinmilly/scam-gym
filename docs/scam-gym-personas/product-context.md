# Scam Gym product context (owner-supplied facts)

Added in kit version 1.2-sg. This replaces the generic "features unknown" assumption for **audit and planning** roles.
**Never give this file to a first-use simulator.** Consumer roles may read it only after their trace is frozen,
and only the "What users can see" section.

## What users can see

- **What it is:** a practice app. Users read (or listen to) simulated messages and decide "Scam or legit?", then say how sure they are. It does not scan, block or read real messages, calls or email.
- **Where it runs:** the Google Play app "Scam Gym: Scam & Phishing Test" (Android), and the website scamgym.com, which iPhone users add to their home screen.
- **Practice formats (813 items):** text messages, emails, social DMs, phone calls (36 with recorded synthetic voices plus a transcript), link previews, multi-message threads, "which of these two is the scam?" comparisons, "spot the warning sign" items, fake social-media ads and fake news-style articles. Some items are real (legitimate), not scams.
- **After each answer:** a result screen saying right/wrong, how sure they were, how many people this item fools, then on request the warning signs, what to do, and more details.
- **Accounts:** optional Google sign-in (to keep progress across devices). The app works without an account.
- **Price:** free to practise. Pro is a one-time $9.99 purchase (Google Play billing on Android, Stripe on the web). Free users get 3 full explanations per day. Pro adds weak-spot practice, progress charts, full history, a 10-minute check-up mode, help scripts and saved rounds.
- **Reminders:** daily reminder notifications (Android only). Corrected after R001: the system permission prompt is requested from the home screen after onboarding, not from a reminders switch; there is no reminders switch in Settings.

## Implementation facts (audit and planning roles only)

- **UI stack:** Next.js 16 static export rendered in a Capacitor 8 Android WebView. There is no native Android UI apart from the shell. Accessibility is therefore web semantics (HTML/ARIA) read by TalkBack through the WebView; Android "Font size" maps to WebView text zoom. Native-only tools (Compose semantics, Espresso, Accessibility Scanner on native views) apply only to the shell. Use web tooling (axe-core, Playwright, Chrome remote debugging of the WebView) for the app itself.
- **Android permissions declared:** INTERNET (plus the notification permission merged from the push plugin), requested at runtime from the home screen after onboarding (see R001/E06).
- **Local storage:** progress in IndexedDB (Dexie, `ScamGymDB`) and `localStorage` keys prefixed `scamgym_`.
- **Network services:** PostHog analytics (anonymous ID, can be switched off in Settings), Firebase Auth + Firestore (only if signed in), RevenueCat / Google Play Billing (Android purchases), Stripe (web purchases), Vercel (website hosting and API routes).
- **Content:** `data/drills.json` (813 items). Fields include `ground_truth`, `red_flags`, `correct_red_flag_ids`, `explanation`, `safe_move`, `pattern_family`, `difficulty`.
- **Audience:** general population, emphasis on adults 50+. Pilot on Google Play Production with about 6 installs; web testers are family members.
- **Build for this run:** 1.0.11 (versionCode 12), commit `bafd1b3`.

## Test harness available in this repo

- `audit/serve.mjs`: serves the built static app (`out/`) on a local port. This is the same bundle the Android app ships.
- `audit/sweep.mjs`: automated sweep for mechanical defects (text outside cards, clipping, overlap, sideways scroll, small tap targets, broken media, console errors, axe-core accessibility rules) across screens, widths (360/390/412) and text sizes (100/130/200%), in Chromium and WebKit, plus an every-drill pass. Output goes to `audit/runs/<run>/sweep/`.
- `audit/driver.mjs`: an HTTP-controlled phone-sized browser used for live walkthroughs. It returns screenshots and visible controls only, and logs every action to a trace.
- **Text size emulation:** the harness scales the root font size. Android text zoom also scales fixed-pixel text, so results at 200% are approximate. Confirm material findings on the Android emulator (`adb shell settings put system font_scale 1.3`).
