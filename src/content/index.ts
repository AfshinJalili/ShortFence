import "@shared/browser-polyfill";
import { sendMessage } from "@shared/messages";
import { DEFAULT_SETTINGS } from "@shared/settings";
import { logDebug, logError } from "@shared/logger";
import type { Settings } from "@shared/types";
import { findActiveShortsVideo } from "./active-video";
import { createMetadataPoller, extractShortMetadata } from "./metadata";
import { announceCount, setBlockOverlayWatchTime } from "./modals";
import { patchCounterState, setCounterState, setOnShorts, startCounter } from "./counter";
import { createNoScrollGuard } from "./no-scroll";
import { hideOverlay, showOverlay } from "./overlay";
import { createRouteWatcher, readRoute, type RouteState } from "./route";
import {
  createPlaybackGuard,
  hideEarlyShield,
  isEarlyShieldVisible,
  pauseAllVideos,
  showEarlyShield,
} from "./shield";
import { setShortsDiscoveryHidden } from "./shorts-discovery";
import { WatchTracker } from "./watch-tracker";
import { isOnBreak, raiseBreakScreen, setYouTubeTimeSettings, startYouTubeTime } from "./youtube-time";

let settings: Settings = { ...DEFAULT_SETTINGS };
let blocked = false;
let activeVideoId: string | null = null;
let pinnedVideoId: string | null = null;
let stopMetadata: (() => void) | null = null;
let videoObserver: MutationObserver | null = null;
let progressTimer: number | null = null;
let rebindTimer: number | null = null;
let userPaused = false;
let resumeOnce = false;
let pauseListenersBound: HTMLVideoElement | null = null;
let routeGeneration = 0;
let stopNoScroll: (() => void) | null = null;
let stopPlaybackGuard: (() => void) | null = null;
let stopRouteWatch: (() => void) | null = null;
let storageListenerBound = false;

const tracker = new WatchTracker(settings, {
  onThreshold: (payload) => {
    const videoId = activeVideoId;
    if (!videoId) return;
    const generation = routeGeneration;
    void sendMessage({
      type: "REGISTER_WATCH_THRESHOLD",
      videoId,
      url: location.href,
      watchedSeconds: payload.watchedSeconds,
      durationSeconds: payload.durationSeconds,
      metadata: payload.metadata,
    })
      .then((result) => {
        if (!sessionStillActive(videoId, generation)) {
          if (result.remaining <= 0) syncQuotaExhausted(true);
          return;
        }
        patchCounterState({
          count: result.count,
          limit: result.limit,
          remaining: result.remaining,
          nextResetAt: result.nextResetAt,
        });
        if (result.blocked) {
          enterBlocked(result.count, result.limit, result.nextResetAt);
          return;
        }
        syncQuotaExhausted(result.remaining <= 0);
        announceCount({
          count: result.count,
          limit: result.limit,
          remaining: result.remaining,
        });
        if (settings.disableFeedNavigation) {
          pinnedVideoId = videoId;
        }
      })
      .catch((error) => logError("register failed", error));
  },
  onProgress: (payload) => {
    const videoId = activeVideoId;
    if (!videoId) return;
    if (progressTimer) return;
    const generation = routeGeneration;
    progressTimer = window.setTimeout(() => {
      progressTimer = null;
      if (!sessionStillActive(videoId, generation)) return;
      void sendMessage({
        type: "UPDATE_WATCH_PROGRESS",
        videoId,
        watchedSeconds: payload.watchedSeconds,
        durationSeconds: payload.durationSeconds,
        completed: payload.completed,
        metadata: payload.metadata,
      }).catch(() => undefined);
    }, 2000);
  },
});

function sessionStillActive(videoId: string, generation: number): boolean {
  return (
    routeGeneration === generation &&
    activeVideoId === videoId &&
    readRoute().videoId === videoId
  );
}

function clearProgressTimer(): void {
  if (progressTimer) {
    window.clearTimeout(progressTimer);
    progressTimer = null;
  }
}

function syncQuotaExhausted(exhausted: boolean): void {
  setShortsDiscoveryHidden(exhausted);
}

function enterBlocked(
  count: number,
  limit: number,
  nextResetAt: string,
  reason: "limit" | "error" = "limit",
): void {
  blocked = true;
  syncQuotaExhausted(true);
  userPaused = false;
  resumeOnce = false;
  clearProgressTimer();
  pauseAllVideos();
  hideEarlyShield();
  showOverlay({ count, limit, nextResetAt, reason });
  // A break the user chose wins over the limit screen.
  raiseBreakScreen();
  if (reason === "limit") {
    void sendMessage({ type: "GET_TODAY_SUMMARY" })
      .then((summary) => setBlockOverlayWatchTime(summary.watchedSecondsToday))
      .catch(() => undefined);
  }
  tracker.unbind();
  unbindPauseListeners();
}

function leaveShorts(): void {
  routeGeneration += 1;
  setOnShorts(false);
  blocked = false;
  activeVideoId = null;
  pinnedVideoId = null;
  userPaused = false;
  resumeOnce = false;
  clearProgressTimer();
  hideOverlay();
  hideEarlyShield();
  tracker.unbind();
  unbindPauseListeners();
  stopMetadata?.();
  stopMetadata = null;
  videoObserver?.disconnect();
  videoObserver = null;
  if (rebindTimer) {
    window.clearTimeout(rebindTimer);
    rebindTimer = null;
  }
}

async function refreshSettings(): Promise<void> {
  try {
    settings = await sendMessage({ type: "GET_SETTINGS" });
    tracker.updateSettings(settings);
    setYouTubeTimeSettings(settings);
  } catch (error) {
    logError("settings load failed", error);
  }
}

async function refreshQuotaDiscovery(): Promise<void> {
  try {
    const summary = await sendMessage({ type: "GET_TODAY_SUMMARY" });
    setCounterState(summary);
    syncQuotaExhausted(summary.exhausted || summary.remaining <= 0);
  } catch (error) {
    logError("quota discovery refresh failed", error);
  }
}

async function handleShortsRoute(route: RouteState): Promise<void> {
  if (!route.videoId) {
    leaveShorts();
    return;
  }

  if (
    settings.disableFeedNavigation &&
    pinnedVideoId &&
    route.videoId !== pinnedVideoId &&
    !blocked
  ) {
    const pinned = pinnedVideoId;
    history.replaceState(null, "", `/shorts/${pinned}`);
    void handleShortsRoute({
      isShorts: true,
      videoId: pinned,
      href: location.href,
    });
    return;
  }

  if (route.videoId === activeVideoId && !blocked) {
    scheduleBind();
    return;
  }

  const generation = ++routeGeneration;
  const videoId = route.videoId;
  setOnShorts(true);
  activeVideoId = videoId;
  userPaused = false;
  resumeOnce = true;
  clearProgressTimer();
  tracker.beginSession(videoId);
  showEarlyShield();
  pauseAllVideos();

  try {
    const access = await sendMessage({
      type: "CHECK_SHORT_ACCESS",
      videoId,
    });
    if (!sessionStillActive(videoId, generation)) return;

    settings.disableFeedNavigation = access.disableFeedNavigation;
    tracker.updateSettings(settings);
    patchCounterState({
      count: access.count,
      limit: access.limit,
      remaining: access.remaining,
      nextResetAt: access.nextResetAt,
      disableFeedNavigation: access.disableFeedNavigation,
    });

    if (!access.allowed && access.reason === "limit_reached") {
      enterBlocked(access.count, access.limit, access.nextResetAt);
      return;
    }

    blocked = false;
    syncQuotaExhausted(access.remaining <= 0);
    hideOverlay();
    hideEarlyShield();
    tracker.setAlreadyCounted(access.reason === "already_counted");
    if (settings.disableFeedNavigation) {
      pinnedVideoId = videoId;
    }
    if (access.reason === "already_counted") {
      void sendMessage({
        type: "REGISTER_WATCH_THRESHOLD",
        videoId,
        url: location.href,
        watchedSeconds: 0,
        durationSeconds: null,
        metadata: extractShortMetadata(findActiveShortsVideo(tracker.getBoundVideo())),
      }).catch(() => undefined);
    }
    if (!sessionStillActive(videoId, generation)) return;
    scheduleBind();
    maybeResumeAfterShield();
    watchForVideoChanges();
    stopMetadata?.();
    stopMetadata = createMetadataPoller(
      () => findActiveShortsVideo(tracker.getBoundVideo()),
      () => undefined,
    );
  } catch (error) {
    if (!sessionStillActive(videoId, generation)) return;
    logError("access check failed", error);
    enterBlocked(0, settings.dailyLimit, "", "error");
  }
}

function scheduleBind(): void {
  if (rebindTimer) return;
  rebindTimer = window.setTimeout(() => {
    rebindTimer = null;
    bindCurrentVideo();
  }, 120);
}

function bindCurrentVideo(): void {
  if (blocked) return;
  const video = findActiveShortsVideo(tracker.getBoundVideo());
  tracker.bind(video);
  bindPauseListeners(video);
  if (video) {
    logDebug("bound video", activeVideoId, tracker.getAccumulatedSeconds());
  }
}

function maybeResumeAfterShield(): void {
  if (blocked || userPaused || !resumeOnce) return;
  resumeOnce = false;
  const video = findActiveShortsVideo(tracker.getBoundVideo());
  if (!video) return;
  tracker.bind(video);
  bindPauseListeners(video);
  if (video.paused) {
    void video.play().catch(() => undefined);
  }
}

function bindPauseListeners(video: HTMLVideoElement | null): void {
  if (pauseListenersBound === video) return;
  unbindPauseListeners();
  if (!video) return;
  pauseListenersBound = video;
  video.addEventListener("pause", onUserPause, true);
  video.addEventListener("play", onUserPlay, true);
}

function unbindPauseListeners(): void {
  if (!pauseListenersBound) return;
  pauseListenersBound.removeEventListener("pause", onUserPause, true);
  pauseListenersBound.removeEventListener("play", onUserPlay, true);
  pauseListenersBound = null;
}

function onUserPause(): void {
  if (blocked || isEarlyShieldVisible()) return;
  userPaused = true;
  resumeOnce = false;
}

function onUserPlay(): void {
  if (blocked || isEarlyShieldVisible()) return;
  userPaused = false;
}

function watchForVideoChanges(): void {
  videoObserver?.disconnect();
  videoObserver = new MutationObserver(() => {
    if (!activeVideoId || blocked) return;
    scheduleBind();
  });
  videoObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });
}

function armGuards(): void {
  stopNoScroll?.();
  stopPlaybackGuard?.();
  stopNoScroll = createNoScrollGuard(
    () => Boolean(activeVideoId) && settings.disableFeedNavigation && !blocked,
  );
  stopPlaybackGuard = createPlaybackGuard(
    () => blocked || isEarlyShieldVisible() || isOnBreak(),
  );
}

function bindStorageListener(): void {
  if (storageListenerBound) return;
  storageListenerBound = true;
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (!("shortfence_state" in changes)) return;
    void refreshSettings();
    void refreshQuotaDiscovery();
  });
}

async function boot(): Promise<void> {
  armGuards();
  startCounter();
  startYouTubeTime();
  bindStorageListener();
  await refreshSettings();
  await refreshQuotaDiscovery();
  const initial = readRoute();
  if (initial.isShorts) {
    showEarlyShield();
    pauseAllVideos();
  }
  stopRouteWatch?.();
  stopRouteWatch = createRouteWatcher((route) => {
    if (!route.isShorts) {
      leaveShorts();
      void refreshQuotaDiscovery();
      return;
    }
    void handleShortsRoute(route);
  });
  if (initial.isShorts) {
    await handleShortsRoute(initial);
  }
}

// The script can be injected twice into one page: once when the toolbar
// button grants temporary access, again when site access is then granted.
const bootFlag = globalThis as typeof globalThis & { __shortfenceBooted?: boolean };
if (!bootFlag.__shortfenceBooted) {
  bootFlag.__shortfenceBooted = true;
  void boot();

  window.addEventListener("pagehide", () => {
    leaveShorts();
  });

  window.addEventListener("pageshow", () => {
    armGuards();
    void refreshSettings();
    void refreshQuotaDiscovery();
    const route = readRoute();
    if (route.isShorts) {
      void handleShortsRoute(route);
    }
  });
}
