# Scam Gym — AI voice & video drills + visual polish plan

*Drafted 2026-12-21. Nothing here is built or bought yet. Start it when you're back at the computer.*

---

## 1. The plan in one paragraph

Add a small set of **audio drills** (voice-clone calls) and **video drills** (deepfake video calls and ads) using **made-up AI people only**, each with a legit "twin". You review every clip on a private preview page before anything goes live. Clips are hosted on scamgym.com and the app downloads them, so new media doesn't need a Play Store review and works on iPhone too.

---

## 2. Tools — and why realism mostly comes from the tool

| Need | Recommended tool | Why |
|---|---|---|
| Voices (calls, voicemails) | **ElevenLabs** | The most natural voices available; large library of stock voices with ages, accents and emotion. Connector exists (connect it from Claude's connector settings). |
| Talking-head video (deepfake CEO call, celebrity-style ad) | **HeyGen** (Avatar IV / V engines) | Built for exactly this look: a realistic person talking to camera with lip-sync. Stock avatars; can use an ElevenLabs voice. No connector, so you make clips on their site and hand me the files. |
| Short scenes / B-roll (optional) | **Runway** | Good for non-talking footage (a "news report" backdrop, a phone screen). Connector exists. Less suited to scripted talking heads. |

**Realism tips:** most of the realism comes from the engine, so use HeyGen's newest avatar engine (Avatar IV or V), not the cheap one. Then:
- Short clips (15–30 s). Real scam calls are short, and long clips show their seams.
- Add realistic context: a video-call frame with a "Connecting…" bar, a phone voicemail screen, slight compression. I can build these frames in the app.
- Scripts written like speech (hesitations, "um", interruptions), which I'll draft.

---

## 3. Cost estimate

Prices checked 2026-12-21. Confirm on each site before buying.

| Item | Plan | Price | What it gets you |
|---|---|---|---|
| ElevenLabs | Starter | **$6/mo** (first month often $1) | 30,000 credits ≈ 30 min of speech. Starter is the cheapest plan with a **commercial licence**; the free plan has none, so it can't be used in a paid app. |
| HeyGen | Creator | **$29/mo** | 600 credits ≈ **19 min** of Avatar IV video (31 credits/min). Plenty for 10–20 clips of 30 s. |
| Runway (optional) | Pay as you go | ~**$0.12/s** (Gen-4.5) | A 10 s clip ≈ $1.20. |
| Hosting | Vercel (existing) | ~$0 | Short clips are 1–5 MB each; fine at pilot scale. |

**First batch (≈6 audio + 4 video clips): about $35 total**, one month of each, then cancel.
**Ongoing:** only in months you add new media, about $6–35 per month.

---

## 4. What "legit" means for AI audio and video

AI being used is **not** the tell. Lots of honest companies use AI voices and avatars. The tell, as with text drills, is **what they ask you to do**.

A video or call is legit when:
- It asks for **no secrecy, no urgent money, no codes, no remote access**.
- It sends you to **channels you already trust** (the number on your card, the app, the usual meeting link).
- You can **verify it independently**, and checking is welcomed.
- It **matches something real** in your life (a meeting you have, a service you use).

Legit twins for each scam clip:

| Scam clip | Legit twin |
|---|---|
| Deepfake CEO video call: secret wire today | AI-avatar company **training video** from HR about benefits enrollment, a portal you already use, no deadline pressure |
| Celebrity-style ad for a crypto platform | Bank's AI-narrated **explainer** ("We'll never ask you to move money to a safe account") |
| Tech-support callback scam: remote access + $199 plan | Pharmacy "prescription ready" voicemail (already written) |
| "Bank fraud team" call: move your money | Real bank alert voicemail: "Call the number on your card" (already written) |

Teaching line for the explanation screen: **"Made with AI ≠ scam. Asking for secret, urgent money = scam."**

---

## 5. Guardrails

1. **Made-up people only.** Stock AI avatars and stock voices. Never clone or imitate a real person: no relatives, no celebrities, no real executives.
2. **Visible label on every clip:** "TRAINING SIMULATION · Scam Gym", so a clip can't be reused as a real scam if it leaks.
3. **Check each tool's terms.** HeyGen and ElevenLabs restrict deceptive use. Educational simulations with a visible label should be fine, but read their acceptable-use policy before publishing.
4. **Business callers only in audio and video.** Family and friend drills (grandson, "Dad", kidnapping) stay as text. A stock voice that doesn't sound like the user's real relative gives the answer away, so those drills would teach nothing. Decided 2026-12-21.
5. **Captions and transcripts on every clip.** Many 50+ users keep their phones muted, and some are hard of hearing.

---

## 6. Your preview step (before anything goes live)

1. You (or I, via the ElevenLabs connector) generate the clips. They go into a local `media-drafts/` folder that isn't committed.
2. I build a **private preview page** on your computer that shows each clip inside its drill exactly as users would see it.
3. You watch, mark keep / redo, and I regenerate.
4. Only approved clips get uploaded and published.

---

## 7. App work needed

| Step | What | Size |
|---|---|---|
| A | **Drills from the website:** the app downloads new drill packs and media from scamgym.com, falling back to built-in drills offline | Medium, and the foundation for everything else |
| B | **Audio drill type:** phone-call / voicemail screen, play button, transcript toggle | Small–medium |
| C | **Video drill type:** video-call frame or "ad" frame, captions, tap to play, no autoplay with sound | Medium |
| D | Preview page plus a "TRAINING SIMULATION" overlay | Small |

Suggested order: D (preview) → B → first audio batch → A → C → first video batch.

---

## 8. Visual polish — what I'd spruce up

From screenshots of the current app at phone size:

1. **Onboarding social proof is not true yet.** "Thousands training to protect themselves", next to emoji faces, while the pilot has about 6 installs. Replace it with something honest, for example "Built from real scam reports" or a short list of what you'll practice, and drop the emoji faces (they look cheap next to the nice hero illustration).
2. **Result headline contrast.** "You were safe" is bright green on pale green and hard to read, and its heavy slab-serif clashes with the rest of the app. Use the darker success colour and the same display font as other headlines.
3. **Stats screen tidy-up.** Level info appears twice ("Level 2 · 69 XP", then a bar labelled "Level 3, 19 / 100 XP"); merge into one. Restyle the old "← Drill" back link to match the new back buttons. Replace the off-brand bright blue in the calibration bar with the app palette. Give the progress line chart labels, or a friendlier "You're getting sharper" summary.
4. **Drill screen top.** Two stacked banners ("Simulated training message…" and the scenario line) push the message down. Merge them into one slim line so more of the message and answers fit on screen.
5. **Home daily challenge card.** "DAILY CHALLENGE" and "Resets in 11h 56m" wrap awkwardly side by side; put the reset time on its own line.
6. **Result "scroll for more ↓".** It's plain grey text. Reuse the new "Scroll to answer" button style so it's consistent.
7. **Carry the illustration style further.** The onboarding hero is the most attractive thing in the app but is only used once. Add 3–4 small spot illustrations in the same style (result screen, empty stats, Help Me Right Now) for warmth.
8. **Consistent card shadows and corners.** Cards vary slightly in border and shadow. Set one card style and use it everywhere.

These are all small, low-risk changes I can make in one session, with before/after screenshots for you to approve.

---

## Sources (pricing)

- [ElevenLabs pricing](https://elevenlabs.io/pricing) · [summary of plans and credits](https://www.cartesia.ai/learn/elevenlabs-pricing)
- [HeyGen pricing and credits per engine](https://www.arcade.software/post/heygen-pricing) · [HeyGen's own cost-per-minute comparison](https://www.heygen.com/blog/ai-video-generator-pricing)
- [Runway API pricing](https://docs.dev.runwayml.com/guides/pricing/)
