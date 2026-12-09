const SHIELD_ID = "shortfence-early-shield";

export function showEarlyShield(): void {
  if (document.getElementById(SHIELD_ID)) {
    pauseAllVideos();
    return;
  }
  const el = document.createElement("div");
  el.id = SHIELD_ID;
  el.setAttribute("aria-hidden", "true");
  el.style.cssText =
    "position:fixed;inset:0;z-index:2147483645;background:var(--yt-sys-color-baseline--base-background, var(--yt-spec-base-background, #0f0f0f));opacity:0.96;";
  (document.documentElement || document).appendChild(el);
  pauseAllVideos();
}

export function hideEarlyShield(): void {
  document.getElementById(SHIELD_ID)?.remove();
}

export function isEarlyShieldVisible(): boolean {
  return Boolean(document.getElementById(SHIELD_ID));
}

export function pauseAllVideos(): void {
  for (const video of document.querySelectorAll("video")) {
    try {
      video.pause();
    } catch {
      // ignore
    }
  }
}

export function createPlaybackGuard(shouldBlock: () => boolean): () => void {
  const pause = (event: Event): void => {
    if (!shouldBlock()) return;
    const video = event.target;
    if (!(video instanceof HTMLVideoElement)) return;
    video.pause();
  };
  document.addEventListener("play", pause, true);
  document.addEventListener("playing", pause, true);
  const timer = window.setInterval(() => {
    if (!shouldBlock()) return;
    pauseAllVideos();
  }, 200);
  return () => {
    document.removeEventListener("play", pause, true);
    document.removeEventListener("playing", pause, true);
    window.clearInterval(timer);
  };
}
