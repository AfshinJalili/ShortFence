# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People who want to cut down on YouTube Shorts without quitting YouTube. They install ShortFence from the Firefox (including Zen) or Chrome add-on stores, so they are strangers to the project: the extension has to explain itself on first contact. Most time is spent on youtube.com, where the counter lives; the settings page is a place they visit occasionally, mainly to change their daily limit or rules.

## Product Purpose

ShortFence limits how many distinct YouTube Shorts a person can watch per day (default 5), counts only Shorts actually watched, and blocks further Shorts until local midnight. Success is a user who sets a limit once, trusts the count, and watches fewer Shorts.

## Positioning

Local-first and private: no account, no backend, no analytics, no network calls. The limit is enforced inside YouTube itself with a counter that looks like part of YouTube (above the Like button and in the top bar), rather than a generic site blocker.

## Operating Context

- Content script on youtube.com: counter in the Shorts action rail and the masthead, a menu with today's list and quick toggles, a toast when a Short is counted, and a full-screen limit screen.
- YouTube timer in the masthead (next to the Shorts pill; today's time live, session on hover, four timer styles) with a "Take a break" button; a full-screen break screen on every YouTube tab during a break, and a "Break's over" toast. Terms in GLOSSARY.md.
- Toolbar popup: today's count, YouTube time and breaks, quick toggles, daily limit.
- Settings page (options page, opens in a tab): the place for rules and data. Users come here mostly to change their limit or rules; stats are secondary.

## Capabilities and Constraints

- Settings: daily limit (0-100), minimum active watch seconds (1-120), minimum watched percentage (1-100), history retention days (1-3650), block scrolling between Shorts, show counter in YouTube's top bar, show YouTube timer, timer style (minute ring/heartbeat/live seconds/pulse line), suggest a break after (15/30/45/60 min or never), debug logging. Reset to defaults.
- YouTube time: in-front time per day and per session (a session ends after 10 minutes away or a break). Breaks of 15 min, 30 min, 1 hour, 2 hours or the rest of today pause every YouTube tab; ending one early takes one confirmation. Never blocks unless the user starts a break.
- Data: per-Short history (title, channel, duration, watch time, completion, dates), last 7 days counts, totals, top channels, YouTube time per day. Export JSON (includes YouTube time) and CSV; clear history.
- All data lives in extension local storage on the device.
- Runs in Firefox/Zen 147+ and Chrome 141+ (MV3).

## Brand Commitments

- Name: ShortFence.
- Icon: red rounded square with a white quota ring and play triangle.
- The in-YouTube UI deliberately matches YouTube's own look (Roboto, YouTube's red and greys, its CSS variables) so it feels native there.

## Evidence on Hand

No user counts, reviews, testimonials or store ratings exist. Do not invent any.

## Product Principles

- Settings first: the limit and rules must be reachable and changeable in seconds.
- Honest counting: always show what counts as a watched Short and why.
- Private by design: never imply data leaves the device.
- Feel native to YouTube, not like a productivity app bolted on.

## Accessibility & Inclusion

Keyboard-operable throughout, visible focus, respects reduced motion, light and dark themes.
