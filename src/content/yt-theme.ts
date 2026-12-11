import { iconMaskUrl } from "@shared/icons";

// Shared YouTube-native styling for everything ShortFence draws inside youtube.com.
// Colors come from YouTube's own CSS variables so its light/dark themes just
// work; the fallbacks match YouTube's dark theme. Overlays use the platform's
// top layer (popover / <dialog>) instead of z-index wars with YouTube.

const STYLE_ID = "shortfence-yt-styles";

export type QuotaTone = "ok" | "last" | "out";

export function quotaTone(count: number, limit: number): QuotaTone {
  const remaining = limit - count;
  if (remaining <= 0) return "out";
  if (remaining === 1) return "last";
  return "ok";
}

const STYLES = `
@property --sf-value {
  syntax: "<number>";
  inherits: true;
  initial-value: 0;
}

/* YouTube's own colours: the current --yt-sys-color-baseline--* tokens first,
   the older --yt-spec-* names next, then fallbacks for YouTube's light theme
   (or dark, when YouTube marks <html dark>). */
.sf-yt {
  --sf-fb-text: #0f0f0f;
  --sf-fb-text-2: #606060;
  --sf-fb-base: #ffffff;
  --sf-fb-menu: #ffffff;
  --sf-fb-hover: rgb(0 0 0 / .1);
  --sf-fb-btn: rgb(0 0 0 / .05);
  --sf-fb-sep: rgb(0 0 0 / .1);
  --sf-fb-blue: #065fd4;
}
html[dark] .sf-yt {
  --sf-fb-text: #f1f1f1;
  --sf-fb-text-2: #aaa;
  --sf-fb-base: #0f0f0f;
  --sf-fb-menu: #282828;
  --sf-fb-hover: rgb(255 255 255 / .2);
  --sf-fb-btn: rgb(255 255 255 / .1);
  --sf-fb-sep: rgb(255 255 255 / .1);
  --sf-fb-blue: #3ea6ff;
}
.sf-yt {
  --sf-text: var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, var(--sf-fb-text)));
  --sf-text-2: var(--yt-sys-color-baseline--text-secondary, var(--yt-spec-text-secondary, var(--sf-fb-text-2)));
  --sf-base: var(--yt-sys-color-baseline--base-background, var(--yt-spec-base-background, var(--sf-fb-base)));
  --sf-menu: var(--yt-sys-color-baseline--menu-background, var(--yt-spec-menu-background, var(--sf-fb-menu)));
  --sf-hover: var(--yt-sys-color-baseline--mono-tonal-hover, var(--yt-spec-10-percent-layer, var(--sf-fb-hover)));
  --sf-btn: var(--yt-sys-color-baseline--additive-background, var(--yt-spec-badge-chip-background, var(--sf-fb-btn)));
  --sf-sep: var(--yt-sys-color-baseline--outline, var(--yt-spec-10-percent-layer, var(--sf-fb-sep)));
  --sf-red: #ff0033;
  --sf-amber: #ffb020;
  --sf-blue: var(--yt-sys-color-baseline--call-to-action, var(--yt-spec-call-to-action, var(--sf-fb-blue)));
  font-family: "Roboto", "YouTube Sans", Arial, sans-serif;
  color: var(--sf-text);
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;

  & *, & *::before, & *::after { box-sizing: border-box; }
}

/* ---- quota ring: a native <progress> painted as a ring ---- */
.sf-ring {
  --sf-ring-size: 40px;
  --sf-ring-thickness: 3px;
  position: relative;
  display: inline-grid;
  place-items: center;
  inline-size: var(--sf-ring-size);
  block-size: var(--sf-ring-size);
  flex: none;
  font-size: calc(var(--sf-ring-size) * .4);
}
.sf-ring > progress {
  --sf-fill: currentColor;
  --sf-track: color-mix(in srgb, currentColor 22%, transparent);
  grid-area: 1 / 1;
  appearance: none;
  inline-size: 100%;
  block-size: 100%;
  margin: 0;
  padding: 0;
  color: inherit;
  border-radius: 50%;
  border: var(--sf-ring-thickness) solid transparent;
  background: conic-gradient(var(--sf-fill) calc(var(--sf-value) * 1%), var(--sf-track) 0);
  background-origin: border-box;
  background-clip: border-area;
  transition: --sf-value 0s ease-in-out;

  @media (prefers-reduced-motion: no-preference) {
    transition-duration: .4s;
  }
  @media (forced-colors: active) {
    forced-color-adjust: none;
    --sf-fill: CanvasText;
    --sf-track: Canvas;
  }
}
/* Hide the native bar parts (separate rules: an unknown pseudo-element would
   invalidate a combined selector list). */
.sf-ring > progress::-webkit-progress-bar { display: none; background: none; }
.sf-ring > progress::-webkit-progress-value { display: none; background: none; }
.sf-ring > progress::-moz-progress-bar { display: none; background: none; }
.sf-ring > progress[data-tone="last"] { --sf-fill: var(--sf-amber); }
.sf-ring > progress[data-tone="out"] { --sf-fill: var(--sf-red); }
/* Firefox has no border-area clipping yet: hollow the disc out with a mask. */
@supports not (background-clip: border-area) {
  .sf-ring > progress {
    border: 0;
    mask-image: radial-gradient(
      closest-side,
      transparent calc(100% - var(--sf-ring-thickness)),
      #000 calc(100% - var(--sf-ring-thickness) + .5px)
    );
  }
}
.sf-ring > .sf-num {
  grid-area: 1 / 1;
  display: flex;
  align-items: baseline;
  line-height: 1;
  font-weight: 700;
  letter-spacing: -.02em;
  font-variant-numeric: tabular-nums;

  & small { font-size: .62em; font-weight: 500; opacity: .75; margin-inline-start: 1px; }
}
.sf-ring:has(> progress[data-tone="out"]) > .sf-num b { color: var(--sf-red); }

/* ---- Shorts action rail button (sits above Like) ---- */
#shortfence-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-block-end: 16px;
  pointer-events: auto;

  &.sf-floating {
    position: fixed;
    inset-inline-end: 24px;
    inset-block-end: 96px;
    z-index: 2147483000;
    margin: 0;
  }
  & .sf-rail-btn {
    appearance: none;
    border: 0;
    padding: 0;
    cursor: pointer;
    inline-size: 48px;
    block-size: 48px;
    border-radius: 50%;
    background: var(--sf-btn);
    color: var(--sf-text);
    display: grid;
    place-items: center;
    transition: background-color .1s;
  }
  & .sf-rail-btn:hover { background: var(--sf-hover); }
  & .sf-rail-btn[aria-expanded="true"] { background: var(--sf-hover); }
  & .sf-ring { --sf-ring-size: 40px; --sf-ring-thickness: 2.5px; font-size: 16px; }
  & .sf-rail-label {
    margin-block-start: 4px;
    font-size: 12px;
    line-height: 18px;
    color: var(--sf-text);
    text-align: center;
    white-space: nowrap;
  }
}

/* ---- masthead pill (next to Create) ---- */
#shortfence-pill-wrap { display: inline-flex; margin-inline-end: 8px; flex: none; }
#shortfence-pill {
  appearance: none;
  border: 0;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  block-size: 36px;
  padding-inline: 8px 14px;
  border-radius: 18px;
  background: var(--sf-btn);
  color: var(--sf-text);
  font: 500 14px/1 "Roboto", Arial, sans-serif;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;

  &:hover, &[aria-expanded="true"] { background: var(--sf-hover); }
  & .sf-ring { --sf-ring-size: 22px; --sf-ring-thickness: 3.5px; }
  & .sf-ring > progress[data-tone="ok"] { --sf-fill: var(--sf-red); }
}

/* ---- YouTube timer: split pill, timer half + "Take a break" half ---- */
#shortfence-timer-wrap { display: inline-flex; margin-inline-end: 8px; flex: none; }
.sf-tpill {
  display: inline-flex;
  align-items: stretch;
  block-size: 36px;
  border-radius: 18px;
  background: var(--sf-btn);
  color: var(--sf-text);

  & > button {
    --sf-icon-size: 20px;
    appearance: none;
    border: 0;
    margin: 0;
    background: transparent;
    color: inherit;
    cursor: pointer;
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font: 500 14px/1 "Roboto", Arial, sans-serif;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    transition: background-color .1s;
  }
  & > button:hover, & > button[aria-expanded="true"] { background: var(--sf-hover); }
  & svg.sf-ico { inline-size: 20px; block-size: 20px; fill: currentColor; flex: none; }
  & .sf-t-half { padding-inline: 8px 10px; border-radius: 18px 0 0 18px; }
  & .sf-c-half { padding-inline: 10px; border-radius: 0 18px 18px 0; }
  /* hairline between the halves */
  & .sf-c-half::before {
    content: "";
    position: absolute;
    inset-inline-start: 0;
    inset-block: 8px;
    inline-size: 1px;
    background: var(--sf-sep);
  }
  & .sf-c-label {
    display: inline-block;
    max-inline-size: 0;
    overflow: hidden;
    opacity: 0;
    margin-inline-start: -6px;
  }
  &.sf-grown .sf-c-half { padding-inline: 10px 14px; }
  &.sf-grown .sf-c-label { max-inline-size: 120px; opacity: 1; margin-inline-start: 0; }
  @media (prefers-reduced-motion: no-preference) {
    & .sf-c-label { transition: max-inline-size .25s cubic-bezier(.2, 0, 0, 1), opacity .2s, margin .25s; }
  }
  /* YouTube-style tooltip names the cup while it is an icon */
  &:not(.sf-grown) .sf-c-half[data-tip]:is(:hover, :focus-visible):not([aria-expanded="true"])::after {
    content: attr(data-tip);
    position: absolute;
    inset-block-start: calc(100% + 8px);
    inset-inline-start: 50%;
    translate: -50% 0;
    padding: 2px 8px;
    border-radius: 4px;
    background: #616161;
    color: #fff;
    font: 400 12px/18px "Roboto", Arial, sans-serif;
    pointer-events: none;
    z-index: 1;
  }
}
/* Live indicator in the timer half (setting: timer style). Stops and greys
   out while YouTube isn't the window you're using. */
.sf-tpill .sf-ind {
  --sf-p: 0;
  position: relative;
  display: grid;
  place-items: center;
  inline-size: 20px;
  block-size: 20px;
  flex: none;
}
.sf-ind[data-style="ring"]::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: conic-gradient(currentColor calc(var(--sf-p) * 1turn), color-mix(in srgb, currentColor 24%, transparent) 0);
  mask: radial-gradient(closest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
}
.sf-ind[data-style="ring"] > i { inline-size: 4px; block-size: 4px; border-radius: 50%; background: currentColor; }
.sf-ind[data-style="heartbeat"] > i { inline-size: 8px; block-size: 8px; border-radius: 50%; background: currentColor; }
.sf-ind[data-style="heartbeat"]::after {
  content: "";
  position: absolute;
  inline-size: 8px;
  block-size: 8px;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  opacity: 0;
}
/* The window shows one 36px beat; the line fades in and out at its edges. */
.sf-tpill .sf-ind[data-style="pulse"] {
  display: block;
  inline-size: 36px;
  overflow: hidden;
  mask: linear-gradient(to right, transparent, #000 25%, #000 75%, transparent);
}
.sf-ind[data-style="pulse"] svg {
  position: absolute;
  inset-block-start: 0;
  inset-inline-start: 0;
  inline-size: 72px;
  block-size: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.sf-tpill .sf-sec { color: var(--sf-text-2); font-weight: 400; }
.sf-tpill.sf-away .sf-t-half { color: var(--sf-text-2); }
@media (prefers-reduced-motion: no-preference) {
  .sf-ind[data-style="heartbeat"].sf-beat { animation: sf-thump .9s cubic-bezier(.3, 0, .2, 1); }
  .sf-ind[data-style="heartbeat"].sf-beat::after { animation: sf-ripple .9s ease-out; }
  .sf-ind[data-style="ring"].sf-beat { animation: sf-minute .5s cubic-bezier(.3, 0, .2, 1); }
  .sf-tpill:not(.sf-away) .sf-ind[data-style="pulse"] svg { animation: sf-scroll 1.5s linear infinite; }
}
@keyframes sf-thump { 0% { scale: 1; } 14% { scale: 1.35; } 28% { scale: .95; } 42% { scale: 1.15; } 70%, 100% { scale: 1; } }
@keyframes sf-ripple { from { opacity: .7; scale: 1; } to { opacity: 0; scale: 2.6; } }
@keyframes sf-minute { 0% { scale: 1; } 35% { scale: 1.2; } 100% { scale: 1; } }
@keyframes sf-scroll { to { translate: -36px 0; } }

/* Hover card on the timer: this session at a glance. */
.sf-tcard[popover] {
  position: fixed;
  inset: auto;
  margin: 0;
  inline-size: 248px;
  padding: 12px 16px;
  border: 0;
  border-radius: 12px;
  background: var(--sf-menu);
  color: var(--sf-text);
  box-shadow: 0 4px 32px rgb(0 0 0 / .4);
  font: 400 13px/18px "Roboto", Arial, sans-serif;
  font-variant-numeric: tabular-nums;
  pointer-events: none;

  &:not(:popover-open) { display: none; }
  & .sf-tc-k, & .sf-tc-s { color: var(--sf-text-2); }
  & .sf-tc-v { font-size: 16px; line-height: 22px; font-weight: 500; }
  & .sf-tc-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-block-start: 8px;
    padding-block-start: 8px;
    border-block-start: 1px solid var(--sf-sep);
  }
  & .sf-tc-row > span:first-child { color: var(--sf-text-2); }
  @media (prefers-reduced-motion: no-preference) {
    animation: sf-card-in .15s ease-out;
  }
}
html:not([dark]) .sf-tcard[popover] { box-shadow: 0 4px 24px rgb(0 0 0 / .15), 0 0 0 1px var(--sf-sep); }
@keyframes sf-card-in { from { opacity: 0; translate: 0 -4px; } }

/* Narrow top bar: the label never grows, the cup stays one click away. */
@media (max-width: 656px) {
  .sf-tpill.sf-grown .sf-c-label { max-inline-size: 0; opacity: 0; margin-inline-start: -6px; }
  .sf-tpill.sf-grown .sf-c-half { padding-inline: 10px; }
}

.sf-rail-btn:focus-visible,
#shortfence-pill:focus-visible,
.sf-tpill > button:focus-visible,
.sf-toast button:focus-visible,
.sf-confirm button:focus-visible,
#shortfence-break-root button:focus-visible,
.sf-menu :is(button, a):focus-visible,
#shortfence-overlay-root button:focus-visible {
  outline: 2px solid var(--sf-blue);
  outline-offset: 2px;
}

/* ---- dropdown menu (popover="auto") ---- */
.sf-menu[popover] {
  inline-size: 300px;
  max-inline-size: calc(100vw - 16px);
  max-block-size: calc(100dvh - 16px);
  overflow: auto;
  margin: 0;
  padding: 8px 0;
  border: 0;
  border-radius: 12px;
  background: var(--sf-menu);
  color: var(--sf-text);
  box-shadow: 0 4px 32px rgb(0 0 0 / .4);
  font-size: 14px;
}
/* Anchored to the trigger that opened it (implicit anchor from commandfor). */
@supports (position-area: block-end) {
  .sf-menu[popover] {
    inset: auto;
    position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
  }
  .sf-menu.sf-menu-rail[popover] {
    /* span-all: the menu is taller than the button, so let it use the full
       height and center itself on the button (anchor-center). */
    position-area: inline-start span-all;
    margin-inline-end: 12px;
    position-try-fallbacks: flip-inline;
  }
  .sf-menu.sf-menu-pill[popover] {
    position-area: block-end span-inline-start;
    margin-block-start: 8px;
  }
}
@supports not (position-area: block-end) {
  /* Script places the menu next to its trigger (see menu.ts). */
  .sf-menu[popover] { position: fixed; inset: auto; }
}
@media (prefers-reduced-motion: no-preference) {
  .sf-menu[popover] {
    opacity: 0;
    translate: 0 -.25rem;
    transition: opacity, translate, display, overlay;
    transition-duration: .15s;
    transition-behavior: allow-discrete;
  }
  .sf-menu[popover]:popover-open {
    opacity: 1;
    translate: 0 0;
    transition-duration: .1s;
    @starting-style { opacity: 0; translate: 0 -.25rem; }
  }
}

.sf-menu {
  & .sf-m-head { display: flex; gap: 14px; align-items: center; padding: 8px 16px 12px; }
  & .sf-m-head .sf-ring { --sf-ring-size: 52px; --sf-ring-thickness: 3px; font-size: 18px; }
  & .sf-m-title { font-size: 16px; font-weight: 500; line-height: 22px; }
  & .sf-m-sub { color: var(--sf-text-2); font-size: 12px; line-height: 18px; }
  & hr { border: 0; border-block-start: 1px solid var(--sf-sep); margin: 8px 0; }
  & .sf-m-h { padding: 4px 16px; font-weight: 500; }
  & .sf-m-empty { padding: 4px 16px 8px; color: var(--sf-text-2); font-size: 13px; }
  & .sf-m-ring {
    --sf-p: 0;
    position: relative;
    inline-size: 52px;
    block-size: 52px;
    display: grid;
    place-items: center;
    flex: none;
  }
  & .sf-m-ring::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: conic-gradient(var(--sf-text) calc(var(--sf-p) * 1turn), var(--sf-sep) 0);
    mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px));
  }
  & .sf-m-ring b { position: relative; font-size: 13px; font-weight: 700; font-variant-numeric: tabular-nums; }
  & .sf-m-badge {
    inline-size: 40px;
    block-size: 40px;
    border-radius: 50%;
    background: var(--sf-btn);
    display: grid;
    place-items: center;
    flex: none;
  }
  & .sf-m-badge svg.sf-ico { inline-size: 24px; block-size: 24px; fill: currentColor; }
  & .sf-m-intro { padding: 8px 16px; }
  & .sf-m-stat {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 6px 16px;
    font-variant-numeric: tabular-nums;
    & > span:first-child { color: var(--sf-text-2); }
  }

  & [focusgroup] :is(button, a) {
    --sf-icon-size: 24px;
    display: flex;
    align-items: center;
    gap: 14px;
    inline-size: 100%;
    min-block-size: 40px;
    padding-inline: 16px;
    border: 0;
    background: none;
    color: var(--sf-text);
    font: inherit;
    text-align: start;
    text-decoration: none;
    cursor: pointer;
  }
  & [focusgroup] :is(button, a):is(:hover, :focus) { background: var(--sf-hover); outline: 0; }
  & [focusgroup] :is(button, a):focus-visible { outline: 2px solid var(--sf-blue); outline-offset: -2px; }
  & .sf-m-text { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  & .sf-m-meta { color: var(--sf-text-2); font-size: 12px; flex: none; }
  & svg.sf-ico { inline-size: var(--sf-icon-size); block-size: var(--sf-icon-size); fill: currentColor; flex: none; }

  /* Check mark slot for menuitemcheckbox, drawn from aria-checked. */
  & [role="menuitemcheckbox"]::after {
    content: "";
    flex: none;
    inline-size: 20px;
    block-size: 20px;
  }
  & [role="menuitemcheckbox"][aria-checked="true"]::after {
    background: var(--sf-blue);
    mask: ${iconMaskUrl("check")} center / 20px no-repeat;
  }
}

.sf-visually-hidden {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* ---- count-up animation: chip pulses, ring sends out a ring, number pops ---- */
.sf-roll { display: inline-grid; }
.sf-roll > * { grid-area: 1 / 1; }
.sf-roll > .sf-out { animation: sf-num-out .2s linear both; }
.sf-roll > .sf-in { animation: sf-num-in .2s linear both; }
@keyframes sf-num-out { to { opacity: 0; } }
@keyframes sf-num-in { from { opacity: 0; } }
.sf-ring::after {
  content: "";
  grid-area: 1 / 1;
  inline-size: 100%;
  block-size: 100%;
  border-radius: 50%;
  border: 2px solid currentColor;
  opacity: 0;
  pointer-events: none;
}
.sf-ring:has(> progress[data-tone="last"])::after { border-color: var(--sf-amber); }
.sf-ring:has(> progress[data-tone="out"])::after,
#shortfence-pill .sf-ring:has(> progress[data-tone="ok"])::after { border-color: var(--sf-red); }
@media (prefers-reduced-motion: no-preference) {
  @keyframes sf-num-out { to { opacity: 0; scale: .6; } }
  @keyframes sf-num-in { from { opacity: 0; scale: 1.6; } }
  .sf-roll > .sf-out { animation: sf-num-out .2s ease-in both; }
  .sf-roll > .sf-in { animation: sf-num-in .45s cubic-bezier(.16, 1, .3, 1) .12s both; }
  .sf-tick { animation: sf-pulse .5s cubic-bezier(.16, 1, .3, 1); }
  .sf-ring.sf-tick { animation: none; }
  .sf-ring.sf-tick::after { animation: sf-ring-out .6s cubic-bezier(.16, 1, .3, 1); }
}
@keyframes sf-pulse { 40% { scale: 1.08; background-color: var(--sf-hover); } }
@keyframes sf-ring-out { from { opacity: .8; scale: 1; } to { opacity: 0; scale: 1.45; } }

/* ---- limit reached / on a break: a native modal <dialog> ---- */
:is(#shortfence-overlay-root, #shortfence-break-root) {
  inline-size: 100vw;
  block-size: 100dvh;
  max-inline-size: none;
  max-block-size: none;
  margin: 0;
  padding: 24px;
  border: 0;
  background: var(--sf-base);
  color: var(--sf-text);

  &[open] { display: grid; place-items: center; }
  &::backdrop {
    background: var(--yt-sys-color-baseline--base-background, var(--yt-spec-base-background, #0f0f0f));
    overflow: hidden;
    overscroll-behavior: contain;
  }
  &:modal { overscroll-behavior: contain; }

  & .sf-empty { inline-size: min(360px, 100%); text-align: center; display: flex; flex-direction: column; align-items: center; }
  & .sf-ring { --sf-ring-size: 120px; --sf-ring-thickness: 4px; color: var(--sf-red); font-size: 40px; }
  & h1 { margin: 24px 0 8px; font-size: 24px; line-height: 32px; font-weight: 700; color: var(--sf-text); text-wrap: balance; }
  & p { margin: 0; font-size: 14px; line-height: 20px; color: var(--sf-text-2); text-wrap: pretty; }
  & .sf-actions { display: flex; flex-direction: column; gap: 8px; inline-size: 240px; margin-block-start: 24px; }
  & .sf-pill {
    appearance: none;
    border: 0;
    cursor: pointer;
    block-size: 36px;
    padding-inline: 16px;
    border-radius: 18px;
    font: 500 14px/36px "Roboto", Arial, sans-serif;
  }
  & .sf-primary { background: var(--sf-text); color: var(--sf-base); }
  & .sf-secondary { background: var(--sf-btn); color: var(--sf-text); }
  & .sf-pill:hover { filter: brightness(.9); }
}

/* Break screen: the same layout, a neutral grey ring (red is for the Shorts quota). */
#shortfence-break-root {
  & .sf-ring.sf-break-ring { color: var(--sf-text-2); }
  & .sf-break-ring > progress { --sf-track: var(--sf-sep); }
  & .sf-break-num { flex-direction: column; align-items: center; gap: 4px; color: var(--sf-text); }
  & .sf-break-num b { font-size: 36px; letter-spacing: -.03em; }
  & .sf-break-num small { font-size: 12px; font-weight: 400; opacity: 1; color: var(--sf-text-2); margin: 0; letter-spacing: 0; }
  & .sf-break-num svg.sf-ico { inline-size: 40px; block-size: 40px; fill: var(--sf-text-2); }
  & .sf-break-today { margin-block-start: 20px; font-size: 12px; line-height: 18px; }
}

/* "End your break?" confirmation, above the break screen */
.sf-confirm {
  inline-size: min(400px, calc(100vw - 32px));
  margin: auto;
  padding: 24px;
  border: 0;
  border-radius: 12px;
  background: var(--sf-menu);
  color: var(--sf-text);
  box-shadow: 0 4px 32px rgb(0 0 0 / .3);

  &::backdrop { background: rgb(0 0 0 / .5); }
  & h2 { margin: 0 0 8px; font-size: 18px; line-height: 24px; font-weight: 500; }
  & p { margin: 0; font-size: 14px; line-height: 20px; color: var(--sf-text-2); text-wrap: pretty; }
  & .sf-confirm-actions { display: flex; justify-content: flex-end; gap: 8px; margin-block-start: 24px; }
  & .sf-pill {
    appearance: none;
    border: 0;
    cursor: pointer;
    block-size: 36px;
    padding-inline: 16px;
    border-radius: 18px;
    font: 500 14px/36px "Roboto", Arial, sans-serif;
  }
  & .sf-primary { background: var(--sf-text); color: var(--sf-base); }
  & .sf-primary:hover { filter: brightness(.9); }
  & .sf-text { background: transparent; color: var(--sf-text); }
  & .sf-text:hover { background: var(--sf-hover); }
}

/* "Break's over" toast, bottom-left like YouTube's own */
.sf-toast[popover] {
  position: fixed;
  inset: auto auto 24px 24px;
  margin: 0;
  max-inline-size: calc(100vw - 48px);
  display: flex;
  align-items: center;
  gap: 16px;
  min-block-size: 48px;
  padding: 0 8px 0 16px;
  border: 0;
  border-radius: 8px;
  background: var(--sf-text);
  color: var(--sf-base);
  font: 400 14px/20px "Roboto", Arial, sans-serif;
  box-shadow: 0 4px 16px rgb(0 0 0 / .3);

  &:not(:popover-open) { display: none; }
  & button {
    appearance: none;
    border: 0;
    background: transparent;
    color: inherit;
    font: 500 14px "Roboto", Arial, sans-serif;
    block-size: 36px;
    padding-inline: 12px;
    border-radius: 18px;
    cursor: pointer;
  }
  & button:hover { background: color-mix(in srgb, var(--sf-base) 12%, transparent); }
  @media (prefers-reduced-motion: no-preference) {
    animation: sf-toast-in .25s cubic-bezier(.2, 0, 0, 1);
  }
}
@keyframes sf-toast-in { from { opacity: 0; translate: 0 12px; } }
`;

export function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = STYLES;
  (document.head ?? document.documentElement).append(style);
}

/**
 * Quota ring: a native <progress> (the accessible source of truth) painted as
 * a ring, with the watched count large and "/limit" small in the middle.
 * Pass `decorative` when the ring sits inside a control that already says
 * the same thing in its own label.
 */
export function createRing(opts: { decorative?: boolean; label?: string } = {}): HTMLElement {
  const ring = document.createElement("span");
  ring.className = "sf-ring";
  const progress = document.createElement("progress");
  progress.setAttribute("aria-label", opts.label ?? "Shorts watched today");
  const num = document.createElement("span");
  num.className = "sf-num";
  num.setAttribute("aria-hidden", "true");
  num.append(document.createElement("b"), document.createElement("small"));
  ring.append(progress, num);
  if (opts.decorative) ring.setAttribute("aria-hidden", "true");
  return ring;
}

export function updateRing(
  ring: HTMLElement,
  count: number,
  limit: number,
  opts: { showNumber?: boolean; animate?: boolean } = {},
): void {
  const progress = ring.querySelector("progress");
  if (progress) {
    // <progress> needs max > 0; a limit of 0 reads as "full".
    const max = Math.max(1, limit);
    const value = limit <= 0 ? 1 : Math.min(count, max);
    progress.max = max;
    progress.value = value;
    progress.dataset.tone = quotaTone(count, limit);
    progress.style.setProperty("--sf-value", String((value / max) * 100));
    progress.setAttribute("aria-valuetext", `${count} of ${limit} Shorts watched today`);
  }
  const num = ring.querySelector<HTMLElement>(".sf-num");
  if (num) {
    num.hidden = opts.showNumber === false;
    const big = num.querySelector("b");
    const small = num.querySelector("small");
    if (big) {
      if (opts.animate) swapText(big, String(count));
      else setText(big, String(count));
    }
    if (small) small.textContent = `/${limit}`;
  }
  if (opts.animate) retrigger(ring, "sf-tick", "sf-ring-out");
}

/** Restarts a one-shot CSS animation class. */
export function retrigger(el: Element, cls: string, animationName: string): void {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
  // Reduced motion runs no animation for this class, so no end event will come.
  const pseudo = cls === "sf-tick" && el.classList.contains("sf-ring") ? "::after" : null;
  if (getComputedStyle(el, pseudo).animationName === "none") {
    el.classList.remove(cls);
    return;
  }
  // Children's animations (the number swap) bubble up too; only our own ends it.
  const done = (event: Event): void => {
    const e = event as AnimationEvent;
    if (e.target !== el || e.animationName !== animationName) return;
    el.removeEventListener("animationend", done);
    el.classList.remove(cls);
  };
  el.addEventListener("animationend", done);
}

/** Sets text without interrupting a swap that is already animating to it. */
export function setText(el: HTMLElement, text: string): void {
  if (el.querySelector(".sf-roll > .sf-in")?.textContent === text) return;
  if (el.textContent !== text) el.textContent = text;
}

/** Cross-swaps an element's text: the old value leaves while the new one arrives. */
export function swapText(el: HTMLElement, text: string): void {
  if (el.textContent === text && !el.querySelector(".sf-roll")) return;
  const roll = document.createElement("span");
  roll.className = "sf-roll";
  const before = el.querySelector(".sf-in")?.textContent ?? el.textContent ?? "";
  const out = document.createElement("span");
  out.className = "sf-out";
  out.setAttribute("aria-hidden", "true");
  out.textContent = before;
  const incoming = document.createElement("span");
  incoming.className = "sf-in";
  incoming.textContent = text;
  roll.append(out, incoming);
  el.replaceChildren(roll);
  const settle = (): void => {
    if (el.contains(roll)) el.textContent = text;
  };
  // Settle when the arriving number's animation finishes (or is cancelled);
  // with no animation running at all, settle right away.
  requestAnimationFrame(() => {
    const animations = incoming.getAnimations();
    if (animations.length === 0) {
      settle();
      return;
    }
    void Promise.allSettled(animations.map((a) => a.finished)).then(settle);
  });
}



export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return `${r}s`;
  if (m < 60) return r ? `${m}m ${r}s` : `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

/**
 * Exit transitions out of the top layer need `overlay` + discrete `display`
 * transitions (missing in Firefox). Where unsupported, run the exit via a
 * data-closing attribute and hide once the animation settles.
 */
let displayTransitionSupport: boolean | undefined;
function canTransitionDisplay(): boolean {
  if (displayTransitionSupport !== undefined) return displayTransitionSupport;
  if (!CSS.supports("transition-behavior", "allow-discrete") || !document.body) return false;
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.append(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  displayTransitionSupport = getComputedStyle(probe).display === "block";
  probe.remove();
  return displayTransitionSupport;
}

export async function hidePopoverAnimated(el: HTMLElement): Promise<void> {
  if (!el.matches(":popover-open")) return;
  if (!(CSS.supports("overlay", "auto") && canTransitionDisplay())) {
    el.setAttribute("data-closing", "");
    const animations = el.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
    }
    if (!el.hasAttribute("data-closing")) return;
    el.removeAttribute("data-closing");
  }
  if (el.matches(":popover-open")) el.hidePopover();
}
