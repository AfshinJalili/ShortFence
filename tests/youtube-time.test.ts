import { describe, expect, it } from "vitest";
import { getLocalDateKey } from "../src/shared/date";
import { isExtensionMessage } from "../src/shared/messages";
import { DEFAULT_SETTINGS, normalizeSettings } from "../src/shared/settings";
import {
  AWAY_GAP_MS,
  MAX_TICK_MS,
  applyTick,
  breakEndFor,
  buildYouTubeTimeView,
  createEmptyYouTubeTime,
  endBreak,
  formatBreakLeft,
  formatMinutes,
  formatStopwatch,
  isOnBreak,
  liveSessionSeconds,
  normalizeYouTubeTime,
  pruneYouTubeTime,
  startBreak,
} from "../src/shared/youtube-time";

const T0 = new Date(2026, 11, 10, 15, 0, 0).getTime();
const key = (ms: number) => getLocalDateKey(new Date(ms));

describe("session clock", () => {
  it("starts a session and adds reported time", () => {
    let s = applyTick(createEmptyYouTubeTime(), 15_000, T0);
    s = applyTick(s, 15_000, T0 + 15_000);
    expect(s.session?.seconds).toBe(30);
    expect(s.session?.startedAt).toBe(T0 - 15_000);
    expect(s.days[key(T0)]).toEqual({ seconds: 30, sessions: 1 });
  });

  it("counts overlapping reports from two tabs once", () => {
    let s = applyTick(createEmptyYouTubeTime(), 15_000, T0);
    // A second tab reports the same 15 seconds a moment later.
    s = applyTick(s, 15_000, T0 + 1_000);
    expect(s.session?.seconds).toBe(16);
  });

  it("caps a single report", () => {
    const s = applyTick(createEmptyYouTubeTime(), 10 * 60_000, T0);
    expect(s.session?.seconds).toBe(MAX_TICK_MS / 1000);
  });

  it("keeps the session across a short gap and starts a new one after the away gap", () => {
    let s = applyTick(createEmptyYouTubeTime(), 15_000, T0);
    s = applyTick(s, 15_000, T0 + 5 * 60_000);
    expect(s.session?.seconds).toBe(30);
    expect(s.days[key(T0)]?.sessions).toBe(1);

    const later = T0 + 5 * 60_000 + AWAY_GAP_MS + 30_000;
    s = applyTick(s, 15_000, later);
    expect(s.session?.seconds).toBe(15);
    expect(s.days[key(T0)]).toEqual({ seconds: 45, sessions: 2 });
  });

  it("ignores empty reports", () => {
    const s = createEmptyYouTubeTime();
    expect(applyTick(s, 0, T0)).toBe(s);
  });
});

describe("breaks", () => {
  it("ends the session, blocks counting, and lets a new session start afterwards", () => {
    let s = applyTick(createEmptyYouTubeTime(), 15_000, T0);
    s = startBreak(s, 15, T0);
    expect(s.session).toBeNull();
    expect(isOnBreak(s, T0 + 60_000)).toBe(true);
    expect(applyTick(s, 15_000, T0 + 60_000)).toBe(s);

    const after = T0 + 15 * 60_000 + 15_000;
    expect(isOnBreak(s, after)).toBe(false);
    s = applyTick(s, 15_000, after);
    expect(s.session?.seconds).toBe(15);
    expect(s.days[key(T0)]?.sessions).toBe(2);
  });

  it("ends early on request", () => {
    const s = endBreak(startBreak(createEmptyYouTubeTime(), 60, T0), T0 + 1_000);
    expect(isOnBreak(s, T0 + 2_000)).toBe(false);
    expect(s.breakUntil).toBeNull();
  });

  it("'Rest of today' lasts until local midnight", () => {
    expect(breakEndFor("today", T0)).toBe(new Date(2026, 11, 11, 0, 0, 0).getTime());
    expect(breakEndFor(30, T0)).toBe(T0 + 30 * 60_000);
  });
});

describe("view", () => {
  it("reads a lapsed session as zero and an expired break as over", () => {
    let s = applyTick(createEmptyYouTubeTime(), 15_000, T0);
    expect(buildYouTubeTimeView(s, T0 + 60_000).sessionSeconds).toBe(15);
    expect(buildYouTubeTimeView(s, T0 + AWAY_GAP_MS + 1).sessionSeconds).toBe(0);

    s = startBreak(s, 15, T0);
    const during = buildYouTubeTimeView(s, T0 + 60_000);
    expect(during.onBreak).toBe(true);
    expect(during.breakKind).toBe("timed");
    expect(buildYouTubeTimeView(s, T0 + 16 * 60_000).onBreak).toBe(false);
  });

  it("adds this tab's unreported time to the live session", () => {
    const view = buildYouTubeTimeView(applyTick(createEmptyYouTubeTime(), 60_000, T0), T0);
    expect(liveSessionSeconds(view, T0 + 10_000, T0)).toBe(70);
    // Back after the away gap: the old session no longer counts.
    const back = T0 + AWAY_GAP_MS + 60_000;
    expect(liveSessionSeconds(view, back + 5_000, back)).toBe(5);
    expect(liveSessionSeconds(null, T0 + 5_000, T0)).toBe(5);
  });

  it("lists the last 7 days, newest first", () => {
    const view = buildYouTubeTimeView(applyTick(createEmptyYouTubeTime(), 30_000, T0), T0);
    expect(view.last7Days).toHaveLength(7);
    expect(view.last7Days[0]).toEqual({ dateKey: key(T0), seconds: 30 });
  });
});

describe("storage shape", () => {
  it("normalizes junk and keeps valid data", () => {
    expect(normalizeYouTubeTime(null)).toEqual(createEmptyYouTubeTime());
    const s = normalizeYouTubeTime({
      session: { startedAt: 1, lastActiveAt: 2, seconds: -5 },
      days: { "2026-12-10": { seconds: 90, sessions: 2 }, nope: {} },
      breakUntil: 99,
      breakKind: "weird",
    });
    expect(s.session?.seconds).toBe(0);
    expect(Object.keys(s.days)).toEqual(["2026-12-10"]);
    expect(s.breakKind).toBe("timed");
  });

  it("prunes days past retention but keeps today", () => {
    const s = { ...createEmptyYouTubeTime(), days: { "2020-01-01": { seconds: 1, sessions: 1 }, [key(T0)]: { seconds: 2, sessions: 1 } } };
    expect(Object.keys(pruneYouTubeTime(s, 30, T0).days)).toEqual([key(T0)]);
  });
});

describe("formatting", () => {
  it("writes durations the way YouTube does", () => {
    expect(formatMinutes(59)).toBe("0 min");
    expect(formatMinutes(23 * 60)).toBe("23 min");
    expect(formatMinutes(3600)).toBe("1 hr");
    expect(formatMinutes(3900)).toBe("1 hr 5 min");
  });

  it("formats the live-seconds timer", () => {
    expect(formatStopwatch(23 * 60 + 8)).toEqual({ main: "23", seconds: ":08" });
    expect(formatStopwatch(71 * 60 + 42)).toEqual({ main: "1:11", seconds: ":42" });
  });

  it("formats break time left", () => {
    expect(formatBreakLeft(13 * 60_000 - 1)).toEqual({ value: "13", unit: "min left" });
    expect(formatBreakLeft(105 * 60_000)).toEqual({ value: "1:45", unit: "hr left" });
  });
});

describe("settings and messages", () => {
  it("defaults and validates the new settings", () => {
    expect(normalizeSettings({}).showYouTubeTimer).toBe(true);
    expect(normalizeSettings({}).breakSuggestMinutes).toBe(DEFAULT_SETTINGS.breakSuggestMinutes);
    expect(normalizeSettings({ breakSuggestMinutes: 0 }).breakSuggestMinutes).toBe(0);
    expect(normalizeSettings({ breakSuggestMinutes: 17 }).breakSuggestMinutes).toBe(30);
    expect(normalizeSettings({ showYouTubeTimer: false }).showYouTubeTimer).toBe(false);
    expect(normalizeSettings({}).timerStyle).toBe("ring");
    expect(normalizeSettings({ timerStyle: "pulse" }).timerStyle).toBe("pulse");
    expect(normalizeSettings({ timerStyle: "disco" }).timerStyle).toBe("ring");
  });

  it("validates YouTube time messages", () => {
    expect(isExtensionMessage({ type: "YT_TIME_TICK", elapsedMs: 15000 })).toBe(true);
    expect(isExtensionMessage({ type: "YT_TIME_TICK", elapsedMs: -1 })).toBe(false);
    expect(isExtensionMessage({ type: "START_BREAK", length: 15 })).toBe(true);
    expect(isExtensionMessage({ type: "START_BREAK", length: "today" })).toBe(true);
    expect(isExtensionMessage({ type: "START_BREAK", length: 45 })).toBe(false);
    expect(isExtensionMessage({ type: "END_BREAK" })).toBe(true);
    expect(isExtensionMessage({ type: "GET_YT_TIME" })).toBe(true);
  });
});
