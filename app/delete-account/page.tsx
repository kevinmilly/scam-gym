import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Delete your Scam Gym account and data",
};

const muted = { color: "var(--text-muted)" };

export default function DeleteAccountPage() {
  return (
    <div className="max-w-2xl mx-auto px-5 py-10 space-y-6" style={{ color: "var(--text)" }}>
      <h1 className="text-2xl font-bold">Delete your Scam Gym account and data</h1>
      <p className="text-sm leading-relaxed" style={muted}>
        This page explains how to delete your data from Scam Gym (Android app &ldquo;Scam Gym: Scam &amp; Phishing Test&rdquo; by Kevin the Coder, and scamgym.com).
      </p>

      <section className="space-y-2">
        <h2 className="text-base font-bold">Ask us to delete your account</h2>
        <ol className="text-sm leading-relaxed space-y-1 list-decimal pl-5" style={muted}>
          <li>Email <strong>kevincoder@protonmail.com</strong> with the subject <strong>&ldquo;Delete my Scam Gym account&rdquo;</strong>.</li>
          <li>Send it from the Google account email you signed in with, so we can find your account.</li>
          <li>We delete your account and server-side data within 30 days and reply to confirm.</li>
        </ol>
        <p className="text-sm leading-relaxed" style={muted}>
          You don&apos;t need an account to use Scam Gym. If you never signed in, there is no account to delete.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">What we delete</h2>
        <ul className="text-sm leading-relaxed space-y-1 list-disc pl-5" style={muted}>
          <li>Your sign-in account (email address, name and user ID)</li>
          <li>Your Pro status record linked to that account</li>
          <li>Your usage analytics, if you ask us to remove them too</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">What we keep</h2>
        <p className="text-sm leading-relaxed" style={muted}>
          Purchase records that Google Play, Stripe and RevenueCat must keep for tax and accounting law. Those are held by those companies under their own retention rules. Deleting your account does not refund a purchase.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold">Delete the practice data on your phone</h2>
        <p className="text-sm leading-relaxed" style={muted}>
          Your practice history, scores and bookmarks are stored only on your device. To erase them, open Scam Gym and go to Settings → Reset all data, or uninstall the app. Reset all data also deletes this phone&apos;s reminder notification token from our server; so does turning off Settings → Weekly reminder. (Reminder tokens are not linked to your account, so they can only be removed from the phone.) To stop usage analytics without deleting anything, turn off Settings → Analytics.
        </p>
      </section>
    </div>
  );
}
