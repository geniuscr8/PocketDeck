(function () {
  "use strict";
  var ICONS = {
    logo: '<img src="../../icons/128.png" alt="PocketDeck">',
    phone: '<svg viewBox="0 0 64 64" width="78" height="78" fill="none" stroke="currentColor" stroke-width="3"><rect x="18" y="6" width="28" height="52" rx="8"/><rect x="24" y="14" width="16" height="29" rx="2" fill="currentColor" stroke="none" opacity="0.9"/><circle cx="32" cy="52" r="2.4" fill="currentColor" stroke="none"/></svg>',
    play: '<svg viewBox="0 0 64 64" width="78" height="78"><circle cx="32" cy="32" r="18" fill="currentColor"/><path d="M27 23 L43 32 L27 41 Z" fill="#0a0a0a"/></svg>',
    bolt: '<svg viewBox="0 0 64 64" width="78" height="78" fill="currentColor"><path d="M35 5 L15 36 H29 L24 59 L49 27 H35 Z"/></svg>'
  };
  var SLIDES = [
    {
      accent: "#7c5cff", icon: "logo", title: "PocketDeck",
      kicker: "Phone Simulator & Automation",
      desc: "Phone simulator, screen recorder & automation for Chrome — device frames, screenshots, recording, workflows, triggers and site crawls."
    },
    {
      accent: "#22c55e", icon: "phone", title: "Device Frames",
      kicker: "100+ Device Profiles",
      desc: "Test your site on phones, tablets, foldables, laptops and TVs — with full-page screenshots in every frame."
    },
    {
      accent: "#f59e0b", icon: "play", title: "Record Anything",
      kicker: "MP4 · WebM · GIF",
      desc: "Record the screen locally, add a copyright watermark, and export full-page captures — no cloud uploads."
    },
    {
      accent: "#38bdf8", icon: "bolt", title: "Automate Everything",
      kicker: "Workflows · Triggers · Crawls",
      desc: "Workflows, trigger rules, schedules and site crawls that visit every link — captures and recordings on autopilot."
    }
  ];
  var idx = 0;
  var dotsEl = document.getElementById("dots");
  var tileEl = document.getElementById("tile");
  var titleEl = document.getElementById("title");
  var kickerEl = document.getElementById("kicker");
  var descEl = document.getElementById("desc");
  var nextBtn = document.getElementById("next");
  var nextLabel = document.getElementById("next-label");
  var skipBtn = document.getElementById("skip");

  SLIDES.forEach(function (_, i) {
    var d = document.createElement("button");
    d.type = "button";
    d.className = "dot";
    d.setAttribute("aria-label", "Slide " + (i + 1));
    d.addEventListener("click", function () { show(i); });
    dotsEl.appendChild(d);
  });
  var dots = Array.prototype.slice.call(dotsEl.children);

  function show(i) {
    idx = Math.max(0, Math.min(SLIDES.length - 1, i));
    var s = SLIDES[idx];
    document.documentElement.style.setProperty("--accent", s.accent);
    tileEl.innerHTML = ICONS[s.icon] || "";
    titleEl.textContent = s.title;
    kickerEl.textContent = s.kicker;
    descEl.textContent = s.desc;
    dots.forEach(function (d, j) { d.classList.toggle("active", j === idx); });
    var last = idx === SLIDES.length - 1;
    nextLabel.textContent = last ? "Get Started" : "Next";
    nextBtn.classList.toggle("full", last);
    skipBtn.style.visibility = last ? "hidden" : "visible";
  }
  function markSeen() {
    try { chrome.storage.local.set({ mfSplashSeen: true }); } catch (e) {}
  }
  function finish(openDocs) {
    markSeen();
    if (openDocs) {
      try { location.replace(chrome.runtime.getURL("pages/help/docs.html")); return; } catch (e) {}
    }
    try { window.close(); } catch (e) {}
  }
  nextBtn.addEventListener("click", function () {
    if (idx >= SLIDES.length - 1) finish(true);
    else show(idx + 1);
  });
  skipBtn.addEventListener("click", function () { finish(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); nextBtn.click(); }
    if (e.key === "Escape") finish(false);
  });
  show(0);
})();
