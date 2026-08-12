export type WatchThresholdInput = {
  accumulatedActiveSeconds: number;
  durationSeconds: number | null;
  minWatchSeconds: number;
  minWatchPercentage: number;
};

export function hasReachedWatchThreshold(input: WatchThresholdInput): boolean {
  const { accumulatedActiveSeconds, durationSeconds, minWatchSeconds, minWatchPercentage } =
    input;
  if (accumulatedActiveSeconds >= minWatchSeconds) return true;
  if (
    durationSeconds !== null &&
    durationSeconds > 0 &&
    accumulatedActiveSeconds / durationSeconds >= minWatchPercentage / 100
  ) {
    return true;
  }
  return false;
}

export function boundMediaDelta(
  previousTime: number,
  currentTime: number,
  wallDeltaSeconds: number,
  maxSpeed = 1.25,
): number {
  if (!Number.isFinite(previousTime) || !Number.isFinite(currentTime)) return 0;
  if (!Number.isFinite(wallDeltaSeconds) || wallDeltaSeconds <= 0) return 0;
  const mediaDelta = currentTime - previousTime;
  if (mediaDelta <= 0) return 0;
  const maxAllowed = wallDeltaSeconds * maxSpeed;
  if (mediaDelta > maxAllowed) return 0;
  return mediaDelta;
}

export function watchedPercentage(
  watchedSeconds: number,
  durationSeconds: number | null,
): number | null {
  if (durationSeconds === null || durationSeconds <= 0) return null;
  return Math.min(100, (watchedSeconds / durationSeconds) * 100);
}
