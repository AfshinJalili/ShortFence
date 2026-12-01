// Copies the version from package.json into both manifests.
// Runs automatically from `npm version <patch|minor|major>` (the "version" script).
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
for (const name of ["manifest.firefox.json", "manifest.chrome.json"]) {
  const file = resolve(root, "public", name);
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  manifest.version = version;
  writeFileSync(file, JSON.stringify(manifest, null, 2) + "\n");
}
console.log(`Manifests set to ${version}`);
