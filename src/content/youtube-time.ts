// YouTube time inside youtube.com (terms in GLOSSARY.md):
// - reports in-front time to the background, which keeps the shared session clock;
// - the YouTube timer: a split pill in the top bar showing today's YouTube time
//   (timer half, with a hover card for this session) + "Take a break" half,
//   each opening its own menu;
// - the break screen: a modal <dialog> on every YouTube tab while a break runs,
//   with a one-step confirmation to end it early;
// - a "Break's over" toast when a break runs out.
// Break state reaches every tab through storage.onChanged.

import { sendMessage } from "@shared/messages";
import { iconSvg } from "@shared/icons";
import type { BreakLength, Settings, TimerStyle, YouTubeTimeView } from "@shared/types";
import {
  BREAK_LENGTHS,
  TICK_INTERVAL_MS,
  YT_TIME_STORAGE_KEY,
  breakLengthLabel,
  breakEndFor,
  buildYouTubeTimeView,
  formatBreakLeft,
  formatClock,
  formatMinutes,
  formatMinutesShort,
  formatStopwatch,
  liveSessionSeconds,
  normalizeYouTubeTime,
} from "@shared/youtube-time";
import { logError } from "@shared/logger";
import { createMenu, type Menu, type MenuEntry } from "./menu";
import { pauseAllVideos } from "./shield";
import { ensureStyles, retrigger } from "./yt-theme";

const WRAP_ID = "shortfence-timer-wrap";
const BREAK_ID = "shortfence-break-root";
const CONFIRM_ID = "shortfence-break-confirm";
const TOAST_ID = "shortfence-toast";
const TOAST_MS = 8000;

type TimerSettings = Pick<Settings, "showYouTubeTimer" | "breakSuggestMinutes" | "timerStyle">;

let settings: TimerSettings = { showYouTubeTimer: true, breakSuggestMinutes: 30, timerStyle: "ring" };
let view: YouTubeTimeView | null = null;
/** When this tab last came to the front (null while it isn't). */
let activeSince: number | null = null;
let loop: number | null = null;
let pill: {
  root: HTMLElement;
  wrap: HTMLElement;
  timerBtn: HTMLButtonElement;
  cupBtn: HTMLButtonElement;
  indicator: HTMLElement;
  label: HTMLElement;
  card: HTMLElement;
  timerMenu: Menu;
  breakMenu: Menu;
} | null = null;
let shownLabel = "";
let shownMinute = -1;
let shownStyle: TimerStyle | null = null;
let cardTimer: number | null = null;
/** The end time of the break screen currently up, if any. */
let shownBreakUntil: number | null = null;
let toastTimer: number | null = null;

export function startYouTubeTime(): void {
  if (loop !== null) return;
  loop = window.setInterval(step, 1000);
  for (const type of ["focus", "blur"]) window.addEventListener(type, () => step());
  document.addEventListener("visibilitychange", () => step());
  window.addEventListener("pagehide", () => flush(Date.now(), false));
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !(YT_TIME_STORAGE_KEY in changes)) return;
    const raw = changes[YT_TIME_STORAGE_KEY]?.newValue;
    applyView(buildYouTubeTimeView(normalizeYouTubeTime(raw), Date.now()));
  });
  void sendMessage({ type: "GET_YT_TIME" })
    .then(applyView)
    .catch((error) => logError("youtube time load failed", error));
  step();
}

export function setYouTubeTimeSettings(next: Settings): void {
  settings = {
    showYouTubeTimer: next.showYouTubeTimer,
    breakSuggestMinutes: next.breakSuggestMinutes,
    timerStyle: next.timerStyle,
  };
  shownLabel = "";
  step();
}

export function isOnBreak(): boolean {
  return Boolean(view?.onBreak && view.breakUntil !== null && Date.now() < view.breakUntil);
}

/** Keeps the break screen above the Shorts limit screen when both apply. */
export function raiseBreakScreen(): void {
  const dialog = document.getElementById(BREAK_ID) as HTMLDialogElement | null;
  if (!dialog?.open) return;
  // Re-opening puts it back on top of the top layer.
  dialog.close();
  dialog.showModal();
}

// ---------- the clock ----------

function isActive(): boolean {
  return document.visibilityState === "visible" && document.hasFocus() && !isOnBreak();
}

function step(): void {
  const now = Date.now();
  if (isActive()) {
    if (activeSince === null) activeSince = now;
    else if (now - activeSince >= TICK_INTERVAL_MS) flush(now, true);
  } else if (activeSince !== null) {
    flush(now, false);
  }
  // A break that ran out on its own.
  if (view?.onBreak && view.breakUntil !== null && now >= view.breakUntil) {
    view = { ...view, onBreak: false, breakUntil: null, breakStartedAt: null, breakKind: null };
  }
  syncBreak(now);
  paintPill(now);
}

/** Reports the in-front time since `activeSince`. */
function flush(now: number, stillActive: boolean): void {
  if (activeSince === null) return;
  const elapsedMs = now - activeSince;
  activeSince = stillActive ? now : null;
  if (elapsedMs <= 0) return;
  // Count the reported time as stored right away, so the timer doesn't dip
  // while the report is in flight.
  if (view) {
    view = {
      ...view,
      sessionSeconds: liveSessionSeconds(view, now, now - elapsedMs),
      sessionLastActiveAt: now,
      todaySeconds: view.todaySeconds + elapsedMs / 1000,
    };
  }
  void sendMessage({ type: "YT_TIME_TICK", elapsedMs })
    .then(applyView)
    .catch(() => undefined);
}

function applyView(next: YouTubeTimeView): void {
  view = next;
  if (next.onBreak) activeSince = null;
  step();
}

function sessionSecondsNow(now = Date.now()): number {
  return liveSessionSeconds(view, now, activeSince);
}

function todaySecondsNow(now = Date.now()): number {
  return (view?.todaySeconds ?? 0) + (activeSince !== null ? (now - activeSince) / 1000 : 0);
}

// ---------- YouTube timer pill ----------
// The pill shows today's YouTube time, live; hovering shows this session and
// clicking opens the menu. "Take a break" grows from the session length.

function mountPill(): void {
  if (!settings.showYouTubeTimer) {
    if (pill) {
      pill.timerMenu.popover.hidePopover?.();
      pill.breakMenu.popover.hidePopover?.();
      hideCard();
      pill.wrap.remove();
    }
    return;
  }
  const end = document.querySelector("ytd-masthead #end");
  if (!end) return;
  pill ??= buildPill();
  const before =
    end.querySelector(":scope > #shortfence-pill-wrap") ?? end.querySelector(":scope > #buttons") ?? end.firstElementChild;
  if (pill.wrap.parentElement === end && pill.wrap.nextElementSibling === before) return;
  const p = end as Element & { moveBefore?: (n: Node, ref: Node | null) => void };
  if (pill.wrap.isConnected && pill.wrap.parentElement === end && typeof p.moveBefore === "function") {
    try {
      p.moveBefore(pill.wrap, before);
      return;
    } catch {
      // fall through
    }
  }
  end.insertBefore(pill.wrap, before);
}

function buildPill(): NonNullable<typeof pill> {
  ensureStyles();
  const wrap = document.createElement("span");
  wrap.id = WRAP_ID;
  wrap.className = "sf-yt";
  const root = document.createElement("span");
  root.className = "sf-tpill";

  const timerBtn = document.createElement("button");
  timerBtn.id = "shortfence-timer";
  timerBtn.className = "sf-t-half";
  const indicator = document.createElement("span");
  indicator.className = "sf-ind";
  indicator.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "sf-t-label";
  label.setAttribute("aria-hidden", "true");
  timerBtn.append(indicator, label);

  const cupBtn = document.createElement("button");
  cupBtn.id = "shortfence-break-btn";
  cupBtn.className = "sf-c-half";
  cupBtn.setAttribute("aria-label", "Take a break");
  cupBtn.dataset.tip = "Take a break";
  const cupLabel = document.createElement("span");
  cupLabel.className = "sf-c-label";
  cupLabel.setAttribute("aria-hidden", "true");
  cupLabel.textContent = "Take a break";
  cupBtn.append(iconSvg("coffee", "sf-ico"), cupLabel);

  const timerMenu = createMenu({
    id: "shortfence-timer-menu",
    trigger: timerBtn,
    className: "sf-menu-pill",
    placement: "block-end",
    build: timerMenuEntries,
    onOpen: hideCard,
  });
  const breakMenu = createMenu({
    id: "shortfence-break-menu",
    trigger: cupBtn,
    className: "sf-menu-pill",
    placement: "block-end",
    build: breakMenuEntries,
  });

  // Hover card: this session at a glance. Decorative for screen readers,
  // since the button's own label already says the same.
  const card = document.createElement("div");
  card.id = "shortfence-timer-card";
  card.className = "sf-yt sf-tcard";
  card.setAttribute("popover", "manual");
  card.setAttribute("aria-hidden", "true");
  timerBtn.addEventListener("pointerenter", scheduleCard);
  timerBtn.addEventListener("pointerleave", hideCard);
  timerBtn.addEventListener("focus", () => {
    if (timerBtn.matches(":focus-visible")) scheduleCard();
  });
  timerBtn.addEventListener("blur", hideCard);
  timerBtn.addEventListener("pointerdown", hideCard);

  root.append(timerBtn, timerMenu.popover, cupBtn, breakMenu.popover);
  wrap.append(root, card);
  return { root, wrap, timerBtn, cupBtn, indicator, label, card, timerMenu, breakMenu };
}

function buildIndicator(el: HTMLElement, style: TimerStyle): void {
  el.dataset.style = style;
  switch (style) {
    case "ring":
      el.replaceChildren(document.createElement("i"));
      break;
    case "heartbeat":
      el.replaceChildren(document.createElement("i"));
      break;
    case "seconds":
      el.replaceChildren(iconSvg("timer", "sf-ico"));
      break;
    case "pulse": {
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 72 20");
      const path = document.createElementNS(ns, "path");
      // Two identical 36px beats, so scrolling by one beat loops seamlessly.
      path.setAttribute("d", "M0 10h12l3-6 3 12 3-9 2 3h25l3-6 3 12 3-9 2 3h13");
      svg.append(path);
      el.replaceChildren(svg);
      break;
    }
  }
}

function paintPill(now: number): void {
  mountPill();
  if (!pill || !settings.showYouTubeTimer) return;
  const today = todaySecondsNow(now);
  const session = sessionSecondsNow(now);
  const running = activeSince !== null;
  const style = settings.timerStyle;

  if (style !== shownStyle) {
    shownStyle = style;
    shownLabel = "";
    buildIndicator(pill.indicator, style);
  }
  pill.root.classList.toggle("sf-away", !running);
  const threshold = settings.breakSuggestMinutes;
  pill.root.classList.toggle("sf-grown", threshold > 0 && session >= threshold * 60);

  // Live part: ring sweep, heartbeat, seconds.
  pill.indicator.style.setProperty("--sf-p", String((Math.floor(today) % 60) / 60));
  const minute = Math.floor(today / 60);
  if (running && style === "heartbeat") retrigger(pill.indicator, "sf-beat", "sf-thump");
  // The ring gives one soft beat as each new minute begins.
  if (running && style === "ring" && shownMinute >= 0 && minute > shownMinute) {
    retrigger(pill.indicator, "sf-beat", "sf-minute");
  }
  shownMinute = minute;

  let text: string;
  if (style === "seconds") {
    const { main, seconds } = formatStopwatch(today);
    text = `${main}${seconds}`;
    if (text !== shownLabel) {
      const sec = document.createElement("span");
      sec.className = "sf-sec";
      sec.textContent = seconds;
      pill.label.replaceChildren(main, sec);
    }
  } else {
    text = formatMinutes(today);
    if (text !== shownLabel) pill.label.textContent = text;
  }
  if (text !== shownLabel) {
    const minuteChanged = formatMinutes(today) !== pill.timerBtn.dataset.minutes;
    shownLabel = text;
    if (minuteChanged) {
      pill.timerBtn.dataset.minutes = formatMinutes(today);
      pill.timerBtn.setAttribute(
        "aria-label",
        `Today on YouTube: ${formatMinutes(today)}. This session: ${formatMinutes(session)}.`,
      );
      pill.timerMenu.refresh();
    }
  }

  // Keep the open card and menu ring live.
  if (pill.card.matches(":popover-open")) paintCard(now);
  const menuRing = pill.timerMenu.isOpen()
    ? pill.timerMenu.popover.querySelector<HTMLElement>(".sf-m-ring")
    : null;
  if (menuRing) {
    menuRing.style.setProperty("--sf-p", String((Math.floor(session) % 60) / 60));
    const b = menuRing.querySelector("b");
    const t = formatMinutesShort(session);
    if (b && b.textContent !== t) b.textContent = t;
  }
}

function scheduleCard(): void {
  if (!pill || pill.timerMenu.isOpen()) return;
  if (cardTimer !== null) window.clearTimeout(cardTimer);
  cardTimer = window.setTimeout(showCard, 300);
}

function showCard(): void {
  cardTimer = null;
  if (!pill || pill.timerMenu.isOpen() || !pill.card.isConnected) return;
  paintCard(Date.now());
  if (!pill.card.matches(":popover-open")) pill.card.showPopover?.();
  const r = pill.timerBtn.getBoundingClientRect();
  const w = pill.card.offsetWidth;
  const left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
  pill.card.style.left = `${Math.round(left)}px`;
  pill.card.style.top = `${Math.round(r.bottom + 8)}px`;
}

function hideCard(): void {
  if (cardTimer !== null) {
    window.clearTimeout(cardTimer);
    cardTimer = null;
  }
  if (pill?.card.matches(":popover-open")) pill.card.hidePopover();
}

function paintCard(now: number): void {
  if (!pill) return;
  const session = sessionSecondsNow(now);
  const started = view?.sessionStartedAt;
  const lines: Array<[string, string]> = [
    ["sf-tc-k", "This session"],
    ["sf-tc-v", formatMinutes(session)],
    [
      "sf-tc-s",
      activeSince === null
        ? "Paused while YouTube isn't the window you're using"
        : started && session >= 60
          ? `Started ${formatClock(started)}`
          : "Just started",
    ],
  ];
  const sessions = Math.max(1, view?.sessionsToday ?? 1);
  const foot = `${formatMinutes(todaySecondsNow(now))} · ${sessions} ${sessions === 1 ? "session" : "sessions"}`;
  if (pill.card.dataset.key === lines.map((l) => l[1]).join("|") + foot) return;
  pill.card.dataset.key = lines.map((l) => l[1]).join("|") + foot;
  const nodes = lines.map(([cls, text]) => {
    const d = document.createElement("div");
    d.className = cls;
    d.textContent = text;
    return d;
  });
  const row = document.createElement("div");
  row.className = "sf-tc-row";
  const a = document.createElement("span");
  a.textContent = "Today";
  const b = document.createElement("span");
  b.textContent = foot;
  row.append(a, b);
  pill.card.replaceChildren(...nodes, row);
}

function menuHead(sessionSeconds: number, sub: string): HTMLElement {
  const head = document.createElement("div");
  head.className = "sf-m-head";
  const ring = document.createElement("span");
  ring.className = "sf-m-ring";
  ring.style.setProperty("--sf-p", String((Math.floor(sessionSeconds) % 60) / 60));
  const num = document.createElement("b");
  num.textContent = formatMinutesShort(sessionSeconds);
  ring.append(num);
  const text = document.createElement("div");
  const t = document.createElement("div");
  t.className = "sf-m-title";
  t.textContent = `${formatMinutes(sessionSeconds)} this session`;
  const s = document.createElement("div");
  s.className = "sf-m-sub";
  s.textContent = sub;
  text.append(t, s);
  head.append(ring, text);
  return head;
}

function statRow(label: string, value: string): HTMLElement {
  const row = document.createElement("div");
  row.className = "sf-m-stat";
  const a = document.createElement("span");
  a.textContent = label;
  const b = document.createElement("span");
  b.textContent = value;
  row.append(a, b);
  return row;
}

function timerMenuEntries(): MenuEntry[] {
  const now = Date.now();
  const seconds = sessionSecondsNow(now);
  const started = view?.sessionStartedAt;
  const head = menuHead(
    seconds,
    started && seconds >= 60
      ? `Started ${formatClock(started)} · counts only while YouTube is in front`
      : "Counts only while YouTube is in front",
  );
  const stats = document.createElement("div");
  stats.append(
    document.createElement("hr"),
    statRow("Today on YouTube", formatMinutes(todaySecondsNow(now))),
    statRow("Sessions today", String(Math.max(1, view?.sessionsToday ?? 1))),
  );
  const note = document.createElement("div");
  note.className = "sf-m-empty";
  note.textContent = "A session ends after 10 minutes away from YouTube.";
  stats.append(note);
  return [
    { kind: "header", node: head },
    { kind: "header", node: stats },
    { kind: "separator" },
    {
      kind: "command",
      text: "Take a break…",
      icon: iconSvg("coffee", "sf-ico"),
      run: () => window.setTimeout(() => pill?.cupBtn.click(), 0),
    },
    {
      kind: "check",
      text: "Timer in top bar",
      icon: iconSvg("topBar", "sf-ico"),
      checked: settings.showYouTubeTimer,
      onChange: (v) => {
        void sendMessage({ type: "UPDATE_SETTINGS", settings: { showYouTubeTimer: v } });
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

function breakMenuEntries(): MenuEntry[] {
  const now = Date.now();
  const head = document.createElement("div");
  head.className = "sf-m-intro";
  const t = document.createElement("div");
  t.className = "sf-m-title";
  t.textContent = "Take a break";
  const s = document.createElement("div");
  s.className = "sf-m-sub";
  s.textContent = "YouTube pauses in every tab. You can end it early.";
  head.append(t, s);
  return [
    { kind: "header", node: head },
    ...BREAK_LENGTHS.map(
      (length): MenuEntry => ({
        kind: "command",
        text: breakLengthLabel(length),
        meta: `until ${formatClock(breakEndFor(length, now))}`,
        icon: iconSvg(length === "today" ? "bedtime" : "schedule", "sf-ico"),
        run: () => takeBreak(length),
      }),
    ),
  ];
}

function takeBreak(length: BreakLength): void {
  flush(Date.now(), false);
  void sendMessage({ type: "START_BREAK", length })
    .then(applyView)
    .catch((error) => logError("start break failed", error));
}

// ---------- break screen ----------

function syncBreak(now: number): void {
  const until = view?.onBreak ? view.breakUntil : null;
  if (until !== null && until !== undefined && now < until) {
    if (shownBreakUntil !== until) showBreakScreen();
    shownBreakUntil = until;
    paintBreak(now);
    return;
  }
  if (shownBreakUntil === null) return;
  const ranOut = now >= shownBreakUntil - 1000;
  shownBreakUntil = null;
  hideBreakScreen();
  if (ranOut && document.visibilityState === "visible") showToast("Break's over. Welcome back.");
}

function breakDialog(): HTMLDialogElement | null {
  return document.getElementById(BREAK_ID) as HTMLDialogElement | null;
}

function pillButton(label: string, kind: "primary" | "secondary" | "text", onClick: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `sf-pill sf-${kind}`;
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function showBreakScreen(): void {
  ensureStyles();
  pauseAllVideos();
  hideToast();
  let dialog = breakDialog();
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = BREAK_ID;
    dialog.className = "sf-yt";
    dialog.setAttribute("aria-labelledby", "shortfence-break-title");
    dialog.setAttribute("aria-describedby", "shortfence-break-body");
    dialog.setAttribute("closedby", "none");

    const panel = document.createElement("div");
    panel.className = "sf-empty";

    const ring = document.createElement("span");
    ring.className = "sf-ring sf-break-ring";
    const progress = document.createElement("progress");
    progress.setAttribute("aria-label", "Break time left");
    const num = document.createElement("span");
    num.className = "sf-num sf-break-num";
    num.setAttribute("aria-hidden", "true");
    ring.append(progress, num);

    const title = document.createElement("h1");
    title.id = "shortfence-break-title";
    const body = document.createElement("p");
    body.id = "shortfence-break-body";
    const actions = document.createElement("div");
    actions.className = "sf-actions";
    actions.append(pillButton("End break early", "secondary", openConfirm));
    const today = document.createElement("p");
    today.className = "sf-break-today";

    panel.append(ring, title, body, actions, today);
    dialog.append(panel);
    dialog.addEventListener("cancel", (event) => event.preventDefault());
    dialog.addEventListener("close", () => {
      if (dialog?.isConnected && !dialog.open && !("released" in dialog.dataset)) dialog.showModal();
    });
    dialog.addEventListener("keydown", (event) => event.stopPropagation());
    document.documentElement.append(dialog);
  }
  if (!dialog.open) dialog.showModal();
}

function paintBreak(now: number): void {
  const dialog = breakDialog();
  if (!dialog || !view?.breakUntil) return;
  const isToday = view.breakKind === "today";
  const total = Math.max(1, view.breakUntil - (view.breakStartedAt ?? now));
  const left = Math.max(0, view.breakUntil - now);
  const until = formatClock(view.breakUntil);

  const progress = dialog.querySelector("progress");
  if (progress) {
    progress.max = 100;
    progress.value = (left / total) * 100;
    progress.style.setProperty("--sf-value", String((left / total) * 100));
    progress.setAttribute("aria-valuetext", isToday ? `Until ${until}` : `${formatMinutes(left / 1000)} left`);
  }
  const num = dialog.querySelector<HTMLElement>(".sf-break-num");
  if (num) {
    const key = isToday ? "today" : formatBreakLeft(left).value;
    if (num.dataset.key !== key) {
      num.dataset.key = key;
      if (isToday) {
        const small = document.createElement("small");
        small.textContent = "until tomorrow";
        num.replaceChildren(iconSvg("bedtime", "sf-ico"), small);
      } else {
        const { value, unit } = formatBreakLeft(left);
        const b = document.createElement("b");
        b.textContent = value;
        const small = document.createElement("small");
        small.textContent = unit;
        num.replaceChildren(b, small);
      }
    }
  }
  setTextIfChanged(dialog.querySelector("h1"), isToday ? "That's YouTube for today" : "You're on a break");
  setTextIfChanged(
    dialog.querySelector("#shortfence-break-body"),
    isToday
      ? `YouTube is paused in every tab until ${until}. See you tomorrow.`
      : `YouTube is paused in every tab until ${until}. A new session starts when you're back.`,
  );
  setTextIfChanged(
    dialog.querySelector(".sf-break-today"),
    `Today on YouTube: ${formatMinutes(view.todaySeconds)}`,
  );
  const confirmText = document.querySelector(`#${CONFIRM_ID} p`);
  setTextIfChanged(confirmText, confirmBody(left, isToday));
}

function setTextIfChanged(el: Element | null, text: string): void {
  if (el && el.textContent !== text) el.textContent = text;
}

function confirmBody(leftMs: number, isToday: boolean): string {
  // Round up, like the ring, so both say the same number.
  const minutes = Math.max(1, Math.ceil(leftMs / 60_000));
  const left = isToday ? "Your break was set for the rest of today." : `You still have ${formatMinutes(minutes * 60)} left.`;
  return `${left} YouTube will open again in every tab, and a new session starts.`;
}

function hideBreakScreen(): void {
  closeConfirm();
  const dialog = breakDialog();
  if (!dialog) return;
  dialog.dataset.released = "";
  if (dialog.open) dialog.close();
  dialog.remove();
}

function openConfirm(): void {
  let dialog = document.getElementById(CONFIRM_ID) as HTMLDialogElement | null;
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = CONFIRM_ID;
    dialog.className = "sf-yt sf-confirm";
    dialog.setAttribute("aria-labelledby", "shortfence-confirm-title");
    dialog.setAttribute("aria-describedby", "shortfence-confirm-body");
    const h = document.createElement("h2");
    h.id = "shortfence-confirm-title";
    h.textContent = "End your break?";
    const p = document.createElement("p");
    p.id = "shortfence-confirm-body";
    const row = document.createElement("div");
    row.className = "sf-confirm-actions";
    const end = pillButton("End break", "text", () => {
      closeConfirm();
      void sendMessage({ type: "END_BREAK" })
        .then(applyView)
        .catch((error) => logError("end break failed", error));
    });
    const keep = pillButton("Keep my break", "primary", closeConfirm);
    keep.autofocus = true;
    row.append(end, keep);
    dialog.append(h, p, row);
    dialog.addEventListener("keydown", (event) => event.stopPropagation());
    dialog.addEventListener("close", () => dialog?.remove());
    document.documentElement.append(dialog);
  }
  const left = view?.breakUntil ? view.breakUntil - Date.now() : 0;
  dialog.querySelector("p")!.textContent = confirmBody(left, view?.breakKind === "today");
  if (!dialog.open) dialog.showModal();
  dialog.querySelector<HTMLButtonElement>(".sf-primary")?.focus();
}

function closeConfirm(): void {
  const dialog = document.getElementById(CONFIRM_ID) as HTMLDialogElement | null;
  if (dialog?.open) dialog.close();
  dialog?.remove();
}

// ---------- toast ----------

function showToast(message: string): void {
  ensureStyles();
  hideToast();
  const toast = document.createElement("div");
  toast.id = TOAST_ID;
  toast.className = "sf-yt sf-toast";
  toast.setAttribute("popover", "manual");
  toast.setAttribute("role", "status");
  const text = document.createElement("span");
  text.textContent = message;
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.textContent = "Dismiss";
  dismiss.addEventListener("click", hideToast);
  toast.append(text, dismiss);
  document.documentElement.append(toast);
  toast.showPopover?.();
  toastTimer = window.setTimeout(hideToast, TOAST_MS);
}

function hideToast(): void {
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
  }
  document.getElementById(TOAST_ID)?.remove();
}
