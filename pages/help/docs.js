(function () {
  "use strict";
  var buttons = document.querySelectorAll("#tabs button");
  var pages = document.querySelectorAll(".tabpage");
  function show(name) {
    buttons.forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-tab") === name); });
    pages.forEach(function (p) { p.classList.toggle("active", p.id === "tab-" + name); });
    try { history.replaceState(null, "", "#" + name); } catch (e) {}
  }
  buttons.forEach(function (b) {
    b.addEventListener("click", function () { show(b.getAttribute("data-tab")); });
  });
  var initial = (location.hash || "").replace("#", "");
  if (initial && document.getElementById("tab-" + initial)) show(initial);
})();
