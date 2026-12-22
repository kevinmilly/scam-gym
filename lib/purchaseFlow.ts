/**
 * The Android Pro purchase and restore steps, with Google Play / RevenueCat and our server passed in.
 * lib/playBilling.ts supplies the real ones; tests/unit/purchaseFlow.unit.ts supplies fakes,
 * so every outcome (bought, cancelled, server unreachable…) can be checked without a phone.
 * Nothing here may import Capacitor or RevenueCat.
 */

export const PLAY_PRODUCT_ID = "scamgym_pro_unlock";
export const PLAY_ENTITLEMENT_ID = "pro";

export type PurchaseResult =
  | { ok: true; token: string }
  | { ok: false; reason: "cancelled" | "unavailable" | "not_configured" | "error"; message?: string };

export type RestoreResult =
  | { found: true; token: string }
  | { found: false; reason?: string };

type Pkg = { product: { identifier: string } };
type CustomerInfo = { entitlements: { active?: Record<string, { isActive: boolean } | undefined> } };

/** The parts of RevenueCat the flow uses. */
export type BillingStore = {
  getOfferings(): Promise<{ current: { availablePackages: Pkg[]; lifetime?: Pkg | null } | null }>;
  purchasePackage(opts: { aPackage: Pkg }): Promise<{ customerInfo: CustomerInfo }>;
  restorePurchases(): Promise<{ customerInfo: CustomerInfo }>;
  getAppUserID(): Promise<string | null>;
};

/** Exchanges a RevenueCat app user ID for a server-signed Pro token. Returns null if not verified or unreachable. */
export type Verifier = (appUserID: string) => Promise<string | null>;

export const MESSAGES = {
  notAvailable:
    "Pro is not available right now. Make sure the in-app product is published in Play Console and active in RevenueCat.",
  noEntitlement: "Purchase did not unlock the Pro entitlement. Contact support if you were charged.",
  noUserId: "Could not identify your purchase. Try Restore.",
  serverUnverified: "Could not verify purchase with our server. Try Restore.",
  restoreNone: "No previous purchase found on this Google account.",
  restoreNoUserId: "Could not identify your account.",
  restoreServer: "Could not verify purchase with our server.",
} as const;

/** Calls POST /api/verify-play-purchase. `fetchFn` and `url` are passed in so tests can fake the network. */
export function serverVerifier(fetchFn: typeof fetch, url: string): Verifier {
  return async (appUserID) => {
    try {
      const res = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appUserID }),
      });
      const data = await res.json();
      if (res.ok && data.verified && data.token) return data.token as string;
      return null;
    } catch {
      // Network failure, including a blocked cross-origin request ("Failed to fetch").
      return null;
    }
  };
}

export async function runPurchase(store: BillingStore, verify: Verifier): Promise<PurchaseResult> {
  try {
    const offerings = await store.getOfferings();
    const current = offerings.current;
    if (!current || current.availablePackages.length === 0) {
      return { ok: false, reason: "unavailable", message: MESSAGES.notAvailable };
    }

    const proPackage =
      current.availablePackages.find((p) => p.product.identifier === PLAY_PRODUCT_ID) ??
      current.lifetime ??
      current.availablePackages[0];

    let result;
    try {
      result = await store.purchasePackage({ aPackage: proPackage });
    } catch (err) {
      const e = err as { userCancelled?: boolean; message?: string };
      if (e?.userCancelled) return { ok: false, reason: "cancelled" };
      return { ok: false, reason: "error", message: e?.message ?? "Purchase failed." };
    }

    if (!result.customerInfo.entitlements.active?.[PLAY_ENTITLEMENT_ID]?.isActive) {
      return { ok: false, reason: "error", message: MESSAGES.noEntitlement };
    }

    const appUserID = await store.getAppUserID();
    if (!appUserID) return { ok: false, reason: "error", message: MESSAGES.noUserId };

    const token = await verify(appUserID);
    if (!token) return { ok: false, reason: "error", message: MESSAGES.serverUnverified };
    return { ok: true, token };
  } catch (err) {
    return { ok: false, reason: "error", message: (err as Error).message ?? "Purchase failed." };
  }
}

export async function runRestore(store: BillingStore, verify: Verifier): Promise<RestoreResult> {
  try {
    const result = await store.restorePurchases();
    if (!result.customerInfo.entitlements.active?.[PLAY_ENTITLEMENT_ID]?.isActive) {
      return { found: false, reason: MESSAGES.restoreNone };
    }
    const appUserID = await store.getAppUserID();
    if (!appUserID) return { found: false, reason: MESSAGES.restoreNoUserId };

    const token = await verify(appUserID);
    if (!token) return { found: false, reason: MESSAGES.restoreServer };
    return { found: true, token };
  } catch (err) {
    return { found: false, reason: (err as Error).message ?? "Restore failed." };
  }
}

/** Where the app sends API calls. On the phone it must be www: the bare domain redirects, which fails CORS. */
export function apiBaseFor(isNative: boolean): string {
  return isNative ? "https://www.scamgym.com" : "";
}
