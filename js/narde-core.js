/* پاتوق — موتور قواعد تخته‌نرد
   خالص و بدون DOM؛ هم در مرورگر (window.NardeCore) و هم در Node برای تست. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NardeCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* خانه‌ها ۱..۲۴؛ بازیکن ۰ (پایین) از ۲۴ به ۱ می‌آید و خانه‌ی خودش ۱..۶ است.
     بازیکن ۱ (بالا) از ۱ به ۲۴ می‌رود و خانه‌ی خودش ۱۹..۲۴ است. */

  function emptyPts() {
    var a = new Array(25);
    for (var i = 0; i <= 24; i++) a[i] = null;
    return a;
  }

  function start() {
    var pts = emptyPts();
    pts[24] = { o: 0, n: 2 };
    pts[13] = { o: 0, n: 5 };
    pts[8] = { o: 0, n: 3 };
    pts[6] = { o: 0, n: 5 };
    pts[1] = { o: 1, n: 2 };
    pts[12] = { o: 1, n: 5 };
    pts[17] = { o: 1, n: 3 };
    pts[19] = { o: 1, n: 5 };
    return { pts: pts, bar: [0, 0], off: [0, 0], turn: 0 };
  }

  function clone(s) {
    var pts = new Array(25);
    for (var i = 0; i <= 24; i++) pts[i] = s.pts[i] ? { o: s.pts[i].o, n: s.pts[i].n } : null;
    return { pts: pts, bar: [s.bar[0], s.bar[1]], off: [s.off[0], s.off[1]], turn: s.turn };
  }

  function dir(p) {
    return p === 0 ? -1 : 1;
  }

  function inHome(p, pt) {
    return p === 0 ? pt >= 1 && pt <= 6 : pt >= 19 && pt <= 24;
  }

  function distOff(p, pt) {
    return p === 0 ? pt : 25 - pt;
  }

  function isBlot(s, p, to) {
    var b = s.pts[to];
    return !!(b && b.o !== p && b.n === 1);
  }

  function canLand(s, p, to) {
    var b = s.pts[to];
    if (!b) return true;
    return b.o === p || b.n === 1;
  }

  function allHome(s, p) {
    if (s.bar[p] > 0) return false;
    for (var i = 1; i <= 24; i++) {
      var b = s.pts[i];
      if (b && b.o === p && !inHome(p, i)) return false;
    }
    return true;
  }

  /* بیرون‌بردن با تاس بزرگ‌تر از فاصله، فقط وقتی مجاز است که مهره‌ی عقب‌تری نمانده باشد. */
  function canBear(s, p, pt, die) {
    var d = distOff(p, pt);
    if (d === die) return true;
    if (d > die) return false;
    var i;
    if (p === 0) {
      for (i = pt + 1; i <= 6; i++) if (s.pts[i] && s.pts[i].o === 0) return false;
    } else {
      for (i = 19; i < pt; i++) if (s.pts[i] && s.pts[i].o === 1) return false;
    }
    return true;
  }

  /* همه‌ی حرکت‌های ممکن با یک تاس مشخص */
  function movesForDie(s, p, die) {
    var out = [];
    if (s.bar[p] > 0) {
      var to = p === 0 ? 25 - die : die;
      if (canLand(s, p, to)) out.push({ from: 0, to: to, die: die, hit: isBlot(s, p, to) });
      return out;
    }
    for (var i = 1; i <= 24; i++) {
      var b = s.pts[i];
      if (!b || b.o !== p) continue;
      var dest = i + dir(p) * die;
      if (dest >= 1 && dest <= 24) {
        if (canLand(s, p, dest)) out.push({ from: i, to: dest, die: die, hit: isBlot(s, p, dest) });
      } else if (allHome(s, p) && canBear(s, p, i, die)) {
        out.push({ from: i, to: 0, die: die, hit: false });
      }
    }
    return out;
  }

  /* اجرای یک حرکت؛ وضعیت تازه برمی‌گرداند (وضعیت ورودی دست‌نخورده می‌ماند) */
  function apply(s0, mv) {
    var s = clone(s0);
    var p = s.turn;
    if (mv.from === 0) {
      if (s.bar[p] > 0) s.bar[p]--;
    } else if (s.pts[mv.from]) {
      s.pts[mv.from].n--;
      if (s.pts[mv.from].n <= 0) s.pts[mv.from] = null;
    }
    if (mv.to === 0) {
      s.off[p]++;
    } else {
      var b = s.pts[mv.to];
      if (b && b.o !== p) {
        s.bar[b.o]++;
        s.pts[mv.to] = null;
        b = null;
      }
      if (!b) s.pts[mv.to] = { o: p, n: 1 };
      else b.n++;
    }
    return s;
  }

  function key(s) {
    var out = [];
    for (var i = 1; i <= 24; i++) {
      var b = s.pts[i];
      out.push(b ? (b.o ? "t" + b.n : "b" + b.n) : "-");
    }
    return out.join(",") + "|" + s.bar[0] + "," + s.bar[1] + "|" + s.off[0] + "," + s.off[1];
  }

  /* همه‌ی نتیجه‌های ممکن از بازی‌کردن تاس‌ها (هر وضعیت یک‌بار) */
  function seqsFrom(s, dice) {
    var best = {};
    var seen = {};
    function walk(st, rem, moves) {
      var sig = key(st) + "/" + rem.slice().sort().join("");
      if (seen[sig]) return;
      seen[sig] = true;
      var k = key(st);
      /* اگر همان وضعیت با تعداد تاس بیشتری هم رسیده باشد، همان را نگه می‌داریم */
      if (!best[k] || best[k].moves.length < moves.length) best[k] = { state: st, moves: moves };
      if (!rem.length) return;
      var tried = {};
      for (var i = 0; i < rem.length; i++) {
        var die = rem[i];
        if (tried[die]) continue;
        tried[die] = 1;
        var rest = rem.slice(0, i).concat(rem.slice(i + 1));
        var ms = movesForDie(st, st.turn, die);
        var used = {};
        for (var j = 0; j < ms.length; j++) {
          var mv = ms[j];
          var mk = mv.from + ">" + mv.to;
          if (used[mk]) continue;
          used[mk] = 1;
          walk(apply(st, mv), rest, moves.concat([mv]));
        }
      }
    }
    walk(s, dice.slice(), []);
    var list = [];
    for (var k in best) if (Object.prototype.hasOwnProperty.call(best, k)) list.push(best[k]);
    return list;
  }

  /* فقط بازی‌های «کامل»: تا جای ممکن از تاس‌ها استفاده شده باشد */
  function maximal(s, dice) {
    var all = seqsFrom(s, dice);
    var bestLen = 0;
    var i;
    for (i = 0; i < all.length; i++) if (all[i].moves.length > bestLen) bestLen = all[i].moves.length;
    var out = [];
    for (i = 0; i < all.length; i++) if (all[i].moves.length === bestLen) out.push(all[i]);
    /* اگر فقط یک تاس قابل بازی است، باید تاس بزرگ‌تر بازی شود */
    if (bestLen === 1 && dice.length > 1) {
      var hi = Math.max.apply(null, dice);
      var pref = [];
      for (i = 0; i < out.length; i++) if (out[i].moves[0].die === hi) pref.push(out[i]);
      if (pref.length) out = pref;
    }
    return out;
  }

  /* بیشترین تعداد تاسی که از این وضعیت می‌شود بازی کرد */
  function maxLen(state, dice, memo) {
    var sig = key(state) + "/" + dice.slice().sort().join("");
    if (memo[sig] !== undefined) return memo[sig];
    var best = 0;
    var tried = {};
    for (var i = 0; i < dice.length; i++) {
      var die = dice[i];
      if (tried[die]) continue;
      tried[die] = 1;
      var rest = dice.slice(0, i).concat(dice.slice(i + 1));
      var ms = movesForDie(state, state.turn, die);
      var used = {};
      for (var j = 0; j < ms.length; j++) {
        var mk = ms[j].from + ">" + ms[j].to;
        if (used[mk]) continue;
        used[mk] = 1;
        var v = 1 + maxLen(apply(state, ms[j]), rest, memo);
        if (v > best) best = v;
      }
    }
    memo[sig] = best;
    return best;
  }

  /* حرکت‌های مجاز فعلی: هر حرکتی که بخشی از یک بازی کامل باشد
     (حتی وقتی دو ترتیب تاس به یک وضعیت برسند، هر دو مجاز می‌مانند). */
  function legalMoves(s, dice) {
    var memo = {};
    var full = maxLen(s, dice, memo);
    var out = [];
    var seen = {};
    var tried = {};
    for (var i = 0; i < dice.length; i++) {
      var die = dice[i];
      if (tried[die]) continue;
      tried[die] = 1;
      var rest = dice.slice(0, i).concat(dice.slice(i + 1));
      var ms = movesForDie(s, s.turn, die);
      for (var j = 0; j < ms.length; j++) {
        var m = ms[j];
        var k = m.from + ">" + m.to + ":" + die;
        if (seen[k]) continue;
        if (1 + maxLen(apply(s, m), rest, memo) !== full) continue;
        seen[k] = 1;
        out.push(m);
      }
    }
    /* اگر فقط یک تاس بازی‌شدنی است، تاس بزرگ‌تر الزامی است */
    if (full === 1 && dice.length > 1) {
      var hi = Math.max.apply(null, dice);
      var pref = [];
      for (i = 0; i < out.length; i++) if (out[i].die === hi) pref.push(out[i]);
      if (pref.length) out = pref;
    }
    return out;
  }

  function pipCount(s, p) {
    var n = 0;
    if (s.bar[p]) n += s.bar[p] * 25;
    for (var i = 1; i <= 24; i++) {
      var b = s.pts[i];
      if (b && b.o === p) n += b.n * distOff(p, i);
    }
    return n;
  }

  function checkersOut(s, p) {
    return s.off[p];
  }

  function evaluate(s, p) {
    var q = 1 - p;
    var score = (s.off[p] - s.off[q]) * 120;
    score += (s.bar[q] - s.bar[p]) * 30;
    var pipP = 0;
    var pipQ = 0;
    var madeP = 0;
    var madeQ = 0;
    var blotP = 0;
    var blotQ = 0;
    for (var i = 1; i <= 24; i++) {
      var b = s.pts[i];
      if (!b) continue;
      if (b.o === p) {
        pipP += b.n * distOff(p, i);
        if (b.n >= 2) madeP++;
        else blotP++;
      } else {
        pipQ += b.n * distOff(q, i);
        if (b.n >= 2) madeQ++;
        else blotQ++;
      }
    }
    score += (pipQ - pipP) * 0.9;
    score += (madeP - madeQ) * 7;
    score -= blotP * 7;
    score += blotQ * 5;
    return score;
  }

  /* بهترین بازی برای بازیکن جاری */
  function best(s, dice, p) {
    var who = p === 0 || p === 1 ? p : s.turn;
    var list = maximal(s, dice);
    var pick = null;
    var top = -Infinity;
    for (var i = 0; i < list.length; i++) {
      var sc = evaluate(list[i].state, who);
      if (sc > top) {
        top = sc;
        pick = list[i];
      }
    }
    return pick || { state: s, moves: [] };
  }

  function rollDie(rnd) {
    var r = typeof rnd === "function" ? rnd() : Math.random();
    return 1 + Math.floor(r * 6);
  }

  function rollDice(rnd) {
    return [rollDie(rnd), rollDie(rnd)];
  }

  function nextTurn(s) {
    var t = clone(s);
    t.turn = 1 - t.turn;
    return t;
  }

  function winner(s) {
    if (s.off[0] === 15) return 0;
    if (s.off[1] === 15) return 1;
    return -1;
  }

  /* مارس / مارس سه‌گانه برای نمایش امتیاز */
  function winKind(s, p) {
    var q = 1 - p;
    if (s.off[p] !== 15) return 0;
    if (s.off[q] > 0) return 1;
    if (s.bar[q] > 0) return 3;
    for (var i = 1; i <= 24; i++) {
      var b = s.pts[i];
      if (b && b.o === q && inHome(p, i)) return 3;
    }
    return 2;
  }

  return {
    start: start,
    clone: clone,
    dir: dir,
    inHome: inHome,
    distOff: distOff,
    allHome: allHome,
    canBear: canBear,
    movesForDie: movesForDie,
    apply: apply,
    key: key,
    seqsFrom: seqsFrom,
    maximal: maximal,
    legalMoves: legalMoves,
    pipCount: pipCount,
    checkersOut: checkersOut,
    evaluate: evaluate,
    best: best,
    rollDie: rollDie,
    rollDice: rollDice,
    nextTurn: nextTurn,
    winner: winner,
    winKind: winKind
  };
});
