import "@shared/browser-polyfill";
import { isExtensionMessage } from "@shared/messages";
import { logError } from "@shared/logger";
import {
  checkShortAccess,
  clearHistory,
  ensureInitialized,
  exportCsv,
  exportJson,
  getHistory,
  getSettings,
  getTodaySummary,
  registerWatchThreshold,
  resetSettings,
  updateSettings,
  updateWatchProgress,
} from "./quota";
import { updateBadge } from "./badge";
import {
  clearYouTubeTimeHistory,
  endYouTubeBreak,
  exportYouTubeTime,
  getYouTubeTime,
  startYouTubeBreak,
  tickYouTubeTime,
} from "./youtube-time";

async function refreshBadge(): Promise<void> {
  const summary = await getTodaySummary();
  await updateBadge(summary);
}

function handleMessage(message: unknown): Promise<unknown> {
  if (!isExtensionMessage(message)) {
    return Promise.resolve({ error: "invalid_message" });
  }

  switch (message.type) {
    case "CHECK_SHORT_ACCESS":
      return checkShortAccess(message.videoId).then(async (result) => {
        await updateBadge({
          dateKey: result.dateKey,
          count: result.count,
          limit: result.limit,
          remaining: result.remaining,
          exhausted: result.remaining <= 0 && result.limit >= 0,
          nextResetAt: result.nextResetAt,
          disableFeedNavigation: result.disableFeedNavigation,
          showMastheadCounter: true,
          watchedSecondsToday: 0,
          recent: [],
        });
        return result;
      });
    case "REGISTER_WATCH_THRESHOLD":
      return registerWatchThreshold(message).then(async (result) => {
        await refreshBadge();
        return result;
      });
    case "UPDATE_WATCH_PROGRESS":
      return updateWatchProgress(message);
    case "GET_TODAY_SUMMARY":
      return getTodaySummary().then(async (summary) => {
        await updateBadge(summary);
        return summary;
      });
    case "GET_HISTORY":
      return getHistory();
    case "GET_SETTINGS":
      return getSettings();
    case "UPDATE_SETTINGS":
      return updateSettings(message.settings).then(async (settings) => {
        await refreshBadge();
        return settings;
      });
    case "CLEAR_HISTORY":
      return clearHistory().then(async (result) => {
        await clearYouTubeTimeHistory();
        await refreshBadge();
        return result;
      });
    case "RESET_SETTINGS":
      return resetSettings().then(async (settings) => {
        await refreshBadge();
        return settings;
      });
    case "EXPORT_JSON":
      return exportYouTubeTime().then((youtubeTime) => exportJson({ youtubeTime }));
    case "EXPORT_CSV":
      return exportCsv();
    case "YT_TIME_TICK":
      return tickYouTubeTime(message.elapsedMs);
    case "GET_YT_TIME":
      return getYouTubeTime();
    case "START_BREAK":
      return startYouTubeBreak(message.length);
    case "END_BREAK":
      return endYouTubeBreak();
    default:
      return Promise.resolve({ error: "unhandled" });
  }
}

browser.runtime.onInstalled.addListener(() => {
  void ensureInitialized()
    .then(() => refreshBadge())
    .catch((error) => logError("init failed", error));
});

browser.runtime.onStartup.addListener(() => {
  void refreshBadge().catch((error) => logError("startup badge failed", error));
});

// Site access can be granted or withdrawn at any time (popup, about:addons,
// the browser's extensions menu); keep the badge in step.
for (const event of [browser.permissions.onAdded, browser.permissions.onRemoved]) {
  event?.addListener(() => {
    void refreshBadge().catch((error) => logError("permission badge failed", error));
  });
}

browser.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  void handleMessage(message)
    .then((response) => {
      sendResponse(response);
    })
    .catch((error) => {
      logError("message handler failed", error);
      sendResponse({ error: "handler_failed" });
    });
  return true;
});

void ensureInitialized()
  .then(() => refreshBadge())
  .catch((error) => logError("background boot failed", error));
