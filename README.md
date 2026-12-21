<p align="center">
  <img src="docs/images/icon.png" width="96" height="96" alt="ShortFence icon">
</p>

<h1 align="center">ShortFence</h1>

<p align="center">
  A daily limit for YouTube Shorts that lives inside YouTube.<br>
  For Firefox, Zen and Chrome. Local-first: no account, no server, no analytics.
</p>
<p align="center">
  <a href="https://github.com/AfshinJalili/ShortFence/blob/media/promo.mp4">
    <img src="https://github.com/AfshinJalili/ShortFence/raw/media/preview.gif" width="720" alt="ShortFence promo video">
  </a>
</p>
<p align="center">
  <a href="https://github.com/AfshinJalili/ShortFence/blob/media/promo.mp4">Watch with sound</a> · <a href="https://github.com/AfshinJalili/ShortFence/blob/media/promo-vertical.mp4">Vertical version</a>
</p>


---

ShortFence counts the Shorts you actually watch and stops you after your daily limit (5 by default) until local midnight. The counter sits right where you're looking: a ring above the Like button and a pill in YouTube's top bar, both styled to look like part of YouTube.

| Counter menu above the Like button | Limit reached |
|---|---|
| <img src="docs/images/counter-menu.png" width="300" alt="Counter menu showing 1 of 5 Shorts, today's list and quick toggles"> | <img src="docs/images/limit-screen.png" width="420" alt="Limit screen: That's your 1 for today, with Watch something longer and Back to Home buttons"> |

## Features

- **A counter in the Shorts player.** A round button above Like shows how many Shorts you've watched, with the limit in small type inside (`3/5`). Its ring fills as you go: white normally, amber on your last Short, red at the limit.
- **A counter in YouTube's top bar** on every YouTube page, next to the Create button (can be turned off).
- **The count animates instead of popping a notification.** When a Short is counted, both counters pulse once and the number flips to the new value. With reduced motion turned on, it's a simple crossfade. Screen readers hear "Short counted, 2 left today".

  <img src="docs/images/count-animation.png" alt="Frames of the top-bar counter animating from 3 of 5 to 4 of 5 and turning amber">

- **A quick menu** from either counter: Shorts left, reset time, today's watch time, the Shorts you watched today, and toggles.
- **A limit screen** when you're out: Shorts are blocked until midnight, with a way back to longer videos.
- **A timer for all of YouTube** in the top bar showing today's time, live, with a gentle **Take a break** button next to it. Hover it to see the current session. It counts only while YouTube is the window you're using, and a session ends after 10 minutes away. Pick how it shows it's running: a minute ring, a heartbeat, live seconds or a pulse line. After 30 minutes in one session (adjustable, or never) the button grows a label; nothing is blocked until you choose a break.
- **Breaks:** pick 15 minutes, 30 minutes, 1 hour, 2 hours or the rest of today, and YouTube pauses in every tab behind a calm break screen. You can end a break early after one confirmation, and the timer starts fresh when you're back.
- **Optional scroll block:** stay on the Short you opened instead of swiping to the next one.
- **A settings page** with the limit and rules up front, plus your activity and data on their own tabs.
- **Private by design.** Everything stays in your browser's extension storage. Export it as JSON or CSV, or clear it any time.

## Settings

Open it from the toolbar popup ("Settings & history") or the counter menu.

<img src="docs/images/settings.png" alt="Settings page, Limit and rules tab: a segmented ring with minus and plus buttons around the number 5, and a list of rules with switches">

- **Limit & rules:** set your daily limit with − / + on the ring (one segment per allowed Short) or type a number. Every change saves immediately.
  - **Block scrolling between Shorts:** stay on the Short you opened.
  - **Counter in YouTube's top bar:** show or hide the top-bar pill.
  - **Show YouTube timer:** show or hide the timer and its "Take a break" button.
  - **Timer style:** minute ring (default), heartbeat, live seconds or pulse line.
  - **Suggest a break after:** when "Take a break" grows a label (15, 30, 45 or 60 minutes, or never; default 30).
  - **When a Short counts:** after N seconds or N% of its length, whichever comes first (default 5 seconds or 30%).
  - **Keep history for:** older Shorts are deleted automatically (default 90 days).
  - **Debug logging:** writes details to the browser console.
- **Activity:** the last 7 days against your limit, your time on YouTube for the last 7 days, your top channels, and the full history of counted Shorts.
- **Data & privacy:** download your history as JSON or CSV, or clear it.

<details>
<summary>Activity tab and toolbar popup</summary>

<img src="docs/images/activity.png" alt="Activity tab: 7-day bar chart with a dashed limit line, top channels with bars, and a history table">

<img src="docs/images/popup.png" width="320" alt="Toolbar popup: ring showing 3 of 5, toggles, daily limit, and today's Shorts">

</details>

Screenshots use sample data.

## What counts as "watched"

A Short counts when real playback reaches the earlier of the minimum seconds or the minimum percentage of its length. Playback only counts while the Short is playing, the tab is visible, and the video is on screen; seeking doesn't count. The same Short costs at most one slot per day. The allowance resets at local midnight.

## Install

**Firefox and Zen:** install from [addons.mozilla.org](https://addons.mozilla.org/firefox/addon/shortfence/). It updates itself.

**Chrome:** coming to the Chrome Web Store. Until then, build it yourself:

```bash
git clone https://github.com/AfshinJalili/ShortFence.git
cd ShortFence
npm install
npm run package   # -> web-ext-artifacts/shortfence-<version>.zip (Firefox/Zen) and shortfence-chrome-<version>.zip
```

- **Zen or Firefox, permanently:** Zen lets you install unsigned add-ons, so ShortFence can load automatically every time you open it. See [docs/install-zen.md](docs/install-zen.md).
- **Firefox or Zen, for one session:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on…** and pick `dist/manifest.json`.
- **Chrome:** open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick `dist-chrome/`.

## Privacy

Full policy: [PRIVACY.md](PRIVACY.md).

- No backend, analytics, telemetry, account, or API keys.
- No YouTube Data API calls and no remote fonts or scripts.
- Stored per counted Short: video id and URL, title, channel, description snippet, duration, timestamps, watch time, and whether you finished it.
- Stored for the YouTube timer: minutes on YouTube per day, the current session, and any break you started. No URLs or titles.
- Not collected: comments, cookies, account data, recommendations, transcripts, or other browsing.

## Browser support

Firefox and Zen 147+, Chrome 141+. The UI uses built-in browser features instead of custom widgets: popover menus, a native modal `<dialog>`, `<progress>` rings, native switches and `light-dark()` colors. Where a browser lacks something, a small fallback fills in. See [docs/architecture.md](docs/architecture.md#browser-features-and-fallbacks).

## Development

Requires Node.js 20+.

```bash
npm install
npm run build         # dist/ (Firefox) + dist-chrome/ (Chrome)
npm run typecheck
npm test
npm run lint:webext   # Mozilla's add-on linter on dist/
npm run package       # zips in web-ext-artifacts/
npm run web-ext:run   # run in Firefox/Zen (ZEN_FIREFOX_BIN=/path/to/zen to pick the binary)
npm run chrome:run    # run in Chrome (CHROME_BIN=/path/to/chrome)
npm run icons         # regenerate src/shared/icons.ts from Material Symbols
```

- How the code is organized: [docs/architecture.md](docs/architecture.md)
- Product brief (who it's for, principles): [PRODUCT.md](PRODUCT.md)
- Design system (colors, type, components, motion): [DESIGN.md](DESIGN.md)

**Releasing:** publishing to both stores is automatic. Bump the version and push the tag:

```bash
npm version patch          # or minor / major: updates package.json and both manifests, commits, tags vX.Y.Z
git push --follow-tags
```

The tag starts `.github/workflows/publish.yml`:

- **Firefox:** tests, builds and lints, then submits the add-on and its source code to addons.mozilla.org for review, and creates a GitHub release with the Firefox, Chrome and source zips. It needs the repository secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` from [AMO's API key page](https://addons.mozilla.org/en-US/developers/addon/api/key/).
- **Chrome:** uploads the Chrome package to the Chrome Web Store and submits it for review. It needs one-time setup; see [docs/chrome-web-store.md](docs/chrome-web-store.md).

Both skip a version that's already in their store, and commit messages since the previous tag become the release notes. The Firefox listing (`amo/metadata.json`, icon, and screenshots) is synced via `scripts/amo-sync-listing.mjs`; `store/chrome/` keeps the Chrome Web Store copy and images.

**Icons:** UI icons come from Google's [Material Symbols](https://fonts.google.com/icons) (Rounded, Apache-2.0) via `@material-symbols/svg-400`. `scripts/gen-icons.mjs` copies the ones we use into `src/shared/icons.ts`; add a name there and run `npm run icons`. The app icon is `public/icons/icon.svg` (and `icon-small.svg` for 16/32px). Regenerate its PNGs with:

```bash
for s in 48 96 128; do rsvg-convert -w $s -h $s public/icons/icon.svg -o public/icons/icon-$s.png; done
for s in 16 32; do rsvg-convert -w $s -h $s public/icons/icon-small.svg -o public/icons/icon-$s.png; done
```

**Renaming:** product strings live in `src/shared/brand.ts` and the two manifests in `public/`.

## Known limitations

- YouTube changes its page often. Finding the Like button, reading titles and blocking navigation are best-effort; if the counter can't find its spot above Like, it floats at the bottom right instead.
- Scroll blocking can't stop every internal YouTube navigation path.
- It can't affect the YouTube mobile apps, and you can always disable your own extension.

## Roadmap

- Chrome Web Store listing (see [docs/chrome-web-store.md](docs/chrome-web-store.md))
- Optional sync, while keeping local-first as the default

## License

MIT, see [LICENSE](LICENSE). Material Symbols icons are © Google, Apache-2.0.
