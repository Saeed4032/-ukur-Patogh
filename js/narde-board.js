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
    if (el.page && !el.page.classList.contains("active")) return;
    try { s[name](arg); } catch (e) {}
  }

  function anim(node, frames, opts) {
    if (!node || reduceMotion || typeof node.animate !== "function") return null;
    try { return node.animate(frames, opts); } catch (e) { return null; }
  }

  /* ---------- مختصات تخته ----------
     واحد همه‌جا یک‌صدم ارتفاع تخته است (تخته ۱۷۰×۱۰۰). چون صفحه در حالت عمودی
     با CSS می‌چرخد، هیچ جایی از getBoundingClientRect استفاده نمی‌کنیم. */
  var U = 3;
  var MAN = 9;
  var G = geo();

  function place(kind, index, player, i) {
    var top = kind === "pt" ? G[index].top : player === 1;
    var x = kind === "pt" ? G[index].left + 5.925 : kind === "bar" ? 78.7 : 160.9;
    var y = kind === "tray" ? 5.4 + 2.95 * i : 8.5 + MAN * i;
    return { x: x, y: top ? y : 100 - y };
  }

  /* هر مهره رگهٔ چوب خودش را نگه می‌دارد، حتی وقتی جابه‌جا می‌شود */
  var skins = {};
  function skinsOf(key, n) {
    var a = skins[key] || (skins[key] = []);
    while (a.length < n) a.push((key.length * 5 + a.length * 7 + (parseInt(key.slice(1), 10) || 0)) % 3);
    a.length = n;
    return a;
  }

  function manEl(player, skin) {
    var d = document.createElement("span");
    d.className = "nb-man p" + player + (skin ? " v" + skin : "");
    return d;
  }

  function paintStack(stack, key, owner, n) {
    var a = skinsOf(key, n);
    var shown = Math.min(n, 5);
    var sig = owner + ":" + n + ":" + a.join("");
    if (stack.__k === sig) return;
    stack.__k = sig;
    stack.innerHTML = "";
    for (var k = 0; k < shown; k++) {
      var m = manEl(owner, k === shown - 1 ? a[n - 1] : a[k]);
      m.style.setProperty("--i", k);
      if (n > 5 && k === shown - 1) {
        var b = document.createElement("b");
        b.textContent = fa(n);
        m.appendChild(b);
      }
      stack.appendChild(m);
    }
  }

  function stackOf(from, player) {
    var node = from === 0
      ? el.bar.querySelector('[data-side="' + player + '"]')
      : el.field.querySelector('[data-pt="' + from + '"]');
    return node && node.querySelector(".nb-stack");
  }

  /* مهره بلند می‌شود، در هوا قوس می‌زند و می‌نشیند؛ سایه‌اش روی تخته جدا می‌ماند */
  function glide(player, skin, a, b, opts, done) {
    var u = U;
    var man = manEl(player, skin);
    man.className += " is-fly" + (opts.hit ? " is-hit" : "");
    var sh = document.createElement("i");
    sh.className = "nb-fly-sh";
    el.board.appendChild(sh);
    el.board.appendChild(man);

    var dist = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
    var ms = Math.round(Math.min(640, 300 + dist * 3.2));
    var high = Math.min(1, 0.55 + dist / 160);
    var fm = [], fs = [], steps = 16;
    for (var k = 0; k <= steps; k++) {
      var t = k / steps;
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      var lift = Math.pow(Math.sin(Math.PI * t), 0.8) * high;
      var x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
      var sc = 1 + 0.2 * lift;
      var flat = opts.tray && t > 0.7 ? 1 - 0.69 * (t - 0.7) / 0.3 : 1;
      fm.push({ transform: "translate(" + ((x - 4.5) * u).toFixed(2) + "px," + ((y - 4.5 - 4 * lift) * u).toFixed(2) + "px) scale(" + sc.toFixed(3) + "," + (sc * flat).toFixed(3) + ")" });
      fs.push({
        transform: "translate(" + ((x - 4.5 + 4 * lift) * u).toFixed(2) + "px," + ((y - 4.5 + 5 * lift) * u).toFixed(2) + "px) scale(" + (1 + 0.1 * lift).toFixed(3) + ")",
        opacity: Math.min(1, lift * 4) * (0.62 - 0.2 * lift)
      });
    }
    man.style.transform = fm[steps].transform;
    var run = anim(man, fm, { duration: ms });
    anim(sh, fs, { duration: ms, fill: "forwards" });

    var ended = false;
    function end() {
      if (ended) return;
      ended = true;
      if (done) done();
      if (man.parentNode) man.parentNode.removeChild(man);
      if (sh.parentNode) sh.parentNode.removeChild(sh);
    }
    if (run) run.onfinish = end;
    setTimeout(end, ms + 160);
  }

  /* یک حرکت کامل: برداشتن، نشاندن، و اگر مهره خورد رفتنش روی لولا */
  function flyPiece(mv, player, done) {
    var game = S;
    var st = S.state;
    var fromKey = mv.from === 0 ? "b" + player : "p" + mv.from;
    var toKey = mv.to === 0 ? "t" + player : "p" + mv.to;
    var foe = 1 - player;
    var nFrom = mv.from === 0 ? st.bar[player] : st.pts[mv.from].n;
    var skin = skinsOf(fromKey, nFrom)[nFrom - 1];
    var dest = mv.to ? st.pts[mv.to] : null;
    var nTo = mv.to === 0 ? st.off[player] : dest && dest.o === player ? dest.n : 0;
    var hitSkin = mv.hit ? skinsOf(toKey, 1)[0] : 0;
    var nBar = st.bar[foe];

    var a = place(mv.from === 0 ? "bar" : "pt", mv.from, player, Math.min(nFrom, 5) - 1);
    var b = place(mv.to === 0 ? "tray" : "pt", mv.to, player, mv.to === 0 ? nTo : Math.min(nTo, 4));

    function land() {
      if (S !== game) return;
      if (mv.to) {
        skins[toKey] = (mv.hit ? [] : skinsOf(toKey, nTo).slice()).concat(skin);
      }
      if (mv.hit) skins["b" + foe] = skinsOf("b" + foe, nBar).slice().concat(hitSkin);
      done();
    }

    if (reduceMotion) { land(); return; }

    paintStack(stackOf(mv.from, player), fromKey, player, nFrom - 1);
    glide(player, skin, a, b, { tray: mv.to === 0 }, function () {
      land();
      if (S !== game || !mv.hit) return;
      var top = stackOf(0, foe).lastChild;
      if (top) top.classList.add("is-gone");
      glide(foe, hitSkin, place("pt", mv.to, foe, 0), place("bar", 0, foe, Math.min(nBar, 4)), { hit: true }, function () {
        if (top) top.classList.remove("is-gone");
        if (S === game) sfx("place", false);
      });
    });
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
    var W = 11.85, L = 3.6, R = 82.7;
    var i;
    for (i = 13; i <= 18; i++) out[i] = { left: L + (i - 13) * W, top: true };
    for (i = 7; i <= 12; i++) out[i] = { left: L + (12 - i) * W, top: false };
    for (i = 19; i <= 24; i++) out[i] = { left: R + (i - 19) * W, top: true };
    for (i = 1; i <= 6; i++) out[i] = { left: R + (6 - i) * W, top: false };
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

    var i, p;
    for (i = 1; i <= 24; i++) {
      p = document.createElement("button");
      p.type = "button";
      p.className = "nb-pt " + (G[i].top ? "is-top" : "is-bot") + (i % 2 ? " tone-a" : " tone-b");
      p.setAttribute("data-pt", String(i));
      p.style.left = "calc(var(--u) * " + G[i].left.toFixed(2) + ")";
      p.innerHTML =
        '<span class="nb-stack" aria-hidden="true"></span>';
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
    skins = {};
    clearDice();
    el.board.querySelectorAll(".is-fly, .nb-fly-sh").forEach(function (n) { n.parentNode.removeChild(n); });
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
    msg(mode === "cpu" ? "بازی تازه، تو سفیدی. تاس بریز." : "بازی دونفره، سفید شروع می‌کند.");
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
    clearTimeout(el.__msgT);
    if (text) el.__msgT = setTimeout(function () { el.msg.classList.remove("is-on"); }, 2200);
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
  /* کدام چرخش، وجه v را رو به بالا می‌آورد (روبه‌روها همیشه ۷ می‌شوند) */
  var FACE = {
    1: "", 6: "rotateY(180deg)",
    2: "rotateX(-90deg)", 5: "rotateX(90deg)",
    3: "rotateY(-90deg)", 4: "rotateY(90deg)"
  };
  var SHOW = {
    1: "", 6: "rotateY(-180deg)",
    2: "rotateX(90deg)", 5: "rotateX(-90deg)",
    3: "rotateY(90deg)", 4: "rotateY(-90deg)"
  };
  var cubes = [];

  function clearDice() {
    cubes.forEach(function (c) {
      [c.node, c.sh].forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    });
    cubes = [];
  }

  /* مثل برداشتن تاس‌ها از روی تخته */
  function liftDice() {
    cubes.forEach(function (c) {
      [c.node, c.sh].forEach(function (n) {
        var run = anim(n, [{ opacity: getComputedStyle(n).opacity }, { opacity: 0 }], { duration: 220, fill: "forwards" });
        function off() { if (n.parentNode) n.parentNode.removeChild(n); }
        if (run) { run.onfinish = off; setTimeout(off, 320); } else off();
      });
    });
    cubes = [];
  }

  /* بازترین جای تخته را پیدا می‌کند تا تاس روی مهره‌ها ننشیند */
  function restSpots() {
    function gap(x) {
      var a = 5, b = 95;
      for (var i = 1; i <= 24; i++) {
        var p = S.state.pts[i];
        if (!p || Math.abs(G[i].left + 5.925 - x) > 10.5) continue;
        var h = 4 + MAN * Math.min(p.n, 5);
        if (G[i].top) a = Math.max(a, h); else b = Math.min(b, 100 - h);
      }
      return { x: x, lo: a, hi: b, room: b - a };
    }
    var all = [], x;
    for (x = 11; x <= 68; x += 2) all.push(gap(x));
    for (x = 90; x <= 147; x += 2) all.push(gap(x));
    var best = null;
    for (var i = 0; i < all.length; i++) {
      for (var j = i + 1; j < all.length; j++) {
        var d = all[j].x - all[i].x;
        if (d < 14 || d > 26 || (all[i].x < 78 && all[j].x > 78)) continue;
        var v = Math.min(24, all[i].room) + Math.min(24, all[j].room) + Math.random() * 9 - Math.abs(50 - (all[i].lo + all[i].hi) / 2) * 0.15;
        if (!best || v > best.v) best = { v: v, p: [all[i], all[j]] };
      }
    }
    return best.p.map(function (g) {
      var slack = Math.max(0, Math.min(9, (g.room - 13) / 2));
      return { x: g.x, y: (g.lo + g.hi) / 2 + (Math.random() * 2 - 1) * slack };
    });
  }

  var THROW = 1150;

  /* پرتاب واقعی: از سمت بازیکن می‌آیند، می‌غلتند، سه بار می‌پرند و می‌ایستند */
  function throwDice(vals, player) {
    clearDice();
    var u = U;
    var rest = restSpots();
    [0, 1].forEach(function (k) {
      var node = document.createElement("div");
      node.className = "nb-cube";
      var inner = document.createElement("div");
      inner.className = "nb-cube-in";
      for (var f = 1; f <= 6; f++) {
        var face = document.createElement("i");
        face.className = "nb-face";
        face.style.backgroundPosition = (f - 1) * 20 + "% 0";
        face.style.transform = FACE[f] + " translateZ(calc(var(--u) * 4.1))";
        inner.appendChild(face);
      }
      node.appendChild(inner);
      var sh = document.createElement("div");
      sh.className = "nb-cube-sh";

      var p = rest[k];
      var turn = Math.random() * 70 - 35;
      var calc = function (x, y) { return "translate(calc(var(--u) * " + x.toFixed(2) + "),calc(var(--u) * " + y.toFixed(2) + "))"; };
      node.style.transform = calc(p.x, p.y);
      inner.style.transform = "rotateZ(" + turn.toFixed(1) + "deg) " + SHOW[vals[k]];
      sh.style.transform = calc(p.x + 0.9, p.y + 1.2) + " rotate(" + turn.toFixed(1) + "deg)";
      el.board.appendChild(sh);
      el.board.appendChild(node);
      cubes.push({ node: node, sh: sh, val: vals[k] });
      if (reduceMotion) return;

      var sx = p.x + (p.x > 78 ? 1 : -1) * (24 + k * 12);
      var sy = player === 1 ? -22 : 122;
      var spinX = (player === 1 ? -1 : 1) * (720 + Math.random() * 200);
      var spinY = (p.x > sx ? 1 : -1) * (360 + Math.random() * 260);
      var spinZ = Math.random() * 160 - 80;
      var fm = [], fi = [], fs = [], steps = 36;
      var cut = [0, 0.4, 0.68, 0.86, 1], tall = [0, 11, 5, 1.6];
      for (var q = 0; q <= steps; q++) {
        var t = q / steps;
        var e = 1 - Math.pow(1 - t, 2.3);
        var h;
        if (t < cut[1]) h = 26 * (1 - Math.pow(t / cut[1], 2));
        else {
          var s = t < cut[2] ? 1 : t < cut[3] ? 2 : 3;
          var w = Math.min(1, (t - cut[s]) / (cut[s + 1] - cut[s]));
          h = tall[s] * 4 * w * (1 - w);
        }
        var x = sx + (p.x - sx) * e, y = sy + (p.y - sy) * e;
        var left = Math.pow(Math.max(0, 1 - t / 0.94), 1.7);
        fm.push({ transform: "translate(" + (x * u).toFixed(2) + "px," + ((y - h * 0.35) * u).toFixed(2) + "px) scale(" + (1 + h * 0.016).toFixed(3) + ")" });
        fi.push({ transform: "rotateZ(" + (turn + spinZ * left).toFixed(1) + "deg) rotateX(" + (spinX * left).toFixed(1) + "deg) rotateY(" + (spinY * left).toFixed(1) + "deg) " + SHOW[vals[k]] });
        fs.push({
          transform: "translate(" + ((x + 0.9 + h * 0.5) * u).toFixed(2) + "px," + ((y + 1.2 + h * 0.6) * u).toFixed(2) + "px) rotate(" + (turn + spinZ * left).toFixed(1) + "deg) scale(" + (1 + h * 0.012).toFixed(3) + ")",
          opacity: Math.max(0.25, 1 - h * 0.05)
        });
      }
      var ms = THROW - 110 + k * 90;
      anim(node, fm, { duration: ms });
      anim(inner, fi, { duration: ms });
      anim(sh, fs, { duration: ms });
      later(function () { sfx(k ? "clack" : "bounce", 0.14); }, ms * cut[1]);
      later(function () { sfx(k ? "bounce" : "clack", 0.09); }, ms * cut[2]);
      if (k) later(function () { sfx("thud", 0.06); }, ms * cut[3]);
    });
  }

  function markDice() {
    if (cubes.length < 2) return;
    var used = [false, false];
    if (cubes[0].val === cubes[1].val) {
      used = [S.remaining.length <= 2, S.remaining.length === 0];
    } else {
      cubes.forEach(function (c, k) { used[k] = S.remaining.indexOf(c.val) < 0; });
    }
    cubes.forEach(function (c, k) { c.node.classList.toggle("is-used", S.dice.length > 0 && used[k]); });
  }

  function roll() {
    if (!canPlay() || S.remaining.length || S.dice.length) return;
    var d = C.rollDice();
    S.busy = true;
    S.sel = null;
    S.legal = [];
    msg("");
    sfx("shake");
    throwDice(d, S.state.turn);
    render();
    later(function () { applyRoll(d); }, reduceMotion ? 0 : THROW);
  }

  /* مهره‌ای که روی لولاست باید اول وارد شود، پس خودش انتخاب می‌شود */
  function autoBar() {
    if (S.state.bar[S.state.turn] > 0 && movesFrom(0).length) S.sel = { from: 0 };
  }

  function applyRoll(d) {
    if (!S) return;
    S.busy = false;
    S.dice = d;
    S.remaining = C.expand(d);
    S.sel = null;
    S.legal = C.legalMoves(S.state, S.remaining);
    if (!S.legal.length) {
      msg("تاس " + fa(d[0]) + " و " + fa(d[1]) + "، حرکتی نیست و نوبت رد می‌شود.");
      render();
      later(endTurn, 1700);
      return;
    }
    autoBar();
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
    S.sel = null;
    sfx("pick");
    render();
    flyPiece(mv, player, function () {
      S.busy = false;
      commitMove(mv);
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
      later(endTurn, 900);
      return;
    }
    if (!S.legal.length) {
      msg("ادامهٔ تاس ممکن نیست.");
      render();
      later(endTurn, 1300);
      return;
    }
    msg("");
    autoBar();
    render();
  }

  function endTurn() {
    if (!S || S.over) return;
    S.remaining = [];
    S.dice = [];
    S.sel = null;
    S.legal = [];
    S.history = [];
    liftDice();
    S.state = C.endTurn(S.state);
    render();
    if (S.mode === "cpu" && S.state.turn === 1) later(cpuTurn, 450);
  }

  /* ---------- کامپیوتر ---------- */
  function cpuTurn() {
    if (!S || S.over) return;
    var d = C.rollDice();
    S.busy = true;
    S.sel = null;
    S.legal = [];
    sfx("shake");
    throwDice(d, 1);
    render();
    later(function () { cpuRoll(d); }, reduceMotion ? 0 : THROW + 350);
  }

  function cpuRoll(d) {
    if (!S || S.over) return;
    S.dice = d;
    S.remaining = C.expand(d);
    render();

    var pick = C.best(S.state, S.remaining, 1);
    var moves = pick.moves.slice();
    var k = 0;

    if (!moves.length) {
      S.busy = false;
      msg("کامپیوتر حرکتی نداشت.");
      render();
      later(endTurn, 1500);
      return;
    }

    (function step() {
      if (!S || S.over) return;
      if (k >= moves.length) {
        S.busy = false;
        render();
        later(endTurn, 700);
        return;
      }
      var mv = moves[k++];
      var me = S.state.turn;
      sfx("pick");
      flyPiece(mv, me, function () {
        S.state = C.apply(S.state, mv);
        S.remaining = dropOne(S.remaining, mv.die);
        sfx("place", !!mv.hit);
        if (mv.hit) sfx("capture");

        var res = C.result(S.state);
        if (res) { S.busy = false; render(); finish(res); return; }

        render();
        later(step, mv.hit ? 900 : 420);
      });
    })();
  }

  /* ---------- برگشت ---------- */
  function undo() {
    if (!S || S.busy || S.over || !S.history.length || !isHuman()) return;
    clearTimers();
    var h = S.history.pop();
    S.state = h.state;
    S.dice = h.dice;
    S.remaining = h.remaining;
    S.sel = null;
    S.legal = S.remaining.length ? C.legalMoves(S.state, S.remaining) : [];
    autoBar();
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
    var kindText = res.kind === 3 ? "مارس سیاه، ۳ برابر" : res.kind === 2 ? "مارس، ۲ برابر" : "برد ساده، ۱ برابر";
    var title;
    if (S.mode === "cpu") title = w === 0 ? "بردی! 🎉" : "کامپیوتر برد";
    else title = (w === 0 ? "سفید" : "سیاه") + " برد! 🎉";

    if (el.overTitle) el.overTitle.textContent = title;
    if (el.overText) el.overText.textContent = kindText;
    render();
    later(function () { if (el.over) el.over.hidden = false; showOver(); }, 700);
  }
  function showOver() {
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
    if (typeof window.gotoPage === "function") window.gotoPage("register");
  }

  /* ---------- رسم ---------- */
  function renderPoint(i, targets, hits, movable) {
    var node = el.field.querySelector('[data-pt="' + i + '"]');
    if (!node) return;
    var b = S.state.pts[i];
    paintStack(node.querySelector(".nb-stack"), "p" + i, b ? b.o : 0, b ? b.n : 0);
    node.style.setProperty("--n", hits[i] || !b ? 0 : Math.min(b.n, 4));
    var sel = !!(S.sel && S.sel.from === i);
    node.classList.toggle("is-sel", sel);
    node.classList.toggle("is-target", !!targets[i]);
    node.classList.toggle("is-movable", !S.sel && !!movable[i]);
    node.setAttribute("aria-label", "خانهٔ " + fa(i) + (b ? "، " + fa(b.n) + " مهرهٔ " + (b.o ? "سیاه" : "سفید") : "، خالی") + (targets[i] ? "، مقصد مجاز" : ""));
  }

  function renderBar(movable) {
    if (!el.bar) return;
    [1, 0].forEach(function (p) {
      var box = el.bar.querySelector('[data-side="' + p + '"]');
      if (!box) return;
      var n = S.state.bar[p];
      paintStack(box.querySelector(".nb-stack"), "b" + p, p, n);
      var mine = S.state.turn === p && n > 0;
      box.classList.toggle("is-sel", !!(S.sel && S.sel.from === 0 && mine));
      box.classList.toggle("is-movable", !!(!S.sel && movable[0] && mine));
      box.style.pointerEvents = n ? "" : "none";
    });
  }

  function renderTray(targets) {
    if (!el.tray) return;
    [1, 0].forEach(function (p) {
      var box = el.tray.querySelector('[data-side="' + p + '"]');
      if (!box) return;
      var n = S.state.off[p];
      if (box.__k !== n) {
        box.__k = n;
        box.innerHTML = "";
        for (var k = 0; k < n; k++) {
          var m = document.createElement("span");
          m.className = "nb-off p" + p;
          m.style.setProperty("--i", k);
          box.appendChild(m);
        }
      }
      box.classList.toggle("is-target", !!(targets[0] && S.state.turn === p));
    });
  }

  function dieEl(v, used) {
    var d = document.createElement("div");
    d.className = "nb-die" + (used ? " is-used" : "");
    d.setAttribute("role", "img");
    d.setAttribute("aria-label", "تاس " + fa(v));
    d.style.backgroundPosition = (v - 1) * 20 + "% 0";
    return d;
  }

  function renderDice() {
    markDice();
    if (!el.dice) return;
    el.dice.innerHTML = "";
    if (!S.dice.length) return;
    if (S.dice[0] === S.dice[1]) {
      el.dice.appendChild(dieEl(S.dice[0], !S.remaining.length));
      var x = document.createElement("span");
      x.className = "nb-x";
      x.textContent = "×" + fa(S.remaining.length);
      el.dice.appendChild(x);
      return;
    }
    S.dice.forEach(function (v) {
      el.dice.appendChild(dieEl(v, S.remaining.indexOf(v) < 0));
    });
  }

  function render() {
    if (!S) return;
    var targets = {}, hits = {}, movable = {};
    var selFrom = S.sel ? S.sel.from : null;
    var i;
    if (el.app) el.app.setAttribute("data-turn", S.state.turn);
    for (i = 0; i < S.legal.length && !S.busy; i++) {
      var m = S.legal[i];
      movable[m.from] = true;
      if (selFrom !== null && m.from === selFrom) {
        targets[m.to] = true;
        if (m.hit) hits[m.to] = true;
      }
    }
    for (i = 1; i <= 24; i++) renderPoint(i, targets, hits, movable);
    renderBar(movable);
    renderTray(targets);
    renderDice();

    if (el.turn) {
      var t;
      if (S.over) t = "پایان بازی";
      else if (S.mode === "cpu" && S.state.turn === 1) t = "کامپیوتر";
      else if (S.mode === "hotseat") t = "نوبت " + (S.state.turn === 0 ? "سفید" : "سیاه");
      else t = "نوبت تو";
      el.turn.textContent = t;
    }
    if (el.meta) {
      el.meta.textContent = "سفید " + fa(C.pipCount(S.state, 0)) + " · سیاه " + fa(C.pipCount(S.state, 1));
    }
    if (el.roll) el.roll.disabled = !canPlay() || !!S.remaining.length || !!S.dice.length;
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
    if (!S.remaining.length) { if (!S.dice.length) msg("اول تاس بریز."); return; }
    if (S.state.bar[S.state.turn] > 0 && !(S.sel && S.sel.from === 0)) { msg("اول مهرهٔ وسط را وارد کن."); return; }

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
    if (!S.remaining.length) { if (!S.dice.length) msg("اول تاس بریز."); return; }
    var p = S.state.turn;
    if (S.state.bar[p] > 0 && movesFrom(0).length) {
      S.sel = { from: 0 };
      msg("");
      render();
    } else if (S.state.bar[p] > 0) {
      msg("مهرهٔ وسط راهی ندارد.");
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
    var ratio = 1.7;
    var w = Math.min(W, H * ratio);
    var h = w / ratio;
    if (h > H) { h = H; w = h * ratio; }
    U = h / 100;
    el.board.style.width = w.toFixed(2) + "px";
    el.board.style.height = h.toFixed(2) + "px";
    el.board.style.setProperty("--u", U.toFixed(4) + "px");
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

  /* نوبت نیمه‌کاره همان پشت صحنه تمام می‌شود (بی‌صدا) تا بازی گیر نکند */
  function leavePlay() {
    if (S) S.sel = null;
  }

  window.Narde = { onShow: onShow, enterPlay: enterPlay, leavePlay: leavePlay };

  function init() {
    if (!build()) return;
    if (el.page.classList.contains("active")) enterPlay();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
