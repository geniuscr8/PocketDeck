/* Local GIF/MP4 conversion helpers for the MobileFirst simulator (patched build). */
(function () {
  "use strict";

  function mfMedianPalette(img) {
    var d = img.data, n = d.length >> 2;
    var stride = Math.max(1, Math.floor(n / 6000)), samples = [], i, o;
    for (i = 0; i < n; i += stride) {
      o = i * 4;
      if (d[o + 3] < 128) samples.push([255, 255, 255]);
      else samples.push([d[o], d[o + 1], d[o + 2]]);
    }
    var boxes = [samples];
    while (boxes.length < 256) {
      var bi = -1, best = -1, bmn = null, bmx = null;
      for (var bi2 = 0; bi2 < boxes.length; bi2++) {
        var b = boxes[bi2]; if (b.length < 2) continue;
        var mn = [255, 255, 255], mx = [0, 0, 0];
        for (var s = 0; s < b.length; s++) {
          var p = b[s];
          for (var k = 0; k < 3; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; }
        }
        var range = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
        if (range > best) { best = range; bi = bi2; bmn = mn; bmx = mx; }
      }
      if (bi < 0 || best === 0) break;
      var box = boxes.splice(bi, 1)[0];
      var ch = (bmx[0] - bmn[0] >= bmx[1] - bmn[1])
        ? (bmx[0] - bmn[0] >= bmx[2] - bmn[2] ? 0 : 2)
        : (bmx[1] - bmn[1] >= bmx[2] - bmn[2] ? 1 : 2);
      box.sort(function (x, y) { return x[ch] - y[ch]; });
      var mid = box.length >> 1;
      boxes.push(box.slice(0, mid), box.slice(mid));
    }
    var pal = boxes.map(function (b) {
      var r = 0, g = 0, bl = 0;
      for (var s = 0; s < b.length; s++) { r += b[s][0]; g += b[s][1]; bl += b[s][2]; }
      var m = Math.max(1, b.length);
      return [Math.round(r / m), Math.round(g / m), Math.round(bl / m)];
    });
    while (pal.length < 256) pal.push([0, 0, 0]);
    var cache = new Map(), idx = new Uint8Array(n);
    for (i = 0; i < n; i++) {
      o = i * 4;
      var r = d[o], g = d[o + 1], bl2 = d[o + 2];
      if (d[o + 3] < 128) { r = 255; g = 255; bl2 = 255; }
      var key = ((r >> 3) << 10) | ((g >> 3) << 5) | (bl2 >> 3);
      var v = cache.get(key);
      if (v === undefined) {
        var bd = Infinity; v = 0;
        for (var pi = 0; pi < pal.length; pi++) {
          var pp = pal[pi], dr = r - pp[0], dg = g - pp[1], db = bl2 - pp[2];
          var dist = dr * dr + dg * dg + db * db;
          if (dist < bd) { bd = dist; v = pi; if (!bd) break; }
        }
        cache.set(key, v);
      }
      idx[i] = v;
    }
    return { pal: pal, idx: idx };
  }

  function mfLzw(minCode, idx) {
    var out = [], buf = 0, bits = 0;
    function emit(code, size) {
      buf |= code << bits; bits += size;
      while (bits >= 8) { out.push(buf & 255); buf >>>= 8; bits -= 8; }
    }
    var CLEAR = 1 << minCode, EOI = CLEAR + 1, MAX = 4096;
    var dict, nextCode, codeSize;
    function reset() {
      dict = new Map();
      for (var i = 0; i < CLEAR; i++) dict.set(String(i), i);
      nextCode = EOI + 1; codeSize = minCode + 1;
    }
    reset();
    emit(CLEAR, codeSize);
    var cur = String(idx[0]);
    for (var i = 1; i < idx.length; i++) {
      var combined = cur + " " + idx[i];
      if (dict.has(combined)) { cur = combined; continue; }
      emit(dict.get(cur), codeSize);
      if (nextCode < MAX) {
        dict.set(combined, nextCode++);
        if (nextCode - 1 >= (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(CLEAR, codeSize); reset();
      }
      cur = String(idx[i]);
    }
    emit(dict.get(cur), codeSize);
    emit(EOI, codeSize);
    if (bits > 0) out.push(buf & 255);
    return new Uint8Array(out);
  }

  function mfMakeGif(frames, width, height, fps) {
    var bytes = [];
    function pushBytes(arr) { for (var i = 0; i < arr.length; i++) bytes.push(arr[i]); }
    function pushStr(s) { for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i) & 255); }
    function u16(v) { bytes.push(v & 255, (v >> 8) & 255); }
    pushStr("GIF89a"); u16(width); u16(height); bytes.push(0x70, 0, 0);
    bytes.push(0x21, 0xFF, 11); pushStr("NETSCAPE2.0"); bytes.push(3, 1, 0, 0, 0);
    var delay = Math.max(2, Math.round(100 / fps));
    frames.forEach(function (img) {
      var q = mfMedianPalette(img);
      bytes.push(0x21, 0xF9, 4, 0); u16(delay); bytes.push(0, 0);
      bytes.push(0x2C); u16(0); u16(0); u16(width); u16(height); bytes.push(0x87);
      q.pal.forEach(function (c) { bytes.push(c[0], c[1], c[2]); });
      var packed = mfLzw(8, q.idx);
      bytes.push(8);
      for (var i = 0; i < packed.length; i += 255) {
        var block = packed.subarray(i, Math.min(i + 255, packed.length));
        bytes.push(block.length); pushBytes(block);
      }
      bytes.push(0);
    });
    bytes.push(0x3B);
    return new Uint8Array(bytes);
  }

  function mfLoadVideo(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
      v.onloadedmetadata = function () {
        if (isFinite(v.duration)) { resolve(v); return; }
        v.currentTime = 1e7;
        var to = setTimeout(function () { resolve(v); }, 900);
        v.addEventListener("durationchange", function h() {
          if (isFinite(v.duration)) { clearTimeout(to); v.removeEventListener("durationchange", h); resolve(v); }
        });
      };
      v.onerror = function () { reject(new Error("unreadable recording")); };
    });
  }

  window.__mfMakeGifBytes = mfMakeGif;
  window.__mfBlobToGif = async function (blob) {
    var v = await mfLoadVideo(blob);
    var dur = Math.min(v.duration || 0, 180);
    if (!dur || !v.videoWidth) throw new Error("GIF export: unreadable recording");
    var fps = dur > 30 ? 8 : 12;
    var scale = Math.min(1, 640 / v.videoWidth);
    var W = Math.max(2, Math.round(v.videoWidth * scale / 2) * 2);
    var H = Math.max(2, Math.round(v.videoHeight * scale / 2) * 2);
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var ctx = c.getContext("2d", { willReadFrequently: true });
    var frames = [], step = 1 / fps;
    for (var t = 0; t < dur; t += step) {
      await new Promise(function (res) {
        var h = function () { v.removeEventListener("seeked", h); res(); };
        v.addEventListener("seeked", h); v.currentTime = Math.min(t, Math.max(0, dur - 0.01));
      });
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(v, 0, 0, W, H);
      frames.push(ctx.getImageData(0, 0, W, H));
      if (frames.length >= 1800) break;
    }
    return new Blob([mfMakeGif(frames, W, H, fps)], { type: "image/gif" });
  };

  window.__mfBlobToMp4 = async function (blob) {
    if (!window.MediaRecorder || !document.createElement("video").captureStream) return null;
    var types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4"];
    var mime = null;
    for (var i = 0; i < types.length; i++) if (MediaRecorder.isTypeSupported(types[i])) { mime = types[i]; break; }
    if (!mime) return null;
    var v = await mfLoadVideo(blob);
    await v.play().catch(function () {});
    var stream = v.captureStream();
    var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 });
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
    var done = new Promise(function (res) { rec.onstop = res; });
    rec.start(250);
    await v.play();
    await new Promise(function (res) { v.onended = res; });
    try { rec.stop(); } catch (e) {}
    await done;
    var total = chunks.reduce(function (a, c) { return a + c.size; }, 0);
    return total > 0 ? new Blob(chunks, { type: "video/mp4" }) : null;
  };
})();


/* Automation offscreen recorder: tabCapture stream -> MediaRecorder -> optional GIF. */
(function () {
  "use strict";
  var rec = null, chunks = [], streamRef = null, fmt = "webm", mimeUsed = "video/webm";
  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || msg.target !== "mf-automation-offscreen") return;
    if (msg.action === "start") {
      (async function () {
        fmt = ["mp4", "gif", "webm"].includes(msg.format) ? msg.format : "webm";
        var stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { mandatory: { chromeMediaSource: "desktop", chromeMediaSourceId: msg.stream_id } }
        });
        streamRef = stream;
        chunks = [];
        mimeUsed = "video/webm";
        if (fmt === "mp4") {
          var types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4"];
          for (var i = 0; i < types.length; i++) {
            if (MediaRecorder.isTypeSupported(types[i])) { mimeUsed = types[i]; break; }
          }
        } else if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) {
          mimeUsed = "video/webm;codecs=vp9";
        }
        rec = new MediaRecorder(stream, { mimeType: mimeUsed, videoBitsPerSecond: 8000000 });
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.start(250);
        sendResponse({ ok: true });
      })().catch(function (e) { sendResponse({ ok: false, error: String(e && e.message || e) }); });
      return true;
    }
    if (msg.action === "stop") {
      (async function () {
        if (!rec) { sendResponse({ ok: false, error: "not recording" }); return; }
        var stopped = new Promise(function (r) { rec.onstop = r; });
        try { rec.stop(); } catch (e) {}
        await stopped;
        if (streamRef) streamRef.getTracks().forEach(function (t) { t.stop(); });
        streamRef = null; rec = null;
        var blob = new Blob(chunks, { type: mimeUsed.split(";")[0] });
        var outFmt = fmt;
        if (fmt === "gif") { blob = await window.__mfBlobToGif(blob); outFmt = "gif"; }
        else if (fmt === "mp4") { outFmt = mimeUsed.indexOf("mp4") >= 0 ? "mp4" : "webm"; }
        else { outFmt = "webm"; }
        sendResponse({ ok: true, blob_url: URL.createObjectURL(blob), format: outFmt });
      })().catch(function (e) { sendResponse({ ok: false, error: String(e && e.message || e) }); });
      return true;
    }
  });
})();
