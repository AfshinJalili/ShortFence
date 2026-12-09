# ShortFence

A daily Shorts limit that lives inside YouTube, plus a gentle timer for time spent on YouTube as a whole.

## Shorts quota

**Limit screen**:
The full-screen notice shown when today's Shorts limit is used up. It lasts until local midnight.
_Avoid_: block screen, overlay

## YouTube time

**YouTube time**:
Time during which a YouTube tab is both visible and focused. A YouTube tab open in the background or behind another window does not count.
_Avoid_: watch time (that term means Short playback), screen time, usage

**Session**:
A continuous stretch of YouTube time. It ends once no YouTube tab has been focused for 10 minutes (the **away gap**). The next visit starts a new session at zero. A break always ends the session.
_Avoid_: visit, sitting

**Session timer**:
The visible count of the current session's YouTube time, shown as a pill in YouTube's top bar next to the Shorts counter.
_Avoid_: stopwatch, clock

**Today's YouTube time**:
The sum of all sessions on the current local date. Shown in the session timer's menu, never as the headline number.

**Break**:
A period the user chooses (15 min, 30 min, 1 hour, 2 hours, or the rest of today) during which every www.youtube.com tab is covered by the break screen. It can be ended early after a single confirmation.
_Avoid_: block, lock, cooldown, timeout

**Break screen**:
The calm full-screen notice shown on every YouTube tab during a break, with the time remaining.
_Avoid_: limit screen (that is the Shorts quota)

**Take a break**:
The call to action next to the session timer that starts a break. It is always reachable; it grows from an icon into a labelled pill once the session passes the suggestion threshold.
_Avoid_: block YouTube, stop

**Suggestion threshold**:
The session length (15, 30, 45 or 60 minutes, or never; 30 by default) after which "Take a break" grows into a labelled pill. Nothing is blocked or shown over the page.
_Avoid_: limit, warning
