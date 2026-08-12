import type { PartialShortMetadata } from "@shared/types";

function textOf(el: Element | null | undefined): string | null {
  if (!el) return null;
  const text = el.textContent?.trim() ?? "";
  return text || null;
}

function firstText(selectors: string[]): string | null {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    const t = textOf(el);
    if (t) return t;
  }
  return null;
}

function firstHref(selectors: string[]): string | null {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el instanceof HTMLAnchorElement && el.href) return el.href;
  }
  return null;
}

export function extractShortMetadata(
  video: HTMLVideoElement | null,
): PartialShortMetadata {
  const title =
    firstText([
      "ytd-reel-video-renderer[is-active] h2",
      "ytd-reel-player-header-renderer h2",
      "#reel-video-header h2",
      "h2.ytd-reel-player-header-renderer",
      "yt-formatted-string.ytd-reel-player-header-renderer",
    ]) ??
    document
      .querySelector('meta[name="title"]')
      ?.getAttribute("content")
      ?.trim() ??
    null;

  let channelName = firstText([
    "ytd-reel-player-header-renderer #channel-name a",
    "ytd-reel-player-header-renderer ytd-channel-name a",
    "#channel-name a",
    "ytd-reel-video-renderer[is-active] #channel-name a",
  ]);

  const channelUrl = firstHref([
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
