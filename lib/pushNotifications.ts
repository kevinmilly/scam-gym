"use client";

import { Capacitor } from "@capacitor/core";
import { track, markOpenedFromNotification } from "@/lib/analytics";

const TOKEN_KEY = "scamgym_push_token";
const PERMISSION_ASKED_KEY = "scamgym_push_permission_asked";
const REMINDERS_OFF_KEY = "scamgym_reminders_off";

/** Register the device for push notifications and persist the FCM token.
 *  Should be called after the user has completed onboarding (not on first open).
 */
export async function initPushNotifications() {
  if (!Capacitor.isNativePlatform()) return;
  if (localStorage.getItem(REMINDERS_OFF_KEY)) return; // switched off in Settings

  const { PushNotifications } = await import("@capacitor/push-notifications");

  // Check current permission state first
  let permStatus = await PushNotifications.checkPermissions();

  if (permStatus.receive === "prompt") {
    // Only ask once — if the user denied previously, respect that
    if (localStorage.getItem(PERMISSION_ASKED_KEY)) return;
    localStorage.setItem(PERMISSION_ASKED_KEY, "1");
    permStatus = await PushNotifications.requestPermissions();
    // Needed to interpret returns: granted devices receive the weekly Monday 15:00 UTC reminder.
    track("push_permission_result", { result: permStatus.receive });
  }

  if (permStatus.receive !== "granted") return;

  await PushNotifications.register();

  // Token received — persist for server-side send
  PushNotifications.addListener("registration", (token) => {
    localStorage.setItem(TOKEN_KEY, token.value);
    // Send token to scamgym.com so the server can send the weekly reminder
    sendTokenToServer(token.value).catch(() => null);
  });

  PushNotifications.addListener("registrationError", () => {
    localStorage.removeItem(TOKEN_KEY);
  });

  // Handle notification tap while app is in background / closed
  PushNotifications.addListener("pushNotificationActionPerformed", () => {
    // Route to Home, where the Quick check-in is the main button. The full reload starts a
    // new JS context, so the flag lets that launch's app_opened carry trigger: "notification".
    markOpenedFromNotification();
    track("notification_opened", { kind: "weekly_reminder" });
    if (typeof window !== "undefined") window.location.href = "/?from=reminder";
  });
}

/** Return the stored FCM token, or null if not registered. */
export function getPushToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

async function sendTokenToServer(token: string) {
  const { apiUrl } = await import("@/lib/apiBase");
  await fetch(apiUrl("/api/push-token"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, platform: Capacitor.getPlatform() }),
  });
}

/** Whether the weekly reminder is switched on in Settings (they are on unless the user turned them off). */
export function remindersOn(): boolean {
  if (typeof window === "undefined") return false;
  return !localStorage.getItem(REMINDERS_OFF_KEY);
}

/**
 * Settings switch. Off: stops reminders and deletes this device's token from scamgym.com.
 * On: asks for notification permission if needed and registers again. Returns the resulting state.
 */
export async function setRemindersOn(on: boolean): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const { PushNotifications } = await import("@capacitor/push-notifications");
  if (!on) {
    localStorage.setItem(REMINDERS_OFF_KEY, "1");
    await removePushToken();
    await PushNotifications.unregister().catch(() => null);
    track("reminders_toggled", { enabled: false });
    return false;
  }
  localStorage.removeItem(REMINDERS_OFF_KEY);
  let perm = await PushNotifications.checkPermissions();
  if (perm.receive !== "granted") perm = await PushNotifications.requestPermissions();
  track("reminders_toggled", { enabled: perm.receive === "granted" });
  if (perm.receive !== "granted") {
    localStorage.setItem(REMINDERS_OFF_KEY, "1");
    return false;
  }
  localStorage.removeItem(PERMISSION_ASKED_KEY);
  await initPushNotifications();
  return true;
}

/** Delete this device's reminder token from scamgym.com and forget it locally. Safe to call when there is none. */
export async function removePushToken(): Promise<void> {
  if (typeof window === "undefined") return;
  const token = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (!token) return;
  try {
    const { apiUrl } = await import("@/lib/apiBase");
    await fetch(apiUrl("/api/push-token"), {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
  } catch {
    // Best effort: the daily job also removes tokens that stop working.
  }
}
