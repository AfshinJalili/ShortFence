import "@shared/browser-polyfill";
import { PRODUCT_NAME } from "@shared/brand";
import { formatResetTime } from "@shared/date";
import { sendMessage } from "@shared/messages";
import { hydrateIcons, iconSvg } from "@shared/icons";
import { YOUTUBE_ORIGINS, hasSiteAccess, requestSiteAccess } from "@shared/site-access";
import { ensureSwitchSupport } from "@shared/switch-support";
import type { HistoryStats, Settings, TodaySummary, YouTubeTimeView } from "@shared/types";
import { YT_TIME_STORAGE_KEY, formatMinutes, formatMinutesShort } from "@shared/youtube-time";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const productName = $("product-name");
const errorEl = $("error");
const quota = $("quota");
const quotaRing = document.getElementById("quota-ring") as unknown as SVGSVGElement;
const dailyLimit = $<HTMLInputElement>("daily-limit");
const limitDown = $<HTMLButtonElement>("limit-down");
const limitUp = $<HTMLButtonElement>("limit-up");
const todayLine = $("today-line");
const resetLabel = $("reset-label");
const minSeconds = $<HTMLInputElement>("min-seconds");
const minPercent = $<HTMLInputElement>("min-percent");
const retention = $<HTMLInputElement>("retention");
const navToggle = $<HTMLInputElement>("nav-toggle");
const pillToggle = $<HTMLInputElement>("pill-toggle");
const debugToggle = $<HTMLInputElement>("debug-toggle");
const timerToggle = $<HTMLInputElement>("timer-toggle");
const breakSuggest = $<HTMLSelectElement>("break-suggest");
const styleInputs = [...document.querySelectorAll<HTMLInputElement>('input[name="timerStyle"]')];
const ytTotals = $("yt-totals");
const ytWeekChart = $("yt-week-chart");
const saveStatus = $("save-status");
const totals = $("totals");
const weekChart = $("week-chart");
const topChannels = $("top-channels");
const channelsEmpty = $("channels-empty");
const historyBody = $("history-body");
const historyEmpty = $("history-empty");
const confirmClear = $<HTMLDialogElement>("confirm-clear");

productName.textContent = PRODUCT_NAME;
hydrateIcons();

// The history header sticks just under the sticky masthead.
const masthead = document.querySelector<HTMLElement>(".masthead");
if (masthead) {
  new ResizeObserver(() => {
    document.documentElement.style.setProperty("--masthead-h", `${masthead.offsetHeight}px`);
  }).observe(masthead);
}

const LIMIT_MIN = 0;
const LIMIT_MAX = 100;

let summary: TodaySummary | null = null;
let shownLimit = -1;

// ---------- errors & save status ----------

function showError(message: string): void {
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function clearError(): void {
  errorEl.hidden = true;
}

let statusTimer = 0;
function setStatus(state: "saving" | "saved" | "error", text: string): void {
  window.clearTimeout(statusTimer);
  saveStatus.dataset.state = state;
  saveStatus.textContent = text;
  if (state === "saved") {
    statusTimer = window.setTimeout(() => {
      delete saveStatus.dataset.state;
    }, 2000);
  }
}

// ---------- tabs ----------

const tabs = [...document.querySelectorAll<HTMLButtonElement>(".tablist button")];
const panelFor = (tab: HTMLButtonElement): HTMLElement => $(tab.id.replace("tab-", "panel-"));
const hasNativeFocusGroup = Object.hasOwn(HTMLElement.prototype, "focusGroup");
const HASHES: Record<string, string> = { "tab-rules": "#rules", "tab-activity": "#activity", "tab-data": "#data" };

function selectTab(selected: HTMLButtonElement, opts: { focus?: boolean; updateHash?: boolean } = {}): void {
  for (const tab of tabs) {
    const on = tab === selected;
    tab.setAttribute("aria-selected", String(on));
    tab.toggleAttribute("focusgroupstart", on);
    // Keep the tab stop on the selected tab (the polyfill otherwise keeps the
    // last-focused one after a click or find-in-page selection).
    if (!hasNativeFocusGroup) tab.tabIndex = on ? 0 : -1;
    const panel = panelFor(tab);
    if (on) {
      panel.hidden = false;
      panel.removeAttribute("hidden");
    } else {
      panel.setAttribute("hidden", "until-found");
    }
  }
  selected.scrollIntoView({ block: "nearest", inline: "nearest" });
  if (opts.focus) selected.focus();
  if (opts.updateHash) history.replaceState(null, "", HASHES[selected.id]);
}

// Selection follows focus (arrow keys move focus within the focusgroup).
for (const tab of tabs) {
  tab.addEventListener("click", () => selectTab(tab, { updateHash: true }));
  tab.addEventListener("focus", () => {
    if (tab.getAttribute("aria-selected") !== "true") selectTab(tab, { updateHash: true });
  });
  // Find-in-page revealed a hidden panel: select its tab.
  panelFor(tab).addEventListener("beforematch", () => selectTab(tab, { updateHash: true }));
}

function selectFromHash(): void {
  const id = Object.entries(HASHES).find(([, hash]) => hash === location.hash)?.[0];
  const tab = tabs.find((t) => t.id === id);
  if (tab) selectTab(tab);
}
window.addEventListener("hashchange", selectFromHash);
selectFromHash();

async function ensureFocusGroupSupport(): Promise<void> {
  if (hasNativeFocusGroup) return;
  // The polyfill doesn't infer roles; add the tablist/tab roles it would.
  const list = document.querySelector(".tablist");
  list?.setAttribute("role", "tablist");
  for (const tab of tabs) tab.setAttribute("role", "tab");
  const { polyfill } = await import("@microsoft/focusgroup-polyfill/shadowless");
  polyfill(document.body);
}

// ---------- quota ring (one segment per allowed Short) ----------

const SVG_NS = "http://www.w3.org/2000/svg";
const R = 88;
const C = 100;

function arcPath(startDeg: number, endDeg: number): string {
  const rad = (d: number): number => ((d - 90) * Math.PI) / 180;
  const x1 = C + R * Math.cos(rad(startDeg));
  const y1 = C + R * Math.sin(rad(startDeg));
  const x2 = C + R * Math.cos(rad(endDeg));
  const y2 = C + R * Math.sin(rad(endDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function drawRing(limit: number, used: number): void {
  const previous = shownLimit;
  shownLimit = limit;
  quotaRing.replaceChildren();
  const remaining = limit - used;
  quota.dataset.tone = limit > 0 && remaining === 1 ? "last" : remaining <= 0 ? "out" : "ok";

  // Past ~36 segments the gaps stop reading; draw a continuous ring instead.
  const segments = Math.max(1, Math.min(limit, 36));
  const continuous = limit > 36 || limit === 0;
  const gap = continuous ? 0 : segments === 1 ? 0 : 3;
  const span = 360 / segments;

  if (continuous) {
    const track = document.createElementNS(SVG_NS, "circle");
    track.setAttribute("cx", String(C));
    track.setAttribute("cy", String(C));
    track.setAttribute("r", String(R));
    track.setAttribute("class", "seg");
    track.setAttribute("fill", "none");
    track.setAttribute("stroke-width", "12");
    quotaRing.append(track);
    if (limit > 0 && used > 0) {
      const frac = Math.min(1, used / limit);
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", frac >= 1 ? arcPath(0, 359.99) : arcPath(0, frac * 360));
      p.setAttribute("class", "seg used");
      quotaRing.append(p);
    }
    return;
  }

  for (let i = 0; i < segments; i++) {
    const p = document.createElementNS(SVG_NS, "path");
    const start = i * span + gap / 2;
    const end = (i + 1) * span - gap / 2;
    p.setAttribute("d", segments === 1 ? arcPath(0, 359.99) : arcPath(start, end));
    p.setAttribute("pathLength", "1");
    p.setAttribute("stroke-dasharray", "1 1");
    const cls = ["seg"];
    if (i < used) cls.push("used");
    // A segment the user just added draws itself in.
    if (previous >= 0 && limit > previous && i >= previous) cls.push("added");
    p.setAttribute("class", cls.join(" "));
    quotaRing.append(p);
  }
}

function renderLimit(limit: number): void {
  const used = summary?.count ?? 0;
  if (document.activeElement !== dailyLimit) dailyLimit.value = String(limit);
  limitDown.disabled = limit <= LIMIT_MIN;
  limitUp.disabled = limit >= LIMIT_MAX;
  drawRing(limit, used);
  const left = Math.max(0, limit - used);
  todayLine.textContent =
    limit === 0
      ? "Shorts are off"
      : left === 0
        ? `All ${limit} watched today`
        : `${used} of ${limit} watched today`;
  if (summary) {
    const watched = summary.watchedSecondsToday ? ` · ${formatDuration(summary.watchedSecondsToday)} watched` : "";
    resetLabel.textContent = `Resets ${formatResetTime(summary.nextResetAt)}${watched}`;
  }
}

// ---------- saving ----------

let saveChain: Promise<unknown> = Promise.resolve();

function save(patch: Partial<Settings>): void {
  setStatus("saving", "Saving…");
  saveChain = saveChain
    .then(() => sendMessage({ type: "UPDATE_SETTINGS", settings: patch }))
    .then((settings) => {
      fillSettings(settings);
      setStatus("saved", "Saved");
      clearError();
    })
    .catch((error) => {
      setStatus("error", "Couldn't save");
      showError(error instanceof Error ? error.message : "Couldn't save your settings. Try again.");
    });
}

function clampField(input: HTMLInputElement): number | null {
  if (input.value.trim() === "" || !input.checkValidity()) {
    input.reportValidity();
    return null;
  }
  return Number(input.value);
}

function stepLimit(delta: number): void {
  const current = Number(dailyLimit.value) || 0;
  const next = Math.min(LIMIT_MAX, Math.max(LIMIT_MIN, current + delta));
  if (next === current) return;
  dailyLimit.value = String(next);
  renderLimit(next);
  save({ dailyLimit: next });
}

limitDown.addEventListener("click", () => stepLimit(-1));
limitUp.addEventListener("click", () => stepLimit(1));
dailyLimit.addEventListener("input", () => {
  const n = Number(dailyLimit.value);
  if (dailyLimit.value !== "" && dailyLimit.checkValidity()) renderLimit(n);
});
dailyLimit.addEventListener("change", () => {
  const n = clampField(dailyLimit);
  if (n !== null) save({ dailyLimit: n });
});

const numberFields: Array<[HTMLInputElement, keyof Settings]> = [
  [minSeconds, "minWatchSeconds"],
  [minPercent, "minWatchPercentage"],
  [retention, "historyRetentionDays"],
];
for (const [input, key] of numberFields) {
  input.addEventListener("change", () => {
    const n = clampField(input);
    if (n !== null) save({ [key]: n } as Partial<Settings>);
  });
}

const switches: Array<[HTMLInputElement, keyof Settings]> = [
  [navToggle, "disableFeedNavigation"],
  [pillToggle, "showMastheadCounter"],
  [debugToggle, "debugLogging"],
  [timerToggle, "showYouTubeTimer"],
];
for (const [input, key] of switches) {
  input.addEventListener("change", () => save({ [key]: input.checked } as Partial<Settings>));
}

breakSuggest.addEventListener("change", () => save({ breakSuggestMinutes: Number(breakSuggest.value) }));
for (const input of styleInputs) {
  input.addEventListener("change", () => {
    if (input.checked) save({ timerStyle: input.value as Settings["timerStyle"] });
  });
}

// The "Live seconds" preview ticks like the real thing.
{
  let s = 71 * 60 + 42;
  const sec = document.querySelector<HTMLElement>(".style-opt .clock .sec");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  window.setInterval(() => {
    if (!sec || reduced.matches) return;
    s += 1;
    sec.textContent = `:${String(s % 60).padStart(2, "0")}`;
    sec.parentElement!.firstChild!.textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}`;
  }, 1000);
}

$("reset-settings").addEventListener("click", () => {
  setStatus("saving", "Resetting…");
  void sendMessage({ type: "RESET_SETTINGS" })
    .then(async (settings) => {
      fillSettings(settings);
      await refreshSummary();
      setStatus("saved", "Defaults restored");
    })
    .catch((error) => {
      setStatus("error", "Couldn't reset");
      showError(error instanceof Error ? error.message : "Couldn't reset your settings.");
    });
});

function fillSettings(settings: Settings): void {
  if (document.activeElement !== minSeconds) minSeconds.value = String(settings.minWatchSeconds);
  if (document.activeElement !== minPercent) minPercent.value = String(settings.minWatchPercentage);
  if (document.activeElement !== retention) retention.value = String(settings.historyRetentionDays);
  navToggle.checked = settings.disableFeedNavigation;
  pillToggle.checked = settings.showMastheadCounter;
  debugToggle.checked = settings.debugLogging;
  timerToggle.checked = settings.showYouTubeTimer;
  breakSuggest.value = String(settings.breakSuggestMinutes);
  for (const input of styleInputs) input.checked = input.value === settings.timerStyle;
  if (summary) summary = { ...summary, limit: settings.dailyLimit };
  renderLimit(settings.dailyLimit);
}

// ---------- activity ----------

function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "–";
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return `${r}s`;
  if (m < 60) return r ? `${m}m ${r}s` : `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const dateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}


function renderActivity(history: HistoryStats, limit: number): void {
  const totalWord = history.totalShorts === 1 ? "Short" : "Shorts";
  totals.replaceChildren();
  const b1 = document.createElement("b");
  b1.textContent = `${history.totalShorts} ${totalWord}`;
  const b2 = document.createElement("b");
  b2.textContent = formatDuration(history.totalWatchedSeconds);
  totals.append(b1, " in your history, ", b2, " watched in total.");

  // Week chart, oldest to newest, with the current limit as a reference line.
  weekChart.replaceChildren();
  const days = [...history.last7Days].reverse();
  const max = Math.max(1, limit, ...days.map((d) => d.count));
  days.forEach((day, i) => {
    const li = document.createElement("li");
    const isToday = i === days.length - 1;
    if (isToday) li.classList.add("today");
    if (day.count === 0) li.classList.add("zero");
    const date = parseDateKey(day.dateKey);
    li.setAttribute(
      "aria-label",
      `${isToday ? "Today" : dateFormat.format(date)}: ${day.count} ${day.count === 1 ? "Short" : "Shorts"}`,
    );
    const count = document.createElement("span");
    count.className = "count";
    count.setAttribute("aria-hidden", "true");
    count.textContent = String(day.count);
    const bar = document.createElement("span");
    bar.className = "bar";
    bar.style.setProperty("--h", String(day.count / max));
    bar.style.setProperty("--i", String(i));
    const label = document.createElement("span");
    label.className = "day";
    label.setAttribute("aria-hidden", "true");
    label.textContent = isToday ? "Today" : dayFormat.format(date);
    li.append(count, bar, label);
    weekChart.append(li);
  });
  if (limit > 0) {
    const line = document.createElement("div");
    line.className = "limit-line";
    line.setAttribute("aria-hidden", "true");
    line.style.setProperty("--limit-h", String(limit / max));
    const tag = document.createElement("span");
    tag.textContent = `Limit ${limit}`;
    line.append(tag);
    weekChart.append(line);
  }

  // Top channels with a share bar relative to the leader.
  topChannels.replaceChildren();
  const lead = history.topChannels[0]?.count ?? 1;
  for (const channel of history.topChannels) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = channel.name;
    const n = document.createElement("span");
    n.className = "n";
    n.textContent = String(channel.count);
    const share = document.createElement("span");
    share.className = "share";
    share.setAttribute("aria-hidden", "true");
    const fill = document.createElement("i");
    fill.style.setProperty("--w", String(channel.count / lead));
    share.append(fill);
    li.append(name, n, share);
    topChannels.append(li);
  }
  channelsEmpty.hidden = history.topChannels.length > 0;

  // History table.
  historyBody.replaceChildren();
  for (const view of history.recent) {
    const tr = document.createElement("tr");
    const date = document.createElement("td");
    date.className = "date";
    date.textContent = dateFormat.format(parseDateKey(view.dateKey));
    const title = document.createElement("td");
    title.className = "title";
    const a = document.createElement("a");
    a.href = view.url;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = view.title ?? `Short ${view.videoId}`;
    title.append(a);
    const channel = document.createElement("td");
    channel.className = "channel";
    channel.textContent = view.channelName ?? view.channelHandle ?? "–";
    const length = document.createElement("td");
    length.className = "num len";
    length.textContent = formatDuration(view.durationSeconds);
    const watched = document.createElement("td");
    watched.className = "num watched";
    watched.textContent = formatDuration(view.totalWatchedSeconds);
    const done = document.createElement("td");
    done.className = "num";
    if (view.completed) {
      const svg = iconSvg("check", "done");
      svg.removeAttribute("aria-hidden");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", "Yes");
      done.append(svg);
    } else {
      const no = document.createElement("span");
      no.textContent = "–";
      no.setAttribute("aria-label", "No");
      done.append(no);
    }
    tr.append(date, title, channel, length, watched, done);
    historyBody.append(tr);
  }
  const hasHistory = history.recent.length > 0;
  historyEmpty.hidden = hasHistory;
  (historyBody.closest(".table-wrap") as HTMLElement).hidden = !hasHistory;
  $<HTMLButtonElement>("export-json").disabled = !hasHistory;
  $<HTMLButtonElement>("export-csv").disabled = !hasHistory;
  $<HTMLButtonElement>("clear-history").disabled = !hasHistory;
}

function renderYouTubeTime(view: YouTubeTimeView): void {
  const days = [...view.last7Days].reverse();
  const total = days.reduce((sum, d) => sum + d.seconds, 0);
  const today = days[days.length - 1]?.seconds ?? 0;
  ytTotals.replaceChildren();
  const b1 = document.createElement("b");
  b1.textContent = formatMinutes(today);
  const b2 = document.createElement("b");
  b2.textContent = formatMinutes(total / 7);
  ytTotals.append(b1, " today so far, ", b2, " a day on average this week.");

  ytWeekChart.replaceChildren();
  // Whole minutes, so a bar never shows for time the label calls "0m".
  const minutes = days.map((d) => Math.floor(d.seconds / 60));
  const max = Math.max(1, ...minutes);
  days.forEach((day, i) => {
    const li = document.createElement("li");
    const isToday = i === days.length - 1;
    if (isToday) li.classList.add("today");
    if (minutes[i] === 0) li.classList.add("zero");
    const date = parseDateKey(day.dateKey);
    li.setAttribute("aria-label", `${isToday ? "Today" : dateFormat.format(date)}: ${formatMinutes(day.seconds)}`);
    const count = document.createElement("span");
    count.className = "count";
    count.setAttribute("aria-hidden", "true");
    count.textContent = formatMinutesShort(day.seconds);
    const bar = document.createElement("span");
    bar.className = "bar";
    bar.style.setProperty("--h", String((minutes[i] ?? 0) / max));
    bar.style.setProperty("--i", String(i));
    const label = document.createElement("span");
    label.className = "day";
    label.setAttribute("aria-hidden", "true");
    label.textContent = isToday ? "Today" : dayFormat.format(date);
    li.append(count, bar, label);
    ytWeekChart.append(li);
  });
}

async function loadYouTubeTime(): Promise<void> {
  try {
    renderYouTubeTime(await sendMessage({ type: "GET_YT_TIME" }));
  } catch {
    // The rest of the page still works; the chart just stays empty.
  }
}

// ---------- data ----------

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

$("export-json").addEventListener("click", () => {
  void sendMessage({ type: "EXPORT_JSON" })
    .then((result) => download("shortfence-history.json", result.json, "application/json"))
    .catch((error) => showError(error instanceof Error ? error.message : "The JSON download failed."));
});

$("export-csv").addEventListener("click", () => {
  void sendMessage({ type: "EXPORT_CSV" })
    .then((result) => download("shortfence-history.csv", result.csv, "text/csv"))
    .catch((error) => showError(error instanceof Error ? error.message : "The CSV download failed."));
});

confirmClear.addEventListener("close", () => {
  const choice = confirmClear.returnValue;
  confirmClear.returnValue = "";
  if (choice !== "clear") return;
  void sendMessage({ type: "CLEAR_HISTORY" })
    .then(() => Promise.all([load(), loadYouTubeTime()]))
    .catch((error) => showError(error instanceof Error ? error.message : "Couldn't clear your history."));
});

// ---------- load ----------

async function refreshSummary(): Promise<void> {
  summary = await sendMessage({ type: "GET_TODAY_SUMMARY" });
  renderLimit(summary.limit);
}

async function load(): Promise<void> {
  try {
    const [settings, today, history] = await Promise.all([
      sendMessage({ type: "GET_SETTINGS" }),
      sendMessage({ type: "GET_TODAY_SUMMARY" }),
      sendMessage({ type: "GET_HISTORY" }),
    ]);
    summary = today;
    fillSettings(settings);
    renderActivity(history, settings.dailyLimit);
    clearError();
  } catch (error) {
    showError(error instanceof Error ? error.message : "Couldn't load your ShortFence data. Reload the page to try again.");
  }
}

// Keep the page live while YouTube is open in another tab.
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if ("shortfence_state" in changes) void load();
  // YouTube time is reported every few seconds; the chart only needs minutes.
  if (YT_TIME_STORAGE_KEY in changes) scheduleYouTubeTimeRefresh();
});

let ytRefreshTimer = 0;
function scheduleYouTubeTimeRefresh(): void {
  if (ytRefreshTimer) return;
  ytRefreshTimer = window.setTimeout(() => {
    ytRefreshTimer = 0;
    void loadYouTubeTime();
  }, 30_000);
}

// ---------- site access ----------

const accessBox = $("access");
const accessTitle = $("access-title");
const accessSub = $("access-sub");
const accessAllow = $<HTMLButtonElement>("access-allow");
/** Access was just granted here; the banner stays to offer a reload. */
let accessJustGranted = false;

async function checkAccess(): Promise<void> {
  const granted = await hasSiteAccess();
  if (!granted) {
    accessJustGranted = false;
    accessTitle.textContent = "ShortFence is off on YouTube";
    accessSub.textContent =
      "Your browser hasn't given ShortFence access to youtube.com, so the limit and the top-bar timer only start after you click its toolbar button. Allow it once and it runs on every YouTube tab.";
    accessAllow.textContent = "Allow on YouTube";
    accessBox.hidden = false;
    return;
  }
  if (!accessJustGranted) {
    accessBox.hidden = true;
    return;
  }
  accessTitle.textContent = "ShortFence is on for YouTube";
  accessSub.textContent = "Reload your open YouTube tabs to start it there.";
  accessAllow.textContent = "Reload YouTube tabs";
  accessBox.hidden = false;
}

accessAllow.addEventListener("click", () => {
  if (accessJustGranted) {
    void browser.tabs
      .query({ url: YOUTUBE_ORIGINS })
      .then((tabs) => Promise.all(tabs.map((tab) => (tab.id !== undefined ? browser.tabs.reload(tab.id) : undefined))))
      .then(() => {
        accessJustGranted = false;
        accessBox.hidden = true;
      })
      .catch(() => undefined);
    return;
  }
  // No await before this: the request needs the click's user gesture.
  void requestSiteAccess().then((granted) => {
    if (granted) accessJustGranted = true;
    void checkAccess();
  });
});

// Access can also change from the browser's own menus while this page is open.
browser.permissions.onAdded?.addListener(() => void checkAccess());
browser.permissions.onRemoved?.addListener(() => void checkAccess());

void checkAccess();
void ensureSwitchSupport();
void ensureFocusGroupSupport();
void load();
void loadYouTubeTime();
