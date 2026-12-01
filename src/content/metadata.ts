import type { PartialShortMetadata } from "@shared/types";

function textOf(el: Element | null | undefined): string | null {
  if (!el) return null;
  const text = el.textContent?.trim() ?? "";
  return text || null;
}

function visibleHeight(el: Element): number {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return 0;
  return Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
}

/**
 * The Shorts feed keeps several videos in the DOM at once. Prefer the match
 * that is actually on screen; fall back to the first match (e.g. in tests,
 * where nothing has layout).
 */
function pick(selector: string, accept: (el: Element) => boolean): Element | null {
  let best: Element | null = null;
  let bestVisible = -1;
  for (const el of document.querySelectorAll(selector)) {
    if (!accept(el)) continue;
    const v = visibleHeight(el);
    if (v > bestVisible) {
      best = el;
      bestVisible = v;
    }
  }
  return best;
}

function firstText(selectors: string[]): string | null {
  for (const sel of selectors) {
    const t = textOf(pick(sel, (el) => Boolean(textOf(el))));
    if (t) return t;
  }
  return null;
}

function firstHref(selectors: string[]): string | null {
  for (const sel of selectors) {
    const el = pick(sel, (e) => e instanceof HTMLAnchorElement && Boolean(e.href));
    if (el instanceof HTMLAnchorElement) return el.href;
  }
  return null;
}

function titleFromDocument(): string | null {
  const t = document.title.replace(/\s*-\s*YouTube\s*$/, "").trim();
  return t && t !== "YouTube" ? t : null;
}

export function extractShortMetadata(
  video: HTMLVideoElement | null,
): PartialShortMetadata {
  const title =
    firstText([
      "yt-shorts-video-title-view-model h1",
      "yt-shorts-video-title-view-model",
      "ytd-reel-video-renderer[is-active] h2",
      "ytd-reel-player-header-renderer h2",
      "#reel-video-header h2",
      "h2.ytd-reel-player-header-renderer",
      "yt-formatted-string.ytd-reel-player-header-renderer",
    ]) ??
    (document
      .querySelector('meta[name="title"]')
      ?.getAttribute("content")
      ?.trim() ||
      titleFromDocument());

  let channelName = firstText([
    "yt-reel-channel-bar-view-model .ytReelChannelBarViewModelChannelName a",
    "yt-reel-channel-bar-view-model a[href^='/@']",
    "ytd-reel-player-header-renderer #channel-name a",
    "ytd-reel-player-header-renderer ytd-channel-name a",
    "#channel-name a",
    "ytd-reel-video-renderer[is-active] #channel-name a",
  ]);

  const channelUrl = firstHref([
    "yt-reel-channel-bar-view-model .ytReelChannelBarViewModelChannelName a",
    "yt-reel-channel-bar-view-model a[href^='/@']",
    "ytd-reel-player-header-renderer #channel-name a",
    "ytd-reel-player-header-renderer ytd-channel-name a",
    "#channel-name a",
    "ytd-reel-video-renderer[is-active] #channel-name a",
  ]);

  let channelHandle: string | null = null;
  if (channelUrl) {
    try {
      const u = new URL(channelUrl);
      const part = u.pathname.split("/").filter(Boolean)[0] ?? null;
      if (part?.startsWith("@")) channelHandle = part;
    } catch {
      channelHandle = null;
    }
  }

  if (!channelName && channelHandle) channelName = channelHandle;

  const description = firstText([
    "ytd-reel-player-header-renderer #description",
    "ytd-reel-video-renderer[is-active] #description",
    "yt-formatted-string#content",
  ]);

  const durationSeconds =
    video && Number.isFinite(video.duration) && video.duration > 0
      ? video.duration
      : null;

  return {
    title: title && !title.toLowerCase().includes("youtube") ? title : title,
    channelName,
    channelHandle,
    channelUrl,
    description,
    durationSeconds,
  };
}

export function createMetadataPoller(
  getVideo: () => HTMLVideoElement | null,
  onUpdate: (meta: PartialShortMetadata) => void,
): () => void {
  let attempts = 0;
  const id = window.setInterval(() => {
    attempts += 1;
    const meta = extractShortMetadata(getVideo());
    if (meta.title || meta.channelName || attempts > 20) {
      onUpdate(meta);
    }
    if (attempts > 20) window.clearInterval(id);
  }, 500);
  return () => window.clearInterval(id);
}
