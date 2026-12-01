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
    stopDiceAnim();
    tossing = false;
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
    lastDice = [1, 1];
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
      tossing = true;
      draw();
      spinCubes(a, b, function () {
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
      });
      return;
    }
    if (g.phase !== "roll") return;
    a = rollDie();
    b = rollDie();
    busy = true;
    tossing = true;
    draw();
    spinCubes(a, b, function () {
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
    });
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
  var lastDice = [1, 1];
  var tossing = false;
  var diceRaf = 0;
  var diceAudio = null;
  var VIEW_TILT = 0.9;
  var VIEW_YAW = 0.45;
  var restAng = [-0.2, 0.16];
  var DIE_FACES = [
    { n: 1, c: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
    { n: 6, c: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
    { n: 3, c: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
    { n: 4, c: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
    { n: 2, c: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
    { n: 5, c: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
  ];
  var PIP_UV = {
    1: [[0, 0]],
    2: [[-0.34, -0.34], [0.34, 0.34]],
    3: [[-0.34, -0.34], [0, 0], [0.34, 0.34]],
    4: [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]],
    5: [[-0.34, -0.34], [0.34, -0.34], [0, 0], [-0.34, 0.34], [0.34, 0.34]],
    6: [[-0.34, -0.36], [-0.34, 0], [-0.34, 0.36], [0.34, -0.36], [0.34, 0], [0.34, 0.36]],
  };
  var PIP_CELLS = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9],
  };
  function landRot(n) {
    if (n === 1) return { rx: -Math.PI / 2, ry: 0, rz: 0 };
    if (n === 2) return { rx: 0, ry: 0, rz: 0 };
    if (n === 3) return { rx: 0, ry: 0, rz: Math.PI / 2 };
    if (n === 4) return { rx: 0, ry: 0, rz: -Math.PI / 2 };
    if (n === 5) return { rx: Math.PI, ry: 0, rz: 0 };
    return { rx: Math.PI / 2, ry: 0, rz: 0 };
  }
  function stopDiceAnim() {
    if (diceRaf) {
      cancelAnimationFrame(diceRaf);
      diceRaf = 0;
    }
  }
  function diceClack(vol) {
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      if (!diceAudio) diceAudio = new AC();
      if (diceAudio.state === "suspended") diceAudio.resume();
      var n = diceAudio.sampleRate * 0.035;
      var buf = diceAudio.createBuffer(1, n, diceAudio.sampleRate);
      var d = buf.getChannelData(0);
      var i;
      for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      var src = diceAudio.createBufferSource();
      var f = diceAudio.createBiquadFilter();
      var g = diceAudio.createGain();
      src.buffer = buf;
      f.type = "bandpass";
      f.frequency.value = 900 + Math.random() * 700;
      g.gain.value = vol || 0.12;
      src.connect(f);
      f.connect(g);
      g.connect(diceAudio.destination);
      src.start();
    } catch (e) {}
  }
  function sizeDiceCanvas() {
    var cv = document.getElementById("nardeDice");
    var box;
    var w;
    var h;
    var dpr;
    if (!cv) return null;
    box = cv.parentNode;
    w = box.clientWidth || 1;
    h = box.clientHeight || 1;
    dpr = Math.min(root.devicePixelRatio || 1, 2);
    if (cv.width !== (w * dpr) | 0 || cv.height !== (h * dpr) | 0) {
      cv.width = (w * dpr) | 0;
      cv.height = (h * dpr) | 0;
    }
    cv.style.width = w + "px";
    cv.style.height = h + "px";
    return { cv: cv, ctx: cv.getContext("2d"), w: w, h: h, dpr: dpr };
  }
  function xfPoint(p, rx, ry, rz) {
    var c;
    var s;
    var x = p[0];
    var y = p[1];
    var z = p[2];
    var y2;
    var z2;
    var x2;
    c = Math.cos(rx);
    s = Math.sin(rx);
    y2 = y * c - z * s;
    z2 = y * s + z * c;
    y = y2;
    z = z2;
    c = Math.cos(ry);
    s = Math.sin(ry);
    x2 = x * c + z * s;
    z2 = -x * s + z * c;
    x = x2;
    z = z2;
    c = Math.cos(rz);
    s = Math.sin(rz);
    x2 = x * c - y * s;
    y2 = x * s + y * c;
    x = x2;
    y = y2;
    c = Math.cos(VIEW_TILT);
    s = Math.sin(VIEW_TILT);
    y2 = y * c - z * s;
    z2 = y * s + z * c;
    y = y2;
    z = z2;
    c = Math.cos(VIEW_YAW);
    s = Math.sin(VIEW_YAW);
    x2 = x * c + z * s;
    z2 = -x * s + z * c;
    return { x: x2, y: y, z: z2 };
  }
  function proj(p, cx, cy, size) {
    return { x: cx + p.x * size, y: cy - p.y * size, z: p.z, f: 1 };
  }
  function lerpPt(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }
  function roundPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function roundQuad(ctx, p, radius) {
    var i;
    var a;
    var b;
    var c;
    var abx;
    var aby;
    var cbx;
    var cby;
    var abl;
    var cbl;
    var r;
    var t1x;
    var t1y;
    var t2x;
    var t2y;
    ctx.beginPath();
    for (i = 0; i < 4; i++) {
      a = p[(i + 3) % 4];
      b = p[i];
      c = p[(i + 1) % 4];
      abx = a.x - b.x;
      aby = a.y - b.y;
      cbx = c.x - b.x;
      cby = c.y - b.y;
      abl = Math.sqrt(abx * abx + aby * aby) || 1;
      cbl = Math.sqrt(cbx * cbx + cby * cby) || 1;
      r = Math.min(radius, abl * 0.42, cbl * 0.42);
      t1x = b.x + (abx / abl) * r;
      t1y = b.y + (aby / abl) * r;
      t2x = b.x + (cbx / cbl) * r;
      t2y = b.y + (cby / cbl) * r;
      if (i === 0) ctx.moveTo(t1x, t1y);
      else ctx.lineTo(t1x, t1y);
      ctx.quadraticCurveTo(b.x, b.y, t2x, t2y);
    }
    ctx.closePath();
  }
  function drawPip(ctx, x, y, pr) {
    var g = ctx.createRadialGradient(x - pr * 0.3, y - pr * 0.32, pr * 0.08, x, y, pr);
    g.addColorStop(0, "#3d3d3d");
    g.addColorStop(0.5, "#161616");
    g.addColorStop(1, "#070707");
    ctx.beginPath();
    ctx.arc(x, y, pr, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - pr * 0.28, y - pr * 0.28, pr * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.fill();
  }
  function drawFlatDie(ctx, cx, cy, lift, face, n, rot) {
    var r;
    var x;
    var y;
    var g;
    var cells;
    var i;
    var col;
    var row;
    var pr;
    n = n >= 1 && n <= 6 ? n : 1;
    cy -= lift * 0.45;
    r = face * 0.2;
    x = -face / 2;
    y = -face / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot || 0);
    ctx.save();
    ctx.translate(2, face * 0.24);
    ctx.scale(1, 0.26);
    ctx.beginPath();
    ctx.arc(0, 0, face * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0," + (0.4 * (1 - Math.min(lift, 70) / 100)) + ")";
    ctx.fill();
    ctx.restore();
    roundPath(ctx, x + 2, y + face * 0.1, face, face, r);
    ctx.fillStyle = "#b7a48a";
    ctx.fill();
    g = ctx.createLinearGradient(x, y, x + face, y + face);
    g.addColorStop(0, "#fffef8");
    g.addColorStop(0.42, "#f3ead6");
    g.addColorStop(1, "#ddccae");
    roundPath(ctx, x, y, face, face, r);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, face * 0.03);
    ctx.strokeStyle = "rgba(90,70,40,0.4)";
    ctx.stroke();
    roundPath(ctx, x + face * 0.08, y + face * 0.08, face * 0.84, face * 0.84, r * 0.72);
    ctx.strokeStyle = "rgba(90,70,40,0.16)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    cells = PIP_CELLS[n];
    pr = face * 0.08;
    for (i = 0; i < cells.length; i++) {
      col = (cells[i] - 1) % 3;
      row = Math.floor((cells[i] - 1) / 3);
      drawPip(ctx, (col - 1) * face * 0.26, (row - 1) * face * 0.26, pr);
    }
    ctx.restore();
  }
  function drawCubeDie(ctx, cx, cy, lift, size, rx, ry, rz) {
    var i;
    var k;
    var f;
    var pts;
    var vis;
    var nrm;
    var shade;
    var pips;
    var u;
    var v;
    var uu;
    var vv;
    var a;
    var b;
    var q;
    var pr;
    vis = [];
    ctx.save();
    ctx.save();
    ctx.translate(cx, cy + size * 0.72);
    ctx.scale(1, 0.32);
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.9 + lift * 0.004), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0," + (0.38 * (1 - Math.min(lift, 80) / 110)) + ")";
    ctx.fill();
    ctx.restore();
    cy -= lift * 0.42;
    for (i = 0; i < DIE_FACES.length; i++) {
      f = DIE_FACES[i];
      pts = [];
      for (k = 0; k < 4; k++) pts.push(proj(xfPoint(f.c[k], rx, ry, rz), cx, cy, size));
      nrm = (pts[1].x - pts[0].x) * (pts[2].y - pts[0].y) - (pts[1].y - pts[0].y) * (pts[2].x - pts[0].x);
      if (nrm >= 0) continue;
      vis.push({
        n: f.n,
        pts: pts,
        z: (pts[0].z + pts[1].z + pts[2].z + pts[3].z) / 4,
        lit: Math.min(1, Math.max(0.55, 0.62 - nrm / 14000)),
      });
    }
    vis.sort(function (A, B) {
      return A.z - B.z;
    });
    for (i = 0; i < vis.length; i++) {
      f = vis[i];
      pts = f.pts;
      shade = f.lit;
      roundQuad(ctx, pts, size * 0.22);
      ctx.fillStyle =
        "rgb(" +
        ((252 * shade) | 0) +
        "," +
        ((244 * shade) | 0) +
        "," +
        ((228 * shade) | 0) +
        ")";
      ctx.strokeStyle = "rgba(90,70,40,0.38)";
      ctx.lineWidth = 1.4;
      ctx.fill();
      ctx.stroke();
      pips = PIP_UV[f.n];
      pr = size * 0.12;
      for (k = 0; k < pips.length; k++) {
        u = pips[k][0];
        v = pips[k][1];
        uu = (u + 1) / 2;
        vv = (v + 1) / 2;
        a = lerpPt(pts[0], pts[1], uu);
        b = lerpPt(pts[3], pts[2], uu);
        q = lerpPt(a, b, vv);
        drawPip(ctx, q.x, q.y, pr);
      }
    }
    ctx.restore();
  }
  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }
  function drawDicePair(a, b, poses) {
    var s = sizeDiceCanvas();
    var size;
    if (!s) return;
    s.ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    s.ctx.clearRect(0, 0, s.w, s.h);
    size = Math.max(48, Math.min(74, Math.min(s.w, s.h) * 0.125));
    if (poses[0].flat) drawFlatDie(s.ctx, poses[0].x, poses[0].y, poses[0].z, size, a, poses[0].rot);
    else drawCubeDie(s.ctx, poses[0].x, poses[0].y, poses[0].z, size * 0.52, poses[0].rx, poses[0].ry, poses[0].rz);
    if (poses[1].flat) drawFlatDie(s.ctx, poses[1].x, poses[1].y, poses[1].z, size, b, poses[1].rot);
    else drawCubeDie(s.ctx, poses[1].x, poses[1].y, poses[1].z, size * 0.52, poses[1].rx, poses[1].ry, poses[1].rz);
    s.cv.setAttribute("aria-label", fa(a) + " " + fa(b));
  }
  function restPoses(a, b) {
    var s = sizeDiceCanvas();
    var w = s ? s.w : 400;
    var h = s ? s.h : 240;
    return [
      { x: w * 0.43, y: h * 0.655, z: 0, flat: true, rot: restAng[0] },
      { x: w * 0.57, y: h * 0.655, z: 0, flat: true, rot: restAng[1] },
    ];
  }
  function syncDice() {
    var a = lastDice[0];
    var b = lastDice[1];
    if (tossing) return;
    if (g && g.phase === "open" && g.open && g.open[0]) {
      a = g.open[0];
      b = g.open[1];
    } else if (g && g.dice0 && g.dice0.length) {
      a = g.dice0[0];
      b = g.dice0.length > 1 ? g.dice0[1] : g.dice0[0];
    }
    lastDice = [a || 1, b || 1];
    drawDicePair(lastDice[0], lastDice[1], restPoses(lastDice[0], lastDice[1]));
  }
  function spinCubes(a, b, done) {
    var t0;
    var throws;
    var s;
    var hit = [false, false, false];
    lastDice = [a, b];
    restAng = [-0.18 - Math.random() * 0.12, 0.14 + Math.random() * 0.12];
    stopDiceAnim();
    tossing = true;
    s = sizeDiceCanvas();
    if (!s) {
      tossing = false;
      if (done) done();
      return;
    }
    throws = [
      {
        sx: s.w * 0.88,
        sy: s.h * 0.22,
        ex: s.w * 0.43,
        ey: s.h * 0.655,
        startRx: Math.random() * 6,
        startRy: Math.random() * 6,
        startRz: Math.random() * 6,
        spinX: 5 + Math.random() * 3,
        spinY: 4 + Math.random() * 3,
        spinZ: 3 + Math.random() * 3,
        land: landRot(a),
      },
      {
        sx: s.w * 0.84,
        sy: s.h * 0.78,
        ex: s.w * 0.57,
        ey: s.h * 0.655,
        startRx: Math.random() * 6,
        startRy: Math.random() * 6,
        startRz: Math.random() * 6,
        spinX: -4 - Math.random() * 3,
        spinY: 5 + Math.random() * 3,
        spinZ: -3 - Math.random() * 3,
        land: landRot(b),
      },
    ];
    diceClack(0.16);
    t0 = Date.now();
    function frame() {
      var t = Math.min(1, (Date.now() - t0) / 1100);
      var e = easeOutCubic(t);
      var i;
      var d;
      var poses = [];
      var bounce;
      var frameEl;
      for (i = 0; i < 2; i++) {
        d = throws[i];
        bounce = Math.abs(Math.sin((t + 0.08) * Math.PI * 3.15)) * Math.pow(1 - t, 1.45);
        poses.push({
          x: d.sx + (d.ex - d.sx) * e,
          y: d.sy + (d.ey - d.sy) * e,
          z: bounce * 78,
          rx: d.startRx + (d.land.rx + Math.PI * 2 * d.spinX - d.startRx) * e,
          ry: d.startRy + (d.land.ry + Math.PI * 2 * d.spinY - d.startRy) * e,
          rz: d.startRz + (d.land.rz + Math.PI * 2 * d.spinZ - d.startRz) * e,
          flat: t > 0.84,
          rot: restAng[i],
        });
      }
      drawDicePair(a, b, poses);
      if (t > 0.18 && !hit[0]) {
        hit[0] = true;
        diceClack(0.14);
      }
      if (t > 0.46 && !hit[1]) {
        hit[1] = true;
        diceClack(0.11);
        frameEl = document.querySelector("#narde .narde-frame");
        if (frameEl) {
          frameEl.classList.remove("is-hit");
          void frameEl.offsetWidth;
          frameEl.classList.add("is-hit");
        }
      }
      if (t > 0.78 && !hit[2]) {
        hit[2] = true;
        diceClack(0.08);
      }
      if (t < 1) {
        diceRaf = requestAnimationFrame(frame);
        return;
      }
      diceRaf = 0;
      tossing = false;
      drawDicePair(a, b, restPoses(a, b));
      if (done) done();
    }
    diceRaf = requestAnimationFrame(frame);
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
    var i;
    var p;
    var b;
    var bar;
    function tray(pl) {
      var t = document.createElement("button");
      t.type = "button";
      t.className = "narde-off p" + pl;
      t.setAttribute("data-pt", "off-" + pl);
      t.setAttribute("aria-label", "خارج");
      return t;
    }
    felt.innerHTML = "";
    for (i = 0; i < PHOTO_PTS.length; i++) {
      p = PHOTO_PTS[i];
      b = document.createElement("button");
      b.type = "button";
      b.className = "narde-pt " + (p[5] === "top" ? "top" : "bot");
      b.setAttribute("data-pt", String(p[0]));
      b.setAttribute("data-side", p[5]);
      b.setAttribute("aria-label", "خانه " + fa(p[0]));
      b.style.left = ((p[1] - p[3] / 2) / SCENE.w) * 100 + "%";
      b.style.top = ((p[2] - p[4] / 2) / SCENE.h) * 100 + "%";
      b.style.width = (p[3] / SCENE.w) * 100 + "%";
      b.style.height = (p[4] / SCENE.h) * 100 + "%";
      felt.appendChild(b);
    }
    bar = document.createElement("button");
    bar.type = "button";
    bar.className = "narde-bar";
    bar.setAttribute("data-pt", "0");
    bar.setAttribute("aria-label", "بار");
    bar.style.left = (690 / SCENE.w) * 100 + "%";
    bar.style.top = (368 / SCENE.h) * 100 + "%";
    bar.style.width = (52 / SCENE.w) * 100 + "%";
    bar.style.height = (305 / SCENE.h) * 100 + "%";
    felt.appendChild(bar);
    felt.appendChild(tray(1));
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
      m.style[side] = 0.8 + i * 13.2 + "%";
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
    var seat0;
    var seat1;
    var win;
    var canRoll;
    if (!document.getElementById("narde")) return;
    if (!boardBuilt) buildBoard();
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
      side = el.getAttribute("data-side") || (pt >= 13 ? "top" : "bottom");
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
    layoutScene();
    syncDice();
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
    var scene = document.getElementById("nardeScene");
    if (scene) {
      if (scene.complete) layoutScene();
      else scene.addEventListener("load", layoutScene);
    }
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
  var SCENE = { w: 1408, h: 792 };
  var PHOTO_PTS = [
    [13, 537, 428, 28, 118, "top"],
    [14, 563, 428, 26, 118, "top"],
    [15, 589, 428, 28, 118, "top"],
    [16, 615, 428, 26, 118, "top"],
    [17, 642, 428, 28, 118, "top"],
    [18, 668, 428, 26, 118, "top"],
    [19, 745, 428, 28, 118, "top"],
    [20, 770, 428, 26, 118, "top"],
    [21, 796, 428, 28, 118, "top"],
    [22, 823, 428, 26, 118, "top"],
    [23, 848, 428, 28, 118, "top"],
    [24, 874, 428, 26, 118, "top"],
    [12, 537, 616, 28, 118, "bottom"],
    [11, 563, 616, 26, 118, "bottom"],
    [10, 589, 616, 28, 118, "bottom"],
    [9, 615, 616, 26, 118, "bottom"],
    [8, 642, 616, 28, 118, "bottom"],
    [7, 668, 616, 26, 118, "bottom"],
    [6, 745, 616, 28, 118, "bottom"],
    [5, 770, 616, 26, 118, "bottom"],
    [4, 796, 616, 28, 118, "bottom"],
    [3, 823, 616, 26, 118, "bottom"],
    [2, 848, 616, 26, 118, "bottom"],
    [1, 874, 616, 26, 118, "bottom"],
  ];
  function layoutScene() {
    var table = document.querySelector("#narde .narde-table");
    var frame = document.querySelector("#narde .narde-frame");
    var img = document.getElementById("nardeScene");
    var tw;
    var th;
    var scale;
    var ox;
    var oy;
    if (!table || !frame) return;
    if (img && !img._layBound) {
      img._layBound = true;
      img.addEventListener("load", layoutScene);
    }
    tw = table.clientWidth;
    th = table.clientHeight;
    if (!tw || !th) return;
    scale = Math.min(tw / SCENE.w, th / SCENE.h);
    ox = (tw - SCENE.w * scale) / 2;
    oy = (th - SCENE.h * scale) / 2;
    frame.style.left = ox + "px";
    frame.style.top = oy + "px";
    frame.style.width = SCENE.w * scale + "px";
    frame.style.height = SCENE.h * scale + "px";
  }
  function onOrient() {
    var portrait = window.innerHeight > window.innerWidth;
    document.documentElement.classList.toggle("narde-need-rotate", portrait);
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(function () {
        layoutScene();
        if (!tossing) syncDice();
      });
    } else {
      layoutScene();
    }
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
