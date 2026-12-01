# ShortFence

Local-first Firefox/Zen **and Chrome** WebExtension that limits and tracks YouTube Shorts.

ShortFence detects Shorts you actually watch, enforces a daily distinct-video quota (default **5**), can block feed scrolling between Shorts, and keeps private viewing history in `browser.storage.local` / `chrome.storage.local`.

## Privacy

- No backend, analytics, telemetry, accounts, or API keys
- No YouTube Data API calls
- No remote fonts, scripts, or logging
- Watch metadata stays in local extension storage on your device
- Export/clear are local only

Collected per counted Short (when available): video id/url, title, channel fields, description snippet, duration, timestamps, active watch totals, completion flag.

Not collected: comments, cookies, account data, recommendations feed, transcripts, or unrelated browsing.

## Architecture

- **Background:** owns storage, quota, badge, typed message handlers, serialized mutations via async mutex
  - Firefox/Zen: MV3 `background.scripts` (event page) → `dist/`
  - Chrome: MV3 `background.service_worker` → `dist-chrome/`
- **Content script (`document_start` on youtube.com):** SPA route detection, active `<video>` selection, watch accumulation, early shield, blocking overlay, optional no-scroll guard
  - YouTube-native UI (`counter.ts`, `modals.ts`, `yt-theme.ts`): quota ring above the Like button (floating fallback if the action rail isn't found), optional top-bar pill, dropdown menu, bottom-left snackbar, limit-reached screen. Colors come from YouTube's own CSS variables.
- **Popup / options pages:** status, settings, history, JSON/CSV export
- **Shared modules:** date/quota/settings/storage/message types — unit tested without YouTube

A tiny `browser` polyfill aliases `chrome.*` so one codebase runs on both engines. Message handlers use `sendResponse` + `return true` for Chrome compatibility.

Timezone note: daily keys use the local calendar date (`YYYY-MM-DD` via `getFullYear/getMonth/getDate`). After a timezone change, a new local date may start earlier/later than expected; existing records remain intact and are not rewritten.

## Icons

The icon source is `public/icons/icon.svg` (48px+) and `public/icons/icon-small.svg` (16/32px). Regenerate the PNGs with:

```bash
for s in 48 96 128; do rsvg-convert -w $s -h $s public/icons/icon.svg -o public/icons/icon-$s.png; done
for s in 16 32; do rsvg-convert -w $s -h $s public/icons/icon-small.svg -o public/icons/icon-$s.png; done
```

## Browser support

The UI is built on current platform features rather than custom widgets: popover menus opened by invoker commands and placed with CSS anchor positioning, a native modal `<dialog>` for the limit screen, `<progress>` rings, `<input type="checkbox" switch>`, `light-dark()` colors, and `ariaNotify()` announcements. The manifests set the matching minimums: **Firefox/Zen 147+** and **Chrome 141+**. Within that range, gaps are handled with fallbacks: a small keyboard script where `focusgroup` is missing, `input-switch-polyfill` (loaded only where `switch` is unsupported), a mask where `background-clip: border-area` is missing, and a scripted exit animation where `overlay` transitions are missing.

## Requirements

- Node.js 20+ recommended
- npm
- Zen Browser, Firefox, or Chrome/Chromium for temporary loading

## Setup

```bash
npm install
```

## Commands

```bash
npm run build         # -> dist/ (Firefox) + dist-chrome/ (Chrome)
npm run typecheck
npm test
npm run lint:webext   # web-ext lint on Firefox dist/
npm run package       # Firefox + Chrome zips in web-ext-artifacts/
npm run web-ext:run   # Firefox/Zen via web-ext
npm run chrome:run    # Chrome via web-ext chromium target
```

Zen executable override:

```bash
ZEN_FIREFOX_BIN="/path/to/zen" npm run web-ext:run
```

Chrome binary override:

```bash
CHROME_BIN="/usr/bin/google-chrome" npm run chrome:run
```

## Load temporarily

### Firefox / Zen

1. `npm run build`
2. Open `about:debugging#/runtime/this-firefox`
3. **Load Temporary Add-on…** → `dist/manifest.json`

### Chrome

1. `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode**
4. **Load unpacked** → `dist-chrome/`

## Packaging

```bash
npm run package
```

Artifacts:

- `web-ext-artifacts/shortfence-<version>.zip` (Firefox/Zen)
- `web-ext-artifacts/shortfence-chrome-<version>.zip` (Chrome)

Unsigned packages are for development/testing. Permanent Firefox install generally needs Mozilla signing. Chrome Web Store publishing is separate from this repo’s GitHub release zips.

## What counts as “watched”

A Short counts when active playback reaches the earlier of:

- configured minimum active seconds (default **5**)
- configured minimum percentage of duration (default **30%**)

Only while:

- the active Short video is playing
- the document is visible
- the video is visible/connected
- progress is real playback (seek jumps are ignored)

Same `videoId` costs at most one quota slot per local day.

## Daily reset

Allowance resets at local midnight. Historical records are kept (subject to retention, default 90 days). The UI shows the next reset time.

## Known limitations

- YouTube’s DOM/controls change often. Active-video selection, metadata scraping, and next/previous control blocking are best-effort with fallbacks.
- No-scroll mode cannot perfectly stop every internal YouTube navigation path; a route guard restores/blocks when possible.
- This extension cannot control the native YouTube mobile apps.
- Users can disable/uninstall their own extension at any time.
- Multi-tab races are serialized in the background script; extremely unusual storage failures refuse unsafe overwrites.

## Manual verification checklist

Verified in web-ext Zen soak (2026-08-12) unless noted:

- [x] Direct Short open detected
- [x] Paused Short stays paused (no auto-resume fight)
- [x] Next Short blocked after limit (full-page overlay)
- [x] Two YouTube tabs both see exhaustion / block
- [x] Home hides Shorts rails when exhausted
- [x] New local date starts fresh allowance (unit tests)
- [x] Chrome unpacked load / process smoke (1.1.0)
- [ ] Normal YouTube pages unchanged
- [ ] In-app navigation to another Short detected
- [ ] Merely appearing does not count
- [ ] 5th qualifying Short remains playable
- [ ] Limit screen "Watch something longer" / "Back to Home" buttons work
- [ ] Leaving `/shorts/` removes overlay/guards
- [ ] No-scroll blocks feed navigation
- [ ] No-scroll still allows typing / nested panel scroll
- [ ] Popup totals match history
- [ ] JSON/CSV export look correct
- [ ] Clear-history confirmation works

## Later

- AMO / Mozilla signing for permanent Firefox install
- Chrome Web Store listing
- Optional sync or topic tags (keep local-first default)

## Rename

Product strings are centralized in `src/shared/brand.ts` (`PRODUCT_NAME`, `PRODUCT_ID`) plus `public/manifest.firefox.json` / `public/manifest.chrome.json`.
