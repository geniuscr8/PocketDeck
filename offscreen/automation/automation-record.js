/* Local GIF/MP4 conversion helpers for the PocketDeck simulator (patched build). */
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
  window.__mfDrawWatermark = mfDrawWatermark;
    function mfDrawWatermark(ctx, W, H, wm) {
    if (!wm || !wm.text) return;
    var text = String(wm.text);
    var opacity = Math.max(0.05, Math.min(1, wm.opacity != null ? wm.opacity : 0.35));
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255," + opacity + ")";
    ctx.shadowColor = "rgba(0,0,0," + Math.min(0.6, opacity + 0.15) + ")";
    ctx.shadowBlur = Math.max(2, Math.round(W * 0.004));
    ctx.shadowOffsetY = 1;
    if (wm.position === "center") {
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-Math.PI / 6);
      ctx.font = "700 " + Math.max(20, Math.round(Math.min(W, H) * 0.11)) + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 0, 0);
    } else {
      var size = Math.max(12, Math.round(W * 0.032));
      ctx.font = "600 " + size + "px system-ui, sans-serif";
      ctx.textBaseline = "alphabetic";
      var parts = String(wm.position || "bottom-right").split("-");
      var vert = parts[0], horiz = parts[1] || "right";
      var margin = Math.round(size * 0.9);
      var y = vert === "top" ? margin + size : H - margin;
      ctx.textAlign = horiz === "left" ? "left" : (horiz === "center" ? "center" : "right");
      var x = horiz === "left" ? margin : (horiz === "center" ? W / 2 : W - margin);
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  }

window.__mfBlobToGif = async function (blob, opts) {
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
      if (opts && opts.watermark && opts.watermark.enabled) mfDrawWatermark(ctx, W, H, opts.watermark);
      frames.push(ctx.getImageData(0, 0, W, H));
      if (frames.length >= 1800) break;
    }
    return new Blob([mfMakeGif(frames, W, H, fps)], { type: "image/gif" });
  };

    function mfU32(v) { var b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0); return b; }
  function mfU16(v) { var b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v & 0xffff); return b; }
  function mfBox(type, parts) {
    var size = 8, i;
    for (i = 0; i < parts.length; i++) size += parts[i].length;
    var out = new Uint8Array(size), off = 0;
    new DataView(out.buffer).setUint32(0, size); off = 4;
    for (i = 0; i < type.length; i++) out[off++] = type.charCodeAt(i);
    for (i = 0; i < parts.length; i++) { out.set(parts[i], off); off += parts[i].length; }
    return out;
  }
  function mfAnnexBToAvcc(data) {
    // Detect Annex B start codes; if present, rewrite each NAL with a 4-byte length.
    var hasStart = data.length >= 4 && data[0] === 0 && data[1] === 0 && ((data[2] === 1) || (data[2] === 0 && data[3] === 1));
    if (!hasStart) return data;
    var nals = [], i = 0, start = -1, startLen = 0;
    function scan(pos) {
      if (pos + 3 < data.length && data[pos] === 0 && data[pos + 1] === 0 && data[pos + 2] === 1) return { at: pos, len: 3 };
      if (pos + 4 < data.length && data[pos] === 0 && data[pos + 1] === 0 && data[pos + 2] === 0 && data[pos + 3] === 1) return { at: pos, len: 4 };
      return null;
    }
    while (i < data.length) {
      var hit = scan(i);
      if (hit) {
        if (start >= 0) nals.push(data.subarray(start, hit.at));
        start = hit.at + hit.len; startLen = hit.len; i = start;
      } else i++;
    }
    if (start >= 0 && start < data.length) nals.push(data.subarray(start));
    var total = 0;
    nals.forEach(function (n) { total += 4 + n.length; });
    var out = new Uint8Array(total), off = 0;
    nals.forEach(function (n) {
      new DataView(out.buffer).setUint32(off, n.length); off += 4;
      out.set(n, off); off += n.length;
    });
    return out;
  }
  function mfMuxMp4(samples, avcC, width, height) {
    var timescale = 1000000;
    var norm = samples.map(function (s) {
      return { data: mfAnnexBToAvcc(s.data instanceof Uint8Array ? s.data : new Uint8Array(s.data)), ts: Math.round(s.timestamp || 0), dur: Math.round(s.duration || 0), key: !!s.key };
    });
    norm.forEach(function (s, i) {
      if (!(s.dur > 0)) s.dur = i + 1 < norm.length ? Math.max(1, norm[i + 1].ts - s.ts) : 33333;
    });
    var totalDur = norm.length ? norm[norm.length - 1].ts + norm[norm.length - 1].dur : 0;
    var movieTs = 1000, movieDur = Math.round(totalDur / 1000);
    var now1904 = Math.floor(Date.now() / 1000) + 2082844800;
    var ftyp = mfBox("ftyp", [
      Uint8Array.from([0x69, 0x73, 0x6f, 0x6d]), mfU32(512),
      Uint8Array.from([0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32, 0x61, 0x76, 0x63, 0x31, 0x6d, 0x70, 0x34, 0x31])
    ]);
    var mdatPayloadSize = norm.reduce(function (a, s) { return a + s.data.length; }, 0);
    var chunkOffset = 0;
    var matrix = new Uint8Array(36);
    new DataView(matrix.buffer).setInt32(0, 0x10000);
    new DataView(matrix.buffer).setInt32(16, 0x10000);
    new DataView(matrix.buffer).setInt32(32, 0x40000000);
    var mvhd = mfBox("mvhd", [
      Uint8Array.from([0, 0, 0, 0]), mfU32(now1904), mfU32(now1904), mfU32(movieTs), mfU32(movieDur),
      mfU32(0x10000), mfU16(0x100), mfU16(0), mfU32(0), mfU32(0), matrix, new Uint8Array(24), mfU32(2)
    ]);
    var tkhd = mfBox("tkhd", [
      Uint8Array.from([0, 0, 0, 7]), mfU32(now1904), mfU32(now1904), mfU32(1), mfU32(0), mfU32(movieDur),
      new Uint8Array(8), mfU16(0), mfU16(0), mfU16(0), mfU16(0), matrix,
      mfU32(width * 65536), mfU32(height * 65536)
    ]);
    var mdhd = mfBox("mdhd", [
      Uint8Array.from([0, 0, 0, 0]), mfU32(now1904), mfU32(now1904), mfU32(timescale), mfU32(totalDur),
      mfU16(0x55c4), mfU16(0)
    ]);
    var hdlrName = new Uint8Array([0x50, 0x6f, 0x63, 0x6b, 0x65, 0x74, 0x44, 0x65, 0x63, 0x6b, 0x00]);
    var hdlr = mfBox("hdlr", [
      mfU32(0), mfU32(0), Uint8Array.from([0x76, 0x69, 0x64, 0x65]), new Uint8Array(12), hdlrName
    ]);
    var avc1Body = [
      new Uint8Array(6), mfU16(1), mfU16(0), mfU16(0), mfU32(0), mfU32(0), mfU32(0),
      mfU16(width), mfU16(height), mfU32(0x480000), mfU32(0x480000), mfU32(0), mfU16(1), new Uint8Array(32),
      mfU16(0x18), mfU16(0xffff & -1)
    ];
    var avcCBox = mfBox("avcC", [avcC]);
    var avc1 = mfBox("avc1", avc1Body.concat([avcCBox]));
    // stts
    var runs = [];
    norm.forEach(function (s) {
      if (runs.length && runs[runs.length - 1].delta === s.dur) runs[runs.length - 1].count++;
      else runs.push({ count: 1, delta: s.dur });
    });
    var sttsParts = [mfU32(0), mfU32(runs.length)];
    runs.forEach(function (r) { sttsParts.push(mfU32(r.count)); sttsParts.push(mfU32(r.delta)); });
    var stts = mfBox("stts", sttsParts);
    var keyIdx = [];
    norm.forEach(function (s, i) { if (s.key) keyIdx.push(i + 1); });
    var stss = null;
    if (keyIdx.length && keyIdx.length !== norm.length) {
      var sp = [mfU32(0), mfU32(keyIdx.length)];
      keyIdx.forEach(function (k) { sp.push(mfU32(k)); });
      stss = mfBox("stss", sp);
    }
    var stszParts = [mfU32(0), mfU32(0), mfU32(norm.length)];
    norm.forEach(function (s) { stszParts.push(mfU32(s.data.length)); });
    var stsz = mfBox("stsz", stszParts);
    var stsc = mfBox("stsc", [mfU32(0), mfU32(1), mfU32(1), mfU32(norm.length), mfU32(1)]);
    var stco = mfBox("stco", [mfU32(0), mfU32(1), mfU32(chunkOffset)]);
    var stsd = mfBox("stsd", [mfU32(0), mfU32(1), avc1]);
    var vmhd = mfBox("vmhd", [Uint8Array.from([0, 0, 0, 1]), mfU16(0), mfU16(0), mfU16(0), mfU16(0)]);
    var dref = mfBox("dref", [mfU32(0), mfU32(1), mfBox("url ", [Uint8Array.from([0, 0, 0, 1])])]);
    var dinf = mfBox("dinf", [dref]);
    var stblParts = [stsd, stts];
    if (stss) stblParts.push(stss);
    stblParts.push(stsz, stsc, stco);
    var stbl = mfBox("stbl", stblParts);
    var minf = mfBox("minf", [vmhd, dinf, stbl]);
    var mdia = mfBox("mdia", [mdhd, hdlr, minf]);
    var trak = mfBox("trak", [tkhd, mdia]);
    var moov = mfBox("moov", [mvhd, trak]);
    chunkOffset = ftyp.length + moov.length + 8;
    stco = mfBox("stco", [mfU32(0), mfU32(1), mfU32(chunkOffset)]);
    stblParts[stblParts.length - 1] = stco;
    stbl = mfBox("stbl", stblParts);
    minf = mfBox("minf", [vmhd, dinf, stbl]);
    mdia = mfBox("mdia", [mdhd, hdlr, minf]);
    trak = mfBox("trak", [tkhd, mdia]);
    moov = mfBox("moov", [mvhd, trak]);
    var mdat = new Uint8Array(8 + mdatPayloadSize);
    new DataView(mdat.buffer).setUint32(0, mdat.length);
    mdat.set(Uint8Array.from([0x6d, 0x64, 0x61, 0x74]), 4);
    var off = 8;
    norm.forEach(function (s) { mdat.set(s.data, off); off += s.data.length; });
    var out = new Uint8Array(ftyp.length + moov.length + mdat.length);
    out.set(ftyp, 0); out.set(moov, ftyp.length); out.set(mdat, ftyp.length + moov.length);
    return out;
  }
  window.__mfMuxMp4 = mfMuxMp4;

  async function mfWebcodecsTranscode(blob) {
    if (!window.VideoEncoder || !window.VideoFrame) return null;
    var v = await mfLoadVideo(blob);
    var dur = v.duration || 0;
    if (!dur || !v.videoWidth || !v.videoHeight) return null;
    var fps = dur <= 30 ? 24 : (dur <= 120 ? 12 : 8);
    var maxDim = 1280;
    var scale = Math.min(1, maxDim / Math.max(v.videoWidth, v.videoHeight));
    var W = Math.max(2, Math.round(v.videoWidth * scale / 2) * 2);
    var H = Math.max(2, Math.round(v.videoHeight * scale / 2) * 2);
    var config = null;
    var candidates = ["avc1.42001f", "avc1.4d401f", "avc1.64001f"];
    for (var ci = 0; ci < candidates.length && !config; ci++) {
      var c = {
        codec: candidates[ci], width: W, height: H,
        bitrate: Math.min(12000000, Math.max(1000000, Math.round(W * H * fps * 0.15))),
        framerate: fps
      };
      try {
        var sup = await VideoEncoder.isConfigSupported(c);
        if (sup && sup.supported) config = c;
      } catch (e) {}
    }
    if (!config) return null;
    var canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext("2d");
    var samples = [], avcC = null, encErr = null;
    var encoder = new VideoEncoder({
      output: function (chunk, metadata) {
        var data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        if (metadata && metadata.decoderConfig && metadata.decoderConfig.description) {
          avcC = new Uint8Array(metadata.decoderConfig.description);
        }
        samples.push({ data: data, timestamp: chunk.timestamp, duration: chunk.duration || 0, key: chunk.type === "key" });
      },
      error: function (e) { encErr = e; }
    });
    encoder.configure(config);
    var totalFrames = Math.min(Math.floor(dur * fps), 3600);
    for (var i = 0; i < totalFrames; i++) {
      var t = i / fps;
      await new Promise(function (res) {
        var h = function () { v.removeEventListener("seeked", h); res(); };
        v.addEventListener("seeked", h);
        v.currentTime = Math.min(t, Math.max(0, dur - 0.01));
      });
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(v, 0, 0, W, H);
      var vf = new VideoFrame(canvas, { timestamp: Math.round(t * 1000000), duration: Math.round(1000000 / fps) });
      encoder.encode(vf, { keyFrame: i % fps === 0 });
      vf.close();
      if (encErr) throw encErr;
      while (encoder.encodeQueueSize > 5) {
        await new Promise(function (r) { setTimeout(r, 40); });
        if (encErr) throw encErr;
      }
    }
    await encoder.flush();
    encoder.close();
    if (encErr || !samples.length || !avcC) return null;
    var bytes = mfMuxMp4(samples, avcC, W, H);
    return new Blob([bytes], { type: "video/mp4" });
  }

    window.__mfBurnWatermarkVideo = async function (blob, wm) {
    if (!wm || !wm.enabled || !wm.text) return blob;
    var v = await mfLoadVideo(blob);
    var dur = v.duration || 0;
    if (!dur || !v.videoWidth || !document.createElement("canvas").captureStream) return blob;
    var capped = Math.min(dur, 180);
    var scale = Math.min(1, 1280 / v.videoWidth);
    var W = Math.max(2, Math.round(v.videoWidth * scale / 2) * 2);
    var H = Math.max(2, Math.round(v.videoHeight * scale / 2) * 2);
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    var stream = c.captureStream(30);
    var mime = blob.type.indexOf("mp4") >= 0 && MediaRecorder.isTypeSupported("video/mp4") ? "video/mp4" : "video/webm";
    var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 });
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
    var stopped = new Promise(function (r) { rec.onstop = r; });
    var raf = 0, done = false;
    function draw() {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, W, H);
      try { ctx.drawImage(v, 0, 0, W, H); } catch (e) {}
      mfDrawWatermark(ctx, W, H, wm);
      if (!done) raf = requestAnimationFrame(draw);
    }
    rec.start(250);
    await v.play().catch(function () {});
    draw();
    await new Promise(function (res) {
      var h = function () { v.removeEventListener("ended", h); res(); };
      v.addEventListener("ended", h);
      setTimeout(res, capped * 1000 + 5000);
    });
    done = true;
    cancelAnimationFrame(raf);
    try { rec.stop(); } catch (e) {}
    await stopped;
    var total = chunks.reduce(function (a, ch) { return a + ch.size; }, 0);
    return total > 0 ? new Blob(chunks, { type: mime.split(";")[0] }) : blob;
  };

window.__mfBlobToMp4 = async function (blob) {
    try {
      var transcoded = await mfWebcodecsTranscode(blob);
      if (transcoded && transcoded.size > 0) return transcoded;
    } catch (e) { /* fall through to realtime capture */ }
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
      })().catch(function (e) { sendResponse({ ok: false, error: String((e && e.name || "Error") + ": " + (e && e.message || e)) }); });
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
        var wm = null;
        try { var stored = await chrome.storage.local.get("mfAutomation"); wm = stored.mfAutomation && stored.mfAutomation.watermark; } catch (e) {}
        var outFmt = fmt;
        if (fmt === "gif") { blob = await window.__mfBlobToGif(blob, { watermark: wm }); outFmt = "gif"; }
        else if (wm && wm.enabled && wm.text) { blob = await window.__mfBurnWatermarkVideo(blob, wm); outFmt = blob.type.indexOf("mp4") >= 0 ? "mp4" : "webm"; }
        else if (fmt === "mp4") { outFmt = mimeUsed.indexOf("mp4") >= 0 ? "mp4" : "webm"; }
        else { outFmt = "webm"; }
        sendResponse({ ok: true, blob_url: URL.createObjectURL(blob), format: outFmt });
      })().catch(function (e) { sendResponse({ ok: false, error: String((e && e.name || "Error") + ": " + (e && e.message || e)) }); });
      return true;
    }
  });
})();

/* Frame-grab recorder (offscreen DOM canvas, fallback when tab capture unavailable). */
(function () {
  "use strict";
  var fg = null;
  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || msg.target !== "mf-automation-offscreen") return;
    if (msg.action === "framegrab-start") {
      (async function () {
        try {
          if (fg && fg.rec && fg.rec.state !== "inactive") { try { fg.rec.stop(); } catch (e) {} }
          var mime = msg.format === "mp4" && MediaRecorder.isTypeSupported("video/mp4") ? "video/mp4" : "video/webm";
          var c = document.createElement("canvas");
          fg = { canvas: c, ctx: c.getContext("2d"), chunks: [], wm: msg.watermark || null, mime: mime, rec: null };
          if (msg.dataUrl) await fgDraw(msg.dataUrl);
          var stream = c.captureStream(30);
          var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 });
          fg.rec = rec;
          rec.ondataavailable = function (e) { if (e.data.size) fg.chunks.push(e.data); };
          rec.start(250);
          sendResponse({ ok: true, format: mime.indexOf("mp4") >= 0 ? "mp4" : "webm" });
        } catch (e) { sendResponse({ ok: false, error: String((e && e.name || "Error") + ": " + (e && e.message || e)) }); }
      })();
      return true;
    }
    if (msg.action === "framegrab-frame") {
      (async function () {
        try { await fgDraw(msg.dataUrl); sendResponse({ ok: true }); }
        catch (e) { sendResponse({ ok: false, error: String(e && e.message || e) }); }
      })();
      return true;
    }
    if (msg.action === "framegrab-stop") {
      (async function () {
        try {
          if (!fg || !fg.rec) { sendResponse({ ok: false, error: "frame-grab not recording" }); return; }
          var rec2 = fg.rec, chunks = fg.chunks, mime2 = fg.mime;
          var stopped = new Promise(function (r) { rec2.onstop = r; });
          try { rec2.stop(); } catch (e) {}
          await stopped;
          var blob = new Blob(chunks, { type: mime2.split(";")[0] });
          fg = null;
          sendResponse({ ok: blob.size > 0, blob_url: URL.createObjectURL(blob), format: mime2.indexOf("mp4") >= 0 ? "mp4" : "webm", error: blob.size ? undefined : "empty recording" });
        } catch (e) { sendResponse({ ok: false, error: String(e && e.message || e) }); }
      })();
      return true;
    }
  });
  async function fgDraw(dataUrl) {
    if (!fg || !dataUrl) return;
    var blob = await (await fetch(dataUrl)).blob();
    var bmp = await createImageBitmap(blob);
    if (fg.canvas.width !== bmp.width || fg.canvas.height !== bmp.height) { fg.canvas.width = bmp.width; fg.canvas.height = bmp.height; }
    fg.ctx.fillStyle = "#000000";
    fg.ctx.fillRect(0, 0, fg.canvas.width, fg.canvas.height);
    fg.ctx.drawImage(bmp, 0, 0);
    bmp.close();
    if (fg.wm && fg.wm.enabled && fg.wm.text && typeof window.__mfDrawWatermark === "function") window.__mfDrawWatermark(fg.ctx, fg.canvas.width, fg.canvas.height, fg.wm);
  }
})();
