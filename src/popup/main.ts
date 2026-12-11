import "@shared/browser-polyfill";
import { PRODUCT_NAME } from "@shared/brand";
import { formatResetTime } from "@shared/date";
import { sendMessage } from "@shared/messages";
import { hydrateIcons, iconSvg } from "@shared/icons";
import { YOUTUBE_ORIGINS, hasSiteAccess, requestSiteAccess } from "@shared/site-access";
import { ensureSwitchSupport } from "@shared/switch-support";
import type { BreakLength, Settings, YouTubeTimeView } from "@shared/types";
import { formatClock, formatMinutes, isBreakLength } from "@shared/youtube-time";

const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T | null;

const productName = $("product-name");
const ring = $<HTMLProgressElement>("ring");
const countEl = $("count");
const limitEl = $("limit");
const remainingLabel = $("remaining-label");
const resetLabel = $("reset-label");
const recentList = $("recent-list");
const empty = $("empty");
const errorEl = $("error");
const navToggle = $<HTMLInputElement>("nav-toggle");
const pillToggle = $<HTMLInputElement>("pill-toggle");
const limitInput = $<HTMLInputElement>("limit-input");
const openOptions = $("open-options");
const timerToggle = $<HTMLInputElement>("timer-toggle");
const ytIcon = document.getElementById("yt-icon") as unknown as SVGSVGElement | null;
const ytMain = $("yt-main");
const ytSub = $("yt-sub");
const ytAction = $<HTMLButtonElement>("yt-action");
const ytChips = $("yt-chips");
const ytConfirm = $("yt-confirm");
const ytEnd = $<HTMLButtonElement>("yt-end");
const ytKeep = $<HTMLButtonElement>("yt-keep");

if (productName) productName.textContent = PRODUCT_NAME;
hydrateIcons();

function showError(message: string): void {
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  if (m === 0) return `${s}s`;
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

async function load(): Promise<void> {
  try {
    const summary = await sendMessage({ type: "GET_TODAY_SUMMARY" });
    const { count, limit, remaining } = summary;
    if (countEl) countEl.textContent = String(count);
    if (limitEl) limitEl.textContent = `/${limit}`;
    if (ring) {
      // <progress> needs max > 0; a limit of 0 reads as "full".
      const max = Math.max(1, limit);
      const value = limit <= 0 ? 1 : Math.min(count, max);
      ring.max = max;
      ring.value = value;
      ring.dataset.tone = remaining <= 0 ? "out" : remaining === 1 ? "last" : "ok";
      ring.style.setProperty("--value", String((value / max) * 100));
      ring.setAttribute("aria-valuetext", `${count} of ${limit} Shorts watched today`);
    }
    if (remainingLabel) {
      remainingLabel.textContent =
        remaining <= 0
          ? "No Shorts left today"
          : remaining === 1
            ? "1 Short left"
            : `${remaining} Shorts left`;
    }
    if (resetLabel) {
      const watched = summary.watchedSecondsToday
        ? ` · ${formatDuration(summary.watchedSecondsToday)} watched`
        : "";
      resetLabel.textContent = `Resets ${formatResetTime(summary.nextResetAt)}${watched}`;
    }
    if (navToggle) navToggle.checked = summary.disableFeedNavigation;
    if (pillToggle) pillToggle.checked = summary.showMastheadCounter;
    if (timerToggle) {
      const settings = await sendMessage({ type: "GET_SETTINGS" });
      timerToggle.checked = settings.showYouTubeTimer;
    }
    if (limitInput && document.activeElement !== limitInput) limitInput.value = String(limit);

    if (recentList) {
      recentList.replaceChildren();
      for (const view of summary.recent) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.className = "row";
        a.href = view.url;
        a.target = "_blank";
        a.rel = "noreferrer";
        const t = document.createElement("span");
        t.className = "t";
        t.textContent = view.title ?? view.videoId;
        a.append(t);
        if (view.channelName) {
          const c = document.createElement("span");
          c.className = "c";
          c.textContent = view.channelName;
          a.append(c);
        }
        li.append(a);
        recentList.append(li);
      }
    }
    empty?.classList.toggle("hidden", summary.recent.length > 0);
  } catch (error) {
    showError(error instanceof Error ? error.message : "Could not load ShortFence status.");
  }
}

function save(settings: Partial<Settings>): void {
  void sendMessage({ type: "UPDATE_SETTINGS", settings })
    .then(() => load())
    .catch((error) => {
      showError(error instanceof Error ? error.message : "Failed to update setting.");
      void load();
    });
}

navToggle?.addEventListener("change", () => save({ disableFeedNavigation: navToggle.checked }));
pillToggle?.addEventListener("change", () => save({ showMastheadCounter: pillToggle.checked }));
timerToggle?.addEventListener("change", () => save({ showYouTubeTimer: timerToggle.checked }));
limitInput?.addEventListener("change", () => {
  const n = Number(limitInput.value);
  if (Number.isFinite(n)) save({ dailyLimit: n });
});

openOptions?.addEventListener("click", () => {
  void browser.runtime.openOptionsPage();
  window.close();
});

// ---------- YouTube time ----------

let ytView: YouTubeTimeView | null = null;
let ytMode: "idle" | "picking" | "confirming" = "idle";
let ytIconName = "";

function setYtIcon(name: "timer" | "coffee"): void {
  if (!ytIcon || ytIconName === name) return;
  ytIconName = name;
  const fresh = iconSvg(name, "ico");
  ytIcon.replaceChildren(...fresh.childNodes);
  ytIcon.setAttribute("viewBox", fresh.getAttribute("viewBox") ?? "");
}

function renderYouTubeTime(): void {
  if (!ytView || !ytMain || !ytSub || !ytAction || !ytChips || !ytConfirm) return;
  const now = Date.now();
  const onBreak = ytView.onBreak && ytView.breakUntil !== null && now < ytView.breakUntil;
  if (!onBreak && ytMode === "confirming") ytMode = "idle";
  if (onBreak && ytMode === "picking") ytMode = "idle";

  if (onBreak && ytView.breakUntil !== null) {
    setYtIcon("coffee");
    const until = formatClock(ytView.breakUntil);
    ytMain.textContent = "On a break";
    ytSub.textContent =
      ytView.breakKind === "today"
        ? `Until ${until}`
        : `${formatMinutes(Math.max(1, Math.ceil((ytView.breakUntil - now) / 60_000)) * 60)} left · until ${until}`;
    ytAction.textContent = "End break";
    ytAction.classList.add("text");
    ytAction.hidden = ytMode === "confirming";
    ytAction.removeAttribute("aria-expanded");
  } else {
    setYtIcon("timer");
    ytMain.textContent = `${formatMinutes(ytView.todaySeconds)} today`;
    // Time since the last report isn't known here; a session that lapsed reads as 0.
    ytSub.textContent =
      ytMode === "picking" ? "Pick a break length" : `${formatMinutes(ytView.sessionSeconds)} this session`;
    ytAction.textContent = ytMode === "picking" ? "Cancel" : "Take a break";
    ytAction.classList.toggle("text", ytMode === "picking");
    ytAction.hidden = false;
    ytAction.setAttribute("aria-expanded", String(ytMode === "picking"));
  }
  ytChips.hidden = ytMode !== "picking";
  ytConfirm.hidden = ytMode !== "confirming";
}

function applyYouTubeTime(view: YouTubeTimeView): void {
  ytView = view;
  renderYouTubeTime();
}

async function loadYouTubeTime(): Promise<void> {
  try {
    applyYouTubeTime(await sendMessage({ type: "GET_YT_TIME" }));
  } catch (error) {
    showError(error instanceof Error ? error.message : "Could not load YouTube time.");
  }
}

ytAction?.addEventListener("click", () => {
  if (ytView?.onBreak) {
    ytMode = "confirming";
    renderYouTubeTime();
    ytKeep?.focus();
    return;
  }
  ytMode = ytMode === "picking" ? "idle" : "picking";
  renderYouTubeTime();
  if (ytMode === "picking") ytChips?.querySelector<HTMLButtonElement>("button")?.focus();
});

ytChips?.addEventListener("click", (event) => {
  const chip = (event.target as Element).closest<HTMLButtonElement>("[data-length]");
  if (!chip) return;
  const raw = chip.dataset.length;
  const length = raw === "today" ? "today" : Number(raw);
  if (!isBreakLength(length)) return;
  ytMode = "idle";
  void sendMessage({ type: "START_BREAK", length: length as BreakLength })
    .then(applyYouTubeTime)
    .then(() => ytAction?.focus())
    .catch((error) => showError(error instanceof Error ? error.message : "Couldn't start the break."));
});

ytKeep?.addEventListener("click", () => {
  ytMode = "idle";
  renderYouTubeTime();
  ytAction?.focus();
});

ytEnd?.addEventListener("click", () => {
  ytMode = "idle";
  void sendMessage({ type: "END_BREAK" })
    .then(applyYouTubeTime)
    .then(() => ytAction?.focus())
    .catch((error) => showError(error instanceof Error ? error.message : "Couldn't end the break."));
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || ytMode === "idle") return;
  event.preventDefault();
  ytMode = "idle";
  renderYouTubeTime();
  ytAction?.focus();
});

window.setInterval(renderYouTubeTime, 1000);
window.setInterval(() => void loadYouTubeTime(), 10_000);

void ensureSwitchSupport();
void load();
void loadYouTubeTime();

// ---------- site access ----------

const accessBox = $("access");
const accessTitle = $("access-title");
const accessSub = $("access-sub");
const accessAllow = $<HTMLButtonElement>("access-allow");
let accessGranted = false;

async function checkAccess(): Promise<void> {
  if (!accessBox || accessGranted) return;
  accessBox.hidden = await hasSiteAccess();
}

async function reloadYouTubeTabs(): Promise<void> {
  const tabs = await browser.tabs.query({ url: YOUTUBE_ORIGINS });
  await Promise.all(tabs.map((tab) => (tab.id !== undefined ? browser.tabs.reload(tab.id) : undefined)));
  window.close();
}

accessAllow?.addEventListener("click", () => {
  if (accessGranted) {
    void reloadYouTubeTabs().catch(() => undefined);
    return;
  }
  // No await before this: the request needs the click's user gesture.
  void requestSiteAccess().then((granted) => {
    if (!granted || !accessBox) return;
    accessGranted = true;
    if (accessTitle) accessTitle.textContent = "ShortFence is on for YouTube";
    if (accessSub) accessSub.textContent = "Reload your open YouTube tabs to start it there.";
    accessAllow.textContent = "Reload tabs";
  });
});

void checkAccess();
