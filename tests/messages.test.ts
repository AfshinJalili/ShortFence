import { describe, expect, it } from "vitest";
import { assertValidVideoId, isExtensionMessage } from "../src/shared/messages";

describe("message validation", () => {
  it("accepts important message shapes", () => {
    expect(
      isExtensionMessage({
        type: "CHECK_SHORT_ACCESS",
        videoId: "abcdefghijk",
      }),
    ).toBe(true);
    expect(
      isExtensionMessage({
        type: "REGISTER_WATCH_THRESHOLD",
        videoId: "abcdefghijk",
        url: "https://www.youtube.com/shorts/abcdefghijk",
        watchedSeconds: 5,
        durationSeconds: 10,
        metadata: {},
      }),
    ).toBe(true);
    expect(isExtensionMessage({ type: "GET_SETTINGS" })).toBe(true);
  });

  it("rejects invalid payloads", () => {
    expect(isExtensionMessage(null)).toBe(false);
    expect(isExtensionMessage({ type: "CHECK_SHORT_ACCESS" })).toBe(false);
    expect(
      isExtensionMessage({
        type: "REGISTER_WATCH_THRESHOLD",
        videoId: "abcdefghijk",
        url: "x",
        watchedSeconds: "nope",
        durationSeconds: null,
        metadata: {},
      }),
    ).toBe(false);
    expect(isExtensionMessage({ type: "NOPE" })).toBe(false);
  });

  it("validates video ids", () => {
    expect(assertValidVideoId("abcdefghijk")).toBe(true);
    expect(assertValidVideoId("short")).toBe(false);
  });
});
