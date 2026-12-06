import { Capacitor } from "@capacitor/core";

/** Public site for links in shared text. Never window.location.origin: in the Android app that is https://localhost. */
export const PUBLIC_SITE = "https://scamgym.com";

/**
 * Open the system share sheet with `text`. Android app: Capacitor Share (the WebView has no
 * navigator.share). Browser: Web Share API. Falls back to copying to the clipboard.
 * Returns "shared" (sheet opened or user cancelled it), "copied", or "failed".
 */
export async function shareText(text: string): Promise<"shared" | "copied" | "failed"> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { Share } = await import("@capacitor/share");
      await Share.share({ text, dialogTitle: "Share" });
      return "shared";
    } catch (err) {
      // The plugin rejects when the user dismisses the sheet; that's not a failure to fall back from.
      if (err instanceof Error && /cancel/i.test(err.message)) return "shared";
    }
  } else if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "shared";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
