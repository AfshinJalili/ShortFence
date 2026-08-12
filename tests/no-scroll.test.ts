/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { createNoScrollGuard } from "../src/content/no-scroll";

describe("no-scroll filtering", () => {
  it("blocks wheel on page but not typing in inputs", () => {
    const stop = createNoScrollGuard(() => true);
    const input = document.createElement("input");
    document.body.append(input);

    const wheel = new WheelEvent("wheel", { bubbles: true, cancelable: true });
    const prevent = vi.spyOn(wheel, "preventDefault");
    window.dispatchEvent(wheel);
    expect(prevent).toHaveBeenCalled();

    const key = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(key, "target", { value: input });
    const keyPrevent = vi.spyOn(key, "preventDefault");
    window.dispatchEvent(key);
    expect(keyPrevent).not.toHaveBeenCalled();
    stop();
  });
});
