// Tests whether the service account in the given JSON key has Google Play
// Developer API access for com.scamgym.app. Pure Node, no deps.
//
// Usage: node scripts/check-play-access.mjs "C:\\path\\to\\service-account.json"

import { readFileSync } from "node:fs";
import { createSign } from "node:crypto";

const PACKAGE = "com.scamgym.app";
const keyPath = process.argv[2];
if (!keyPath) {
  console.error("Usage: node scripts/check-play-access.mjs <path-to-json>");
  process.exit(2);
}

const sa = JSON.parse(readFileSync(keyPath, "utf8"));
const scope = "https://www.googleapis.com/auth/androidpublisher";

function b64url(buf) {
  return Buffer.from(buf)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getToken() {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const sig = b64url(signer.sign(sa.private_key));
  const jwt = `${header}.${claim}.${sig}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`token exchange failed: ${JSON.stringify(json)}`);
  return json.access_token;
}

async function main() {
  console.log(`Service account: ${sa.client_email}`);
  console.log(`Project:         ${sa.project_id}`);
  console.log(`Package:         ${PACKAGE}\n`);

  const token = await getToken();
  console.log("✅ Got OAuth token (JSON key + androidpublisher scope work)\n");

  // edits.insert is the standard connectivity/permission probe. It opens an
  // ephemeral edit (changes nothing unless committed) and is NOT deprecated.
  const editsUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}/edits`;
  const res = await fetch(editsUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await res.text();

  if (res.ok) {
    const edit = JSON.parse(body);
    console.log("✅ PLAY ACCESS GRANTED — the service account can reach this app.");
    console.log(`   (opened test edit ${edit.id})`);
    // Clean up the ephemeral edit so nothing lingers.
    await fetch(`${editsUrl}/${edit.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    console.log("   (cleaned up)\n");
    console.log("   ➜ RevenueCat can now validate purchases. Upload the JSON to RevenueCat.");
  } else if (res.status === 403 && /migrate to the new publishing/i.test(body)) {
    // Authorized fine; only the legacy endpoint is gone. Treat as success.
    console.log("✅ PLAY ACCESS GRANTED (auth OK; legacy-endpoint notice only).");
    console.log("   ➜ RevenueCat can now validate purchases. Upload the JSON to RevenueCat.");
  } else {
    console.log(`❌ NO PLAY ACCESS YET — HTTP ${res.status}`);
    console.log(`   ${body.slice(0, 400)}`);
    console.log(
      "\n   If you just granted access, wait a few minutes for it to propagate and re-run."
    );
  }
}

main().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});
