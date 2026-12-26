/* PocketDeck headed desktop verification (GitHub Actions + Xvfb, or local headed Chrome).
   Drives the real invocation paths that headless testing cannot grant:
   Ctrl+Shift+K shortcut -> activeTab -> panel recording + crawl recording. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DL = process.env.PD_DOWNLOADS || '/tmp/pocketdeck-verify/downloads';
const PROFILE = process.env.PD_PROFILE || '/tmp/pocketdeck-verify/profile';
const SITE = process.env.PD_SITE || 'http://127.0.0.1:8931/site/index.html';
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const HEADED = process.env.PD_HEADED !== '0';
fs.mkdirSync(DL, { recursive: true });

const results = [];
function report(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitForFile(pattern, timeoutMs, minCount = 1) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const dirs = [DL, path.join(os.homedir(), 'Downloads')];
    const hits = [...new Set(dirs.flatMap(d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => pattern.test(f)) : []))];
    if (hits.length >= minCount) return hits;
    await sleep(700);
  }
  return [];
}
function shadowEval(fn) {
  return page.evaluate(fn);
}

const browser = await puppeteer.launch({
  ignoreDefaultArgs: ['--disable-extensions'],
  executablePath: CHROME,
  dumpio: true,
  headless: HEADED ? false : 'new',
  defaultViewport: { width: 1280, height: 900 },
  args: [
    `--user-data-dir=${PROFILE}`,
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--window-size=1280,900',
    '--enable-unsafe-extension-debugging',
    '--enable-logging=stderr',
    '--v=0'
  ]
});
let page;
try {
  console.log('browser version:', await browser.version().catch(() => '?'));
  // Branded Chrome (>=137) ignores --load-extension; load unpacked via CDP instead.
  try {
    const bcdp = await browser.target().createCDPSession();
    const loaded = await bcdp.send('Extensions.loadUnpacked', { path: ROOT });
    console.log('Extensions.loadUnpacked ->', loaded.id || JSON.stringify(loaded));
  } catch (e) {
    console.log('Extensions.loadUnpacked unavailable:', e.message);
  }
  await sleep(1500);
  for (let i = 0; i < 20; i++) {
    const sw = browser.targets().find(t => t.type() === 'service_worker' && t.url().includes('/js/background.js'));
    if (sw) { console.log('SW target appeared after', (i + 1) * 500, 'ms:', sw.url()); break; }
    if (i === 19) console.log('SW target NEVER appeared within 10s');
    await sleep(500);
  }
  // allow automatic downloads into DL (newer Chrome: Browser domain, older: Page domain)
  try {
    const bCdp = await browser.target().createCDPSession();
    const ctx = await bCdp.send('Target.getBrowserContextId');
    await bCdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL, browserContextId: ctx.browserContextId, eventsEnabled: true });
    console.log('download behavior set (browser) ->', DL);
  } catch (e) {
    const pCdp = await browser.newPage().then(p => p).catch(() => null);
    if (pCdp) { await pCdp.close().catch(() => {}); }
  }
  page = await browser.newPage();
  // NOTE: do not use Page.setDownloadBehavior here — it renames API downloads
  // to download.<ext>. Browser-level behavior + default dir search covers us.

  console.log('targets:', browser.targets().map(t => t.type() + ' ' + t.url().slice(0, 90)).join(' | '));
  await page.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  console.log('navigated to:', page.url(), 'title:', await page.title().catch(() => '?'));
  console.log('targets after goto:', browser.targets().map(t => t.type() + ' ' + t.url().slice(0, 90)).join(' | '));
  try {
    await page.waitForSelector('#mf-automation-host', { timeout: 25000 });
  } catch (waitErr) {
    console.log('targets at failure:', browser.targets().map(t => t.type() + ' ' + t.url().slice(0, 100)).join(' | '));
    try {
      const extPage = await browser.newPage();
      await extPage.goto('chrome://extensions/', { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
      const extText = await extPage.evaluate(async () => {
        function collect(root, depth, acc) {
          if (!root || depth > 8) return acc;
          root.querySelectorAll('extensions-item').forEach(el => {
            const sr = el.shadowRoot;
            const name = sr && sr.querySelector('#name') ? sr.querySelector('#name').textContent.trim() : '';
            const errBtn = sr && sr.querySelector('#errors-button');
            acc.push({ id: el.getAttribute('id'), name, hasErrors: !!errBtn, errText: errBtn ? errBtn.textContent.trim() : '' });
          });
          root.querySelectorAll('*').forEach(el => { if (el.shadowRoot) collect(el.shadowRoot, depth + 1, acc); });
          return acc;
        }
        const items = collect(document, 0, []);
        const mine = items.find(i => (i.name || '').includes('PocketDeck'));
        let detail = 'ITEMS ' + JSON.stringify(items).slice(0, 1200);
        return detail;
      }).catch(e2 => 'EXTPAGE_ERR ' + e2.message);
      console.log('chrome://extensions text:', extText);
      await extPage.close().catch(() => {});
    } catch (e2) { console.log('extensions page diag failed:', e2.message); }
    throw waitErr;
  }
  report('automation content script injected', true);

  // Show the browser window to the test by focusing the page.
  await page.bringToFront();
  await page.mouse.click(100, 100).catch(() => {});
  await sleep(300);
  let usedXdotool = false;
  try {
    execFileSync('xdotool', ['key', 'ctrl+shift+k'], { timeout: 5000 });
    usedXdotool = true;
    console.log('sent Ctrl+Shift+K via xdotool (real X11 key event)');
  } catch (e) {
    console.log('xdotool unavailable, using CDP keyboard:', e.message);
  }
  if (!usedXdotool) {
    await page.keyboard.down('Control');
    await page.keyboard.down('Shift');
    await page.keyboard.press('KeyK');
    await page.keyboard.up('Shift');
    await page.keyboard.up('Control');
  }
  let panelOpen = false;
  try {
    await page.waitForFunction(() => {
      const h = document.getElementById('mf-automation-host');
      return !!(h && h.shadowRoot && h.shadowRoot.getElementById('mf-panel') && h.shadowRoot.getElementById('mf-panel').classList.contains('open'));
    }, { timeout: 6000 });
    panelOpen = true;
  } catch (e) { /* fall through to SW toggle */ }
  if (!panelOpen) {
    // Fallback: toggle via the extension service worker (grants no activeTab).
    const swTarget = browser.targets().find(t => t.type() === 'service_worker' && t.url().includes('/js/background.js'));
    if (swTarget) {
      const worker = await swTarget.worker();
      await worker.evaluate(async () => {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]) await chrome.tabs.sendMessage(tabs[0].id, { action: 'mf-auto-toggle-panel' }).catch(() => {});
      });
      await sleep(1200);
      panelOpen = await page.evaluate(() => {
        const h = document.getElementById('mf-automation-host');
        return !!(h && h.shadowRoot && h.shadowRoot.getElementById('mf-panel').classList.contains('open'));
      });
      console.log('INFO  panel opened via SW fallback (activeTab grant may be missing for recording)');
    }
  }
  report('automation panel opens (Ctrl+Shift+K or SW fallback)', panelOpen);

  async function swEval(expr) {
    const t = browser.targets().find(t => t.type() === 'service_worker' && t.url().includes('/js/background.js'));
    if (!t) return 'no-sw-target';
    const w = await t.worker();
    return w.evaluate(expr);
  }
  // Full-page batch crawl (no recording grant needed)
  await shadowEval(() => {
    const r = document.getElementById('mf-automation-host').shadowRoot;
    r.getElementById('mf-crawl-mode').value = 'fullpage';
    r.getElementById('mf-crawl-max').value = '2';
    r.getElementById('mf-btn-crawl').click();
  });
  const shots = await waitForFile(/^mf-page-.*\.png$/, 90000, 2);
  try {
    const swItems = await swEval("(async()=>{const items=await chrome.downloads.search({});return items.map(d=>d.filename+'|'+d.state+'|'+(d.error||'')+'|'+d.bytesReceived).join('; ');})()");
    console.log('DOWNLOADS SEARCH after batch:', swItems);
  } catch (e) { console.log('downloads search failed:', e.message); }
  report('full-page batch crawl downloads page captures', shots.length >= 2, shots.join(', '));
  const reports = await waitForFile(/^mf-crawl-report-.*\.html$/, 30000, 1);
  report('crawl HTML report downloaded', reports.length >= 1, reports.join(', '));

  try { execFileSync('xdotool', ['search', '--name', 'Index', 'windowactivate', '--sync'], { timeout: 5000 }); console.log('window activated via xdotool'); } catch (e) { console.log('xdotool windowactivate skipped:', e.message); }
  await page.mouse.click(640, 300).catch(() => {});
  await sleep(700);
  // Panel recording (needs the shortcut grant; SW fallback alone will fail here)
  await shadowEval(() => {
    const r = document.getElementById('mf-automation-host').shadowRoot;
    r.getElementById('mf-rec-sec').value = '2';
    r.getElementById('mf-rec-fmt').value = 'webm';
    r.getElementById('mf-btn-record').click();
  });
  const rec1 = await waitForFile(/^mf-recording-.*\.webm$/, 45000, 1);
  const rec1Path = rec1.length ? [DL, path.join(os.homedir(), 'Downloads')].map(d => path.join(d, rec1[0])).find(f => fs.existsSync(f)) : null;
  report('panel recording downloads a clip', !!rec1Path && fs.statSync(rec1Path).size > 1000, rec1.join(', '));

  // Continuous crawl recording: auto-visits links while recording
  const before = [...new Set([DL, path.join(os.homedir(), 'Downloads')].flatMap(d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => /^mf-recording-.*\.webm$/.test(f)) : []))].length;
  await shadowEval(() => {
    const r = document.getElementById('mf-automation-host').shadowRoot;
    r.getElementById('mf-crawl-mode').value = 'continuous';
    r.getElementById('mf-crawl-max').value = '2';
    r.getElementById('mf-crawl-recfmt').value = 'webm';
    r.getElementById('mf-crawl-scroll').checked = false;
    r.getElementById('mf-btn-crawl').click();
  });
  const recAfter = await waitForFile(/^mf-recording-.*\.webm$/, 120000, before + 1);
  report('crawl recording (auto-visit) downloads a clip', recAfter.length > before, recAfter.join(', '));
  try {
    const lt = await page.evaluate(() => {
      const h = document.getElementById('mf-automation-host');
      return h && h.shadowRoot ? h.shadowRoot.getElementById('mf-log').textContent : '(no panel)';
    });
    console.log('PANEL LOG:\n' + lt);
  } catch (_) {}
} catch (e) {
  try { const lt = await page.evaluate(() => { const h = document.getElementById('mf-automation-host'); return h && h.shadowRoot ? h.shadowRoot.getElementById('mf-log').textContent : '(no panel)'; }); console.log('PANEL LOG:\n' + lt); } catch (_) {}
  report('harness error', false, e.message);
  console.error(e);
} finally {
  await browser.close().catch(() => {});
}
try { const lt = await page.evaluate(() => { const h = document.getElementById('mf-automation-host'); return h && h.shadowRoot ? h.shadowRoot.getElementById('mf-log').textContent : '(no panel)'; }); console.log('PANEL LOG:\n' + lt); } catch (_) {}
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
