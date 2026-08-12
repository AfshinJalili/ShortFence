import { boundMediaDelta, hasReachedWatchThreshold } from "@shared/watch";
import type { PartialShortMetadata, Settings } from "@shared/types";
import { extractShortMetadata } from "./metadata";

export type WatchTrackerCallbacks = {
  onThreshold: (payload: {
    watchedSeconds: number;
    durationSeconds: number | null;
    metadata: PartialShortMetadata;
  }) => void;
  onProgress: (payload: {
    watchedSeconds: number;
    durationSeconds: number | null;
    completed: boolean;
    metadata: PartialShortMetadata;
  }) => void;
};

export class WatchTracker {
  private video: HTMLVideoElement | null = null;
  private sessionId: string | null = null;
  private raf = 0;
  private interval = 0;
  private lastMediaTime = 0;
  private lastWall = 0;
  private accumulated = 0;
  private counted = false;
  private settings: Pick<Settings, "minWatchSeconds" | "minWatchPercentage">;
  private readonly callbacks: WatchTrackerCallbacks;
  private readonly onPlay = (): void => this.kick();
  private readonly onPause = (): void => {
    this.sample();
  };
  private readonly onSeeking = (): void => {
    if (this.video) {
      this.lastMediaTime = this.video.currentTime;
      this.lastWall = performance.now();
    }
  };

  constructor(
    settings: Pick<Settings, "minWatchSeconds" | "minWatchPercentage">,
    callbacks: WatchTrackerCallbacks,
  ) {
    this.settings = settings;
    this.callbacks = callbacks;
  }

  updateSettings(
    settings: Pick<Settings, "minWatchSeconds" | "minWatchPercentage">,
  ): void {
    this.settings = settings;
  }

  setAlreadyCounted(value: boolean): void {
    this.counted = value;
  }

  getAccumulatedSeconds(): number {
    return this.accumulated;
  }

  getBoundVideo(): HTMLVideoElement | null {
    return this.video?.isConnected ? this.video : null;
  }

  beginSession(sessionId: string): void {
    if (this.sessionId === sessionId) return;
    this.sessionId = sessionId;
    this.accumulated = 0;
    this.counted = false;
    this.lastMediaTime = 0;
    this.lastWall = performance.now();
  }

  bind(video: HTMLVideoElement | null): void {
    if (this.video === video) {
      if (video && !video.paused) this.kick();
      return;
    }

    const previousAccumulated = this.accumulated;
    const previousCounted = this.counted;
    this.detachVideoOnly();
    this.video = video;
    this.accumulated = previousAccumulated;
    this.counted = previousCounted;
    this.lastMediaTime = video?.currentTime ?? 0;
    this.lastWall = performance.now();
    if (!video) return;
    video.addEventListener("play", this.onPlay);
    video.addEventListener("pause", this.onPause);
    video.addEventListener("seeking", this.onSeeking);
    video.addEventListener("seeked", this.onSeeking);
    this.kick();
  }

  unbind(): void {
    this.stopLoop();
    this.detachVideoOnly();
    this.sessionId = null;
    this.accumulated = 0;
    this.counted = false;
  }

  private detachVideoOnly(): void {
    if (this.video) {
      this.video.removeEventListener("play", this.onPlay);
      this.video.removeEventListener("pause", this.onPause);
      this.video.removeEventListener("seeking", this.onSeeking);
      this.video.removeEventListener("seeked", this.onSeeking);
    }
    this.video = null;
  }

  private kick(): void {
    this.lastWall = performance.now();
    if (this.video) this.lastMediaTime = this.video.currentTime;
    if (!this.raf) {
      const tick = (): void => {
        this.raf = 0;
        this.sample();
        if (this.video && !this.video.paused && !this.video.ended) {
          this.raf = window.requestAnimationFrame(tick);
        }
      };
      this.raf = window.requestAnimationFrame(tick);
    }
    if (!this.interval) {
      this.interval = window.setInterval(() => this.sample(), 250);
    }
  }

  private stopLoop(): void {
    if (this.raf) {
      window.cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    if (this.interval) {
      window.clearInterval(this.interval);
      this.interval = 0;
    }
  }

  private sample(): void {
    const video = this.video;
    if (!video || !video.isConnected) return;
    if (video.paused || video.ended) {
      this.lastWall = performance.now();
      this.lastMediaTime = video.currentTime;
      return;
    }
    if (document.visibilityState !== "visible") {
      this.lastWall = performance.now();
      this.lastMediaTime = video.currentTime;
      return;
    }
    const rect = video.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;

    const now = performance.now();
    const wallDelta = (now - this.lastWall) / 1000;
    if (wallDelta <= 0) return;

    let delta = boundMediaDelta(
      this.lastMediaTime,
      video.currentTime,
      wallDelta,
    );

    // Shorts often stall reported media time during loops/seamless swaps.
    // If the element is audibly/visibly playing, count bounded wall time.
    if (delta <= 0 && !video.paused && wallDelta < 1) {
      const jumpedBack = video.currentTime + 0.35 < this.lastMediaTime;
      if (jumpedBack) {
        delta = Math.min(wallDelta, 0.3);
      } else if (Math.abs(video.currentTime - this.lastMediaTime) < 0.01) {
        delta = Math.min(wallDelta, 0.3);
      }
    }

    this.lastWall = now;
    this.lastMediaTime = video.currentTime;
    if (delta <= 0) return;

    this.accumulated += delta;
    const duration =
      Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null;
    const metadata = extractShortMetadata(video);
    const completed = duration !== null && this.accumulated / duration >= 0.95;

    if (
      !this.counted &&
      hasReachedWatchThreshold({
        accumulatedActiveSeconds: this.accumulated,
        durationSeconds: duration,
        minWatchSeconds: this.settings.minWatchSeconds,
        minWatchPercentage: this.settings.minWatchPercentage,
      })
    ) {
      this.counted = true;
      this.callbacks.onThreshold({
        watchedSeconds: this.accumulated,
        durationSeconds: duration,
        metadata,
      });
    } else if (this.counted) {
      this.callbacks.onProgress({
        watchedSeconds: this.accumulated,
        durationSeconds: duration,
        completed,
        metadata,
      });
    }
  }
}
