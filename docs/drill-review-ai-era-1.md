# AI-era drill batch 1 — review sheet

20 drills (14 scam, 6 legit) in `data/drills-batch-ai-era-1.json`, merged locally into `data/drills.json` (not committed).

**Design rule for this batch:** each scam looks flawless — real sender, real domain, natural writing or a convincing voice — so the only tell is *what they ask for*. Many scams include a decoy red flag that is **not** present (spelling mistakes, fake domain, caller looks wrong). Users who tick it learn that those old tells no longer apply.

Several scams have a matching legit "twin", so players learn the difference rather than learning to distrust everything.

## Scams

| # | Channel | Scenario | The real tell | Decoy (not present) |
|---|---|---|---|---|
| 1 | Phone | Cloned grandson voice: "I'm arrested, bail $8,500, a courier will collect the cash, don't tell Mom" | Secrecy + cash courier | Voice sounds off |
| 2 | Phone | Virtual kidnapping: daughter crying, "stay on the line, buy gift cards" | Stay on the line, don't call anyone, gift cards | — |
| 3 | Phone | "Dad" (spoofed caller ID) asks you to read a code just texted to you | Reading out a code you received | Spelling mistakes |
| 4 | SMS | "Hi Mom, new number", rent due, pay my landlord, mic broken | New number + pay a third party + can't call | Lookalike link |
| 5 | Email | Real invoicing platform, scammer's seller note says "call to cancel $499" | Unknown charge + phone number in the note | Fake domain (domain is real) |
| 6 | Email | Boss's hacked real account, in a real thread: gift card codes, "don't call" | Gift card codes + don't call | Spelling mistakes |
| 7 | Email | Supplier's hacked account: "new bank details, old account closes Friday" | Bank details change | Unknown sender |
| 8 | Video call | Deepfake CEO and CFO: secret acquisition, wire $240k, label it "consulting" | Secret + urgent wire + mislabeled payment | — |
| 9 | Email | Real file-share notice from a hacked friend; PDF asks you to "verify" to view | Password needed to view a file | Fake sharing domain |
| 10 | Phone | Spoofed bank number: "move your money to a secure account, don't tell the branch" | Safe account + don't tell branch | Knows your last 4 digits (proves nothing) |
| 11 | DM thread | AI chatbot "friend" for 5 weeks, then a guided crypto app | Online-only friend steers to investing | Asks you to send them money directly |
| 12 | Phone | You called a support number from a search ad; they want remote access + $199 | Remote access + number from an ad | — |
| 13 | Email | Deepfake celebrity video endorsing an "AI trading platform" | Celebrity endorsement + guaranteed returns | Spelling mistakes |
| 14 | DM | Polished AI recruiter; fake check for a "laptop vendor" | Deposit a check, then send money on | Salary suspiciously low |

## Legit twins

| # | Pairs with | Scenario | Why it's safe |
|---|---|---|---|
| 15 | #10 | Bank voicemail about an unusual purchase that you made | Asks nothing; sends you to the number on your card |
| 16 | #3 | Sign-in code text right after you signed in | You requested it; you type it in yourself |
| 17 | #7 | Supplier invoice matching your PO, "account on file — no changes" | No change to bank details, normal terms |
| 18 | #9 | File share from Carol, who said in person she'd send it | Expected, and opens without a password |
| 19 | — | Pharmacy voicemail, prescription ready | Asks nothing; points to your label and app |
| 20 | #14 | Recruiter from the company's own domain, real video interview | Job you applied for; nothing to pay |

## Before shipping

- Read each drill's wording. Names and brands are fictional (NorthStar Bank, PayBridge, CloudDrive, MailVault, Parkway Supply, CashDash, GoldArc, QuantaYield, StoreMax).
- The scam/legit ratio is now 73% scam (target 60–65%). It was already above target before this batch.
- Drills ship inside the Android app, so this needs a Play release (versionCode 10). The website updates as soon as it's pushed.
