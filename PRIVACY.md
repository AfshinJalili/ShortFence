# ShortFence privacy policy

_Last updated: December 10, 2026_

ShortFence is a browser extension that limits how many YouTube Shorts you watch per day. It is built to keep everything on your device.

## What ShortFence stores

To count and show your Shorts, ShortFence saves the following in your browser's extension storage (`storage.local`) on your own device:

- For each Short that was counted: its video ID and URL, title, channel name and handle, a short snippet of its description, its length, when you watched it, how long you watched it, and whether you finished it.
- For the YouTube timer: how much time you spent on YouTube each day (only while a YouTube tab was the window you were using), the current session's length, and the end time of any break you started. It records no pages, videos or titles for this.
- Your settings: daily limit, counting rule, history retention and display options.

Counted Shorts and daily YouTube time are deleted automatically after your history retention period (90 days by default). You can download everything as JSON or CSV, or delete it at any time, from the extension's settings page under **Data & privacy**. Uninstalling the extension also deletes it.

## What ShortFence does not do

- It does not send any data anywhere. There is no ShortFence server, account, analytics, telemetry or advertising.
- It does not use the YouTube Data API or any other remote service, and it loads no remote code or fonts.
- It does not read or store your YouTube account, comments, cookies, recommendations or any other website's content.
- It does not sell or share data with anyone.

## Permissions

- **storage:** to keep your settings and history on your device.
- **Access to www.youtube.com:** to detect when you watch a Short, show the counter and session timer inside YouTube, block Shorts after your limit, and pause YouTube during a break you chose. ShortFence runs on no other website.

## Contact

Questions or concerns: open an issue at https://github.com/AfshinJalili/ShortFence/issues.
