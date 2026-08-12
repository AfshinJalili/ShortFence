/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isShortsDiscoveryHidden,
  setShortsDiscoveryHidden,
} from "../src/content/shorts-discovery";

describe("shorts discovery hiding", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.documentElement.innerHTML = "<head></head><body></body>";
    document.documentElement.className = "";
  });

  afterEach(() => {
    setShortsDiscoveryHidden(false);
    vi.useRealTimers();
  });

  it("hides homepage shorts shelf items when enabled", () => {
    const shelf = document.createElement("div");
    shelf.className = "ytd-rich-shelf-renderer";
    Object.defineProperty(shelf, "tagName", { value: "YTD-RICH-SHELF-RENDERER" });
    const item = document.createElement("ytd-rich-item-renderer");
    const link = document.createElement("a");
    link.setAttribute("href", "/shorts/abcdefghijk");
    item.append(link);
    document.body.append(item);

    setShortsDiscoveryHidden(true);
    vi.advanceTimersByTime(200);

    expect(isShortsDiscoveryHidden()).toBe(true);
    expect(document.documentElement.classList.contains("shortfence-hide-shorts")).toBe(
      true,
    );
    expect(item.getAttribute("data-shortfence-hidden-shorts")).toBe("1");
    expect(document.getElementById("shortfence-hide-shorts-style")).toBeTruthy();
  });

  it("clears hiding when disabled", () => {
    const item = document.createElement("ytd-rich-item-renderer");
    const link = document.createElement("a");
    link.setAttribute("href", "/shorts/abcdefghijk");
    item.append(link);
    document.body.append(item);

    setShortsDiscoveryHidden(true);
    vi.advanceTimersByTime(200);
    expect(item.getAttribute("data-shortfence-hidden-shorts")).toBe("1");

    setShortsDiscoveryHidden(false);
    expect(isShortsDiscoveryHidden()).toBe(false);
    expect(item.hasAttribute("data-shortfence-hidden-shorts")).toBe(false);
  });
});
