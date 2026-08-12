import { spawn } from "node:child_process";
import { mkdirSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const profile = "/tmp/shortfence-chrome-smoke";
const chromeBin = process.env.CHROME_BIN || "google-chrome";
const ext = resolve(root, "dist-chrome");
const startUrl = "https://www.youtube.com/shorts/AB1uBy0qLPM";

if (!existsSync(resolve(ext, "manifest.json"))) {
  console.error("missing dist-chrome; run npm run build first");
  process.exit(1);
}

rmSync(profile, { recursive: true, force: true });
mkdirSync(profile, { recursive: true });

const args = [
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "--no-default-browser-check",
  `--disable-extensions-except=${ext}`,
  `--load-extension=${ext}`,
  "--window-size=1200,900",
  startUrl,
];

console.log("launching", chromeBin, args.join(" "));
const child = spawn(chromeBin, args, {
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, DISPLAY: process.env.DISPLAY || ":0" },
});

let output = "";
child.stdout.on("data", (d) => {
  output += d.toString();
});
child.stderr.on("data", (d) => {
  output += d.toString();
});

await new Promise((r) => setTimeout(r, 12000));

const alive = !child.killed && child.exitCode === null;
writeFileSync(
  "/tmp/shortfence-chrome-smoke-report.json",
  JSON.stringify(
    {
      alive,
      pid: child.pid,
      exitCode: child.exitCode,
      profile,
      ext,
      outputTail: output.slice(-2000),
    },
    null,
    2,
  ),
);

if (!alive) {
  console.error("Chrome exited early");
  console.error(output.slice(-2000));
  process.exit(1);
}

console.log("Chrome smoke OK (extension loaded, process alive)");
child.kill("SIGTERM");
setTimeout(() => {
  try {
    child.kill("SIGKILL");
  } catch {}
  process.exit(0);
}, 1500);
