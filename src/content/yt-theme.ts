// Shared YouTube-native styling for everything ShortFence draws inside youtube.com.
// Colors come from YouTube's own CSS variables so light/dark themes just work;
// the fallbacks match YouTube's dark theme.

const STYLE_ID = "shortfence-yt-styles";

export const SVG_NS = "http://www.w3.org/2000/svg";

export type QuotaTone = "ok" | "last" | "out";

export function quotaTone(count: number, limit: number): QuotaTone {
  const remaining = limit - count;
  if (remaining <= 0) return "out";
  if (remaining === 1) return "last";
  return "ok";
}

const CSS = `
.sf-yt {
  --sf-text: var(--yt-spec-text-primary, #f1f1f1);
  --sf-text-2: var(--yt-spec-text-secondary, #aaa);
  --sf-base: var(--yt-spec-base-background, #0f0f0f);
  --sf-menu: var(--yt-spec-menu-background, #282828);
  --sf-hover: var(--yt-spec-10-percent-layer, rgba(255,255,255,.1));
  --sf-btn: var(--yt-spec-badge-chip-background, rgba(255,255,255,.1));
  --sf-sep: var(--yt-spec-10-percent-layer, rgba(255,255,255,.1));
  --sf-red: #ff0033;
  --sf-amber: #ffb020;
  --sf-blue: var(--yt-spec-call-to-action, #3ea6ff);
  font-family: "Roboto", "YouTube Sans", Arial, sans-serif;
  color: var(--sf-text);
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
}
.sf-yt *, .sf-yt *::before, .sf-yt *::after { box-sizing: border-box; }

/* ---- quota ring ---- */
.sf-ring { position: relative; display: inline-grid; place-items: center; }
.sf-ring svg { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); }
.sf-ring .sf-track { fill: none; stroke: currentColor; opacity: .22; }
.sf-ring .sf-arc { fill: none; stroke: currentColor; stroke-linecap: round; transition: stroke-dasharray .3s ease; }
.sf-ring[data-tone="last"] .sf-arc { stroke: var(--sf-amber); }
.sf-ring[data-tone="out"] .sf-arc { stroke: var(--sf-red); }
.sf-ring .sf-num { position: relative; display: flex; align-items: baseline; line-height: 1; font-weight: 700; letter-spacing: -.02em; }
.sf-ring .sf-num small { font-size: .62em; font-weight: 500; opacity: .75; margin-left: 1px; }
.sf-ring[data-tone="out"] .sf-num b { color: var(--sf-red); }

/* ---- Shorts action rail button (sits above Like) ---- */
#shortfence-rail {
  display: flex; flex-direction: column; align-items: center;
  margin: 0 0 16px; pointer-events: auto;
}
#shortfence-rail.sf-floating {
  position: fixed; right: 24px; bottom: 96px; z-index: 2147483000; margin: 0;
}
#shortfence-rail .sf-rail-btn {
  appearance: none; border: 0; padding: 0; cursor: pointer;
  width: 48px; height: 48px; border-radius: 50%;
  background: var(--sf-btn); color: var(--sf-text);
  display: grid; place-items: center;
  transition: background-color .1s;
}
#shortfence-rail .sf-rail-btn:hover { background: var(--sf-hover); filter: brightness(1.25); }
#shortfence-rail .sf-rail-btn:focus-visible { outline: 2px solid var(--sf-blue); outline-offset: 2px; }
#shortfence-rail .sf-ring { width: 40px; height: 40px; font-size: 16px; }
#shortfence-rail .sf-ring svg circle { stroke-width: 2.6; }
#shortfence-rail .sf-rail-label {
  margin-top: 4px; font-size: 12px; line-height: 18px; font-weight: 400;
  color: var(--sf-text); text-align: center; white-space: nowrap;
}

/* ---- masthead pill (next to Create) ---- */
#shortfence-pill {
  appearance: none; border: 0; cursor: pointer;
  display: inline-flex; align-items: center; gap: 6px;
  height: 36px; padding: 0 14px 0 8px; margin-right: 8px;
  border-radius: 18px; background: var(--sf-btn); color: var(--sf-text);
  font-size: 14px; font-weight: 500; white-space: nowrap; flex: none;
}
#shortfence-pill:hover { background: var(--sf-hover); filter: brightness(1.25); }
#shortfence-pill:focus-visible { outline: 2px solid var(--sf-blue); outline-offset: 2px; }
#shortfence-pill .sf-ring { width: 22px; height: 22px; }
#shortfence-pill .sf-ring svg circle { stroke-width: 4.5; }
#shortfence-pill .sf-ring[data-tone="ok"] .sf-arc { stroke: var(--sf-red); }

/* ---- dropdown menu ---- */
#shortfence-menu {
  position: fixed; z-index: 2147483600; width: 300px; max-width: calc(100vw - 16px);
  background: var(--sf-menu); border-radius: 12px; padding: 8px 0;
  box-shadow: 0 4px 32px rgba(0,0,0,.4); font-size: 14px;
}
#shortfence-menu .sf-m-head { display: flex; gap: 14px; align-items: center; padding: 8px 16px 12px; }
#shortfence-menu .sf-m-head .sf-ring { width: 52px; height: 52px; font-size: 18px; flex: none; }
#shortfence-menu .sf-m-head .sf-ring svg circle { stroke-width: 2.4; }
#shortfence-menu .sf-m-title { font-size: 16px; font-weight: 500; line-height: 22px; }
#shortfence-menu .sf-m-sub { color: var(--sf-text-2); font-size: 12px; line-height: 18px; }
#shortfence-menu hr { border: 0; border-top: 1px solid var(--sf-sep); margin: 8px 0; }
#shortfence-menu .sf-m-h { padding: 4px 16px 4px; font-weight: 500; font-size: 14px; }
#shortfence-menu .sf-m-item {
  display: flex; align-items: center; gap: 14px; width: 100%;
  min-height: 40px; padding: 0 16px; border: 0; background: none;
  color: var(--sf-text); font: inherit; text-align: left; text-decoration: none; cursor: pointer;
}
#shortfence-menu .sf-m-item:hover { background: var(--sf-hover); }
#shortfence-menu .sf-m-item .sf-m-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#shortfence-menu .sf-m-item .sf-m-meta { color: var(--sf-text-2); font-size: 12px; flex: none; }
#shortfence-menu .sf-m-empty { padding: 4px 16px 8px; color: var(--sf-text-2); font-size: 13px; }
#shortfence-menu .sf-switch { position: relative; width: 36px; height: 14px; border-radius: 7px; background: var(--sf-sep); flex: none; }
#shortfence-menu .sf-switch::after {
  content: ""; position: absolute; top: -3px; left: -2px; width: 20px; height: 20px; border-radius: 50%;
  background: #ccc; box-shadow: 0 1px 3px rgba(0,0,0,.4); transition: left .15s, background-color .15s;
}
#shortfence-menu .sf-switch[aria-checked="true"] { background: color-mix(in srgb, var(--sf-blue) 50%, transparent); }
#shortfence-menu .sf-switch[aria-checked="true"]::after { left: 18px; background: var(--sf-blue); }
#shortfence-menu svg.sf-ico { width: 24px; height: 24px; fill: currentColor; flex: none; }

/* ---- snackbar (bottom-left, like "Saved to Watch later") ---- */
#shortfence-count-modal {
  position: fixed; left: 24px; bottom: 24px; z-index: 2147483646;
  display: flex; align-items: center; gap: 12px;
  min-height: 48px; max-width: min(420px, calc(100vw - 48px)); padding: 12px 16px;
  border-radius: 8px; background: var(--sf-text); color: var(--sf-base);
  font-size: 14px; line-height: 20px; box-shadow: 0 4px 18px rgba(0,0,0,.35);
  animation: sf-snack-in .2s ease-out;
}
#shortfence-count-modal[data-tone="last"] { background: var(--sf-amber); color: #0f0f0f; }
#shortfence-count-modal[data-tone="out"] { background: var(--sf-red); color: #fff; }
#shortfence-count-modal .sf-ring { width: 22px; height: 22px; flex: none; }
#shortfence-count-modal .sf-ring svg circle { stroke-width: 4.5; }
#shortfence-count-modal[data-tone] .sf-ring .sf-arc { stroke: currentColor; }
@keyframes sf-snack-in { from { transform: translateY(16px); opacity: 0; } to { transform: none; opacity: 1; } }

/* ---- limit reached screen ---- */
#shortfence-overlay-root {
  position: fixed; inset: 0; z-index: 2147483647;
  display: grid; place-items: center; padding: 24px; overflow: auto;
  background: var(--sf-base);
}
#shortfence-overlay-root .sf-empty { width: min(360px, 100%); text-align: center; display: flex; flex-direction: column; align-items: center; }
#shortfence-overlay-root .sf-empty-ico { width: 120px; height: 120px; color: var(--sf-red); }
#shortfence-overlay-root .sf-empty-ico .sf-ring { width: 120px; height: 120px; font-size: 40px; }
#shortfence-overlay-root .sf-empty-ico .sf-ring svg circle { stroke-width: 1.6; }
#shortfence-overlay-root .sf-empty-ico .sf-num b { color: var(--sf-red); }
#shortfence-overlay-root h1 { margin: 24px 0 8px; font-size: 24px; line-height: 32px; font-weight: 700; color: var(--sf-text); }
#shortfence-overlay-root p { margin: 0; font-size: 14px; line-height: 20px; color: var(--sf-text-2); }
#shortfence-overlay-root .sf-actions { display: flex; flex-direction: column; gap: 8px; width: 240px; margin-top: 24px; }
#shortfence-overlay-root .sf-pill {
  appearance: none; border: 0; cursor: pointer; height: 36px; padding: 0 16px; border-radius: 18px;
  font: 500 14px/36px "Roboto", Arial, sans-serif; text-decoration: none; text-align: center;
}
#shortfence-overlay-root .sf-pill.sf-primary { background: var(--sf-text); color: var(--sf-base); }
#shortfence-overlay-root .sf-pill.sf-secondary { background: var(--sf-btn); color: var(--sf-text); }
#shortfence-overlay-root .sf-pill:hover { filter: brightness(.9); }
#shortfence-overlay-root .sf-pill:focus-visible { outline: 2px solid var(--sf-blue); outline-offset: 2px; }
`;

export function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  (document.head ?? document.documentElement).append(style);
}

/**
 * Builds a progress ring with the watched count in large type and
 * "/limit" in small type inside it.
 */
export function createRing(): HTMLElement {
  const ring = document.createElement("span");
  ring.className = "sf-ring";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 36 36");
  svg.setAttribute("aria-hidden", "true");
  for (const cls of ["sf-track", "sf-arc"]) {
    const c = document.createElementNS(SVG_NS, "circle");
    c.setAttribute("class", cls);
    c.setAttribute("cx", "18");
    c.setAttribute("cy", "18");
    c.setAttribute("r", "15.9155"); // circumference = 100
    c.setAttribute("pathLength", "100");
    svg.append(c);
  }
  const num = document.createElement("span");
  num.className = "sf-num";
  num.append(document.createElement("b"), document.createElement("small"));
  ring.append(svg, num);
  return ring;
}

export function updateRing(
  ring: HTMLElement,
  count: number,
  limit: number,
  opts: { showNumber?: boolean } = {},
): void {
  const tone = quotaTone(count, limit);
  ring.dataset.tone = tone;
  const pct = limit <= 0 ? 100 : Math.min(100, Math.max(0, (count / limit) * 100));
  const arc = ring.querySelector(".sf-arc");
  // A zero-length round-capped stroke still draws a dot; hide it at 0.
  arc?.setAttribute("stroke-dasharray", `${pct} 100`);
  arc?.setAttribute("stroke-opacity", pct === 0 ? "0" : "1");
  const num = ring.querySelector(".sf-num");
  if (num) {
    (num as HTMLElement).style.display = opts.showNumber === false ? "none" : "";
    const big = num.querySelector("b");
    const small = num.querySelector("small");
    if (big) big.textContent = String(count);
    if (small) small.textContent = `/${limit}`;
  }
}

export function svgIcon(path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "sf-ico");
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(SVG_NS, "path");
  p.setAttribute("d", path);
  svg.append(p);
  return svg;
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
