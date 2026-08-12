import { connectToFirefox } from "../node_modules/web-ext/lib/firefox/rdp-client.js";
import { RemoteFirefox } from "../node_modules/web-ext/lib/firefox/remote.js";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const PORT = Number(process.env.SOAK_RDP_PORT || 33095);
const DIST = "/home/af/codes/ShortFence/dist";
const OUT = "/tmp/shortfence-soak";
const SHORTS = [
  "https://www.youtube.com/shorts/AB1uBy0qLPM",
  "https://www.youtube.com/shorts/jNQXAC9IVRw",
  "https://www.youtube.com/shorts/8W1E-B08bVU",
  "https://www.youtube.com/shorts/AB1uBy0qLPM",
];

mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { steps: [], ok: true };
const step = (name, data) => {
  report.steps.push({ name, ...data, at: new Date().toISOString() });
  console.log(name, JSON.stringify(data));
};

function qaPid() {
  if (process.env.SOAK_ZEN_PID) return process.env.SOAK_ZEN_PID;
  try {
    return execFileSync("bash", [
      "-lc",
      `ss -ltnp 2>/dev/null | rg ':${PORT}\\b' | rg -o 'pid=[0-9]+' | rg -o '[0-9]+' | head -1`,
    ])
      .toString()
      .trim();
  } catch {
    return "";
  }
}

function optionsUrlFromTabs(tabs) {
  const hit = (tabs || []).find((t) => (t.url || "").includes("options.html"));
  if (hit?.url) return hit.url;
  return null;
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function attachRdpSink(client) {
  const buffered = new Map();
  const waiters = new Map();
  const take = (data) => {
    if (!(data?.type === "evaluationResult" && data.resultID)) return;
    const w = waiters.get(data.resultID);
    if (w) {
      waiters.delete(data.resultID);
      w(data);
      return;
    }
    buffered.set(data.resultID, data);
  };
  client.on("error", (err) => {
    const msg = String(err?.message || err);
    const m = msg.match(/Unexpected RDP message received: (.+)$/s);
    if (!m) {
      console.error("rdp error", msg.slice(0, 300));
      return;
    }
    try {
      take(JSON.parse(m[1]));
    } catch {
      console.error("rdp parse fail", msg.slice(0, 200));
    }
  });
  return {
    waitResult(resultID, timeoutMs = 8000) {
      if (buffered.has(resultID)) {
        const data = buffered.get(resultID);
        buffered.delete(resultID);
        return Promise.resolve(data);
      }
      return new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`eval timeout ${resultID}`)),
          timeoutMs,
        );
        waiters.set(resultID, (data) => {
          clearTimeout(timer);
          resolve(data);
        });
      });
    },
  };
}

async function evalJson(client, sink, tabActor, expression) {
  const targetRes = await client.request({ to: tabActor, type: "getTarget" });
  const consoleActor = targetRes.frame.consoleActor;
  const asyncRes = await client.request({
    to: consoleActor,
    type: "evaluateJSAsync",
    text: `JSON.stringify((() => { try { return (${expression}); } catch (e) { return { __error: String(e && e.message || e) }; } })())`,
  });
  const result = await sink.waitResult(asyncRes.resultID);
  if (result.hasException) {
    throw new Error(String(result.exceptionMessage || "eval exception"));
  }
  if (typeof result.result === "string") {
    return JSON.parse(result.result);
  }
  if (typeof result.result?.value === "string") {
    return JSON.parse(result.result.value);
  }
  return { __raw: result.result };
}

async function runStorageJob(client, sink, tabActor, jobSource) {
  const targetRes = await client.request({ to: tabActor, type: "getTarget" });
  const consoleActor = targetRes.frame.consoleActor;
  const start = await client.request({
    to: consoleActor,
    type: "evaluateJSAsync",
    text: `void (async () => {
      try {
        window.__sfJob = { done: false };
        const value = await (${jobSource})();
        window.__sfJob = { done: true, value };
      } catch (e) {
        window.__sfJob = { done: true, error: String(e && e.message || e) };
      }
    })(); "started"`,
  });
  await sink.waitResult(start.resultID).catch(() => undefined);
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    const probe = await evalJson(
      client,
      sink,
      tabActor,
      `window.__sfJob || { done: false }`,
    );
    if (probe.done) {
      if (probe.error) throw new Error(probe.error);
      return probe.value;
    }
  }
  throw new Error("storage job timeout");
}

async function listTabs(client) {
  let lastErr;
  for (let i = 0; i < 12; i++) {
    try {
      return (await client.request("listTabs")).tabs || [];
    } catch (error) {
      lastErr = error;
      await sleep(500);
    }
  }
  throw lastErr || new Error("listTabs failed");
}

async function refreshTab(client, tabActor) {
  const tabs = await listTabs(client);
  return (
    tabs.find((t) => t.actor === tabActor) ||
    tabs.find((t) => (t.url || "").includes("youtube.com")) ||
    tabs.find((t) => (t.url || "").includes("consent.youtube")) ||
    tabs.find((t) => t.selected)
  );
}

async function acceptConsentIfNeeded(client, sink, tab) {
  if (!(tab?.url || "").includes("consent.youtube")) return tab;
  await evalJson(
    client,
    sink,
    tab.actor,
    `(() => {
      const b = [...document.querySelectorAll("button")].find((x) =>
        /Accept all/i.test(x.textContent || ""),
      );
      if (b) { b.click(); return "accepted"; }
      return "missing";
    })()`,
  );
  await sleep(4000);
  return refreshTab(client, tab.actor);
}

async function navigate(client, sink, tabActor, url) {
  const targetRes = await client.request({ to: tabActor, type: "getTarget" });
  await client.request({ to: targetRes.frame.actor, type: "navigateTo", url });
  await sleep(3500);
  let tab = await refreshTab(client, tabActor);
  if (sink) tab = await acceptConsentIfNeeded(client, sink, tab);
  if ((tab?.url || "").includes("/watch?") && url.includes("/shorts/")) {
    const target2 = await client.request({ to: tab.actor, type: "getTarget" });
    await client.request({ to: target2.frame.actor, type: "navigateTo", url });
    await sleep(3500);
    tab = await refreshTab(client, tab.actor);
  }
  return tab;
}

function focusQa() {
  const pid = qaPid();
  if (!pid) return null;
  try {
    const wins = execFileSync("xdotool", ["search", "--pid", pid])
      .toString()
      .trim()
      .split("\n")
      .filter(Boolean);
    for (const w of wins) {
      const title = execFileSync("xdotool", ["getwindowname", w]).toString();
      if (/YouTube/i.test(title)) {
        execFileSync("xdotool", ["windowactivate", "--sync", w]);
        return w;
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function resolveOptionsBase(client) {
  const tabs = await listTabs(client);
  const existing = optionsUrlFromTabs(tabs);
  if (existing) return existing.replace(/options\.html.*$/, "options.html");
  // open about:debugging and scrape? fallback: ask addon via about:addons not easy.
  // Prefer reading from profile extensions storage path after first open via browser.runtime in content...
  // Use getRoot + addonsActor install path: navigate youtube then content script cannot open options easily.
  // Find uuid from profile.
  try {
    const uuid = execFileSync("bash", [
      "-lc",
      `python3 - <<'PY'
import json,glob,os
paths=glob.glob("/tmp/shortfence-qa-profile/storage/default/moz-extension+++*")
for p in paths:
  base=os.path.basename(p)
  if "userContextId" in base:
    u=base.split("moz-extension+++",1)[1].split("^",1)[0]
    print(u); break
PY`,
    ])
      .toString()
      .trim();
    if (uuid) return `moz-extension://${uuid}/options.html`;
  } catch {}
  return null;
}

async function ensureOptionsTab(client) {
  let tabs = await listTabs(client);
  let opt = tabs.find((t) => (t.url || "").includes("options.html"));
  if (opt) return opt;
  const optionsUrl = await resolveOptionsBase(client);
  if (!optionsUrl) throw new Error("could not resolve options URL");
  const carrier =
    tabs.find((t) => (t.url || "").startsWith("about:")) ||
    tabs.find((t) => !t.url) ||
    tabs[0];
  if (!carrier) throw new Error("no tab available for options");
  await navigate(client, null, carrier.actor, optionsUrl);
  tabs = await listTabs(client);
  opt = tabs.find((t) => (t.url || "").includes("options.html"));
  if (!opt) throw new Error("options tab missing after navigate");
  return opt;
}

async function main() {
  let client = await connectToFirefox(PORT);
  if (process.env.SOAK_SKIP_RELOAD !== "1") {
    const rf = new RemoteFirefox(client);
    await rf.installTemporaryAddon(DIST);
    step("reload", { ok: true });
    client.disconnect();
    await sleep(4000);
    client = await connectToFirefox(PORT);
  } else {
    step("reload", { skipped: true });
  }
  const sink = attachRdpSink(client);
  await listTabs(client);

  const opt = await ensureOptionsTab(client);
  step("optionsTab", { url: opt.url });

  const dateKey = todayKey();
  const nowIso = new Date().toISOString();
  const seed = await runStorageJob(
    client,
    sink,
    opt.actor,
    `async () => {
      const dateKey = ${JSON.stringify(dateKey)};
      const nowIso = ${JSON.stringify(nowIso)};
      const view = (id) => ({
        videoId: id,
        url: "https://www.youtube.com/shorts/" + id,
        title: id,
        channelName: null,
        channelHandle: null,
        channelUrl: null,
        description: null,
        durationSeconds: 20,
        dateKey,
        firstStartedAt: nowIso,
        countedAt: nowIso,
        lastViewedAt: nowIso,
        firstSessionWatchedSeconds: 5,
        totalWatchedSeconds: 5,
        highestWatchedPercentage: 25,
        completed: false,
        sessionCount: 1,
        metadataVersion: 1
      });
      await browser.storage.local.set({
        shortfence_state: {
          schemaVersion: 1,
          settings: {
            dailyLimit: 2,
            minWatchSeconds: 5,
            minWatchPercentage: 30,
            disableFeedNavigation: false,
            historyRetentionDays: 90,
            debugLogging: false
          },
          viewsByDate: {
            [dateKey]: {
              aaa11111111: view("aaa11111111"),
              bbb22222222: view("bbb22222222")
            }
          }
        }
      });
      const got = await browser.storage.local.get("shortfence_state");
      return {
        ok: true,
        dateKey,
        count: Object.keys(got.shortfence_state.viewsByDate[dateKey] || {}).length,
        limit: got.shortfence_state.settings.dailyLimit
      };
    }`,
  );
  step("seedStorage", seed);
  if (seed.count !== 2 || seed.limit !== 2) report.ok = false;

  let tabs = await listTabs(client);
  let yt =
    tabs.find((t) => (t.url || "").includes("youtube.com")) ||
    tabs.find((t) => (t.url || "").startsWith("about:")) ||
    tabs[0];
  yt = await navigate(client, sink, yt.actor, SHORTS[2]);
  focusQa();
  await sleep(2500);

  let probe = await evalJson(
    client,
    sink,
    yt.actor,
    `{
      href: location.href,
      overlay: !!document.getElementById("shortfence-overlay-root"),
      title: document.getElementById("shortfence-overlay-title")?.textContent || null,
      hideAttr: document.documentElement.hasAttribute("data-shortfence-hidden-shorts")
    }`,
  );
  step("blockOnExhaustedShort", probe);
  if (!probe.overlay || !(probe.href || "").includes("/shorts/")) report.ok = false;

  yt = await navigate(client, sink, yt.actor, "https://www.youtube.com/");
  focusQa();
  await sleep(3000);
  probe = await evalJson(
    client,
    sink,
    yt.actor,
    `{
      href: location.href,
      hideAttr: document.documentElement.hasAttribute("data-shortfence-hidden-shorts"),
      hideNodes: document.querySelectorAll(".shortfence-hide-shorts").length,
      overlay: !!document.getElementById("shortfence-overlay-root")
    }`,
  );
  step("homeHidesShorts", probe);
  if (!probe.hideAttr && probe.hideNodes === 0) report.ok = false;

  // Open second tab via window.open from current page
  await evalJson(
    client,
    sink,
    yt.actor,
    `(() => { window.open(${JSON.stringify(SHORTS[3])}, "_blank"); return true; })()`,
  );
  await sleep(4500);
  tabs = await listTabs(client);
  let tab2 = tabs.find(
    (t) => t.actor !== yt.actor && (t.url || "").includes("youtube.com"),
  );
  if (tab2) {
    tab2 = await navigate(client, sink, tab2.actor, SHORTS[3]);
    await sleep(2500);
    const probe2 = await evalJson(
      client,
      sink,
      tab2.actor,
      `{
        href: location.href,
        overlay: !!document.getElementById("shortfence-overlay-root"),
        title: document.getElementById("shortfence-overlay-title")?.textContent || null
      }`,
    );
    step("secondTabBlocked", probe2);
    if (!probe2.overlay) report.ok = false;
  } else {
    step("secondTabBlocked", { skipped: true });
  }

  await runStorageJob(
    client,
    sink,
    opt.actor,
    `async () => {
      await browser.storage.local.set({
        shortfence_state: {
          schemaVersion: 1,
          settings: {
            dailyLimit: 5,
            minWatchSeconds: 5,
            minWatchPercentage: 30,
            disableFeedNavigation: false,
            historyRetentionDays: 90,
            debugLogging: false
          },
          viewsByDate: {}
        }
      });
      return { ok: true };
    }`,
  );
  step("resetForPause", { ok: true });

  yt = await navigate(client, sink, yt.actor, SHORTS[0]);
  focusQa();
  await sleep(4000);
  // Prefer DOM pause over xdotool so multi-display focus is irrelevant
  await evalJson(
    client,
    sink,
    yt.actor,
    `(() => {
      const v = document.querySelector("video");
      if (!v) return "no-video";
      v.pause();
      return "paused";
    })()`,
  );
  await sleep(2200);
  const pausedProbe = await evalJson(
    client,
    sink,
    yt.actor,
    `{
      videos: [...document.querySelectorAll("video")].slice(0, 3).map((v) => ({
        paused: v.paused,
        ct: Math.round(v.currentTime),
        rs: v.readyState
      })),
      overlay: !!document.getElementById("shortfence-overlay-root")
    }`,
  );
  await sleep(2200);
  const pausedProbe2 = await evalJson(
    client,
    sink,
    yt.actor,
    `{
      videos: [...document.querySelectorAll("video")].slice(0, 3).map((v) => ({
        paused: v.paused,
        ct: Math.round(v.currentTime)
      }))
    }`,
  );
  const stayed =
    Array.isArray(pausedProbe.videos) &&
    pausedProbe.videos.some((v) => v.paused) &&
    Array.isArray(pausedProbe2.videos) &&
    pausedProbe2.videos.some((v) => v.paused);
  step("pauseStaysPaused", { stayed, pausedProbe, pausedProbe2 });
  if (!stayed) report.ok = false;

  step("dateReset", { note: "unit tests cover date/quota reset" });

  writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
  console.log("\n=== FINAL ===", report.ok ? "PASS" : "FAIL");
  client.disconnect();
  process.exit(report.ok ? 0 : 2);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
