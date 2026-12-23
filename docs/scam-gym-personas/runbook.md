# Claude Code runbook · 1.1

Run one role per fresh context. Give each role a separate report path. Keep prior reports outside the accessible workspace until the independent reviews are complete. A prompt cannot enforce filesystem isolation. Record the actual separation used. If a reviewer saw another report, flag the run as influenced.

## Stage 0 · automated sweep (Scam Gym)
Before any role runs, build the app (`npm run build:mobile`, which writes `out/`) and run `node audit/sweep.mjs --run R00N`. It writes `audit/runs/R00N/sweep/report.md`, `issues.json` and annotated screenshots. Give the report and screenshots to E01, E05 and E07 as authorized evidence. Never give it to a first-use simulator or to a consumer assessment.

## Live first use with the driver (Scam Gym)
Start `node audit/driver.mjs --port <p> --out <clean folder> [--text 200]`. The simulator works in a clean folder containing only its first-use card. It calls `GET /screen` to see the current screen and `POST /act` to tap a visible control, scroll or go back; each action returns the next screen. The driver writes `trace.jsonl` and numbered screenshots (S01, S02…), which are the frozen trace. The simulator must not read the repository, other folders or other reports.

## Whole-sitting walkthrough (Scam Gym)
Screen-by-screen reviews miss problems that build up over time: no visible length, no ending, accuracy falling as attention runs down. This mode runs one uninterrupted sitting with a persona whose card includes an attention budget (U07 has one; any card can borrow it).

Start the live driver on a fresh state and give the simulator only the card, for example `first-use/U07.md`:

```text
Read U07.md. Call GET /screen to see the first screen, then use the app as the card describes, one action at a time with POST /act. After every practice item, write your attention points. Stop at the first natural end, when your attention reaches 0, or at a payment or sign-in demand. Then write why you stopped, whether you knew the length in advance, and whether you would come back. Use only the materials supplied.
```

Assess the frozen trace in a new context with the full persona file and `templates/sitting-report.md`. Questions every sitting report must answer: when the length became visible, whether progress was visible on each item, what ended the sitting, and whether accuracy fell in the second half. Run it again as a returning user (onboarded state) when the change affects Home or the session flow.

Checklist for any new flow, before running the sitting: is the length shown before starting; is progress shown during; is there a deliberate end; can the person stop midway without losing face or streaks?

## First use · consumer or critic
Use a clean workspace outside the repository. Copy only the matching card and first approved screen. Use neutral screen IDs such as S01. Keep future states, filenames that hint at the answer, reviewer notes, checklists, full profiles and the answer key out of view. Reveal one matching screen after each choice. A complete recording or preloaded screen sequence supports a guided walkthrough only.

Example for Eleanor, with the card copied as U01.md and the first screenshot as S01.png.

```text
Read U01.md and examine S01.png. Follow the card. Record one choice and wait for the next screen. Preserve the sequence of choices. Use only the materials supplied for this task.
```

Save the trace unchanged when the task ends. If the choice leads to an unavailable screen, record the gap. Never steer the simulated user back to the expected path. A wrong-answer branch requested by the evaluator belongs in a separate scripted test.

## Assess the frozen trace · new context
Supply the relevant full profile, protocol, user template, sanitized manifest, trace and screens actually shown. Keep implementation details and answer keys out of this workspace.

```text
Assess the supplied trace using the assigned full profile and review-protocol.md. Write a single independent report following templates/user-report.md to the path in the manifest. Preserve first choices and distinguish any later scripted probes. Anchor observations to screens and trace steps. Label predicted reactions HYP. Score unsupported criteria NE. Include counterevidence. Zero findings is acceptable.
```

## Professional audit · one expert per session
Supply the assigned expert profile, protocol, expert template, manifest and authorized evidence. Use a separate output location. Example for the product manager from the kit directory.

```text
Read experts/E02-marcus-senior-product-manager.md, review-protocol.md, templates/expert-report.md and the completed manifest supplied for this run. Audit only the assigned scope using authorized evidence. Leave implementation unchanged. Challenge your strongest conclusion. Distinguish missing evidence from observed failures. Write one report to the manifest output path. Do not inspect peer reports. If no product evidence is available, list exactly what is missing and leave scores NE.
```

## Planning · any role
Provide the proposal, constraints, supporting evidence, full assigned profile, protocol and planning template. For a consumer role, supply only the user-facing version of the idea.

```text
Review the proposal independently through the assigned persona. Use templates/planning-report.md and review-protocol.md. Compare the proposal with a simpler option and doing nothing. State the decisive assumption, the cheapest test and evidence that would reverse the recommendation. Keep proposed thresholds separate from observed results. Write only the assigned report. Do not implement or score the proposed feature.
```

## Suggested initial execution
1. Create a manifest based on [templates/review-input.md](templates/review-input.md). Freeze the build and reset test state.
2. Collect a first-install/first-launch walkthrough, home screen, actual exercise states including a correct and incorrect response, any help/privacy screen, exit/resume behavior, and store listing where available. Collect accessible-mode evidence separately. If a feature is absent, label it absent rather than manufacturing it.
3. Run U01, U03 and C03 using the two-stage procedure above, and one U07 whole sitting (fresh and returning). If you have an authorized emulator/real-device tool, give each a clean session; otherwise use the walkthrough only.
4. Run E01, E03, E05, E06, E07, U02, E04 on the same baseline with role-appropriate access. Later add the other roles. Maintain separate files such as `reviews/R001/U01.md`, `reviews/R001/E03.md`. Do not disclose findings until each assigned report is submitted. The owner, not a reviewer, may compare.
5. Triaging: fix demonstrated safety or core-flow failures first. Assign testable owner actions to other findings; unresolved high-impact hypotheses become experiments. Rerun the relevant role against a new manifest, e.g. `R002`; retain the originals and do not silently revise scores.

## Mode variants
- **Artifact-only simulation:** give sequential visible screen evidence. Ask for the decision the persona would make *before* showing the next screen. Avoid telling the user where to tap or the answer. A recording cannot measure the persona's true speed; mark timing NE.
- **Expert audit:** permit read-only access to exactly what the role needs. Ask for commands actually executed and output; static evidence is not runtime reproduction. Use safe training fixtures only.
- **Feature planning:** give the actual problem statement, proposal, constraints and available measurements to each chosen role. Request independent critique using the planning template. Do not expose desired conclusions or other reviewer output. Example decisions: require account or not; introduce optional reminders; differentiate difficulty; invest in accessibility debt versus new scenarios.

## Baseline experiments with real users
Use AI reviews to reduce obvious friction before recruiting people. Proposed pilot, not a statistical or clinical study:

- Recruit a small diverse group (e.g., 5–8 older adults across digital confidence and accessibility needs, and 3–5 younger adults). Ask for consent. Use synthetic content and avoid collecting sensitive stories, real account details or screenshots of real scam communications.
- Use their own Android devices where feasible. Begin with the store listing/installation if relevant, then ask them to start and complete a training item without coaching. Ask what they think the app does and what action they would take if an example appeared in real life. Note completion, first incorrect action, requests for help, recovery, and stated reason for stopping separately. Record time only if measured and with consent.
- Immediately after practice, show novel synthetic examples containing both ambiguous/suspicious and ordinary legitimate requests, with a safe verification option. Record safe decisions, rationale, and confidence — not just binary scam labels.
- Invite a delayed repeat at roughly one week or another predeclared interval, with fresh but comparable examples. Treat small samples as directional. Do not claim that one-week performance proves reduced losses.
- For this first pilot, predeclare a decision rule: no unresolved core-flow/accessibility block; at least a predeclared share can complete the first at-value flow without assistance; repeated unsafe misconceptions trigger content revisions. For example, set an exploratory target of 4 of 5 unassisted completions in a five-person older-adult pilot before observing results. Keep the counts separate by cohort and report every blocker even when the target is met. Report counts/denominator and qualitative reasons, not a generalized conversion rate. Refine thresholds after data and sponsor review.

## Stop rules
- Any verified gate failure: stop the affected release path until addressed or explicitly resolved through safe mitigation and rerun.
- Missing device/assistive testing, content truth source or protection evidence: HOLD that claim pending verification.
- No actual app access: audit artifacts or source as available; do not claim to have tested the application.
- If a test would touch production, submit real personal data, or visit a harmful endpoint, do not conduct it. Identify safe alternatives.

## Measurement suggestions for E02 / product planning
These are proposed definitions, not current instrumentation:
- Acquisition: store visits → installs, if available; report listing cohort and source.
- Activation: unique eligible new installs reaching the first completed scenario with feedback / eligible new installs in defined window. Preserve anonymous cohort definitions and note data loss.
- Return use: D7 returners / activated users eligible for D7 follow-up, with a clear day/window definition; return sessions alone do not show learning.
- Learning: proportion choosing a safe next action and explaining why on novel items, plus false-alarm handling and calibration. Compare baseline vs delayed assessment on matched cohorts; report counts and missing follow-up.
- Guardrails: abandonment at onboarding, accessibility barriers, support requests, misleading answers, privacy complaints and avoidable permissions. Data collection must be minimal and purpose-limited. Do not log scenario text supplied by real users, credentials, precise identifiers or private communications.
