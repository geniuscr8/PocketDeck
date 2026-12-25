/* PocketDeck splash tour capture: per-slide screenshots + screencast video.
   Replay on desktop/CI (headed under Xvfb works too):
     cd tests/desktop && npm install puppeteer-core@23
     CHROME_BIN=/usr/bin/google-chrome node splash-tour.mjs
   Outputs docs/splash-<n>.png and docs/splash-tour.webm in the repo. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DOCS = path.join(ROOT, 'docs');
const FRAMES = process.env.PD_FRAMES || '/tmp/pocketdeck-splash-frames';
fs.mkdirSync(DOCS, { recursive: true });
fs.mkdirSync(FRAMES, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  headless: process.env.PD_HEADED === '0' ? 'new' : false,
  args: [
    `--load-extension=${ROOT}`,
    `--user-data-dir=${process.env.PD_PROFILE || '/tmp/pocketdeck-splash-profile'}`,
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--window-size=390,844'
  ]
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
  const cdp = await page.createCDPSession();
  await cdp.send('Page.enable');
  let frameIdx = 0;
  cdp.on('Page.screencastFrame', async ev => {
    fs.writeFileSync(path.join(FRAMES, `f${String(frameIdx++).padStart(4, '0')}.jpg`), Buffer.from(ev.data, 'base64'));
    await cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
  });

  const extId = await page.evaluate(async () => {
    const sws = await navigator.serviceWorker.getRegistrations().catch(() => []);
    return sws.length ? new URL(sws[0].scope).host : null;
  }).catch(() => null);
  // Extension pages are reachable by id from the service-worker target instead:
  let extUrl = `chrome-extension://${process.env.PD_EXT_ID || ''}/pages/help/splash.html`;
  if (!process.env.PD_EXT_ID) {
    const target = browser.targets().find(t => t.type() === 'service_worker' && t.url().includes('/js/background.js'));
    if (!target) throw new Error('extension service worker target not found');
    extUrl = `chrome-extension://${new URL(target.url()).host}/pages/help/splash.html`;
  }

  await page.goto(extUrl, { waitUntil: 'load', timeout: 30000 });
  await sleep(1500);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 75, everyNthFrame: 2, maxWidth: 780, maxHeight: 1688 }).catch(() => {});
  for (let slide = 1; slide <= 4; slide++) {
    await sleep(900);
    await page.screenshot({ path: path.join(DOCS, `splash-${slide}.png`) });
    if (slide < 4) {
      await page.evaluate(() => document.getElementById('next').click());
      await sleep(500);
    }
  }
  await sleep(900);
  await cdp.send('Page.stopScreencast').catch(() => {});
  await sleep(600);
  console.log(`captured 4 slides, ${frameIdx} screencast frames`);
  if (frameIdx >= 10) {
    try {
      execFileSync('ffmpeg', ['-y', '-framerate', '10', '-i', path.join(FRAMES, 'f%04d.jpg'),
        '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '32', '-pix_fmt', 'yuv420p',
        path.join(DOCS, 'splash-tour.webm')], { stdio: 'inherit' });
      console.log('assembled docs/splash-tour.webm');
    } catch (e) {
      console.log('ffmpeg assembly skipped:', e.message);
    }
  } else {
    console.log('too few screencast frames; tour video not assembled (screenshots still saved)');
  }
} finally {
  await browser.close().catch(() => {});
}
