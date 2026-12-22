// Unit tests for the Android Pro purchase and restore flow, with Google Play / RevenueCat and our server faked.
// Run: npm run test:unit   (named *.unit.ts so Playwright does not pick it up)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  runPurchase,
  runRestore,
  serverVerifier,
  apiBaseFor,
  MESSAGES,
  PLAY_PRODUCT_ID,
  type BillingStore,
} from "../../lib/purchaseFlow";

const pro = { product: { identifier: PLAY_PRODUCT_ID } };
const other = { product: { identifier: "something_else" } };
const owned = { customerInfo: { entitlements: { active: { pro: { isActive: true } } } } };
const notOwned = { customerInfo: { entitlements: { active: {} } } };

function fakeStore(over: Partial<BillingStore> = {}): BillingStore & { bought: string[] } {
  const bought: string[] = [];
  return {
    bought,
    getOfferings: async () => ({ current: { availablePackages: [other, pro], lifetime: null } }),
    purchasePackage: async ({ aPackage }) => {
      bought.push(aPackage.product.identifier);
      return owned;
    },
    restorePurchases: async () => owned,
    getAppUserID: async () => "rc_user_1",
    ...over,
  };
}
const okServer = async () => "premium:gp_signed";
const downServer = async () => null;

// --- Purchase ---

test("a successful purchase returns the server's signed token", async () => {
  const store = fakeStore();
  const r = await runPurchase(store, okServer);
  assert.deepEqual(r, { ok: true, token: "premium:gp_signed" });
  assert.deepEqual(store.bought, [PLAY_PRODUCT_ID], "buys the Pro product, not the first package");
});

test("cancelling the Google sheet is a quiet 'cancelled', not an error", async () => {
  const store = fakeStore({
    purchasePackage: async () => {
      throw Object.assign(new Error("User cancelled"), { userCancelled: true });
    },
  });
  assert.deepEqual(await runPurchase(store, okServer), { ok: false, reason: "cancelled" });
});

test("a Google payment error is passed on", async () => {
  const store = fakeStore({
    purchasePackage: async () => {
      throw new Error("Payment declined");
    },
  });
  assert.deepEqual(await runPurchase(store, okServer), { ok: false, reason: "error", message: "Payment declined" });
});

test("no product configured in Play / RevenueCat says Pro is unavailable", async () => {
  const store = fakeStore({ getOfferings: async () => ({ current: null }) });
  const r = await runPurchase(store, okServer);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.reason, "unavailable");
});

test("paid but entitlement not active does not unlock Pro", async () => {
  const store = fakeStore({ purchasePackage: async () => notOwned });
  assert.deepEqual(await runPurchase(store, okServer), {
    ok: false,
    reason: "error",
    message: MESSAGES.noEntitlement,
  });
});

test("server unreachable after paying (the 1.0.12 bug) shows the verify error, not Pro", async () => {
  assert.deepEqual(await runPurchase(fakeStore(), downServer), {
    ok: false,
    reason: "error",
    message: MESSAGES.serverUnverified,
  });
});

test("missing RevenueCat user ID asks the user to Restore", async () => {
  const store = fakeStore({ getAppUserID: async () => null });
  assert.deepEqual(await runPurchase(store, okServer), { ok: false, reason: "error", message: MESSAGES.noUserId });
});

// --- Restore ---

test("restore finds an owned purchase", async () => {
  assert.deepEqual(await runRestore(fakeStore(), okServer), { found: true, token: "premium:gp_signed" });
});

test("restore with nothing owned says so", async () => {
  const store = fakeStore({ restorePurchases: async () => notOwned });
  assert.deepEqual(await runRestore(store, okServer), { found: false, reason: MESSAGES.restoreNone });
});

test("restore when the server is unreachable does not unlock", async () => {
  assert.deepEqual(await runRestore(fakeStore(), downServer), { found: false, reason: MESSAGES.restoreServer });
});

test("restore passes on a Google error", async () => {
  const store = fakeStore({
    restorePurchases: async () => {
      throw new Error("Play Store not signed in");
    },
  });
  assert.deepEqual(await runRestore(store, okServer), { found: false, reason: "Play Store not signed in" });
});

// --- Server call ---

function fakeFetch(status: number, body: unknown, seen?: { url?: string; init?: RequestInit }) {
  return (async (url: string, init?: RequestInit) => {
    if (seen) Object.assign(seen, { url, init });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  }) as unknown as typeof fetch;
}

test("server verifier posts the app user ID and returns the token", async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const verify = serverVerifier(fakeFetch(200, { verified: true, token: "premium:gp_x" }, seen), "https://x/api");
  assert.equal(await verify("rc_1"), "premium:gp_x");
  assert.equal(seen.url, "https://x/api");
  assert.equal(seen.init?.method, "POST");
  assert.deepEqual(JSON.parse(String(seen.init?.body)), { appUserID: "rc_1" });
});

test("server verifier returns null when the server says not verified", async () => {
  const verify = serverVerifier(fakeFetch(200, { verified: false, message: "No purchase" }), "u");
  assert.equal(await verify("rc_1"), null);
});

test("server verifier returns null on a server error", async () => {
  const verify = serverVerifier(fakeFetch(500, { error: "boom" }), "u");
  assert.equal(await verify("rc_1"), null);
});

test("server verifier returns null when the request is blocked (CORS / offline)", async () => {
  const blocked = (async () => {
    throw new TypeError("Failed to fetch");
  }) as unknown as typeof fetch;
  assert.equal(await serverVerifier(blocked, "u")("rc_1"), null);
});

// --- Where the app sends requests ---

test("the Android app calls www.scamgym.com, never the redirecting bare domain", () => {
  assert.equal(apiBaseFor(true), "https://www.scamgym.com");
  assert.equal(apiBaseFor(false), "");
});
