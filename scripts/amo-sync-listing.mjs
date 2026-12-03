// Syncs ShortFence's listing metadata, store icon, and screenshots to
// addons.mozilla.org (AMO) using the v5 API.
//
// Env: WEB_EXT_API_KEY, WEB_EXT_API_SECRET
// Flags:
//   --force-icon        Upload public/icons/icon-128.png even if a non-default icon is set
//   --replace-previews  Delete existing screenshots before uploading store/chrome/screenshot-*.png
//   --dry-run           Validate local files and print planned requests without calling AMO
import { readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { amoRequest } from "./amo-api.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const flags = new Set(process.argv.slice(2));
const dryRun = flags.has("--dry-run");
const forceIcon = flags.has("--force-icon");
const replacePreviews = flags.has("--replace-previews");

const iss = process.env.WEB_EXT_API_KEY;
const secret = process.env.WEB_EXT_API_SECRET;
if (!dryRun && (!iss || !secret)) {
  console.error("usage: node scripts/amo-sync-listing.mjs (with WEB_EXT_API_KEY/SECRET set, or --dry-run)");
  process.exit(2);
}

const manifest = JSON.parse(readFileSync(resolve(root, "public/manifest.firefox.json"), "utf8"));
const guid = manifest.browser_specific_settings?.gecko?.id;
if (!guid) {
  throw new Error("Missing browser_specific_settings.gecko.id in public/manifest.firefox.json");
}

const meta = JSON.parse(readFileSync(resolve(root, "amo/metadata.json"), "utf8"));
const iconPath = resolve(root, "public/icons/icon-128.png");
const iconBytes = readFileSync(iconPath);

const PREVIEWS = [
  {
    file: "store/chrome/screenshot-1-counter.png",
    caption: "YouTube Shorts view: counter ring above Like and counter pill next to Create",
  },
  {
    file: "amo/screenshot-menu.png",
    caption: "Quick menu in the Shorts player: today's watched Shorts and one-click toggles",
  },
  {
    file: "store/chrome/screenshot-2-settings.png",
    caption: "Limit & rules tab: daily limit ring and counting thresholds",
  },
  {
    file: "store/chrome/screenshot-3-activity.png",
    caption: "Activity tab: last 7 days chart, top channels, and Shorts history",
  },
  {
    file: "store/chrome/screenshot-4-limit.png",
    caption: "Limit screen: Shorts blocked until local midnight with links to longer videos",
  },
  {
    file: "store/chrome/screenshot-5-popup.png",
    caption: "Toolbar popup: today's count, quick toggles, and daily limit",
  },
].map((entry, index) => ({
  ...entry,
  position: index,
  bytes: readFileSync(resolve(root, entry.file)),
}));

const listingPayload = {
  categories: meta.categories,
  summary: meta.summary,
  description: meta.description,
  homepage: meta.homepage,
  support_url: meta.support_url,
  tags: meta.tags,
};

if (dryRun) {
  console.log(JSON.stringify({
    guid,
    summaryLength: listingPayload.summary?.["en-US"]?.length ?? 0,
    descriptionLength: listingPayload.description?.["en-US"]?.length ?? 0,
    iconBytes: iconBytes.length,
    previews: PREVIEWS.map((p) => ({ file: p.file, bytes: p.bytes.length, position: p.position })),
  }, null, 2));
  process.exit(0);
}

async function callJsonOrText(path, options) {
  const res = await amoRequest(path, { iss, secret, ...options });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} -> ${res.status}: ${text}`);
  }
  return text ? JSON.parse(text) : {};
}

const addonPath = `/addons/addon/${encodeURIComponent(guid)}/`;
const current = await callJsonOrText(addonPath, { method: "GET" });
console.log(`Loaded AMO listing for ${current.slug} (${guid}), current icon: ${current.icon_url}, previews: ${current.previews?.length ?? 0}`);

const updatedMeta = await callJsonOrText(addonPath, {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(listingPayload),
});
console.log(`Updated AMO listing metadata (summary/description/tags/categories). Slug: ${updatedMeta.slug}`);

const hasDefaultIcon = !current.icon_url || current.icon_url.includes("/default-");
if (forceIcon || hasDefaultIcon) {
  const form = new FormData();
  form.append("icon", new Blob([iconBytes], { type: "image/png" }), basename(iconPath));
  const updatedIcon = await callJsonOrText(addonPath, {
    method: "PATCH",
    body: form,
  });
  console.log(`Uploaded AMO icon (${basename(iconPath)}). New icon_url: ${updatedIcon.icon_url}`);
} else {
  console.log("AMO icon is already custom; skipping icon upload (pass --force-icon to overwrite).");
}

const existingPreviews = current.previews ?? [];
let activePreviews = existingPreviews;

if (replacePreviews && existingPreviews.length > 0) {
  for (const preview of existingPreviews) {
    await callJsonOrText(`${addonPath}previews/${preview.id}/`, { method: "DELETE" });
  }
  console.log(`Deleted ${existingPreviews.length} existing AMO preview(s).`);
  activePreviews = [];
}

if (replacePreviews || existingPreviews.length === 0) {
  activePreviews = [];
  for (const preview of PREVIEWS) {
    const form = new FormData();
    form.append("image", new Blob([preview.bytes], { type: "image/png" }), basename(preview.file));
    form.append("position", String(preview.position));
    const created = await callJsonOrText(`${addonPath}previews/`, {
      method: "POST",
      body: form,
    });
    activePreviews.push(created);
    console.log(`Uploaded preview ${preview.position + 1}/${PREVIEWS.length}: ${preview.file} (id ${created.id})`);
  }
  // AMO resizes uploaded previews asynchronously; wait briefly before patching captions so worker saves don't race.
  await new Promise((r) => setTimeout(r, 4000));
} else {
  console.log(`AMO already has ${existingPreviews.length} preview(s); skipping image upload (pass --replace-previews to overwrite).`);
}

if (activePreviews.length === PREVIEWS.length) {
  for (let i = 0; i < PREVIEWS.length; i++) {
    const preview = PREVIEWS[i];
    const target = activePreviews[i];
    if (target.caption?.["en-US"] === preview.caption) continue;
    await callJsonOrText(`${addonPath}previews/${target.id}/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption: { "en-US": preview.caption } }),
    });
    console.log(`Updated caption for preview ${i + 1}/${PREVIEWS.length} (id ${target.id}).`);
  }
}
