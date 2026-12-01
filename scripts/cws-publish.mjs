// Uploads a zip to an existing Chrome Web Store item and submits it for review,
// using the Chrome Web Store API v2.
//
// Env: CWS_ACCESS_TOKEN (OAuth token with the chromewebstore scope),
//      CWS_PUBLISHER_ID, CWS_EXTENSION_ID
// Usage: node scripts/cws-publish.mjs <zip> <version>
//
// Skips (exit 0) when <version> is already published or already submitted.
import { readFileSync } from "node:fs";

const [zipPath, version] = process.argv.slice(2);
const token = process.env.CWS_ACCESS_TOKEN;
const publisher = process.env.CWS_PUBLISHER_ID;
const item = process.env.CWS_EXTENSION_ID;
if (!zipPath || !version || !token || !publisher || !item) {
  console.error("usage: node scripts/cws-publish.mjs <zip> <version> (with CWS_ACCESS_TOKEN, CWS_PUBLISHER_ID, CWS_EXTENSION_ID set)");
  process.exit(2);
}

const name = `publishers/${publisher}/items/${item}`;
const api = "https://chromewebstore.googleapis.com";
const auth = { Authorization: `Bearer ${token}` };

async function call(method, url, body, headers = {}) {
  const res = await fetch(url, { method, headers: { ...auth, ...headers }, body });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    console.error(`${method} ${url} -> ${res.status}\n${text}`);
    process.exit(1);
  }
  return json;
}

const fetchStatus = () => call("GET", `${api}/v2/${name}:fetchStatus`);
const versions = (rev) => (rev?.distributionChannels ?? []).map((c) => c.crxVersion).filter(Boolean);

const status = await fetchStatus();
const published = versions(status.publishedItemRevisionStatus);
const submitted = versions(status.submittedItemRevisionStatus);
console.log(`Published: ${published.join(", ") || "none"}; in review: ${submitted.join(", ") || "none"}`);
if (published.includes(version) || submitted.includes(version)) {
  console.log(`Version ${version} is already on the Chrome Web Store; nothing to do.`);
  process.exit(0);
}

console.log(`Uploading ${zipPath}…`);
let upload = await call("POST", `${api}/upload/v2/${name}:upload`, readFileSync(zipPath), {
  "Content-Type": "application/zip",
});
let state = upload.uploadState;
for (let i = 0; i < 30 && /IN_PROGRESS/.test(state ?? ""); i++) {
  await new Promise((r) => setTimeout(r, 5000));
  state = (await fetchStatus()).lastAsyncUploadState;
}
if (state !== "SUCCEEDED") {
  console.error(`Upload did not succeed (state: ${state}). Response: ${JSON.stringify(upload)}`);
  process.exit(1);
}
console.log(`Uploaded version ${upload.crxVersion ?? version}.`);

const result = await call("POST", `${api}/v2/${name}:publish`, JSON.stringify({ publishType: "DEFAULT_PUBLISH" }), {
  "Content-Type": "application/json",
});
console.log(`Submitted for review (state: ${result.state}).`);
for (const w of result.warningInfo?.warnings ?? []) console.log(`Warning: ${w.reason}: ${w.description}`);
