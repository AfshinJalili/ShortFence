import { DEFAULT_HISTORY_RETENTION_DAYS } from "./brand";
import type { Settings, TimerStyle } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  dailyLimit: 5,
  minWatchSeconds: 5,
  minWatchPercentage: 30,
  disableFeedNavigation: false,
  showMastheadCounter: true,
  historyRetentionDays: DEFAULT_HISTORY_RETENTION_DAYS,
  debugLogging: false,
  showYouTubeTimer: true,
  breakSuggestMinutes: 30,
  timerStyle: "ring",
};

export const TIMER_STYLES: readonly TimerStyle[] = ["ring", "heartbeat", "seconds", "pulse"];

/** Allowed values for "Suggest a break after" (0 = never). */
export const BREAK_SUGGEST_CHOICES = [15, 30, 45, 60, 0] as const;

export function normalizeSettings(input: unknown): Settings {
  const src =
    input && typeof input === "object" ? (input as Record<string, unknown>) : {};

  const dailyLimit = clampInt(src.dailyLimit, 0, 100, DEFAULT_SETTINGS.dailyLimit);
  const minWatchSeconds = clampInt(
    src.minWatchSeconds,
    1,
    120,
    DEFAULT_SETTINGS.minWatchSeconds,
  );
  const minWatchPercentage = clampInt(
    src.minWatchPercentage,
    1,
    100,
    DEFAULT_SETTINGS.minWatchPercentage,
  );
  const historyRetentionDays = clampInt(
    src.historyRetentionDays,
    1,
    3650,
    DEFAULT_SETTINGS.historyRetentionDays,
  );

  return {
    dailyLimit,
    minWatchSeconds,
    minWatchPercentage,
    disableFeedNavigation: Boolean(
      src.disableFeedNavigation ?? DEFAULT_SETTINGS.disableFeedNavigation,
    ),
    showMastheadCounter: Boolean(
      src.showMastheadCounter ?? DEFAULT_SETTINGS.showMastheadCounter,
    ),
    historyRetentionDays,
    debugLogging: Boolean(src.debugLogging ?? DEFAULT_SETTINGS.debugLogging),
    showYouTubeTimer: Boolean(src.showYouTubeTimer ?? DEFAULT_SETTINGS.showYouTubeTimer),
    breakSuggestMinutes: (BREAK_SUGGEST_CHOICES as readonly number[]).includes(
      Number(src.breakSuggestMinutes),
    )
      ? Number(src.breakSuggestMinutes)
      : DEFAULT_SETTINGS.breakSuggestMinutes,
    timerStyle: (TIMER_STYLES as readonly unknown[]).includes(src.timerStyle)
      ? (src.timerStyle as TimerStyle)
      : DEFAULT_SETTINGS.timerStyle,
  };
}

function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
