import { NextResponse } from "next/server";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

function getAdminServices() {
  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      }),
    });
  }
  return { db: getFirestore(), messaging: getMessaging() };
}

// Sent once a week (Mondays 15:00 UTC, see vercel.json), when the new Scam of the week goes live.
// The route name is kept so existing Vercel cron config and logs stay continuous.
const REMINDERS = [
  "Your quick check-in is ready: 5 messages, about 3 minutes.",
  "This week's scam is in. Can you spot it? (3-minute check-in)",
  "A 3-minute check-in keeps your scam radar sharp. Ready?",
  "New week, new scams. Take your quick check-in.",
];

export async function GET(req: Request) {
  // Vercel cron requests include this header; reject any other caller
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { db, messaging } = getAdminServices();
  const snapshot = await db.collection("push_tokens").get();

  if (snapshot.empty) {
    return NextResponse.json({ sent: 0 });
  }

  const tokens = snapshot.docs.map((d) => d.id);
  // Rotate by ISO-ish week number so each Monday gets the next message.
  const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
  const body = REMINDERS[week % REMINDERS.length];

  // FCM batch send (up to 500 tokens per call)
  const results = await messaging.sendEachForMulticast({
    tokens,
    notification: {
      title: "Scam Gym",
      body,
    },
    android: {
      notification: {
        clickAction: "OPEN_DRILL",
        channelId: "reminders",
      },
    },
    apns: {
      payload: {
        aps: { badge: 1, sound: "default" },
      },
    },
  });

  // Prune stale tokens (unregistered devices)
  const staleTokens: string[] = [];
  results.responses.forEach((r, i) => {
    if (!r.success && r.error?.code === "messaging/registration-token-not-registered") {
      staleTokens.push(tokens[i]);
    }
  });
  if (staleTokens.length) {
    const batch = db.batch();
    staleTokens.forEach((t) => batch.delete(db.collection("push_tokens").doc(t)));
    await batch.commit();
  }

  return NextResponse.json({
    sent: results.successCount,
    failed: results.failureCount,
    pruned: staleTokens.length,
  });
}
