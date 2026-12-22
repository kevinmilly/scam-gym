# Review input manifest · R001

- Run ID: R001 (first run of kit 1.2-sg)
- Assigned persona ID and path: one per report; see the reviewer's own prompt. Roles in this round: U01, U03, C03 (two-stage first use + assessment); E01, E03, E05, E06, E07 (audit).
- Mode: simulation (U01, U03, C03) · audit (E01, E03, E05, E06, E07)
- Requested review scope: the core practice loop (first launch, onboarding demo, practice item, answer, result screen, next round), Stats, Settings, Pro screen, Help, privacy and account-deletion pages; the full content bank for E03.
- Target audience: general population with emphasis on older adults
- Git commit / app version / build ID: commit `bafd1b3`, app 1.0.11 (versionCode 12). Static bundle in `out/` built from that commit (same bundle the Android app ships).
- Device / OS / emulator / test configuration: Playwright Chromium with phone emulation (Android user agent, touch, 360–412 px wide) and WebKit (iPhone user agent, 390 px) served from `out/` on localhost. All network outside localhost blocked (no analytics, sign-in or payments leave the machine). The Android emulator was not used in this round.
- Screen dimensions / font size / assistive settings: U01 and C03 393×851 at 100% text; U03 412×915 at 200% text (root-font scaling, approximate to Android font scale). Sweep: 360/390/412 px × 100/130/200% text. No screen reader run in this round.
- Account / fresh install / reset state: fresh storage for every first-use run and every sweep scenario; no account.
- Network environment: localhost only.
- Provided user-visible artifacts: first-use screenshots `S01…` and `trace.jsonl` per simulated user; sweep screenshots in `audit/runs/R001/sweep/shots/` (every screen at chromium-390-t100, plus any screen with a layout finding).
- Audit-only source and test access: read-only access to the repository (`app/`, `components/`, `lib/`, `data/drills.json`, `tests/`, `android/`, `docs/`), the sweep report `audit/runs/R001/sweep/report.md` and `issues.json`. Experts may run `node audit/driver.mjs` on their assigned port for live checks and may run read-only commands. Do not edit source, data or tests.
- Analytics aggregates and definitions: none supplied for this round (pilot is about 6 installs; see `docs/ANALYTICS.md` for the event plan).
- Intended product behaviors: `docs/scam-gym-personas/product-context.md`.
- Proposal / alternatives: n/a.
- Unavailable surfaces, known constraints: Play Store listing page, real Android device, TalkBack, Google sign-in, Play Billing / Stripe purchase flows, push notifications, PostHog dashboards. Mark them NE.
- Allowed tests / safety boundaries: local only; no production writes, no real accounts, no purchases, no requests to external hosts, no genuine scam links.
- Time budget: one session per reviewer.
- Independent report output path: `audit/runs/R001/reviews/<persona ID>.md`

- Primary question: Can the intended audience, older adults in particular, use the core practice loop unaided, and does it teach accurate, safe habits without harming trust or dignity? Success condition: no verified S0/S1 in the core loop for the evaluated configurations.
- Run type and isolation used: separate agent context per role; first-use simulators had only their card and the live driver; experts did not see each other's reports. Prompts cannot enforce filesystem isolation; any accidental exposure must be reported in the reviewer's report.
- Trace ID and screen IDs in reveal order: per simulated user, `trace.jsonl` in their folder.
- Scripted follow-up probes: none in first use.
- Applicable scope and gates: Core accessibility (E07, E01, U03), Educational accuracy (E03), Data protection (E06), Core reliability (E05). Claims gate partially (store listing not supplied; in-app copy and privacy page are in scope).
- Existing baseline or comparator: none (first run). Earlier ad-hoc QA notes exist in `ISSUES.md` and `UX_AUDIT.md` but are not authoritative.
- Decision threshold: n/a.
