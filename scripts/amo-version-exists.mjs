// Exits 0 and prints "true" if <version> of the add-on already exists on
// addons.mozilla.org, "false" if not. Needs WEB_EXT_API_KEY / WEB_EXT_API_SECRET.
// Usage: node scripts/amo-version-exists.mjs <addon-guid-or-slug> <version>
import { amoRequest } from "./amo-api.mjs";

const [addon, version] = process.argv.slice(2);
const iss = process.env.WEB_EXT_API_KEY;
const secret = process.env.WEB_EXT_API_SECRET;
if (!addon || !version || !iss || !secret) {
  console.error("usage: node scripts/amo-version-exists.mjs <addon> <version> (with WEB_EXT_API_KEY/SECRET set)");
  process.exit(2);
}

const res = await amoRequest(
  `/addons/addon/${encodeURIComponent(addon)}/versions/v${encodeURIComponent(version)}/`,
  { iss, secret },
);
if (res.status === 200) console.log("true");
else if (res.status === 404) console.log("false");
else {
  console.error(`AMO API returned ${res.status}: ${await res.text()}`);
  process.exit(1);
}
