const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function extractShortsVideoId(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  if (parts[0] !== "shorts") return null;
  const id = parts[1];
  if (!id || !VIDEO_ID_RE.test(id)) return null;
  return id;
}

export function isShortsPath(pathname: string): boolean {
  return extractShortsVideoId(pathname) !== null;
}

export function shortsUrl(videoId: string): string {
  return `https://www.youtube.com/shorts/${videoId}`;
}

export function extractShortsVideoIdFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname !== "www.youtube.com" && u.hostname !== "youtube.com" && u.hostname !== "m.youtube.com") {
      return null;
    }
    return extractShortsVideoId(u.pathname);
  } catch {
    return null;
  }
}
