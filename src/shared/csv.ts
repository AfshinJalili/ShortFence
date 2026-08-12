import type { ShortView } from "./types";

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function viewsToCsv(views: ShortView[]): string {
  const headers = [
    "dateKey",
    "videoId",
    "url",
    "title",
    "channelName",
    "channelHandle",
    "channelUrl",
    "durationSeconds",
    "firstStartedAt",
    "countedAt",
    "lastViewedAt",
    "firstSessionWatchedSeconds",
    "totalWatchedSeconds",
    "highestWatchedPercentage",
    "completed",
    "sessionCount",
  ];
  const lines = [headers.join(",")];
  for (const v of views) {
    lines.push(
      [
        v.dateKey,
        v.videoId,
        v.url,
        v.title,
        v.channelName,
        v.channelHandle,
        v.channelUrl,
        v.durationSeconds,
        v.firstStartedAt,
        v.countedAt,
        v.lastViewedAt,
        v.firstSessionWatchedSeconds,
        v.totalWatchedSeconds,
        v.highestWatchedPercentage,
        v.completed,
        v.sessionCount,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }
  return lines.join("\n") + "\n";
}
