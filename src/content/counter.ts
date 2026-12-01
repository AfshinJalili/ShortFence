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
import { iconSvg } from "@shared/icons";
import { createRing, ensureStyles, formatDuration, retrigger, setText, swapText, updateRing } from "./yt-theme";

const RAIL_ID = "shortfence-rail";
const PILL_WRAP_ID = "shortfence-pill-wrap";

const LIKE_SELECTORS = ["like-button-view-model", "ytd-like-button-renderer", "#like-button"].join(",");
const ACTION_BAR_SELECTORS = ["reel-action-bar-view-model", "#actions"].join(",");

// Give YouTube a moment to render its action bar before falling back.
const FALLBACK_AFTER_MS = 2500;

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
  const before = state?.count;
  state = { ...state, ...next };
  render(before !== undefined && state.count > before);
}

export function patchCounterState(next: Partial<CounterState>): void {
  if (!state) return;
  const before = state.count;
  state = { ...state, ...next };
  render(state.count > before);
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

/** `counted`: the count just went up, so both chips animate to the new number. */
function render(counted = false): void {
  tick();
  if (rail) paintRail(rail.root, counted);
  if (pill) paintPill(pill.root, counted);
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

function paintRail(root: HTMLElement, animate = false): void {
  if (!state) return;
  const ring = root.querySelector<HTMLElement>(".sf-ring");
  if (ring) updateRing(ring, state.count, state.limit, { animate });
  const label = root.querySelector<HTMLElement>(".sf-rail-label");
  const text = state.remaining <= 0 ? "Done" : `${state.remaining} left`;
  if (label) {
    if (animate) swapText(label, text);
    else setText(label, text);
  }
  const btn = root.querySelector(".sf-rail-btn");
  if (animate && btn) retrigger(btn, "sf-tick", "sf-pulse");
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

function paintPill(root: HTMLElement, animate = false): void {
  if (!state) return;
  const ring = root.querySelector<HTMLElement>(".sf-ring");
  if (ring) updateRing(ring, state.count, state.limit, { showNumber: false, animate });
  const label = root.querySelector<HTMLElement>(".sf-pill-label");
  if (label) {
    // The count gets its own element so only the number animates.
    let num = label.querySelector<HTMLElement>(".sf-pill-count");
    if (!num) {
      num = document.createElement("span");
      num.className = "sf-pill-count";
      label.replaceChildren(num, document.createElement("span"));
    }
    if (animate) swapText(num, String(state.count));
    else setText(num, String(state.count));
    (label.lastElementChild as HTMLElement).textContent = ` / ${state.limit}`;
  }
  const btn = root.querySelector("#shortfence-pill");
  if (animate && btn) retrigger(btn, "sf-tick", "sf-pulse");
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
      icon: iconSvg("scrolling", "sf-ico"),
      checked: s.disableFeedNavigation,
      onChange: (v) => {
        state = state ? { ...state, disableFeedNavigation: v } : state;
        void sendMessage({ type: "UPDATE_SETTINGS", settings: { disableFeedNavigation: v } });
      },
    },
    {
      kind: "check",
      text: "Counter in top bar",
      icon: iconSvg("topBar", "sf-ico"),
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
      icon: iconSvg("settings", "sf-ico"),
      newTab: true,
    },
  ];
}
