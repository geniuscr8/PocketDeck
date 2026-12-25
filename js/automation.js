/* PocketDeck Automation panel + step executor (content script). */
(function () {
  "use strict";
  if (window.__mfAutomationLoaded) return;
  window.__mfAutomationLoaded = true;

  var DEVICES = [{"slug": "apple-watch-serie-6", "name": "Apple Watch Serie 6", "w": 162, "h": 197}, {"slug": "samsung-galaxy-s20", "name": "Samsung Galaxy S20", "w": 360, "h": 800}, {"slug": "xiaomi-mi-11i", "name": "Xiaomi Mi 11i", "w": 360, "h": 800}, {"slug": "huawei-p30-pro", "name": "Huawei P30 PRO", "w": 360, "h": 780}, {"slug": "google-pixel-5", "name": "Google Pixel5", "w": 393, "h": 851}, {"slug": "oneplus-nord-2", "name": "Oneplus Nord 2", "w": 412, "h": 915}, {"slug": "apple-iphone-5", "name": "iPhone 5", "w": 320, "h": 568}, {"slug": "apple-iphone-se", "name": "iPhone SE 2016", "w": 320, "h": 568}, {"slug": "apple-iphone-x", "name": "iPhone X", "w": 375, "h": 812}, {"slug": "apple-iphone-xr", "name": "iPhone XR 2018", "w": 414, "h": 896}, {"slug": "apple-ipad-mini", "name": "iPad Mini", "w": 768, "h": 1024}, {"slug": "apple-ipad-air-4", "name": "iPad Air 4", "w": 820, "h": 1180}, {"slug": "apple-ipad-pro-11-2018", "name": "iPad PRO 11", "w": 834, "h": 1194}, {"slug": "samsung-galaxy-tab-s7", "name": "Galaxy Tab S7", "w": 800, "h": 1280}, {"slug": "macbook-air", "name": "Macbook Air", "w": 1280, "h": 800}, {"slug": "dell-latitude-14-3420", "name": "Dell Latitude", "w": 1440, "h": 809}, {"slug": "apple-iphone-11", "name": "iPhone 11", "w": 414, "h": 896}, {"slug": "apple-iphone-11-pro", "name": "iPhone 11 PRO", "w": 375, "h": 812}, {"slug": "apple-iphone-11-pro-max", "name": "iPhone 11 PRO MAX", "w": 414, "h": 896}, {"slug": "apple-iphone-12-mini", "name": "iPhone 12 Mini", "w": 360, "h": 780}, {"slug": "apple-iphone-12", "name": "iPhone 12", "w": 390, "h": 844}, {"slug": "apple-iphone-12-pro", "name": "iPhone 12 PRO", "w": 390, "h": 844}, {"slug": "apple-iphone-12-pro-max", "name": "iPhone 12 PRO MAX", "w": 428, "h": 926}, {"slug": "apple-iphone-13-mini-2021", "name": "iPhone 13 Mini", "w": 375, "h": 812}, {"slug": "apple-iphone-13-2021", "name": "iPhone 13", "w": 390, "h": 844}, {"slug": "apple-iphone-13-pro-2021", "name": "iPhone 13 PRO", "w": 390, "h": 844}, {"slug": "apple-iphone-13-pro-max-2021", "name": "iPhone 13 PRO MAX", "w": 428, "h": 926}, {"slug": "apple-iphone-14-2022", "name": "iPhone 14", "w": 390, "h": 844}, {"slug": "apple-iphone-14-max-2022", "name": "iPhone 14 Plus", "w": 428, "h": 926}, {"slug": "apple-iphone-14-pro-2022", "name": "iPhone 14 PRO", "w": 390, "h": 844}, {"slug": "apple-iphone-14-pro-max-2022", "name": "iPhone 14 PRO MAX", "w": 428, "h": 928}, {"slug": "apple-iphone-15-2023", "name": "iPhone 15", "w": 393, "h": 852}, {"slug": "apple-iphone-15-plus-2023", "name": "iPhone 15 Plus", "w": 430, "h": 932}, {"slug": "apple-iphone-15-pro-2023", "name": "iPhone 15 PRO", "w": 393, "h": 852}, {"slug": "apple-iphone-15-pro-max-2023", "name": "iPhone 15 PRO MAX", "w": 430, "h": 932}, {"slug": "apple-iphone-16-2024", "name": "iPhone 16", "w": 393, "h": 852}, {"slug": "apple-iphone-16-plus-2024", "name": "iPhone 16 Plus", "w": 430, "h": 932}, {"slug": "apple-iphone-16-pro-max-2024", "name": "iPhone 16 PRO MAX", "w": 440, "h": 956}, {"slug": "apple-iphone-17-2025", "name": "iPhone 17", "w": 402, "h": 874}, {"slug": "apple-iphone-air-2025", "name": "iPhone Air", "w": 420, "h": 912}, {"slug": "apple-iphone-17-pro-2025", "name": "iPhone 17 PRO", "w": 402, "h": 873}, {"slug": "apple-iphone-17-pro-max-2025", "name": "iPhone 17 PRO MAX", "w": 440, "h": 956}, {"slug": "apple-macbook-pro-16-2021", "name": "MacBook Pro M1 16\"", "w": 1728, "h": 1117}, {"slug": "samsung-galaxy-z-flip3-2021", "name": "Galaxy Z Flip3", "w": 360, "h": 880}, {"slug": "oppo-find-x3-pro", "name": "OPPO Find X3 PRO", "w": 360, "h": 804}, {"slug": "samsung-galaxy-a12-2021", "name": "Galaxy A12", "w": 360, "h": 800}, {"slug": "samsung-galaxy-s21-ultra", "name": "Galaxy S21 Ultra", "w": 360, "h": 800}, {"slug": "google-pixel-6-pro", "name": "Google Pixel 6 PRO", "w": 360, "h": 780}, {"slug": "xiaomi-12-2022", "name": "Xiaomi 12", "w": 360, "h": 800}, {"slug": "samsung-galaxy-note20-ultra", "name": "Galaxy Note20 Ultra", "w": 412, "h": 883}, {"slug": "samsung-galaxy-s22-2022", "name": "Galaxy S22", "w": 360, "h": 780}, {"slug": "samsung-galaxy-s22-plus-2022", "name": "Galaxy S22+", "w": 360, "h": 780}, {"slug": "samsung-galaxy-s22-ultra-2022", "name": "Galaxy S22 ULTRA", "w": 360, "h": 772}, {"slug": "google-pixel-8-2024", "name": "Google Pixel 8", "w": 412, "h": 915}, {"slug": "samsung-galaxy-fold2", "name": "Galaxy Fold2", "w": 884, "h": 1104}, {"slug": "samsung-galaxy-s24-2024", "name": "Samsung Galaxy S24", "w": 360, "h": 780}, {"slug": "samsung-galaxy-s24-ultra-2024", "name": "Galaxy S24 ULTRA", "w": 384, "h": 832}, {"slug": "samsung-galaxy-a17-2025", "name": "Samsung Galaxy A17", "w": 412, "h": 892}, {"slug": "apple-imac-24-inch-2021", "name": "Apple iMac 24\"", "w": 2048, "h": 1152}, {"slug": "samsung-smart-tv", "name": "Samsung Smart TV", "w": 1920, "h": 1080}, {"slug": "self-service-kiosk", "name": "Self service kiosk", "w": 1080, "h": 1920}, {"slug": "zebra-mc330", "name": "Zebra MC330", "w": 480, "h": 800}, {"slug": "zebra-tc78", "name": "Zebra TC78", "w": 412, "h": 818}, {"slug": "sonoff-nspanel-pro", "name": "Sonoff NSPanel Pro", "w": 480, "h": 480}, {"slug": "non-branded-android-smartphone", "name": "Non branded smartphone", "w": 360, "h": 800}, {"slug": "infinix-hot-70-2026", "name": "Infinix Hot 70", "w": 360, "h": 788}, {"slug": "google-pixel-10-2026", "name": "Google Pixel 10", "w": 412, "h": 924}, {"slug": "google-pixel-10-pro-2026", "name": "Google Pixel 10 PRO", "w": 410, "h": 912}, {"slug": "google-pixel-10-pro-fold-2026", "name": "Pixel 10 Fold", "w": 412, "h": 901}, {"slug": "samsung-galaxy-s26-ultra-2026", "name": "Galaxy S26 ULTRA", "w": 412, "h": 891}, {"slug": "motorola-razr-70-ultra-2026", "name": "Motorola Razr 70 Ultra", "w": 412, "h": 1008}, {"slug": "apple-iphone-18-pro-2026", "name": "iPhone 18 PRO", "w": 402, "h": 873}, {"slug": "apple-iphone-18-pro-max-2026", "name": "iPhone 18 PRO MAX", "w": 440, "h": 956}, {"slug": "apple-iphone-duo-folded-2026", "name": "iPhone Duo", "w": 466, "h": 678}, {"slug": "apple-iphone-duo-unfolded-2026", "name": "iPhone Duo", "w": 890, "h": 626}, {"slug": "motorola-moto-g87-2026", "name": "Motorola Moto G87", "w": 424, "h": 924}, {"slug": "google-pixel-11-pro-2026", "name": "Google Pixel 11 PRO", "w": 410, "h": 914}, {"slug": "google-pixel-11-pro-xl-2026", "name": "Google Pixel 11 Pro XL", "w": 448, "h": 997}, {"slug": "tv-samsung-the-frame-4k-qled-65-inches", "name": "The Frame 4K QLED TV", "w": 1920, "h": 1080}, {"slug": "samsung-galaxy-z-fold8-folded-2026", "name": "Galaxy Fold8", "w": 416, "h": 657}, {"slug": "samsung-galaxy-z-fold8-unfolded-2026", "name": "Galaxy Fold8", "w": 816, "h": 616}, {"slug": "dell-22-inch-pc-monitor", "name": "Dell E2222H", "w": 1920, "h": 1080}, {"slug": "hp-omnibook-5-laptopai-14-inches-2026", "name": "HP OmniBook 5", "w": 1536, "h": 960}, {"slug": "xiaomi-17-2026", "name": "Xiaomi 17", "w": 406, "h": 885}, {"slug": "xiaomi-17-ultra-2026", "name": "Xiaomi 17 Ultra", "w": 400, "h": 869}, {"slug": "xiaomi-17t-2026", "name": "Xiaomi 17T", "w": 423, "h": 919}, {"slug": "xiaomi-17t-pro-2026", "name": "Xiaomi 17T Pro", "w": 427, "h": 924}, {"slug": "xiaomi-redmi-note-17-2026", "name": "Redmi Note 17", "w": 393, "h": 871}, {"slug": "hp-chromebook-14-inch-laptop-2026-14a-nm0005nfx", "name": "Chromebook 14a", "w": 1366, "h": 768}, {"slug": "lenovo-thinkpad-p14s-gen-6-14-inch-laptop-2025", "name": "ThinkPad P14s Gen 6", "w": 1707, "h": 1067}, {"slug": "apple-macbook-neo-2026", "name": "MacBook Neo 13\"", "w": 1204, "h": 753}, {"slug": "apple-macbook-air-m5-13-inches-2026", "name": "MacBook Air M5 13\"", "w": 1470, "h": 956}, {"slug": "apple-macbook-pro-m5-touch-16-inches-2026", "name": "MacBook Pro M5 16\"", "w": 1736, "h": 1133}, {"slug": "apple-studio-display-27-inches-2026", "name": "Studio Display 27\"", "w": 2560, "h": 1440}, {"slug": "apple-ipad-11-2025", "name": "iPad A16 11\"", "w": 820, "h": 1180}, {"slug": "apple-homeview-2026", "name": "Apple HomeView", "w": 544, "h": 544}, {"slug": "apple-ipad-pro-13-2026", "name": "iPad Pro 13\"", "w": 1032, "h": 1376}, {"slug": "samsung-galaxy-tab-active5-pro-5g-entreprise-edition-2026", "name": "Galaxy Tab Active5 Pro", "w": 1280, "h": 800}, {"slug": "honor-600-pro-2026", "name": "Honor 600 Pro", "w": 421, "h": 909}, {"slug": "tpe-pax-a920-pro", "name": "PAX A920 Pro", "w": 360, "h": 720}];

  var host = document.createElement("div");
  host.id = "mf-automation-host";
  host.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647;width:0;height:0;";
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    "<style>" +
    ":host{all:initial}" +
    "#mf-panel{display:none;position:absolute;right:0;bottom:0;width:356px;max-width:92vw;max-height:82vh;overflow:auto;background:#15181d;color:#e8ecf1;border:1px solid #343b46;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,.5);font:12px/1.45 system-ui,sans-serif;padding:12px}" +
    "#mf-panel.open{display:block}" +
    "#mf-panel h3{margin:0 0 8px;font-size:13px}" +
    "#mf-panel label{display:block;margin:8px 0 2px;color:#9fb0c3}" +
    "#mf-panel select,#mf-panel input,#mf-panel textarea{width:100%;box-sizing:border-box;background:#0d1013;color:#e8ecf1;border:1px solid #343b46;border-radius:6px;padding:6px;margin:2px 0}" +
    "#mf-panel textarea{height:96px;font-family:ui-monospace,monospace;font-size:11px}" +
    "#mf-panel button{background:#2563eb;color:#fff;border:0;border-radius:6px;padding:7px 10px;margin:4px 4px 0 0;cursor:pointer;font-size:12px}" +
    "#mf-panel button.secondary{background:#2a313b}" +
    "#mf-panel .row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}" +
    "#mf-log{background:#0d1013;border:1px solid #343b46;border-radius:6px;padding:6px;height:110px;overflow:auto;font-family:ui-monospace,monospace;font-size:10.5px;white-space:pre-wrap;margin-top:8px}" +
    "#mf-panel .chk{display:inline-flex;gap:5px;align-items:center;margin:6px 10px 0 0;color:#e8ecf1}" +
    "#mf-panel .chk input{width:auto;margin:0}" +
    "</style>" +
    '<div id="mf-panel">' +
    "<h3>PocketDeck Automation</h3>" +
    '<label>Device</label><select id="mf-dev"></select>' +
    '<div class="row"><label class="chk"><input type="checkbox" id="mf-fullpage"> Full page</label>' +
    '<select id="mf-fmt" style="width:96px"><option value="png">PNG</option><option value="jpeg">JPEG</option></select></div>' +
    '<label>Watermark</label>' +
    '<div class="row"><label class="chk"><input type="checkbox" id="mf-wm-enabled"> Enable</label><input id="mf-wm-text" value="PocketDeck" style="flex:1" placeholder="Watermark text"></div>' +
    '<div class="row"><select id="mf-wm-pos" style="width:158px"><option value="center">Center (diagonal)</option><option value="top-left">Top-left</option><option value="top-center">Top-center</option><option value="top-right">Top-right</option><option value="bottom-left">Bottom-left</option><option value="bottom-center">Bottom-center</option><option value="bottom-right" selected>Bottom-right</option></select><input id="mf-wm-opacity" type="range" min="0.1" max="0.9" step="0.05" value="0.35" title="Opacity" style="flex:1"></div>' +
    '<div class="row">' +
    '<button id="mf-btn-capture">Capture</button>' +
    '<button id="mf-btn-all" class="secondary">Capture all devices</button>' +
    "</div>" +
    '<label>Record (seconds / format)</label>' +
    '<div class="row"><input id="mf-rec-sec" type="number" value="10" min="1" max="600" style="width:70px">' +
    '<select id="mf-rec-fmt" style="width:100px"><option value="mp4">MP4</option><option value="webm">WebM</option><option value="gif">GIF</option></select>' +
    '<button id="mf-btn-record">Start recording</button><button id="mf-btn-stoprec" class="secondary">Stop</button></div>' +
    '<label>Workflow preset</label><select id="mf-preset">' +
    '<option value="">— custom —</option>' +
    '<option value="fullpage">Full-page capture</option>' +
    '<option value="tour">Device resize tour</option>' +
    '<option value="scroll">Scroll + capture</option>' +
    '<option value="form">Fill form + submit + capture</option>' +
    "</select>" +
    '<label>Steps (JSON array)</label><textarea id="mf-steps" spellcheck="false"></textarea>' +
    '<div class="row"><button id="mf-btn-run">Run workflow</button></div>' +
    '<label>Schedule capture</label>' +
    '<div class="row"><select id="mf-interval" style="width:130px">' +
    '<option value="0">Off</option><option value="1">Every 1 min</option><option value="5">Every 5 min</option>' +
    '<option value="15">Every 15 min</option><option value="60">Every 60 min</option></select>' +
    '<button id="mf-btn-schedule" class="secondary">Apply</button></div>' +
    '<label class="chk"><input type="checkbox" id="mf-autonav"> Auto-capture on navigation</label>' +
    '<label>Trigger automations</label>' +
    '<div class="row"><select id="mf-rule-trigger" style="width:130px"><option value="url">URL match (regex)</option><option value="element">Element appears</option><option value="element-click">Element clicked</option><option value="text">Text appears</option><option value="download">Download starts</option><option value="interval">Interval (minutes)</option><option value="daily">Daily at HH:MM</option><option value="manual">Manual only</option></select>' +
    '<input id="mf-rule-value" placeholder="pattern / selector / text / HH:MM" style="flex:1"></div>' +
    '<select id="mf-rule-action-type" style="width:160px"><option value="capture">Capture</option><option value="steps">Run steps</option><option value="record">Record</option><option value="openUrl">Open URL</option><option value="reload">Reload tab</option></select>' +
    '<textarea id="mf-rule-action-json" spellcheck="false"></textarea>' +
    '<div class="row"><button id="mf-btn-rule-add">Add trigger rule</button></div>' +
    '<div id="mf-rules-list"></div>' +
    '<label>Site crawl (links on this page)</label>' +
    '<div class="row"><input id="mf-crawl-max" type="number" value="10" min="1" max="100" style="width:64px" title="Max pages"><select id="mf-crawl-depth" style="width:104px"><option value="0">Depth 0</option><option value="1" selected>Depth 1</option><option value="2">Depth 2</option></select><select id="mf-crawl-mode" style="width:158px"><option value="fullpage">Full-page screenshots</option><option value="continuous">Record all pages (one file)</option><option value="perPage">Record per page</option></select></div>' +
    '<div class="row"><select id="mf-crawl-recfmt" style="width:100px"><option value="mp4">MP4</option><option value="webm">WebM</option><option value="gif">GIF</option></select><input id="mf-crawl-sec" type="number" value="5" min="1" max="120" style="width:64px" title="Seconds per page (per-page recording)"></div>' +
    '<label class="chk"><input type="checkbox" id="mf-crawl-scroll" checked> Scroll tour</label><label class="chk"><input type="checkbox" id="mf-crawl-same" checked> Same origin only</label>' +
    '<div class="row"><button id="mf-btn-crawl" title="Recording requires the extension invoked on this tab first (Ctrl+Shift+K or toolbar click)">Start site crawl</button></div>' +
    '<div id="mf-log"></div>' +
    '<div class="row"><button id="mf-btn-docs" class="secondary">Docs</button><button id="mf-btn-close" class="secondary">Close</button></div>' +
    "</div>";
  (document.body || document.documentElement).appendChild(host);

  function $(id) { return root.getElementById(id); }
  var panel = $("mf-panel"), logEl = $("mf-log");
  function log(text) {
    var line = "[" + new Date().toLocaleTimeString() + "] " + text;
    logEl.textContent = (line + "\n" + logEl.textContent).split("\n").slice(0, 80).join("\n");
  }
  function selectedDevice() {
    var v = $("mf-dev").value;
    if (!v || v === "current") return null;
    try { return JSON.parse(v); } catch (e) { return null; }
  }
  function send(msg) {
    return chrome.runtime.sendMessage(msg).then(function (r) {
      if (r && r.ok === false) log("error: " + (r.error || "failed"));
      return r;
    }).catch(function (e) { log("error: " + (e && e.message || e)); });
  }

  var devSel = $("mf-dev");
  devSel.innerHTML = '<option value="current">Current window size</option>' +
    DEVICES.map(function (d) {
      return '<option value="' + JSON.stringify({ slug: d.slug, w: d.w, h: d.h }).replace(/"/g, "&quot;") + '">' +
        d.slug + " (" + d.w + "×" + d.h + ")</option>";
    }).join("");

  var PRESETS = {
    fullpage: [{ action: "screenshot", fullPage: true, format: "png" }],
    tour: [
      { action: "screenshot", device: { slug: "apple-iphone-15-2023", w: 393, h: 852 } },
      { action: "screenshot", device: { slug: "apple-ipad-air-4", w: 820, h: 1180 } },
      { action: "screenshot", device: { slug: "samsung-galaxy-s24-ultra-2024", w: 412, h: 915 } },
      { action: "restoreWindow" }
    ],
    scroll: [
      { action: "scroll", y: 600 }, { action: "wait", ms: 400 },
      { action: "scroll", y: 600 }, { action: "wait", ms: 400 },
      { action: "screenshot" }
    ],
    form: [
      { action: "fill", selector: "input[name=email], input[type=email]", value: "demo@example.com" },
      { action: "fill", selector: "input[name=password], input[type=password]", value: "demo-password" },
      { action: "click", selector: "button[type=submit], input[type=submit]" },
      { action: "wait", ms: 1200 },
      { action: "screenshot" }
    ]
  };
  $("mf-preset").addEventListener("change", function () {
    var p = PRESETS[this.value];
    if (p) $("mf-steps").value = JSON.stringify(p, null, 2);
  });
  $("mf-btn-docs").addEventListener("click", function () { send({ action: "mf-auto-open-docs" }); });
  $("mf-btn-close").addEventListener("click", function () { panel.classList.remove("open"); });
  $("mf-btn-capture").addEventListener("click", function () {
    send({ action: "mf-auto-capture", device: selectedDevice(), fullPage: $("mf-fullpage").checked, format: $("mf-fmt").value })
      .then(function () { log("capture done"); });
  });
  $("mf-btn-all").addEventListener("click", function () {
    send({ action: "mf-auto-capture-all", devices: DEVICES, format: $("mf-fmt").value })
      .then(function () { log("capture-all finished"); });
  });
  $("mf-btn-record").addEventListener("click", function () {
    var sec = Math.max(1, Math.min(600, parseInt($("mf-rec-sec").value, 10) || 10));
    send({ action: "mf-auto-record", seconds: sec, format: $("mf-rec-fmt").value })
      .then(function () { log("recording started (" + sec + "s, " + $("mf-rec-fmt").value + ")"); });
  });
  $("mf-btn-stoprec").addEventListener("click", function () {
    send({ action: "mf-auto-record-stop" }).then(function () { log("recording stopped/saved"); });
  });
  $("mf-btn-run").addEventListener("click", function () {
    var steps;
    try { steps = JSON.parse($("mf-steps").value || "[]"); }
    catch (e) { log("invalid JSON: " + e.message); return; }
    if (!Array.isArray(steps)) { log("steps must be a JSON array"); return; }
    send({ action: "mf-auto-run-steps", steps: steps }).then(function () { log("workflow dispatched"); });
  });
  $("mf-btn-schedule").addEventListener("click", function () {
    send({ action: "mf-auto-schedule", intervalMinutes: parseInt($("mf-interval").value, 10) || 0, device: selectedDevice(), fullPage: $("mf-fullpage").checked, format: $("mf-fmt").value })
      .then(function () { log("schedule applied"); });
  });
  $("mf-autonav").addEventListener("change", function () {
    send({ action: "mf-auto-set-autonav", enabled: this.checked, device: selectedDevice(), fullPage: $("mf-fullpage").checked, format: $("mf-fmt").value })
      .then(function () { log("auto-capture on navigation " + (this.checked ? "on" : "off")); }.bind(this));
  });

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function waitForEl(selector, timeout) {
    var t0 = Date.now();
    return new Promise(function (res, rej) {
      (function poll() {
        var el = selector ? document.querySelector(selector) : null;
        if (el) { res(el); return; }
        if (Date.now() - t0 > (timeout || 8000)) { rej(new Error("selector not found: " + selector)); return; }
        setTimeout(poll, 120);
      })();
    });
  }
  function setInputValue(el, value) {
    var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  async function execStep(step) {
    switch (step.action) {
      case "click": {
        var el = await waitForEl(step.selector, step.timeout);
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        await sleep(180);
        el.click();
        return;
      }
      case "fill": {
        var fel = await waitForEl(step.selector, step.timeout);
        fel.focus();
        setInputValue(fel, String(step.value != null ? step.value : ""));
        if (step.pressEnter) fel.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        return;
      }
      case "type": {
        var tel = await waitForEl(step.selector, step.timeout);
        tel.focus();
        for (var ch of String(step.text || "")) {
          tel.value += ch;
          tel.dispatchEvent(new KeyboardEvent("keydown", { key: ch, bubbles: true }));
          tel.dispatchEvent(new Event("input", { bubbles: true }));
          await sleep(step.delay || 30);
        }
        tel.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      case "scroll": {
        if (step.selector) {
          var sel = await waitForEl(step.selector, step.timeout);
          sel.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
          window.scrollBy({ top: step.y || 600, left: step.x || 0, behavior: step.instant ? "auto" : "smooth" });
        }
        await sleep(step.ms || 500);
        return;
      }
      case "scrollTo": {
        window.scrollTo(step.x || 0, step.y || 0);
        await sleep(step.ms != null ? step.ms : 350);
        return;
      }
      case "wait":
        await sleep(step.ms || 500);
        return;
      case "waitFor": {
        if (step.text) {
          var t0 = Date.now();
          while (Date.now() - t0 < (step.timeout || 8000)) {
            if (document.body && document.body.innerText.indexOf(step.text) >= 0) return;
            await sleep(150);
          }
          throw new Error("text not found: " + step.text);
        }
        await waitForEl(step.selector, step.timeout);
        return;
      }
      case "reload":
        location.reload();
        return;
      case "navigate":
        location.href = step.url;
        return;
      default:
        throw new Error("unknown step action: " + step.action);
    }
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || typeof msg.action !== "string") return;
    if (msg.action === "mf-auto-toggle-panel") {
      panel.classList.toggle("open");
      sendResponse({ ok: true });
      return;
    }
    if (msg.action === "mf-auto-log") { log(String(msg.text || "")); return; }
    if (msg.action === "mf-auto-page-size") {
      sendResponse({
        scrollWidth: Math.max(document.documentElement.scrollWidth, document.body ? document.body.scrollWidth : 0),
        scrollHeight: Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0),
        innerW: window.innerWidth, innerH: window.innerHeight,
        scrollX: window.scrollX, scrollY: window.scrollY
      });
      return;
    }
    if (msg.action === "mf-crawl-links") {
      var found = [];
      var anchors = document.querySelectorAll("a[href]");
      for (var i = 0; i < anchors.length; i++) {
        try {
          var u = new URL(anchors[i].href);
          if (!/^https?:$/.test(u.protocol)) continue;
          u.hash = "";
          if (msg.sameOriginOnly !== false && u.origin !== location.origin) continue;
          found.push(u.href);
        } catch (e) {}
      }
      var uniq = Array.from(new Set(found)).slice(0, msg.maxLinks || 50);
      sendResponse({ ok: true, links: uniq, url: location.href });
      return;
    }
    if (msg.action === "mf-auto-step") {
      execStep(msg.step || {}).then(
        function () { sendResponse({ ok: true }); },
        function (e) { sendResponse({ ok: false, error: String(e && e.message || e) }); }
      );
      return true;
    }
  });
  
  /* ---- Trigger rules: panel UI + in-page (element/text/click) engine ---- */
  var rulesListEl = $("mf-rules-list");
  var ACTION_DEFAULTS = {
    capture: { device: null, fullPage: false, format: "png" },
    steps: [{ action: "wait", ms: 500 }, { action: "screenshot" }],
    record: { seconds: 5, format: "mp4" },
    openUrl: { url: "https://example.com", newTab: true },
    reload: {}
  };
  $("mf-rule-action-type").addEventListener("change", function () {
    $("mf-rule-action-json").value = JSON.stringify(ACTION_DEFAULTS[this.value] || {}, null, 2);
  });
  $("mf-rule-action-json").value = JSON.stringify(ACTION_DEFAULTS.capture, null, 2);

  function renderRules(rules) {
    rulesListEl.innerHTML = "";
    if (!rules || !rules.length) {
      var empty = document.createElement("div");
      empty.style.color = "#9fb0c3";
      empty.textContent = "No trigger rules yet.";
      rulesListEl.appendChild(empty);
      return;
    }
    rules.forEach(function (rule) {
      var row = document.createElement("div");
      row.className = "row";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = rule.enabled !== false;
      cb.title = "Enabled";
      cb.addEventListener("change", function () {
        chrome.runtime.sendMessage({ action: "mf-auto-rule-toggle", id: rule.id, enabled: cb.checked })
          .then(function (r) { if (r && r.rules) renderRules(r.rules); }).catch(function () {});
      });
      var label = document.createElement("span");
      label.style.flex = "1";
      label.textContent = (rule.name || rule.id) + " → " + ((rule.action && rule.action.type) || "?");
      var runBtn = document.createElement("button");
      runBtn.textContent = "Run";
      runBtn.className = "secondary";
      runBtn.addEventListener("click", function () {
        chrome.runtime.sendMessage({ action: "mf-auto-rule-run", id: rule.id })
          .then(function () { log("rule executed: " + (rule.name || rule.id)); })
          .catch(function (e) { log("rule run failed: " + (e && e.message || e)); });
      });
      var delBtn = document.createElement("button");
      delBtn.textContent = "Delete";
      delBtn.className = "secondary";
      delBtn.addEventListener("click", function () {
        chrome.runtime.sendMessage({ action: "mf-auto-rule-delete", id: rule.id })
          .then(function (r) { if (r && r.rules) renderRules(r.rules); }).catch(function () {});
      });
      row.appendChild(cb); row.appendChild(label); row.appendChild(runBtn); row.appendChild(delBtn);
      rulesListEl.appendChild(row);
    });
  }
  function refreshRules() {
    return chrome.runtime.sendMessage({ action: "mf-auto-rules-get" })
      .then(function (r) { if (r && r.rules) renderRules(r.rules); return r; })
      .catch(function () { return null; });
  }
  $("mf-btn-rule-add").addEventListener("click", function () {
    var trigger = { type: $("mf-rule-trigger").value, value: $("mf-rule-value").value.trim() };
    var atype = $("mf-rule-action-type").value;
    var raw = $("mf-rule-action-json").value.trim();
    var parsed;
    try { parsed = raw ? JSON.parse(raw) : {}; }
    catch (e) { log("invalid action JSON: " + e.message); return; }
    var action;
    if (atype === "steps") {
      if (!Array.isArray(parsed)) { log("steps action needs a JSON array"); return; }
      action = { type: "steps", steps: parsed };
    } else if (atype === "capture") {
      action = { type: "capture", device: parsed.device || null, fullPage: !!parsed.fullPage, format: parsed.format || "png" };
    } else if (atype === "record") {
      action = { type: "record", seconds: parsed.seconds || 5, format: parsed.format || "mp4" };
    } else if (atype === "openUrl") {
      if (!parsed.url) { log("openUrl action needs a url"); return; }
      action = { type: "openUrl", url: parsed.url, newTab: parsed.newTab !== false };
    } else {
      action = { type: atype };
    }
    chrome.runtime.sendMessage({ action: "mf-auto-rule-add", rule: { enabled: true, cooldownSec: 30, trigger: trigger, action: action } })
      .then(function (r) {
        if (r && r.rules) renderRules(r.rules);
        log("trigger rule added: " + trigger.type);
      })
      .catch(function (e) { log("add rule failed: " + (e && e.message || e)); });
  });

  var localRules = [], localCooldown = {}, observers = [], mfClickHandler = null;
  function fireRule(rule) {
    var now = Date.now(), cd = (rule.cooldownSec || 30) * 1000;
    if (localCooldown[rule.id] && now - localCooldown[rule.id] < cd) return;
    localCooldown[rule.id] = now;
    log("trigger fired: " + (rule.name || rule.id));
    chrome.runtime.sendMessage({ action: "mf-auto-rule-action", ruleId: rule.id, ruleAction: rule.action, ruleName: rule.name })
      .catch(function (e) { log("trigger action failed: " + (e && e.message || e)); });
  }
  function applyEngine() {
    observers.forEach(function (o) { o.disconnect(); });
    observers = [];
    if (mfClickHandler) { document.removeEventListener("click", mfClickHandler, true); mfClickHandler = null; }
    var enabled = localRules.filter(function (r) { return r.enabled !== false; });
    var elRules = enabled.filter(function (r) { return r.trigger && r.trigger.type === "element"; });
    var textRules = enabled.filter(function (r) { return r.trigger && r.trigger.type === "text"; });
    var clickRules = enabled.filter(function (r) { return r.trigger && r.trigger.type === "element-click"; });
    function checkNow() {
      elRules.forEach(function (r) {
        try { if (r.trigger.value && document.querySelector(r.trigger.value)) fireRule(r); } catch (e) {}
      });
      textRules.forEach(function (r) {
        if (document.body && document.body.innerText && r.trigger.value && document.body.innerText.indexOf(r.trigger.value) >= 0) fireRule(r);
      });
    }
    if (elRules.length || textRules.length) {
      var obs = new MutationObserver(checkNow);
      obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
      observers.push(obs);
      checkNow();
    }
    if (clickRules.length) {
      mfClickHandler = function (ev) {
        clickRules.forEach(function (r) {
          try { if (ev.target && ev.target.closest && ev.target.closest(r.trigger.value)) fireRule(r); } catch (e) {}
        });
      };
      document.addEventListener("click", mfClickHandler, true);
    }
  }
  function loadLocalRules() {
    chrome.storage.local.get("mfAutomationRules").then(function (r) {
      localRules = Array.isArray(r.mfAutomationRules) ? r.mfAutomationRules : [];
      applyEngine();
    }).catch(function () {});
  }
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area === "local" && changes.mfAutomationRules) {
      localRules = Array.isArray(changes.mfAutomationRules.newValue) ? changes.mfAutomationRules.newValue : [];
      applyEngine();
      refreshRules();
    }
  });
  loadLocalRules();
  refreshRules();

  $("mf-btn-crawl").addEventListener("click", function () {
    var common = {
      maxPages: Math.max(1, Math.min(100, parseInt($("mf-crawl-max").value, 10) || 10)),
      maxDepth: parseInt($("mf-crawl-depth").value, 10) || 0,
      sameOriginOnly: $("mf-crawl-same").checked,
      scrollTour: $("mf-crawl-scroll").checked,
      waitMs: 800
    };
    var mode = $("mf-crawl-mode").value;
    if (mode === "fullpage") {
      send(Object.assign({ action: "mf-crawl-fullpage-batch", format: $("mf-fmt").value, device: selectedDevice() }, common))
        .then(function () { log("full-page crawl dispatched"); });
    } else {
      send(Object.assign({ action: "mf-crawl-record", mode: mode, format: $("mf-crawl-recfmt").value, secondsPerPage: Math.max(1, parseInt($("mf-crawl-sec").value, 10) || 5) }, common))
        .then(function () { log("crawl recording dispatched (" + mode + ")"); });
    }
  });
  (function initWatermark() {
    function current() {
      return {
        enabled: $("mf-wm-enabled").checked,
        text: $("mf-wm-text").value,
        position: $("mf-wm-pos").value,
        opacity: parseFloat($("mf-wm-opacity").value) || 0.35
      };
    }
    function save() {
      chrome.runtime.sendMessage({ action: "mf-auto-watermark-set", watermark: current() }).catch(function () {});
    }
    chrome.storage.local.get("mfAutomation").then(function (r) {
      var wm = (r.mfAutomation && r.mfAutomation.watermark) || {};
      if (wm.enabled != null) $("mf-wm-enabled").checked = !!wm.enabled;
      if (wm.text) $("mf-wm-text").value = wm.text;
      if (wm.position) $("mf-wm-pos").value = wm.position;
      if (wm.opacity != null) $("mf-wm-opacity").value = wm.opacity;
    }).catch(function () {});
    ["mf-wm-enabled", "mf-wm-text", "mf-wm-pos", "mf-wm-opacity"].forEach(function (id) {
      $(id).addEventListener("change", save);
      $(id).addEventListener("input", save);
    });
  })();
  log("automation ready");
})();
