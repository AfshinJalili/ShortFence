import { spawn } from "node:child_process";
import { connectToFirefox } from "../node_modules/web-ext/lib/firefox/rdp-client.js";
import { mkdirSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const zen = "/tmp/zen-webext.sh";
const shortsUrl = "https://www.youtube.com/shorts/aqz-KE-bpKQ";
const profile = "/tmp/shortfence-profile-smoke";
mkdirSync(profile, { recursive: true });

const child = spawn(
  "npx",
  [
    "web-ext",
    "run",
    "--source-dir",
    "dist",
    "--firefox",
    zen,
    "--firefox-profile",
    profile,
    "--keep-profile-changes",
    "--start-url",
    shortsUrl,
    "--verbose",
  ],
  {
    cwd: "/home/af/codes/ShortFence",
    stdio: ["ignore", "pipe", "pipe"],
  },
);

let output = "";
const onChunk = (d) => {
  const s = d.toString();
  output += s;
  process.stdout.write(s);
};
child.stdout.on("data", onChunk);
child.stderr.on("data", onChunk);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(re, timeoutMs = 70000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const m = output.match(re);
    if (m) return m;
    if (child.exitCode !== null) throw new Error("web-ext exited early");
    await sleep(200);
  }
  throw new Error(`Timeout waiting for ${re}`);
}

function findZenWindow() {
  const zenPid = execFileSync("bash", [
    "-lc",
    `pgrep -f "/zen/zen .*shortfence-profile-smoke" | head -1`,
  ])
    .toString()
    .trim();
  if (!zenPid) return null;
  const out = execFileSync("bash", [
    "-lc",
    `for id in $(xdotool search --pid ${zenPid} 2>/dev/null); do
       title=$(xdotool getwindowname $id 2>/dev/null || true)
       echo "$id|$title"
     done`,
  ])
    .toString()
    .trim()
    .split("\n")
    .filter(Boolean);
  const match =
    out.find((line) => /YouTube|Before you continue|consent/i.test(line)) || out[0];
  return match?.split("|")[0] || null;
}

function acceptConsentUi() {
  const win = findZenWindow();
  if (!win) return false;
  execFileSync("xdotool", ["windowactivate", "--sync", win]);
  execFileSync("sleep", ["0.4"]);
  // Prefer clicking a visible Accept control if xdotool can find none via keys.
  for (let i = 0; i < 15; i++) {
    execFileSync("xdotool", ["key", "--window", win, "Tab"]);
    execFileSync("sleep", ["0.1"]);
  }
  execFileSync("xdotool", ["key", "--window", win, "Return"]);
  execFileSync("sleep", ["1"]);
  // Fallback: common YouTube consent button labels via typed access key path — press Enter again.
  execFileSync("xdotool", ["key", "--window", win, "Return"]);
  return true;
}

function scanProfileForExtensionBits() {
  const hits = [];
  const roots = [
    `${profile}/browser-extension-data`,
    `${profile}/storage`,
    `${profile}/extensions.json`,
  ];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    hits.push(root);
  }
  if (existsSync(`${profile}/extensions.json`)) {
    const txt = readFileSync(`${profile}/extensions.json`, "utf8");
    if (txt.includes("shortfence@local.dev")) hits.push("extensions.json:shortfence");
  }
  // recursive shallow search for shortfence string
  const stack = [profile];
  let checked = 0;
  while (stack.length && checked < 400) {
    const dir = stack.pop();
    let entries = [];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      checked += 1;
      const p = `${dir}/${ent.name}`;
      if (ent.isDirectory()) {
        if (!ent.name.startsWith(".") && checked < 400) stack.push(p);
      } else if (ent.name.includes("shortfence") || ent.name.endsWith(".json")) {
        try {
          const txt = readFileSync(p, "utf8");
          if (txt.includes("shortfence")) hits.push(p);
        } catch {
          // ignore
        }
      }
    }
  }
  return [...new Set(hits)].slice(0, 20);
}

const results = {
  installed: false,
  addonId: null,
  debuggerPort: null,
  currentUrl: null,
  title: null,
  openedShorts: false,
  consentHandled: false,
  profileEvidence: [],
  errors: [],
};

try {
  await waitFor(/Installed .* as a temporary add-on/);
  results.installed = true;
  results.addonId =
    output.match(/"id":"(shortfence@[^"]+)"/)?.[1] ?? "shortfence@local.dev";
  results.debuggerPort = Number(
    output.match(/Started devtools server on (\d+)/)?.[1] ||
      output.match(/Connecting to Firefox on port (\d+)/)?.[1],
  );

  await sleep(5000);

  const client = await connectToFirefox(results.debuggerPort);
  try {
    let list = await client.request("listTabs");
    let tab =
      (list.tabs || []).find((t) => (t.url || "").includes("youtube.com") || (t.url || "").includes("consent.youtube")) ||
      (list.tabs || []).find((t) => t.selected);

    results.currentUrl = tab?.url ?? null;
    results.title = tab?.title ?? null;

    if ((tab?.url || "").includes("consent.youtube.com")) {
      results.consentHandled = acceptConsentUi();
      await sleep(5000);
      list = await client.request("listTabs");
      tab =
        (list.tabs || []).find((t) => (t.url || "").includes("youtube.com")) ||
        (list.tabs || []).find((t) => t.selected);
      results.currentUrl = tab?.url ?? null;
      results.title = tab?.title ?? null;
    }

    if (tab && !(tab.url || "").includes("/shorts/") && !(tab.url || "").includes("consent.")) {
      const targetRes = await client.request({ to: tab.actor, type: "getTarget" });
      await client.request({
        to: targetRes.frame.actor,
        type: "navigateTo",
        url: shortsUrl,
      });
      await sleep(6000);
      list = await client.request("listTabs");
      tab =
        (list.tabs || []).find((t) => (t.url || "").includes("youtube.com")) ||
        (list.tabs || []).find((t) => t.selected);
    }

    if (tab) {
      try {
        const targetRes = await client.request({
          to: tab.actor,
          type: "getTarget",
        });
        results.currentUrl = targetRes.frame?.url || tab.url || null;
        results.title = targetRes.frame?.title || tab.title || null;
      } catch {
        results.currentUrl = tab.url || null;
        results.title = tab.title || null;
      }
    }

    results.openedShorts = Boolean((results.currentUrl || "").includes("/shorts/"));
  } finally {
    client.disconnect();
  }

  results.profileEvidence = scanProfileForExtensionBits();
} catch (error) {
  results.errors.push(String(error?.message || error));
} finally {
  child.kill("SIGTERM");
  await sleep(1500);
  if (child.exitCode === null) child.kill("SIGKILL");
}

console.log("\n=== SMOKE RESULT ===");
console.log(JSON.stringify(results, null, 2));
const ok = results.installed && results.errors.length === 0;
process.exit(ok ? 0 : 1);
