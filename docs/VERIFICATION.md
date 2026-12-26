# Manual verification checklist (desktop Chrome)

Headless checks cover syntax, manifest, captures, triggers (text/URL),
full-page stitching and the panel. The items below need a real desktop
browser because they depend on genuine user invocation (`activeTab` grants,
toolbar clicks, keyboard shortcuts). Run through once per release.

## Load & simulator

- [ ] `chrome://extensions` → Load unpacked → PocketDeck icon/name correct, no errors.
- [ ] Open any http page, click the toolbar icon: simulator windows appear with a device frame.
- [ ] Switch devices (phone/tablet/laptop), rotate, resize: frame follows.
- [ ] A formerly cloud-locked profile (e.g. iPhone 17 Pro) renders with a frame.

## Panel & shortcuts

- [ ] `Ctrl+Shift+K` toggles the automation panel (anchored bottom-right, fully on-screen).
- [ ] `Ctrl+Shift+S` downloads a quick screenshot.
- [ ] Panel **Docs** button opens the tabbed documentation page.
- [ ] Popup shows “Pocket DECK” header and the PocketDeck Help link; the link opens docs.
- [ ] Toolbar right-click menu shows “PocketDeck - Documentation” and it opens.

## Recording (the big one)

> Headed-CI note: the GitHub `desktop-verify` workflow now passes 6/6 checks, including recording via the frame-grab fallback (used automatically when tab capture is unavailable with `AbortError`). The native tabCapture path still wants one real-desktop confirmation.

- [ ] Panel record 5 s MP4 → file downloads and plays.
- [ ] Panel record GIF → animated GIF downloads.
- [ ] Site crawl → *Record all pages*: tab auto-visits links, one file downloads.
- [ ] Site crawl → *Record per page*: one clip per visited page.
- [ ] Site crawl → *Full-page screenshots*: stitched PNG per page + `mf-crawl-report-*.html` with thumbnails.

## Triggers & schedules

- [ ] Element-appears rule fires (e.g. selector that exists on load).
- [ ] Element-clicked rule fires on click.
- [ ] Download-started rule fires after a manual download matching the pattern.
- [ ] Interval rule (1 min) fires repeatedly; daily rule fires at the set time.
- [ ] `Ctrl+Shift+1/2` run the first two manual rules.
- [ ] Cooldown prevents immediate refires; disabling a rule stops it.

## Regression spot-checks

- [ ] Workflow preset “Full-page capture” runs end-to-end.
- [ ] Capture-all-devices produces a matrix of files and restores window size.
- [ ] Auto-capture on navigation captures after a page change.
