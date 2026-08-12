const STYLE_ID = "shortfence-hide-shorts-style";
const ROOT_CLASS = "shortfence-hide-shorts";
const HIDDEN_ATTR = "data-shortfence-hidden-shorts";

const STYLE_TEXT = `
html.${ROOT_CLASS} ytd-reel-shelf-renderer,
html.${ROOT_CLASS} ytd-rich-shelf-renderer:has(a[href*="/shorts/"]),
html.${ROOT_CLASS} ytd-rich-section-renderer:has(a[href*="/shorts/"]),
html.${ROOT_CLASS} ytd-item-section-renderer:has(ytd-reel-shelf-renderer),
html.${ROOT_CLASS} ytd-rich-item-renderer:has(a[href*="/shorts/"]),
html.${ROOT_CLASS} ytd-grid-video-renderer:has(a[href*="/shorts/"]),
html.${ROOT_CLASS} ytd-video-renderer:has(a[href*="/shorts/"]),
html.${ROOT_CLASS} ytd-compact-video-renderer:has(a[href*="/shorts/"]),
html.${ROOT_CLASS} ytd-watch-next-secondary-results-renderer ytd-reel-shelf-renderer,
html.${ROOT_CLASS} ytd-watch-next-secondary-results-renderer yt-lockup-view-model:has(a[href*="/shorts/"]),
html.${ROOT_CLASS} ytd-guide-entry-renderer:has(a[href="/shorts"]),
html.${ROOT_CLASS} ytd-guide-entry-renderer:has(a[title="Shorts"]),
html.${ROOT_CLASS} ytd-mini-guide-entry-renderer:has(a[href="/shorts"]),
html.${ROOT_CLASS} ytm-shorts-lockup-view-model-v2,
html.${ROOT_CLASS} [${HIDDEN_ATTR}="1"] {
  display: none !important;
}
`;

let enabled = false;
let observer: MutationObserver | null = null;
let scanTimer: number | null = null;

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = STYLE_TEXT;
  (document.head || document.documentElement).append(style);
}

function isShortsAnchor(anchor: HTMLAnchorElement): boolean {
  const href = anchor.getAttribute("href") || "";
  return href.includes("/shorts/") || href === "/shorts" || href.startsWith("/shorts?");
}

function shelfCandidate(el: Element): Element | null {
  return (
    el.closest(
      [
        "ytd-reel-shelf-renderer",
        "ytd-rich-shelf-renderer",
        "ytd-rich-section-renderer",
        "ytd-item-section-renderer",
        "ytd-rich-item-renderer",
        "ytd-grid-video-renderer",
        "ytd-video-renderer",
        "ytd-compact-video-renderer",
        "ytd-guide-entry-renderer",
        "ytd-mini-guide-entry-renderer",
        "yt-lockup-view-model",
        "ytm-shorts-lockup-view-model-v2",
      ].join(","),
    ) || null
  );
}

function scanAndHide(): void {
  if (!enabled) return;
  const anchors = document.querySelectorAll<HTMLAnchorElement>('a[href*="/shorts"]');
  for (const anchor of anchors) {
    if (!isShortsAnchor(anchor)) continue;
    const target = shelfCandidate(anchor);
    if (!target) continue;
    // Keep the Shorts player page itself usable for the block overlay route.
    if (target.closest("ytd-shorts, ytd-reel-video-renderer, #shorts-container")) {
      continue;
    }
    target.setAttribute(HIDDEN_ATTR, "1");
  }
}

function scheduleScan(): void {
  if (!enabled) return;
  if (scanTimer) return;
  scanTimer = window.setTimeout(() => {
    scanTimer = null;
    scanAndHide();
  }, 150);
}

function startObserver(): void {
  if (observer || !document.documentElement) return;
  observer = new MutationObserver(() => scheduleScan());
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

function stopObserver(): void {
  observer?.disconnect();
  observer = null;
  if (scanTimer) {
    window.clearTimeout(scanTimer);
    scanTimer = null;
  }
}

function clearHiddenMarks(): void {
  for (const el of document.querySelectorAll(`[${HIDDEN_ATTR}="1"]`)) {
    el.removeAttribute(HIDDEN_ATTR);
  }
}

export function setShortsDiscoveryHidden(hide: boolean): void {
  ensureStyle();
  enabled = hide;
  document.documentElement.classList.toggle(ROOT_CLASS, hide);
  if (hide) {
    startObserver();
    scheduleScan();
  } else {
    stopObserver();
    clearHiddenMarks();
  }
}

export function isShortsDiscoveryHidden(): boolean {
  return enabled;
}
