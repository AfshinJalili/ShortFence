import { METADATA_VERSION, SCHEMA_VERSION } from "./brand";
import { getLocalDateKey, isDateKeyExpired, listRecentDateKeys } from "./date";
import { DEFAULT_SETTINGS, normalizeSettings } from "./settings";
import { shortsUrl } from "./shorts-url";
import type {
  HistoryStats,
  PartialShortMetadata,
  Settings,
  ShortView,
  StoredState,
  TodaySummary,
} from "./types";
import { watchedPercentage } from "./watch";
import { viewsToCsv } from "./csv";

const STORAGE_KEY = "shortfence_state";

export function createEmptyState(settings: Settings = DEFAULT_SETTINGS): StoredState {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: normalizeSettings(settings),
    viewsByDate: {},
  };
}

export function migrateState(raw: unknown): StoredState {
  if (!raw || typeof raw !== "object") {
    return createEmptyState();
  }
  const obj = raw as Record<string, unknown>;
  const schemaVersion = typeof obj.schemaVersion === "number" ? obj.schemaVersion : 0;

  if (schemaVersion === 0 && "settings" in obj === false && "views" in obj) {
    const legacy = obj as {
      views?: Array<Partial<ShortView> & { videoId?: string; dateKey?: string }>;
      dailyLimit?: number;
    };
    const settings = normalizeSettings({
      dailyLimit: legacy.dailyLimit ?? DEFAULT_SETTINGS.dailyLimit,
    });
    const state = createEmptyState(settings);
    for (const view of legacy.views ?? []) {
      if (!view.videoId || !view.dateKey) continue;
      const day = state.viewsByDate[view.dateKey] ?? {};
      day[view.videoId] = normalizeView(view, view.dateKey);
      state.viewsByDate[view.dateKey] = day;
    }
    return state;
  }

  const settings = normalizeSettings(obj.settings);
  const viewsByDate: StoredState["viewsByDate"] = {};
  const incoming =
    obj.viewsByDate && typeof obj.viewsByDate === "object"
      ? (obj.viewsByDate as Record<string, Record<string, unknown>>)
      : {};

  for (const [dateKey, day] of Object.entries(incoming)) {
    if (!day || typeof day !== "object") continue;
    const out: Record<string, ShortView> = {};
    for (const [videoId, view] of Object.entries(day)) {
      out[videoId] = normalizeView(view, dateKey, videoId);
    }
    viewsByDate[dateKey] = out;
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    settings,
    viewsByDate,
  };
}

function normalizeView(
  view: unknown,
  dateKey: string,
  fallbackId = "unknown0000",
): ShortView {
  const v = (view && typeof view === "object" ? view : {}) as Partial<ShortView>;
  const videoId = typeof v.videoId === "string" ? v.videoId : fallbackId;
  const now = new Date().toISOString();
  return {
    videoId,
    url: typeof v.url === "string" ? v.url : shortsUrl(videoId),
    title: nullableString(v.title),
    channelName: nullableString(v.channelName),
    channelHandle: nullableString(v.channelHandle),
    channelUrl: nullableString(v.channelUrl),
    description: nullableString(v.description),
    durationSeconds:
      typeof v.durationSeconds === "number" && Number.isFinite(v.durationSeconds)
        ? v.durationSeconds
        : null,
    dateKey,
    firstStartedAt: typeof v.firstStartedAt === "string" ? v.firstStartedAt : now,
    countedAt: typeof v.countedAt === "string" ? v.countedAt : now,
    lastViewedAt: typeof v.lastViewedAt === "string" ? v.lastViewedAt : now,
    firstSessionWatchedSeconds:
      typeof v.firstSessionWatchedSeconds === "number"
        ? v.firstSessionWatchedSeconds
        : 0,
    totalWatchedSeconds:
      typeof v.totalWatchedSeconds === "number" ? v.totalWatchedSeconds : 0,
    highestWatchedPercentage:
      typeof v.highestWatchedPercentage === "number"
        ? v.highestWatchedPercentage
        : null,
    completed: Boolean(v.completed),
    sessionCount: typeof v.sessionCount === "number" ? v.sessionCount : 1,
    metadataVersion:
      typeof v.metadataVersion === "number" ? v.metadataVersion : METADATA_VERSION,
  };
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

export async function readState(): Promise<StoredState> {
  const result = await browser.storage.local.get(STORAGE_KEY);
  if (!(STORAGE_KEY in result)) {
    return createEmptyState();
  }
  return migrateState(result[STORAGE_KEY]);
}

export async function writeState(state: StoredState): Promise<void> {
  await browser.storage.local.set({
    [STORAGE_KEY]: {
      ...state,
      schemaVersion: SCHEMA_VERSION,
      settings: normalizeSettings(state.settings),
    },
  });
}

export function countDistinctForDate(state: StoredState, dateKey: string): number {
  return Object.keys(state.viewsByDate[dateKey] ?? {}).length;
}

export function pruneExpiredViews(state: StoredState, now = new Date()): StoredState {
  const retention = state.settings.historyRetentionDays;
  const today = getLocalDateKey(now);
  const next: StoredState["viewsByDate"] = {};
  for (const [dateKey, day] of Object.entries(state.viewsByDate)) {
    if (dateKey === today || !isDateKeyExpired(dateKey, retention, now)) {
      next[dateKey] = day;
    }
  }
  return { ...state, viewsByDate: next };
}

export function buildTodaySummary(state: StoredState, now = new Date()): TodaySummary {
  const dateKey = getLocalDateKey(now);
  const day = state.viewsByDate[dateKey] ?? {};
  const recent = Object.values(day).sort((a, b) =>
    b.lastViewedAt.localeCompare(a.lastViewedAt),
  );
  const count = recent.length;
  const limit = state.settings.dailyLimit;
  const remaining = Math.max(0, limit - count);
  return {
    dateKey,
    count,
    limit,
    remaining,
    exhausted: count >= limit,
    nextResetAt: new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
      0,
    ).toISOString(),
    disableFeedNavigation: state.settings.disableFeedNavigation,
    showMastheadCounter: state.settings.showMastheadCounter,
    watchedSecondsToday: recent.reduce(
      (sum, view) => sum + (Number.isFinite(view.totalWatchedSeconds) ? view.totalWatchedSeconds : 0),
      0,
    ),
    recent: recent.slice(0, 5),
  };
}

export function buildHistoryStats(state: StoredState, now = new Date()): HistoryStats {
  const dateKey = getLocalDateKey(now);
  const allViews = flattenViews(state);
  const last7Days = listRecentDateKeys(7, now).map((key) => ({
    dateKey: key,
    count: Object.keys(state.viewsByDate[key] ?? {}).length,
  }));
  const channelCounts = new Map<string, number>();
  for (const view of allViews) {
    const name = view.channelName ?? view.channelHandle ?? "Unknown channel";
    channelCounts.set(name, (channelCounts.get(name) ?? 0) + 1);
  }
  const topChannels = [...channelCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 10);

  return {
    todayCount: Object.keys(state.viewsByDate[dateKey] ?? {}).length,
    last7Days,
    totalShorts: allViews.length,
    totalWatchedSeconds: allViews.reduce((sum, v) => sum + v.totalWatchedSeconds, 0),
    topChannels,
    recent: allViews
      .sort((a, b) => b.lastViewedAt.localeCompare(a.lastViewedAt))
      .slice(0, 100),
  };
}

export function flattenViews(state: StoredState): ShortView[] {
  const out: ShortView[] = [];
  for (const day of Object.values(state.viewsByDate)) {
    out.push(...Object.values(day));
  }
  return out;
}

export function mergeMetadata(
  existing: ShortView,
  metadata: PartialShortMetadata,
): ShortView {
  return {
    ...existing,
    title: preferString(existing.title, metadata.title),
    channelName: preferString(existing.channelName, metadata.channelName),
    channelHandle: preferString(existing.channelHandle, metadata.channelHandle),
    channelUrl: preferString(existing.channelUrl, metadata.channelUrl),
    description: preferString(existing.description, metadata.description),
    durationSeconds:
      existing.durationSeconds ??
      (typeof metadata.durationSeconds === "number" ? metadata.durationSeconds : null),
  };
}

function preferString(
  current: string | null,
  next: string | null | undefined,
): string | null {
  if (typeof next === "string" && next.trim()) return next;
  return current;
}

export function createCountedView(input: {
  videoId: string;
  url: string;
  dateKey: string;
  watchedSeconds: number;
  durationSeconds: number | null;
  metadata: PartialShortMetadata;
  nowIso: string;
}): ShortView {
  const pct = watchedPercentage(input.watchedSeconds, input.durationSeconds);
  return {
    videoId: input.videoId,
    url: input.url,
    title: nullableString(input.metadata.title),
    channelName: nullableString(input.metadata.channelName),
    channelHandle: nullableString(input.metadata.channelHandle),
    channelUrl: nullableString(input.metadata.channelUrl),
    description: nullableString(input.metadata.description),
    durationSeconds: input.durationSeconds,
    dateKey: input.dateKey,
    firstStartedAt: input.nowIso,
    countedAt: input.nowIso,
    lastViewedAt: input.nowIso,
    firstSessionWatchedSeconds: input.watchedSeconds,
    totalWatchedSeconds: input.watchedSeconds,
    highestWatchedPercentage: pct,
    completed: pct !== null ? pct >= 95 : false,
    sessionCount: 1,
    metadataVersion: METADATA_VERSION,
  };
}

export function exportStateJson(state: StoredState): string {
  return JSON.stringify(state, null, 2);
}

export function exportStateCsv(state: StoredState): string {
  const views = flattenViews(state).sort((a, b) =>
    b.lastViewedAt.localeCompare(a.lastViewedAt),
  );
  return viewsToCsv(views);
}

export { STORAGE_KEY };
