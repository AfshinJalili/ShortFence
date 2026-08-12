import { mkdirSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const chromeDir = resolve(root, "dist-chrome");
const artifacts = resolve(root, "web-ext-artifacts");
const version = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")).version;
const outZip = resolve(artifacts, `shortfence-chrome-${version}.zip`);

mkdirSync(artifacts, { recursive: true });

const result = spawnSync(
  "bash",
  ["-lc", `cd ${JSON.stringify(chromeDir)} && zip -qr ${JSON.stringify(outZip)} .`],
  { stdio: "inherit" },
);

if (result.status !== 0) {
  console.error("chrome zip failed");
  process.exit(result.status || 1);
}

console.log(`Chrome package ready: ${outZip}`);
