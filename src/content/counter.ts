// The always-visible quota counter: a round button in the Shorts action rail
// (above Like), plus an optional pill in YouTube's top bar. Both open the same
// YouTube-style menu. YouTube re-renders its DOM constantly, so a cheap
// interval re-docks the counter (with moveBefore() where available, which
// keeps an open menu open) and falls back to a floating button when the
// action rail can't be found.

import { formatResetTime } from "@shared/date";
import { sendMessage } from "@shared/messages";
import type { TodaySummary } from "@shared/types";
import { createMenu, type Menu, type MenuEntry } from "./menu";
import { createRing, ensureStyles, formatDuration, svgIcon, updateRing } from "./yt-theme";

const RAIL_ID = "shortfence-rail";
const PILL_WRAP_ID = "shortfence-pill-wrap";

const LIKE_SELECTORS = ["like-button-view-model", "ytd-like-button-renderer", "#like-button"].join(",");
const ACTION_BAR_SELECTORS = ["reel-action-bar-view-model", "#actions"].join(",");

// Give YouTube a moment to render its action bar before falling back.
const FALLBACK_AFTER_MS = 2500;

const ICON_BLOCK =
  "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9A7.902 7.902 0 0 1 4 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1A7.902 7.902 0 0 1 20 12c0 4.42-3.58 8-8 8z";
const ICON_TOPBAR = "M3 4h18v4H3V4zm0 6h18v10H3V10zm2 2v6h14v-6H5z";
const ICON_SETTINGS =
  "M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm9.3 4.1-1.9-1.1c.1-.3.1-.7.1-1s0-.7-.1-1l1.9-1.1c.2-.1.3-.4.2-.6l-1.8-3.1c-.1-.2-.4-.3-.6-.2l-2.2.9c-.5-.4-1.1-.7-1.7-1l-.3-2.3c0-.2-.2-.4-.5-.4h-3.6c-.2 0-.4.2-.5.4l-.3 2.3c-.6.3-1.2.6-1.7 1l-2.2-.9c-.2-.1-.5 0-.6.2L2.4 8.8c-.1.2 0 .5.2.6l1.9 1.1c-.1.3-.1.7-.1 1s0 .7.1 1l-1.9 1.1c-.2.1-.3.4-.2.6l1.8 3.1c.1.2.4.3.6.2l2.2-.9c.5.4 1.1.7 1.7 1l.3 2.3c0 .2.2.4.5.4h3.6c.2 0 .4-.2.5-.4l.3-2.3c.6-.3 1.2-.6 1.7-1l2.2.9c.2.1.5 0 .6-.2l1.8-3.1c.1-.2 0-.5-.2-.6z";

type CounterState = Pick<
  TodaySummary,
  "count" | "limit" | "remaining" | "nextResetAt" | "disableFeedNavigation" | "showMastheadCounter"
> &
  Partial<Pick<TodaySummary, "recent" | "watchedSecondsToday">>;

let state: CounterState | null = null;
let onShorts = false;
let shortsSince = 0;
let timer: number | null = null;
let rail: { root: HTMLElement; menu: Menu } | null = null;
let pill: { root: HTMLElement; menu: Menu } | null = null;

export function startCounter(): void {
  if (timer !== null) return;
  timer = window.setInterval(tick, 700);
  tick();
}

export function setCounterState(next: CounterState): void {
  state = { ...state, ...next };
  render();
}

export function patchCounterState(next: Partial<CounterState>): void {
  if (!state) return;
  state = { ...state, ...next };
  render();
}

export function setOnShorts(value: boolean): void {
  if (value && !onShorts) shortsSince = Date.now();
  onShorts = value;
  if (!value) {
    rail?.menu.popover.hidePopover?.();
    rail?.root.remove();
  }
  tick();
}

/** Inserts or moves a node, preserving top-layer state where supported. */
function place(parent: Element, node: Element, before: Element | null): void {
  const p = parent as Element & { moveBefore?: (n: Node, ref: Node | null) => void };
  if (node.isConnected && typeof p.moveBefore === "function") {
    try {
      p.moveBefore(node, before);
      return;
    } catch {
      // Falls through (e.g. moving across documents).
    }
  }
  parent.insertBefore(node, before);
}

function tick(): void {
  if (!state) return;
  ensureStyles();
  mountRail();
  mountPill();
}

function render(): void {
  tick();
  if (rail) paintRail(rail.root);
  if (pill) paintPill(pill.root);
  rail?.menu.refresh();
  pill?.menu.refresh();
}

// ---------- action rail ----------

function visibleHeight(el: Element): number {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return 0;
  return Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
}

function findLikeAnchor(): { bar: Element; before: Element | null } | null {
  const scope = document.querySelector("ytd-reel-video-renderer[is-active]") ?? document;
  let best: Element | null = null;
  let bestVisible = 0;
  for (const like of scope.querySelectorAll(LIKE_SELECTORS)) {
    const v = visibleHeight(like);
    if (v > bestVisible) {
      best = like;
      bestVisible = v;
    }
  }
  if (!best) return null;
  const bar = best.closest(ACTION_BAR_SELECTORS);
  if (!bar) return null;
  let before: Element = best;
  while (before.parentElement && before.parentElement !== bar) before = before.parentElement;
  return { bar, before: before.parentElement === bar ? before : bar.firstElementChild };
}

function mountRail(): void {
  if (!onShorts) return;
  const anchor = findLikeAnchor();
  if (anchor) {
    rail ??= buildRail();
    const root = rail.root;
    root.classList.remove("sf-floating");
    const alreadyThere = root.parentElement === anchor.bar && root.nextElementSibling === anchor.before;
    if (!alreadyThere) place(anchor.bar, root, anchor.before);
    return;
  }
  if (rail?.root.isConnected && !rail.root.classList.contains("sf-floating") && visibleHeight(rail.root) > 0) {
    return;
  }
  if (Date.now() - shortsSince < FALLBACK_AFTER_MS) return;
  rail ??= buildRail();
  rail.root.classList.add("sf-floating");
  if (rail.root.parentElement !== document.documentElement) {
    place(document.documentElement, rail.root, null);
  }
}

function buildRail(): { root: HTMLElement; menu: Menu } {
  const root = document.createElement("div");
  root.id = RAIL_ID;
  root.className = "sf-yt";
  const btn = document.createElement("button");
  btn.className = "sf-rail-btn";
  btn.append(createRing({ decorative: true }));
  const label = document.createElement("span");
  label.className = "sf-rail-label";
  label.setAttribute("aria-hidden", "true");
  const menu = createMenu({
    id: "shortfence-rail-menu",
    trigger: btn,
    className: "sf-menu-rail",
    placement: "inline-start",
    build: menuEntries,
    onOpen: fetchFullSummary,
  });
  // Popover immediately after its trigger.
  root.append(btn, menu.popover, label);
  // Keep YouTube's Shorts player from treating presses here as its own.
  for (const type of ["mousedown", "pointerdown", "dblclick", "wheel"]) {
    root.addEventListener(type, (event) => event.stopPropagation());
  }
  paintRail(root);
  return { root, menu };
}

function paintRail(root: HTMLElement): void {
  if (!state) return;
  const ring = root.querySelector<HTMLElement>(".sf-ring");
  if (ring) updateRing(ring, state.count, state.limit);
  const label = root.querySelector(".sf-rail-label");
  if (label) label.textContent = state.remaining <= 0 ? "Done" : `${state.remaining} left`;
  root
    .querySelector(".sf-rail-btn")
    ?.setAttribute(
      "aria-label",
      `ShortFence: ${state.count} of ${state.limit} Shorts watched today, ${state.remaining} left`,
    );
}

// ---------- masthead pill ----------

function mountPill(): void {
  if (!state?.showMastheadCounter) {
    pill?.menu.popover.hidePopover?.();
    pill?.root.remove();
    return;
  }
  const end = document.querySelector("ytd-masthead #end");
  if (!end) return;
  pill ??= buildPill();
  if (pill.root.parentElement === end) return;
  const buttons = end.querySelector(":scope > #buttons");
  place(end, pill.root, buttons ?? end.firstElementChild);
}

function buildPill(): { root: HTMLElement; menu: Menu } {
  const root = document.createElement("span");
  root.id = PILL_WRAP_ID;
  root.className = "sf-yt";
  const btn = document.createElement("button");
  btn.id = "shortfence-pill";
  const label = document.createElement("span");
  label.className = "sf-pill-label";
  label.setAttribute("aria-hidden", "true");
  btn.append(createRing({ decorative: true }), label);
  const menu = createMenu({
    id: "shortfence-pill-menu",
    trigger: btn,
    className: "sf-menu-pill",
    placement: "block-end",
    build: menuEntries,
    onOpen: fetchFullSummary,
  });
  root.append(btn, menu.popover);
  paintPill(root);
  return { root, menu };
}

function paintPill(root: HTMLElement): void {
  if (!state) return;
  const ring = root.querySelector<HTMLElement>(".sf-ring");
  if (ring) updateRing(ring, state.count, state.limit, { showNumber: false });
  const label = root.querySelector(".sf-pill-label");
  if (label) label.textContent = `${state.count} / ${state.limit}`;
  root
    .querySelector("#shortfence-pill")
    ?.setAttribute("aria-label", `ShortFence: ${state.count} of ${state.limit} Shorts today`);
}

// ---------- menu contents ----------

function menuHeader(s: CounterState): HTMLElement {
  const head = document.createElement("div");
  head.className = "sf-m-head";
  const ring = createRing();
  updateRing(ring, s.count, s.limit);
  const text = document.createElement("div");
  const title = document.createElement("div");
  title.className = "sf-m-title";
  title.textContent =
    s.remaining <= 0 ? "No Shorts left today" : s.remaining === 1 ? "1 Short left" : `${s.remaining} Shorts left`;
  const sub = document.createElement("div");
  sub.className = "sf-m-sub";
  const watched = s.watchedSecondsToday ? ` · ${formatDuration(s.watchedSecondsToday)} watched` : "";
  sub.textContent = `Resets ${formatResetTime(s.nextResetAt)}${watched}`;
  text.append(title, sub);
  head.append(ring, text);
  return head;
}

function fetchFullSummary(): void {
  void sendMessage({ type: "GET_TODAY_SUMMARY" })
    .then((summary) => setCounterState(summary))
    .catch(() => undefined);
}

function menuEntries(): MenuEntry[] {
  if (!state) return [];
  const s = state;
  const recent = s.recent ?? [];
  const todayItems: MenuEntry[] = recent.map((view) => ({
    kind: "link",
    href: view.url,
    text: view.title ?? `Short ${view.videoId}`,
    meta: view.channelName ?? undefined,
  }));
  return [
    { kind: "header", node: menuHeader(s) },
    { kind: "separator" },
    { kind: "heading", text: "Today" },
    todayItems.length
      ? { kind: "group", label: "Shorts watched today", items: todayItems }
      : { kind: "note", text: "Nothing counted yet." },
    { kind: "separator" },
    {
      kind: "check",
      text: "Block scrolling between Shorts",
      icon: svgIcon(ICON_BLOCK),
      checked: s.disableFeedNavigation,
      onChange: (v) => {
        state = state ? { ...state, disableFeedNavigation: v } : state;
        void sendMessage({ type: "UPDATE_SETTINGS", settings: { disableFeedNavigation: v } });
      },
    },
    {
      kind: "check",
      text: "Counter in top bar",
      icon: svgIcon(ICON_TOPBAR),
      checked: s.showMastheadCounter,
      onChange: (v) => {
        state = state ? { ...state, showMastheadCounter: v } : state;
        void sendMessage({ type: "UPDATE_SETTINGS", settings: { showMastheadCounter: v } });
      },
    },
    {
      kind: "link",
      href: browser.runtime.getURL("options.html"),
      text: "Settings & history",
      icon: svgIcon(ICON_SETTINGS),
      newTab: true,
    },
  ];
}
