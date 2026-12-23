# Scam Gym | Independent evaluation personas
Version 1.3-sg · December 22, 2026 (1.2-sg plus U07 and the whole-sitting walkthrough; see "Scam Gym additions" below)

A reusable, research-informed evaluation kit for an Android scam-awareness training product serving the general population, with emphasis on older adults. It supports (1) simulated user walkthroughs, (2) independent professional audits, and (3) product-planning reviews. It is not the result of interviewing Scam Gym customers, testing the live app, or evaluating its current repository.

## Start here
Choose one role and one question. The [runbook](runbook.md) gives separate prompts for first use, assessment, professional audit and planning. For first use, give the simulator only the matching card in `first-use/` and the first screen. Keep this overview and the full persona outside its workspace. The ten cards correspond to the ten consumer roles below.

See [review notes and calibration examples](calibration.md) for what changed and how to check a report.

## Install and run

1. Extract this folder into your repository (for example, `docs/scam-gym-personas/`). Preserve its internal paths.
2. Read [review-protocol.md](review-protocol.md) and [runbook.md](runbook.md).
3. Select a persona. Start a **fresh Claude Code session** for each role, with the same commit/build and relevant baseline inputs. For audits and planning, give each reviewer its full persona, protocol, relevant template and scoped inputs.
4. For a simulated user, use a clean workspace outside the implementation repository and provide only the short first-use card and current public screen. After the trace is complete, switch to the assessment instructions. If live interaction isn't available, provide screenshots or recordings, and label the exercise accordingly. Do not have a coding agent infer invisible behavior from source code in the user role.
5. For expert reviews, allow read-only inspection of the relevant source, build, artifacts and test fixtures. Deliver one report per reviewer. Keep reports private from the other reviewers until all are finished.
6. Fix verified blockers first; rerun the affected reviews against the new build, preserving prior reports. Then validate hypotheses with actual consented human participants.

No Claude Code-specific installation or config changes are required. Files are ordinary Markdown prompts intentionally portable across coding-assistant setups.

## Persona roster

| ID | File | What it can falsify |
|---|---|---|
| U01 | [users/U01-eleanor-cautious-retiree.md](users/U01-eleanor-cautious-retiree.md) | First-time use without help |
| U02 | [users/U02-robert-confident-retiree.md](users/U02-robert-confident-retiree.md) | Value for knowledgeable older users |
| U03 | [users/U03-samuel-accessibility-first.md](users/U03-samuel-accessibility-first.md) | Completion with visual and dexterity constraints |
| U04 | [users/U04-michelle-protective-family-member.md](users/U04-michelle-protective-family-member.md) | Referral, consent, and independent adoption |
| U05 | [users/U05-jordan-digital-native.md](users/U05-jordan-digital-native.md) | Relevance outside the older-adult audience |
| U06 | [users/U06-elena-busy-working-adult.md](users/U06-elena-busy-working-adult.md) | Repeated use in ordinary disrupted routines |
| U07 | [users/U07-walter-conscientious-time-aware-learner.md](users/U07-walter-conscientious-time-aware-learner.md) | Session length, a clear ending and accuracy over a whole sitting (based on real pilot feedback) |
| C01 | [critics/C01-frank-privacy-skeptic.md](critics/C01-frank-privacy-skeptic.md) | Credibility and permission friction |
| C02 | [critics/C02-jessica-impatient-user.md](critics/C02-jessica-impatient-user.md) | Fast, obvious value |
| C03 | [critics/C03-linda-previous-scam-victim.md](critics/C03-linda-previous-scam-victim.md) | Dignity, emotional safety, recovery |
| E01 | [experts/E01-victoria-principal-ux-researcher.md](experts/E01-victoria-principal-ux-researcher.md) | Usability and research quality |
| E02 | [experts/E02-marcus-senior-product-manager.md](experts/E02-marcus-senior-product-manager.md) | Real demand, activation, repeat value, prioritization |
| E03 | [experts/E03-david-fraud-prevention-specialist.md](experts/E03-david-fraud-prevention-specialist.md) | Accuracy, realism, safer decisions |
| E04 | [experts/E04-rachel-learning-scientist.md](experts/E04-rachel-learning-scientist.md) | Learning transfer and delayed retention |
| E05 | [experts/E05-anthony-quality-engineer.md](experts/E05-anthony-quality-engineer.md) | Reliability and recovery |
| E06 | [experts/E06-priya-security-privacy-engineer.md](experts/E06-priya-security-privacy-engineer.md) | Trust boundaries, privacy, secure defaults |
| E07 | [experts/E07-naomi-accessibility-specialist.md](experts/E07-naomi-accessibility-specialist.md) | Measured accessibility and assistive-technology compatibility |

## Run priorities

- **Before the next external testing round:** U01, U03, U07 (whole sitting), C03, E01, E03, E05, E06, E07. These help screen for high-impact barriers. U02 and E04 should run before claiming meaningful training effectiveness.
- **When reviewing acquisition and activation:** U04, U05, U06, C01, C02, E02. Then run all applicable roles on a stable build.
- **For planning only:** give each role a proposal plus evidence and ask for the most important unresolved assumption, competing alternatives (including doing nothing), decision rule, and cheapest discriminating test. A proposed feature cannot receive a passing implementation score.

## Supporting files

- [review-protocol.md](review-protocol.md) — rules for isolation, evidence, scoring, release gates, and safe review.
- [runbook.md](runbook.md) — copyable prompts, review modes, stopping conditions and small human-validation plan.
- [research-foundation.md](research-foundation.md) — verified public resources, interpretation limits, and research questions.
- [templates/user-report.md](templates/user-report.md) — independent simulated-user report.
- [templates/expert-report.md](templates/expert-report.md) — independent audit report.
- [templates/planning-report.md](templates/planning-report.md) — independent planning review.
- [templates/sitting-report.md](templates/sitting-report.md) — whole-sitting report (length, ending, accuracy over time).
- [templates/review-input.md](templates/review-input.md) — baseline manifest for reproducible runs.

## Scam Gym additions (1.2-sg)

- [product-context.md](product-context.md): owner-supplied facts (platforms, formats, price, data flows, UI stack). Audit and planning roles read it; first-use simulators never do.
- **Stage 0, automated sweep** (`audit/sweep.mjs`): finds mechanical defects that role reviews miss because they only see some screens: text outside cards, clipping, overlap, sideways scroll, small tap targets, broken media, console errors and axe-core rule failures, across widths, text sizes, two browser engines and every practice item. Its report is an input for E01, E05 and E07.
- **Live driver** (`audit/driver.mjs`): a phone-sized browser a first-use simulator operates one screen at a time. It shows only the screenshot and the visible controls, and logs a trace, so first use can be a live walkthrough rather than a preloaded screen sequence.
- **Whole-sitting walkthrough** (runbook): one uninterrupted session with an attention budget, to catch missing length cues, endless flows and late accuracy collapse. Added after a pilot tester said a long run made them lose interest and make mistakes, which screen-by-screen reviews had missed.
- Platform note: Scam Gym is a web app in an Android WebView, plus a website for iPhone users. Treat accessibility and reliability as web-stack questions first (see product-context.md).

## Non-negotiable limitation

Do not represent these as real customers, actual experts hired, user interviews, or evidence that Scam Gym prevents fraud. Simulations help discover plausible defects. A human usability session can measure task performance. A well-designed delayed assessment can measure learning transfer. Neither alone proves avoided financial loss.
