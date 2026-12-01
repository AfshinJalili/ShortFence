export type ShortView = {
  videoId: string;
  url: string;
  title: string | null;
  channelName: string | null;
  channelHandle: string | null;
  channelUrl: string | null;
  description: string | null;
  durationSeconds: number | null;
  dateKey: string;
  firstStartedAt: string;
  countedAt: string;
  lastViewedAt: string;
  firstSessionWatchedSeconds: number;
  totalWatchedSeconds: number;
  highestWatchedPercentage: number | null;
  completed: boolean;
  sessionCount: number;
  metadataVersion: number;
};

export type Settings = {
  dailyLimit: number;
  minWatchSeconds: number;
  minWatchPercentage: number;
  disableFeedNavigation: boolean;
  showMastheadCounter: boolean;
  historyRetentionDays: number;
  debugLogging: boolean;
};

export type StoredState = {
  schemaVersion: number;
  settings: Settings;
  viewsByDate: Record<string, Record<string, ShortView>>;
};

export type TodaySummary = {
  dateKey: string;
  count: number;
  limit: number;
  remaining: number;
  exhausted: boolean;
  nextResetAt: string;
  disableFeedNavigation: boolean;
  showMastheadCounter: boolean;
  watchedSecondsToday: number;
  recent: ShortView[];
};

export type HistoryStats = {
  todayCount: number;
  last7Days: Array<{ dateKey: string; count: number }>;
  totalShorts: number;
  totalWatchedSeconds: number;
  topChannels: Array<{ name: string; count: number }>;
  recent: ShortView[];
};

export type ShortAccessDecision = {
  allowed: boolean;
  reason: "ok" | "limit_reached" | "already_counted" | "invalid";
  dateKey: string;
  count: number;
  limit: number;
  remaining: number;
  nextResetAt: string;
  disableFeedNavigation: boolean;
};

export type RegisterWatchResult = {
  accepted: boolean;
  alreadyCounted: boolean;
  blocked: boolean;
  dateKey: string;
  count: number;
  limit: number;
  remaining: number;
  nextResetAt: string;
  view: ShortView | null;
};

export type PartialShortMetadata = {
  title?: string | null;
  channelName?: string | null;
  channelHandle?: string | null;
  channelUrl?: string | null;
  description?: string | null;
  durationSeconds?: number | null;
};
