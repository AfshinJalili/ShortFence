# Install ShortFence permanently in Zen (or Firefox)

Firefox only keeps add-ons that Mozilla has signed, which is why a self-built ShortFence disappears when you restart the browser. Zen is built without that requirement, so you can install your own build permanently and have it load every time Zen starts.

> Regular Firefox release builds ignore the setting below; there you need a Mozilla-signed build or Firefox Developer Edition / Nightly.

## 1. Build the add-on

```bash
npm install
npm run package
```

This makes `web-ext-artifacts/shortfence-<version>.zip`. Copy it somewhere permanent and give it an `.xpi` name that includes the version:

```bash
mkdir -p ~/.local/share/shortfence
cp web-ext-artifacts/shortfence-1.4.1.zip ~/.local/share/shortfence/shortfence-1.4.1.xpi
```

## 2. Allow unsigned add-ons in your Zen profile

Find your profile folder (on Linux it's under `~/.config/zen/`, for example `~/.config/zen/xxxxxxxx.Default (release)/`), then add this line to `user.js` in that folder, creating the file if needed:

```js
user_pref("xpinstall.signatures.required", false);
```

This applies to every unsigned add-on, not just ShortFence.

## 3. Tell Zen to install ShortFence on startup

Create `distribution/policies.json` inside Zen's install folder (for example `/opt/zen/distribution/policies.json`):

```json
{
  "policies": {
    "ExtensionSettings": {
      "shortfence@local.dev": {
        "installation_mode": "force_installed",
        "install_url": "file:///home/YOU/.local/share/shortfence/shortfence-1.4.1.xpi"
      }
    }
  }
}
```

Use the full absolute path to your file. Then quit Zen completely and reopen it. ShortFence appears in the toolbar, and your settings and history carry over, because the add-on keeps the same ID (`shortfence@local.dev`).

Because the add-on is force-installed, it can't be turned off or removed from Zen's add-ons page. To undo, delete `policies.json` and restart.

## Updating

1. Raise `version` in `package.json` and both manifests in `public/`.
2. Run `npm run package` and copy the zip in as `shortfence-<new version>.xpi`.
3. Point `install_url` in `policies.json` at the new file.
4. Restart Zen.

Changing the file name each time is what makes Zen reinstall: with the same path and version it keeps the copy it already has.

A major Zen update can replace its install folder. If ShortFence is missing after an update, recreate `distribution/policies.json`.
