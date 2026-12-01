# Chrome Web Store listing

Copy these into the Developer Dashboard. Images are in this folder.

## Store listing tab

**Name** (from the manifest): ShortFence

**Summary** (max 132 characters):

> A daily limit for YouTube Shorts that lives inside YouTube. Native-looking counter, blocks Shorts after your limit, no tracking.

**Description:**

```
ShortFence puts a daily limit on YouTube Shorts, right inside YouTube.

HOW IT WORKS
• A counter appears above the Like button on every Short, showing how many you've watched today (for example 3/5). Its ring turns amber on your last Short and red at the limit.
• An optional counter in YouTube's top bar shows your count on every YouTube page.
• When a Short is counted, both counters animate to the new number. No pop-ups.
• Once you reach your limit, Shorts are blocked until local midnight, with a quick way back to longer videos.
• Optional: block scrolling from one Short to the next.

ONLY SHORTS YOU ACTUALLY WATCH COUNT
A Short counts after you've watched it for a few seconds or a share of its length (5 seconds or 30% by default, whichever comes first). Scrolling past or seeking doesn't count, and the same Short never counts twice in a day.

SETTINGS AND HISTORY
Set your daily limit (0 to 100), adjust the counting rule, see the last 7 days against your limit and your most-watched channels, and browse your history. Download it as JSON or CSV, or clear it at any time.

PRIVATE BY DESIGN
Everything stays in your browser's extension storage. No account, no server, no analytics, no tracking. ShortFence only runs on youtube.com and doesn't affect the YouTube mobile apps.

Open source: https://github.com/AfshinJalili/ShortFence
```

**Category:** Productivity → Tools (or Workflow & Planning)
**Language:** English

**Graphic assets:**
- Store icon: `store-icon-128.png`
- Screenshots (1280×800): `screenshot-1-counter.png` … `screenshot-5-popup.png` (screenshots use sample data)
- Small promo tile (440×280): `promo-small-440x280.png`

**Homepage URL:** https://github.com/AfshinJalili/ShortFence
**Support URL:** https://github.com/AfshinJalili/ShortFence/issues

## Privacy tab

**Single purpose:**

> ShortFence limits how many YouTube Shorts the user watches per day: it counts Shorts watched on youtube.com, shows the count inside YouTube, and blocks Shorts after the user's daily limit until local midnight.

**Permission justifications:**
- **storage:** Saves the user's settings and their history of counted Shorts locally on the device so the daily count and limit persist across tabs and restarts.
- **Host permission (https://www.youtube.com/\*):** The content script runs only on YouTube to detect when a Short is being watched, display the counter in the Shorts player and top bar, and block Shorts once the daily limit is reached.

**Remote code:** No, I am not using remote code.

**Data usage:** ShortFence does not collect or transmit any user data; everything is stored locally and never leaves the device. Leave every data type unchecked, and tick the three certifications (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:** https://github.com/AfshinJalili/ShortFence/blob/main/PRIVACY.md
