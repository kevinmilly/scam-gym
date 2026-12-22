import {
  signInWithPopup,
  signInWithCredential,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  type User,
  type Unsubscribe,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Capacitor } from "@capacitor/core";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase";
import { unlockPremiumWithToken } from "@/lib/premium";
import { handleAuthIdentity } from "@/lib/analytics";

const webProvider = new GoogleAuthProvider();

export async function signInWithGoogle(): Promise<User | null> {
  const auth = getFirebaseAuth();
  if (!auth) return null;

  if (Capacitor.isNativePlatform()) {
    // Native flow: avoids WebView OAuth popup (deprecated by Google)
    const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
    const result = await FirebaseAuthentication.signInWithGoogle();
    if (!result.credential?.idToken) return null;
    const credential = GoogleAuthProvider.credential(result.credential.idToken);
    const userCredential = await signInWithCredential(auth, credential);
    return userCredential.user;
  }

  const result = await signInWithPopup(auth, webProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export function onAuthChange(callback: (user: User | null) => void): Unsubscribe | null {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  return onAuthStateChanged(auth, (user) => {
    handleAuthIdentity(user?.uid ?? null);
    callback(user);
  });
}

export function getCurrentUser(): User | null {
  const auth = getFirebaseAuth();
  return auth?.currentUser ?? null;
}

/**
 * Persist a paid Stripe session to the signed-in user's Firestore doc.
 * Called after the client gets a verified token from /api/unlock or /api/verify-purchase.
 */
export async function syncPremiumToFirestore(stripeSessionId: string): Promise<void> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  if (!auth?.currentUser || !db) return;

  const ref = doc(db, "users", auth.currentUser.uid);
  await setDoc(
    ref,
    {
      email: auth.currentUser.email,
      premiumUnlockedAt: new Date().toISOString(),
      stripeSessionId,
    },
    { merge: true }
  );
}

/**
 * Check the signed-in user's Firestore doc for premium and restore it locally.
 * Requests a signed token from /api/verify-purchase so the local isPremium()
 * check passes (bare flags are rejected — we need a proper HMAC token).
 */
export async function checkFirestorePremium(): Promise<boolean> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();
  if (!auth?.currentUser || !db) return false;

  const ref = doc(db, "users", auth.currentUser.uid);
  const snap = await getDoc(ref);
  if (!snap.exists() || !snap.data()?.premiumUnlockedAt) return false;

  const result = await requestWebPurchaseToken();
  return result.ok;
}

/**
 * Restore a website (Stripe) purchase for the signed-in Google account. Signs in first if needed.
 * The server checks the Google-verified email, so a typed email is never trusted.
 */
export async function restoreWebPurchase(): Promise<{ ok: boolean; message?: string }> {
  let user = getCurrentUser();
  if (!user) {
    try {
      user = await signInWithGoogle();
    } catch {
      return { ok: false, message: "Sign-in was cancelled." };
    }
  }
  if (!user) return { ok: false, message: "Sign in with Google to restore your purchase." };
  return requestWebPurchaseToken();
}

async function requestWebPurchaseToken(): Promise<{ ok: boolean; message?: string }> {
  const user = getCurrentUser();
  if (!user) return { ok: false, message: "Sign in with Google to restore your purchase." };
  try {
    const idToken = await user.getIdToken();
    const { apiUrl } = await import("@/lib/apiBase");
    const res = await fetch(apiUrl("/api/verify-purchase"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    const data = await res.json();
    if (data.verified && data.token) {
      unlockPremiumWithToken(data.token);
      return { ok: true };
    }
    return { ok: false, message: data.message || data.error || "No purchase found for this Google account." };
  } catch {
    // Network or server error — leave local state alone
    return { ok: false, message: "Could not connect. Check your internet and try again." };
  }
}
