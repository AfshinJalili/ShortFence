---
name: ShortFence
description: A daily Shorts limit that lives inside YouTube and looks like part of it.
colors:
  quota-red: "#ff0033"
  last-amber: "#ffb020"
  focus-blue: "#065fd4"
  focus-blue-dark: "#3ea6ff"
  danger: "#cc0000"
  danger-dark: "#ff4e45"
  danger-tint: "#fde7e9"
  danger-tint-dark: "#3a1418"
  saved-green: "#2ba640"
  saved-green-dark: "#4cc764"
  canvas: "#ffffff"
  canvas-dark: "#0f0f0f"
  ink: "#0f0f0f"
  ink-dark: "#f1f1f1"
  muted: "#606060"
  muted-dark: "#aaaaaa"
  raised: "#f2f2f2"
  raised-dark: "#212121"
  menu-surface-dark: "#282828"
  tonal: "rgb(0 0 0 / 0.05)"
  tonal-dark: "rgb(255 255 255 / 0.1)"
  tonal-hover: "rgb(0 0 0 / 0.1)"
  tonal-hover-dark: "rgb(255 255 255 / 0.2)"
  line: "rgb(0 0 0 / 0.1)"
  line-dark: "rgb(255 255 255 / 0.12)"
  track: "rgb(0 0 0 / 0.1)"
  track-dark: "rgb(255 255 255 / 0.16)"
  chart-bar: "#cfcfcf"
  chart-bar-dark: "#3f3f3f"
  switch-off: "#909090"
  switch-off-dark: "#717171"
typography:
  display:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "56px"
    fontWeight: 700
    lineHeight: "60px"
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: "32px"
  brand:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "28px"
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 500
    lineHeight: "24px"
  section:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: "22px"
  body:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  body-strong:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: "20px"
  body-sm:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: "18px"
  label:
    fontFamily: "Roboto, YouTube Sans, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "18px"
rounded:
  focus: "4px"
  field: "8px"
  surface: "12px"
  pill: "18px"
  circle: "50%"
spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
  page-end: "64px"
components:
  button-pill-tonal:
    backgroundColor: "{colors.tonal}"
    textColor: "{colors.ink}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-pill-tonal-hover:
    backgroundColor: "{colors.tonal-hover}"
  button-pill-danger:
    backgroundColor: "transparent"
    textColor: "{colors.danger}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-pill-danger-hover:
    backgroundColor: "{colors.danger-tint}"
  button-pill-danger-fill:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.canvas}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-pill-inverse:
    backgroundColor: "{colors.ink-dark}"
    textColor: "{colors.canvas-dark}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "36px"
  button-round:
    backgroundColor: "{colors.tonal}"
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    size: "48px"
  button-round-hover:
    backgroundColor: "{colors.tonal-hover}"
  counter-pill:
    backgroundColor: "{colors.tonal-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.body-strong}"
    rounded: "{rounded.pill}"
    padding: "0 14px 0 8px"
    height: "36px"
  input-unit:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.field}"
    padding: "0 10px"
    width: "64px"
    height: "36px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    typography: "{typography.section}"
    padding: "12px 8px 14px"
  tab-selected:
    textColor: "{colors.ink}"
  menu:
    backgroundColor: "{colors.menu-surface-dark}"
    textColor: "{colors.ink-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.surface}"
    padding: "8px 0"
    width: "300px"
  menu-item:
    backgroundColor: "transparent"
    textColor: "{colors.ink-dark}"
    padding: "0 16px"
    height: "40px"
  menu-item-hover:
    backgroundColor: "{colors.tonal-dark}"
  dialog:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    rounded: "{rounded.surface}"
    padding: "24px"
    width: "400px"
---

# Design System: ShortFence

## Overview

**Creative North Star: "The Fence Inside the House"**

ShortFence does not arrive as a productivity app with its own brand world. It builds its fence out of YouTube's own materials: Roboto, YouTube's near-black and off-white grounds, its translucent tonal chips, pill buttons, underline tabs and settings rows with switches. Inside youtube.com the content script reads YouTube's own colour variables (`--yt-sys-color-baseline--*`, then the older `--yt-spec-*`), so the counter follows whatever theme YouTube is in; the settings page and popup reproduce the same values with `light-dark()` and follow the system theme. A person should not be able to tell where YouTube stops and ShortFence starts, except that one thing in the room is counting.

That one thing is the quota ring. It appears on every surface (above the Like button in the Shorts rail, in the masthead pill next to Create, in the dropdown menu, in the popup, at 120px on the limit screen, and as the segmented limit control on the settings page) and it is the only place colour carries meaning: red for quota and data, amber for the last allowed Short, blue only for focus, switches and checks. Everything else stays in greys. Density is YouTube's: 14px body, 40px menu rows, 36px pills, 16px row padding, calm and compact.

Motion is quiet and short. Routine state changes run 150 to 250ms; the one celebrated moment is the count-up when a Short is counted, a tick-and-pulse on the ring and its chip. Reduced motion keeps only a 200ms linear crossfade of the number. The whole system is built on current platform primitives (popover, modal `<dialog>`, `<progress>`, `<input type="checkbox" switch>`, `light-dark()`, anchor positioning) with a floor of Firefox/Zen 147+ and Chrome 141+.

**Key Characteristics:**
- YouTube-native: Roboto, YouTube's greys and its own CSS variables, no house palette.
- One signature: the quota ring, everywhere the count appears.
- Colour is semantic only: red = quota/data, amber = last one, blue = focus/switch/check.
- Pills, round buttons, underline tabs, settings rows with native switches.
- Flat at rest; shadow only on floating top-layer surfaces (menu, dialog).
- Light and dark from the platform; forced-colors and reduced motion respected.

## Colors

A greyscale YouTube ground with three meaning-bearing hues and nothing decorative.

### Primary
- **Quota Red** (`quota-red`): today's used quota. Filled ring segments, the over-limit ring and number, today's bar in the 7-day chart, top-channel share bars, the masthead pill's ring, the limit screen's 120px ring, and the icon's rounded square. It is YouTube's own red and never changes between themes.

### Secondary
- **Last-One Amber** (`last-amber`): the quota tone when exactly one Short remains. Replaces red on used segments and the ring fill, and tints the count-up's expanding ring. A warning state, never a decoration.

### Tertiary
- **Focus Blue** (`focus-blue` light, `focus-blue-dark` dark): YouTube's call-to-action blue. Focus outlines, `accent-color` for native switches, caret, text selection tint, and the menu check mark. In YouTube it resolves from `--yt-sys-color-baseline--call-to-action` (older: `--yt-spec-call-to-action`).

### Neutral
- **Canvas** (`canvas` / `canvas-dark`): page ground for settings; the limit screen and its backdrop use YouTube's base background.
- **Ink** (`ink` / `ink-dark`): primary text and the selected tab's underline.
- **Muted Grey** (`muted` / `muted-dark`): descriptions, meta, units, unselected tabs, dashed limit line.
- **Raised Panel** (`raised` / `raised-dark`): sticky table header.
- **Menu Surface** (`menu-surface-dark`): YouTube's menu background; the popup's dark ground and the settings dialog in dark mode.
- **Tonal Layer** (`tonal`, `tonal-hover` and dark pairs): translucent fills for pill buttons, round buttons, row hover. In YouTube these come from `--yt-sys-color-baseline--additive-background` and `--mono-tonal-hover` (older: `--yt-spec-badge-chip-background`, `--yt-spec-10-percent-layer`).
- **Line / Track** (`line`, `track` and dark pairs): 1px row dividers and borders; empty ring segments and share-bar tracks.
- **Chart Bar** (`chart-bar` / `chart-bar-dark`): past days in the 7-day chart.
- **Switch Off** (`switch-off` / `switch-off-dark`): unchecked switch track (polyfill hook).
- **Danger** (`danger`, `danger-tint` and dark pairs): destructive actions, invalid inputs and error text. **Saved Green** (`saved-green` pair): the inline "Saved" status and the finished-watch check only.

### Named Rules
**The Three Meanings Rule.** Red means quota or data, amber means one left, blue means focus or on. No hue appears anywhere else, and no new hue is added for decoration.

**The Borrowed Palette Rule.** Inside youtube.com, colours come from YouTube's `--yt-sys-color-baseline--*` variables (then the older `--yt-spec-*`), with fallbacks that follow YouTube's `html[dark]` attribute; only red and amber are hard-coded. The break screen's countdown ring is grey (muted), never red: red is for the Shorts quota. Outside YouTube, the same values are reproduced with `light-dark()` on `:root`.

## Typography

**Display Font:** Roboto (with YouTube Sans, Arial, sans-serif)
**Body Font:** Roboto (same stack)

**Character:** One family, YouTube's, used the way YouTube uses it: 500 for labels and controls, 700 only for numbers and the few headings that need weight. Numbers are always tabular.

### Hierarchy
- **Display** (700, 56px/60px, -0.03em, tabular): the editable limit number inside the settings ring.
- **Headline** (700, 24px/32px, balanced): the limit screen's heading.
- **Brand** (700, 20px/28px, -0.02em): the "ShortFence" wordmark in the settings masthead.
- **Title** (500, 18px/24px): dialog headings, the popup's remaining-count line.
- **Section** (500, 16px/22px): tabs, section titles, today's status, menu title.
- **Body** (400, 14px/20px): base size on every surface; 500 for setting labels and pill buttons. Descriptions capped at 60 to 65ch.
- **Body Small** (400, 13px/18px): setting descriptions, save status, empty states.
- **Label** (400, 12px/18px): meta lines, chart counts and days, rail label, table headers (500).

### Named Rules
**The Tabular Count Rule.** Every count, limit, duration and date renders with `font-variant-numeric: tabular-nums`, so numbers never jitter as they change.

**The Ring Number Rule.** In a ring, the count is large and bold, the "/limit" is small (0.62em, 500, reduced opacity) and baseline-aligned beside it.

## Layout

Settings: a single centred column, `min(1040px, 100%)` with 24px gutters, under a sticky 64px masthead and an underline tab bar. The Limit & rules tab is a two-column grid (`minmax(280px, 340px) 1fr`, 48px gap): the ring stepper on the left, the rules list on the right. Activity is `3fr / 2fr` (7-day chart beside top channels, history full width); Data & privacy caps at 760px. Panels stack with 32px gaps; main has 32px top and 64px bottom padding.

At 760px and below, gutters drop to 16px, grids collapse to one column, setting rows wrap their control beneath the text, tabs tighten to 16px gaps at 14px, the "Stored only on this device" text becomes an icon with a hidden label, and the history table becomes two-line entries (title, then a meta line). Tabs that overflow scroll horizontally with edge fades driven by a scroll timeline.

Popup: fixed 320px wide, a stack of 40px rows with 16px inline padding separated by 1px rules. In YouTube, ShortFence elements are sized to sit in YouTube's own slots: a 48px round rail button with a 12px label above Like, a 36px pill before Create, a 300px menu.

Spacing rhythm: 4, 8, 12, 16, 24, 32, 48, 64px.

## Elevation & Depth

Flat at rest. Depth is tonal: translucent tonal layers for buttons and hover, a raised grey for the sticky table header, 1px lines between rows. Shadows exist only on surfaces that float in the top layer.

### Shadow Vocabulary
- **Menu float** (`box-shadow: 0 4px 32px rgb(0 0 0 / .4)`): the in-YouTube dropdown menu popover.
- **Dialog float** (`box-shadow: 0 8px 40px rgb(0 0 0 / .35)`): the settings confirm dialog, over a `rgb(0 0 0 / 0.6)` backdrop.

### Named Rules
**The Top-Layer Shadow Rule.** Only popovers and dialogs cast shadows. Anything inline in a page stays flat and separates by tone or a 1px line.

## Shapes

Round and soft, YouTube's geometry. Buttons are full pills (36px tall, 18px radius) or circles (48px round buttons, rail button, ring). Containers (dialog, menu, history table, error banner, the icon's square) use 12px. Small fields use 8px; tab focus rings use 4px. Chart bars are rounded on top (6px 6px 2px 2px); share bars are 4px tall with 2px ends. Rings are circular strokes: 12px segmented SVG arcs with 3° gaps on settings (continuous past 36 or at 0), and 2.5 to 4px `<progress>` rings painted with a conic gradient elsewhere.

## Components

### Buttons
- **Shape:** full pill (18px radius, 36px tall, 16px inline padding, 500 14px). Icons inside are 20px with a -4px leading nudge.
- **Tonal (default):** tonal layer fill, ink text; hover deepens to tonal-hover over 150ms.
- **Danger (outline):** transparent with a 1px line border and danger text; hover fills danger-tint and the border turns danger. Used for "Clear history".
- **Danger fill:** danger background, canvas text; hover `brightness(0.92)`. Only as the confirm action in a dialog.
- **Inverse primary (limit screen):** ink-on-base reversed (text colour as fill, base background as text), with a tonal secondary beside it; hover `brightness(.9)`.
- **Round:** 48px circle, tonal fill, 24px icon, `scale: 0.94` on press, 0.4 opacity when disabled. Used for the limit − / + and the Shorts rail button.
- **Focus:** 2px focus-blue outline, 2px offset, on every interactive element.

### Quota Ring (signature)
The count, everywhere. Two builds of one idea:
- **Settings limit ring** (150 to 200px SVG, 12px stroke): one arc per allowed Short (up to 36), used arcs in quota red (amber when one is left), empty arcs in track. − / + round buttons flank it; the limit number in Display type sits inside over "a day". A newly added segment draws itself in (280ms, exponential ease-out); saves are immediate with an inline "Saved" status that fades in over 200ms.
- **Progress ring** (22px pill, 40px rail, 52px menu, 64px popup, 120px limit screen): a native `<progress>` (the accessible value, with `aria-valuetext`) painted as a ring by a conic gradient clipped to its border, with a mask fallback where `background-clip: border-area` is missing. Fill is text colour when OK (red in the masthead pill), amber on the last one, red when out; under forced colours it uses CanvasText on Canvas. Fill changes transition over 400ms.
- **Count-up ("tick and pulse"):** when a Short counts, the chip pulses to 1.08 with a hover tint (500ms), the ring sends out a 2px ring in its tone that scales to 1.45 and fades (600ms), and the number swaps: old out to 0.6 scale (200ms ease-in), new in from 1.6 scale (450ms, 120ms delay). All on `cubic-bezier(.16, 1, .3, 1)`. Reduced motion: a 200ms linear opacity crossfade only. The count is also announced with `ariaNotify()` or a live region.

### Navigation (tabs)
- Underline tabs in Section type, muted when unselected, ink on hover and when selected, with a 2px ink underline inset 8px. Colour change 150ms. Arrow-key movement via `focusgroup` (script fallback); inactive panels are `hidden="until-found"` so find-in-page still reaches them.

### Settings Rows
- Label (500 14px) and description (13px muted, max 60ch) on the left, control on the right: a native `switch` checkbox (20px font size, 40×20, focus-blue accent), a unit field, or a pill button. 16px vertical padding, 1px line between rows, none above the first. Switches stay hidden briefly until native support or the polyfill is confirmed.

### Inputs / Fields
- **Unit field:** 64×36px, 1px line border, 8px radius, canvas fill, tabular end-aligned number, muted unit text beside it ("sec", "%", "days"); border darkens to muted on hover, turns danger on `:user-invalid`. Spin buttons removed.
- **Limit input:** borderless Display number; a tonal fill appears on hover.

### Menu (in YouTube)
- A `popover="auto"` opened by invoker commands and anchored to its trigger (beside the rail button, below the masthead pill) with flip fallbacks. Menu surface, 12px radius, 8px vertical padding, 300px wide, menu float shadow. Head shows a 52px ring, title and sub; rows are 40px with a 24px icon, 14px gap, and tonal hover; checkable items draw a blue check from `aria-checked`. Opens over 100ms and closes over 150ms with a 4px rise and fade; a scripted exit runs where `overlay` transitions are missing.

### Limit Screen
- A full-viewport modal `<dialog>` on YouTube's base background: a centred 360px column with a 120px red ring, Headline heading, muted body, and a 240px stack of an inverse primary pill and a tonal secondary pill.

### Dialog (settings)
- Modal `<dialog>`, max 400px, 24px padding, 12px radius, canvas (light) or menu surface (dark), dialog float shadow. Fades in and scales from 0.96 over 200ms; light-dismiss via `closedby="any"`. Actions right-aligned, 8px apart.

### Data Marks
- 7-day chart: up to 40px bars in chart grey, today in quota red, zero days as a 3px track stub, a dashed muted limit line; bars grow from the bottom over 350ms with a 30ms stagger. Top channels: name and count over a 4px red share bar.

## Do's and Don'ts

### Do:
- **Do** read YouTube's colour variables (`--yt-sys-color-baseline--*`, then `--yt-spec-*`) for anything drawn inside youtube.com, with fallbacks that follow `html[dark]`, and reproduce the same values with `light-dark()` elsewhere.
- **Do** show the count as the quota ring, backed by a native `<progress>` or labelled input so the value is accessible.
- **Do** keep red for quota and data, amber (`#ffb020`) for the last allowed Short, and blue for focus, switches and checks.
- **Do** use pill buttons (36px, 18px radius), 48px round buttons, underline tabs and settings rows with native switches.
- **Do** keep routine transitions between 150 and 250ms on `cubic-bezier(0.16, 1, 0.3, 1)` or a plain fade; reserve longer motion for data (segment draw 280ms, bar grow 350ms, ring fill 400ms) and the count-up.
- **Do** collapse every animation to at most a 200ms linear crossfade under `prefers-reduced-motion`.
- **Do** use platform primitives (popover, modal `<dialog>`, `switch`, anchor positioning) within the Firefox/Zen 147+ and Chrome 141+ floor, with the documented fallbacks.

### Don't:
- **Don't** introduce a ShortFence brand palette, a second typeface, or colour beyond YouTube's greys and the three meaning hues. Gradients appear only as mechanism (the ring's conic fill, the tab bar's edge-fade mask), never as decoration.
- **Don't** use red for buttons, links or decoration outside the icon; destructive actions use the separate danger colour.
- **Don't** put shadows on inline content; only popovers and dialogs float.
- **Don't** fight YouTube with z-index; overlays go in the top layer.
- **Don't** show a count without tabular numerals.
