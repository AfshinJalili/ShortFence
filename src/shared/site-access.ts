// Site access: whether the browser lets ShortFence run on youtube.com.
// Firefox MV3 (and Chrome with site access set to "On click") can withhold
// host permissions; then the content script only runs after the toolbar
// button is clicked, one tab at a time. We check and ask for it here.

export const YOUTUBE_ORIGINS = ["https://www.youtube.com/*"];

export async function hasSiteAccess(): Promise<boolean> {
  try {
    return await browser.permissions.contains({ origins: YOUTUBE_ORIGINS });
  } catch {
    // Can't tell: don't nag.
    return true;
  }
}

/** Must be called straight from a user gesture (no await before it). */
export function requestSiteAccess(): Promise<boolean> {
  return browser.permissions.request({ origins: YOUTUBE_ORIGINS }).catch(() => false);
}
