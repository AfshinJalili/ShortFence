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
  /** Show the YouTube timer and "Take a break" in YouTube's top bar. */
  showYouTubeTimer: boolean;
  /** Session minutes after which "Take a break" grows a label; 0 = never. */
  breakSuggestMinutes: number;
  /** How the YouTube timer shows that it is running. */
  timerStyle: TimerStyle;
};

export type TimerStyle = "ring" | "heartbeat" | "seconds" | "pulse";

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

// ---------- YouTube time (see GLOSSARY.md) ----------

export type BreakLength = 15 | 30 | 60 | 120 | "today";

export type YouTubeTimeDay = { seconds: number; sessions: number };

export type YouTubeTimeState = {
  version: 1;
  /** The current session; it has ended once lastActiveAt is older than the away gap. */
  session: { startedAt: number; lastActiveAt: number; seconds: number } | null;
  /** Latest moment already credited, so overlapping tabs never count twice. */
  lastCreditAt: number;
  days: Record<string, YouTubeTimeDay>;
  breakStartedAt: number | null;
  breakUntil: number | null;
  breakKind: "timed" | "today" | null;
};

export type YouTubeTimeView = {
  now: number;
  sessionSeconds: number;
  sessionStartedAt: number | null;
  sessionLastActiveAt: number | null;
  todaySeconds: number;
  sessionsToday: number;
  onBreak: boolean;
  breakStartedAt: number | null;
  breakUntil: number | null;
  breakKind: "timed" | "today" | null;
  last7Days: Array<{ dateKey: string; seconds: number }>;
};
