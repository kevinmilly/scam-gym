# Scam of the week

One drill a week based on a scam that is being reported right now, shown as a card on Home.

## How it reaches users

- The feed is `public/feed/scam-of-the-week.json`. Merging a change to `master` deploys it to
  `https://www.scamgym.com/feed/scam-of-the-week.json` (Vercel; CORS open for `/feed/*`).
- The website reads it from its own origin. The Android app (1.0.12 and later) downloads it on Home,
  keeps the last good copy, and falls back to the copy bundled in the build. No user data is sent.
- New weeks need **no Play release**. Past weeks can be moved into `data/drills.json` in a later release.
- Code: `lib/scamOfWeek.ts` (loader), `components/ScamOfWeekCard.tsx` (Home card), result page shows the
  source and "Already responded?" advice.

## Feed format

```jsonc
{
  "version": 1,
  "updated": "YYYY-MM-DD",            // newest copy wins, so always bump this
  "current": {
    "week_of": "YYYY-MM-DD",          // Monday of the week (the next day, when prepared on Sunday)
    "title": "Short card title",
    "summary": "One sentence on what is happening.",
    "source": { "name": "the FTC", "url": "https://…", "date": "YYYY-MM-DD" },
    "if_you_responded": "What to do if you already replied, paid or clicked.",
    "drill": { /* a normal Drill object, see lib/types.ts */ }
  },
  "archive": [ /* previous weeks' entries, newest first */ ]
}
```

Drill rules: `id` starts with `sotw_YYYY_MM_DD_`; `drill_type` standard or spot_flag only (no comparison or
thread); include `red_flags`, `correct_red_flag_ids` and a full `explanation`; tag `scam_of_the_week`.

## Sources

Qualifies only if a government source reported it, or two independent sources did, in the last ~30 days.

- Primary: FTC Consumer Alerts (consumer.ftc.gov/consumer-alerts), FBI IC3 PSAs (RSS: https://www.ic3.gov/PSA/RSS),
  state attorney-general alerts.
- Signals only, never copied: AARP Fraud Watch, BBB Scam Tracker, news coverage.
- Quiet week: reuse a seasonal standby (holiday shipping, tax season, back to school, storm relief).

## Writing rules

- Write the message from scratch. Never copy text from a source.
- No real companies, products, people or domains: fictional brands, `@quickmail.com` for free email,
  555-01xx phone numbers. Real reporting places (FTC, FBI IC3, Charity Navigator) are fine in advice only.
- Plain words for an older reader. No absolute claims that aren't true ("always", "never") unless they are.
- `if_you_responded` must give a concrete next step (bank via the number on the card, ReportFraud.ftc.gov,
  police if a courier is coming).

## Weekly checklist

1. Pick the scam and write the entry. Move last week's `current` to the top of `archive`; bump `updated`.
2. `npm run check:brands` must pass.
3. Open a pull request titled `Scam of the week: <title>` with the source link(s) in the description.
4. The scheduled cloud task does steps 1-3 on Sundays at 6am Eastern. The owner reads it and merges before Monday. Live on the website within minutes; the app picks it up next time Home opens.

## Routine prompt (for a weekly scheduled cloud task)

> In the scam-gym repository, prepare next week's Scam of the week following docs/scam-of-the-week.md.
> Find one scam reported in the last 30 days by the FTC, FBI IC3 or a state attorney general (or two
> independent sources). Write an original drill with fictional names, update
> public/feed/scam-of-the-week.json (move the current entry into archive, bump updated), run
> `node scripts/check-brands.mjs`, and open a pull request with the source links. Do not merge it.
