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

**YouTube timer**:
The pill in YouTube's top bar, next to the Shorts counter, that shows today's YouTube time live. Hovering it shows the current session; clicking it opens a menu with both.
_Avoid_: session timer (the headline is today's time, not the session), stopwatch, clock

**Timer style**:
How the YouTube timer shows it is running: a minute ring (default), a heartbeat, live seconds, or a pulse line. Every style stops and greys out while no YouTube tab is in front.

**Today's YouTube time**:
The sum of all sessions on the current local date, and the YouTube timer's headline number.

**Break**:
A period the user chooses (15 min, 30 min, 1 hour, 2 hours, or the rest of today) during which every www.youtube.com tab is covered by the break screen. It can be ended early after a single confirmation.
_Avoid_: block, lock, cooldown, timeout

**Break screen**:
The calm full-screen notice shown on every YouTube tab during a break, with the time remaining.
_Avoid_: limit screen (that is the Shorts quota)

**Take a break**:
The call to action next to the YouTube timer that starts a break. It is always reachable; it grows from an icon into a labelled pill once the session passes the suggestion threshold.
_Avoid_: block YouTube, stop

**Suggestion threshold**:
The session length (15, 30, 45 or 60 minutes, or never; 30 by default) after which "Take a break" grows into a labelled pill. It follows the session, not today's time, so a break resets it. Nothing is blocked or shown over the page.
_Avoid_: limit, warning
