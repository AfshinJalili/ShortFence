import { formatResetTime } from "@shared/date";
import { createRing, ensureStyles, formatDuration, hidePopoverAnimated, updateRing } from "./yt-theme";

const REGION_ID = "shortfence-toasts";
const LIVE_ID = "shortfence-toasts-live";
const COUNT_ID = "shortfence-count-modal";
const BLOCK_ID = "shortfence-overlay-root";
const TOAST_MS = 4000;

// ---------- toast ----------

/** One persistent, named region that every toast is added to. */
function toastRegion(): HTMLElement {
  let region = document.getElementById(REGION_ID);
  if (region) return region;
  region = document.createElement("div");
  region.id = REGION_ID;
  region.className = "sf-yt";
  region.setAttribute("role", "region");
  region.setAttribute("aria-label", "ShortFence notifications");
  // Live-region fallback for browsers without ariaNotify().
  const live = document.createElement("div");
  live.id = LIVE_ID;
  live.className = "sf-visually-hidden";
  live.setAttribute("aria-live", "polite");
  region.append(live);
  document.documentElement.append(region);
  return region;
}

function announce(text: string): void {
  const doc = document as Document & { ariaNotify?: (message: string) => void };
  if (typeof doc.ariaNotify === "function") {
    doc.ariaNotify(text);
    return;
  }
  const live = document.getElementById(LIVE_ID);
  if (live) live.textContent = text;
}

export function hideCountModal(): void {
  const toast = document.getElementById(COUNT_ID);
  if (!toast) return;
  if (toast.matches(":popover-open")) toast.hidePopover();
  toast.remove();
}

/**
 * Bottom-left toast, like YouTube's "Saved to Watch later". Only shown when a
 * Short was just counted; the same numbers are always visible on the counter,
 * so a short auto-dismiss doesn't lose information.
 */
export function showCountModal(input: {
  count: number;
  limit: number;
  remaining: number;
  justCounted: boolean;
}): void {
  if (!input.justCounted) return;
  // Never surface a toast behind the limit dialog.
  if (isBlockOverlayVisible()) return;
  hideCountModal();
  ensureStyles();

  const toast = document.createElement("div");
  toast.id = COUNT_ID;
  toast.className = "sf-toast";
  toast.setAttribute("popover", "manual");
  // The Short that uses up the quota is still allowed: amber "last one", not red.
  if (input.remaining <= 0) toast.dataset.tone = "last";

  const ring = createRing({ decorative: true });
  updateRing(ring, input.count, input.limit, { showNumber: false });

  const text = document.createElement("span");
  text.className = "sf-toast-text";
  let message: string;
  if (input.remaining <= 0) {
    const b = document.createElement("b");
    b.textContent = "Last one. ";
    text.append(b, `This is Short ${input.count} of ${input.limit}.`);
    message = `Last one. This is Short ${input.count} of ${input.limit}.`;
  } else {
    message = `Short counted. ${input.remaining} left today.`;
    text.textContent = `Short counted · ${input.remaining} left today`;
  }

  const close = document.createElement("button");
  close.type = "button";
  close.setAttribute("aria-label", "Dismiss");
  close.setAttribute("commandfor", COUNT_ID);
  close.setAttribute("command", "hide-popover");
  close.textContent = "✕";

  toast.append(ring, text, close);
  toastRegion().append(toast);
  toast.showPopover();
  announce(message);

  // Auto-dismiss, but never while focus is inside the toast.
  let timer = 0;
  const schedule = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (toast.contains(document.activeElement)) return;
      void hidePopoverAnimated(toast).then(() => {
        if (!toast.matches(":popover-open")) toast.remove();
      });
    }, TOAST_MS);
  };
  toast.addEventListener("focusin", () => window.clearTimeout(timer));
  toast.addEventListener("focusout", schedule);
  toast.addEventListener("toggle", (event) => {
    if ((event as ToggleEvent).newState === "closed") {
      window.clearTimeout(timer);
      toast.remove();
    }
  });
  schedule();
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
  hideCountModal();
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
