// Owns the stored YouTube time state (session, daily totals, break). It lives
// under its own storage key so the frequent tick writes don't wake every
// listener of the main state, and its own mutex keeps tabs from racing.

import { AsyncMutex } from "@shared/mutex";
import { readState } from "@shared/storage";
import { getLocalDateKey } from "@shared/date";
import type { BreakLength, YouTubeTimeState, YouTubeTimeView } from "@shared/types";
import {
  YT_TIME_STORAGE_KEY,
  applyTick,
  buildYouTubeTimeView,
  endBreak,
  normalizeYouTubeTime,
  pruneYouTubeTime,
  startBreak,
} from "@shared/youtube-time";

const mutex = new AsyncMutex();

async function read(): Promise<YouTubeTimeState> {
  const result = await browser.storage.local.get(YT_TIME_STORAGE_KEY);
  return normalizeYouTubeTime(result[YT_TIME_STORAGE_KEY]);
}

async function write(state: YouTubeTimeState): Promise<void> {
  await browser.storage.local.set({ [YT_TIME_STORAGE_KEY]: state });
}

function update(fn: (state: YouTubeTimeState, now: number) => YouTubeTimeState | Promise<YouTubeTimeState>): Promise<YouTubeTimeView> {
  return mutex.run(async () => {
    const now = Date.now();
    const before = await read();
    const next = await fn(before, now);
    if (next !== before) await write(next);
    return buildYouTubeTimeView(next, now);
  });
}

export function tickYouTubeTime(elapsedMs: number): Promise<YouTubeTimeView> {
  return update(async (state, now) => {
    const next = applyTick(state, elapsedMs, now);
    // A new day appeared: drop days past the history retention.
    const today = getLocalDateKey(new Date(now));
    if (next !== state && !(today in state.days)) {
      const { settings } = await readState();
      return pruneYouTubeTime(next, settings.historyRetentionDays, now);
    }
    return next;
  });
}

export function getYouTubeTime(): Promise<YouTubeTimeView> {
  return update((state) => state);
}

export function startYouTubeBreak(length: BreakLength): Promise<YouTubeTimeView> {
  return update((state, now) => startBreak(state, length, now));
}

export function endYouTubeBreak(): Promise<YouTubeTimeView> {
  return update((state, now) => endBreak(state, now));
}

/** Clear history: daily totals go; the current session and any break stay. */
export function clearYouTubeTimeHistory(): Promise<YouTubeTimeView> {
  return update((state) => ({ ...state, days: {} }));
}

export function exportYouTubeTime(): Promise<YouTubeTimeState> {
  return mutex.run(read);
}
