/* پاتوق — راه‌انداز تب «تخته»
   تب و آیکون پایین از قبل در صفحه هستند؛ اینجا فقط محتوای تازه جای قدیمی می‌نشیند،
   صفحه‌ی «board» ساخته می‌شود و موتور و ظاهر تازه بارگذاری می‌شوند.
   این‌طوری نیازی به دست‌زدن به فایل سنگین index.html نیست. */
(function () {
  "use strict";

  var V = "269";
  var MARKUP =
    '<div class="bg-app" id="bgApp">' +
    '<div class="bg-top">' +
    '<button type="button" class="bg-close" id="bgClose" aria-label="بستن تخته">×</button>' +
    '<span class="bg-title">تخته‌ی بازی</span>' +
    '<div class="bg-modes" role="group" aria-label="حالت بازی">' +
    '<button type="button" class="bg-mode is-on" data-mode="cpu" aria-pressed="true">کامپیوتر</button>' +
    '<button type="button" class="bg-mode" data-mode="hotseat" aria-pressed="false">دونفره</button>' +
    "</div>" +
    "</div>" +
    '<div class="bg-hud">' +
    '<div class="bg-seat bg-seat-foe">' +
    '<span class="bg-chip is-p1" aria-hidden="true"></span>' +
    '<span class="bg-seat-text"><b id="bgFoeName">کامپیوتر</b><small id="bgFoeMeta">۱۵ مهره · ۱۶۷</small></span>' +
    "</div>" +
    '<div class="bg-mid">' +
    '<div class="bg-dice" id="bgDice" aria-live="polite"></div>' +
    '<span class="bg-turn" id="bgTurn">نوبت تو</span>' +
    "</div>" +
    '<div class="bg-seat bg-seat-you">' +
    '<span class="bg-seat-text"><b>تو</b><small id="bgYouMeta">۱۵ مهره · ۱۶۷</small></span>' +
    '<span class="bg-chip" aria-hidden="true"></span>' +
    "</div>" +
    "</div>" +
    '<div class="bg-arena" id="bgArena">' +
    '<div class="bg-board" id="bgBoard">' +
    '<div class="bg-field" id="bgField"></div>' +
    '<div class="bg-bar" id="bgBar">' +
    '<div class="bg-bar-side" data-side="1"><span class="bg-stack"></span></div>' +
    '<div class="bg-bar-side" data-side="0"><span class="bg-stack"></span></div>' +
    "</div>" +
    '<div class="bg-tray is-left" id="bgTrayL" data-owner="1" aria-label="سینی بیرون‌بردن حریف"></div>' +
    '<div class="bg-tray is-right" id="bgTrayR" data-owner="0" aria-label="سینی بیرون‌بردن تو"></div>' +
    "</div>" +
    "</div>" +
    '<div class="bg-tools">' +
    '<button type="button" class="bg-btn is-primary" id="bgRoll">تاس بریز</button>' +
    '<button type="button" class="bg-btn" id="bgUndo">برگشت</button>' +
    '<button type="button" class="bg-btn" id="bgNew">بازی جدید</button>' +
    "</div>" +
    '<p class="bg-msg" id="bgMsg" role="status" aria-live="polite"></p>' +
    "</div>" +
    '<div class="bg-over" id="bgOver" hidden><div class="bg-over-card">' +
    '<h3 id="bgOverTitle">پایان بازی</h3>' +
    '<p id="bgOverText"></p>' +
    '<button type="button" class="bg-btn is-primary" id="bgOverNew">بازی جدید</button>' +
    "</div></div>";

  function style() {
    if (document.querySelector('link[data-narde2]')) return;
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "css/narde.css?v=" + V;
    l.setAttribute("data-narde2", "1");
    document.head.appendChild(l);
  }

  function section() {
    if (document.getElementById("board")) return;
    var old = document.getElementById("narde");
    var sec = document.createElement("section");
    sec.id = "board";
    sec.className = "page";
    sec.setAttribute("role", "tabpanel");
    sec.setAttribute("aria-labelledby", "tab-narde");
    sec.setAttribute("tabindex", "0");
    sec.innerHTML = MARKUP;
    if (old && old.parentNode) old.parentNode.replaceChild(sec, old);
    else {
      var main = document.querySelector("main") || document.body;
      main.appendChild(sec);
    }
  }

  function links() {
    var tab = document.getElementById("tab-narde");
    if (tab) {
      /* onclick تپ در app.js از data-page می‌خواند؛ پس همان‌جا نام تازه را می‌گذاریم */
      tab.setAttribute("data-page", "board");
      tab.setAttribute("aria-controls", "board");
      tab.setAttribute("aria-label", "تخته‌ی بازی");
    }
    var item = document.querySelector('.nav-item[data-page="narde"]');
    if (item) item.setAttribute("data-page", "board");
  }

  /* صفحه‌ی قدیمی نامش «narde» بود؛ نام تازه «board» است.
     gotoPage را یک‌بار می‌پیچیم تا تب و آیتم پایین بدون تغییر کار کنند. */
  function hook() {
    var g = window.gotoPage;
    if (typeof g !== "function" || g.__toBoard) return false;
    var wrapped = function (p) {
      return g(p === "narde" ? "board" : p);
    };
    wrapped.__toBoard = true;
    window.gotoPage = wrapped;
    return true;
  }

  function script(src, onload) {
    var s = document.createElement("script");
    s.src = src;
    s.async = false;
    if (onload) s.addEventListener("load", onload);
    document.body.appendChild(s);
  }

  function boot() {
    style();
    section();
    links();
    if (!hook()) {
      setTimeout(function () {
        if (!hook()) hook();
      }, 0);
    }
    if (!window.NardeCore) script("js/narde-core.js?v=" + V, function () {
      script("js/narde-board.js?v=" + V);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  /* بعد از همه‌ی bind()ها هم یک‌بار دیگر مطمئن می‌شویم پیچ انجام شده است */
  window.addEventListener("load", function () {
    hook();
  });
})();
