# Publishing to the Chrome Web Store

The release workflow (`.github/workflows/publish.yml`) uploads every new version to the Chrome Web Store and submits it for review. The Chrome Web Store API can only update an item that already exists, so the first version and the listing have to be set up once by hand.

## 1. One-time: create the item

1. Sign in to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) and register as a developer if you haven't (one-time US$5 fee). Your Google account needs 2-Step Verification.
2. Click **New item** and upload `shortfence-chrome-<version>.zip` from the latest [GitHub release](https://github.com/AfshinJalili/ShortFence/releases).
3. Fill in the **Store listing** and **Privacy** tabs. All the text and images are in [`store/chrome/`](../store/chrome/listing.md).
4. Click **Submit for review**.
5. Note two IDs:
   - **Extension ID:** the 32-letter ID shown on the item (also in the item's URL).
   - **Publisher ID:** in the dashboard under **Account** (or **Publisher › Settings**).

## 2. One-time: a service account for automation

1. In the [Google Cloud Console](https://console.cloud.google.com/), create a project (or pick one).
2. Enable the **Chrome Web Store API** (APIs & Services › Library).
3. Create a **service account** (IAM & Admin › Service Accounts). It needs no roles.
4. On the service account, open **Keys › Add key › Create new key › JSON** and download the file.
5. In the Chrome Web Store Developer Dashboard, open **Account** and add the service account's email address (a publisher can have one service account).

## 3. One-time: add the GitHub secrets

In the repository's **Settings › Secrets and variables › Actions**, add:

| Secret | Value |
|---|---|
| `CWS_SERVICE_ACCOUNT_KEY` | the whole contents of the JSON key file |
| `CWS_PUBLISHER_ID` | your publisher ID |
| `CWS_EXTENSION_ID` | the extension ID |

Or from a terminal:

```bash
gh secret set CWS_SERVICE_ACCOUNT_KEY < path/to/key.json
gh secret set CWS_PUBLISHER_ID --body "<publisher id>"
gh secret set CWS_EXTENSION_ID --body "<extension id>"
```

Then delete the downloaded key file.

## After that

Every `npm version … && git push --follow-tags` runs the **Chrome Web Store** job. It builds the Chrome package, skips if that version is already published or in review, otherwise uploads it and submits it for review (`scripts/cws-publish.mjs`). Until the three secrets exist, the job just prints a notice and skips.

Listing text and images are only changed in the dashboard; the workflow uploads new versions only.
