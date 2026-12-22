import { NextRequest, NextResponse } from "next/server";
import { createHmac } from "crypto";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// Verify a Stripe purchase for the signed-in user's Google email and return a signed unlock token.
// The email comes from a verified Firebase ID token, never from the request body, so nobody can
// unlock Pro (or learn whether someone bought it) by typing another person's email.
// Set STRIPE_SECRET_KEY and PREMIUM_TOKEN_SECRET in your environment variables.
// ADMIN_EMAILS (comma-separated, env only) grants premium without a Stripe purchase.

function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function getAdminAuth() {
  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      }),
    });
  }
  return getAuth();
}

function signToken(payload: string, secret: string): string {
  const sig = createHmac("sha256", secret).update(`premium:${payload}`).digest("hex");
  return `${Buffer.from(`premium:${payload}`).toString("base64")}.${sig}`;
}

export async function POST(req: NextRequest) {
  const { idToken } = await req.json().catch(() => ({}));

  if (!idToken || typeof idToken !== "string") {
    return NextResponse.json({ error: "Sign in with Google to restore a purchase." }, { status: 401 });
  }

  let email: string;
  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken);
    if (!decoded.email || decoded.email_verified === false) {
      return NextResponse.json({ error: "Your Google account has no verified email." }, { status: 401 });
    }
    email = decoded.email;
  } catch {
    return NextResponse.json({ error: "Your sign-in has expired. Sign in again and retry." }, { status: 401 });
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  const tokenSecret = process.env.PREMIUM_TOKEN_SECRET;

  if (!tokenSecret) {
    return NextResponse.json(
      { error: "Payment verification is not configured yet." },
      { status: 503 }
    );
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (getAdminEmails().includes(normalizedEmail)) {
    const token = signToken(`cs_admin_${normalizedEmail.replace(/[^a-z0-9]/g, "_")}`, tokenSecret);
    return NextResponse.json({ verified: true, token });
  }

  if (!stripeKey) {
    return NextResponse.json(
      { error: "Payment verification is not configured yet." },
      { status: 503 }
    );
  }

  try {
    const params = new URLSearchParams({
      "customer_details[email]": normalizedEmail,
      limit: "5",
    });

    const res = await fetch(
      `https://api.stripe.com/v1/checkout/sessions?${params}`,
      {
        headers: {
          Authorization: `Bearer ${stripeKey}`,
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: "Could not verify. Try again later." },
        { status: 502 }
      );
    }

    const data = await res.json();
    const paidSession = data.data?.find(
      (session: { payment_status: string; id: string }) =>
        session.payment_status === "paid"
    );

    if (paidSession) {
      const token = signToken(paidSession.id, tokenSecret);
      return NextResponse.json({ verified: true, token });
    }

    return NextResponse.json({
      verified: false,
      message: "No website purchase found for this Google account. If you paid with a different email, contact kevincoder@protonmail.com.",
    });
  } catch {
    return NextResponse.json(
      { error: "Verification failed. Try again later." },
      { status: 500 }
    );
  }
}
