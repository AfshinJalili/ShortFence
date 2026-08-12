/** @vitest-environment jsdom */
import { describe, expect, it, beforeEach } from "vitest";
import { findActiveShortsVideo } from "../src/content/active-video";
import { hideOverlay, isOverlayVisible, showOverlay } from "../src/content/overlay";

describe("active video selection", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    Object.defineProperty(window, "innerWidth", { value: 800, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 600, configurable: true });
  });

  it("prefers visible centered playing video", () => {
    const a = document.createElement("video");
    const b = document.createElement("video");
    a.style.width = "100px";
    a.style.height = "100px";
    b.style.width = "300px";
    b.style.height = "500px";
    document.body.append(a, b);
    a.getBoundingClientRect = () =>
      ({
        width: 100,
        height: 100,
        left: 0,
        top: 0,
        right: 100,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON() {
          return {};
        },
      }) as DOMRect;
    b.getBoundingClientRect = () =>
      ({
        width: 300,
        height: 500,
        left: 250,
        top: 50,
        right: 550,
        bottom: 550,
        x: 250,
        y: 50,
        toJSON() {
          return {};
        },
      }) as DOMRect;
    Object.defineProperty(b, "paused", { value: false });
    expect(findActiveShortsVideo()).toBe(b);
  });
});

describe("overlay", () => {
  beforeEach(() => {
    document.documentElement.innerHTML = "<head></head><body></body>";
    (globalThis as unknown as { browser: { runtime: { getURL: (path: string) => string } } }).browser =
      {
        runtime: {
          getURL: (path: string) => `moz-extension://test/${path}`,
        },
      };
  });

  it("creates overlay idempotently and removes it", () => {
    showOverlay({ count: 5, limit: 5, nextResetAt: new Date().toISOString() });
    showOverlay({ count: 5, limit: 5, nextResetAt: new Date().toISOString() });
    expect(document.querySelectorAll("#shortfence-overlay-root")).toHaveLength(1);
    expect(isOverlayVisible()).toBe(true);
    hideOverlay();
    expect(isOverlayVisible()).toBe(false);
  });
});
