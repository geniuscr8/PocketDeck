# PocketDeck (unpacked)

Extracted from `mobileFirstExtension.zip` on 2026-12-24.

**What it is:** PocketDeck — a locally rebranded Chrome Manifest V3 extension (based on WebMobileFirst's Phone Simulator v4.31.1) —
simulates 100+ devices (phones, tablets, laptops, watches, TVs) in the browser,
with screenshots, screencast capture, device-frame spoofing, and an Appetize.io
cloud-device embed integration.

<p align="center">
<img src="docs/device-frame.png" width="190" alt="PocketDeck device frame">
<img src="docs/panel.png" width="480" alt="PocketDeck automation panel">
</p>

**State:** Pre-built, production bundle. The JS is minified/compiled — no build
step, no dependencies to install. This directory is the loadable extension root.

## Layout

| Path | Role |
|---|---|
| `manifest.json` | MV3 manifest: permissions, commands, CSP, content scripts |
| `js/background.js` | MV3 service worker (main extension logic) |
| `js/simulator.js` | Device simulator engine (content script) |
| `js/spoofer.js`, `js/spoofer-main.js`, `js/frame-element-spoofer.js` | Device/UA/frame spoofing injected into pages |
| `js/offscreen.js` + `offscreen/tab_capture/` | Offscreen document for tab video capture |
| `js/popup.js`, `popup.html`, `css/popup.css` | Toolbar popup UI |
| ~~`js/appetize.js`~~ | **Deleted** — Appetize cloud-device embed content script (see Local-only modifications) |
| `js/message.js`, `js/check.js`, `js/chunk-vendors.js` | Messaging bridge (website forwarding removed), empty check stub, vendor bundle |
| `workers/screencast_worker.js` | Screencast web worker |
| `pages/permission/` | Mic/camera permission prompt pages (`.ts` sources shipped as web-accessible resources) |
| `_locales/` | 50+ language packs (`en` is `default_locale`) |
| `assets/`, `icons/`, `fonts/`, `css/` | Device frames, images, icons, icomoon font, styles |
| `_metadata/verified_contents.json` | Store signing metadata — safe to delete for dev; required only for store-published CRX |

## Load into Chrome (desktop)

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select this directory (`mobileFirstExtension/`)

Or from CLI: `google-chrome --load-extension="$(pwd)"` (persistent dev flag:
launch Chrome with `--disable-extensions-except=$(pwd) --load-extension=$(pwd)`).

## Local-only modifications (2026-12-24)

License/PRO gating and cloud features were removed from the compiled bundle.
Original untouched copy: `../mobileFirstExtension.orig/`.

**License logic removed:**
- `user/isPRO` getter forced true and `active_subscription` forced true in all
  store copies (`background.js`, `simulator.js`, `spoofer.js`) — PRO modale,
  daily screenshot/recording limits, locked-device resets, and PRO settings
  resets no longer trigger. `displayProModale()` is a no-op.
- Device catalog `isPro`/`locked` flags stripped — all devices selectable,
  framed from local assets. Devices whose only local frame is
  `terminal-mini.png` render with that frame.

**Cloud logic removed/disabled:**
- Cloud-device simulator: `mf-cloud-device*` handlers stubbed to
  `{reason:"disabled"}`, cloud-enabled check forced false, settings nav item
  hidden, Appetize content script + manifest entry deleted, capture keyboard
  command removed.
- Screenshot/video sharing (Supabase edge functions): handlers stubbed to
  `{error:"cloud_disabled"}`.
- Cloud video conversion (AWS presigned S3 mp4/gif): recording export forced
  to local `webm`.
- PRO-device frame fetch (`mf-pro-device`): stubbed, unreachable.
- PostHog analytics: send gate forced off. Website auth bridge:
  `externally_connectable` removed from manifest, `user-token` handling and
  page-message forwarding in `js/message.js` stubbed.
- Manifest CSP trimmed to `self`/`blob:`/`data:` plus the Supabase host
  (still referenced by dormant auth library code); AWS, PostHog, S3, and
  Komoot hosts removed. Store `update_url` removed.

Remaining bundle code for the above features is dormant (gated or stubbed at
the handler level) — this is a compiled production bundle with no sources, so
removal is by neutralization rather than deletion of the Vue components.

## Restored locally (2026-12-25)

- **Device frames for the 50 formerly cloud-locked profiles** (iPhone 16/17/18,
  Pixel 10/11, Galaxy S26/Z Fold 8, MacBooks/iMac/Studio Display, TVs, kiosks,
  Zebra/terminal devices): the vendor frame endpoint requires a signed-in
  subscription session (anonymous fetch returns `401 not_logged_in`), so
  frames were generated locally — `assets/devices/<slug>/device.png` at 2x
  with transparent screen cutout, camera/dynamic-island cutouts, side-button
  hints, and laptop decks. Viewport `left`/`top`/clip `paths` for these
  profiles are baked into the UI catalogs in `background.js`, `simulator.js`,
  `spoofer.js`, and `offscreen.js`. These are faithful approximations, not
  vendor artwork.
- **Screenshots** capture locally as before; frame compositing for the above
  profiles now uses the local frames.
- **MP4 export**: set export format to MP4 before recording and the offscreen
  recorder captures native MP4 (`MediaRecorder` mp4, verified supported in
  the test Chromium). The settings getter again allows `webm`/`mp4`/`gif`.
- **GIF export**: fully local conversion appended to `js/simulator.js`
  (`window.__mfBlobToGif`): decodes the webm in-page, median-cut palette +
  LZW GIF89a encode (looping), max width 640, 8–12 fps, up to 180 s.
  Post-recording MP4-from-webm falls back to realtime `captureStream`
  re-record (`window.__mfBlobToMp4`), and errors with guidance when the
  browser cannot. The AWS conversion websocket is disabled
  (`initWebSocket` no-op) and `convert_video` now converts locally.
- Public share links (screenshot/video) remain unavailable — they need the
  vendor backend; local download/clipboard paths are unchanged.

## Automation features (2026-12-25)

A self-contained automation layer added on top of the simulator. Toggle the
panel with the extension shortcut **Ctrl+Shift+K** (or
`mf-auto-toggle-panel`), quick screenshot with **Ctrl+Shift+S**.

- **Panel** (`js/automation.js`, content script on all pages): device picker
  (100 profiles), PNG/JPEG, full-page toggle, capture, capture-all-devices
  matrix, recording controls, workflow editor with presets, scheduling
  controls, auto-capture-on-navigation toggle, and a live log.
- **Capture engine** (appended service-worker module in `js/background.js`):
  viewport captures with per-device window resizing (original bounds
  restored), full-page stitching via scroll-and-capture on an
  `OffscreenCanvas`, batch matrix captures, and downloads to the default
  download folder as `mf-<device>-<timestamp>.<ext>`.
- **Workflow runner**: JSON steps executed in order —
  `click`, `fill`, `type`, `scroll`, `scrollTo`, `wait`, `waitFor` (selector
  or text), `reload`, `navigate` (page side, content script);
  `screenshot` (device/full-page/format), `resize`, `restoreWindow`,
  `record` (service worker). Steps stop on first error unless
  `"continueOnError": true`.
- **Recording**: `offscreen/automation/` records the tab via `tabCapture`
  into MP4 (native, when the format is preset), WebM, or GIF (local
  conversion) and downloads the result. Chrome requires the extension to be
  invoked on the tab first (toolbar click or the shortcuts above) — standard
  `activeTab` restriction.
- **Scheduling / auto-capture**: periodic captures via `chrome.alarms`
  (1/5/15/60 min) and optional capture ~2.5 s after each navigation, both
  configured from the panel and persisted in extension storage.
- Permissions added: `downloads`, `alarms`. Verified in headless Chromium:
  panel injects/toggles, device capture and workflow screenshot download,
  full-page stitch produces a valid PNG blob. Recording itself needs a
  real (non-headless) tab with an invocation grant.
- **Trigger rules** ("when X, do Y", configured in the panel's *Trigger
  automations* section, executed by the appended rules engine in
  `js/background.js`): triggers are URL regex match (on navigation/history
  change), page element appears, element clicked, page text appears
  (in-page observers), download starts (filename/URL contains), interval
  (minutes), daily at HH:MM, or manual (panel Run button or the
  `Ctrl+Shift+1/2` shortcuts for the first two manual rules). Actions reuse
  the capture/step/record engine, plus open-URL and reload. Rules persist
  in storage, can be enabled/disabled/deleted from the panel, and respect a
  per-rule cooldown (default 30 s). Verified live: text-appears and
  URL-match rules fired captures into the download folder.
- **Site crawl automations** (panel *Site crawl* section, engine in
  `js/background.js` + link discovery in `js/automation.js`): starting from
  the current page, links are collected same-origin (toggleable) and visited
  breadth-first up to a page/depth budget, with an optional scroll tour per
  page. Modes: **full-page screenshots** for every visited page (stitched
  PNG/JPEG named by page path, captured in a scratch tab that closes after),
  **record all pages** (one continuous MP4/WebM/GIF while the tab
  auto-visits), or **record per page** (one clip per page). Full-page
  stitching respects Chrome's visible-tab capture quota (retry/backoff +
  spaced captures). Recording uses the tab's own tab as the vendor recorder
  does, so Chrome's `activeTab` rule applies: invoke the extension on the
  tab first (Ctrl+Shift+K or the toolbar button). Verified live against a
  local 3-page site: batch full-page crawl downloaded all three stitched
  screenshots at correct full heights.

## Notes

- Locales: English only (`_locales/en`, 71 KB). All other language packs
  were removed; Chrome falls back to English for every `__MSG_` string.
  The full set is preserved in the pre-rebrand backup (`../mobileFirstExtension.orig/`).
- Permissions are broad by design: `<all_urls>` host access, `webRequest`,
  `declarativeNetRequest`, `tabCapture`, `offscreen`.
- External endpoints originally wired in CSP (Supabase, AWS API
  Gateway/S3, PostHog, photon.komoot.io) were removed by the local-only
  modifications above; only the Supabase host remains in CSP for dormant
  library code.
- `externally_connectable` allows messages from `https://www.webmobilefirst.com/*`.
- Keyboard commands: 4 screenshot slots, start/stop screencast, toggle real
  device simulation (see `commands` in `manifest.json`).
- To strip store metadata for local dev: `rm -rf _metadata`.
