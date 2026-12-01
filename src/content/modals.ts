import { formatResetTime } from "@shared/date";
import { createRing, ensureStyles, formatDuration, updateRing } from "./yt-theme";

const COUNT_ID = "shortfence-count-modal";
const BLOCK_ID = "shortfence-overlay-root";
const SNACK_MS = 3000;

function clearNode(id: string): void {
  document.getElementById(id)?.remove();
}

export function hideCountModal(): void {
  clearNode(COUNT_ID);
}

/**
 * YouTube-style snackbar in the bottom-left corner. Only shown when a Short
 * was just counted; the rail counter covers the rest of the time.
 */
export function showCountModal(input: {
  count: number;
  limit: number;
  remaining: number;
  justCounted: boolean;
}): void {
  if (!input.justCounted) return;
  hideCountModal();
  ensureStyles();

  const root = document.createElement("div");
  root.id = COUNT_ID;
  root.className = "sf-yt";
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");

  // The Short that uses up the quota is still allowed, so it gets the amber
  // "last one" treatment rather than the red "out" one.
  if (input.remaining <= 0) root.dataset.tone = "last";

  const ring = createRing();
  updateRing(ring, input.count, input.limit, { showNumber: false });

  const text = document.createElement("span");
  if (input.remaining <= 0) {
    const b = document.createElement("b");
    b.textContent = "Last one. ";
    text.append(b, `This is Short ${input.count} of ${input.limit}.`);
  } else {
    text.textContent = `Short counted · ${input.remaining} left today`;
  }

  root.append(ring, text);
  document.documentElement.append(root);
  window.setTimeout(() => {
    if (document.getElementById(COUNT_ID) === root) root.remove();
  }, SNACK_MS);
}

export type BlockOverlayModel = {
  count: number;
  limit: number;
  nextResetAt: string;
  reason?: "limit" | "error";
  watchedSeconds?: number;
};

export function hideBlockOverlay(): void {
  clearNode(BLOCK_ID);
  document.documentElement.style.removeProperty("overflow");
  document.body?.style.removeProperty("overflow");
}

export function setBlockOverlayWatchTime(seconds: number): void {
  const el = document.querySelector<HTMLElement>(`#${BLOCK_ID} .sf-watch-time`);
  if (!el || seconds <= 0) return;
  el.textContent = `You've watched ${formatDuration(seconds)} of Shorts today.`;
  el.hidden = false;
}

function pill(label: string, kind: "primary" | "secondary", onClick: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `sf-pill sf-${kind}`;
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

export function showBlockOverlay(model: BlockOverlayModel): void {
  hideBlockOverlay();
  hideCountModal();
  ensureStyles();

  const root = document.createElement("div");
  root.id = BLOCK_ID;
  root.className = "sf-yt";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "shortfence-overlay-title");
  root.tabIndex = -1;

  const isError = model.reason === "error";
  const panel = document.createElement("div");
  panel.className = "sf-empty";

  const icon = document.createElement("div");
  icon.className = "sf-empty-ico";
  const ring = createRing();
  updateRing(ring, isError ? 0 : model.count, isError ? 1 : model.limit);
  if (isError) ring.querySelector(".sf-num")?.replaceChildren("!");
  icon.append(ring);

  const title = document.createElement("h1");
  title.id = "shortfence-overlay-title";
  title.textContent = isError
    ? "Shorts are paused for a moment"
    : model.limit <= 0
      ? "Shorts are off today"
      : `That's your ${model.limit} for today`;

  const body = document.createElement("p");
  body.textContent = isError
    ? "ShortFence couldn't check your daily limit. Reload the page to try again."
    : `Shorts unlock again ${formatResetTime(model.nextResetAt)}.`;

  const watch = document.createElement("p");
  watch.className = "sf-watch-time";
  watch.hidden = true;

  const actions = document.createElement("div");
  actions.className = "sf-actions";
  const primary = isError
    ? pill("Reload", "primary", () => location.reload())
    : pill("Watch something longer", "primary", () =>
        location.assign("https://www.youtube.com/feed/subscriptions"),
      );
  const home = pill("Back to Home", "secondary", () =>
    location.assign("https://www.youtube.com/"),
  );
  actions.append(primary, home);

  panel.append(icon, title, body, watch, actions);
  root.append(panel);
  document.documentElement.append(root);
  document.documentElement.style.overflow = "hidden";
  if (document.body) document.body.style.overflow = "hidden";
  if (model.watchedSeconds) setBlockOverlayWatchTime(model.watchedSeconds);
  primary.focus();

  const focusables = [primary, home];
  for (const type of ["wheel", "touchmove", "keydown"] as const) {
    root.addEventListener(
      type,
      (event) => {
        if (type === "keydown") {
          const keyEvent = event as KeyboardEvent;
          if (keyEvent.key === "Tab") {
            const first = focusables[0]!;
            const last = focusables[focusables.length - 1]!;
            if (keyEvent.shiftKey && document.activeElement === first) {
              keyEvent.preventDefault();
              last.focus();
            } else if (!keyEvent.shiftKey && document.activeElement === last) {
              keyEvent.preventDefault();
              first.focus();
            }
            return;
          }
          if (keyEvent.key === "Enter" || keyEvent.key === " ") {
            event.stopPropagation();
            return;
          }
          if (keyEvent.key === "Escape") return;
        }
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true },
    );
  }
}

export function isBlockOverlayVisible(): boolean {
  return Boolean(document.getElementById(BLOCK_ID));
}
