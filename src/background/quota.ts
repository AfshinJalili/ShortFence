import {
  buildHistoryStats,
  buildTodaySummary,
  createEmptyState,
  exportStateCsv,
  exportStateJson,
  pruneExpiredViews,
  readState,
  writeState,
} from "@shared/storage";
import { DEFAULT_SETTINGS, normalizeSettings } from "@shared/settings";
import { applyWatchRegistration, decideShortAccess } from "@shared/quota-logic";
import type {
  PartialShortMetadata,
  RegisterWatchResult,
  Settings,
  ShortAccessDecision,
  ShortView,
  StoredState,
} from "@shared/types";
import { getLocalDateKey } from "@shared/date";
import { mergeMetadata } from "@shared/storage";
import { watchedPercentage } from "@shared/watch";
import { AsyncMutex } from "@shared/mutex";
import { setDebugLogging } from "@shared/logger";

const mutex = new AsyncMutex();

async function withState<T>(fn: (state: StoredState) => Promise<T> | T): Promise<T> {
  return mutex.run(async () => {
    let state: StoredState;
    try {
      state = await readState();
    } catch (error) {
      throw new Error(
        `Failed to read storage; refusing to overwrite. ${String(error)}`,
      );
    }
    state = pruneExpiredViews(state);
    setDebugLogging(state.settings.debugLogging);
    return await fn(state);
  });
}

async function persist(state: StoredState): Promise<StoredState> {
  const pruned = pruneExpiredViews(state);
  await writeState(pruned);
  return pruned;
}

export async function checkShortAccess(videoId: string): Promise<ShortAccessDecision> {
  return withState(async (state) => decideShortAccess(state, videoId));
}

export async function registerWatchThreshold(input: {
  videoId: string;
  url: string;
  watchedSeconds: number;
  durationSeconds: number | null;
  metadata: PartialShortMetadata;
}): Promise<RegisterWatchResult> {
  return withState(async (state) => {
    const { state: next, result } = applyWatchRegistration(state, input);
    if (result.accepted || result.alreadyCounted) {
      await persist(next);
    }
    return result;
  });
}

export async function updateWatchProgress(input: {
  videoId: string;
  watchedSeconds: number;
  durationSeconds: number | null;
  completed: boolean;
  metadata?: PartialShortMetadata;
}): Promise<{ ok: boolean; view: ShortView | null }> {
  return withState(async (state) => {
    const dateKey = getLocalDateKey();
    const existing = state.viewsByDate[dateKey]?.[input.videoId];
    if (!existing) return { ok: false, view: null };
    let view: ShortView = {
      ...existing,
      lastViewedAt: new Date().toISOString(),
      totalWatchedSeconds: Math.max(existing.totalWatchedSeconds, input.watchedSeconds),
      durationSeconds: existing.durationSeconds ?? input.durationSeconds,
      completed: existing.completed || input.completed,
    };
    if (input.metadata) view = mergeMetadata(view, input.metadata);
    const pct = watchedPercentage(view.totalWatchedSeconds, view.durationSeconds);
    if (pct !== null) {
      view.highestWatchedPercentage = Math.max(
        view.highestWatchedPercentage ?? 0,
        pct,
      );
      if (pct >= 95) view.completed = true;
    }
    const day = { ...(state.viewsByDate[dateKey] ?? {}), [input.videoId]: view };
    await persist({
      ...state,
      viewsByDate: { ...state.viewsByDate, [dateKey]: day },
    });
    return { ok: true, view };
  });
}

export async function getTodaySummary() {
  return withState(async (state) => buildTodaySummary(state));
}

export async function getHistory() {
  return withState(async (state) => buildHistoryStats(state));
}

export async function getSettings(): Promise<Settings> {
  return withState(async (state) => state.settings);
}

export async function updateSettings(partial: Partial<Settings>): Promise<Settings> {
  return withState(async (state) => {
    const settings = normalizeSettings({ ...state.settings, ...partial });
    const next = await persist({ ...state, settings });
    return next.settings;
  });
}

export async function resetSettings(): Promise<Settings> {
  return withState(async (state) => {
    const next = await persist({ ...state, settings: { ...DEFAULT_SETTINGS } });
    return next.settings;
  });
}

export async function clearHistory(): Promise<{ ok: true }> {
  return withState(async (state) => {
    await persist({ ...state, viewsByDate: {} });
    return { ok: true as const };
  });
}

/** `extra` adds data kept outside the main state (YouTube time) to the file. */
export async function exportJson(extra: Record<string, unknown> = {}): Promise<{ json: string }> {
  return withState(async (state) => ({
    json: Object.keys(extra).length ? JSON.stringify({ ...state, ...extra }, null, 2) : exportStateJson(state),
  }));
}

export async function exportCsv(): Promise<{ csv: string }> {
  return withState(async (state) => ({ csv: exportStateCsv(state) }));
}

export async function ensureInitialized(): Promise<void> {
  await withState(async (state) => {
    if (!state.settings) {
      await persist(createEmptyState());
    } else {
      await persist(state);
    }
  });
}
