import { getLocalDateKey, getNextResetIso } from "./date";
import { assertValidVideoId } from "./messages";
import {
  countDistinctForDate,
  createCountedView,
  mergeMetadata,
} from "./storage";
import type {
  PartialShortMetadata,
  RegisterWatchResult,
  ShortAccessDecision,
  ShortView,
  StoredState,
} from "./types";
import { watchedPercentage } from "./watch";

export function decideShortAccess(
  state: StoredState,
  videoId: string,
  now = new Date(),
): ShortAccessDecision {
  const dateKey = getLocalDateKey(now);
  const limit = state.settings.dailyLimit;
  const count = countDistinctForDate(state, dateKey);
  const remaining = Math.max(0, limit - count);
  const nextResetAt = getNextResetIso(now);
  const base = {
    dateKey,
    count,
    limit,
    remaining,
    nextResetAt,
    disableFeedNavigation: state.settings.disableFeedNavigation,
  };

  if (!assertValidVideoId(videoId)) {
    return { ...base, allowed: false, reason: "invalid" };
  }
  if (state.viewsByDate[dateKey]?.[videoId]) {
    return { ...base, allowed: true, reason: "already_counted" };
  }
  if (count >= limit) {
    return { ...base, allowed: false, reason: "limit_reached" };
  }
  return { ...base, allowed: true, reason: "ok" };
}

export function applyWatchRegistration(
  state: StoredState,
  input: {
    videoId: string;
    url: string;
    watchedSeconds: number;
    durationSeconds: number | null;
    metadata: PartialShortMetadata;
  },
  now = new Date(),
): { state: StoredState; result: RegisterWatchResult } {
  const dateKey = getLocalDateKey(now);
  const limit = state.settings.dailyLimit;
  const nextResetAt = getNextResetIso(now);
  const day = { ...(state.viewsByDate[dateKey] ?? {}) };
  const existing = day[input.videoId];

  if (!assertValidVideoId(input.videoId)) {
    const count = Object.keys(day).length;
    return {
      state,
      result: {
        accepted: false,
        alreadyCounted: false,
        blocked: true,
        dateKey,
        count,
        limit,
        remaining: Math.max(0, limit - count),
        nextResetAt,
        view: null,
      },
    };
  }

  if (existing) {
    const nowIso = now.toISOString();
    const merged = mergeMetadata(existing, input.metadata);
    const duration = merged.durationSeconds ?? input.durationSeconds;
    const total = Math.max(existing.totalWatchedSeconds, input.watchedSeconds);
    const pct = watchedPercentage(total, duration);
    const updated: ShortView = {
      ...merged,
      url: input.url || merged.url,
      durationSeconds: duration,
      lastViewedAt: nowIso,
      totalWatchedSeconds: total,
      highestWatchedPercentage:
        pct === null
          ? existing.highestWatchedPercentage
          : Math.max(existing.highestWatchedPercentage ?? 0, pct),
      completed: existing.completed || (pct !== null && pct >= 95),
      sessionCount: existing.sessionCount + 1,
    };
    day[input.videoId] = updated;
    const nextState = {
      ...state,
      viewsByDate: { ...state.viewsByDate, [dateKey]: day },
    };
    const count = Object.keys(day).length;
    return {
      state: nextState,
      result: {
        accepted: false,
        alreadyCounted: true,
        blocked: false,
        dateKey,
        count,
        limit,
        remaining: Math.max(0, limit - count),
        nextResetAt,
        view: updated,
      },
    };
  }

  const countBefore = Object.keys(day).length;
  if (countBefore >= limit) {
    return {
      state,
      result: {
        accepted: false,
        alreadyCounted: false,
        blocked: true,
        dateKey,
        count: countBefore,
        limit,
        remaining: 0,
        nextResetAt,
        view: null,
      },
    };
  }

  const view = createCountedView({
    videoId: input.videoId,
    url: input.url,
    dateKey,
    watchedSeconds: input.watchedSeconds,
    durationSeconds: input.durationSeconds,
    metadata: input.metadata,
    nowIso: now.toISOString(),
  });
  day[input.videoId] = view;
  const nextState = {
    ...state,
    viewsByDate: { ...state.viewsByDate, [dateKey]: day },
  };
  const count = Object.keys(day).length;
  return {
    state: nextState,
    result: {
      accepted: true,
      alreadyCounted: false,
      blocked: false,
      dateKey,
      count,
      limit,
      remaining: Math.max(0, limit - count),
      nextResetAt,
      view,
    },
  };
}
