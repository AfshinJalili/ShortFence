import { describe, expect, it } from "vitest";
import {
  extractShortsVideoId,
  extractShortsVideoIdFromUrl,
  isShortsPath,
} from "../src/shared/shorts-url";

describe("shorts url", () => {
  it("extracts video id from valid shorts path", () => {
    expect(extractShortsVideoId("/shorts/abcdefghijk")).toBe("abcdefghijk");
    expect(extractShortsVideoIdFromUrl("https://www.youtube.com/shorts/abcdefghijk")).toBe(
      "abcdefghijk",
    );
    expect(isShortsPath("/shorts/abcdefghijk")).toBe(true);
  });

  it("rejects normal youtube urls", () => {
    expect(extractShortsVideoId("/watch")).toBeNull();
    expect(extractShortsVideoId("/watch?v=abcdefghijk")).toBeNull();
    expect(extractShortsVideoIdFromUrl("https://www.youtube.com/watch?v=abcdefghijk")).toBeNull();
    expect(extractShortsVideoIdFromUrl("https://www.youtube.com/feed/subscriptions")).toBeNull();
    expect(extractShortsVideoId("/shorts/short")).toBeNull();
    expect(isShortsPath("/")).toBe(false);
  });
});
