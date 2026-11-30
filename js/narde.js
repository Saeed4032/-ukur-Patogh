/* پاتوق — تخته‌نرد داخل اپ (دونفره / با کامپیوتر) */
(function (root) {
  "use strict";

  var N = {};
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function fa(n) {
    return String(n).replace(/\d/g, function (d) {
      return FA[d];
    });
  }
  function rollDie() {
    if (root.crypto && root.crypto.getRandomValues) {
      var buf = new Uint32Array(1);
      root.crypto.getRandomValues(buf);
      return (buf[0] % 6) + 1;
    }
    return 1 + Math.floor(Math.random() * 6);
  }
  function cloneBoard(st) {
    var pts = [null];
    var i;
    for (i = 1; i <= 24; i++) pts[i] = st.pts[i] ? { o: st.pts[i].o, n: st.pts[i].n } : null;
    return { pts: pts, bar: [st.bar[0], st.bar[1]], off: [st.off[0], st.off[1]] };
  }
  function startBoard() {
    var pts = [];
    var i;
    for (i = 0; i <= 24; i++) pts[i] = null;
    pts[24] = { o: 0, n: 2 };
    pts[13] = { o: 0, n: 5 };
    pts[8] = { o: 0, n: 3 };
    pts[6] = { o: 0, n: 5 };
    pts[1] = { o: 1, n: 2 };
    pts[12] = { o: 1, n: 5 };
    pts[17] = { o: 1, n: 3 };
    pts[19] = { o: 1, n: 5 };
    return { pts: pts, bar: [0, 0], off: [0, 0] };
  }
  function count(st, p) {
    var n = st.bar[p] + st.off[p];
    var i;
    for (i = 1; i <= 24; i++) if (st.pts[i] && st.pts[i].o === p) n += st.pts[i].n;
    return n;
  }
  function canLand(st, player, to) {
    var b = st.pts[to];
    if (!b) return true;
    if (b.o === player) return true;
    return b.n === 1;
  }
  function isHit(st, player, to) {
    var b = st.pts[to];
    return !!(b && b.o !== player && b.n === 1);
  }
  function allInHome(st, player) {
    if (st.bar[player] > 0) return false;
    var i;
    for (i = 1; i <= 24; i++) {
      if (!st.pts[i] || st.pts[i].o !== player) continue;
      if (player === 0 && i > 6) return false;
      if (player === 1 && i < 19) return false;
    }
    return true;
  }
  function distOff(player, p) {
    return player === 0 ? p : 25 - p;
  }
  function canBearThis(st, player, p, die) {
    var dist = distOff(player, p);
    var q;
    if (dist === die) return true;
    if (dist > die) return false;
    if (player === 0) {
      for (q = p + 1; q <= 6; q++) if (st.pts[q] && st.pts[q].o === player) return false;
    } else {
      for (q = p - 1; q >= 19; q--) if (st.pts[q] && st.pts[q].o === player) return false;
    }
    return true;
  }
  function oneDieMoves(st, player, die) {
    var out = [];
    var to;
    var p;
    var dest;
    if (st.bar[player] > 0) {
      to = player === 0 ? 25 - die : die;
      if (canLand(st, player, to)) out.push({ from: 0, to: to, die: die, hit: isHit(st, player, to) });
      return out;
    }
    for (p = 1; p <= 24; p++) {
      if (!st.pts[p] || st.pts[p].o !== player) continue;
      dest = player === 0 ? p - die : p + die;
      if (dest >= 1 && dest <= 24) {
        if (canLand(st, player, dest)) out.push({ from: p, to: dest, die: die, hit: isHit(st, player, dest) });
      } else if (allInHome(st, player) && canBearThis(st, player, p, die)) {
        out.push({ from: p, to: 0, die: die, hit: false });
      }
    }
    return out;
  }
  function removeOne(arr, v) {
    var i;
    var out = arr.slice();
    for (i = 0; i < out.length; i++) {
      if (out[i] === v) {
        out.splice(i, 1);
        break;
      }
    }
    return out;
  }
  function uniqueVals(arr) {
    var seen = {};
    var out = [];
    var i;
    for (i = 0; i < arr.length; i++) {
      if (!seen[arr[i]]) {
        seen[arr[i]] = 1;
        out.push(arr[i]);
      }
    }
    return out;
  }
  function applyMove(st, player, mv) {
    var a;
    var b;
    if (mv.from === 0) st.bar[player]--;
    else {
      a = st.pts[mv.from];
      a.n--;
      if (a.n <= 0) st.pts[mv.from] = null;
    }
    if (mv.to === 0) st.off[player]++;
    else {
      b = st.pts[mv.to];
      if (b && b.o !== player) {
        st.bar[b.o]++;
        st.pts[mv.to] = { o: player, n: 1 };
      } else if (!b) st.pts[mv.to] = { o: player, n: 1 };
      else b.n++;
    }
    return st;
  }
  function allSeqs(st, player, dice) {
    var seqs = [];
    function rec(board, left, acc) {
      var uniq = uniqueVals(left);
      var u;
      var die;
      var moves;
      var m;
      var next;
      var any = false;
      for (u = 0; u < uniq.length; u++) {
        die = uniq[u];
        moves = oneDieMoves(board, player, die);
        for (m = 0; m < moves.length; m++) {
          any = true;
          next = cloneBoard(board);
          applyMove(next, player, moves[m]);
          rec(next, removeOne(left, die), acc.concat([moves[m]]));
        }
      }
      if (!any) seqs.push(acc);
    }
    rec(st, dice, []);
    return seqs;
  }
  function maximalPlays(st, player, dice) {
    var seqs = allSeqs(st, player, dice);
    var maxLen = 0;
    var i;
    var best;
    var larger;
    var withL;
    for (i = 0; i < seqs.length; i++) if (seqs[i].length > maxLen) maxLen = seqs[i].length;
    best = [];
    for (i = 0; i < seqs.length; i++) if (seqs[i].length === maxLen) best.push(seqs[i]);
    if (maxLen === 1 && dice.length >= 2 && dice[0] !== dice[1]) {
      larger = dice[0] > dice[1] ? dice[0] : dice[1];
      withL = [];
      for (i = 0; i < best.length; i++) if (best[i][0].die === larger) withL.push(best[i]);
      if (withL.length) best = withL;
    }
    return best;
  }
  function winType(st, player) {
    var opp = 1 - player;
    var lo;
    var hi;
    var p;
    if (st.off[opp] > 0) return "normal";
    if (st.bar[opp] > 0) return "black";
    lo = player === 0 ? 1 : 19;
    hi = player === 0 ? 6 : 24;
    for (p = lo; p <= hi; p++) if (st.pts[p] && st.pts[p].o === opp) return "black";
    return "mars";
  }
  function pips(st, p) {
    var n = st.bar[p] * 25;
    var i;
    for (i = 1; i <= 24; i++) {
      if (st.pts[i] && st.pts[i].o === p) n += st.pts[i].n * (p === 0 ? i : 25 - i);
    }
    return n;
  }
  function blotCount(st, p) {
    var n = 0;
    var i;
    for (i = 1; i <= 24; i++) if (st.pts[i] && st.pts[i].o === p && st.pts[i].n === 1) n++;
    return n;
  }
  function scorePlay(origin, player, play) {
    var st = cloneBoard(origin);
    var s = 0;
    var i;
    var mv;
    for (i = 0; i < play.length; i++) {
      mv = play[i];
      if (mv.hit) s += 140;
      if (mv.to === 0) s += 90;
      if (mv.from === 0) s += 50;
      applyMove(st, player, mv);
    }
    s -= pips(st, player);
    s += pips(st, 1 - player) * 0.25;
    s -= blotCount(st, player) * 18;
    s += (15 - blotCount(st, player)) * 2;
    return s;
  }
  function pickPlay(origin, player, dice) {
    var plays = maximalPlays(origin, player, dice);
    var i;
    var s;
    var best;
    var bestS;
    if (!plays.length || (plays.length === 1 && plays[0].length === 0)) return [];
    best = plays[0];
    bestS = -1e9;
    for (i = 0; i < plays.length; i++) {
      if (!plays[i].length) continue;
      s = scorePlay(origin, player, plays[i]);
      if (s > bestS) {
        bestS = s;
        best = plays[i];
      }
    }
    return best;
  }
  function sameMv(a, b) {
    return a.from === b.from && a.to === b.to && a.die === b.die;
  }
  function prefixOk(seq, trail) {
    var i;
    if (trail.length > seq.length) return false;
    for (i = 0; i < trail.length; i++) if (!sameMv(seq[i], trail[i])) return false;
    return true;
  }
  function allowedMoves(origin, player, dice0, trail) {
    var plays = maximalPlays(origin, player, dice0);
    var next = [];
    var seen = {};
    var i;
    var mv;
    var k;
    for (i = 0; i < plays.length; i++) {
      if (!prefixOk(plays[i], trail)) continue;
      if (plays[i].length === trail.length) continue;
      mv = plays[i][trail.length];
      k = mv.from + ":" + mv.to + ":" + mv.die;
      if (seen[k]) continue;
      seen[k] = 1;
      next.push(mv);
    }
    return next;
  }

  /* نتیجه فقط روی همین تخته است؛ به ثبت بازی و جدول پاتوق وصل نمی‌شود. */
  N.engine = {
    startBoard: startBoard,
    cloneBoard: cloneBoard,
    count: count,
    oneDieMoves: oneDieMoves,
    maximalPlays: maximalPlays,
    applyMove: applyMove,
    winType: winType,
    pickPlay: pickPlay,
    allowedMoves: allowedMoves,
    rollDie: rollDie,
  };

  var WTYPE = { normal: "عادی", mars: "مارس", black: "سیاه مارس" };
  var mode = "cpu";
  var g = null;
  var sel = -1;
  var busy = false;
  var timers = [];
  var boardBuilt = false;

  function later(fn, ms) {
    var t = setTimeout(fn, ms);
    timers.push(t);
    return t;
  }
  function clearT() {
    while (timers.length) clearTimeout(timers.pop());
  }
  function nameOf(p) {
    if (mode === "cpu") return p === 0 ? "تو" : "کامپیوتر";
    return p === 0 ? "سفید" : "سیاه";
  }
  function newGame() {
    var b = startBoard();
    clearT();
    busy = false;
    sel = -1;
    g = {
      pts: b.pts,
      bar: b.bar,
      off: b.off,
      phase: "open",
      turn: 0,
      dice0: [],
      trail: [],
      origin: null,
      open: [0, 0],
      winner: -1,
      wtype: "",
    };
    draw();
    msg("تاس شروع را بزن؛ تاس بالاتر بازی را آغاز می‌کند.");
  }
  function msg(t) {
    var el = document.getElementById("nardeMsg");
    if (el) el.textContent = t || "";
  }
  function currentBoard() {
    return { pts: g.pts, bar: g.bar, off: g.off };
  }
  function legalNow() {
    if (!g || g.phase !== "move") return [];
    return allowedMoves(g.origin, g.turn, g.dice0, g.trail);
  }
  function remainingDice() {
    var left = g.dice0.slice();
    var i;
    for (i = 0; i < g.trail.length; i++) left = removeOne(left, g.trail[i].die);
    return left;
  }
  function endTurn() {
    var nxt;
    if (g.winner >= 0) {
      g.phase = "over";
      busy = false;
      draw();
      return;
    }
    g.phase = "roll";
    g.turn = 1 - g.turn;
    g.dice0 = [];
    g.trail = [];
    g.origin = null;
    sel = -1;
    busy = false;
    draw();
    msg("نوبت " + nameOf(g.turn) + " — تاس بزن.");
    if (mode === "cpu" && g.turn === 1) later(cpuRollAndPlay, 520);
  }
  function checkWin(player) {
    if (g.off[player] >= 15) {
      g.winner = player;
      g.wtype = winType(currentBoard(), player);
      g.phase = "over";
      busy = false;
      draw();
      msg(nameOf(player) + " برنده شد · " + WTYPE[g.wtype]);
      return true;
    }
    return false;
  }
  function playMv(mv) {
    applyMove(g, g.turn, mv);
    g.trail.push(mv);
    sel = -1;
    if (checkWin(g.turn)) return;
    if (!legalNow().length) endTurn();
    else draw();
  }
  function doRoll() {
    var a;
    var b;
    var starter;
    if (!g || busy) return;
    if (g.phase === "over") {
      newGame();
      return;
    }
    if (g.phase === "open") {
      a = rollDie();
      b = rollDie();
      g.open = [a, b];
      busy = true;
      draw();
      spinCubes(a, b);
      later(function () {
        if (!g || g.phase !== "open") return;
        if (a === b) {
          busy = false;
          draw();
          msg("هر دو " + fa(a) + " — مساوی؛ دوباره تاس بزن.");
          return;
        }
        starter = a > b ? 0 : 1;
        g.turn = starter;
        g.dice0 = [a, b];
        g.trail = [];
        g.origin = cloneBoard(currentBoard());
        g.phase = "move";
        busy = false;
        draw();
        msg(nameOf(starter) + " شروع می‌کند با " + fa(a) + " و " + fa(b) + ".");
        if (!legalNow().length) {
          msg("حرکت قانونی نیست.");
          later(endTurn, 900);
          return;
        }
        if (mode === "cpu" && g.turn === 1) {
          busy = true;
          draw();
          later(cpuPlay, 420);
        }
      }, 1100);
      return;
    }
    if (g.phase !== "roll") return;
    a = rollDie();
    b = rollDie();
    busy = true;
    draw();
    spinCubes(a, b);
    later(function () {
      if (!g || g.phase !== "roll") return;
      g.dice0 = a === b ? [a, a, a, a] : [a, b];
      g.trail = [];
      g.origin = cloneBoard(currentBoard());
      g.phase = "move";
      busy = false;
      draw();
      if (a === b) msg(nameOf(g.turn) + " زوج " + fa(a) + " — چهار حرکت.");
      else msg(nameOf(g.turn) + " " + fa(a) + " و " + fa(b) + ".");
      if (!legalNow().length) {
        msg("حرکت قانونی نیست — نوبت عوض می‌شود.");
        later(endTurn, 1000);
        return;
      }
      if (mode === "cpu" && g.turn === 1) {
        busy = true;
        draw();
        later(cpuPlay, 420);
      }
    }, 1100);
  }
  function cpuRollAndPlay() {
    if (!g || g.phase !== "roll" || g.turn !== 1) return;
    doRoll();
  }
  function cpuPlay() {
    var play;
    var i;
    if (!g || g.phase !== "move" || g.turn !== 1) return;
    busy = true;
    play = pickPlay(g.origin, 1, g.dice0);
    if (!play.length) {
      busy = false;
      endTurn();
      return;
    }
    i = 0;
    function step() {
      if (!g || g.phase !== "move") {
        busy = false;
        return;
      }
      if (i >= play.length) {
        busy = false;
        if (g.phase === "move") endTurn();
        return;
      }
      playMv(play[i]);
      i++;
      later(step, 420);
    }
    later(step, 200);
  }
  function tryDest(pt) {
    var legal;
    var i;
    if (!g || busy || g.phase !== "move" || sel < 0) return;
    if (mode === "cpu" && g.turn === 1) return;
    legal = legalNow();
    for (i = 0; i < legal.length; i++) {
      if (legal[i].from === sel && legal[i].to === pt) {
        playMv(legal[i]);
        draw();
        return true;
      }
    }
    return false;
  }
  function onPoint(pt) {
    var legal;
    var opts;
    var i;
    if (!g || busy || g.phase !== "move") return;
    if (mode === "cpu" && g.turn === 1) return;
    if (sel >= 0 && tryDest(pt)) return;
    legal = legalNow();
    opts = [];
    for (i = 0; i < legal.length; i++) if (legal[i].from === pt) opts.push(legal[i]);
    if (!opts.length) {
      sel = -1;
      draw();
      return;
    }
    sel = sel === pt ? -1 : pt;
    draw();
  }
  function undo() {
    var i;
    var board;
    if (!g || busy || g.phase !== "move" || !g.trail.length) return;
    if (mode === "cpu" && g.turn === 1) return;
    board = cloneBoard(g.origin);
    g.pts = board.pts;
    g.bar = board.bar;
    g.off = board.off;
    g.trail.pop();
    for (i = 0; i < g.trail.length; i++) applyMove(g, g.turn, g.trail[i]);
    sel = -1;
    draw();
  }
  var PIP_CELLS = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9],
  };
  var CUBE_LAND = {
    1: [0, 0],
    2: [0, -90],
    3: [-90, 0],
    4: [90, 0],
    5: [0, 90],
    6: [0, 180],
  };
  function fillCube(el) {
    var f;
    var n;
    var i;
    var face;
    var cells;
    el.innerHTML = "";
    for (f = 1; f <= 6; f++) {
      face = document.createElement("div");
      face.className = "narde-face f" + f;
      cells = PIP_CELLS[f];
      for (n = 1; n <= 9; n++) {
        i = document.createElement("span");
        if (cells.indexOf(n) >= 0) i.className = "narde-pip";
        face.appendChild(i);
      }
      el.appendChild(face);
    }
  }
  function ensureCubes() {
    var a = document.getElementById("nardeCube0");
    var b = document.getElementById("nardeCube1");
    if (a && !a.querySelector(".narde-face")) fillCube(a);
    if (b && !b.querySelector(".narde-face")) fillCube(b);
  }
  function spinOne(el, value, side) {
    var land = CUBE_LAND[value] || CUBE_LAND[1];
    var x = 360 * (3 + Math.floor(Math.random() * 3)) + land[0];
    var y = 360 * (3 + Math.floor(Math.random() * 3)) + land[1];
    var sx = side < 0 ? -70 : 70;
    el.style.transition = "none";
    el.style.transform =
      "translate3d(" + sx + "px,-90px,70px) rotateX(" + (land[0] - 220) + "deg) rotateY(" + (land[1] - 180) + "deg)";
    el.offsetHeight;
    el.style.transition = "transform 1.05s cubic-bezier(.13,.72,.22,1)";
    el.style.transform = "translate3d(" + side * 8 + "px,12px,0) rotateX(" + x + "deg) rotateY(" + y + "deg)";
  }
  function spinCubes(a, b) {
    var box = document.getElementById("nardeDice");
    ensureCubes();
    var c0 = document.getElementById("nardeCube0");
    var c1 = document.getElementById("nardeCube1");
    if (box) box.classList.add("is-rolling");
    if (c0) spinOne(c0, a, -1);
    if (c1) spinOne(c1, b, 1);
    later(function () {
      if (box) box.classList.remove("is-rolling");
    }, 1050);
  }
  function triSvg(top) {
    var ns = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(ns, "svg");
    var p = document.createElementNS(ns, "polygon");
    s.setAttribute("class", "narde-tri");
    s.setAttribute("viewBox", "0 0 10 40");
    s.setAttribute("preserveAspectRatio", "none");
    s.setAttribute("aria-hidden", "true");
    p.setAttribute("points", top ? "5,40 0,0 10,0" : "5,0 0,40 10,40");
    s.appendChild(p);
    return s;
  }
  function buildBoard() {
    var felt = document.getElementById("nardeFelt");
    var topL = [13, 14, 15, 16, 17, 18];
    var topR = [19, 20, 21, 22, 23, 24];
    var botL = [12, 11, 10, 9, 8, 7];
    var botR = [6, 5, 4, 3, 2, 1];
    function quad(pts, extra) {
      var d = document.createElement("div");
      var i;
      var b;
      d.className = "narde-quad " + extra;
      for (i = 0; i < pts.length; i++) {
        b = document.createElement("button");
        b.type = "button";
        b.className = "narde-pt " + (pts[i] % 2 ? "odd" : "even");
        b.setAttribute("data-pt", String(pts[i]));
        b.setAttribute("aria-label", "خانه " + fa(pts[i]));
        b.appendChild(triSvg(extra.indexOf("top") >= 0));
        d.appendChild(b);
      }
      return d;
    }
    function tray(p) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "narde-off p" + p;
      b.setAttribute("data-pt", "off-" + p);
      b.setAttribute("aria-label", "خارج");
      return b;
    }
    var bar = document.createElement("button");
    bar.type = "button";
    bar.className = "narde-bar";
    bar.setAttribute("data-pt", "0");
    bar.setAttribute("aria-label", "بار");
    felt.innerHTML = "";
    felt.appendChild(quad(topL, "top tl"));
    felt.appendChild(bar);
    felt.appendChild(quad(topR, "top tr"));
    felt.appendChild(tray(1));
    felt.appendChild(quad(botL, "bot bl"));
    felt.appendChild(quad(botR, "bot br"));
    felt.appendChild(tray(0));
    felt.addEventListener("click", function (ev) {
      var t = ev.target.closest("[data-pt]");
      var v;
      if (!t || !felt.contains(t)) return;
      v = t.getAttribute("data-pt");
      if (v === "off-0" || v === "off-1") tryDest(0);
      else onPoint(parseInt(v, 10));
    });
    boardBuilt = true;
  }
  function fillPoint(el, owner, n, side) {
    var show = n > 5 ? 5 : n;
    var i;
    var m;
    var more;
    for (i = 0; i < show; i++) {
      m = document.createElement("span");
      m.className = "narde-man p" + owner;
      m.style[side] = 2 + i * 15.5 + "%";
      el.appendChild(m);
    }
    if (n > 5) {
      more = document.createElement("span");
      more.className = "narde-more";
      more.textContent = fa(n);
      el.appendChild(more);
    }
  }
  function draw() {
    var felt;
    var legal;
    var froms;
    var tos;
    var i;
    var pt;
    var node;
    var side;
    var rollBtn;
    var diceEl;
    var html;
    var showDice;
    var seat0;
    var seat1;
    var win;
    var left;
    var canRoll;
    if (!document.getElementById("narde")) return;
    if (!boardBuilt) buildBoard();
    ensureCubes();
    felt = document.getElementById("nardeFelt");
    legal = g && g.phase === "move" ? legalNow() : [];
    froms = {};
    tos = {};
    if (sel >= 0) {
      for (i = 0; i < legal.length; i++) if (legal[i].from === sel) tos[legal[i].to] = 1;
    } else {
      for (i = 0; i < legal.length; i++) froms[legal[i].from] = 1;
    }
    [].forEach.call(felt.querySelectorAll(".narde-pt"), function (el) {
      pt = parseInt(el.getAttribute("data-pt"), 10);
      node = g ? g.pts[pt] : null;
      side = pt >= 13 ? "top" : "bottom";
      el.classList.toggle("is-from", sel < 0 && !!froms[pt]);
      el.classList.toggle("is-sel", sel === pt);
      el.classList.toggle("is-to", !!tos[pt]);
      [].forEach.call(el.querySelectorAll(".narde-man, .narde-more"), function (x) {
        x.parentNode.removeChild(x);
      });
      if (node) fillPoint(el, node.o, node.n, side);
    });
    node = felt.querySelector(".narde-bar");
    node.classList.toggle("is-from", sel < 0 && !!froms[0]);
    node.classList.toggle("is-sel", sel === 0);
    node.innerHTML =
      '<span class="narde-bar-p p1">' +
      (g && g.bar[1] ? barMen(1, g.bar[1]) : "") +
      '</span><span class="narde-bar-p p0">' +
      (g && g.bar[0] ? barMen(0, g.bar[0]) : "") +
      "</span>";
    [].forEach.call(felt.querySelectorAll(".narde-off"), function (el) {
      var p = el.classList.contains("p0") ? 0 : 1;
      var n = g ? g.off[p] : 0;
      el.classList.toggle("is-to", !!(sel >= 0 && tos[0] && g && g.turn === p));
      el.innerHTML = n ? '<span class="narde-off-n">' + fa(n) + "</span>" : "";
    });
    seat0 = document.getElementById("nardeSeat0");
    seat1 = document.getElementById("nardeSeat1");
    function setSeat(el, name, on) {
      var lab;
      if (!el) return;
      lab = el.querySelector(".narde-hud-lab");
      if (lab) lab.textContent = name;
      else el.textContent = name;
      el.classList.toggle("is-turn", !!on);
    }
    setSeat(seat0, nameOf(0), !!(g && g.winner < 0 && g.turn === 0 && g.phase !== "open"));
    setSeat(seat1, nameOf(1), !!(g && g.winner < 0 && g.turn === 1 && g.phase !== "open"));
    rollBtn = document.getElementById("nardeRoll");
    if (rollBtn) {
      if (g && g.phase === "over") rollBtn.textContent = "دوباره";
      else rollBtn.textContent = "تاس";
      canRoll = !busy && g && (g.phase === "open" || g.phase === "over" || (g.phase === "roll" && !(mode === "cpu" && g.turn === 1)));
      rollBtn.disabled = !canRoll;
    }
    win = document.getElementById("nardeWin");
    if (win) {
      if (g && g.phase === "over" && g.winner >= 0) {
        win.classList.remove("hidden");
        win.innerHTML =
          '<div class="narde-win-card"><div class="narde-win-name">' +
          nameOf(g.winner) +
          " برنده شد</div><div class=\"narde-win-type\">" +
          WTYPE[g.wtype] +
          '</div><div class="narde-win-actions">' +
          '<button type="button" class="narde-win-new" id="nardeWinNew">بازی جدید</button>' +
          '<button type="button" class="narde-win-out" id="nardeWinOut">بستن</button>' +
          "</div></div>";
      } else {
        win.classList.add("hidden");
        win.innerHTML = "";
      }
    }
    document.getElementById("nardeApp").classList.toggle("is-busy", !!busy);
    document.getElementById("nardeUndo").disabled = !(
      g &&
      g.phase === "move" &&
      g.trail.length &&
      !busy &&
      !(mode === "cpu" && g.turn === 1)
    );
  }
  function barMen(p, n) {
    var i;
    var h = "";
    var show = n > 3 ? 3 : n;
    for (i = 0; i < show; i++) h += '<span class="narde-man p' + p + '"></span>';
    if (n > 3) h += '<span class="narde-more">' + fa(n) + "</span>";
    return h;
  }
  function bind() {
    var app = document.getElementById("narde");
    if (!app || app.getAttribute("data-bound")) return;
    app.setAttribute("data-bound", "1");
    document.getElementById("nardeRoll").addEventListener("click", doRoll);
    document.getElementById("nardeUndo").addEventListener("click", undo);
    document.getElementById("nardeNew").addEventListener("click", newGame);
    document.getElementById("nardeClose").addEventListener("click", function () {
      if (typeof gotoPage === "function") gotoPage("register");
    });
    document.getElementById("nardeWin").addEventListener("click", function (ev) {
      var t = ev.target.closest("button");
      if (!t) return;
      if (t.id === "nardeWinNew") newGame();
      if (t.id === "nardeWinOut" && typeof gotoPage === "function") gotoPage("register");
    });
    app.addEventListener("click", function (ev) {
      var b = ev.target.closest(".narde-mode");
      if (!b) return;
      mode = b.getAttribute("data-mode");
      [].forEach.call(app.querySelectorAll(".narde-mode"), function (x) {
        x.classList.toggle("is-on", x === b);
      });
      newGame();
    });
  }
  var playOn = false;
  function onOrient() {
    var portrait = window.innerHeight > window.innerWidth;
    document.documentElement.classList.toggle("narde-need-rotate", portrait);
  }
  function lockLandscape() {
    try {
      if (screen.orientation && screen.orientation.lock) {
        return screen.orientation.lock("landscape");
      }
    } catch (e) {}
    return null;
  }
  N.enterPlay = function () {
    document.documentElement.classList.add("narde-on");
    onOrient();
    if (!playOn) {
      playOn = true;
      window.addEventListener("resize", onOrient);
      window.addEventListener("orientationchange", onOrient);
    }
    var el = document.getElementById("narde");
    function afterFs() {
      var p = lockLandscape();
      if (p && p.then) p.catch(function () {}).then(onOrient);
      else onOrient();
      draw();
    }
    if (el && el.requestFullscreen && !document.fullscreenElement) {
      var fs = el.requestFullscreen();
      if (fs && fs.then) fs.then(afterFs).catch(afterFs);
      else afterFs();
    } else afterFs();
  };
  N.leavePlay = function () {
    document.documentElement.classList.remove("narde-on", "narde-need-rotate");
    if (playOn) {
      playOn = false;
      window.removeEventListener("resize", onOrient);
      window.removeEventListener("orientationchange", onOrient);
    }
    try {
      if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
    } catch (e) {}
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  };
  N.onShow = function () {
    bind();
    if (!g) newGame();
    else draw();
    N.enterPlay();
  };
  N.newGame = newGame;
  N.draw = draw;

  function boot() {
    if (!document.getElementById("narde")) return;
    bind();
    newGame();
  }
  if (root.document) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }

  root.Narde = N;
  if (typeof module !== "undefined" && module.exports) module.exports = N;
})(typeof window !== "undefined" ? window : typeof global !== "undefined" ? global : this);
