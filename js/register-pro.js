/* پاتوق تخته‌نرد — ظاهر تازهٔ تب «ثبت بازی».
   سه قدم در یک صفحه: دو بازیکن، برنده (روی همان کارت رودررو)، نوع برد؛ دکمهٔ ثبت همیشه پایین است.
   منطق ثبت و ذخیره در app.js می‌ماند و این فایل فقط از window.__register استفاده می‌کند. */
(function () {
  "use strict";
  if (window.__registerPro) return;
  window.__registerPro = true;

  var R = null, root = null, query = "", done = null, doneT = null;
  var TYPE_ORDER = ["normal", "mars", "black"];
  var TYPE_SUB = { normal: "برد ساده", mars: "دو برابر", black: "سه برابر" };

  function $(id) { return document.getElementById(id); }
  function E(x) { return R.esc(x); }
  function F(x) { return R.n(x, 0); }
  function first(name) { return String(name).split(" ")[0]; }

  function online() {
    var raw = typeof window.__onlineNames === "function" ? window.__onlineNames() : [];
    var on = {};
    (raw || []).forEach(function (x) { x = String(x || "").trim(); if (x) on[x] = 1; });
    return on;
  }

  function pairs(games, players) {
    var map = {}, now = Date.now();
    games.forEach(function (g) {
      if (players.indexOf(g.player1) < 0 || players.indexOf(g.player2) < 0) return;
      var k = [g.player1, g.player2].sort().join("|");
      var m = map[k] || (map[k] = { a: g.player1, b: g.player2, c: 0, t: 0 });
      m.c++;
      if (g.timestamp > m.t) { m.t = g.timestamp; m.a = g.player1; m.b = g.player2; }
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (x, y) {
      var rx = x.c + Math.max(0, 30 - (now - x.t) / 86400000) * 0.5;
      var ry = y.c + Math.max(0, 30 - (now - y.t) / 86400000) * 0.5;
      return ry - rx;
    }).slice(0, 4);
  }

  function h2h(games, a, b) {
    var r = { a: 0, b: 0, pa: 0, pb: 0 };
    games.forEach(function (g) {
      var ok = (g.player1 === a && g.player2 === b) || (g.player1 === b && g.player2 === a);
      if (!ok) return;
      var p = R.types[g.type] ? R.types[g.type].points : 1;
      if (g.winner === a) { r.a++; r.pa += p; } else if (g.winner === b) { r.b++; r.pb += p; }
    });
    return r;
  }

  function ago(t) {
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "همین الان";
    if (m < 60) return F(m) + " دقیقه پیش";
    var h = Math.round(m / 60);
    if (h < 24) return F(h) + " ساعت پیش";
    var d = Math.round(h / 24);
    return d === 1 ? "دیروز" : F(d) + " روز پیش";
  }

  /* ---------- ساختار ---------- */
  function build() {
    var page = $("register");
    if (!page) return false;
    if (root && root.parentNode === page) return true;
    root = document.createElement("div");
    root.id = "regPro";
    root.className = "rp";
    root.innerHTML =
      '<header class="rp-head">' +
        '<div class="rp-title"><span>پاتوق</span><h2>ثبت بازی</h2></div>' +
        '<ol class="rp-steps" aria-label="قدم‌ها"><li data-step="1"><i>۱</i>بازیکن‌ها</li><li data-step="2"><i>۲</i>برنده</li><li data-step="3"><i>۳</i>نوع برد</li></ol>' +
      "</header>" +
      '<section class="rp-face" aria-label="رودررو"></section>' +
      '<section class="rp-pick"></section>' +
      '<section class="rp-types" aria-label="نوع برد"></section>' +
      '<section class="rp-recent"></section>' +
      '<div class="rp-dock"><div class="rp-sum"></div><button type="button" class="rp-go" data-act="go" disabled>ثبت بازی</button></div>';
    var scene = page.querySelector(".reg-scene");
    page.insertBefore(root, scene ? scene.nextSibling : page.firstChild);
    document.documentElement.classList.add("rp-on");
    root.addEventListener("click", onClick);
    root.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("rp-seat") && e.target.getAttribute("data-act")) { e.preventDefault(); onClick(e); }
    });
    root.addEventListener("input", function (e) {
      if (e.target.classList.contains("rp-search")) { query = e.target.value; paintPick(); }
    });
    return true;
  }

  function onClick(e) {
    var t = e.target.closest("[data-act]");
    if (!t) return;
    var act = t.getAttribute("data-act"), v = t.getAttribute("data-v");
    if (act === "pick") { query = ""; R.pick(v); }
    else if (act === "unpick") { e.stopPropagation(); R.unpick(v); }
    else if (act === "pair") R.pair(t.getAttribute("data-a"), t.getAttribute("data-b"));
    else if (act === "win") R.winner(v);
    else if (act === "type") R.type(v);
    else if (act === "history") R.history();
    else if (act === "again" && done) { var d = done; clearDone(); R.pair(d.player1, d.player2); }
    else if (act === "undo" && done) { var g = done; clearDone(); R.remove(g.id).then(function (ok) { if (ok && window.__message) window.__message("بازی برگردانده شد."); }); }
    else if (act === "go") submit();
  }

  function submit() {
    var g = R.submit();
    if (!g) return;
    clearTimeout(doneT);
    done = g;
    doneT = setTimeout(function () { clearDone(); }, 8000);
    paint();
  }
  function clearDone() { clearTimeout(doneT); done = null; paint(); }

  /* ---------- نقاشی ---------- */
  function seat(name, st, slot) {
    if (!name) {
      return '<div class="rp-seat is-empty"><span class="rp-ghost">+</span><b>' + (slot === 1 ? "بازیکن اول" : "حریف") + "</b><small>از فهرست پایین بزن</small></div>";
    }
    var both = st.slot1 && st.slot2;
    var win = st.winner === name, lose = st.winner && !win;
    return '<div class="rp-seat' + (both ? " is-tap" : "") + (win ? " is-win" : "") + (lose ? " is-lose" : "") + '"' +
      (both ? ' role="button" tabindex="0" data-act="win" data-v="' + E(name) + '" aria-pressed="' + (win ? "true" : "false") + '"' : "") + ">" +
      '<button type="button" class="rp-x" data-act="unpick" data-v="' + E(name) + '" aria-label="برداشتن ' + E(name) + '">✕</button>' +
      '<span class="rp-av">' + (win ? '<i class="rp-crown">👑</i>' : "") + R.avatarHTML(name, 76) + "</span>" +
      "<b>" + E(name) + "</b>" +
      "<small>" + (win ? "برنده" : lose ? "بازنده" : both ? "برنده بود؟ بزن" : "&nbsp;") + "</small></div>";
  }

  function paintFace(st) {
    var games = R.games();
    var mid = '<div class="rp-vs"><span>VS</span></div>';
    var rec = "";
    if (st.slot1 && st.slot2) {
      var r = h2h(games, st.slot1, st.slot2);
      rec = r.a + r.b
        ? '<p class="rp-h2h">سابقه: <b>' + E(first(st.slot1)) + " " + F(r.a) + "</b> – <b>" + F(r.b) + " " + E(first(st.slot2)) + "</b></p>"
        : '<p class="rp-h2h">اولین رودرروی این دو نفر</p>';
    }
    root.querySelector(".rp-face").innerHTML = '<div class="rp-seats">' + seat(st.slot1, st, 1) + mid + seat(st.slot2, st, 2) + "</div>" + rec;
  }

  function paintPick() {
    if (!root || !R) return;
    var st = R.state(), box = root.querySelector(".rp-pick");
    var players = R.players();
    if (st.slot1 && st.slot2) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    if (players.length < 2) { box.innerHTML = '<p class="rp-empty">حداقل دو بازیکن لازم است.</p>'; return; }
    var html = "";
    if (!st.slot1 && !st.slot2) {
      var ps = pairs(R.games(), players);
      if (ps.length) {
        html += '<h3 class="rp-h">حریف‌های همیشگی</h3><div class="rp-pairs">' + ps.map(function (p) {
          return '<button type="button" class="rp-pair" data-act="pair" data-a="' + E(p.a) + '" data-b="' + E(p.b) + '">' +
            '<span class="rp-duo">' + R.avatarHTML(p.a, 30) + R.avatarHTML(p.b, 30) + "</span>" +
            "<b>" + E(first(p.a)) + " و " + E(first(p.b)) + "</b><small>" + F(p.c) + " بازی</small></button>";
        }).join("") + "</div>";
      }
    }
    html += '<div class="rp-h-row"><h3 class="rp-h">' + (st.slot1 || st.slot2 ? "حریف را انتخاب کن" : "بازیکن‌ها") + "</h3>" +
      (players.length > 8 ? '<input class="rp-search" type="search" placeholder="جستجو…" value="' + E(query) + '">' : "") + "</div>";
    var on = online(), q = query.trim().toLowerCase();
    var list = players.filter(function (p) { return p !== st.slot1 && p !== st.slot2 && (!q || p.toLowerCase().indexOf(q) > -1); });
    html += list.length ? '<div class="rp-grid">' + list.map(function (p) {
      return '<button type="button" class="rp-chip' + (on[p] ? " is-on" : "") + '" data-act="pick" data-v="' + E(p) + '">' +
        '<span class="rp-chip-av">' + R.avatarHTML(p, 40) + "</span><b>" + E(p) + "</b></button>";
    }).join("") + "</div>" : '<p class="rp-empty">بازیکنی با این نام پیدا نشد.</p>';
    var keep = document.activeElement && document.activeElement.classList.contains("rp-search");
    box.innerHTML = html;
    if (keep) { var s = box.querySelector(".rp-search"); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }
  }

  function paintTypes(st) {
    var box = root.querySelector(".rp-types");
    if (!st.slot1 || !st.slot2) { box.hidden = true; return; }
    box.hidden = false;
    var off = !st.winner;
    box.innerHTML = '<h3 class="rp-h">' + (off ? "اول برنده را انتخاب کن" : "نوع برد " + E(first(st.winner))) + '</h3><div class="rp-tgrid">' +
      TYPE_ORDER.filter(function (k) { return R.types[k]; }).map(function (k) {
        var x = R.types[k], on = st.type === k;
        return '<button type="button" class="rp-type t-' + k + (on ? " is-on" : "") + '" data-act="type" data-v="' + k + '"' + (off ? " disabled" : "") + ' aria-pressed="' + (on ? "true" : "false") + '">' +
          '<span class="rp-pts">' + F(x.points) + "</span><b>" + E(x.name) + "</b><small>" + TYPE_SUB[k] + "</small></button>";
      }).join("") + "</div>";
  }

  function paintRecent() {
    var box = root.querySelector(".rp-recent");
    var list = R.games().slice().sort(function (a, b) { return b.timestamp - a.timestamp; }).slice(0, 3);
    if (!list.length) { box.innerHTML = ""; box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '<div class="rp-h-row"><h3 class="rp-h">آخرین بازی‌ها</h3><button type="button" class="rp-link" data-act="history">همهٔ بازی‌ها ‹</button></div>' +
      '<ul class="rp-list">' + list.map(function (g) {
        var x = R.types[g.type] || { name: "", points: 1 };
        return '<li><span class="rp-av-s">' + R.avatarHTML(g.winner, 30) + "</span>" +
          '<span class="rp-li-tx"><b>' + E(g.winner) + '</b> <i>برد مقابل</i> ' + E(R.loser(g)) + "<small>" + ago(g.timestamp) + "</small></span>" +
          '<span class="rp-tag t-' + E(g.type) + '">' + E(x.name) + " +" + F(x.points) + "</span></li>";
      }).join("") + "</ul>";
  }

  function paintDock(st) {
    var sum = root.querySelector(".rp-sum"), go = root.querySelector(".rp-go");
    var dock = root.querySelector(".rp-dock");
    if (done) {
      var x = R.types[done.type] || { name: "", points: 1 };
      dock.classList.add("is-done");
      sum.innerHTML = '<b class="rp-ok">✓ ثبت شد</b><span>' + E(first(done.winner)) + " · " + E(x.name) + " +" + F(x.points) + "</span>";
      go.outerHTML = '<span class="rp-go-wrap"><button type="button" class="rp-mini" data-act="undo">برگردون</button><button type="button" class="rp-go is-again" data-act="again">دست بعدی</button></span>';
      return;
    }
    dock.classList.remove("is-done");
    var wrap = dock.querySelector(".rp-go-wrap");
    if (wrap) { wrap.outerHTML = '<button type="button" class="rp-go" data-act="go" disabled>ثبت بازی</button>'; go = dock.querySelector(".rp-go"); }
    go.setAttribute("data-act", "go");
    var ready = !!(st.slot1 && st.slot2 && st.winner && st.type);
    go.disabled = !ready;
    var x2 = st.type ? R.types[st.type] : null;
    sum.innerHTML = !st.slot1 || !st.slot2 ? "<span>" + (st.slot1 || st.slot2 ? "یک حریف انتخاب کن" : "دو بازیکن انتخاب کن") + "</span>" :
      !st.winner ? "<span>روی برنده بزن</span>" :
      !x2 ? "<span><b>" + E(first(st.winner)) + "</b> برد · نوعش؟</span>" :
      "<span><b>" + E(first(st.winner)) + "</b> برد · " + E(x2.name) + ' <em>+' + F(x2.points) + "</em></span>";
  }

  function paintSteps(st) {
    var step = !st.slot1 || !st.slot2 ? 1 : !st.winner ? 2 : 3;
    [].forEach.call(root.querySelectorAll(".rp-steps li"), function (li) {
      var k = +li.getAttribute("data-step");
      li.classList.toggle("is-now", k === step && !done);
      li.classList.toggle("is-done", k < step || (k === 3 && !!st.type) || !!done);
    });
  }

  function paint() {
    if (!R || !build()) return;
    var st = R.state();
    paintSteps(st);
    paintFace(st);
    paintPick();
    paintTypes(st);
    paintRecent();
    paintDock(st);
  }

  function hook() {
    R = window.__register;
    if (!R || !$("register")) { setTimeout(hook, 300); return; }
    window.__onRegister = paint;
    window.__onOnlineUsersChanged = (function (prev) {
      return function () { if (prev) try { prev(); } catch (e) {} paintPick(); };
    })(window.__onOnlineUsersChanged);
    paint();
    setInterval(function () { if (root && R && !document.hidden && $("register").classList.contains("active")) paintRecent(); }, 60000);
  }
  hook();
})();
