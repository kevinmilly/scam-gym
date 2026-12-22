import { Capacitor } from "@capacitor/core";

// www, not the bare domain: the bare domain redirects, and a redirect fails the browser's cross-origin check.
// The matching CORS headers for the app (origin https://localhost) are in vercel.json.
export const API_BASE = Capacitor.isNativePlatform() ? "https://www.scamgym.com" : "";
export const apiUrl = (path: string) => `${API_BASE}${path}`;
