import "@shared/browser-polyfill";
import { PRODUCT_NAME } from "@shared/brand";
import { formatResetTime } from "@shared/date";
import { sendMessage } from "@shared/messages";
import { hydrateIcons } from "@shared/icons";
import { ensureSwitchSupport } from "@shared/switch-support";
import type { Settings } from "@shared/types";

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
limitInput?.addEventListener("change", () => {
  const n = Number(limitInput.value);
  if (Number.isFinite(n)) save({ dailyLimit: n });
});

openOptions?.addEventListener("click", () => {
  void browser.runtime.openOptionsPage();
  window.close();
});

void ensureSwitchSupport();
void load();
