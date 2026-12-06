/* هم‌گام‌سازی ناوبری پایین با تب‌های بالا
   کلیک روی آیتم پایین == کلیک برنامه‌ای روی همان تب بالا؛
   پس gotoPage / renderPage / aria-selected دست‌نخورده کار می‌کنند. */
(function () {
  var nav = document.getElementById("bottomNav");
  if (!nav) return;
  var items = Array.prototype.slice.call(nav.querySelectorAll(".nav-item"));

  function sync() {
    var page = document.querySelector(".page.active");
    var id = page ? page.id : "";
    items.forEach(function (it) {
      var on = it.dataset.page === id;
      it.classList.toggle("active", on);
      it.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  items.forEach(function (it) {
    it.addEventListener("click", function () {
      var top = document.querySelector('.tab[data-page="' + it.dataset.page + '"]');
      if (top) {
        top.click();
      } else {
        if (typeof gotoPage === "function") gotoPage(it.dataset.page);
      }
      sync();
    });
  });

  // دنبال‌کردن تغییر صفحه‌ی فعال
  var pages = document.querySelectorAll(".page");
  if (window.MutationObserver) {
    var mo = new MutationObserver(sync);
    pages.forEach(function (p) {
      mo.observe(p, { attributes: true, attributeFilter: ["class"] });
    });
  }
  // بعد از اجرای بقیه‌ی bind()ها، هم‌گام‌سازی اولیه
  if (document.readyState === "complete") setTimeout(sync, 0);
  else
    window.addEventListener("load", function () {
      setTimeout(sync, 0);
    });
  window.addEventListener("load", function () {
    setTimeout(sync, 60);
  });
  window.__syncBottomNav = sync;
})();

/* لایه‌ی ظاهری تازه‌ی تب تخته (طرح میز واقعی) + پوستِ انتخاب‌شده: کرم و گردو */
(function () {
  if (document.querySelector('link[data-narde-studio]')) return;
  function addSkin(href, attr, id) {
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.id = id;
    l.href = href;
    l.setAttribute(attr, "1");
    document.head.appendChild(l);
  }
  addSkin("css/narde-studio.css?v=267", "data-narde-studio", "nardeStudio");
  addSkin("css/narde-skin-c.css?v=267", "data-narde-skin", "nardeSkin");
  addSkin("css/narde-pieces-bw.css?v=267", "data-narde-pieces", "nardePieces");
  addSkin("css/narde-hud-place.css?v=269", "data-narde-hud-place", "nardeHudPlace");
})();

/* روی گوشیِ ایستاده، تخته ۹۰ درجه می‌چرخد و نوار ابزار هم با آن می‌چرخد.
   اینجا جای نوار را می‌سنجیم تا افقی و خوانا در بالای صفحه بنشیند. */
(function () {
  var root = document.documentElement;
  var tools = document.querySelector("#narde .narde-hud-tools");
  if (!tools) return;

  function set(k, v) { tools.style.setProperty(k, v, "important"); }

  function place() {
    ["transform", "left", "top", "right", "bottom"].forEach(function (k) {
      tools.style.removeProperty(k);
    });
    if (!root.classList.contains("narde-need-rotate")) return;

    set("right", "auto");
    set("bottom", "auto");
    set("transform", "rotate(-90deg)");
    set("left", "0px");
    set("top", "0px");
    var base = tools.getBoundingClientRect();
    set("left", "60px");
    var shiftLeft = tools.getBoundingClientRect();
    set("left", "0px");
    set("top", "60px");
    var shiftTop = tools.getBoundingClientRect();

    var perLeft = shiftLeft.top - base.top;  // left چه‌قدر روی محور عمودی اثر دارد
    var perTop = shiftTop.left - base.left;  // top چه‌قدر روی محور افقی اثر دارد
    if (!perLeft || !perTop) return;

    var wantX = (window.innerWidth - base.width) / 2;
    var wantY = 10;
    set("left", Math.round((wantY - base.top) * 60 / perLeft) + "px");
    set("top", Math.round((wantX - base.left) * 60 / perTop) + "px");
  }

  place();
  window.addEventListener("resize", place);
  window.addEventListener("orientationchange", function () { setTimeout(place, 250); });
  if (window.MutationObserver) {
    new MutationObserver(place).observe(root, { attributes: true, attributeFilter: ["class"] });
  }
})();

/* پیام راهنما باید بیرون از .narde-app بماند؛ وگرنه در حالت ایستاده
   با تخته ۹۰° می‌چرخد و متنش کج دیده می‌شود. */
(function () {
  var page = document.getElementById("narde");
  if (!page) return;

  function detach() {
    var msg = document.getElementById("nardeMsg");
    if (!msg || msg.parentNode === page) return;
    page.appendChild(msg);
  }

  detach();
  window.addEventListener("load", function () { setTimeout(detach, 0); });
  if (window.MutationObserver) {
    new MutationObserver(detach).observe(page, { childList: true, subtree: true });
  }
})();

/* تب «ثبت بازی» اسکرول صفحه را قفل می‌کند. برگه «بازی‌ها» روی همان تب باز
   می‌شود و باید خودش اسکرول بخورد؛ پس رخداد چرخ را در فاز capture می‌گیریم
   و نگذاریم به قفل‌کننده برسد (خودِ اسکرول مرورگر به propagation کاری ندارد). */
(function () {
  function inHistorySheet(e) {
    var h = document.getElementById("history");
    if (!h || !h.classList.contains("is-sheet")) return false;
    var t = e.target;
    return t === h || (t && h.contains(t));
  }
  function letThrough(e) {
    if (inHistorySheet(e)) e.stopPropagation();
  }
  document.addEventListener("wheel", letThrough, { capture: true, passive: false });
  document.addEventListener("touchmove", letThrough, { capture: true, passive: true });
})();
