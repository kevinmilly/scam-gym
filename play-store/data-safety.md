# Data Safety Form Answers

Matches the form submitted and approved in Play Console on 2026-12-21 (App content → Data safety).
If the app starts collecting anything new, update the live form first, then this file.

## Top-level
- **Does your app collect or share any of the required user data types?** YES
- **Is all of the user data collected by your app encrypted in transit?** YES (HTTPS / TLS everywhere)
- **Account creation:** optional, through Google sign-in only.
- **Do you provide a way for users to request that their data is deleted?** YES
  - Account deletion URL: https://www.scamgym.com/delete-account
  - Data deletion URL: https://www.scamgym.com/delete-account

## Data types collected (all collected, none shared)

Service providers (Firebase, PostHog, RevenueCat, Stripe, Vercel) process data for us, which Play does not count as sharing.

| Data type | Why | Optional? | Source |
|---|---|---|---|
| Personal info → Name | Account management | Yes (sign-in is optional) | Google sign-in, stored in Firestore |
| Personal info → Email address | Account management | Yes | Google sign-in, stored in Firestore |
| Personal info → User IDs | Account management | Yes | Firebase user ID |
| Financial info → Purchase history | App functionality (unlock Pro) | Yes (only if Pro is bought) | RevenueCat (Android), Stripe (web) |
| Location → Approximate location | Analytics | Yes (Settings → Analytics) | PostHog estimates it from the IP address |
| App activity → App interactions | Analytics | Yes (Settings → Analytics) | PostHog: screens, finished rounds, "Get help now" situation type |
| Device or other IDs | App functionality, Analytics | **Required** (errs toward disclosing more) | PostHog anonymous ID, reminder notification token, RevenueCat app user ID |

None of it is processed ephemerally.

## Not collected
Precise location, contacts, messages, photos, files, calendar, health, financial account details (card numbers are handled by Google Play and Stripe, never by us), web browsing, audio, and practice answers (those stay on the device).
