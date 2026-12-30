/* تب «بازی» (تخته‌نرد) — تب، بخش و بارگذاری تنبل موتور بازی.
   این بخش عمداً اینجاست تا صفحه‌ی اصلی (index.html) دست‌نخورده بماند و
   فایل‌های بازی فقط وقتی لازم شد دانلود شوند. */
(function () {
  /* تب بازی فعلاً غیرفعال است. برای برگرداندن، این مقدار را true کنید. */
  var NARDE_TAB_ON = true;
  if (!NARDE_TAB_ON || document.getElementById("narde")) return;

  var SECTION =
    '<div class="nb-app nb-lay" id="nbApp">' +
      '<div class="nb-top">' +
        '<button type="button" id="nbClose" class="nb-icon" aria-label="بستن تخته">✕</button>' +
        '<div class="nb-seats">' +
          '<div class="nb-seat" id="nbSeatTop"></div>' +
          '<div class="nb-seat" id="nbSeatBot"></div>' +
        '</div>' +
        '<button type="button" id="nbUndo" class="nb-btn nb-mini" aria-label="برگشت">↶ برگشت</button>' +
        '<button type="button" id="nbNew" class="nb-btn nb-mini" aria-label="بازی تازه">بازی تازه</button>' +
      '</div>' +
      '<div class="nb-arena" id="nbArena">' +
        '<div class="nb-board" id="nbBoard">' +
          '<div class="nb-field" id="nbField"></div>' +
          '<div class="nb-bar" id="nbBar">' +
            '<button type="button" class="nb-bar-slot is-top" data-side="1" aria-label="مهره‌های خوردهٔ سیاه"></button>' +
            '<button type="button" class="nb-bar-slot is-bot" data-side="0" aria-label="مهره‌های خوردهٔ سفید"></button>' +
          '</div>' +
          '<div class="nb-tray" id="nbTray">' +
            '<button type="button" class="nb-tray-half is-top" data-side="1" aria-label="مهره‌های بیرون‌رفتهٔ سیاه"></button>' +
            '<button type="button" class="nb-tray-half is-bot" data-side="0" aria-label="مهره‌های بیرون‌رفتهٔ سفید"></button>' +
          '</div>' +
          '<div class="nb-center">' +
            '<div class="nb-dice" id="nbDice" aria-live="polite"></div>' +
            '<button type="button" id="nbRoll" class="nb-btn is-primary">تاس بریز</button>' +
          '</div>' +
          '<div class="nb-msg" id="nbMsg" role="status" aria-live="polite"></div>' +
          '<div class="nb-over" id="nbOver" hidden>' +
            '<div class="nb-over-title" id="nbOverTitle"></div>' +
            '<div class="nb-over-text" id="nbOverText"></div>' +
            '<div class="nb-over-btns">' +
              '<button type="button" id="nbOverNew" class="nb-btn is-primary">دوباره</button>' +
              '<button type="button" id="nbOverSet" class="nb-btn">بازیکن‌های دیگر</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="nb-sheet" id="nbSheet" role="dialog" aria-label="بازی تازه" hidden>' +
        '<aside class="nb-sheet-side">' +
          '<div class="nb-sheet-brand"><span>پاتوق تخته‌نرد</span><h2>بازی تازه</h2></div>' +
          '<div class="nb-modes" id="nbModes" role="group" aria-label="با کی بازی می‌کنی">' +
            '<button type="button" data-mode="online"><i class="nb-mode-ic"><svg viewBox="0 0 24 24"><rect x="2.5" y="5" width="7" height="14" rx="1.8"/><rect x="14.5" y="5" width="7" height="14" rx="1.8"/><path d="M10.5 10h3M12.6 8.2l1.6 1.8-1.6 1.8M13.5 14h-3M11.4 12.2 9.8 14l1.6 1.8"/></svg></i><span class="nb-mode-tx"><b>آنلاین</b><small>هر کس با گوشی خودش</small></span></button>' +
            '<button type="button" data-mode="hotseat"><i class="nb-mode-ic"><svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.4"/><circle cx="12" cy="9" r="1.6"/><circle cx="12" cy="15" r="1.6"/></svg></i><span class="nb-mode-tx"><b>دونفره</b><small>روی همین گوشی</small></span></button>' +
            '<button type="button" data-mode="cpu"><i class="nb-mode-ic"><svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/></svg></i><span class="nb-mode-tx"><b>با کامپیوتر</b><small>تمرین تک‌نفره</small></span></button>' +
          '</div>' +
          '<div class="nb-opt-box">' +
            '<span class="nb-lbl" id="nbColorLbl">رنگ مهره‌های تو</span>' +
            '<div class="nb-seg nb-colors" id="nbColors" role="group" aria-label="رنگ مهره">' +
              '<button type="button" data-color="white"><i class="nb-sw is-w"></i>سفید</button>' +
              '<button type="button" data-color="black"><i class="nb-sw is-b"></i>سیاه</button>' +
              '<button type="button" data-color="random"><i class="nb-sw is-r"></i>قرعه</button>' +
            '</div>' +
          '</div>' +
          '<div class="nb-rules-box"><span class="nb-lbl">قواعد بازی</span>' +
            '<div class="nb-seg is-two" id="nbRules" role="group" aria-label="قواعد بازی">' +
              '<button type="button" data-rules="iranian">ایرانی</button>' +
              '<button type="button" data-rules="standard">استاندارد</button>' +
            '</div>' +
          '</div>' +
        '</aside>' +
        '<section class="nb-sheet-main">' +
          '<header class="nb-sheet-head">' +
            '<div class="nb-sheet-ttl"><h3 id="nbSheetTitle"></h3><p class="nb-sheet-hint" id="nbSheetHint"></p></div>' +
            '<button type="button" id="nbSheetX" class="nb-icon" aria-label="برگشت به تخته">✕</button>' +
          '</header>' +
          '<div class="nb-people" id="nbPeople"></div>' +
          '<div class="nb-sheet-end"><button type="button" id="nbStart" class="nb-btn is-primary">شروع بازی</button></div>' +
        '</section>' +
      '</div>' +
    '</div>';

  var TAB_ICON =
    '<svg class="tab-rank-icon" viewBox="0 0 36 36" aria-hidden="true">' +
      '<defs><linearGradient id="navBrdG" x1="0" y1="4" x2="36" y2="32" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--dark)"/></linearGradient></defs>' +
      '<rect x="3" y="7" width="30" height="22" rx="4" fill="none" stroke="url(#navBrdG)" stroke-width="2.2"/>' +
      '<path d="M8.5 9.5l3.6 10.5 3.6-10.5z M18.5 9.5l3.6 10.5 3.6-10.5z" fill="url(#navBrdG)" opacity=".85"/>' +
      '<path d="M8.5 26.5l3.6-10.5 3.6 10.5z M18.5 26.5l3.6-10.5 3.6 10.5z" fill="url(#navBrdG)" opacity=".45"/>' +
      '<circle cx="28.4" cy="15.6" r="2.4" fill="var(--accent)"/><circle cx="28.4" cy="21.4" r="2.4" fill="var(--text)"/>' +
    '</svg>';

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  /* استایل */
  if (!document.querySelector('link[href^="css/narde.css"]')) {
    var css = el("link");
    css.rel = "stylesheet";
    css.href = "css/narde.css?v=5";
    document.head.appendChild(css);
  }
  if (!document.querySelector('link[href^="css/narde-chat.css"]')) {
    var css3 = el("link");
    css3.rel = "stylesheet";
    css3.href = "css/narde-chat.css?v=3";
    document.head.appendChild(css3);
  }
  if (!document.querySelector('link[href^="css/narde-sheet.css"]')) {
    var css2 = el("link");
    css2.rel = "stylesheet";
    css2.href = "css/narde-sheet.css?v=3";
    document.head.appendChild(css2);
  }
  /* چیدمان تازه: تاس وسط تخته، بازیکن‌ها در نوار بالا، ستون کنار فقط برای چت */
  if (!document.querySelector('link[href^="css/narde-layout.css"]')) {
    var css4 = el("link");
    css4.rel = "stylesheet";
    css4.href = "css/narde-layout.css?v=1";
    document.head.appendChild(css4);
  }

  /* بخش بازی، پیش از تب «جدول» */
  var section = el("section", "page", SECTION);
  section.id = "narde";
  section.setAttribute("role", "tabpanel");
  section.setAttribute("aria-labelledby", "tab-narde");
  section.tabIndex = 0;
  var ranking = document.getElementById("ranking");
  if (ranking && ranking.parentNode) ranking.parentNode.insertBefore(section, ranking);
  else (document.querySelector("main.app") || document.body).appendChild(section);

  /* تب بالا */
  var tab = el("button", "tab", TAB_ICON + " بازی آنلاین");
  tab.id = "tab-narde";
  tab.type = "button";
  tab.setAttribute("data-page", "narde");
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-selected", "false");
  tab.setAttribute("aria-controls", "narde");

  /* آیتم نوار پایین */
  var nav = document.getElementById("bottomNav");
  var navItem = el("button", "nav-item", '<span class="nav-icon" aria-hidden="true">' + TAB_ICON + "</span><span>بازی آنلاین</span>");
  navItem.type = "button";
  navItem.setAttribute("data-page", "narde");
  navItem.setAttribute("role", "tab");
  navItem.setAttribute("aria-selected", "false");
  navItem.setAttribute("aria-label", "بازی آنلاین");

  var topTabs = document.querySelector(".tabs");
  if (topTabs) {
    var rankTab = topTabs.querySelector('.tab[data-page="ranking"]');
    if (rankTab) topTabs.insertBefore(tab, rankTab);
    else topTabs.appendChild(tab);
  }
  if (nav) {
    var rankItem = nav.querySelector('.nav-item[data-page="ranking"]');
    if (rankItem) nav.insertBefore(navItem, rankItem);
    else nav.appendChild(navItem);
  }

  /* دعوت‌های بازی آنلاین در همهٔ تب‌ها دیده می‌شوند، پس این یکی از اول بار می‌شود */
  var net = el("script");
  net.src = "js/narde-online.js?v=3";
  document.body.appendChild(net);
  var talk = el("script");
  talk.src = "js/narde-chat.js?v=3";
  document.body.appendChild(talk);

  /* بارگذاری تنبل موتور و تخته، فقط بار اول */
  var loading = false;
  var loaded = false;
  function loadNarde() {
    if (loading || loaded) return;
    loading = true;
    var files = ["js/narde-core.js", "js/narde-board.js?v=7"];
    (function next(i) {
      if (i >= files.length) {
        loaded = true;
        loading = false;
        if (window.Narde && window.Narde.onShow && section.classList.contains("active")) window.Narde.onShow();
        return;
      }
      var s = el("script");
      s.src = files[i];
      s.onload = function () { next(i + 1); };
      s.onerror = function () { loading = false; };
      document.body.appendChild(s);
    })(0);
  }

  tab.onclick = function () {
    [].forEach.call(document.querySelectorAll(".tab"), function (x) {
      var on = x === tab;
      x.classList.toggle("active", on);
      x.setAttribute("aria-selected", on ? "true" : "false");
    });
    var gear = document.getElementById("settingsGear");
    if (gear) gear.classList.remove("active");
    if (typeof window.gotoPage === "function") window.gotoPage("narde");
    loadNarde();
  };
})();

/* چرخش خودکار صفحه به افقی وقتی تب «بازی» باز می‌شود.
   قفل چرخش در مرورگرهای موبایل فقط داخل تمام‌صفحه (یا اپ نصب‌شده) کار می‌کند،
   پس همان را درخواست می‌کنیم؛ اگر مرورگر پشتیبانی نکند (مثل سافاری آیفون)
   بی‌صدا رد می‌شود و دکمهٔ «↔» در نوار بالا همان کار را دستی می‌کند. */
(function () {
  var full = null;

  function isPortrait() {
    return window.innerHeight > window.innerWidth;
  }
  function inFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function lockLandscape() {
    try {
      var o = screen.orientation || screen.mozOrientation || screen.msOrientation;
      if (o && typeof o.lock === "function") {
        var p = o.lock("landscape");
        if (p && p.catch) p.catch(function () {});
        return true;
      }
    } catch (e) {}
    return false;
  }
  function unlock() {
    try {
      if (screen.orientation && typeof screen.orientation.unlock === "function") screen.orientation.unlock();
      else if (screen.unlockOrientation) screen.unlockOrientation();
    } catch (e) {}
  }
  function goFull() {
    if (inFullscreen()) return;
    var d = document.documentElement;
    var fn = d.requestFullscreen || d.webkitRequestFullscreen;
    if (!fn) return;
    try {
      var p = fn.call(d);
      if (p && p.then) p.then(function () { lockLandscape(); }, function () {});
      else lockLandscape();
    } catch (e) {}
  }
  function leaveFull() {
    if (!inFullscreen()) return;
    var fn = document.exitFullscreen || document.webkitExitFullscreen;
    try {
      if (fn) {
        var p = fn.call(document);
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
  }

  function onFs() {
    if (full) full.setAttribute("aria-pressed", inFullscreen() ? "true" : "false");
    if (!inFullscreen()) unlock();
    if (window.Narde && window.Narde.onShow) window.Narde.onShow();
  }

  function arm() {
    var sec = document.getElementById("narde");
    var top = sec && sec.querySelector(".nb-top");
    if (!top) return;
    full = document.getElementById("nbFull");
    if (!full) {
      full = document.createElement("button");
      full.type = "button";
      full.id = "nbFull";
      full.className = "nb-icon";
      full.setAttribute("aria-label", "تمام‌صفحهٔ افقی");
      full.textContent = "\u2194";
      var close = document.getElementById("nbClose");
      if (close && close.parentNode === top) top.insertBefore(full, close);
      else top.appendChild(full);
    }
    full.addEventListener("click", function () {
      if (inFullscreen()) {
        unlock();
        leaveFull();
      } else {
        lockLandscape();
        goFull();
      }
    });
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("webkitfullscreenchange", onFs);

    var tries = 0;
    var t = setInterval(function () {
      if (++tries > 300) { clearInterval(t); return; }
      var N = window.Narde;
      if (!N || !N.enterPlay) return;
      clearInterval(t);
      if (N.__rot) return;
      var enter = N.enterPlay;
      var leave = N.leavePlay;
      N.enterPlay = function () {
        enter.apply(N, arguments);
        if (inFullscreen()) lockLandscape();
        else {
          lockLandscape();
          if (isPortrait()) goFull();
        }
      };
      N.leavePlay = function () {
        leave.apply(N, arguments);
        unlock();
        leaveFull();
      };
      N.__rot = true;
    }, 120);
  }

  if (document.getElementById("narde")) arm();
})();

/* تب بازی همیشه افقی است: کلاس narde-need-rotate را فقط وقتی می‌گذاریم که
   صفحه عمودی است و تب بازی باز است. CSS (narde.css) همان صفحه را می‌چرخاند،
   پس روی مرورگرهایی که قفل چرخش ندارند (مثل سافاری آیفون) هم افقی دیده می‌شود. */
(function () {
  var html = document.documentElement;
  function sync() {
    /* وقتی صفحه‌کلید باز است ارتفاع کم می‌شود؛ نباید چرخش عوض شود */
    var ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.closest && ae.closest("#narde")) return;
    var want = html.classList.contains("narde-on") && window.innerHeight > window.innerWidth;
    var has = html.classList.contains("narde-need-rotate");
    if (want !== has) html.classList.toggle("narde-need-rotate", want);
  }
  window.addEventListener("resize", sync);
  window.addEventListener("orientationchange", function () { setTimeout(sync, 150); });
  new MutationObserver(sync).observe(html, { attributes: true, attributeFilter: ["class"] });
  sync();
})();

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
