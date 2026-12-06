/* پاتوق — تخته‌ی بازی: نمایش و تعامل
   قواعد در js/narde-core.js است؛ این فایل فقط صفحه، مهره‌ها، تاس و نوبت‌ها را می‌چیند. */
(function () {
  "use strict";

  var C = window.NardeCore;
  if (!C) return;

  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) {
    return String(n).replace(/\d/g, function (d) {
      return FA[+d];
    });
  }
  function $(id) {
    return document.getElementById(id);
  }

  var S = null;
  var el = {};
  var storeKey = "patogh.narde.mode";

  /* ---------- صدا ---------- */
  function sfx(name) {
    try {
      var s = window.PatoghSfx;
      if (s && typeof s[name] === "function") s[name]();
    } catch (e) {}
  }

  /* ---------- چیدمان تخته ----------
     ۱۲ خانه در هر طرف؛ خانه‌ی ۱ پایینِ راست و پادساعتگرد تا ۲۴. */
  function isTop(i) {
    return i >= 7 && i <= 18;
  }
  function leftOf(i) {
    if (i <= 6) return 94.5 - i * 7;
    if (i <= 12) return 52.5 + (i - 7) * 7;
    if (i <= 18) return 5.5 + (i - 13) * 7;
    return 40.5 - (i - 19) * 7;
  }

  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  function dieEl(v) {
    var d = document.createElement("div");
    d.className = "bg-die f" + v;
    d.setAttribute("role", "img");
    d.setAttribute("aria-label", "تاس " + fa(v));
    var spots = PIPS[v] || [];
    for (var i = 0; i < 9; i++) {
      var s = document.createElement("i");
      if (spots.indexOf(i) >= 0) s.className = "on";
      d.appendChild(s);
    }
    return d;
  }

  /* ---------- ساخت اسکلت ---------- */
  function build() {
    el.app = $("bgApp");
    el.page = $("board");
    el.arena = $("bgArena");
    el.board = $("bgBoard");
    el.field = $("bgField");
    el.bar = $("bgBar");
    el.trayL = $("bgTrayL");
    el.trayR = $("bgTrayR");
    el.dice = $("bgDice");
    el.turn = $("bgTurn");
    el.msg = $("bgMsg");
    el.you = $("bgYouMeta");
    el.foe = $("bgFoeMeta");
    el.foeName = $("bgFoeName");
    el.roll = $("bgRoll");
    el.undo = $("bgUndo");
    el.newBtn = $("bgNew");
    el.close = $("bgClose");
    el.over = $("bgOver");
    el.overTitle = $("bgOverTitle");
    el.overText = $("bgOverText");
    if (!el.field) return;

    if (!el.field.children.length) {
      for (var i = 1; i <= 24; i++) {
        var p = document.createElement("button");
        p.type = "button";
        p.className = "bg-pt" + (isTop(i) ? " is-top" : "");
        p.setAttribute("data-pt", String(i));
        p.style.left = leftOf(i) + "%";
        p.innerHTML =
          '<span class="bg-tri" aria-hidden="true"></span>' +
          '<span class="bg-stack" aria-hidden="true"></span>' +
          '<span class="bg-num">' + fa(i) + "</span>";
        p.addEventListener("click", onPoint);
        el.field.appendChild(p);
      }
    }
    if (el.bar) el.bar.addEventListener("click", onBar);
    if (el.trayR) el.trayR.addEventListener("click", function () { onTray(0); });
    if (el.trayL) el.trayL.addEventListener("click", function () { onTray(1); });
    if (el.roll) el.roll.addEventListener("click", roll);
    if (el.undo) el.undo.addEventListener("click", undo);
    if (el.newBtn) el.newBtn.addEventListener("click", function () { newGame(S ? S.mode : "cpu"); });
    if (el.close) el.close.addEventListener("click", closeTab);
    if ($("bgOverNew")) $("bgOverNew").addEventListener("click", function () { newGame(S.mode); });
    [].forEach.call(document.querySelectorAll(".bg-mode"), function (b) {
      b.addEventListener("click", function () {
        var m = b.getAttribute("data-mode") || "cpu";
        if (S && S.mode === m && !S.over) return;
        newGame(m);
      });
    });
    buildTrays();
    fit();
  }

  function buildTrays() {
    [el.trayL, el.trayR].forEach(function (t) {
      if (!t) return;
      t.innerHTML = '<span class="bg-tray-in"></span><span class="bg-tray-lab"></span>';
    });
  }

  /* ---------- حالت بازی ---------- */
  function newGame(mode) {
    clearTimers();
    try {
      if (mode) localStorage.setItem(storeKey, mode);
    } catch (e) {}
    S = {
      state: C.start(),
      dice: [],
      remaining: [],
      mode: mode || "cpu",
      sel: null,
      legal: [],
      history: [],
      busy: false,
      over: false,
      timers: [],
      active: S && S.active
    };
    hideOver();
    document.documentElement.classList.remove("bg-win");
    [].forEach.call(document.querySelectorAll(".bg-mode"), function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-mode") === S.mode);
      b.setAttribute("aria-pressed", b.getAttribute("data-mode") === S.mode ? "true" : "false");
    });
    msg(S.mode === "cpu" ? "بازی تازه — تو سفیدی. تاس بریز." : "بازی دونفره — هر کس به نوبت تاس می‌ریزد.");
    render();
    fit();
  }

  function later(fn, ms) {
    var id = setTimeout(function () {
      var k = S.timers.indexOf(id);
      if (k >= 0) S.timers.splice(k, 1);
      fn();
    }, ms);
    if (S) S.timers.push(id);
    return id;
  }
  function clearTimers() {
    if (!S) return;
    S.timers.forEach(function (id) { clearTimeout(id); });
    S.timers = [];
  }

  function historyPush() {
    S.history.push({
      state: C.clone(S.state),
      dice: S.dice.slice(),
      remaining: S.remaining.slice()
    });
    if (S.history.length > 120) S.history.shift();
  }

  function isHumanTurn() {
    return S && (S.mode === "hotseat" || S.state.turn === 0);
  }

  function msg(text) {
    if (!el.msg) return;
    el.msg.textContent = text || "";
    el.msg.classList.toggle("is-on", !!text);
  }

  /* ---------- رسم ---------- */
  function render() {
    if (!S) return;
    var selFrom = S.sel ? S.sel.from : null;
    var targets = {};
    var hits = {};
    var movable = {};
    var i;
    for (i = 0; i < S.legal.length; i++) {
      var m = S.legal[i];
      movable[m.from] = true;
      if (selFrom !== null && m.from === selFrom) {
        targets[m.to] = true;
        hits[m.to] = m.hit;
      }
    }
    for (i = 1; i <= 24; i++) renderPoint(i, targets, hits, movable);
    renderBar(targets, hits, movable);
    renderTrays(targets);
    renderDice();
    renderSeats();
    renderButtons();
  }

  function renderPoint(i, targets, hits, movable) {
    var node = el.field.querySelector('[data-pt="' + i + '"]');
    if (!node) return;
    var b = S.state.pts[i];
    var stack = node.querySelector(".bg-stack");
    var shown = b ? Math.min(b.n, 5) : 0;
    var key = b ? b.o + ":" + b.n : "";
    if (node.__k !== key) {
      node.__k = key;
      stack.innerHTML = "";
      for (var k = 0; k < shown; k++) {
        var man = document.createElement("span");
        man.className = "bg-man is-p" + b.o;
        man.style.transform = "translateY(" + (isTop(i) ? k * 78 : -k * 78) + "%)";
        stack.appendChild(man);
      }
    }
    var cnt = node.querySelector(".bg-count");
    if (b && b.n > 5) {
      if (!cnt) {
        cnt = document.createElement("span");
        cnt.className = "bg-count";
        node.appendChild(cnt);
      }
      cnt.textContent = fa(b.n);
    } else if (cnt) {
      cnt.parentNode.removeChild(cnt);
    }
    var sel = S.sel && S.sel.from === i;
    node.classList.toggle("is-sel", !!sel);
    node.classList.toggle("is-target", !!targets[i]);
    node.classList.toggle("is-hit", !!hits[i]);
    node.classList.toggle("is-movable", !sel && !!movable[i]);
    node.setAttribute("aria-label", "خانه‌ی " + fa(i) + (b ? "، " + fa(b.n) + " مهره" : "، خالی"));
  }

  function renderBar(targets, hits, movable) {
    if (!el.bar) return;
    var sides = [1, 0];
    sides.forEach(function (p) {
      var box = el.bar.querySelector('[data-side="' + p + '"]');
      if (!box) return;
      var stack = box.querySelector(".bg-stack");
      var n = S.state.bar[p];
      var shown = Math.min(n, 5);
      if (box.__n !== n) {
        box.__n = n;
        stack.innerHTML = "";
        for (var k = 0; k < shown; k++) {
          var man = document.createElement("span");
          man.className = "bg-man is-p" + p;
          man.style.transform = "translateY(" + (p === 1 ? k * 78 : -k * 78) + "%)";
          stack.appendChild(man);
        }
      }
      var cnt = box.querySelector(".bg-count");
      if (n > 5) {
        if (!cnt) {
          cnt = document.createElement("span");
          cnt.className = "bg-count";
          box.appendChild(cnt);
        }
        cnt.textContent = fa(n);
      } else if (cnt) cnt.parentNode.removeChild(cnt);
      box.classList.toggle("is-sel", !!(S.sel && S.sel.from === 0 && S.state.turn === p));
      box.classList.toggle("is-movable", !!(movable[0] && S.state.turn === p && n > 0));
      box.classList.toggle("is-target", !!(targets[0] && S.state.turn === p && n > 0));
    });
  }

  function renderTrays(targets) {
    [[el.trayL, 1], [el.trayR, 0]].forEach(function (pair) {
      var t = pair[0];
      var p = pair[1];
      if (!t) return;
      var n = S.state.off[p];
      var inn = t.querySelector(".bg-tray-in");
      if (t.__n !== n) {
        t.__n = n;
        inn.innerHTML = "";
        for (var k = 0; k < n; k++) {
          var man = document.createElement("span");
          man.className = "bg-man is-p" + p;
          inn.appendChild(man);
        }
      }
      var lab = t.querySelector(".bg-tray-lab");
      lab.textContent = n ? fa(n) : "";
      t.classList.toggle("is-target", !!targets[0] && S.state.turn === p);
    });
  }

  function dieUsedCount(v) {
    var a = 0;
    var b = 0;
    S.dice.forEach(function (x) { if (x === v) a++; });
    S.remaining.forEach(function (x) { if (x === v) b++; });
    return a - b;
  }

  function renderDice() {
    if (!el.dice) return;
    el.dice.innerHTML = "";
    if (!S.dice.length) {
      var ph = document.createElement("div");
      ph.className = "bg-die is-empty";
      ph.textContent = "?";
      var ph2 = ph.cloneNode(true);
      el.dice.appendChild(ph);
      el.dice.appendChild(ph2);
    } else if (S.dice[0] === S.dice[1]) {
      /* دوبل: یک تاس با شمارنده‌ی حرکت‌های مانده */
      el.dice.appendChild(dieEl(S.dice[0]));
      var x = document.createElement("span");
      x.className = "bg-dice-x";
      x.textContent = "×" + fa(S.remaining.length || 0);
      el.dice.appendChild(x);
    } else {
      var seen = {};
      S.dice.forEach(function (v) {
        var used = dieUsedCount(v);
        seen[v] = (seen[v] || 0) + 1;
        var d = dieEl(v);
        if (seen[v] <= used) d.classList.add("is-used");
        el.dice.appendChild(d);
      });
    }
    if (el.turn) {
      var t;
      if (S.over) t = "پایان";
      else if (S.busy || (S.mode === "cpu" && S.state.turn === 1)) t = "کامپیوتر…";
      else t = "نوبت " + (S.state.turn === 0 ? "تو" : "حریف");
      el.turn.textContent = t;
      el.turn.classList.toggle("is-you", S.state.turn === 0);
    }
  }

  function renderSeats() {
    if (el.you) el.you.textContent = fa(15 - S.state.off[0]) + " مهره · " + fa(C.pipCount(S.state, 0));
    if (el.foe) el.foe.textContent = fa(15 - S.state.off[1]) + " مهره · " + fa(C.pipCount(S.state, 1));
    if (el.foeName) el.foeName.textContent = S.mode === "cpu" ? "کامپیوتر" : "حریف";
  }

  function renderButtons() {
    if (el.roll) {
      el.roll.disabled = !!S.busy || S.over || !isHumanTurn() || !!S.remaining.length;
      el.roll.classList.toggle("is-wait", !el.roll.disabled && !S.remaining.length);
    }
    if (el.undo) el.undo.disabled = !!S.busy || !S.history.length;
    [].forEach.call(document.querySelectorAll(".bg-mode"), function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-mode") === S.mode);
    });
  }

  /* ---------- تعامل ---------- */
  function legalFrom(from) {
    var out = [];
    for (var i = 0; i < S.legal.length; i++) if (S.legal[i].from === from) out.push(S.legal[i]);
    return out;
  }

  function onPoint() {
    if (!S || S.busy || S.over || !isHumanTurn()) return;
    var pt = +this.getAttribute("data-pt");
    if (!S.remaining.length) {
      msg("اول تاس بریز.");
      return;
    }
    var mv = null;
    if (S.sel) {
      for (var i = 0; i < S.legal.length; i++) {
        var m = S.legal[i];
        if (m.from === S.sel.from && m.to === pt) { mv = m; break; }
      }
      if (!mv && S.sel.from === pt) {
        S.sel = null;
        render();
        return;
      }
    }
    if (mv) {
      play(mv);
      return;
    }
    var b = S.state.pts[pt];
    if (b && b.o === S.state.turn) {
      if (legalFrom(pt).length) {
        S.sel = { from: pt };
        sfx("pick");
        render();
      } else {
        msg("این مهره راهی ندارد.");
        sfx("pick");
      }
    } else if (S.sel) {
      msg("این خانه راهی ندارد.");
    }
  }

  function onBar() {
    if (!S || S.busy || S.over || !isHumanTurn()) return;
    if (!S.remaining.length) {
      msg("اول تاس بریز.");
      return;
    }
    var p = S.state.turn;
    if (S.state.bar[p] > 0 && legalFrom(0).length) {
      S.sel = { from: 0 };
      sfx("pick");
      render();
    } else if (S.state.bar[p] > 0) {
      msg("مهره‌ی روی بار راهی ندارد.");
    }
  }

  function onTray(p) {
    if (!S || S.busy || S.over || !isHumanTurn()) return;
    if (S.state.turn !== p) return;
    if (!S.sel) {
      msg("اول یک مهره را انتخاب کن.");
      return;
    }
    var mv = null;
    for (var i = 0; i < S.legal.length; i++) {
      var m = S.legal[i];
      if (m.from === S.sel.from && m.to === 0) { mv = m; break; }
    }
    if (mv) play(mv);
  }

  function play(mv) {
    historyPush();
    var before = S.state;
    var next = C.apply(before, mv);
    var hit = next.bar[before.turn] > before.bar[before.turn];
    S.state = next;
    S.remaining = dropOne(S.remaining, mv.die);
    S.sel = null;
    if (mv.to === 0) msg("مهره بیرون رفت.");
    else if (hit) msg("زد! مهره‌ی حریف به بار رفت.");
    else msg("");
    if (hit) sfx("capture");
    else if (mv.to === 0) sfx("clack");
    else sfx("place");
    settle();
  }

  function dropOne(arr, v) {
    var out = arr.slice();
    for (var i = 0; i < out.length; i++) {
      if (out[i] === v) { out.splice(i, 1); break; }
    }
    return out;
  }

  function settle() {
    if (C.winner(S.state) !== -1) {
      render();
      finish();
      return;
    }
    S.legal = S.remaining.length ? C.legalMoves(S.state, S.remaining) : [];
    if (!S.remaining.length) {
      endTurn(520);
      return;
    }
    if (!S.legal.length) {
      msg("با این تاس حرکتی نداری.");
      render();
      endTurn(950);
      return;
    }
    render();
  }

  function endTurn(delayMs) {
    S.sel = null;
    S.legal = [];
    later(function () {
      S.remaining = [];
      S.dice = [];
      S.state = C.nextTurn(S.state);
      render();
      if (S.mode === "cpu" && S.state.turn === 1) later(cpuTurn, 650);
    }, delayMs == null ? 550 : delayMs);
  }

  function roll() {
    if (!S || S.busy || S.over || !isHumanTurn() || S.remaining.length) return;
    historyPush();
    S.dice = C.rollDice();
    S.remaining = S.dice.slice();
    S.sel = null;
    sfx("shake");
    el.dice.classList.remove("is-roll");
    void el.dice.offsetWidth;
    el.dice.classList.add("is-roll");
    S.legal = C.legalMoves(S.state, S.remaining);
    if (!S.legal.length) {
      msg("تاس " + fa(S.dice[0]) + " و " + fa(S.dice[1]) + " — حرکتی نداری، نوبت رد می‌شود.");
      render();
      endTurn(1100);
      return;
    }
    msg("");
    render();
  }

  function cpuTurn() {
    if (!S || S.over) return;
    S.busy = true;
    historyPush();
    S.dice = C.rollDice();
    S.remaining = S.dice.slice();
    sfx("shake");
    if (el.dice) {
      el.dice.classList.remove("is-roll");
      void el.dice.offsetWidth;
      el.dice.classList.add("is-roll");
    }
    render();
    var pick = C.best(S.state, S.remaining, 1);
    var moves = pick.moves.slice();
    var k = 0;
    if (!moves.length) {
      S.busy = false;
      msg("کامپیوتر حرکتی نداشت.");
      render();
      endTurn(950);
      return;
    }
    (function step() {
      if (!S || S.over) return;
      if (k >= moves.length) {
        S.busy = false;
        endTurn(520);
        return;
      }
      var mv = moves[k++];
      var before = S.state;
      S.state = C.apply(before, mv);
      S.remaining = dropOne(S.remaining, mv.die);
      if (S.state.bar[before.turn] > before.bar[before.turn]) sfx("capture");
      else sfx("place");
      render();
      later(step, 460);
    })();
  }

  function undo() {
    if (!S || S.busy || !S.history.length) return;
    clearTimers();
    var h = S.history.pop();
    S.state = h.state;
    S.dice = h.dice;
    S.remaining = h.remaining;
    S.sel = null;
    S.over = false;
    S.busy = false;
    S.legal = S.remaining.length ? C.legalMoves(S.state, S.remaining) : [];
    hideOver();
    render();
    msg("حرکت برگشت خورد.");
  }

  /* ---------- پایان بازی ---------- */
  function finish() {
    S.over = true;
    S.busy = false;
    S.legal = [];
    var w = C.winner(S.state);
    var kind = C.winKind(S.state, w);
    var mine = S.mode === "cpu" ? w === 0 : true;
    var title;
    if (S.mode === "cpu") title = mine ? "بردی! 🎉" : "کامپیوتر برد";
    else title = (w === 0 ? "سفید" : "سیاه") + " برد! 🎉";
    var extra = kind === 2 ? "مارس — ۲ برابر" : kind === 3 ? "مارس سه‌گانه — ۳ برابر" : "برد ساده — ۱ برابر";
    if (el.overTitle) el.overTitle.textContent = title;
    if (el.overText) el.overText.textContent = extra;
    if (el.over) el.over.hidden = false;
    sfx("win");
    render();
  }

  function hideOver() {
    if (el.over) el.over.hidden = true;
  }

  function closeTab() {
    clearTimers();
    if (typeof window.gotoPage === "function") window.gotoPage("register");
  }

  /* ---------- اندازه ---------- */
  function fit() {
    if (!el.arena || !el.board) return;
    var W = el.arena.clientWidth;
    var H = el.arena.clientHeight;
    if (!W || !H) return;
    var ratio = 1.58;
    var rot = H > W * 1.05;
    var w, h;
    if (rot) {
      h = W;
      w = W * ratio;
      if (w > H) { w = H; h = H / ratio; }
    } else if (W / H > ratio) {
      h = H;
      w = H * ratio;
    } else {
      w = W;
      h = W / ratio;
    }
    el.board.classList.toggle("is-rot", rot);
    el.board.style.width = Math.round(w) + "px";
    el.board.style.height = Math.round(h) + "px";
    el.board.style.left = Math.round((W - w) / 2) + "px";
    el.board.style.top = Math.round((H - h) / 2) + "px";
  }

  /* ---------- فعال شدن تب ---------- */
  function activate() {
    if (!el.field) build();
    if (!S) {
      var m = "cpu";
      try { m = localStorage.getItem(storeKey) || "cpu"; } catch (e) {}
      newGame(m);
    } else {
      render();
    }
    S.active = true;
    fit();
    setTimeout(fit, 60);
    if (S && !S.over && S.mode === "cpu" && S.state.turn === 1 && !S.busy) later(cpuTurn, 400);
  }

  function deactivate() {
    clearTimers();
    if (S) {
      S.busy = false;
      S.active = false;
    }
  }

  function init() {
    build();
    if (!el.page) return;
    if (el.page.classList.contains("active")) activate();
    if (window.MutationObserver) {
      new MutationObserver(function () {
        var on = el.page.classList.contains("active");
        if (on && !(S && S.active)) activate();
        else if (!on && S && S.active) deactivate();
      }).observe(el.page, { attributes: true, attributeFilter: ["class"] });
    }
    window.addEventListener("resize", function () { setTimeout(fit, 40); });
    window.addEventListener("orientationchange", function () { setTimeout(fit, 260); });
    window.addEventListener("keydown", function (e) {
      if (!el.page.classList.contains("active")) return;
      if (e.key === "r" || e.key === "R") roll();
      if (e.key === "z" || e.key === "Z") undo();
      if (e.key === "Escape") closeTab();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
