---
version: 1
slug: "src-options-index-html"
primary_target: "src/options/index.html"
related_targets: []
---

# Settings page (options.html)

Scope: the extension's settings/dashboard page, opened from the popup or the counter menu. Mode: Operate.
Audience and job: public add-on users, here mostly to change the daily limit or rules; activity and data are secondary but must stay (7-day chart, top channels, full history, export JSON/CSV, clear).
Constraints: local-only data; every current setting and data action keeps working; Firefox/Zen 147+, Chrome 141+; follows system light/dark like YouTube.
Memorable moment: the quota ring is the limit control.
Unresolved: none.

## Direction contract

THESIS: Settings come first, as a calm YouTube-native control page, not a stats dashboard. Refuses the category default of a metrics grid with settings buried at the bottom.
OWN-WORLD: YouTube's own palette and type: Roboto, #0f0f0f/#fff grounds, #212121/#f2f2f2 panels, red #ff0033 for quota and data, blue for focus and switches, amber for "last one". Pill buttons, YouTube-style underline tabs, settings rows with switches.
STORY: The visitor sees their limit and today's use at once, changes the limit with + / − on the ring, flips a rule, and can step into Activity or Data tabs without the settings being crowded.
FIRST VIEWPORT: Header bar with icon and "ShortFence", then tabs "Limit & rules · Activity · Data & privacy" (Limit & rules selected). Left: the segmented quota ring, about 200px, one segment per allowed Short, today's used segments filled red, − and + buttons either side, "5 a day" inside, today's status beneath. Right: the rules list (block scrolling, top-bar counter, counting thresholds, history retention, debug). Primary action is the limit stepper.
FORM: Tabs (layout 2), position 4 on the ordered list; seed:50f19b793b83c286.
Signature interaction and motion: + / − adds or removes a ring segment with a short sweep; saves immediately with an inline "Saved" status; reduced motion snaps.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
