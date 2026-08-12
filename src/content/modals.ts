import { PRODUCT_NAME } from "@shared/brand";
import { formatResetTime } from "@shared/date";

const COUNT_ID = "shortfence-count-modal";
const BLOCK_ID = "shortfence-overlay-root";

function clearNode(id: string): void {
  document.getElementById(id)?.remove();
}

export function hideCountModal(): void {
  clearNode(COUNT_ID);
}

export function showCountModal(input: {
  count: number;
  limit: number;
  remaining: number;
  justCounted: boolean;
}): void {
  hideCountModal();
  const root = document.createElement("div");
  root.id = COUNT_ID;
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");

  const style = document.createElement("style");
  style.textContent = `
#${COUNT_ID} {
  position: fixed;
  left: 50%;
  bottom: 28px;
  transform: translateX(-50%);
  z-index: 2147483646;
  width: min(360px, calc(100vw - 24px));
  pointer-events: none;
  font: 14px/1.4 system-ui, sans-serif;
  color: CanvasText;
}
#${COUNT_ID} .sf-count-card {
  pointer-events: auto;
  border-radius: 14px;
  padding: 12px 14px;
  background: color-mix(in srgb, Canvas 94%, CanvasText 6%);
  border: 1px solid color-mix(in srgb, CanvasText 16%, transparent);
  box-shadow: 0 12px 36px color-mix(in srgb, CanvasText 22%, transparent);
}
#${COUNT_ID} .sf-count-title {
  margin: 0 0 4px;
  font-weight: 700;
  font-size: 0.95rem;
}
#${COUNT_ID} .sf-count-body {
  margin: 0;
  opacity: 0.9;
}
#${COUNT_ID} .sf-count-bar {
  margin-top: 10px;
  height: 6px;
  border-radius: 999px;
  background: color-mix(in srgb, CanvasText 12%, transparent);
  overflow: hidden;
}
#${COUNT_ID} .sf-count-fill {
  height: 100%;
  width: 0%;
  background: #1f6b4a;
}
`;

  const card = document.createElement("div");
  card.className = "sf-count-card";

  const title = document.createElement("p");
  title.className = "sf-count-title";
  title.textContent = input.justCounted
    ? `${PRODUCT_NAME}: Short counted`
    : PRODUCT_NAME;

  const body = document.createElement("p");
  body.className = "sf-count-body";
  body.textContent = `${input.count} / ${input.limit} today · ${input.remaining} left`;

  const bar = document.createElement("div");
  bar.className = "sf-count-bar";
  const fill = document.createElement("div");
  fill.className = "sf-count-fill";
  const pct =
    input.limit <= 0 ? 100 : Math.min(100, Math.round((input.count / input.limit) * 100));
  fill.style.width = `${pct}%`;
  bar.append(fill);

  card.append(title, body, bar);
  root.append(style, card);
  document.documentElement.append(root);
  window.setTimeout(() => {
    if (document.getElementById(COUNT_ID) === root) root.remove();
  }, 2600);
}

export type BlockOverlayModel = {
  count: number;
  limit: number;
  nextResetAt: string;
  reason?: "limit" | "error";
};

export function hideBlockOverlay(): void {
  clearNode(BLOCK_ID);
  document.documentElement.style.removeProperty("overflow");
  document.body?.style.removeProperty("overflow");
}

export function showBlockOverlay(model: BlockOverlayModel): void {
  hideBlockOverlay();
  hideCountModal();

  const root = document.createElement("div");
  root.id = BLOCK_ID;
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "shortfence-overlay-title");
  root.tabIndex = -1;

  const style = document.createElement("style");
  style.textContent = `
#${BLOCK_ID} {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: grid;
  place-items: center;
  padding: 24px;
  background: #0b1210;
  color: #e8f1eb;
  font: 16px/1.45 system-ui, sans-serif;
  overflow: auto;
}
#${BLOCK_ID} .sf-panel {
  width: min(440px, 100%);
  border: 1px solid rgba(255,255,255,0.14);
  border-radius: 18px;
  padding: 28px 24px;
  background: #152019;
}
#${BLOCK_ID} h1 {
  margin: 0 0 10px;
  font-size: 1.45rem;
}
#${BLOCK_ID} p { margin: 0 0 12px; opacity: 0.92; }
#${BLOCK_ID} .sf-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}
#${BLOCK_ID} button, #${BLOCK_ID} a.sf-btn {
  appearance: none;
  border: 1px solid rgba(255,255,255,0.2);
  background: rgba(255,255,255,0.06);
  color: inherit;
  border-radius: 10px;
  padding: 11px 14px;
  font: inherit;
  cursor: pointer;
  text-decoration: none;
}
#${BLOCK_ID} button.sf-primary {
  background: #2f9d6a;
  border-color: #2f9d6a;
  color: #04140c;
  font-weight: 700;
}
#${BLOCK_ID} button:focus-visible, #${BLOCK_ID} a.sf-btn:focus-visible {
  outline: 2px solid #3cb37a;
  outline-offset: 2px;
}
`;

  const panel = document.createElement("div");
  panel.className = "sf-panel";

  const isError = model.reason === "error";
  const title = document.createElement("h1");
  title.id = "shortfence-overlay-title";
  title.textContent = isError
    ? `${PRODUCT_NAME}: Shorts blocked temporarily`
    : `${PRODUCT_NAME}: daily Shorts limit reached`;

  const body = document.createElement("p");
  body.textContent = isError
    ? "ShortFence could not verify your quota. Shorts stay blocked until the extension can reconnect."
    : `You watched ${model.count} of ${model.limit} Shorts today. Further Shorts are blocked until the local reset.`;

  const reset = document.createElement("p");
  reset.textContent = isError
    ? "Reload this page or reopen YouTube after a moment."
    : `Resets at ${formatResetTime(model.nextResetAt)}.`;

  const actions = document.createElement("div");
  actions.className = "sf-actions";

  const home = document.createElement("button");
  home.type = "button";
  home.className = "sf-primary";
  home.textContent = "Go to YouTube home";
  home.addEventListener("click", () => {
    location.assign("https://www.youtube.com/");
  });

  const history = document.createElement("a");
  history.className = "sf-btn";
  history.href = browser.runtime.getURL("options.html");
  history.target = "_blank";
  history.rel = "noreferrer";
  history.textContent = "Open watch history";

  actions.append(home, history);
  panel.append(title, body, reset, actions);
  root.append(style, panel);
  document.documentElement.append(root);
  document.documentElement.style.overflow = "hidden";
  if (document.body) document.body.style.overflow = "hidden";
  home.focus();

  const blockEvent = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();
  };
  for (const type of ["wheel", "touchmove", "keydown"] as const) {
    root.addEventListener(
      type,
      (event) => {
        if (type === "keydown") {
          const keyEvent = event as KeyboardEvent;
          if (keyEvent.key === "Tab") {
            const focusables = [home, history];
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (!first || !last) return;
            if (keyEvent.shiftKey && document.activeElement === first) {
              keyEvent.preventDefault();
              last.focus();
            } else if (!keyEvent.shiftKey && document.activeElement === last) {
              keyEvent.preventDefault();
              first.focus();
            }
            return;
          }
          if (keyEvent.key === "Escape") return;
        }
        blockEvent(event);
      },
      { capture: true },
    );
  }
}

export function isBlockOverlayVisible(): boolean {
  return Boolean(document.getElementById(BLOCK_ID));
}
