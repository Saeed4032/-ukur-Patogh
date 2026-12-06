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
