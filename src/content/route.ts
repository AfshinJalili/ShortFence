import { extractShortsVideoId } from "@shared/shorts-url";

export type RouteState = {
  isShorts: boolean;
  videoId: string | null;
  href: string;
};

export function readRoute(locationLike: Location | URL = location): RouteState {
  const videoId = extractShortsVideoId(locationLike.pathname);
  return {
    isShorts: videoId !== null,
    videoId,
    href: locationLike.href,
  };
}

export type RouteListener = (route: RouteState) => void;

export function createRouteWatcher(onChange: RouteListener): () => void {
  let lastHref = location.href;
  let lastId = readRoute().videoId;

  const emit = (): void => {
    const route = readRoute();
    if (route.href === lastHref && route.videoId === lastId) return;
    lastHref = route.href;
    lastId = route.videoId;
    onChange(route);
  };

  const onYtNavigate = (): void => {
    queueMicrotask(emit);
  };

  document.addEventListener("yt-navigate-finish", onYtNavigate);
  document.addEventListener("yt-page-data-updated", onYtNavigate);
  window.addEventListener("popstate", emit);

  const poll = window.setInterval(() => {
    if (location.href !== lastHref) emit();
  }, 400);

  const observer = new MutationObserver(() => {
    if (location.href !== lastHref) emit();
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  emit();

  return () => {
    document.removeEventListener("yt-navigate-finish", onYtNavigate);
    document.removeEventListener("yt-page-data-updated", onYtNavigate);
    window.removeEventListener("popstate", emit);
    window.clearInterval(poll);
    observer.disconnect();
  };
}
