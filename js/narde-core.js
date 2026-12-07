/* پاتوق — موتور قواعد تخته‌نرد (نسخه ۲)
   خالص و بدون DOM؛ هم در مرورگر (window.NardeCore) و هم در Node برای تست.

   دو سوییچ قواعد:
   - standard: قواعد بین‌المللی (زدن و ادامه دادن مجاز است، تاس شروع بازی می‌شود)
   - iranian : قواعد سنتی ایران (زدن و بلند شدن در خانه‌ی خودی ممنوع، تاس شروع دوباره)

   خانه‌ها ۱..۲۴. بازیکن ۰ (سفید) از ۲۴ به ۱ می‌آید و خانه‌ی خودش ۱..۶ است.
   بازیکن ۱ (سیاه) از ۱ به ۲۴ می‌رود و خانه‌ی خودش ۱۹..۲۴ است. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NardeCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VARIANTS = {
    iranian: { noHitAndRun: true, openingReroll: true },
    standard: { noHitAndRun: false, openingReroll: false }
  };

  function normRules(opts) {
    var o = typeof opts === "string" ? { variant: opts } : opts || {};
    var name = VARIANTS[o.variant] ? o.variant : "iranian";
    var base = VARIANTS[name];
    return {
      variant: name,
      noHitAndRun: typeof o.noHitAndRun === "boolean" ? o.noHitAndRun : base.noHitAndRun,
      openingReroll: typeof o.openingReroll === "boolean" ? o.openingReroll : base.openingReroll
    };
  }

  function create(opts) {
    var R = normRules(opts);

    /* ---------- وضعیت ---------- */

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
      return { pts: pts, bar: [0, 0], off: [0, 0], turn: 0, lock: [] };
    }

    function clone(s) {
      var pts = new Array(25);
      for (var i = 0; i <= 24; i++) pts[i] = s.pts[i] ? { o: s.pts[i].o, n: s.pts[i].n } : null;
      return {
        pts: pts,
        bar: [s.bar[0], s.bar[1]],
        off: [s.off[0], s.off[1]],
        turn: s.turn,
        lock: s.lock ? s.lock.slice() : []
      };
    }

    /* ---------- قواعد پایه ---------- */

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

    /* بیرون‌بردن با تاس بزرگ‌تر از فاصله، فقط وقتی مهره‌ی عقب‌تری نمانده باشد. */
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

    /* ---------- قفل «زدن و بلند شدن» ---------- */

    function lockHas(s, pt) {
      return !!(s.lock && s.lock.indexOf(pt) >= 0);
    }

    function lockAdd(s, pt) {
      if (!s.lock) s.lock = [];
      if (s.lock.indexOf(pt) < 0) s.lock.push(pt);
    }

    function lockDrop(s, pt) {
      if (!s.lock) return;
      var i = s.lock.indexOf(pt);
      if (i >= 0) s.lock.splice(i, 1);
    }

    /* ---------- حرکت‌ها ---------- */

    /* همه‌ی حرکت‌های ممکن با یک تاس مشخص */
    function movesForDie(s, p, die) {
      var out = [];
      var i, to, b, dest, locked, next;
      if (s.bar[p] > 0) {
        /* تا وقتی مهره روی بار است، فقط ورود مجاز است. */
        to = p === 0 ? 25 - die : die;
        if (canLand(s, p, to)) out.push({ from: 0, to: to, die: die, hit: isBlot(s, p, to) });
        return out;
      }
      for (i = 1; i <= 24; i++) {
        b = s.pts[i];
        if (!b || b.o !== p) continue;
        locked = R.noHitAndRun && lockHas(s, i);
        dest = i + dir(p) * die;
        if (dest >= 1 && dest <= 24) {
          if (!canLand(s, p, dest)) continue;
          /* مهره‌ی قفل‌شده فقط روی خانه‌ی خالی یا بلات حریف می‌نشیند. */
          next = s.pts[dest];
          if (locked && next && next.o === p) continue;
          out.push({ from: i, to: dest, die: die, hit: isBlot(s, p, dest) });
        } else if (allHome(s, p) && canBear(s, p, i, die) && !locked) {
          out.push({ from: i, to: 0, die: die, hit: false });
        }
      }
      return out;
    }

    /* اجرای یک حرکت؛ وضعیت تازه برمی‌گرداند (وضعیت ورودی دست‌نخورده می‌ماند) */
    function apply(s0, mv) {
      var s = clone(s0);
      var p = s.turn;
      var b, wasLocked = R.noHitAndRun && mv.from > 0 && lockHas(s, mv.from);

      if (mv.from === 0) {
        if (s.bar[p] > 0) s.bar[p]--;
      } else if (s.pts[mv.from]) {
        s.pts[mv.from].n--;
        if (s.pts[mv.from].n <= 0) s.pts[mv.from] = null;
      }
      if (wasLocked) lockDrop(s, mv.from);

      if (mv.to === 0) {
        s.off[p]++;
        return s;
      }

      b = s.pts[mv.to];
      if (b && b.o !== p) {
        s.bar[b.o]++;
        s.pts[mv.to] = null;
        b = null;
      }
      if (!b) s.pts[mv.to] = { o: p, n: 1 };
      else b.n++;

      if (wasLocked) lockAdd(s, mv.to);
      /* ضربه در خانه‌ی خودی: مهره‌ی زننده تا پایان نوبت قفل می‌شود. */
      if (R.noHitAndRun && isBlot(s0, p, mv.to) && inHome(p, mv.to)) lockAdd(s, mv.to);
      return s;
    }

    /* ---------- شمارش تاس‌ها ---------- */

    /* دوبل = چهار حرکت */
    function expand(dice) {
      var d = dice.slice();
      if (d.length === 2 && d[0] === d[1]) return [d[0], d[0], d[0], d[0]];
      return d;
    }

    function key(s) {
      var out = [];
      for (var i = 1; i <= 24; i++) {
        var b = s.pts[i];
        out.push(b ? (b.o ? "t" + b.n : "b" + b.n) : "-");
      }
      return out.join(",") + "|" + s.bar[0] + "," + s.bar[1] + "|" + s.off[0] + "," + s.off[1] +
        "|" + (s.lock && s.lock.length ? s.lock.slice().sort().join(".") : "-");
    }

    /* بیشترین تعداد تاسی که از این وضعیت می‌شود بازی کرد */
    function maxLen(state, rem, memo) {
      var sig = key(state) + "/" + rem.slice().sort().join("");
      if (memo[sig] !== undefined) return memo[sig];
      var best = 0;
      var tried = {};
      for (var i = 0; i < rem.length; i++) {
        var die = rem[i];
        if (tried[die]) continue;
        tried[die] = 1;
        var rest = rem.slice(0, i).concat(rem.slice(i + 1));
        var ms = movesForDie(state, state.turn, die);
        for (var j = 0; j < ms.length; j++) {
          var v = 1 + maxLen(apply(state, ms[j]), rest, memo);
          if (v > best) best = v;
        }
      }
      memo[sig] = best;
      return best;
    }

    /* حرکت‌های مجاز فعلی: هر حرکتی که بخشی از یک بازی کامل باشد */
    function legalMoves(s, dice) {
      var rem = expand(dice);
      var memo = {};
      var full = maxLen(s, rem, memo);
      var out = [];
      var seen = {};
      var tried = {};
      var i, j, die, rest, ms, m, k, v;
      for (i = 0; i < rem.length; i++) {
        die = rem[i];
        if (tried[die]) continue;
        tried[die] = 1;
        rest = rem.slice(0, i).concat(rem.slice(i + 1));
        ms = movesForDie(s, s.turn, die);
        for (j = 0; j < ms.length; j++) {
          m = ms[j];
          k = m.from + ">" + m.to + ":" + die;
          if (seen[k]) continue;
          v = 1 + maxLen(apply(s, m), rest, memo);
          if (v !== full) continue;
          seen[k] = 1;
          out.push(m);
        }
      }
      /* اگر فقط یکی از دو تاس بازی‌شدنی است، تاس بزرگ‌تر الزامی است. */
      if (full === 1 && rem.length > 1) {
        var hi = Math.max.apply(null, rem);
        var pref = [];
        for (i = 0; i < out.length; i++) if (out[i].die === hi) pref.push(out[i]);
        if (pref.length) out = pref;
      }
      return out;
    }

    /* همه‌ی بازی‌های کامل (حداکثر استفاده از تاس‌ها) */
    function maximal(s, dice) {
      var rem = expand(dice);
      var memo = {};
      var full = maxLen(s, rem, memo);
      var out = [];
      var seenSig = {};
      var seenState = {};

      function record(st, moves) {
        if (moves.length !== full) return;
        var k = key(st);
        if (seenState[k]) return;
        seenState[k] = 1;
        out.push({ state: st, moves: moves });
      }

      function walk(st, left, moves) {
        var sig = key(st) + "/" + left.slice().sort().join("");
        if (seenSig[sig]) return;
        seenSig[sig] = 1;
        record(st, moves);
        if (!left.length) return;
        var tried = {};
        for (var i = 0; i < left.length; i++) {
          var die = left[i];
          if (tried[die]) continue;
          tried[die] = 1;
          var rest = left.slice(0, i).concat(left.slice(i + 1));
          var ms = movesForDie(st, st.turn, die);
          for (var j = 0; j < ms.length; j++) {
            walk(apply(st, ms[j]), rest, moves.concat([ms[j]]));
          }
        }
      }

      walk(s, rem, []);

      /* اگر فقط یکی از دو تاس بازی‌شدنی است، تاس بزرگ‌تر الزامی است. */
      if (full === 1 && rem.length > 1) {
        var hi = Math.max.apply(null, rem);
        var pref = [];
        for (var i = 0; i < out.length; i++) if (out[i].moves.length && out[i].moves[0].die === hi) pref.push(out[i]);
        if (pref.length) out = pref;
      }
      return out;
    }

    /* ---------- سنجش ---------- */

    function pipCount(s, p) {
      var n = 0;
      if (s.bar[p]) n += s.bar[p] * 25;
      for (var i = 1; i <= 24; i++) {
        var b = s.pts[i];
        if (b && b.o === p) n += b.n * distOff(p, i);
      }
      return n;
    }

    function countOn(s, p) {
      var n = s.bar[p] + s.off[p];
      for (var i = 1; i <= 24; i++) if (s.pts[i] && s.pts[i].o === p) n += s.pts[i].n;
      return n;
    }

    function evaluate(s, p) {
      var q = 1 - p;
      var score = (s.off[p] - s.off[q]) * 120;
      score += (s.bar[q] - s.bar[p]) * 30;
      var pipP = 0, pipQ = 0, madeP = 0, madeQ = 0, blotP = 0, blotQ = 0;
      for (var i = 1; i <= 24; i++) {
        var b = s.pts[i];
        if (!b) continue;
        if (b.o === p) {
          pipP += b.n * distOff(p, i);
          if (b.n >= 2) madeP++; else blotP++;
        } else {
          pipQ += b.n * distOff(q, i);
          if (b.n >= 2) madeQ++; else blotQ++;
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
        if (sc > top) { top = sc; pick = list[i]; }
      }
      return pick || { state: s, moves: [] };
    }

    /* ---------- تاس و نوبت ---------- */

    function rollDie(rnd) {
      var r = typeof rnd === "function" ? rnd() : Math.random();
      return 1 + Math.floor(r * 6);
    }

    function rollDice(rnd) {
      return [rollDie(rnd), rollDie(rnd)];
    }

    /* تاس شروع: مساوی دوباره ریخته می‌شود؛ در حالت ایرانی برنده هم دوباره می‌ریزد. */
    function opening(rnd) {
      var a = rollDie(rnd), b = rollDie(rnd);
      while (a === b) { a = rollDie(rnd); b = rollDie(rnd); }
      return {
        p0: a,
        p1: b,
        first: a > b ? 0 : 1,
        playDiceAsRolled: !R.openingReroll
      };
    }

    function endTurn(s) {
      var t = clone(s);
      t.turn = 1 - t.turn;
      t.lock = [];
      return t;
    }

    /* ---------- پایان بازی ---------- */

    function winner(s) {
      if (s.off[0] === 15) return 0;
      if (s.off[1] === 15) return 1;
      return -1;
    }

    /* ۱ = برد ساده، ۲ = مارس، ۳ = مارس سیاه (مارس سه‌گانه) */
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

    /* نتیجه‌ی قطعی یا null. باید بعد از هر حرکت (هر دو طرف) صدا زده شود. */
    function result(s) {
      var w = winner(s);
      if (w === -1) return null;
      return { winner: w, kind: winKind(s, w) };
    }

    return {
      rules: function () {
        return { variant: R.variant, noHitAndRun: R.noHitAndRun, openingReroll: R.openingReroll };
      },
      start: start,
      clone: clone,
      dir: dir,
      inHome: inHome,
      distOff: distOff,
      allHome: allHome,
      canBear: canBear,
      movesForDie: movesForDie,
      apply: apply,
      expand: expand,
      key: key,
      legalMoves: legalMoves,
      maximal: maximal,
      pipCount: pipCount,
      countOn: countOn,
      evaluate: evaluate,
      best: best,
      rollDie: rollDie,
      rollDice: rollDice,
      opening: opening,
      endTurn: endTurn,
      winner: winner,
      winKind: winKind,
      result: result
    };
  }

  return { create: create, variants: VARIANTS };
});
