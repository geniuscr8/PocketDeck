# PocketDeck

<p align="center">
<img src="docs/device-frame.png" width="170" alt="PocketDeck device frame">
<img src="docs/panel.png" width="460" alt="PocketDeck automation panel">
<img src="docs/popup.png" width="200" alt="PocketDeck popup">
<img src="docs/splash-1.png" width="170" alt="PocketDeck onboarding splash">
</p>

**PocketDeck** is a phone/device simulator for Chrome with local screenshots,
screen recording, and a full automation layer — workflows, trigger rules,
scheduled captures, and site crawls that visit every link on a page. No
accounts, no telemetry, no cloud: everything runs on your machine.

Built as a locally rebranded, de-licensed build of WebMobileFirst's
"Phone Simulator" v4.31.1 (see [NOTICE](NOTICE)). PocketDeck's own additions
are MIT-licensed ([LICENSE](LICENSE)).

## Install

1. Download `PocketDeck.zip` from the [v1.1.0 release](https://github.com/geniuscr8/PocketDeck/releases/tag/v1.6.0)
   (or clone this repo) and unzip it.
2. Open `chrome://extensions`, enable **Developer mode**.
3. **Load unpacked** → select the `PocketDeck` folder.

No build step — the folder is the extension. From a checkout:

```bash
google-chrome --disable-extensions-except="$PWD" --load-extension="$PWD"
```

## How to use

On first install a short onboarding tour opens automatically (reopen it anytime
from the popup footer or the docs page; tour video: `docs/splash-tour.webm`).
Open any http/https page and click the PocketDeck toolbar icon to activate
the simulator on that tab. Pick from 100+ device profiles (phones, tablets,
foldables, laptops, watches, TVs, kiosks), rotate, resize and interact inside
the frame.

| Shortcut | Action |
|---|---|
| `Ctrl+Shift+K` | Toggle the automation panel |
| `Ctrl+Shift+S` | Quick screenshot of the active tab |
| `Ctrl+Shift+1` / `Ctrl+Shift+2` | Run manual trigger rule 1 / 2 |
| `Ctrl+Shift+5`–`8` | Simulator screenshot slots |

In-extension documentation (tabs: How to use · Features · Functions · Details)
is linked from the popup footer, the automation panel's **Docs** button, and
the toolbar context menu (**PocketDeck - Documentation**):

<p align="center"><img src="docs/docs-page.png" width="680" alt="PocketDeck documentation page"></p>

### Captures & recording

- Framed screenshots, viewport captures (PNG/JPEG) and **full-page stitched
  screenshots**, downloaded to your default download folder.
- Recording to **MP4** (native when preset before recording), **WebM**, or
  locally converted **GIF**. Recording needs the extension invoked on the tab
  first (toolbar click or Ctrl+Shift+K) — Chrome's `activeTab` rule. Enable the
panel's **Watermark** option (custom text, position — center diagonal or
top/bottom corners — and opacity) to burn it into screenshots, GIFs and
recordings.

### Workflows

Panel → preset or paste steps JSON → **Run workflow**:

```json
[
  {"action": "fill", "selector": "input[type=email]", "value": "demo@example.com"},
  {"action": "click", "selector": "button[type=submit]"},
  {"action": "wait", "ms": 1200},
  {"action": "screenshot", "fullPage": true, "format": "png"}
]
```

Page-side steps: `click`, `fill`, `type`, `scroll`, `scrollTo`, `wait`,
`waitFor`, `reload`, `navigate`. Worker-side steps: `screenshot` (device /
full-page / format), `resize`, `restoreWindow`, `record`. Add
`"continueOnError": true` to keep going after a failed step.

### Trigger automations

Rules of the form *when X happens, do Y*, configured in the panel:

- **Triggers**: URL regex match · element appears · element clicked · page
  text appears · download started · every N minutes · daily at HH:MM · manual
- **Actions**: capture · run steps · record · open URL · reload tab

Each rule can be enabled/disabled/deleted from the panel list and respects a
cooldown (default 30 s).

### Site crawl

Panel → *Site crawl*: starting from the current page, links are visited
breadth-first (same-origin by default, configurable page/depth budget, optional
scroll tour), in one of three modes:

- **Full-page screenshots** — every visited page, stitched and named by path.
- **Record all pages** — one continuous recording while auto-visiting.
- **Record per page** — one clip per page.

Every crawl also downloads an HTML report (`mf-crawl-report-*.html`) with a thumbnail and filename for each visited page.

### Scheduling

Periodic captures (1/5/15/60 min) and optional auto-capture shortly after
every navigation, both from the panel and persisted across restarts.

## Details

**Architecture.** Simulator content scripts (spoofing/frames) + a service
worker with three appended PocketDeck modules (automation engine, trigger-rules
engine, crawl engine) + a shadow-DOM automation panel content script + an
offscreen recorder document. No servers involved.

**Permissions.** `<all_urls>` (simulate/capture anywhere you browse),
`tabCapture`/`offscreen` (recording), `downloads` (saving captures),
`alarms`/`webNavigation` (schedules and triggers), `storage`, `contextMenus`,
`commands`.

**Local modifications vs. upstream.** PRO/subscription gating removed (all
devices and features unlocked); vendor cloud disabled (device streaming,
share links, analytics, account sign-in, cloud video conversion — replaced by
local MP4/GIF export); 50 formerly cloud-delivered device frames generated
locally with baked viewport geometry (`tools/gen_frames.py`); English locales
only (`_locales/en`, Chrome falls back to English everywhere else).

**Known limitations.** Generated frames are faithful approximations, not vendor
artwork. Full-page stitching respects Chrome's capture quota, so very tall
pages take a few seconds. MP4 can be captured natively (preset before recording) or transcoded from an
existing WebM locally via WebCodecs (VideoEncoder + bundled MP4 muxer), falling back to a realtime re-record where unsupported. Public share links
were intentionally removed with the vendor cloud.

## Development

- `tools/` — generators for the device frames (`gen_frames.py`), the
  PocketDeck icon (`gen_icon.py`), and the local GIF/MP4 conversion helpers
  (`mf_convert.js`, also embedded in the offscreen recorder).
- `tests/` — CDP verification scripts (triggers, crawl full-page batch, panel
  screenshot) plus the local 3-page test site and its server. They drive a
  headless Chromium with the unpacked extension over remote debugging.
- `.github/workflows/ci.yml` — CI on every push/PR: syntax checks, manifest
  validation (English-only locales, permissions, frame count, docs tabs) and
  a release-zip smoke build.
- `docs/VERIFICATION.md` — the manual desktop-Chrome checklist for the flows
  headless testing cannot grant (toolbar activation, recording).
- The vendor bundles are minified upstream code; PocketDeck modules are
  appended to `js/background.js` and kept in separate files
  (`js/automation.js`, `offscreen/automation/`) so the seams stay visible.

## License & attribution

PocketDeck's additions: MIT (see [LICENSE](LICENSE)). Underlying extension
bundles remain the property of their original author — see [NOTICE](NOTICE).
