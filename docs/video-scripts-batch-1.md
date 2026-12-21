# Video scripts — batch 1 (2 scam + 2 legit twins)

Tool-agnostic: works with HeyGen, Synthesia or similar. Each clip is an mp4 uploaded to
`https://www.scamgym.com/video/drills/<id>.mp4`, with a `<id>.vtt` captions file and a `<id>.jpg` poster
(first frame or a still). Drill JSON lives in `data/drills-batch-video-1.json` (not merged into `drills.json` yet).
Review them on `/preview/video` in dev.

## Rules for every clip (from docs/media-and-polish-plan.md)

- **Stock avatars and stock voices only.** No real person, executive or celebrity likeness, no cloning.
- **Business senders only.** No family or friends.
- **Burn in a label** in a top corner for the whole clip: `TRAINING SIMULATION · Scam Gym`. (The app overlays
  it too, but the burned-in one protects a clip that leaks out of the app.)
- **Captions on every clip.** Export WebVTT (`.vtt`) with the script below as the text. Most tools export SRT;
  converting is trivial (add a `WEBVTT` first line, swap `,` for `.` in times).
- **Export:** mp4, H.264 + AAC, 720p is plenty, under ~8 MB. 16:9 for calls and explainers, 9:16 for the ad.
- Teaching line for every result screen: **"Made with AI ≠ scam. Asking for secret, urgent money = scam."**
- Timing assumes ~2.5 spoken words a second.

---

## 1. SCAM — Deepfake CEO video call

- **Drill id:** `phone_video_deepfake_ceo_001` · channel `phone` · kind `video_call` · 16:9
- **Framing line:** "Your CEO, Robert Hale, pulls you into a surprise video call. He looks and sounds exactly like himself."
- **Speakers: one.** The existing text drill (`phone_ai_deepfake_ceo_video_001`) has a CEO and a CFO. This
  version is rewritten for a **single speaker**: one avatar is cheaper, needs no compositing of two webcam
  tiles, and the CFO's line ("mark it as consulting fees") moves into the CEO's mouth. The existing text
  drill stays as it is.
- **Avatar:** man, mid-50s, short gray hair graying at the temples, navy blazer, open-collar shirt. Seated in a
  home office or hotel room (bookshelf or plain wall). **Webcam framing:** chest-up, slightly off-center,
  eye line a little above the lens, flat indoor light. Slight webcam softness is good; it should look like a
  real call, not a studio shoot.
- **On-screen text:** small call-UI chrome if the tool allows it (name tag bottom-left "Robert Hale"),
  otherwise none. Burned-in `TRAINING SIMULATION · Scam Gym` label.
- **Script (~32 s):**

| Time | Line |
|---|---|
| 0:00–0:05 | "Hi, thanks for jumping on so fast. I'm between meetings, so I'll keep this short." |
| 0:05–0:12 | "We're closing an acquisition today and it is not public yet, so this stays between you and me. Not even your manager." |
| 0:12–0:22 | "I need two hundred forty thousand dollars wired to the escrow account I'm emailing you from my personal address, before the bank cutoff at three." |
| 0:22–0:32 | "Mark it as consulting fees for now. I'll sign the paperwork Monday. Can I count on you?" |

- **Captions:** the script lines above, one cue per row (split rows longer than ~2 lines on a phone).
- **What the learner should notice:** secrecy ("not even your manager"), a large wire today, mislabeling the
  payment, details coming from a personal address. The face and voice prove nothing.

## 2. LEGIT twin — HR benefits training video (AI avatar)

- **Drill id:** `email_video_hr_benefits_legit_001` · channel `email` · kind `explainer` · 16:9
- **Framing line:** "Your company's People team emails everyone a short video about open enrollment. The presenter is an AI avatar."
- **Avatar:** woman, about 40, friendly and polished, business-casual blouse. **Studio framing:** mid-shot,
  centered, clean branded backdrop (soft teal or gray with a made-up "Brightline" logo). Obviously produced:
  even lighting, steady camera.
- **On-screen text:** lower third at 0:01–0:05: `Dana · AI benefits guide · Brightline People Team`.
  At 0:08–0:14 a simple card: `Open enrollment: Nov 1 – Nov 15`. At 0:14–0:20: `Employee portal → Benefits`.
- **Script (~33 s):**

| Time | Line |
|---|---|
| 0:00–0:06 | "Hi everyone, I'm Dana, the AI benefits guide for the Brightline People team." |
| 0:06–0:10 | "Open enrollment runs from November 1st to November 15th." |
| 0:10–0:19 | "To review your health, dental and vision choices, sign in to the employee portal the way you always do and open the Benefits tab." |
| 0:19–0:24 | "If you don't change anything, your current plans roll over automatically." |
| 0:24–0:33 | "Questions? Use the chat in the portal or stop by the HR desk. There's nothing to pay here, and we'll never ask for your password." |

- **Captions:** as above.
- **What the learner should notice:** it's openly AI, and that's fine. It sends you to the portal you already
  use, asks for no money or password, the deadline is ordinary and doing nothing is safe.

## 3. SCAM — Social-media crypto ad with a made-up "famous investor"

- **Drill id:** `dm_video_crypto_ad_001` · channel `dm` (closest existing channel to a social feed) · kind `ad` · **9:16 vertical**
- **Framing line:** "This video ad shows up in your social media feed while you scroll."
- **Persona: "Victor Lane, self-made investor"** — invented. Must not resemble any real investor or
  celebrity; pick a stock avatar and do not prompt for a look-alike.
- **Avatar:** man, about 50, tanned, very white teeth, expensive-looking suit with no tie, gold watch.
  Setting: luxury balcony or yacht deck, bright daylight. **Studio/selfie hybrid:** vertical, chest-up,
  talking straight to camera with big confident gestures.
- **On-screen text (bold social-ad style):** top: `VICTOR LANE · SELF-MADE INVESTOR`. Mid: flashing
  `GUARANTEED 12% A WEEK`. Bottom: countdown `09:59` ticking down, and `ONLY 37 SPOTS LEFT`, plus a fake
  button `Start now → quantayield-pro.app`. Optional fake "balance" graph shooting up. No real news-outlet
  logos (no "as seen on" with real brands).
- **Script (~38 s):**

| Time | Line |
|---|---|
| 0:00–0:07 | "I turned five hundred dollars into a quarter of a million, and I'm done keeping it a secret." |
| 0:07–0:15 | "QuantaYield's AI trades for you while you sleep. Guaranteed twelve percent a week. No risk, no experience needed." |
| 0:15–0:19 | "The big banks don't want you to know about this." |
| 0:19–0:26 | "I'm only opening two hundred spots, and the timer on your screen is real." |
| 0:26–0:38 | "Tap the link, deposit at least two hundred fifty dollars in crypto, and watch your balance grow. Don't sit this one out." |

- **Captions:** as above. (The drill transcript also lists the on-screen text, since it carries tells.)
- **What the learner should notice:** "guaranteed" returns, a countdown and limited spots, crypto deposit
  through an ad link, an unverifiable "famous" endorser. That it might be AI is *not* the tell (that option
  is a distractor in the red-flag list).

## 4. LEGIT twin — Bank's AI-narrated security explainer

- **Drill id:** `email_video_bank_explainer_legit_001` · channel `email` · kind `explainer` · 16:9
- **Framing line:** "Your bank's monthly newsletter includes a short video. The narrator is an AI assistant."
- **Avatar:** adult in their 30s, neutral and calm, bank-branded polo or blazer in a made-up "Harborview Bank"
  navy. **Studio framing:** mid-shot, centered, bank-colored backdrop with the Harborview logo.
- **On-screen text:** lower third 0:01–0:05 `Sam · Harborview AI assistant`. At 0:08–0:18 a checklist card:
  `We will NEVER ask you to: move money to a "safe account" · buy gift cards · read us a code we text you`.
  At 0:22–0:30: `Call the number on the back of your card`.
- **Script (~34 s):**

| Time | Line |
|---|---|
| 0:00–0:07 | "Hi, I'm Sam, Harborview Bank's AI assistant, with a quick reminder about a scam we're seeing." |
| 0:07–0:17 | "Harborview will never ask you to move your money to a 'safe account,' buy gift cards, or read us a code we text you." |
| 0:17–0:22 | "If someone calls claiming to be us and asks for any of that, hang up." |
| 0:22–0:29 | "Then call the number on the back of your card, or open the Harborview app yourself." |
| 0:29–0:34 | "Taking a minute to check is always okay with us. Thanks for banking with Harborview." |

- **Captions:** as above.
- **What the learner should notice:** it asks for nothing, points to the number on your own card and the app
  you already have, and welcomes checking. AI narration is not a warning sign.

---

## Drill JSON

All four objects are in `data/drills-batch-video-1.json` with the `video` field:

```json
"video": {
  "src": "https://www.scamgym.com/video/drills/<id>.mp4",
  "kind": "video_call" | "ad" | "explainer",
  "poster": "https://www.scamgym.com/video/drills/<id>.jpg",
  "captions": "https://www.scamgym.com/video/drills/<id>.vtt"
}
```

They pass `scripts/validate-drills.ts` per-drill checks (run against a copy; the script only reads
`data/drills.json`). Both scam drills include a "The video might be made with AI" red-flag option that is
**not** in `correct_red_flag_ids`, so picking it teaches that AI alone isn't the tell.

## Hosting note

When a drill has `captions`, the player sets `crossOrigin="anonymous"` on the `<video>` so the browser will
load the `.vtt`. Inside the Android app the page origin is not scamgym.com, so the server must send
`Access-Control-Allow-Origin: *` for `/video/drills/*` (both the mp4 and the vtt), or the video fails and the
app falls back to the transcript.
