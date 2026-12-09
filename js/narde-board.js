/* پاتوق — صفحهٔ بازی تخته‌نرد: چیدمان، لمس و نوبت‌ها.
   قواعد در js/narde-core.js است؛ این فایل هیچ قانونی از خودش ندارد. */
(function () {
  "use strict";

  var N = window.NardeCore;
  if (!N) return;

  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) {
    return String(n).replace(/\d/g, function (d) { return FA[+d]; });
  }
  function $(id) { return document.getElementById(id); }

  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  var KEY = "patogh.narde.cfg";
  var el = {};
  var S = null;
  var C = null;

  /* ---------- صدا و انیمیشن ----------
     صداها از js/sounds.js (window.PatoghSfx) می‌آیند تا با بقیهٔ سایت یکی باشند:
     صدای تلنگر تاس و گذاشتن مهره روی میز چوبی. انیمیشن‌ها با Web Animations
     ساخته می‌شوند و اگر کاربر در سیستمش «کاهش حرکت» را روشن کرده باشد،
     هیچ‌کدام اجرا نمی‌شوند (فقط صدا می‌ماند). */
  var reduceMotion = false;
  try {
    reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch (e) {}

  function sfx(name, arg) {
    var s = window.PatoghSfx;
    if (!s || typeof s[name] !== "function") return;
    try { s[name](arg); } catch (e) {}
  }

  function anim(node, frames, opts) {
    if (!node || reduceMotion || typeof node.animate !== "function") return null;
    try { return node.animate(frames, opts); } catch (e) { return null; }
  }

  /* تکان خوردن و تلنگر تاس‌ها */
  function diceSounds() {
    if (!window.PatoghSfx) return;
    sfx("shake");
    setTimeout(function () { sfx("bounce", 0.13); }, 190);
    setTimeout(function () { sfx("clack", 0.09); }, 430);
    setTimeout(function () { sfx("thud", 0.06); }, 610);
  }

  function shakeDice() {
    anim(el.dice, [
      { transform: "rotate(0deg) translateY(0) scale(1)" },
      { transform: "rotate(-9deg) translateY(-5px) scale(1.07)", offset: 0.18 },
      { transform: "rotate(11deg) translateY(2px) scale(0.96)", offset: 0.38 },
      { transform: "rotate(-7deg) translateY(-3px) scale(1.05)", offset: 0.58 },
      { transform: "rotate(5deg) translateY(1px) scale(0.99)", offset: 0.76 },
      { transform: "rotate(0deg) translateY(0) scale(1)" }
    ], { duration: 620, easing: "ease-out" });
  }

  /* جا افتادن مهره در خانهٔ مقصد */
  function popStack(node) {
    var stack = (node && node.querySelector ? node.querySelector(".nb-stack") : null) || node;
    anim(stack, [
      { transform: "scale(0.84)" },
      { transform: "scale(1.07)", offset: 0.55 },
      { transform: "scale(1)" }
    ], { duration: 170, easing: "ease-out" });
  }

  /* لرزش کوتاه بار/سینی وقتی مهره می‌خورد */
  function bumpBox(node) {
    anim(node, [
      { transform: "scale(1)" },
      { transform: "scale(1.09)" },
      { transform: "scale(0.97)" },
      { transform: "scale(1)" }
    ], { duration: 240, easing: "ease-in-out" });
  }

  /* مرکز یک خانه/بار/سینی در مختصات تخته */
  function spot(node, size) {
    var b = el.board.getBoundingClientRect();
    var r = node.getBoundingClientRect();
    var top = node.classList.contains("is-top");
    var men = node.querySelectorAll(".nb-man");
    var cy;
    if (men.length) {
      var mr = (top ? men[0] : men[men.length - 1]).getBoundingClientRect();
      cy = mr.top + mr.height / 2 - b.top;
      if (mr.width) size = mr.width;
    } else {
      cy = top
        ? r.top + r.height * 0.08 + size / 2 - b.top
        : r.bottom - r.height * 0.08 - size / 2 - b.top;
    }
    return { x: r.left + r.width / 2 - b.left, y: cy, size: size };
  }

  function nodeOf(kind, index, player) {
    if (kind === "bar") return el.bar && el.bar.querySelector('.nb-bar-slot[data-side="' + player + '"]');
    if (kind === "tray") return el.tray && el.tray.querySelector('.nb-tray-half[data-side="' + player + '"]');
    return el.field && el.field.querySelector('[data-pt="' + index + '"]');
  }

  /* مهره‌ای که از مبدأ به مقصد پرواز می‌کند، بعد تغییر واقعی تخته */
  function flyPiece(mv, player, done) {
    if (reduceMotion || !el.board || !el.field) { done(); return; }
    var fromN = mv.from === 0 ? nodeOf("bar", 0, player) : nodeOf("pt", mv.from, player);
    var toN = mv.to === 0 ? nodeOf("tray", 0, player) : nodeOf("pt", mv.to, player);
    if (!fromN || !toN) { done(); return; }

    var stack = fromN.querySelector(".nb-stack") || fromN;
    var size = Math.round(stack.getBoundingClientRect().width) || 20;
    var a = spot(fromN, size);
    var b = spot(toN, a.size);
    size = Math.round(a.size) || 18;

    var ghost = document.createElement("div");
    ghost.className = "nb-man p" + player;
    ghost.style.position = "absolute";
    ghost.style.left = "0px";
    ghost.style.top = "0px";
    ghost.style.width = size + "px";
    ghost.style.pointerEvents = "none";
    ghost.style.zIndex = "6";
    el.board.appendChild(ghost);

    var mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - Math.max(14, size * 0.8) };
    var half = size / 2;
    var run = anim(ghost, [
      { transform: "translate(" + (a.x - half) + "px," + (a.y - half) + "px) scale(0.92)", opacity: 0.9 },
      { transform: "translate(" + (mid.x - half) + "px," + (mid.y - half) + "px) scale(1.1)", opacity: 1, offset: 0.55 },
      { transform: "translate(" + (b.x - half) + "px," + (b.y - half) + "px) scale(1)", opacity: 1 }
    ], { duration: 240, easing: "cubic-bezier(.34,.72,.4,1)" });

    var finished = false;
    function end() {
      if (finished) return;
      finished = true;
      if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
      done();
    }
    if (run) run.onfinish = end;
    setTimeout(end, 380);
  }

  /* ---------- تنظیمات ذخیره‌شده ---------- */
  function readCfg() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || "{}");
      return {
        mode: o.mode === "cpu" ? "cpu" : "hotseat",
        rules: o.rules === "standard" ? "standard" : "iranian"
      };
    } catch (e) {
      return { mode: "hotseat", rules: "iranian" };
    }
  }
  function saveCfg() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ mode: S.mode, rules: S.rules }));
    } catch (e) {}
  }

  /* ---------- چیدمان تخته ----------
     ردیف بالا: ۱۳..۱۸ (چپِ بار) و ۱۹..۲۴ (راستِ بار)
     ردیف پایین: ۱۲..۷ (چپِ بار) و ۶..۱ (راستِ بار)
     هر دو بازیکن سمت راست بیرون می‌برند. */
  function geo() {
    var out = {};
    var W = 6.9;
    var i;
    for (i = 13; i <= 18; i++) out[i] = { left: 0.8 + (i - 13) * W, top: true };
    for (i = 7; i <= 12; i++) out[i] = { left: 0.8 + (12 - i) * W, top: false };
    for (i = 19; i <= 24; i++) out[i] = { left: 51.5 + (i - 19) * W, top: true };
    for (i = 1; i <= 6; i++) out[i] = { left: 51.5 + (6 - i) * W, top: false };
    return out;
  }

  /* ---------- ساخت اسکلت ---------- */
  function build() {
    if (el.__built) return true;
    el.page = $("narde");
    if (!el.page) return false;
    el.__built = true;

    el.app = $("nbApp");
    el.arena = $("nbArena");
    el.board = $("nbBoard");
    el.field = $("nbField");
    el.bar = $("nbBar");
    el.tray = $("nbTray");
    el.dice = $("nbDice");
    el.turn = $("nbTurn");
    el.msg = $("nbMsg");
    el.meta = $("nbMeta");
    el.over = $("nbOver");
    el.overTitle = $("nbOverTitle");
    el.overText = $("nbOverText");
    el.roll = $("nbRoll");
    el.undo = $("nbUndo");
    el.newBtn = $("nbNew");
    el.close = $("nbClose");
    el.modes = $("nbModes");
    el.rules = $("nbRules");

    var G = geo();
    var i, p, node, stack;
    for (i = 1; i <= 24; i++) {
      p = document.createElement("button");
      p.type = "button";
      p.className = "nb-pt " + (G[i].top ? "is-top" : "is-bot") + (i % 2 ? " tone-a" : " tone-b");
      p.setAttribute("data-pt", String(i));
      p.style.left = G[i].left + "%";
      p.innerHTML =
        '<span class="nb-tri" aria-hidden="true"></span>' +
        '<span class="nb-stack" aria-hidden="true"></span>' +
        '<span class="nb-num" aria-hidden="true">' + fa(i) + "</span>";
      p.addEventListener("click", onPoint);
      el.field.appendChild(p);
    }

    if (el.bar) {
      el.bar.querySelectorAll(".nb-bar-slot").forEach(function (b) {
        b.innerHTML = '<span class="nb-stack" aria-hidden="true"></span>';
        b.addEventListener("click", onBar);
      });
    }
    if (el.tray) {
      el.tray.querySelectorAll(".nb-tray-half").forEach(function (b) {
        b.addEventListener("click", onTray);
      });
    }
    if (el.roll) el.roll.addEventListener("click", roll);
    if (el.undo) el.undo.addEventListener("click", undo);
    if (el.newBtn) el.newBtn.addEventListener("click", function () { newGame(); });
    if ($("nbOverNew")) $("nbOverNew").addEventListener("click", function () { newGame(); });
    if (el.close) el.close.addEventListener("click", function () { close(); });

    if (el.modes) {
      el.modes.querySelectorAll("button").forEach(function (b) {
        b.addEventListener("click", function () {
          var m = b.getAttribute("data-mode");
          if (S && S.mode === m) return;
          newGame({ mode: m });
        });
      });
    }
    if (el.rules) {
      el.rules.querySelectorAll("button").forEach(function (b) {
        b.addEventListener("click", function () {
          var r = b.getAttribute("data-rules");
          if (S && S.rules === r) return;
          newGame({ rules: r });
        });
      });
    }

    window.addEventListener("resize", function () {
      clearTimeout(el.__fitT);
      el.__fitT = setTimeout(fit, 80);
    });
    window.addEventListener("orientationchange", function () {
      setTimeout(fit, 260);
    });

    fit();
    return true;
  }

  /* ---------- بازی تازه ---------- */
  function newGame(opts) {
    if (!build()) return;
    var cfg = readCfg();
    var mode = (opts && opts.mode) || cfg.mode;
    var rules = (opts && opts.rules) || cfg.rules;

    clearTimers();
    C = N.create(rules);
    S = {
      state: C.start(),
      dice: [],
      remaining: [],
      mode: mode,
      rules: rules,
      sel: null,
      legal: [],
      history: [],
      busy: false,
      over: false,
      timers: []
    };
    saveCfg();
    hideOver();
    msg(mode === "cpu" ? "بازی تازه — تو سفیدی. تاس بریز." : "بازی دونفره — هر کس به نوبت تاس می‌ریزد.");
    render();
    fit();
  }

  function later(fn, ms) {
    if (!S) return;
    var id = setTimeout(function () {
      var k = S.timers.indexOf(id);
      if (k >= 0) S.timers.splice(k, 1);
      if (S) fn();
    }, ms);
    S.timers.push(id);
  }
  function clearTimers() {
    if (!S) return;
    S.timers.forEach(function (id) { clearTimeout(id); });
    S.timers = [];
  }

  function msg(text) {
    if (!el.msg) return;
    el.msg.textContent = text || "";
    el.msg.classList.toggle("is-on", !!text);
  }

  /* ---------- نوبت ---------- */
  function isHuman() {
    return !!S && (S.mode === "hotseat" || S.state.turn === 0);
  }
  function canPlay() {
    return !!S && !S.over && !S.busy && isHuman();
  }

  function historyPush() {
    if (!S) return;
    S.history.push({ state: C.clone(S.state), dice: S.dice.slice(), remaining: S.remaining.slice() });
    if (S.history.length > 60) S.history.shift();
  }

  /* ---------- تاس ---------- */
  function pipsHtml(v) {
    var P = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[28, 28], [50, 50], [72, 72]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]], 6: [[28, 28], [72, 28], [28, 50], [72, 50], [28, 72], [72, 72]] }[v] || [];
    return P.map(function (p) { return '<i style="left:' + p[0] + '%;top:' + p[1] + '%"></i>'; }).join('');
  }

  /* تاس‌ها از بالای تخته داخلش می‌افتند، چند بار می‌پرند و با صدا می‌نشینند */
  function dropDice(vals) {
    var board = el.board;
    if (!board || !board.clientWidth || reduceMotion) return;
    board.querySelectorAll(".nb-fall").forEach(function (n) { n.parentNode.removeChild(n); });
    var W = board.clientWidth, H = board.clientHeight;
    var size = Math.max(28, Math.round(H * 0.11));
    var dur = 760;
    [0, 1].forEach(function (k) {
      var node = document.createElement("div");
      node.className = "nb-fall";
      node.style.width = size + "px";
      node.style.height = size + "px";
      node.innerHTML = pipsHtml(vals[k]);
      board.appendChild(node);
      var x = Math.round(W * (0.36 + Math.random() * 0.2) + k * size * 1.5 - size * 0.75);
      var y = Math.round(H * (0.4 + Math.random() * 0.2) - size / 2);
      var r = Math.round(Math.random() * 60 - 30);
      anim(node, [
        { transform: "translate(" + x + "px," + (-size * 2) + "px) rotate(" + (r - 120) + "deg)", offset: 0, easing: "cubic-bezier(.55,0,1,.45)" },
        { transform: "translate(" + x + "px," + y + "px) rotate(" + r + "deg) scale(1.04,.94)", offset: .5, easing: "ease-out" },
        { transform: "translate(" + x + "px," + (y - size * .32) + "px) rotate(" + (r + 22) + "deg)", offset: .7, easing: "ease-in" },
        { transform: "translate(" + x + "px," + y + "px) rotate(" + (r + 34) + "deg)", offset: .85, easing: "ease-out" },
        { transform: "translate(" + x + "px," + (y - size * .08) + "px) rotate(" + (r + 40) + "deg)", offset: .93, easing: "ease-in" },
        { transform: "translate(" + x + "px," + y + "px) rotate(" + (r + 40) + "deg)", offset: 1 }
      ], { duration: dur, fill: "forwards" });
      if (k === 0) {
        setTimeout(function () { sfx("bounce", 0.14); }, dur * 0.5);
        setTimeout(function () { sfx("clack", 0.1); }, dur * 0.7);
        setTimeout(function () { sfx("thud", 0.07); }, dur * 0.85);
      }
      setTimeout(function () {
        var out = anim(node, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: "forwards" });
        if (out) out.onfinish = function () { if (node.parentNode) node.parentNode.removeChild(node); };
        else if (node.parentNode) node.parentNode.removeChild(node);
      }, dur + 1700);
    });
  }
  function roll() {
    if (!canPlay() || S.remaining.length) return;
    historyPush();
    var d = C.rollDice();
    S.busy = true;
    S.sel = null;
    S.dice = [];
    S.remaining = [];
    S.legal = [];
    msg("");
    shakeDice();
    sfx("shake");
    dropDice(d);
    render();
    later(function () { applyRoll(d); }, reduceMotion ? 0 : 640);
  }

  function applyRoll(d) {
    if (!S) return;
    S.busy = false;
    S.dice = d;
    S.remaining = C.expand(d);
    S.sel = null;
    S.legal = C.legalMoves(S.state, S.remaining);
    popStack(el.dice);
    if (!S.legal.length) {
      msg("تاس " + fa(d[0]) + " و " + fa(d[1]) + " — حرکتی نیست، نوبت رد می‌شود.");
      render();
      later(endTurn, 950);
      return;
    }
    render();
  }

  /* ---------- حرکت ---------- */
  function findMove(from, to) {
    for (var i = 0; i < S.legal.length; i++) {
      var m = S.legal[i];
      if (m.from === from && m.to === to) return m;
    }
    return null;
  }
  function movesFrom(from) {
    var out = [];
    for (var i = 0; i < S.legal.length; i++) if (S.legal[i].from === from) out.push(S.legal[i]);
    return out;
  }
  function dropOne(arr, v) {
    var out = arr.slice();
    for (var i = 0; i < out.length; i++) {
      if (out[i] === v) { out.splice(i, 1); break; }
    }
    return out;
  }

  function play(mv) {
    if (!S || S.busy || S.over) return;
    historyPush();
    var player = S.state.turn;
    S.busy = true;
    sfx("pick");
    flyPiece(mv, player, function () {
      S.busy = false;
      commitMove(mv);
      if (mv.to) popStack(nodeOf("pt", mv.to, player));
      if (mv.hit) bumpBox(nodeOf("bar", 0, 1 - player));
      else if (mv.to === 0) bumpBox(nodeOf("tray", 0, player));
    });
  }

  function commitMove(mv) {
    S.state = C.apply(S.state, mv);
    S.remaining = dropOne(S.remaining, mv.die);
    S.sel = null;
    sfx("place", !!mv.hit);
    if (mv.hit) sfx("capture");

    var res = C.result(S.state);
    if (res) { render(); finish(res); return; }

    S.legal = S.remaining.length ? C.legalMoves(S.state, S.remaining) : [];
    if (!S.remaining.length) {
      msg("");
      render();
      later(endTurn, 380);
      return;
    }
    if (!S.legal.length) {
      msg("ادامهٔ تاس ممکن نیست.");
      render();
      later(endTurn, 800);
      return;
    }
    msg(mv.to === 0 ? "مهره بیرون رفت." : "");
    render();
  }

  function endTurn() {
    if (!S || S.over) return;
    S.remaining = [];
    S.dice = [];
    S.sel = null;
    S.legal = [];
    S.history = [];
    S.state = C.endTurn(S.state);
    render();
    if (S.mode === "cpu" && S.state.turn === 1) later(cpuTurn, 450);
  }

  /* ---------- کامپیوتر ---------- */
  function cpuTurn() {
    if (!S || S.over) return;
    S.busy = true;
    S.sel = null;
    S.dice = [];
    S.remaining = [];
    S.legal = [];
    shakeDice();
    sfx("shake");
    render();
    later(cpuRoll, reduceMotion ? 0 : 640);
  }

  function cpuRoll() {
    if (!S || S.over) return;
    var d = C.rollDice();
    dropDice(d);
    S.dice = d;
    S.remaining = C.expand(d);
    S.sel = null;
    S.legal = [];
    popStack(el.dice);
    render();

    var pick = C.best(S.state, S.remaining, 1);
    var moves = pick.moves.slice();
    var k = 0;

    if (!moves.length) {
      S.busy = false;
      msg("کامپیوتر حرکتی نداشت.");
      render();
      later(endTurn, 850);
      return;
    }

    (function step() {
      if (!S || S.over) return;
      if (k >= moves.length) {
        S.busy = false;
        render();
        later(endTurn, 340);
        return;
      }
      var mv = moves[k++];
      var me = S.state.turn;
      flyPiece(mv, me, function () {
        S.state = C.apply(S.state, mv);
        S.remaining = dropOne(S.remaining, mv.die);
        sfx("place", !!mv.hit);
        if (mv.hit) sfx("capture");

        var res = C.result(S.state);
        if (res) { S.busy = false; render(); finish(res); return; }

        render();
        if (mv.to) popStack(nodeOf("pt", mv.to, me));
        else bumpBox(nodeOf("tray", 0, me));
        later(step, 340);
      });
    })();
  }

  /* ---------- برگشت ---------- */
  function undo() {
    if (!S || S.busy || S.over || !S.history.length || !isHuman()) return;
    var h = S.history.pop();
    S.state = h.state;
    S.dice = h.dice;
    S.remaining = h.remaining;
    S.sel = null;
    S.legal = S.remaining.length ? C.legalMoves(S.state, S.remaining) : [];
    render();
    msg("حرکت برگشت خورد.");
  }

  /* ---------- پایان ---------- */
  function finish(res) {
    S.over = true;
    S.busy = false;
    S.legal = [];
    clearTimers();

    var w = res.winner;
    var kindText = res.kind === 3 ? "مارس سیاه — ۳ برابر" : res.kind === 2 ? "مارس — ۲ برابر" : "برد ساده — ۱ برابر";
    var title;
    if (S.mode === "cpu") title = w === 0 ? "بردی! 🎉" : "کامپیوتر برد";
    else title = (w === 0 ? "سفید" : "سیاه") + " برد! 🎉";

    if (el.overTitle) el.overTitle.textContent = title;
    if (el.overText) el.overText.textContent = kindText;
    if (el.over) el.over.hidden = false;
    render();
    sfx("bounce", 0.16);
    later(function () { sfx("thud", 0.08); }, 260);
    anim(el.over, [
      { opacity: 0, transform: "scale(0.92)" },
      { opacity: 1, transform: "scale(1)" }
    ], { duration: 260, easing: "ease-out" });
  }
  function hideOver() {
    if (el.over) el.over.hidden = true;
  }

  function close() {
    clearTimers();
    if (typeof window.gotoPage === "function") window.gotoPage("register");
  }

  /* ---------- رسم ---------- */
  function manEl(player) {
    var d = document.createElement("span");
    d.className = "nb-man p" + player;
    return d;
  }

  function renderPoint(i, targets, hits, movable) {
    var node = el.field.querySelector('[data-pt="' + i + '"]');
    if (!node) return;
    var b = S.state.pts[i];
    var stack = node.querySelector(".nb-stack");
    var shown = b ? Math.min(b.n, 5) : 0;
    var key = b ? b.o + ":" + b.n : "";
    if (node.__k !== key) {
      node.__k = key;
      stack.innerHTML = "";
      for (var k = 0; k < shown; k++) stack.appendChild(manEl(b.o));
    }
    var cnt = node.querySelector(".nb-count");
    if (b && b.n > 5) {
      if (!cnt) {
        cnt = document.createElement("span");
        cnt.className = "nb-count";
        node.appendChild(cnt);
      }
      cnt.textContent = fa(b.n);
    } else if (cnt) {
      cnt.parentNode.removeChild(cnt);
    }
    var sel = !!(S.sel && S.sel.from === i);
    node.classList.toggle("is-sel", sel);
    node.classList.toggle("is-target", !!targets[i]);
    node.classList.toggle("is-movable", !sel && !!movable[i]);
    node.setAttribute("aria-label", "خانهٔ " + fa(i) + (b ? "، " + fa(b.n) + " مهره" : "، خالی"));
  }

  function renderBar(targets, movable) {
    if (!el.bar) return;
    [1, 0].forEach(function (p) {
      var box = el.bar.querySelector('[data-side="' + p + '"]');
      if (!box) return;
      var stack = box.querySelector(".nb-stack");
      var n = S.state.bar[p];
      if (box.__n !== n) {
        box.__n = n;
        stack.innerHTML = "";
        for (var k = 0; k < Math.min(n, 5); k++) stack.appendChild(manEl(p));
      }
      var cnt = box.querySelector(".nb-count");
      if (n > 5) {
        if (!cnt) {
          cnt = document.createElement("span");
          cnt.className = "nb-count";
          box.appendChild(cnt);
        }
        cnt.textContent = fa(n);
      } else if (cnt) cnt.parentNode.removeChild(cnt);

      var isTurn = S.state.turn === p;
      box.classList.toggle("is-sel", !!(S.sel && S.sel.from === 0 && isTurn));
      box.classList.toggle("is-target", !!(targets[0] && isTurn && n > 0));
      box.classList.toggle("is-movable", !!(movable[0] && isTurn && n > 0));
    });
  }

  function renderTray(targets) {
    if (!el.tray) return;
    [1, 0].forEach(function (p) {
      var box = el.tray.querySelector('[data-side="' + p + '"]');
      if (!box) return;
      var n = S.state.off[p];
      var key = n + ":" + S.state.turn;
      if (box.__k !== key) {
        box.__k = key;
        box.innerHTML = "";
        var show = Math.min(n, 4);
        for (var k = 0; k < show; k++) box.appendChild(manEl(p));
        if (n) {
          var c = document.createElement("span");
          c.className = "nb-tray-count";
          c.textContent = fa(n);
          box.appendChild(c);
        }
      }
      box.classList.toggle("is-target", !!(targets[0] && S.state.turn === p));
    });
  }

  function dieEl(v, used) {
    var d = document.createElement("div");
    d.className = "nb-die" + (used ? " is-used" : "");
    d.setAttribute("aria-label", "تاس " + fa(v));
    var spots = PIPS[v] || [];
    for (var i = 0; i < 9; i++) {
      var s = document.createElement("i");
      if (spots.indexOf(i) >= 0) s.className = "on";
      d.appendChild(s);
    }
    return d;
  }

  function dieUsedCount(v) {
    var a = 0, b = 0;
    S.dice.forEach(function (x) { if (x === v) a++; });
    S.remaining.forEach(function (x) { if (x === v) b++; });
    return a - b;
  }

  function renderDice() {
    if (!el.dice) return;
    el.dice.innerHTML = "";
    if (!S.dice.length) {
      var e1 = document.createElement("div");
      e1.className = "nb-die is-empty";
      el.dice.appendChild(e1);
      el.dice.appendChild(e1.cloneNode(true));
      return;
    }
    if (S.dice[0] === S.dice[1]) {
      el.dice.appendChild(dieEl(S.dice[0], false));
      var x = document.createElement("span");
      x.className = "nb-x";
      x.textContent = "×" + fa(S.remaining.length || 0);
      el.dice.appendChild(x);
      return;
    }
    var seen = {};
    S.dice.forEach(function (v) {
      var used = dieUsedCount(v);
      seen[v] = (seen[v] || 0) + 1;
      el.dice.appendChild(dieEl(v, seen[v] <= used));
    });
  }

  function render() {
    if (!S) return;
    var targets = {}, hits = {}, movable = {};
    var selFrom = S.sel ? S.sel.from : null;
    var i;
    for (i = 0; i < S.legal.length; i++) {
      var m = S.legal[i];
      movable[m.from] = true;
      if (selFrom !== null && m.from === selFrom) {
        targets[m.to] = true;
        if (m.hit) hits[m.to] = true;
      }
    }
    for (i = 1; i <= 24; i++) renderPoint(i, targets, hits, movable);
    renderBar(targets, movable);
    renderTray(targets);
    renderDice();

    if (el.turn) {
      var t;
      if (S.over) t = "پایان بازی";
      else if (S.busy || (S.mode === "cpu" && S.state.turn === 1)) t = S.mode === "cpu" ? "کامپیوتر…" : "تاس…";
      else if (S.mode === "hotseat") t = "نوبت " + (S.state.turn === 0 ? "سفید" : "سیاه");
      else t = "نوبت تو";
      el.turn.textContent = t;
    }
    if (el.meta) {
      el.meta.textContent = "سفید " + fa(C.pipCount(S.state, 0)) + " · سیاه " + fa(C.pipCount(S.state, 1));
    }
    if (el.roll) el.roll.disabled = !canPlay() || !!S.remaining.length;
    if (el.undo) el.undo.disabled = !!S.busy || S.over || !S.history.length || !isHuman();
    if (el.modes) {
      el.modes.querySelectorAll("button").forEach(function (b) {
        b.classList.toggle("is-on", b.getAttribute("data-mode") === S.mode);
      });
    }
    if (el.rules) {
      el.rules.querySelectorAll("button").forEach(function (b) {
        b.classList.toggle("is-on", b.getAttribute("data-rules") === S.rules);
      });
    }
  }

  /* ---------- لمس ---------- */
  function onPoint() {
    if (!canPlay()) return;
    var pt = +this.getAttribute("data-pt");
    if (!S.remaining.length) { msg("اول تاس بریز."); return; }
    if (S.state.bar[S.state.turn] > 0 && !(S.sel && S.sel.from === 0)) { msg("اول مهرهٔ روی بار را وارد کن."); return; }

    if (S.sel) {
      var mv = findMove(S.sel.from, pt);
      if (mv) { play(mv); return; }
      if (S.sel.from === pt) { S.sel = null; render(); return; }
    }
    if (movesFrom(pt).length) {
      S.sel = { from: pt };
      msg("");
      render();
    } else {
      msg("این مهره راهی ندارد.");
    }
  }

  function onBar() {
    if (!canPlay()) return;
    if (!S.remaining.length) { msg("اول تاس بریز."); return; }
    var p = S.state.turn;
    if (S.state.bar[p] > 0 && movesFrom(0).length) {
      S.sel = { from: 0 };
      msg("");
      render();
    } else if (S.state.bar[p] > 0) {
      msg("مهرهٔ روی بار راهی ندارد.");
    }
  }

  function onTray() {
    if (!canPlay()) return;
    var side = +this.getAttribute("data-side");
    if (!S.sel || S.state.turn !== side) return;
    var mv = findMove(S.sel.from, 0);
    if (mv) play(mv);
    else msg("این مهره را نمی‌شود بیرون برد.");
  }

  /* ---------- اندازه ---------- */
  function fit() {
    if (!el.arena || !el.board) return;
    var W = el.arena.clientWidth;
    var H = el.arena.clientHeight;
    if (!W || !H) return;
    var ratio = 1.5;
    var w = Math.min(W, H * ratio);
    var h = w / ratio;
    if (h > H) { h = H; w = h * ratio; }
    el.board.style.width = Math.round(w) + "px";
    el.board.style.height = Math.round(h) + "px";
  }

  /* ---------- ورود/خروج از صفحه ---------- */
  function onShow() {
    if (!build()) return;
    if (!S) newGame();
    else render();
    fit();
    setTimeout(fit, 60);
  }

  function enterPlay() {
    onShow();
    setTimeout(fit, 120);
  }

  function leavePlay() {
    clearTimers();
    if (S) { S.busy = false; S.sel = null; }
  }

  window.Narde = { onShow: onShow, enterPlay: enterPlay, leavePlay: leavePlay };

  function init() {
    if (!build()) return;
    if (el.page.classList.contains("active")) enterPlay();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
