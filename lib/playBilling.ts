import { isNativeAndroid } from "./platform";
import { apiUrl } from "./apiBase";
import {
  runPurchase,
  runRestore,
  serverVerifier,
  type BillingStore,
  type PurchaseResult,
  type RestoreResult,
} from "./purchaseFlow";

export { PLAY_PRODUCT_ID, PLAY_ENTITLEMENT_ID } from "./purchaseFlow";
export type { PurchaseResult, RestoreResult } from "./purchaseFlow";

let configured = false;
let configuring: Promise<void> | null = null;

async function ensureConfigured(): Promise<void> {
  if (configured) return;
  if (configuring) return configuring;

  configuring = (async () => {
    const apiKey = process.env.NEXT_PUBLIC_REVENUECAT_ANDROID_KEY;
    if (!apiKey) {
      throw new Error("RevenueCat Android key is not set (NEXT_PUBLIC_REVENUECAT_ANDROID_KEY).");
    }
    const { Purchases } = await import("@revenuecat/purchases-capacitor");
    await Purchases.configure({ apiKey });
    configured = true;
  })();

  try {
    await configuring;
  } finally {
    configuring = null;
  }
}

/** RevenueCat, shaped as the store that lib/purchaseFlow.ts expects. */
async function revenueCatStore(): Promise<BillingStore> {
  const { Purchases } = await import("@revenuecat/purchases-capacitor");
  return {
    getOfferings: () => Purchases.getOfferings() as unknown as ReturnType<BillingStore["getOfferings"]>,
    purchasePackage: (opts) =>
      Purchases.purchasePackage(opts as Parameters<typeof Purchases.purchasePackage>[0]) as unknown as ReturnType<
        BillingStore["purchasePackage"]
      >,
    restorePurchases: () => Purchases.restorePurchases() as unknown as ReturnType<BillingStore["restorePurchases"]>,
    getAppUserID: async () => {
      try {
        const id = await Purchases.getAppUserID();
        return id?.appUserID ?? null;
      } catch {
        return null;
      }
    },
  };
}

const verify = () => serverVerifier(fetch, apiUrl("/api/verify-play-purchase"));

/**
 * Trigger the Google Play Billing purchase flow for the Pro unlock.
 * On success, returns a server-signed `premium:gp_…` token suitable for unlockPremiumWithToken().
 */
export async function purchasePremium(): Promise<PurchaseResult> {
  if (!isNativeAndroid()) {
    return { ok: false, reason: "unavailable", message: "Purchase is only available in the Android app." };
  }
  try {
    await ensureConfigured();
  } catch (e) {
    return { ok: false, reason: "not_configured", message: (e as Error).message };
  }
  return runPurchase(await revenueCatStore(), verify());
}

/**
 * Query Play Billing for an existing entitlement on this Google account.
 * Returns a server-signed token if the user already owns the Pro unlock.
 */
export async function restorePurchases(): Promise<RestoreResult> {
  if (!isNativeAndroid()) {
    return { found: false, reason: "Restore is only available in the Android app." };
  }
  try {
    await ensureConfigured();
  } catch (e) {
    return { found: false, reason: (e as Error).message };
  }
  return runRestore(await revenueCatStore(), verify());
}
