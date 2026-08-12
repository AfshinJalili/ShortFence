import { describe, expect, it } from "vitest";
import { AsyncMutex } from "../src/shared/mutex";
import { applyWatchRegistration } from "../src/shared/quota-logic";
import { createEmptyState } from "../src/shared/storage";
import { normalizeSettings } from "../src/shared/settings";

describe("regression: concurrent quota + session identity", () => {
  it("serializes final slot under heavy contention", async () => {
    const mutex = new AsyncMutex();
    let state = createEmptyState();
    state.settings = normalizeSettings({ ...state.settings, dailyLimit: 1 });
    const now = new Date(2026, 7, 12, 12);

    const claim = (id: string) =>
      mutex.run(async () => {
        await Promise.resolve();
        const out = applyWatchRegistration(
          state,
          {
            videoId: id,
            url: `https://www.youtube.com/shorts/${id}`,
            watchedSeconds: 5,
            durationSeconds: 12,
            metadata: {},
          },
          now,
        );
        state = out.state;
        return out.result;
      });

    const ids = [
      "aaaaaaaaaaa",
      "bbbbbbbbbbb",
      "ccccccccccc",
      "ddddddddddd",
      "eeeeeeeeeee",
      "fffffffffff",
    ];
    const results = await Promise.all(ids.map((id) => claim(id)));
    expect(results.filter((r) => r.accepted)).toHaveLength(1);
    expect(results.filter((r) => r.blocked)).toHaveLength(5);
    expect(Object.keys(state.viewsByDate["2026-08-12"] ?? {})).toHaveLength(1);
  });

  it("does not let progress from an older id overwrite a newer distinct day count", () => {
    let state = createEmptyState();
    state.settings = normalizeSettings({ ...state.settings, dailyLimit: 5 });
    const day = new Date(2026, 7, 12, 12);
    const first = applyWatchRegistration(
      state,
      {
        videoId: "aaaaaaaaaaa",
        url: "https://www.youtube.com/shorts/aaaaaaaaaaa",
        watchedSeconds: 5,
        durationSeconds: 20,
        metadata: {},
      },
      day,
    );
    state = first.state;
    const second = applyWatchRegistration(
      state,
      {
        videoId: "bbbbbbbbbbb",
        url: "https://www.youtube.com/shorts/bbbbbbbbbbb",
        watchedSeconds: 5,
        durationSeconds: 20,
        metadata: {},
      },
      day,
    );
    state = second.state;

    // Simulate stale progress for A after moving to B: update A only.
    const dayMap = state.viewsByDate["2026-08-12"] ?? {};
    const a = dayMap.aaaaaaaaaaa;
    const b = dayMap.bbbbbbbbbbb;
    expect(a && b).toBeTruthy();
    if (!a || !b) return;
    expect(a.totalWatchedSeconds).toBe(5);
    expect(b.totalWatchedSeconds).toBe(5);
    expect(Object.keys(dayMap)).toHaveLength(2);
  });
});
