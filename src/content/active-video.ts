function isVisible(el: Element): boolean {
  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 40 && rect.height > 40;
}

function centerDistance(el: Element): number {
  const rect = el.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const vx = window.innerWidth / 2;
  const vy = window.innerHeight / 2;
  return Math.hypot(cx - vx, cy - vy);
}

function inShortsContext(el: Element): boolean {
  let node: Element | null = el;
  while (node) {
    const tag = node.tagName.toLowerCase();
    const id = node.id?.toLowerCase() ?? "";
    const cls = typeof node.className === "string" ? node.className.toLowerCase() : "";
    if (
      tag.includes("reel") ||
      id.includes("shorts") ||
      id.includes("reel") ||
      cls.includes("reel") ||
      cls.includes("shorts")
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return location.pathname.startsWith("/shorts/");
}

export function findActiveShortsVideo(
  preferred: HTMLVideoElement | null = null,
): HTMLVideoElement | null {
  if (
    preferred &&
    preferred.isConnected &&
    isVisible(preferred) &&
    inShortsContext(preferred)
  ) {
    return preferred;
  }

  const videos = [...document.querySelectorAll("video")].filter(
    (v): v is HTMLVideoElement => v instanceof HTMLVideoElement && v.isConnected,
  );
  if (videos.length === 0) return null;

  const scored = videos
    .filter((v) => isVisible(v))
    .map((video) => {
      let score = 0;
      if (inShortsContext(video)) score += 50;
      if (!video.paused && !video.ended) score += 40;
      if (video.readyState >= 2) score += 10;
      if (preferred && video === preferred) score += 25;
      const dist = centerDistance(video);
      score += Math.max(0, 40 - dist / 20);
      const rect = video.getBoundingClientRect();
      score += Math.min(20, (rect.width * rect.height) / 40000);
      return { video, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.video ?? videos.find(isVisible) ?? videos[0] ?? null;
}
