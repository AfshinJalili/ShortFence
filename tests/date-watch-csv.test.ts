import { describe, expect, it } from "vitest";
import { getLocalDateKey, isDateKeyExpired } from "../src/shared/date";
import {
  boundMediaDelta,
  hasReachedWatchThreshold,
} from "../src/shared/watch";
import { escapeCsvCell, viewsToCsv } from "../src/shared/csv";
import type { ShortView } from "../src/shared/types";

describe("local date key", () => {
  it("creates YYYY-MM-DD in local time", () => {
    const d = new Date(2026, 7, 12, 23, 30, 0);
    expect(getLocalDateKey(d)).toBe("2026-08-12");
  });
});

describe("watch threshold", () => {
  it("counts at 5 seconds", () => {
    expect(
      hasReachedWatchThreshold({
        accumulatedActiveSeconds: 5,
        durationSeconds: 60,
        minWatchSeconds: 5,
        minWatchPercentage: 30,
      }),
    ).toBe(true);
  });

  it("counts at 30 percent for short videos", () => {
    expect(
      hasReachedWatchThreshold({
        accumulatedActiveSeconds: 3,
        durationSeconds: 10,
        minWatchSeconds: 5,
        minWatchPercentage: 30,
      }),
    ).toBe(true);
  });

  it("falls back to seconds when duration unknown", () => {
    expect(
      hasReachedWatchThreshold({
        accumulatedActiveSeconds: 4.9,
        durationSeconds: null,
        minWatchSeconds: 5,
        minWatchPercentage: 30,
      }),
    ).toBe(false);
    expect(
      hasReachedWatchThreshold({
        accumulatedActiveSeconds: 5,
        durationSeconds: null,
        minWatchSeconds: 5,
        minWatchPercentage: 30,
      }),
    ).toBe(true);
  });

  it("does not count seek jumps as watched time", () => {
    expect(boundMediaDelta(1, 20, 0.2)).toBe(0);
    expect(boundMediaDelta(1, 1.1, 0.2)).toBeCloseTo(0.1);
  });
});

describe("csv", () => {
  it("escapes quotes and commas", () => {
    expect(escapeCsvCell('say "hi", please')).toBe('"say ""hi"", please"');
  });

  it("exports rows safely", () => {
    const view = {
      videoId: "abcdefghijk",
      url: "https://www.youtube.com/shorts/abcdefghijk",
      title: 'Hello, "world"',
      channelName: null,
      channelHandle: null,
      channelUrl: null,
      description: null,
      durationSeconds: 10,
      dateKey: "2026-08-12",
      firstStartedAt: "a",
      countedAt: "a",
      lastViewedAt: "a",
      firstSessionWatchedSeconds: 3,
      totalWatchedSeconds: 3,
      highestWatchedPercentage: 30,
      completed: false,
      sessionCount: 1,
      metadataVersion: 1,
    } satisfies ShortView;
    const csv = viewsToCsv([view]);
    expect(csv).toContain('"Hello, ""world"""');
  });
});

describe("retention", () => {
  it("marks old date keys expired", () => {
    const now = new Date(2026, 7, 12);
    expect(isDateKeyExpired("2026-01-01", 90, now)).toBe(true);
    expect(isDateKeyExpired("2026-08-12", 90, now)).toBe(false);
  });
});
