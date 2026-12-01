// Exits 0 and prints "true" if <version> of the add-on already exists on
// addons.mozilla.org, "false" if not. Needs WEB_EXT_API_KEY / WEB_EXT_API_SECRET.
// Usage: node scripts/amo-version-exists.mjs <addon-guid-or-slug> <version>
import { createHmac, randomUUID } from "node:crypto";

const [addon, version] = process.argv.slice(2);
const iss = process.env.WEB_EXT_API_KEY;
const secret = process.env.WEB_EXT_API_SECRET;
if (!addon || !version || !iss || !secret) {
  console.error("usage: node scripts/amo-version-exists.mjs <addon> <version> (with WEB_EXT_API_KEY/SECRET set)");
  process.exit(2);
}

const b64 = (value) => Buffer.from(value).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const head = b64(JSON.stringify({ alg: "HS256", typ: "JWT" }));
const body = b64(JSON.stringify({ iss, jti: randomUUID(), iat: now, exp: now + 60 }));
const sig = createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url");

const url = `https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(addon)}/versions/v${encodeURIComponent(version)}/`;
const res = await fetch(url, { headers: { Authorization: `JWT ${head}.${body}.${sig}` } });
if (res.status === 200) console.log("true");
else if (res.status === 404) console.log("false");
else {
  console.error(`AMO API returned ${res.status}: ${await res.text()}`);
  process.exit(1);
}
