# Architecture

ShortFence is a Manifest V3 WebExtension written in TypeScript and bundled with Vite (`scripts/build.mjs`). One codebase builds for Firefox/Zen (`dist/`, background event page) and Chrome (`dist-chrome/`, background service worker). A small `browser` polyfill (`src/shared/browser-polyfill.ts`) aliases `chrome.*`, so the same code runs in both.

## The pieces

```
background  ── owns storage, quota and the toolbar badge
   ▲   │
   │   └── typed messages (src/shared/messages.ts)
   │
content script on youtube.com ── detects Shorts, counts watching, draws the in-page UI
popup / settings page          ── read and change settings and history
```

### Background (`src/background/`)

- `quota.ts`: every read and write of the stored state, serialized through an async mutex (`src/shared/mutex.ts`) so several YouTube tabs can't race. Access checks, counting, settings, export and clearing all live here.
- `badge.ts`: the toolbar badge (Shorts left; grey, amber on the last one, red when out). An amber **!** instead when ShortFence has no access to youtube.com; `index.ts` refreshes it on `permissions.onAdded`/`onRemoved`.
- `youtube-time.ts`: YouTube time and breaks (see [GLOSSARY.md](../GLOSSARY.md)). Stored under its own key, `shortfence_ytime`, with its own mutex, so the frequent timer writes don't wake listeners of the main state. The pure logic (crediting reported time, sessions, breaks, views) is in `src/shared/youtube-time.ts`.
- `index.ts`: the message router.

The Shorts state is one object in `storage.local` under `shortfence_state`: settings plus counted Shorts grouped by local date (`src/shared/storage.ts`, `src/shared/types.ts`). Day keys use the local calendar date, and the allowance resets at local midnight.

### Content script (`src/content/`)

Runs at `document_start` on `www.youtube.com`.

| File | Job |
|---|---|
| `index.ts` | Wires everything together: watches the route, asks the background for access, starts and stops tracking. |
| `route.ts`, `active-video.ts` | Detects `/shorts/<id>` in YouTube's single-page app and finds the visible, playing `<video>`. |
| `watch-tracker.ts` | Adds up real playback time and fires once the counting rule is met (`src/shared/watch.ts`). |
| `metadata.ts` | Reads the title and channel of the Short that's on screen. |
| `shield.ts` | Briefly pauses and covers a Short while access is checked, so nothing plays before the limit is known. |
| `no-scroll.ts` | Optional "Block scrolling between Shorts". |
| `shorts-discovery.ts` | Hides Shorts shelves once the limit is reached. |
| `counter.ts` | The counters: the ring button docked above Like and the top-bar pill, their menus, and the count-up animation. Re-docks every 700ms because YouTube re-renders constantly, and falls back to a floating button if the Like button can't be found. |
| `menu.ts` | A reusable popup menu (see below). |
| `modals.ts` | The limit screen (`<dialog>`) and the screen-reader announcement when a Short is counted. |
| `youtube-time.ts` | YouTube time: reports in-front time to the background every 15 seconds (only while the tab is visible and focused), draws the YouTube timer pill (today's time, a live indicator in the chosen timer style, and a hover card for the session) and its two menus in the top bar, and shows the break screen, its "End your break?" confirmation and the "Break's over" toast. Breaks reach every tab through `storage.onChanged`. |
| `yt-theme.ts` | All in-page CSS, the quota ring, and animation helpers. Colors come from YouTube's own variables (`--yt-sys-color-baseline--*`, then the older `--yt-spec-*`), with fallbacks that follow `html[dark]`, so YouTube's light and dark themes just work. |

### Popup and settings (`src/popup/`, `src/options/`)

Plain TypeScript and CSS pages. The settings page has three tabs (Limit & rules, Activity, Data & privacy), saves each change immediately, and refreshes when storage changes in another tab.

Both pages show an "Allow on YouTube" banner when the browser withholds access to youtube.com (Firefox MV3 lets users switch host permissions off, and Chrome does the same with site access "On click"; then the content script runs only after the toolbar button is clicked, one tab at a time). The check and the request are in `src/shared/site-access.ts`. The content script ignores a second injection into the same page.

### Shared (`src/shared/`)

Types, settings defaults and validation, date helpers, CSV export, messages, and `icons.ts`. That file is generated from Material Symbols by `npm run icons`; don't edit it by hand.

## Browser features and fallbacks

The UI relies on built-in browser features rather than custom widgets. The manifests set the minimum versions (Firefox/Zen 147, Chrome 141) at which these are available. The gaps that remain within that range are covered like this:

| Feature | Used for | Fallback |
|---|---|---|
| Popover API + invoker commands (`commandfor`) | Counter menus | none needed at the minimum versions |
| CSS anchor positioning | Placing menus next to their button | script positioning (`menu.ts`) |
| `focusgroup` | Arrow keys in menus and settings tabs | small keyboard script in menus; `@microsoft/focusgroup-polyfill` on the settings page, loaded only when needed |
| `<dialog>` + `showModal()` | Limit screen, "Clear history" confirmation | none needed |
| `<input type="checkbox" switch>` | Switches in the popup and settings | `input-switch-polyfill`, loaded only when needed |
| `background-clip: border-area` | Drawing `<progress>` as a ring | a CSS mask (Firefox) |
| `overlay` / discrete `display` transitions | Exit animations of top-layer elements | scripted exit (`hidePopoverAnimated`) |
| `ariaNotify()` | Announcing a counted Short | a hidden live region |
| `moveBefore()` | Keeping an open menu open when YouTube moves the counter | plain re-insert (the menu closes) |
| `hidden="until-found"` | Making hidden settings tabs searchable | plain `hidden` |
| Scroll-driven animations | Fading the tab row's edges on narrow screens | no fade |

## Testing

`npm test` runs Vitest unit tests (quota logic, dates, CSV, URL parsing, messages, the no-scroll guard, and DOM pieces under jsdom). The YouTube integration is checked by hand in a real browser; `scripts/*-smoke.mjs` hold earlier smoke-test helpers.
