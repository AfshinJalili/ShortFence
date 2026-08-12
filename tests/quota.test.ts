import { describe, expect, it } from "vitest";
import { AsyncMutex } from "../src/shared/mutex";
import { applyWatchRegistration, decideShortAccess } from "../src/shared/quota-logic";
import { createEmptyState, migrateState, pruneExpiredViews } from "../src/shared/storage";
import { normalizeSettings } from "../src/shared/settings";

function baseState(limit = 5) {
  const state = createEmptyState();
  state.settings = normalizeSettings({ ...state.settings, dailyLimit: limit });
  return state;
}

function reg(
  state: ReturnType<typeof baseState>,
  videoId: string,
  now = new Date(2026, 7, 12, 15),
) {
  return applyWatchRegistration(
    state,
    {
      videoId,
      url: `https://www.youtube.com/shorts/${videoId}`,
      watchedSeconds: 5,
      durationSeconds: 20,
      metadata: { title: null },
    },
    now,
  );
}

describe("quota registration", () => {
  it("deduplicates same video same day", () => {
    let state = baseState();
    const first = reg(state, "aaaaaaaaaaa");
    state = first.state;
    const second = reg(state, "aaaaaaaaaaa");
    expect(first.result.accepted).toBe(true);
    expect(second.result.accepted).toBe(false);
    expect(second.result.alreadyCounted).toBe(true);
    expect(second.result.count).toBe(1);
  });

  it("counts same video independently on different days", () => {
    let state = baseState();
    state = reg(state, "aaaaaaaaaaa", new Date(2026, 7, 12, 15)).state;
    const nextDay = reg(state, "aaaaaaaaaaa", new Date(2026, 7, 13, 10));
    expect(nextDay.result.accepted).toBe(true);
    expect(nextDay.result.count).toBe(1);
    expect(Object.keys(nextDay.state.viewsByDate)).toEqual([
      "2026-08-12",
      "2026-08-13",
    ]);
  });

  it("allows fifth short and rejects sixth", () => {
    let state = baseState(5);
    const ids = [
      "aaaaaaaaaaa",
      "bbbbbbbbbbb",
      "ccccccccccc",
      "ddddddddddd",
      "eeeeeeeeeee",
      "fffffffffff",
    ];
    const results = ids.map((id) => {
      const out = reg(state, id);
      state = out.state;
      return out.result;
    });
    expect(results[4]?.accepted).toBe(true);
    expect(results[4]?.blocked).toBe(false);
    expect(results[5]?.accepted).toBe(false);
    expect(results[5]?.blocked).toBe(true);
    expect(results[5]?.count).toBe(5);
  });

  it("limit 0 blocks all shorts", () => {
    const state = baseState(0);
    const access = decideShortAccess(state, "aaaaaaaaaaa", new Date(2026, 7, 12));
    expect(access.allowed).toBe(false);
    expect(access.reason).toBe("limit_reached");
    const result = reg(state, "aaaaaaaaaaa").result;
    expect(result.blocked).toBe(true);
    expect(result.accepted).toBe(false);
  });

  it("respects daily limit setting changes", () => {
    let state = baseState(1);
    state = reg(state, "aaaaaaaaaaa").state;
    state.settings = normalizeSettings({ ...state.settings, dailyLimit: 2 });
    const second = reg(state, "bbbbbbbbbbb");
    expect(second.result.accepted).toBe(true);
  });

  it("serializes concurrent final-slot claims", async () => {
    const mutex = new AsyncMutex();
    let state = baseState(1);
    const run = (id: string) =>
      mutex.run(async () => {
        await Promise.resolve();
        const out = reg(state, id);
        state = out.state;
        return out.result;
      });
    const [a, b] = await Promise.all([run("aaaaaaaaaaa"), run("bbbbbbbbbbb")]);
    const accepted = [a, b].filter((r) => r.accepted);
    const blocked = [a, b].filter((r) => r.blocked);
    expect(accepted).toHaveLength(1);
    expect(blocked).toHaveLength(1);
    expect(Object.keys(state.viewsByDate["2026-08-12"] ?? {})).toHaveLength(1);
  });

  it("keeps already counted short accessible after limit", () => {
    let state = baseState(1);
    state = reg(state, "aaaaaaaaaaa").state;
    state = reg(state, "bbbbbbbbbbb").state;
    const access = decideShortAccess(state, "aaaaaaaaaaa", new Date(2026, 7, 12, 15));
    expect(access.allowed).toBe(true);
    expect(access.reason).toBe("already_counted");
  });
});

describe("storage migration and pruning", () => {
  it("migrates older schema fixture", () => {
    const migrated = migrateState({
      schemaVersion: 0,
      dailyLimit: 3,
      views: [
        {
          videoId: "aaaaaaaaaaa",
          dateKey: "2026-08-11",
          title: "Old",
        },
      ],
    });
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.settings.dailyLimit).toBe(3);
    expect(migrated.viewsByDate["2026-08-11"]?.aaaaaaaaaaa?.title).toBe("Old");
  });

  it("prunes expired history but keeps today", () => {
    const state = baseState();
    state.viewsByDate = {
      "2020-01-01": {
        aaaaaaaaaaa: {
          videoId: "aaaaaaaaaaa",
          url: "https://www.youtube.com/shorts/aaaaaaaaaaa",
          title: null,
          channelName: null,
          channelHandle: null,
          channelUrl: null,
          description: null,
          durationSeconds: null,
          dateKey: "2020-01-01",
          firstStartedAt: "a",
          countedAt: "a",
          lastViewedAt: "a",
          firstSessionWatchedSeconds: 1,
          totalWatchedSeconds: 1,
          highestWatchedPercentage: null,
          completed: false,
          sessionCount: 1,
          metadataVersion: 1,
        },
      },
      "2026-08-12": {
        bbbbbbbbbbb: {
          videoId: "bbbbbbbbbbb",
          url: "https://www.youtube.com/shorts/bbbbbbbbbbb",
          title: null,
          channelName: null,
          channelHandle: null,
          channelUrl: null,
          description: null,
          durationSeconds: null,
          dateKey: "2026-08-12",
          firstStartedAt: "a",
          countedAt: "a",
          lastViewedAt: "a",
          firstSessionWatchedSeconds: 1,
          totalWatchedSeconds: 1,
          highestWatchedPercentage: null,
          completed: false,
          sessionCount: 1,
          metadataVersion: 1,
        },
      },
    };
    const pruned = pruneExpiredViews(state, new Date(2026, 7, 12));
    expect(pruned.viewsByDate["2020-01-01"]).toBeUndefined();
    expect(pruned.viewsByDate["2026-08-12"]).toBeDefined();
  });

  it("supports missing metadata", () => {
    const out = reg(baseState(), "ccccccccccc");
    expect(out.result.view?.title).toBeNull();
    expect(out.result.view?.channelName).toBeNull();
  });
});
