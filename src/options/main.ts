import "@shared/browser-polyfill";
import { PRODUCT_NAME } from "@shared/brand";
import { formatResetTime } from "@shared/date";
import { sendMessage } from "@shared/messages";
import type { HistoryStats, Settings } from "@shared/types";
import { ensureSwitchSupport } from "@shared/switch-support";

const productName = document.getElementById("product-name");
const errorEl = document.getElementById("error");
const todaySummary = document.getElementById("today-summary");
const resetLabel = document.getElementById("reset-label");
const form = document.getElementById("settings-form") as HTMLFormElement | null;
const dailyLimit = document.getElementById("daily-limit") as HTMLInputElement | null;
const minSeconds = document.getElementById("min-seconds") as HTMLInputElement | null;
const minPercent = document.getElementById("min-percent") as HTMLInputElement | null;
const retention = document.getElementById("retention") as HTMLInputElement | null;
const navToggle = document.getElementById("nav-toggle") as HTMLInputElement | null;
const pillToggle = document.getElementById("pill-toggle") as HTMLInputElement | null;
const debugToggle = document.getElementById("debug-toggle") as HTMLInputElement | null;
const weekChart = document.getElementById("week-chart");
const totalShorts = document.getElementById("total-shorts");
const totalTime = document.getElementById("total-time");
const topChannels = document.getElementById("top-channels");
const channelsEmpty = document.getElementById("channels-empty");
const historyBody = document.getElementById("history-body");

if (productName) productName.textContent = PRODUCT_NAME;

function showError(message: string): void {
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

function clearError(): void {
  errorEl?.classList.add("hidden");
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "–";
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}

function fillSettings(settings: Settings): void {
  if (dailyLimit) dailyLimit.value = String(settings.dailyLimit);
  if (minSeconds) minSeconds.value = String(settings.minWatchSeconds);
  if (minPercent) minPercent.value = String(settings.minWatchPercentage);
  if (retention) retention.value = String(settings.historyRetentionDays);
  if (navToggle) navToggle.checked = settings.disableFeedNavigation;
  if (pillToggle) pillToggle.checked = settings.showMastheadCounter;
  if (debugToggle) debugToggle.checked = settings.debugLogging;
}

function renderHistory(history: HistoryStats, limit: number, nextResetAt: string): void {
  if (todaySummary) {
    todaySummary.textContent = `${history.todayCount} / ${limit} Shorts today`;
  }
  if (resetLabel) {
    resetLabel.textContent = `Local reset: ${formatResetTime(nextResetAt)}`;
  }
  if (totalShorts) totalShorts.textContent = String(history.totalShorts);
  if (totalTime) totalTime.textContent = formatDuration(history.totalWatchedSeconds);

  if (weekChart) {
    weekChart.replaceChildren();
    const max = Math.max(1, ...history.last7Days.map((d) => d.count));
    for (const day of [...history.last7Days].reverse()) {
      const wrap = document.createElement("div");
      wrap.className = "day";
      const bar = document.createElement("div");
      bar.className = "bar";
      bar.style.height = `${Math.max(8, Math.round((day.count / max) * 90))}px`;
      bar.title = `${day.dateKey}: ${day.count}`;
      const label = document.createElement("div");
      label.className = "label";
      label.textContent = `${day.dateKey.slice(5)}\n${day.count}`;
      wrap.append(bar, label);
      weekChart.append(wrap);
    }
  }

  if (topChannels) {
    topChannels.replaceChildren();
    for (const channel of history.topChannels) {
      const li = document.createElement("li");
      li.textContent = `${channel.name} (${channel.count})`;
      topChannels.append(li);
    }
  }
  channelsEmpty?.classList.toggle("hidden", history.topChannels.length > 0);

  if (historyBody) {
    historyBody.replaceChildren();
    for (const view of history.recent) {
      const tr = document.createElement("tr");
      const cells = [
        view.dateKey,
        view.title ?? view.videoId,
        view.channelName ?? view.channelHandle ?? "–",
        formatDuration(view.durationSeconds),
        formatDuration(view.totalWatchedSeconds),
        view.completed ? "yes" : "no",
      ];
      cells.forEach((value, index) => {
        const td = document.createElement("td");
        if (index === 1) {
          const a = document.createElement("a");
          a.href = view.url;
          a.target = "_blank";
          a.rel = "noreferrer";
          a.textContent = value;
          td.append(a);
        } else {
          td.textContent = value;
        }
        tr.append(td);
      });
      historyBody.append(tr);
    }
  }
}

async function load(): Promise<void> {
  clearError();
  try {
    const [settings, summary, history] = await Promise.all([
      sendMessage({ type: "GET_SETTINGS" }),
      sendMessage({ type: "GET_TODAY_SUMMARY" }),
      sendMessage({ type: "GET_HISTORY" }),
    ]);
    fillSettings(settings);
    renderHistory(history, summary.limit, summary.nextResetAt);
  } catch (error) {
    showError(error instanceof Error ? error.message : "Failed to load data.");
  }
}

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  void (async () => {
    try {
      await sendMessage({
        type: "UPDATE_SETTINGS",
        settings: {
          dailyLimit: Number(dailyLimit?.value),
          minWatchSeconds: Number(minSeconds?.value),
          minWatchPercentage: Number(minPercent?.value),
          historyRetentionDays: Number(retention?.value),
          disableFeedNavigation: Boolean(navToggle?.checked),
          showMastheadCounter: Boolean(pillToggle?.checked),
          debugLogging: Boolean(debugToggle?.checked),
        },
      });
      await load();
    } catch (error) {
      showError(error instanceof Error ? error.message : "Failed to save settings.");
    }
  })();
});

document.getElementById("reset-settings")?.addEventListener("click", () => {
  void sendMessage({ type: "RESET_SETTINGS" })
    .then(() => load())
    .catch((error) =>
      showError(error instanceof Error ? error.message : "Failed to reset settings."),
    );
});

document.getElementById("clear-history")?.addEventListener("click", () => {
  const ok = window.confirm(
    "Delete all ShortFence watch history on this device? This cannot be undone.",
  );
  if (!ok) return;
  void sendMessage({ type: "CLEAR_HISTORY" })
    .then(() => load())
    .catch((error) =>
      showError(error instanceof Error ? error.message : "Failed to clear history."),
    );
});

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

document.getElementById("export-json")?.addEventListener("click", () => {
  void sendMessage({ type: "EXPORT_JSON" })
    .then((result) => download("shortfence-history.json", result.json, "application/json"))
    .catch((error) =>
      showError(error instanceof Error ? error.message : "JSON export failed."),
    );
});

document.getElementById("export-csv")?.addEventListener("click", () => {
  void sendMessage({ type: "EXPORT_CSV" })
    .then((result) => download("shortfence-history.csv", result.csv, "text/csv"))
    .catch((error) =>
      showError(error instanceof Error ? error.message : "CSV export failed."),
    );
});

void load();

void ensureSwitchSupport();
