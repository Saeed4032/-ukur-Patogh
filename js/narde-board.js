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
  var UX = 3; /* واحد افقی: تخته می‌تواند کمی کشیده‌تر از ۱.۷ شود */
  var MAN = 9;
  var G = geo(false);
  var flip = false;

  function place(kind, index, player, i) {
    var top = kind === "pt" ? G[index].top : (player === 1) !== flip;
    var x = kind === "pt" ? G[index].left + 5.925 : kind === "bar" ? 78.7 : 160.9;
    var y = kind === "tray" ? 5.4 + 2.95 * i : kind === "bar" ? 50 - 1.5 - MAN / 2 - MAN * i : 8.5 + MAN * i;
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
    var ms = opts.low ? Math.round(Math.min(300, 110 + dist * 3)) : Math.round(Math.min(640, 300 + dist * 3.2));
    var high = Math.min(1, 0.55 + dist / 160);
    var fm = [], fs = [], steps = 16;
    for (var k = 0; k <= steps; k++) {
      var t = k / steps;
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      var lift = opts.low ? 0.7 * (1 - t) : Math.pow(Math.sin(Math.PI * t), 0.8) * high;
      var x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
      var sc = 1 + 0.2 * lift;
      var flat = opts.tray && t > 0.7 ? 1 - 0.69 * (t - 0.7) / 0.3 : 1;
      fm.push({ transform: "translate(" + (x * UX - 4.5 * u).toFixed(2) + "px," + ((y - 4.5 - 4 * lift) * u).toFixed(2) + "px) scale(" + sc.toFixed(3) + "," + (sc * flat).toFixed(3) + ")" });
      fs.push({
        transform: "translate(" + (x * UX + (4 * lift - 4.5) * u).toFixed(2) + "px," + ((y - 4.5 + 5 * lift) * u).toFixed(2) + "px) scale(" + (1 + 0.1 * lift).toFixed(3) + ")",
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
  function flyPiece(mv, player, done, start) {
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
    glide(player, skin, start || a, b, { tray: mv.to === 0, low: !!start }, function () {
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
    var o = {};
    try { o = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
    var pl = Array.isArray(o.players) ? o.players : [];
    return {
      mode: o.mode === "cpu" ? "cpu" : "hotseat",
      rules: o.rules === "standard" ? "standard" : "iranian",
      color: o.color === "black" || o.color === "random" ? o.color : "white",
      players: [0, 1].map(function (i) { return typeof pl[i] === "string" ? pl[i] : ""; })
    };
  }
  function saveCfg() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ mode: S.mode, rules: S.rules, color: S.color || readCfg().color, players: S.mode === "hotseat" ? S.names : readCfg().players }));
    } catch (e) {}
  }

  /* ---------- چیدمان تخته ----------
     ردیف بالا: ۱۳..۱۸ (چپِ بار) و ۱۹..۲۴ (راستِ بار)
     ردیف پایین: ۱۲..۷ (چپِ بار) و ۶..۱ (راستِ بار)
     هر دو بازیکن سمت راست بیرون می‌برند. */
  function geo(f) {
    var out = {};
    var W = 11.85, L = 3.6, R = 82.7;
    var i;
    for (i = 13; i <= 18; i++) out[i] = { left: L + (i - 13) * W, top: true };
    for (i = 7; i <= 12; i++) out[i] = { left: L + (12 - i) * W, top: false };
    for (i = 19; i <= 24; i++) out[i] = { left: R + (i - 19) * W, top: true };
    for (i = 1; i <= 6; i++) out[i] = { left: R + (6 - i) * W, top: false };
    if (f) for (i = 1; i <= 24; i++) out[i].top = !out[i].top;
    return out;
  }

  /* در بازی آنلاین هر کس تخته را از سمت خودش می‌بیند: خانهٔ خودش پایین */
  function setFlip(f) {
    flip = !!f;
    G = geo(flip);
    function side(n, top) { n.classList.toggle("is-top", top); n.classList.toggle("is-bot", !top); }
    for (var i = 1; i <= 24; i++) side(el.field.querySelector('[data-pt="' + i + '"]'), G[i].top);
    [0, 1].forEach(function (p) {
      side(el.bar.querySelector('[data-side="' + p + '"]'), (p === 1) !== flip);
      side(el.tray.querySelector('[data-side="' + p + '"]'), (p === 1) !== flip);
    });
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
    el.seats = { top: $("nbSeatTop"), bot: $("nbSeatBot") };
    el.sheet = $("nbSheet");
    el.msg = $("nbMsg");
    el.over = $("nbOver");
    el.overTitle = $("nbOverTitle");
    el.overText = $("nbOverText");
    el.roll = $("nbRoll");
    el.undo = $("nbUndo");
    el.newBtn = $("nbNew");
    el.close = $("nbClose");

    var i, p;
    for (i = 1; i <= 24; i++) {
      p = document.createElement("button");
      p.type = "button";
      p.className = "nb-pt " + (G[i].top ? "is-top" : "is-bot") + (i % 2 ? " tone-a" : " tone-b");
      p.setAttribute("data-pt", String(i));
      p.style.left = "calc(var(--ux, var(--u)) * " + G[i].left.toFixed(2) + ")";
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
    if (el.roll) el.roll.addEventListener("click", function () { if (S && S.mode === "online" && S.ready) send(); else roll(); });
    if (el.undo) el.undo.addEventListener("click", undo);
    if (el.newBtn) el.newBtn.addEventListener("click", function () { openSheet(); });
    if ($("nbOverNew")) $("nbOverNew").addEventListener("click", function () {
      if (S && S.mode === "online") { rematch(); return; }
      if (S.mode === "cpu") newGame({ mode: "cpu", rules: S.rules, color: S.color });
      else newGame({ mode: S.mode, rules: S.rules, players: S.names, color: "white" });
    });
    if ($("nbOverSet")) $("nbOverSet").addEventListener("click", function () { openSheet(); });
    if (el.close) el.close.addEventListener("click", function () { close(); });

    armDrag();
    armSheet();
    if (window.NardeOnline) window.NardeOnline.on(onNet);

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
  function reset(g) {
    clearTimers();
    dropDrag();
    skins = {};
    clearDice();
    el.board.querySelectorAll(".is-fly, .nb-fly-sh").forEach(function (n) { n.parentNode.removeChild(n); });
    C = N.create(g.rules);
    S = {
      state: C.start(),
      dice: [],
      remaining: [],
      mode: g.mode,
      rules: g.rules,
      names: g.names || ["", ""],
      me: g.me || 0,
      color: g.color || "white",
      open: g.mode === "online" ? null : { d: [0, 0] },
      sel: null,
      legal: [],
      history: [],
      moves: [],
      busy: false,
      over: false,
      timers: []
    };
    setFlip(!!g.flip);
    hideOver();
  }

  function newGame(opts) {
    if (!build()) return;
    var cfg = readCfg();
    var mode = (opts && opts.mode) || cfg.mode;
    if (mode === "online") mode = "hotseat";
    var names = ((opts && opts.players) || (mode === "hotseat" ? cfg.players : ["", ""])).slice(0, 2);
    var color = (opts && opts.color) || cfg.color;
    var side = color === "black" ? 1 : color === "random" ? (Math.random() < 0.5 ? 0 : 1) : 0;
    var me = 0;
    if (mode === "cpu") {
      me = side;
      names = [];
      names[me] = myName();
      names[1 - me] = "کامپیوتر";
    } else if (side === 1) {
      names = [names[1] || "", names[0] || ""];
    }
    reset({ mode: mode, rules: (opts && opts.rules) || cfg.rules, names: names, me: me, color: color, flip: mode === "cpu" && me === 1 });
    saveCfg();
    var lot = color === "random" ? "قرعه: " : "";
    if (mode === "cpu") msg(lot + (me === 0 ? "تو سفیدی. " : "تو سیاهی. ") + "تاس شروع را بریز؛ تاس کمتر شروع می‌کند.");
    else msg("هر کدام یک تاس شروع بریزید؛ تاس کمتر شروع می‌کند.");
    render();
    fit();
  }

  function myName() {
    var o = window.NardeOnline;
    return (o && o.me && o.me.name) || "";
  }
  /* اسمی که روی صفحه می‌آید */
  function label(p) {
    if (S.names[p]) return S.names[p];
    if (S.mode === "cpu" && p === S.me) return "تو";
    return p ? "سیاه" : "سفید";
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
    if (!S) return false;
    if (S.mode === "online") return S.state.turn === S.me;
    return S.mode === "hotseat" || S.state.turn === S.me;
  }
  function canPlay() {
    return !!S && !S.over && !S.busy && isHuman();
  }

  function historyPush() {
    if (!S) return;
    S.history.push({ state: C.clone(S.state), dice: S.dice.slice(), remaining: S.remaining.slice(), moves: S.moves.slice() });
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
  var lastRest = null;
  /* slot: فقط یک تاس (تاس شروع) در جای ۰ یا ۱ می‌افتد و تاس دیگر می‌ماند */
  function throwDice(vals, player, still, slot) {
    var one = slot === 0 || slot === 1;
    if (!one || !cubes.length) clearDice();
    /* تاس‌های قبلی که هنوز در حال محو شدن‌اند، فوراً برداشته شوند تا هیچ‌وقت بیش از دو تاس دیده نشود */
    el.board.querySelectorAll(".nb-cube, .nb-cube-sh").forEach(function (n) {
      for (var i = 0; i < cubes.length; i++) if (cubes[i].node === n || cubes[i].sh === n) return;
      if (n.parentNode) n.parentNode.removeChild(n);
    });
    var u = U;
    var rest = one && cubes.length && lastRest ? lastRest : restSpots();
    lastRest = rest;
    (one ? [slot] : [0, 1]).forEach(function (k) {
      var val = one ? vals[0] : vals[k];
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
      var calc = function (x, y) { return "translate(calc(var(--ux, var(--u)) * " + x.toFixed(2) + "),calc(var(--u) * " + y.toFixed(2) + "))"; };
      node.style.transform = calc(p.x, p.y);
      inner.style.transform = "rotateZ(" + turn.toFixed(1) + "deg) " + SHOW[val];
      sh.style.transform = calc(p.x + 0.9, p.y + 1.2) + " rotate(" + turn.toFixed(1) + "deg)";
      el.board.appendChild(sh);
      el.board.appendChild(node);
      cubes.push({ node: node, sh: sh, val: val });
      if (reduceMotion || still) return;

      var sx = p.x + (p.x > 78 ? 1 : -1) * (24 + k * 12);
      var far = (player === 1) !== flip;
      var sy = far ? -22 : 122;
      var spinX = (far ? -1 : 1) * (720 + Math.random() * 200);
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
        fi.push({ transform: "rotateZ(" + (turn + spinZ * left).toFixed(1) + "deg) rotateX(" + (spinX * left).toFixed(1) + "deg) rotateY(" + (spinY * left).toFixed(1) + "deg) " + SHOW[val] });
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

  /* ---------- تاس شروع: هر طرف یک تاس؛ کمتر شروع می‌کند و با همان دو تاس بازی می‌کند ---------- */
  function openSide() {
    if (!S || !S.open || S.over || S.busy) return -1;
    if (S.mode === "hotseat") return S.open.d[0] ? (S.open.d[1] ? -1 : 1) : 0;
    return S.open.d[S.me] ? -1 : S.me;
  }
  function openRoll() {
    var p = openSide();
    if (p < 0) return;
    if (S.mode === "online") { netOpenRoll(); return; }
    var v = C.rollDice()[0];
    S.busy = true;
    msg("");
    sfx("shake");
    throwDice([v], p, false, p);
    render();
    later(function () {
      S.busy = false;
      S.open.d[p] = v;
      render();
      var other = 1 - p;
      if (!S.open.d[other] && S.mode === "cpu") { later(cpuOpen, 600); return; }
      if (S.open.d[other]) resolveOpen();
    }, reduceMotion ? 0 : THROW);
  }
  function cpuOpen() {
    if (!S || !S.open) return;
    var p = 1 - S.me, v = C.rollDice()[0];
    S.busy = true;
    sfx("shake");
    throwDice([v], p, false, p);
    render();
    later(function () { S.busy = false; S.open.d[p] = v; resolveOpen(); }, reduceMotion ? 0 : THROW);
  }
  function openTie(v) {
    S.busy = true;
    render();
    msg("هر دو " + fa(v) + " آوردید؛ دوباره تاس شروع بریزید.");
    later(function () { S.busy = false; liftDice(); S.open.d = [0, 0]; render(); settle(); }, 1700);
  }
  function openMsg(first, d) {
    var lo = Math.min(d[0], d[1]);
    var mine = S.mode !== "hotseat" && first === S.me;
    var pair = fa(d[0]) + " و " + fa(d[1]);
    msg(mine ? "تاس تو کمتر بود (" + fa(lo) + ")؛ با " + pair + " شروع کن." : label(first) + " با تاس کمتر (" + fa(lo) + ") شروع می‌کند و با " + pair + " بازی می‌کند.");
  }
  function resolveOpen() {
    var d = S.open.d.slice();
    if (d[0] === d[1]) { openTie(d[0]); return; }
    var first = d[0] < d[1] ? 0 : 1;
    S.open = null;
    S.state.turn = first;
    if (S.mode === "cpu" && first !== S.me) {
      render();
      openMsg(first, d);
      later(function () { cpuRoll(d); }, 1200);
      return;
    }
    applyRoll(d);
    if (S.legal.length) openMsg(first, d);
  }

  function roll() {
    if (S && S.open) { openRoll(); return; }
    if (!canPlay() || S.remaining.length || S.dice.length) return;
    if (S.mode === "online") { netRoll(); return; }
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
    S.noAuto = false;
    S.forced = false;
    ready();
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

  /* ---------- جمع تاس‌ها در یک حرکت ----------
     از خانهٔ انتخاب‌شده، زنجیرهٔ حرکت‌های مجاز همان مهره را دنبال می‌کنیم؛
     مقصدهایی که فقط با دو (یا چند) تاس پشت هم می‌رسند هم هدف می‌شوند. */
  function combosFrom(from) {
    var out = {}, direct = {};
    movesFrom(from).forEach(function (m) { direct[m.to] = true; });
    var queue = [{ st: S.state, rem: S.remaining, at: from, path: [], hitMid: 0 }];
    while (queue.length) {
      var q = queue.shift();
      if (!q.rem.length) continue;
      var legal = q.path.length ? C.legalMoves(q.st, q.rem) : S.legal;
      for (var i = 0; i < legal.length; i++) {
        var m = legal[i];
        if (m.from !== q.at) continue;
        var path = q.path.concat([m]);
        if (path.length >= 2 && !direct[m.to]) {
          var old = out[m.to];
          if (!old || q.hitMid < old.hitMid || (q.hitMid === old.hitMid && path.length < old.path.length)) out[m.to] = { to: m.to, hit: m.hit, path: path, hitMid: q.hitMid };
        }
        if (m.to === 0) continue;
        queue.push({ st: C.apply(q.st, m), rem: dropOne(q.rem, m.die), at: m.to, path: path, hitMid: q.hitMid + (m.hit ? 1 : 0) });
      }
    }
    return out;
  }
  function comboSig() { return S.sel ? C.key(S.state) + "/" + S.remaining.join("") + "/" + S.sel.from : ""; }
  function combos() {
    if (!S.sel || S.busy) return {};
    var k = comboSig();
    if (S.comboKey !== k) { S.comboKey = k; S.combo = combosFrom(S.sel.from); }
    return S.combo || {};
  }
  function playPath(path, start) {
    S.chain = path.slice(1);
    play(path[0], start);
  }
  /* حرکت بعدی زنجیره (جمع تاس یا حرکت اجباری) */
  function runChain() {
    if (!S.chain || !S.chain.length) { S.chain = null; return false; }
    var nx = S.chain.shift();
    var mv = findMove(nx.from, nx.to);
    if (!mv) { S.chain = null; return false; }
    S.busy = true;
    later(function () { S.busy = false; play(mv); }, 120);
    return true;
  }

  /* ---------- حرکت اجباری: وقتی فقط یک راه هست، خودش بازی می‌شود ---------- */
  function autoForced() {
    if (!S || S.over || S.busy || S.noAuto || S.chain || !S.legal.length || !isHuman() || !canPlay()) return;
    var list = C.maximal(S.state, S.remaining);
    var moves = null;
    if (list.length === 1 && list[0].moves.length) moves = list[0].moves;
    else if (S.legal.length === 1) moves = [S.legal[0]];
    if (!moves) return;
    var first = moves[0];
    if (!findMove(first.from, first.to)) return;
    S.forced = true;
    msg("حرکت اجباری؛ خودکار بازی شد.");
    S.chain = moves.slice(1);
    S.busy = true;
    later(function () { S.busy = false; play(findMove(first.from, first.to)); }, 450);
  }
  function ready() {
    autoBar();
    render();
    autoForced();
  }

  function play(mv, start) {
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
    }, start);
  }

  function commitMove(mv) {
    S.state = C.apply(S.state, mv);
    S.remaining = dropOne(S.remaining, mv.die);
    S.moves.push({ from: mv.from, to: mv.to, die: mv.die });
    S.sel = null;
    sfx("place", !!mv.hit);
    if (mv.hit) sfx("capture");

    var res = C.result(S.state);
    if (res && S.mode === "online") { S.legal = []; S.ready = true; render(); send(); return; }
    if (res) { render(); finish(res); return; }

    S.legal = S.remaining.length ? C.legalMoves(S.state, S.remaining) : [];
    if (!S.legal.length) S.chain = null;
    if (S.mode === "online" && !S.legal.length) {
      S.ready = true;
      msg(S.remaining.length ? "ادامهٔ تاس ممکن نیست. «تمام» را بزن." : "");
      render();
      return;
    }
    if (!S.remaining.length) {
      if (!S.forced) msg("");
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
    if (runChain()) { render(); return; }
    if (!S.forced) msg("");
    ready();
  }

  function endTurn() {
    if (!S || S.over) return;
    S.remaining = [];
    S.dice = [];
    S.sel = null;
    S.legal = [];
    S.history = [];
    S.moves = [];
    S.ready = false;
    S.chain = null;
    S.forced = false;
    S.noAuto = false;
    liftDice();
    S.state = C.endTurn(S.state);
    render();
    if (S.mode === "cpu" && S.state.turn !== S.me) later(cpuTurn, 450);
  }

  /* ---------- کامپیوتر ---------- */
  function cpuTurn() {
    if (!S || S.over) return;
    var d = C.rollDice();
    S.busy = true;
    S.sel = null;
    S.legal = [];
    sfx("shake");
    throwDice(d, 1 - S.me);
    render();
    later(function () { cpuRoll(d); }, reduceMotion ? 0 : THROW + 350);
  }

  function cpuRoll(d) {
    if (!S || S.over) return;
    S.dice = d;
    S.remaining = C.expand(d);
    render();

    var pick = C.best(S.state, S.remaining, 1 - S.me);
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
    S.moves = h.moves;
    S.ready = false;
    S.sel = null;
    S.chain = null;
    S.forced = false;
    S.noAuto = true;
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
    if (S.mode === "cpu") title = w === S.me ? "بردی!" : "کامپیوتر برد";
    else if (S.mode === "online") title = w === S.me ? "بردی!" : label(w) + " برد";
    else title = label(w) + " برد!";
    if (res.left) kindText = res.left === "me" ? "بازی را ترک کردی." : label(w === 0 ? 1 : 0) + " بازی را ترک کرد.";

    if (el.overTitle) el.overTitle.textContent = title;
    if (el.overText) el.overText.textContent = kindText;
    if ($("nbOverNew")) $("nbOverNew").textContent = S.mode === "online" ? "یک دست دیگر" : "دوباره";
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
    /* تاس‌ها خودشان (سه‌بعدی) روی تخته‌اند؛ اینجا فقط شمارندهٔ جفت */
    if (S.dice[0] === S.dice[1]) {
      var x = document.createElement("span");
      x.className = "nb-x";
      x.textContent = "×" + fa(S.remaining.length);
      el.dice.appendChild(x);
      return;
    }
  }

  function render() {
    if (!S) return;
    var targets = {}, hits = {}, movable = {};
    var selFrom = S.sel ? S.sel.from : null;
    var i;
        for (i = 0; i < S.legal.length && !S.busy; i++) {
      var m = S.legal[i];
      movable[m.from] = true;
      if (selFrom !== null && m.from === selFrom) {
        targets[m.to] = true;
        if (m.hit) hits[m.to] = true;
      }
    }
    if (selFrom !== null && !S.busy) {
      var cb = combos();
      for (var t in cb) { targets[+t] = true; if (cb[t].hit) hits[+t] = true; }
    }
    for (i = 1; i <= 24; i++) renderPoint(i, targets, hits, movable);
    renderBar(movable);
    renderTray(targets);
    renderDice();

    renderSeats();
    if (el.roll) {
      var send_ = S.mode === "online" && S.ready && !S.over;
      var os = S.open ? openSide() : -1;
      el.roll.disabled = send_ ? S.busy : S.open ? os < 0 : !canPlay() || !!S.remaining.length || !!S.dice.length;
      el.roll.textContent = send_ ? "تمام" :
        S.over ? "پایان بازی" :
        S.open ? (os < 0 ? (S.busy ? "تاس شروع…" : "منتظر تاس حریف") : S.mode === "hotseat" ? "تاس شروع " + label(os) : "تاس شروع") :
        !isHuman() ? "نوبت " + label(S.state.turn) : "تاس بریز";
    }
    if (el.undo) el.undo.disabled = !!S.busy || S.over || !S.history.length || !isHuman();
  }

  function esc(t) {
    var d = document.createElement("i");
    d.textContent = t;
    return d.innerHTML;
  }
  function face(name, p, size) {
    var real = name && name !== "کامپیوتر" && window.__avatarHTML;
    return real ? window.__avatarHTML(name, size) : '<span class="nb-coin p' + p + '" style="width:' + size + "px;height:" + size + 'px"></span>';
  }
  function renderSeats() {
    [0, 1].forEach(function (p) {
      var box = (p === 1) !== flip ? el.seats.top : el.seats.bot;
      if (!box) return;
      var html = face(S.names[p], p, 38) + '<span class="nb-who"><b>' + esc(label(p)) + "</b><small>" +
        '<span class="nb-coin p' + p + '"></span>' + fa(C.pipCount(S.state, p)) + " خال مانده</small></span>";
      if (box.__h !== html) { box.__h = html; box.innerHTML = html; }
      var on = !S.over && (S.open ? !S.open.d[p] : S.state.turn === p);
      box.classList.toggle("is-on", on);
      box.setAttribute("aria-label", (p ? "سیاه: " : "سفید: ") + label(p) + (on ? "، نوبت اوست" : ""));
    });
  }

  /* ---------- لمس  /* ---------- لمس ---------- */
  function onPoint() {
    if (!canPlay()) return;
    S.forced = false;
    var pt = +this.getAttribute("data-pt");
    if (!S.remaining.length) { if (!S.dice.length) msg("اول تاس بریز."); else if (S.ready) msg("«تمام» را بزن، یا برگشت."); return; }
    if (S.state.bar[S.state.turn] > 0 && !(S.sel && S.sel.from === 0)) { msg("اول مهرهٔ وسط را وارد کن."); return; }

    if (S.sel) {
      var mv = findMove(S.sel.from, pt);
      if (mv) { play(mv); return; }
      var cp = combos()[pt];
      if (cp) { playPath(cp.path); return; }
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
    if (!S.remaining.length) { if (!S.dice.length) msg("اول تاس بریز."); else if (S.ready) msg("«تمام» را بزن، یا برگشت."); return; }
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
    var cp = mv ? null : combos()[0];
    if (mv) play(mv);
    else if (cp) playPath(cp.path);
    else msg("این مهره را نمی‌شود بیرون برد.");
  }

  /* ---------- کشیدن مهره با انگشت ----------
     لمس ساده هم مثل قبل کار می‌کند. وقتی صفحه با CSS چرخیده، محورهای
     انگشت را خودمان به محورهای تخته برمی‌گردانیم. */
  var D = null;
  var dragEnd = 0;

  function boardXY(e) {
    var r = el.board.getBoundingClientRect();
    if (document.documentElement.classList.contains("narde-need-rotate"))
      return { x: (e.clientY - r.top) / UX, y: (r.right - e.clientX) / U };
    return { x: (e.clientX - r.left) / UX, y: (e.clientY - r.top) / U };
  }

  function moveDrag(p) {
    D.x = p.x;
    D.y = p.y - 4;
    D.man.style.transform = "translate(" + (D.x * UX - 4.5 * U).toFixed(1) + "px," + ((D.y - 4.5) * U).toFixed(1) + "px) scale(1.14)";
    D.sh.style.transform = "translate(" + (D.x * UX - 2 * U).toFixed(1) + "px," + ((D.y - 0.5) * U).toFixed(1) + "px)";
    var t = dropSpot();
    if (t !== D.over) {
      hover(D.over, false);
      D.over = t;
      hover(t, true);
    }
  }
  function hover(mv, on) {
    if (!mv) return;
    var n = mv.to ? el.field.querySelector('[data-pt="' + mv.to + '"]') : el.tray.querySelector('[data-side="' + S.state.turn + '"]');
    if (n) n.classList.toggle("is-hover", on);
  }

  /* نزدیک‌ترین خانهٔ مجاز زیر مهره */
  function dropSpot() {
    var best = null, near = 8.5;
    var cb = combos(), list = movesFrom(D.from);
    for (var t in cb) list.push(cb[t]);
    list.forEach(function (m) {
      var top = m.to ? G[m.to].top : (S.state.turn === 1) !== flip;
      if (top ? D.y > 56 : D.y < 44) return;
      var d = Math.abs(D.x - (m.to ? G[m.to].left + 5.925 : 160.9));
      if (d < near) { near = d; best = m; }
    });
    return best;
  }

  function dropDrag() {
    if (!D) return;
    hover(D.over, false);
    [D.man, D.sh].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
    var on = D.on;
    D = null;
    if (on) dragEnd = Date.now();
  }

  function armDrag() {
    el.board.addEventListener("pointerdown", function (e) {
      if (D || !e.isPrimary || (e.button && e.button !== 0) || !canPlay() || !S.remaining.length) return;
      var n = e.target.closest ? e.target.closest(".nb-pt, .nb-bar-slot") : null;
      if (!n) return;
      var from = n.hasAttribute("data-pt") ? +n.getAttribute("data-pt") : 0;
      if (!from && +n.getAttribute("data-side") !== S.state.turn) return;
      if (!movesFrom(from).length) return;
      D = { id: e.pointerId, from: from, node: n, cx: e.clientX, cy: e.clientY, on: false, over: null };
    });
    el.board.addEventListener("pointermove", function (e) {
      if (!D || e.pointerId !== D.id) return;
      if (!D.on) {
        if (Math.abs(e.clientX - D.cx) + Math.abs(e.clientY - D.cy) < 8) return;
        if (!canPlay()) { D = null; return; }
        D.on = true;
        try { el.board.setPointerCapture(e.pointerId); } catch (x) {}
        S.sel = { from: D.from };
        msg("");
        render();
        var p = S.state.turn;
        var n = D.from ? S.state.pts[D.from].n : S.state.bar[p];
        var key = D.from ? "p" + D.from : "b" + p;
        D.skin = skinsOf(key, n)[n - 1];
        var keep = skinsOf(key, n).slice();
        paintStack(stackOf(D.from, p), key, p, n - 1);
        skins[key] = keep;
        D.node.classList.remove("is-sel");
        D.man = manEl(p, D.skin);
        D.man.className += " is-fly";
        D.sh = document.createElement("i");
        D.sh.className = "nb-fly-sh is-held";
        el.board.appendChild(D.sh);
        el.board.appendChild(D.man);
        sfx("pick");
      }
      e.preventDefault();
      moveDrag(boardXY(e));
    });
    function up(e) {
      if (!D || e.pointerId !== D.id) return;
      if (!D.on) { D = null; return; }
      var mv = e.type === "pointerup" ? D.over : null;
      var at = { x: D.x, y: D.y }, from = D.from, skin = D.skin, p = S.state.turn, game = S;
      dropDrag();
      if (mv && mv.path) { playPath(mv.path, at); return; }
      if (mv) { play(mv, at); return; }
      var n = from ? S.state.pts[from].n : S.state.bar[p];
      S.busy = true;
      S.sel = null;
      function back() {
        if (S !== game) return;
        S.busy = false;
        autoBar();
        render();
        settle();
      }
      if (reduceMotion) { back(); return; }
      glide(p, skin, at, place(from ? "pt" : "bar", from, p, Math.min(n, 5) - 1), { low: true }, back);
    }
    el.board.addEventListener("pointerup", up);
    el.board.addEventListener("pointercancel", up);
    /* کلیکی که مرورگر بعد از رها کردن می‌فرستد نباید انتخاب تازه بسازد */
    el.board.addEventListener("click", function (e) {
      if (Date.now() - dragEnd < 300 && !e.target.closest(".nb-over")) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  }

  /* ---------- بازی آنلاین ---------- */
  function net() { return window.NardeOnline || null; }

  function fromRow(g) {
    var pts = [null];
    for (var i = 0; i < 24; i++) pts.push(g.board[i] ? { o: g.board[i] > 0 ? 0 : 1, n: Math.abs(g.board[i]) } : null);
    return { pts: pts, bar: [g.board[24], g.board[25]], off: [g.board[26], g.board[27]], turn: g.turn, lock: [] };
  }

  /* تخته را درست همان‌طور که سرور می‌گوید می‌چیند */
  function openOnline(g) {
    var o = net();
    var me = g.white === o.uid() ? 0 : 1;
    var names = [];
    names[me] = o.nameOf(o.uid());
    names[1 - me] = o.nameOf(o.rival(g));
    reset({ mode: "online", rules: g.rules, names: names, flip: me === 1 });
    S.gid = g.id;
    S.me = me;
    S.ver = g.ver;
    S.state = fromRow(g);
    S.rival = o.rival(g);
    if (g.opening === true) {
      var od = (g.open_dice || [0, 0]).map(function (v) { return v || 0; });
      S.open = { d: od };
      [0, 1].forEach(function (p) { if (od[p]) throwDice([od[p]], p, true, p); });
    } else if (g.dice.length) {
      throwDice(g.dice, g.turn, true);
      S.dice = g.dice.slice();
      S.remaining = C.expand(g.dice);
      if (g.turn === me) { S.legal = C.legalMoves(S.state, S.remaining); autoBar(); }
    }
    render();
    fit();
    if (g.status === "done") finishRow(g);
    else if (g.ver === 1) {
      var lot = !g.host_color || g.host_color === "random";
      if (g.opening === true) msg((lot ? "قرعه: " : "") + (me === 0 ? "تو سفیدی" : "تو سیاهی") + ". تاس شروع را بریز؛ تاس کمتر شروع می‌کند.");
      else msg(me === 0 ? (lot ? "قرعه به تو افتاد: " : "") + "سفیدی و شروع می‌کنی." : (lot ? "قرعه: " : "") + label(0) + " سفید است و شروع می‌کند.");
    }
  }

  function finishRow(g) {
    if (S.over) return;
    S.ready = false;
    finish({ winner: g.winner, kind: g.kind || 1, left: g.left_by ? (g.left_by === net().uid() ? "me" : "them") : "" });
  }

  function enterOnline() {
    var o = net();
    if (!o || !o.game || !el.page.classList.contains("active")) return;
    if (S && S.gid === o.game.id) return;
    if (skipped === o.game.id) return;
    openOnline(o.game);
    closeSheet();
  }

  function onNet(type, row) {
    if (el.sheet && !el.sheet.hidden) paintSheet();
    if (S && S.mode === "online" && row && row.id === S.gid) {
      if (row.ver > S.ver && (!S.next || row.ver > S.next.ver)) S.next = row;
      settle();
      return;
    }
    if (S && S.mode === "online" && type === "state") {
      S.names[1 - S.me] = net().nameOf(S.rival);
      S.names[S.me] = net().nameOf(net().uid());
      render();
    }
    if (row && row.status === "playing") {
      if (skipped === row.id && row.ver > 1) return;
      enterOnline();
    }
  }

  /* خبرهای رسیده را وقتی دست خالی است پیاده می‌کند */
  function settle() {
    var g = S && S.next;
    if (!g || S.busy || D) return;
    S.next = null;
    if (g.ver <= S.ver) return;
    var ev = g.ev || {}, foe = 1 - S.me;
    var ours = S.ver;
    if (ev.t === "left") { S.ver = g.ver; finishRow(g); return; }
    if (ev.t === "open" && ev.by === foe && S.open && g.ver === ours + 1 && !S.open.d[foe]) {
      S.busy = true;
      sfx("shake");
      throwDice([ev.die], foe, false, foe);
      render();
      later(function () { S.busy = false; applyOpen(g); }, reduceMotion ? 0 : THROW);
      return;
    }
    if (ev.by === foe && S.state.turn === foe && !S.over) {
      if (ev.t === "roll" && g.ver === ours + 1 && !S.dice.length) { S.ver = g.ver; watchRoll(ev, null); return; }
      if (ev.t === "play" && g.ver === ours + 1 && S.dice.length) { S.ver = g.ver; watchPlay(ev, g); return; }
      if (ev.t === "play" && g.ver === ours + 2 && !S.dice.length) { S.ver = g.ver; watchRoll(ev, g); return; }
    }
    openOnline(g);
  }

  function watchRoll(ev, g) {
    S.busy = true;
    sfx("shake");
    msg("");
    throwDice(ev.dice, S.state.turn);
    render();
    later(function () {
      S.dice = ev.dice.slice();
      S.remaining = C.expand(ev.dice);
      if (g) { watchPlay(ev, g); return; }
      if (ev.stuck) { stuckTurn(ev.dice); return; }
      S.busy = false;
      render();
      settle();
    }, reduceMotion ? 0 : THROW);
  }

  function stuckTurn(d) {
    S.busy = true;
    render();
    msg("تاس " + fa(d[0]) + " و " + fa(d[1]) + "، حرکتی نیست و نوبت رد می‌شود.");
    later(function () { S.busy = false; endTurn(); settle(); }, 1700);
  }

  function watchPlay(ev, g) {
    S.busy = true;
    render();
    var k = 0, game = S;
    (function step() {
      if (S !== game) return;
      var raw = ev.moves[k++];
      if (!raw) {
        if (g.status === "done") { S.busy = false; render(); finishRow(g); return; }
        later(function () {
          S.busy = false;
          endTurn();
          var want = C.key(fromRow(g)).split("|").slice(0, 3).join("|");
          if (C.key(S.state).split("|").slice(0, 3).join("|") !== want) { openOnline(g); return; }
          sfx("clack", 0.08);
          settle();
        }, 650);
        return;
      }
      var b = raw.to ? S.state.pts[raw.to] : null;
      var src = raw.from ? S.state.pts[raw.from] : S.state.bar[S.state.turn] > 0;
      if (!src) { openOnline(g); return; }
      var mv = { from: raw.from, to: raw.to, die: raw.die, hit: !!(b && b.o !== S.state.turn) };
      sfx("pick");
      flyPiece(mv, S.state.turn, function () {
        S.state = C.apply(S.state, mv);
        S.remaining = dropOne(S.remaining, mv.die);
        sfx("place", mv.hit);
        if (mv.hit) sfx("capture");
        render();
        later(step, mv.hit ? 900 : 420);
      });
    })();
  }

  function netOpenRoll() {
    var game = S;
    S.busy = true;
    msg("");
    sfx("shake");
    render();
    net().openRoll(S.gid).then(function (g) {
      if (S !== game) return;
      throwDice([g.ev.die], S.me, false, S.me);
      later(function () { S.busy = false; applyOpen(g); }, reduceMotion ? 0 : THROW);
    }, function (e) { netFail(e, game); });
  }

  /* ردیف سرور بعد از یک تاس شروع */
  function applyOpen(g) {
    if (!S || !S.open) return;
    var ev = g.ev || {};
    S.ver = Math.max(S.ver, g.ver);
    if (g.opening === true) {
      if (ev.tie) { S.open.d = [ev.dice[0], ev.dice[1]]; openTie(ev.dice[0]); return; }
      S.open.d[ev.by] = ev.die;
      render();
      settle();
      return;
    }
    var d = g.dice.slice();
    S.open = null;
    if (cubes.length < 2) throwDice(d, g.turn, true);
    S.state = fromRow(g);
    S.dice = d;
    S.remaining = C.expand(d);
    S.legal = g.turn === S.me ? C.legalMoves(S.state, S.remaining) : [];
    if (g.turn === S.me) autoBar();
    render();
    openMsg(g.turn, d);
    if (g.turn === S.me) autoForced();
    settle();
  }

  function netRoll() {
    var game = S;
    S.busy = true;
    S.sel = null;
    msg("");
    sfx("shake");
    render();
    net().roll(S.gid, S.ver).then(function (g) {
      if (S !== game) return;
      S.ver = g.ver;
      throwDice(g.ev.dice, S.me);
      later(function () {
        S.dice = g.ev.dice.slice();
        S.remaining = C.expand(S.dice);
        if (g.ev.stuck) { stuckTurn(S.dice); return; }
        S.busy = false;
        S.legal = C.legalMoves(S.state, S.remaining);
        S.noAuto = false;
        S.forced = false;
        ready();
        settle();
      }, reduceMotion ? 0 : THROW);
    }, function (e) { netFail(e, game); });
  }

  /* نوبت تمام: همهٔ حرکت‌ها یک‌جا به سرور می‌رود */
  function send() {
    if (!S || S.busy || !S.ready) return;
    var game = S;
    S.busy = true;
    render();
    net().play(S.gid, S.ver, S.moves).then(function (g) {
      if (S !== game) return;
      S.ver = g.ver;
      S.busy = false;
      if (g.status === "done") { finishRow(g); return; }
      msg("");
      endTurn();
      settle();
    }, function (e) { netFail(e, game); });
  }

  function netFail(e, game) {
    if (S !== game) return;
    S.busy = false;
    render();
    msg(e.message);
    var o = net();
    o.refresh().then(function () {
      if (S !== game || S.busy) return;
      if (o.game && o.game.id === S.gid && (o.game.ver !== S.ver || e.code === "illegal")) {
        S.next = null;
        openOnline(o.game);
      }
    });
  }

  function rematch() {
    var o = net(), id = S.rival, rules = S.rules;
    openSheet("online");
    o.invite(id, rules, readCfg().color).then(paintSheet, function (e) { note = e.message; paintSheet(); });
  }

  /* ---------- برگهٔ «بازی تازه» ---------- */
  var pick = null;
  var note = "";
  var skipped = null;

  function openSheet(mode) {
    var cfg = readCfg();
    pick = { mode: mode || (S && S.mode) || cfg.mode, rules: S ? S.rules : cfg.rules, color: cfg.color, players: cfg.players.filter(Boolean) };
    note = "";
    dropDrag();
    el.sheet.hidden = false;
    paintSheet();
    refreshPeople();
  }
  function closeSheet() { if (el.sheet) el.sheet.hidden = true; }
  function refreshPeople() {
    var o = net();
    if (o && pick.mode === "online" && o.uid()) o.reload().then(function () { if (!el.sheet.hidden) paintSheet(); });
  }

  function armSheet() {
    if (!el.sheet) return;
    $("nbSheetX").addEventListener("click", closeSheet);
    $("nbModes").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      pick.mode = b.getAttribute("data-mode");
      note = "";
      paintSheet();
      refreshPeople();
    });
    $("nbColors").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      pick.color = b.getAttribute("data-color");
      try {
        var c = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
        c.color = pick.color;
        localStorage.setItem(KEY, JSON.stringify(c));
      } catch (x) {}
      paintSheet();
    });
    $("nbRules").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      pick.rules = b.getAttribute("data-rules");
      paintSheet();
    });
    $("nbStart").addEventListener("click", function () {
      var o = net();
      closeSheet();
      newGame({ mode: pick.mode, rules: pick.rules, color: pick.color, players: pick.mode === "hotseat" ? [pick.players[0] || "", pick.players[1] || ""] : null });
      skipped = o && o.game ? o.game.id : null;
    });
    $("nbPeople").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-act]");
      if (!b) return;
      var act = b.getAttribute("data-act"), id = b.getAttribute("data-id"), o = net();
      note = "";
      if (act === "pick") {
        var at = pick.players.indexOf(id);
        if (at >= 0) pick.players.splice(at, 1);
        else { if (pick.players.length > 1) pick.players.pop(); pick.players.push(id); }
        paintSheet();
        return;
      }
      if (act === "resume") { if (o.game) { skipped = null; openOnline(o.game); closeSheet(); } return; }
      b.disabled = true;
      var job = act === "invite" ? o.invite(id, pick.rules, pick.color) :
        act === "yes" ? o.answer(id, true) :
        act === "no" ? o.answer(id, false) : o.leave(id);
      job.then(paintSheet, function (x) { note = x.message; paintSheet(); o.refresh(); });
    });
  }

  function av(name, size) { return window.__avatarHTML ? window.__avatarHTML(name, size) : ""; }
  function chip(act, id, name, cls, tail, sub) {
    return '<button type="button" class="nb-chip ' + (cls || "") + '" data-act="' + act + '" data-id="' + esc(id).replace(/"/g, "&quot;") + '">' +
      '<span class="nb-chip-av">' + av(name, 44) + "</span>" +
      '<span class="nb-chip-tx"><b>' + esc(name) + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</span>" + (tail || "") + "</button>";
  }
  function row(text, name, btns, cls, sub) {
    return '<div class="nb-line ' + (cls || "") + '"><span class="nb-line-av">' + av(name, 52) + "</span>" +
      '<div class="nb-line-tx"><b>' + esc(text) + "</b>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</div>" +
      '<div class="nb-line-act">' + btns.map(function (b) { return '<button type="button" class="nb-btn' + (b[3] ? " is-primary" : "") + '" data-act="' + b[0] + '" data-id="' + b[1] + '">' + b[2] + "</button>"; }).join("") + "</div></div>";
  }
  var ICON = {
    cpu: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
    cloud: '<svg viewBox="0 0 24 24"><path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9z"/></svg>',
    people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5"/></svg>'
  };
  function empty(icon, title, text) {
    return '<div class="nb-empty"><i>' + ICON[icon] + "</i><b>" + esc(title) + "</b>" + (text ? "<small>" + esc(text) + "</small>" : "") + "</div>";
  }

  function colorNote(g, mine) {
    var c = g.host_color;
    if (c !== "white" && c !== "black") return c === "random" ? "، رنگ با قرعه" : "";
    var hostWhite = c === "white";
    return "، تو " + ((mine ? hostWhite : !hostWhite) ? "سفید" : "سیاه");
  }

  function paintSheet() {
    if (!pick || !el.sheet) return;
    var o = net(), hint = "", html = "", title = "";
    el.sheet.querySelectorAll("[data-mode]").forEach(function (b) { b.classList.toggle("is-on", b.getAttribute("data-mode") === pick.mode); });
    el.sheet.querySelectorAll("[data-rules]").forEach(function (b) { b.classList.toggle("is-on", b.getAttribute("data-rules") === pick.rules); });
    el.sheet.querySelectorAll("[data-color]").forEach(function (b) { b.classList.toggle("is-on", b.getAttribute("data-color") === pick.color); });
    $("nbColorLbl").textContent = pick.mode === "hotseat" ? "رنگ نفر اول" : "رنگ مهره‌های تو";
    el.sheet.setAttribute("data-mode", pick.mode);
    $("nbStart").hidden = pick.mode === "online";

    if (pick.mode === "hotseat") {
      title = "بازیکن‌ها را انتخاب کن";
      var c0 = pick.color === "black" ? "سیاه" : pick.color === "random" ? "" : "سفید";
      hint = c0 ? "نفر اول " + c0 + " است و دومی " + (c0 === "سفید" ? "سیاه" : "سفید") + ". تاس شروع کمتر، اول بازی می‌کند." : "رنگ‌ها با قرعه پخش می‌شود. تاس شروع کمتر، اول بازی می‌کند.";
      var names = window.__playerNames ? window.__playerNames() : [];
      html = names.map(function (n) {
        var at = pick.players.indexOf(n);
        var sd = pick.color === "black" ? 1 - at : at;
        var coin = at < 0 ? "" : pick.color === "random" ? '<span class="nb-coin nb-coin-q">؟</span>' : '<span class="nb-coin p' + sd + '"></span>';
        return chip("pick", n, n, at >= 0 ? "is-on" : "", coin, at < 0 ? "" : pick.color === "random" ? (at ? "نفر دوم" : "نفر اول") : sd ? "سیاه" : "سفید");
      }).join("");
      if (!names.length) html = empty("people", "هنوز بازیکنی ثبت نشده", "بدون انتخاب هم می‌توانی شروع کنی.");
    } else if (pick.mode === "cpu") {
      title = "تمرین با کامپیوتر";
      html = empty("cpu", pick.color === "black" ? "تو با سیاه بازی می‌کنی" : pick.color === "random" ? "رنگ‌ها با قرعه" : "تو با سفید بازی می‌کنی",
        "هر کدام یک تاس شروع می‌ریزید؛ تاس کمتر شروع می‌کند و با همان دو تاس بازی می‌کند.");
    } else if (!o || !o.uid()) {
      title = "بازی آنلاین";
      html = empty("lock", "اول با حساب خودت وارد شو", "بازی آنلاین فقط بین کسانی است که حساب دارند.");
    } else if (o.missing) {
      title = "بازی آنلاین";
      html = empty("cloud", "بازی آنلاین هنوز روی سرور فعال نشده");
    } else if (o.game) {
      title = "بازی نیمه‌تمام";
      hint = "هر بار فقط یک بازی آنلاین باز است.";
      var n1 = o.nameOf(o.rival(o.game));
      html = row("بازی با " + n1, n1, [["resume", o.game.id, "ادامهٔ بازی", 1], ["leave", o.game.id, "ترک"]], "is-feature", "از همان جایی که ماندی ادامه بده");
    } else {
      o.incoming.forEach(function (g) {
        var n = o.nameOf(g.host);
        html += row(n + " دعوتت کرده", n, [["yes", g.id, "بازی می‌کنم", 1], ["no", g.id, "الان نه"]], "is-feature is-call", "قواعد " + (g.rules === "standard" ? "استاندارد" : "ایرانی") + colorNote(g, false));
      });
      if (o.outgoing) {
        var n2 = o.nameOf(o.outgoing.guest);
        title = "منتظر جواب";
        hint = "وقتی " + n2 + " قبول کند، تخته خودش باز می‌شود.";
        html += row("دعوت برای " + n2 + " رفت", n2, [["leave", o.outgoing.id, "پس گرفتن"]], "is-wait", "قواعد " + (o.outgoing.rules === "standard" ? "استاندارد" : "ایرانی") + colorNote(o.outgoing, true));
      } else {
        title = o.incoming.length ? "دعوت تازه" : "حریفت را انتخاب کن";
        var on = window.__onlineNames ? window.__onlineNames() : [];
        var list = o.people.filter(function (p) { return !p.me; }).sort(function (a, b) {
          return (on.indexOf(b.name) >= 0) - (on.indexOf(a.name) >= 0);
        });
        var live = list.filter(function (p) { return on.indexOf(p.name) >= 0; }).length;
        hint = !o.ready ? "در حال گرفتن فهرست…" : list.length ? (live ? live + " نفر الان در اپ هستند. روی هر کس بزنی دعوت می‌شود." : "روی هر کس بزنی دعوت می‌شود.") : "";
        if (o.incoming.length && list.length) html += '<p class="nb-sub">یا یک نفر دیگر را دعوت کن</p>';
        html += list.map(function (p) {
          var here = on.indexOf(p.name) >= 0;
          return chip("invite", p.id, p.name, here ? "is-live" : "", '<span class="nb-pill">دعوت</span>', here ? "الان در اپ" : "بیرون از اپ");
        }).join("");
        if (o.ready && !list.length) html += empty("people", "هنوز کس دیگری حساب ندارد", "وقتی دوستانت حساب بسازند، اینجا می‌آیند.");
      }
      if (o.note && !note) hint = o.note;
    }
    $("nbSheetTitle").textContent = title;
    $("nbSheetHint").textContent = note || hint;
    $("nbSheetHint").classList.toggle("is-bad", !!note);
    $("nbSheetHint").hidden = !(note || hint);
    $("nbPeople").innerHTML = html;
  }

  /* ---------- اندازه ---------- */
  function fit() {
    if (!el.arena || !el.board) return;
    var W = el.arena.clientWidth;
    var H = el.arena.clientHeight;
    if (!W || !H) return;
    /* نسبت پایه ۱.۷؛ اگر جا باشد تا ۲.۱ کشیده می‌شود (مهره‌ها گرد می‌مانند) */
    var ratio = 1.7, most = 2.1;
    var h = Math.min(H, W / ratio);
    var w = Math.min(W, h * most);
    U = h / 100;
    UX = w / 170;
    el.board.style.width = w.toFixed(2) + "px";
    el.board.style.height = h.toFixed(2) + "px";
    el.board.style.setProperty("--u", U.toFixed(4) + "px");
    el.board.style.setProperty("--ux", UX.toFixed(4) + "px");
  }

  /* ---------- ورود/خروج از صفحه ---------- */
  function onShow() {
    if (!build()) return;
    if (!S) newGame();
    else render();
    enterOnline();
    fit();
    setTimeout(fit, 60);
  }

  function enterPlay() {
    onShow();
    setTimeout(fit, 120);
  }

  /* نوبت نیمه‌کاره همان پشت صحنه تمام می‌شود (بی‌صدا) تا بازی گیر نکند */
  function leavePlay() {
    dropDrag();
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
