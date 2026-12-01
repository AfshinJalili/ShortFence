// The always-visible quota counter: a round button in the Shorts action rail
// (above Like), plus an optional pill in YouTube's top bar. Both open a small
// YouTube-style menu. YouTube re-renders its DOM constantly, so a cheap
// interval re-mounts the counter whenever it gets detached, and falls back to
// a floating button when the action rail can't be found.

import { formatResetTime } from "@shared/date";
import { sendMessage } from "@shared/messages";
import type { TodaySummary } from "@shared/types";
import { createRing, ensureStyles, formatDuration, svgIcon, updateRing } from "./yt-theme";

const RAIL_ID = "shortfence-rail";
const PILL_ID = "shortfence-pill";
const MENU_ID = "shortfence-menu";

const LIKE_SELECTORS = [
  "like-button-view-model",
  "ytd-like-button-renderer",
  "#like-button",
].join(",");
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
  if (!value) document.getElementById(RAIL_ID)?.remove();
  tick();
}

/** True when the counter is docked in YouTube's own Shorts action rail. */
export function isRailDocked(): boolean {
  const rail = document.getElementById(RAIL_ID);
  return Boolean(rail && rail.isConnected && !rail.classList.contains("sf-floating"));
}

function tick(): void {
  if (!state) return;
  ensureStyles();
  mountRail();
  mountPill();
}

function render(): void {
  tick();
  const rail = document.getElementById(RAIL_ID);
  if (rail) paintRail(rail);
  const pill = document.getElementById(PILL_ID);
  if (pill) paintPill(pill);
  const menu = document.getElementById(MENU_ID);
  if (menu && state) fillMenu(menu);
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
  let rail = document.getElementById(RAIL_ID);
  const anchor = findLikeAnchor();
  if (anchor) {
    if (!rail) rail = buildRail();
    rail.classList.remove("sf-floating");
    const alreadyThere = rail.parentElement === anchor.bar && rail.nextElementSibling === anchor.before;
    if (!alreadyThere) anchor.bar.insertBefore(rail, anchor.before);
    return;
  }
  if (rail?.isConnected && !rail.classList.contains("sf-floating") && visibleHeight(rail) > 0) {
    return;
  }
  if (Date.now() - shortsSince < FALLBACK_AFTER_MS) return;
  if (!rail) rail = buildRail();
  rail.classList.add("sf-floating");
  if (rail.parentElement !== document.documentElement) document.documentElement.append(rail);
}

function buildRail(): HTMLElement {
  const rail = document.createElement("div");
  rail.id = RAIL_ID;
  rail.className = "sf-yt";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sf-rail-btn";
  btn.append(createRing());
  const label = document.createElement("span");
  label.className = "sf-rail-label";
  rail.append(btn, label);
  btn.addEventListener("click", (event) => {
    event.stopPropagation();
    event.preventDefault();
    toggleMenu(btn, "left");
  });
  // Keep YouTube's Shorts player from treating clicks/keys here as its own.
  for (const type of ["mousedown", "pointerdown", "keydown", "dblclick"]) {
    rail.addEventListener(type, (event) => event.stopPropagation());
  }
  paintRail(rail);
  return rail;
}

function paintRail(rail: HTMLElement): void {
  if (!state) return;
  const ring = rail.querySelector<HTMLElement>(".sf-ring");
  if (ring) updateRing(ring, state.count, state.limit);
  const label = rail.querySelector(".sf-rail-label");
  if (label) label.textContent = state.remaining <= 0 ? "Done" : `${state.remaining} left`;
  rail
    .querySelector("button")
    ?.setAttribute(
      "aria-label",
      `ShortFence: ${state.count} of ${state.limit} Shorts watched today, ${state.remaining} left`,
    );
}

// ---------- masthead pill ----------

function mountPill(): void {
  const existing = document.getElementById(PILL_ID);
  if (!state?.showMastheadCounter) {
    existing?.remove();
    return;
  }
  const end = document.querySelector("ytd-masthead #end");
  if (!end) return;
  const buttons = end.querySelector(":scope > #buttons");
  if (existing && existing.parentElement === end) return;
  const pill = existing ?? buildPill();
  end.insertBefore(pill, buttons ?? end.firstChild);
}

function buildPill(): HTMLElement {
  const pill = document.createElement("button");
  pill.id = PILL_ID;
  pill.type = "button";
  pill.className = "sf-yt";
  const label = document.createElement("span");
  label.className = "sf-pill-label";
  pill.append(createRing(), label);
  pill.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleMenu(pill, "below");
  });
  paintPill(pill);
  return pill;
}

function paintPill(pill: HTMLElement): void {
  if (!state) return;
  const ring = pill.querySelector<HTMLElement>(".sf-ring");
  if (ring) updateRing(ring, state.count, state.limit, { showNumber: false });
  const label = pill.querySelector(".sf-pill-label");
  if (label) label.textContent = `${state.count} / ${state.limit}`;
  pill.setAttribute(
    "aria-label",
    `ShortFence: ${state.count} of ${state.limit} Shorts today`,
  );
  pill.title = `ShortFence · ${state.remaining} left today`;
}

// ---------- menu ----------

const ICON_BLOCK =
  "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9A7.902 7.902 0 0 1 4 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1A7.902 7.902 0 0 1 20 12c0 4.42-3.58 8-8 8z";
const ICON_TOPBAR =
  "M3 4h18v4H3V4zm0 6h18v10H3V10zm2 2v6h14v-6H5zm1-6.5v1h2v-1H6z";
const ICON_SETTINGS =
  "M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm9.3 4.1-1.9-1.1c.1-.3.1-.7.1-1s0-.7-.1-1l1.9-1.1c.2-.1.3-.4.2-.6l-1.8-3.1c-.1-.2-.4-.3-.6-.2l-2.2.9c-.5-.4-1.1-.7-1.7-1l-.3-2.3c0-.2-.2-.4-.5-.4h-3.6c-.2 0-.4.2-.5.4l-.3 2.3c-.6.3-1.2.6-1.7 1l-2.2-.9c-.2-.1-.5 0-.6.2L2.4 8.8c-.1.2 0 .5.2.6l1.9 1.1c-.1.3-.1.7-.1 1s0 .7.1 1l-1.9 1.1c-.2.1-.3.4-.2.6l1.8 3.1c.1.2.4.3.6.2l2.2-.9c.5.4 1.1.7 1.7 1l.3 2.3c0 .2.2.4.5.4h3.6c.2 0 .4-.2.5-.4l.3-2.3c.6-.3 1.2-.6 1.7-1l2.2.9c.2.1.5 0 .6-.2l1.8-3.1c.1-.2 0-.5-.2-.6z";

let menuAnchor: HTMLElement | null = null;

function closeMenu(): void {
  document.getElementById(MENU_ID)?.remove();
  menuAnchor = null;
  document.removeEventListener("pointerdown", onOutside, true);
  document.removeEventListener("keydown", onKey, true);
  window.removeEventListener("resize", closeMenu);
}

function onOutside(event: Event): void {
  const menu = document.getElementById(MENU_ID);
  const target = event.target as Node | null;
  if (!menu || !target) return;
  if (menu.contains(target) || menuAnchor?.contains(target)) return;
  closeMenu();
}

function onKey(event: KeyboardEvent): void {
  if (event.key === "Escape") {
    event.stopPropagation();
    closeMenu();
  }
}

function toggleMenu(anchor: HTMLElement, placement: "left" | "below"): void {
  if (document.getElementById(MENU_ID) && menuAnchor === anchor) {
    closeMenu();
    return;
  }
  closeMenu();
  if (!state) return;
  const menu = document.createElement("div");
  menu.id = MENU_ID;
  menu.className = "sf-yt";
  menu.setAttribute("role", "menu");
  for (const type of ["mousedown", "pointerdown", "keydown", "wheel", "click"]) {
    menu.addEventListener(type, (event) => event.stopPropagation());
  }
  fillMenu(menu);
  document.documentElement.append(menu);
  menuAnchor = anchor;
  positionMenu(menu, anchor, placement);
  document.addEventListener("pointerdown", onOutside, true);
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", closeMenu);
  // Fetch the full list (titles, watch time) only when the menu opens.
  void sendMessage({ type: "GET_TODAY_SUMMARY" })
    .then((summary) => setCounterState(summary))
    .catch(() => undefined);
}

function positionMenu(menu: HTMLElement, anchor: HTMLElement, placement: "left" | "below"): void {
  const a = anchor.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const pad = 8;
  let left: number;
  let top: number;
  if (placement === "left") {
    left = a.left - m.width - 12;
    top = a.top + a.height / 2 - m.height / 2;
    if (left < pad) left = Math.min(window.innerWidth - m.width - pad, a.right + 12);
  } else {
    left = a.right - m.width;
    top = a.bottom + 8;
  }
  left = Math.max(pad, Math.min(left, window.innerWidth - m.width - pad));
  top = Math.max(pad, Math.min(top, window.innerHeight - m.height - pad));
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
}

function menuItem(icon: string, text: string): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sf-m-item";
  btn.setAttribute("role", "menuitem");
  const span = document.createElement("span");
  span.className = "sf-m-text";
  span.textContent = text;
  btn.append(svgIcon(icon), span);
  return btn;
}

function switchItem(icon: string, text: string, checked: boolean, onChange: (v: boolean) => void): HTMLButtonElement {
  const btn = menuItem(icon, text);
  btn.setAttribute("role", "menuitemcheckbox");
  btn.setAttribute("aria-checked", String(checked));
  const sw = document.createElement("span");
  sw.className = "sf-switch";
  sw.setAttribute("aria-checked", String(checked));
  btn.append(sw);
  btn.addEventListener("click", () => onChange(!checked));
  return btn;
}

function fillMenu(menu: HTMLElement): void {
  if (!state) return;
  const s = state;
  menu.replaceChildren();

  const head = document.createElement("div");
  head.className = "sf-m-head";
  const ring = createRing();
  updateRing(ring, s.count, s.limit);
  const text = document.createElement("div");
  const title = document.createElement("div");
  title.className = "sf-m-title";
  title.textContent =
    s.remaining <= 0
      ? "No Shorts left today"
      : s.remaining === 1
        ? "1 Short left"
        : `${s.remaining} Shorts left`;
  const sub = document.createElement("div");
  sub.className = "sf-m-sub";
  const watched = s.watchedSecondsToday ? ` · ${formatDuration(s.watchedSecondsToday)} watched` : "";
  sub.textContent = `Resets ${formatResetTime(s.nextResetAt)}${watched}`;
  text.append(title, sub);
  head.append(ring, text);
  menu.append(head, document.createElement("hr"));

  const h = document.createElement("div");
  h.className = "sf-m-h";
  h.textContent = "Today";
  menu.append(h);
  const recent = s.recent ?? [];
  if (recent.length === 0) {
    const empty = document.createElement("div");
    empty.className = "sf-m-empty";
    empty.textContent = "Nothing counted yet.";
    menu.append(empty);
  }
  for (const view of recent) {
    const a = document.createElement("a");
    a.className = "sf-m-item";
    a.href = view.url;
    const t = document.createElement("span");
    t.className = "sf-m-text";
    t.textContent = view.title ?? view.videoId;
    const meta = document.createElement("span");
    meta.className = "sf-m-meta";
    meta.textContent = view.channelName ?? "";
    a.append(t, meta);
    menu.append(a);
  }
  menu.append(document.createElement("hr"));

  menu.append(
    switchItem(ICON_BLOCK, "Block scrolling between Shorts", s.disableFeedNavigation, (v) => {
      patchCounterState({ disableFeedNavigation: v });
      void sendMessage({ type: "UPDATE_SETTINGS", settings: { disableFeedNavigation: v } });
    }),
    switchItem(ICON_TOPBAR, "Counter in top bar", s.showMastheadCounter, (v) => {
      patchCounterState({ showMastheadCounter: v });
      void sendMessage({ type: "UPDATE_SETTINGS", settings: { showMastheadCounter: v } });
      if (!v && menuAnchor?.id === PILL_ID) closeMenu();
    }),
  );
  const settings = menuItem(ICON_SETTINGS, "Settings & history");
  settings.addEventListener("click", () => {
    window.open(browser.runtime.getURL("options.html"), "_blank", "noopener");
    closeMenu();
  });
  menu.append(settings);
}
