import { formatResetTime } from "@shared/date";
import { createRing, ensureStyles, formatDuration, updateRing } from "./yt-theme";

const LIVE_ID = "shortfence-announcer";
const BLOCK_ID = "shortfence-overlay-root";

// ---------- count announcement ----------

/**
 * The visible feedback for a counted Short is the counter's own animation
 * (see counter.ts); this only makes sure screen readers hear it too.
 */
function liveRegion(): HTMLElement {
  let live = document.getElementById(LIVE_ID);
  if (live) return live;
  live = document.createElement("div");
  live.id = LIVE_ID;
  live.className = "sf-yt sf-visually-hidden";
  live.setAttribute("aria-live", "polite");
  document.documentElement.append(live);
  return live;
}

export function announceCount(input: { count: number; limit: number; remaining: number }): void {
  ensureStyles();
  const message =
    input.remaining <= 0
      ? `Short counted. That was your last one today, ${input.count} of ${input.limit}.`
      : `Short counted. ${input.remaining} left today.`;
  const doc = document as Document & { ariaNotify?: (message: string) => void };
  if (typeof doc.ariaNotify === "function") {
    doc.ariaNotify(message);
    return;
  }
  liveRegion().textContent = message;
}

// ---------- limit reached ----------

export type BlockOverlayModel = {
  count: number;
  limit: number;
  nextResetAt: string;
  reason?: "limit" | "error";
  watchedSeconds?: number;
};

function blockDialog(): HTMLDialogElement | null {
  return document.getElementById(BLOCK_ID) as HTMLDialogElement | null;
}

export function hideBlockOverlay(): void {
  const dialog = blockDialog();
  if (!dialog) return;
  dialog.dataset.released = "";
  if (dialog.open) {
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }
  dialog.remove();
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

function openModal(dialog: HTMLDialogElement): void {
  if (dialog.open) return;
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

/**
 * Full-screen modal <dialog>: the browser makes YouTube inert, contains focus,
 * and keeps it in the top layer. It can't be dismissed: Esc is cancelled and,
 * if a close request gets through anyway, it reopens until we release it.
 */
export function showBlockOverlay(model: BlockOverlayModel): void {
  hideBlockOverlay();
  ensureStyles();

  const dialog = document.createElement("dialog");
  dialog.id = BLOCK_ID;
  dialog.className = "sf-yt";
  dialog.setAttribute("aria-labelledby", "shortfence-overlay-title");
  dialog.setAttribute("closedby", "none");

  const isError = model.reason === "error";
  const panel = document.createElement("div");
  panel.className = "sf-empty";

  const ring = createRing({ decorative: true });
  updateRing(ring, isError ? 0 : model.count, isError ? 1 : model.limit);
  if (isError) ring.querySelector(".sf-num")?.replaceChildren("!");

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
  primary.autofocus = true;
  const home = pill("Back to Home", "secondary", () => location.assign("https://www.youtube.com/"));
  actions.append(primary, home);

  panel.append(ring, title, body, watch, actions);
  dialog.append(panel);

  dialog.addEventListener("cancel", (event) => event.preventDefault());
  dialog.addEventListener("close", () => {
    if (dialog.isConnected && !("released" in dialog.dataset)) openModal(dialog);
  });
  // YouTube listens for shortcuts on document; keep keys inside the dialog.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());

  document.documentElement.append(dialog);
  openModal(dialog);
  if (model.watchedSeconds) setBlockOverlayWatchTime(model.watchedSeconds);
}

export function isBlockOverlayVisible(): boolean {
  return Boolean(blockDialog());
}
