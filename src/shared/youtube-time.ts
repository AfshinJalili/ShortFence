// YouTube time: the YouTube timer, sessions and breaks (terms in GLOSSARY.md).
// Pure functions over YouTubeTimeState, shared by the background (which owns
// storage) and the pages that draw the timer. Times are epoch milliseconds.

import { getLocalDateKey, getNextLocalMidnight, isDateKeyExpired, listRecentDateKeys } from "./date";
import type { BreakLength, YouTubeTimeState, YouTubeTimeView } from "./types";

export const YT_TIME_STORAGE_KEY = "shortfence_ytime";

/** A session ends once no YouTube tab has been in front for this long. */
export const AWAY_GAP_MS = 10 * 60_000;
/** How often an in-front tab reports its time. */
export const TICK_INTERVAL_MS = 15_000;
/** The most a single report may claim (guards against sleep/clock jumps). */
export const MAX_TICK_MS = 60_000;

export const BREAK_LENGTHS: readonly BreakLength[] = [15, 30, 60, 120, "today"];

export function isBreakLength(value: unknown): value is BreakLength {
  return (BREAK_LENGTHS as readonly unknown[]).includes(value);
}

export function createEmptyYouTubeTime(): YouTubeTimeState {
  return {
    version: 1,
    session: null,
    lastCreditAt: 0,
    days: {},
    breakStartedAt: null,
    breakUntil: null,
    breakKind: null,
  };
}

const num = (v: unknown, fallback = 0): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;
const numOrNull = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

export function normalizeYouTubeTime(raw: unknown): YouTubeTimeState {
  if (!raw || typeof raw !== "object") return createEmptyYouTubeTime();
  const o = raw as Record<string, unknown>;
  const s = o.session as Record<string, unknown> | null | undefined;
  const session =
    s && typeof s === "object" && numOrNull(s.startedAt) !== null && numOrNull(s.lastActiveAt) !== null
      ? { startedAt: num(s.startedAt), lastActiveAt: num(s.lastActiveAt), seconds: Math.max(0, num(s.seconds)) }
      : null;
  const days: YouTubeTimeState["days"] = {};
  if (o.days && typeof o.days === "object") {
    for (const [key, d] of Object.entries(o.days as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !d || typeof d !== "object") continue;
      const day = d as Record<string, unknown>;
      days[key] = { seconds: Math.max(0, num(day.seconds)), sessions: Math.max(0, Math.round(num(day.sessions))) };
    }
  }
  const breakUntil = numOrNull(o.breakUntil);
  return {
    version: 1,
    session,
    lastCreditAt: num(o.lastCreditAt),
    days,
    breakStartedAt: breakUntil === null ? null : numOrNull(o.breakStartedAt),
    breakUntil,
    breakKind: breakUntil === null ? null : o.breakKind === "today" ? "today" : "timed",
  };
}

export function isOnBreak(state: YouTubeTimeState, now: number): boolean {
  return state.breakUntil !== null && now < state.breakUntil;
}

/**
 * Credits `elapsedMs` of in-front time that ended at `now`. Time already
 * credited by another tab is skipped, a gap longer than the away gap starts a
 * new session, and nothing counts during a break.
 */
export function applyTick(state: YouTubeTimeState, elapsedMs: number, now: number): YouTubeTimeState {
  const elapsed = Math.min(Math.max(0, elapsedMs), MAX_TICK_MS);
  if (elapsed <= 0 || isOnBreak(state, now)) return state;
  const start = now - elapsed;
  const creditMs = Math.max(0, now - Math.max(start, state.lastCreditAt));
  const credit = creditMs / 1000;
  const dateKey = getLocalDateKey(new Date(now));
  const today = state.days[dateKey] ?? { seconds: 0, sessions: 0 };

  let session = state.session;
  let sessions = today.sessions;
  if (!session || start - session.lastActiveAt > AWAY_GAP_MS) {
    session = { startedAt: start, lastActiveAt: now, seconds: 0 };
    sessions += 1;
  }

  return {
    ...state,
    session: { ...session, lastActiveAt: Math.max(session.lastActiveAt, now), seconds: session.seconds + credit },
    lastCreditAt: Math.max(state.lastCreditAt, now),
    days: { ...state.days, [dateKey]: { seconds: today.seconds + credit, sessions } },
  };
}

export function breakEndFor(length: BreakLength, now: number): number {
  return length === "today" ? getNextLocalMidnight(new Date(now)).getTime() : now + length * 60_000;
}

/** Starts a break. A break always ends the current session. */
export function startBreak(state: YouTubeTimeState, length: BreakLength, now: number): YouTubeTimeState {
  return {
    ...state,
    session: null,
    lastCreditAt: Math.max(state.lastCreditAt, now),
    breakStartedAt: now,
    breakUntil: breakEndFor(length, now),
    breakKind: length === "today" ? "today" : "timed",
  };
}

export function endBreak(state: YouTubeTimeState, now: number): YouTubeTimeState {
  return {
    ...state,
    session: null,
    lastCreditAt: Math.max(state.lastCreditAt, now),
    breakStartedAt: null,
    breakUntil: null,
    breakKind: null,
  };
}

export function pruneYouTubeTime(state: YouTubeTimeState, retentionDays: number, now: number): YouTubeTimeState {
  const date = new Date(now);
  const today = getLocalDateKey(date);
  const days: YouTubeTimeState["days"] = {};
  for (const [key, day] of Object.entries(state.days)) {
    if (key === today || !isDateKeyExpired(key, retentionDays, date)) days[key] = day;
  }
  return { ...state, days };
}

export function buildYouTubeTimeView(state: YouTubeTimeState, now: number): YouTubeTimeView {
  const live = state.session && now - state.session.lastActiveAt <= AWAY_GAP_MS ? state.session : null;
  const today = state.days[getLocalDateKey(new Date(now))];
  const onBreak = isOnBreak(state, now);
  return {
    now,
    sessionSeconds: live?.seconds ?? 0,
    sessionStartedAt: live?.startedAt ?? null,
    sessionLastActiveAt: live?.lastActiveAt ?? null,
    todaySeconds: today?.seconds ?? 0,
    sessionsToday: today?.sessions ?? 0,
    onBreak,
    breakStartedAt: onBreak ? state.breakStartedAt : null,
    breakUntil: onBreak ? state.breakUntil : null,
    breakKind: onBreak ? state.breakKind : null,
    last7Days: listRecentDateKeys(7, new Date(now)).map((dateKey) => ({
      dateKey,
      seconds: state.days[dateKey]?.seconds ?? 0,
    })),
  };
}

/**
 * The session length to show right now: the stored seconds (unless the
 * session has since lapsed) plus this tab's in-front time not yet reported.
 */
export function liveSessionSeconds(view: YouTubeTimeView | null, now: number, activeSince: number | null): number {
  const pending = activeSince !== null ? Math.max(0, now - activeSince) / 1000 : 0;
  if (!view || view.sessionLastActiveAt === null) return pending;
  const resumedAt = activeSince ?? now;
  const lapsed = resumedAt - view.sessionLastActiveAt > AWAY_GAP_MS;
  return (lapsed ? 0 : view.sessionSeconds) + pending;
}

/** "0 min", "23 min", "1 hr", "1 hr 5 min" (YouTube's way of writing durations). */
export function formatMinutes(seconds: number): string {
  const m = Math.floor(Math.max(0, seconds) / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} hr ${r} min` : `${h} hr`;
}

/** Stopwatch form: "23:08", "1:11:42". */
export function formatStopwatch(seconds: number): { main: string; seconds: string } {
  const s = Math.floor(Math.max(0, seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  const sec = `:${String(s % 60).padStart(2, "0")}`;
  return { main: h > 0 ? `${h}:${String(m).padStart(2, "0")}` : String(m), seconds: sec };
}

/** Compact form for chart labels: "45m", "1h 5m". */
export function formatMinutesShort(seconds: number): string {
  const m = Math.floor(Math.max(0, seconds) / 60);
  if (m < 60) return `${m}m`;
  const r = m % 60;
  return r ? `${Math.floor(m / 60)}h ${r}m` : `${Math.floor(m / 60)}h`;
}

/** Break time left: "13" min, or "1:45" hr. */
export function formatBreakLeft(ms: number): { value: string; unit: string } {
  const totalMin = Math.max(1, Math.ceil(ms / 60_000));
  if (totalMin < 60) return { value: String(totalMin), unit: "min left" };
  const h = Math.floor(totalMin / 60);
  return { value: `${h}:${String(totalMin % 60).padStart(2, "0")}`, unit: "hr left" };
}

export function formatClock(ms: number, locale?: string): string {
  return new Date(ms).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
}

export function breakLengthLabel(length: BreakLength): string {
  switch (length) {
    case 15:
      return "15 minutes";
    case 30:
      return "30 minutes";
    case 60:
      return "1 hour";
    case 120:
      return "2 hours";
    case "today":
      return "Rest of today";
  }
}
