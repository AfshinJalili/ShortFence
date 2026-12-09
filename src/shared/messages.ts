import type {
  BreakLength,
  HistoryStats,
  PartialShortMetadata,
  RegisterWatchResult,
  Settings,
  ShortAccessDecision,
  ShortView,
  TodaySummary,
  YouTubeTimeView,
} from "./types";
import { isBreakLength } from "./youtube-time";

export type MessageType =
  | "CHECK_SHORT_ACCESS"
  | "REGISTER_WATCH_THRESHOLD"
  | "UPDATE_WATCH_PROGRESS"
  | "GET_TODAY_SUMMARY"
  | "GET_HISTORY"
  | "GET_SETTINGS"
  | "UPDATE_SETTINGS"
  | "CLEAR_HISTORY"
  | "RESET_SETTINGS"
  | "EXPORT_JSON"
  | "EXPORT_CSV"
  | "YT_TIME_TICK"
  | "GET_YT_TIME"
  | "START_BREAK"
  | "END_BREAK";

export type CheckShortAccessMessage = {
  type: "CHECK_SHORT_ACCESS";
  videoId: string;
};

export type RegisterWatchThresholdMessage = {
  type: "REGISTER_WATCH_THRESHOLD";
  videoId: string;
  url: string;
  watchedSeconds: number;
  durationSeconds: number | null;
  metadata: PartialShortMetadata;
};

export type UpdateWatchProgressMessage = {
  type: "UPDATE_WATCH_PROGRESS";
  videoId: string;
  watchedSeconds: number;
  durationSeconds: number | null;
  completed: boolean;
  metadata?: PartialShortMetadata;
};

export type GetTodaySummaryMessage = { type: "GET_TODAY_SUMMARY" };
export type GetHistoryMessage = { type: "GET_HISTORY" };
export type GetSettingsMessage = { type: "GET_SETTINGS" };
export type UpdateSettingsMessage = {
  type: "UPDATE_SETTINGS";
  settings: Partial<Settings>;
};
export type ClearHistoryMessage = { type: "CLEAR_HISTORY" };
export type ResetSettingsMessage = { type: "RESET_SETTINGS" };
export type ExportJsonMessage = { type: "EXPORT_JSON" };
export type ExportCsvMessage = { type: "EXPORT_CSV" };
/** A YouTube tab reports how long it has been in front since its last report. */
export type YouTubeTimeTickMessage = { type: "YT_TIME_TICK"; elapsedMs: number };
export type GetYouTubeTimeMessage = { type: "GET_YT_TIME" };
export type StartBreakMessage = { type: "START_BREAK"; length: BreakLength };
export type EndBreakMessage = { type: "END_BREAK" };

export type ExtensionMessage =
  | CheckShortAccessMessage
  | RegisterWatchThresholdMessage
  | UpdateWatchProgressMessage
  | GetTodaySummaryMessage
  | GetHistoryMessage
  | GetSettingsMessage
  | UpdateSettingsMessage
  | ClearHistoryMessage
  | ResetSettingsMessage
  | ExportJsonMessage
  | ExportCsvMessage
  | YouTubeTimeTickMessage
  | GetYouTubeTimeMessage
  | StartBreakMessage
  | EndBreakMessage;

export type MessageResponseMap = {
  CHECK_SHORT_ACCESS: ShortAccessDecision;
  REGISTER_WATCH_THRESHOLD: RegisterWatchResult;
  UPDATE_WATCH_PROGRESS: { ok: boolean; view: ShortView | null };
  GET_TODAY_SUMMARY: TodaySummary;
  GET_HISTORY: HistoryStats;
  GET_SETTINGS: Settings;
  UPDATE_SETTINGS: Settings;
  CLEAR_HISTORY: { ok: true };
  RESET_SETTINGS: Settings;
  EXPORT_JSON: { json: string };
  EXPORT_CSV: { csv: string };
  YT_TIME_TICK: YouTubeTimeView;
  GET_YT_TIME: YouTubeTimeView;
  START_BREAK: YouTubeTimeView;
  END_BREAK: YouTubeTimeView;
};

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function isExtensionMessage(value: unknown): value is ExtensionMessage {
  if (!value || typeof value !== "object") return false;
  const msg = value as { type?: unknown };
  if (typeof msg.type !== "string") return false;
  switch (msg.type) {
    case "CHECK_SHORT_ACCESS":
      return typeof (msg as CheckShortAccessMessage).videoId === "string";
    case "REGISTER_WATCH_THRESHOLD": {
      const m = msg as RegisterWatchThresholdMessage;
      return (
        typeof m.videoId === "string" &&
        typeof m.url === "string" &&
        typeof m.watchedSeconds === "number" &&
        (m.durationSeconds === null || typeof m.durationSeconds === "number") &&
        !!m.metadata &&
        typeof m.metadata === "object"
      );
    }
    case "UPDATE_WATCH_PROGRESS": {
      const m = msg as UpdateWatchProgressMessage;
      return (
        typeof m.videoId === "string" &&
        typeof m.watchedSeconds === "number" &&
        typeof m.completed === "boolean" &&
        (m.durationSeconds === null || typeof m.durationSeconds === "number")
      );
    }
    case "UPDATE_SETTINGS":
      return (
        typeof (msg as UpdateSettingsMessage).settings === "object" &&
        (msg as UpdateSettingsMessage).settings !== null
      );
    case "YT_TIME_TICK": {
      const ms = (msg as YouTubeTimeTickMessage).elapsedMs;
      return typeof ms === "number" && Number.isFinite(ms) && ms >= 0;
    }
    case "START_BREAK":
      return isBreakLength((msg as StartBreakMessage).length);
    case "GET_YT_TIME":
    case "END_BREAK":
    case "GET_TODAY_SUMMARY":
    case "GET_HISTORY":
    case "GET_SETTINGS":
    case "CLEAR_HISTORY":
    case "RESET_SETTINGS":
    case "EXPORT_JSON":
    case "EXPORT_CSV":
      return true;
    default:
      return false;
  }
}

export function assertValidVideoId(videoId: string): boolean {
  return VIDEO_ID_RE.test(videoId);
}

export async function sendMessage<T extends ExtensionMessage>(
  message: T,
): Promise<MessageResponseMap[T["type"]]> {
  return browser.runtime.sendMessage(message) as Promise<
    MessageResponseMap[T["type"]]
  >;
}
