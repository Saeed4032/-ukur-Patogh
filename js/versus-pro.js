/* پاتوق تخته‌نرد — تب رودررو (طراحی جدید)
   صفحه‌ی «مسابقه»: دو گوشه‌ی طلایی و نقره‌ای، تابلوی امتیاز، طناب‌کشی برتری،
   مقایسه‌ی آینه‌ای، نمودار جریان رقابت، فرم اخیر، رکوردها و تاریخچه‌ی بازی‌ها.
   بدون انتخاب: فهرست داغ‌ترین رقابت‌ها برای انتخاب سریع.
   داده از window.__analyticsSource() (در app.js) خوانده می‌شود. */
(function () {
  "use strict";

  var DAY = 86400000;
  var state = { a: "", b: "", slot: "a", period: "all", more: false, loaded: false, pick: "", tab: "cmp", key: "", anim: "" };
  var TABS = [
    { k: "cmp", label: "مقایسه" },
    { k: "flow", label: "نمودار" },
    { k: "form", label: "فرم اخیر" },
    { k: "hist", label: "تاریخچه" },
  ];
  var PERIODS = [
    { k: "all", label: "همه" },
    { k: "30", label: "۳۰ روز" },
    { k: "7", label: "۷ روز" },
  ];
  var TYPE = {
    normal: { label: "عادی", cls: "n" },
    mars: { label: "مارس", cls: "m" },
    black: { label: "سیاه مارس", cls: "b" },
  };
  var S;

  function E(x) { return S.esc(x); }
  function N(x, d) { return S.n(x, d == null ? 0 : d); }
  function pct(r) { var v = r * 100; return N(v, v % 1 ? 1 : 0) + "٪"; }
  function first(name) { return String(name).split(" ")[0]; }
  function dayStart(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }

  function load() {
    if (state.loaded) return;
    state.loaded = true;
    try {
      var s = JSON.parse(sessionStorage.getItem("patogh_versus") || "{}");
      if (typeof s.a === "string") state.a = s.a;
      if (typeof s.b === "string") state.b = s.b;
    } catch (e) {}
  }
  function save() {
    try { sessionStorage.setItem("patogh_versus", JSON.stringify({ a: state.a, b: state.b })); } catch (e) {}
  }

  function pairGames(a, b) {
    return S.games
      .filter(function (g) {
        return (g.player1 === a && g.player2 === b) || (g.player1 === b && g.player2 === a);
      })
      .sort(function (x, y) { return x.timestamp - y.timestamp; });
  }
  function inPeriod(list) {
    if (state.period === "all") return list;
    var from = dayStart(Date.now()) - (Number(state.period) - 1) * DAY;
    return list.filter(function (g) { return g.timestamp >= from; });
  }

  function side(name, list) {
    var s = { name: name, wins: 0, points: 0, normal: 0, mars: 0, black: 0, best: 0, cur: 0 };
    var run = 0;
    list.forEach(function (g) {
      if (g.winner === name) {
        s.wins++;
        s[g.type] = (s[g.type] || 0) + 1;
        s.points += S.pts(g.type);
        run++;
        if (run > s.best) s.best = run;
      } else run = 0;
    });
    s.cur = run;
    s.avg = s.wins ? s.points / s.wins : 0;
    s.big = s.mars + s.black;
    return s;
  }

  // ---------- اجزا ----------
  function head(ready) {
    return (
      '<header class="vp-head vp-reveal' + (ready ? " is-ready" : "") + '"><div><h2 class="vp-title">رودررو</h2>' +
      (ready ? "" : '<p class="vp-sub">دو بازیکن رو رو در روی هم بنشون و کل تاریخچه‌شون رو ببین.</p>') +
      "</div></header>"
    );
  }

  function corner(slot, name, score, lead) {
    var on = score == null ? state.slot === slot : state.pick === slot;
    var cls = "vp-corner vp-corner-" + slot + (on ? " is-active" : "") + (name ? " is-set" : "") + (lead ? " is-lead" : "");
    var label = slot === "a" ? "گوشه‌ی طلایی" : "گوشه‌ی نقره‌ای";
    return (
      '<button type="button" class="' + cls + '" data-vp-slot="' + slot + '" aria-pressed="' + on + '">' +
      '<span class="vp-corner-ava">' + (name ? S.avatarHTML(name, 72) : '<span class="vp-ghost">+</span>') + "</span>" +
      '<span class="vp-corner-name">' + (name ? E(name) : "انتخاب بازیکن") + "</span>" +
      (score == null
        ? '<span class="vp-corner-tag">' + label + "</span>"
        : '<span class="vp-corner-score" data-n="' + score + '">' + N(score) + "</span>") +
      "</button>"
    );
  }

  function stage() {
    var ready = state.a && state.b;
    return (
      '<section class="vp-stage vp-reveal">' +
      corner("a", state.a) +
      '<div class="vp-mid"><span class="vp-vs">VS</span>' +
      (ready ? '<button type="button" class="vp-swap" data-vp-swap aria-label="جابه‌جایی گوشه‌ها">⇄</button>' : "") +
      "</div>" +
      corner("b", state.b) +
      "</section>" +
      picker()
    );
  }

  function picker() {
    var sl = state.pick || state.slot;
    var hint = sl === "a" ? "بازیکن گوشه‌ی طلایی رو انتخاب کن" : "بازیکن گوشه‌ی نقره‌ای رو انتخاب کن";
    return (
      '<div class="vp-pick vp-reveal' + (state.anim === "pick" ? " vp-swapin" : "") + '"><div class="vp-pick-h"><span class="vp-dot vp-dot-' + sl + '"></span>' + hint + "</div>" +
      '<div class="vp-pick-row">' +
      S.players
        .map(function (p) {
          var tag = p === state.a ? "a" : p === state.b ? "b" : "";
          return (
            '<button type="button" class="vp-pchip' + (tag ? " is-" + tag : "") + '" data-vp-name="' + E(p) + '">' +
            S.avatarHTML(p, 30) + "<span>" + E(first(p)) + "</span></button>"
          );
        })
        .join("") +
      "</div></div>"
    );
  }

  function periodSeg() {
    return (
      '<div class="vp-seg" role="tablist" aria-label="بازه‌ی زمانی">' +
      PERIODS.map(function (p) {
        return '<button type="button" class="' + (state.period === p.k ? "on" : "") + '" data-vp-period="' + p.k + '">' + p.label + "</button>";
      }).join("") +
      "</div>"
    );
  }

  /* قاب اصلی: دو بازیکن، نتیجه، نوار برتری و خلاصه */
  function hero(sa, sb, list, all) {
    var t = list.length;
    var ra = t ? sa.wins / t : 0.5;
    var diff = sa.wins - sb.wins;
    var verdict;
    if (!t) verdict = "در این بازه بازی‌ای بین این دو نیست";
    else if (!diff) verdict = "کاملاً مساوی؛ رقابت نفس‌گیره";
    else verdict = E(first(diff > 0 ? sa.name : sb.name)) + " با " + N(Math.abs(diff)) + " برد اختلاف جلوتره";
    var meta = [];
    var cur = sa.cur >= sb.cur ? sa : sb;
    if (t && cur.cur > 1) meta.push("🔥 " + E(first(cur.name)) + " " + N(cur.cur) + " برد پیاپی");
    var last = all.length ? all[all.length - 1] : null;
    if (last) meta.push("آخرین بازی " + S.pdate(last.timestamp));
    return (
      '<section class="vp-stage vp-hero vp-reveal">' +
      '<div class="vp-hero-top">' + periodSeg() + "</div>" +
      '<div class="vp-hero-row">' +
      corner("a", sa.name, sa.wins, diff > 0) +
      '<div class="vp-mid"><span class="vp-vs">VS</span>' +
      '<span class="vp-games"><b>' + N(t) + "</b><small>بازی</small></span>" +
      '<button type="button" class="vp-swap" data-vp-swap aria-label="جابه‌جایی گوشه‌ها">⇄</button></div>' +
      corner("b", sb.name, sb.wins, diff < 0) +
      "</div>" +
      '<div class="vp-tug" style="--ra:' + (ra * 100).toFixed(2) + '%"><span class="vp-tug-a"></span><span class="vp-tug-b"></span><i class="vp-tug-knot"></i></div>' +
      '<div class="vp-tug-l"><span>' + (t ? pct(ra) : "—") + "</span><span>" + (t ? pct(1 - ra) : "—") + "</span></div>" +
      '<p class="vp-verdict">' + verdict + "</p>" +
      (meta.length ? '<p class="vp-last">' + meta.join(" · ") + "</p>" : "") +
      (state.pick ? "" : '<p class="vp-hint">برای عوض کردن بازیکن روی عکسش بزن</p>') +
      "</section>"
    );
  }

  function tabs() {
    return (
      '<div class="vp-tabs vp-reveal" role="tablist">' +
      TABS.map(function (x) {
        var on = state.tab === x.k;
        return '<button type="button" role="tab" aria-selected="' + on + '" class="' + (on ? "on" : "") + '" data-vp-tab="' + x.k + '">' + x.label + "</button>";
      }).join("") +
      "</div>"
    );
  }

  function detail(list, sa, sb) {
    var a = state.a, b = state.b, out = "";
    if (state.tab === "flow") out = flow(list, a, b) || card("جریان رقابت", "", '<p class="vp-empty">برای نمودار حداقل دو بازی لازمه.</p>');
    else if (state.tab === "form") out = form(list, a, sa, sb);
    else if (state.tab === "hist") out = history(list, a);
    else out = compare(sa, sb);
    return out;
  }

  function compareRow(label, va, vb, ta, tb) {
    var max = Math.max(va, vb, 0.0001);
    var wa = (va / max) * 100, wb = (vb / max) * 100;
    return (
      '<div class="vp-cmp-row"><div class="vp-cmp-v vp-a' + (va > vb ? " is-up" : "") + '">' + ta + "</div>" +
      '<div class="vp-cmp-mid"><span class="vp-cmp-l">' + label + "</span>" +
      '<div class="vp-cmp-bars"><span class="vp-cmp-bar vp-a" style="--w:' + wa.toFixed(1) + '%"></span><span class="vp-cmp-bar vp-b" style="--w:' + wb.toFixed(1) + '%"></span></div></div>' +
      '<div class="vp-cmp-v vp-b' + (vb > va ? " is-up" : "") + '">' + tb + "</div></div>"
    );
  }

  function compare(sa, sb) {
    return card(
      "مقایسه‌ی تن‌به‌تن",
      "برتر هر ردیف روشن‌تره.",
      '<div class="vp-cmp">' +
        compareRow("برد", sa.wins, sb.wins, N(sa.wins), N(sb.wins)) +
        compareRow("امتیاز", sa.points, sb.points, N(sa.points), N(sb.points)) +
        compareRow("مارس", sa.mars, sb.mars, N(sa.mars), N(sb.mars)) +
        compareRow("سیاه مارس", sa.black, sb.black, N(sa.black), N(sb.black)) +
        compareRow("امتیاز هر برد", sa.avg, sb.avg, N(sa.avg, 2), N(sb.avg, 2)) +
        compareRow("طولانی‌ترین زنجیره", sa.best, sb.best, N(sa.best), N(sb.best)) +
        "</div>"
    );
  }

  function flow(list, a, b) {
    if (list.length < 2) return "";
    var W = 320, H = 130, P = 10;
    var pts = [0], lead = 0, maxAbs = 1;
    list.forEach(function (g) {
      lead += g.winner === a ? 1 : -1;
      pts.push(lead);
      if (Math.abs(lead) > maxAbs) maxAbs = Math.abs(lead);
    });
    var mid = H / 2;
    var sx = (W - 2 * P) / (pts.length - 1);
    var sy = (H / 2 - P) / maxAbs;
    var line = pts.map(function (v, i) {
      return (i ? "L" : "M") + (W - P - i * sx).toFixed(1) + " " + (mid - v * sy).toFixed(1);
    }).join(" ");
    var area = line + " L" + (W - P - (pts.length - 1) * sx).toFixed(1) + " " + mid + " L" + (W - P) + " " + mid + " Z";
    var endX = W - P - (pts.length - 1) * sx, endY = mid - lead * sy;
    var body =
      '<defs><clipPath id="vpTop"><rect x="0" y="0" width="' + W + '" height="' + mid + '"/></clipPath>' +
      '<clipPath id="vpBot"><rect x="0" y="' + mid + '" width="' + W + '" height="' + mid + '"/></clipPath>' +
      '<linearGradient id="vpGA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4cf6a" stop-opacity=".45"/><stop offset="1" stop-color="#f4cf6a" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="vpGB" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c9d3e3" stop-opacity=".4"/><stop offset="1" stop-color="#c9d3e3" stop-opacity="0"/></linearGradient></defs>' +
      '<line x1="' + P + '" x2="' + (W - P) + '" y1="' + mid + '" y2="' + mid + '" class="vp-axis"/>' +
      '<path d="' + area + '" fill="url(#vpGA)" clip-path="url(#vpTop)"/>' +
      '<path d="' + area + '" fill="url(#vpGB)" clip-path="url(#vpBot)"/>' +
      '<path d="' + line + '" class="vp-flow-line"/>' +
      '<circle cx="' + endX.toFixed(1) + '" cy="' + endY.toFixed(1) + '" r="4.5" class="vp-flow-end"/>';
    var maxA = Math.max.apply(null, pts), maxB = -Math.min.apply(null, pts);
    return card(
      "جریان رقابت",
      "بالای خط یعنی برتری " + E(first(a)) + "، پایین خط برتری " + E(first(b)) + ". از راست به چپ، اولین تا آخرین بازی.",
      '<svg class="vp-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="نمودار برتری">' + body + "</svg>" +
        '<div class="vp-flow-k"><span class="vp-a">بیشترین برتری ' + E(first(a)) + ": <b>" + N(Math.max(0, maxA)) + "</b></span>" +
        '<span class="vp-b">بیشترین برتری ' + E(first(b)) + ": <b>" + N(Math.max(0, maxB)) + "</b></span></div>"
    );
  }

  function form(list, a, sa, sb) {
    if (!list.length) return "";
    var last = list.slice(-12);
    var dots = last.map(function (g) {
      var isA = g.winner === a;
      return '<span class="vp-fd ' + (isA ? "vp-a" : "vp-b") + (g.type !== "normal" ? " is-big" : "") + '" title="' + E(g.winner) + " · " + TYPE[g.type].label + '"></span>';
    }).join("");
    var cur = sa.cur ? sa : sb;
    var streak = cur.cur > 1
      ? '<div class="vp-streak"><span>🔥</span>' + E(first(cur.name)) + " " + N(cur.cur) + " برد پیاپی</div>"
      : "";
    var recentA = last.filter(function (g) { return g.winner === a; }).length;
    return card(
      "فرم اخیر",
      N(last.length) + " بازی آخر، از راست به چپ قدیمی به جدید. دایره‌ی توپر یعنی مارس یا سیاه مارس.",
      '<div class="vp-form">' + dots + "</div>" +
        '<div class="vp-form-k"><span class="vp-a">' + E(first(a)) + " " + N(recentA) + "</span><span>از " + N(last.length) + "</span><span class=\"vp-b\">" + E(first(sb.name)) + " " + N(last.length - recentA) + "</span></div>" +
        streak
    );
  }

  function history(list, a) {
    if (!list.length) return "";
    var rows = list.slice().reverse();
    var show = state.more ? rows : rows.slice(0, 6);
    return card(
      "تاریخچه‌ی بازی‌ها",
      "",
      '<ol class="vp-hist">' +
        show.map(function (g) {
          var isA = g.winner === a;
          var t = TYPE[g.type] || TYPE.normal;
          return (
            '<li class="vp-hrow"><span class="vp-hbar ' + (isA ? "vp-a" : "vp-b") + '"></span>' +
            S.avatarHTML(g.winner, 28) +
            '<div class="vp-htxt"><b>برد ' + E(first(g.winner)) + "</b><small>" + S.pdate(g.timestamp) + "</small></div>" +
            '<span class="vp-type vp-type-' + t.cls + '">' + t.label + " · " + N(S.pts(g.type)) + "</span></li>"
          );
        }).join("") +
        "</ol>" +
        (rows.length > 6 ? '<button type="button" class="vp-more" data-vp-more>' + (state.more ? "نمایش کمتر" : "همه‌ی " + N(rows.length) + " بازی") + "</button>" : "")
    );
  }

  function rivalries() {
    var map = {};
    S.games.forEach(function (g) {
      if (S.players.indexOf(g.player1) < 0 || S.players.indexOf(g.player2) < 0) return;
      var k = [g.player1, g.player2].sort().join("\u0001");
      var r = map[k] || (map[k] = { a: [g.player1, g.player2].sort()[0], b: [g.player1, g.player2].sort()[1], t: 0, wa: 0, last: 0 });
      r.t++;
      if (g.winner === r.a) r.wa++;
      if (g.timestamp > r.last) r.last = g.timestamp;
    });
    var arr = Object.keys(map).map(function (k) { return map[k]; });
    arr.sort(function (x, y) { return y.t - x.t || y.last - x.last; });
    arr = arr.slice(0, 6);
    if (!arr.length) return card("داغ‌ترین رقابت‌ها", "", '<p class="vp-empty">هنوز بازی‌ای ثبت نشده.</p>');
    return card(
      "داغ‌ترین رقابت‌ها",
      "روی هر رقابت بزن تا تحلیل کاملش باز بشه.",
      '<div class="vp-rivals">' +
        arr.map(function (r, i) {
          var wb = r.t - r.wa, ra = r.wa / r.t;
          return (
            '<button type="button" class="vp-rival" data-vp-pair="' + E(r.a) + "\u0001" + E(r.b) + '">' +
            '<span class="vp-rk">' + N(i + 1) + "</span>" +
            '<span class="vp-rv-p">' + S.avatarHTML(r.a, 30) + "<b>" + E(first(r.a)) + "</b></span>" +
            '<span class="vp-rv-mid"><span class="vp-rv-s">' + N(r.wa) + " – " + N(wb) + '</span><span class="vp-rv-bar" style="--ra:' + (ra * 100).toFixed(1) + '%"></span><small>' + N(r.t) + " بازی</small></span>" +
            '<span class="vp-rv-p">' + S.avatarHTML(r.b, 30) + "<b>" + E(first(r.b)) + "</b></span></button>"
          );
        }).join("") +
        "</div>"
    );
  }

  function card(title, sub, body) {
    return (
      '<section class="vp-card vp-reveal"><header class="vp-card-h"><h3>' + title + "</h3>" +
      (sub ? "<p>" + sub + "</p>" : "") + "</header>" + body + "</section>"
    );
  }

  // ---------- رندر ----------
  function render() {
    var root = document.getElementById("vsPro");
    if (!root || typeof window.__analyticsSource !== "function") return false;
    S = window.__analyticsSource();
    load();
    if (S.players.indexOf(state.a) < 0) state.a = "";
    if (S.players.indexOf(state.b) < 0) state.b = "";
    if (state.a && state.a === state.b) state.b = "";
    if (state.a && !state.b) state.slot = "b";
    else if (!state.a) state.slot = "a";

    var ready = !!(state.a && state.b);
    if (!ready) state.pick = "";
    var html = head(ready);
    if (S.players.length < 2) {
      html += '<div class="vp-card vp-empty-big vp-reveal"><span>🎲</span><b>حداقل دو بازیکن لازم است</b><small>از تب ثبت، بازیکن‌ها رو اضافه کن.</small></div>';
    } else {
      if (ready) {
        var all = pairGames(state.a, state.b);
        var list = inPeriod(all);
        var sa = side(state.a, list), sb = side(state.b, list);
        var key = state.a + "\u0001" + state.b + "\u0001" + state.period;
        var intro = key !== state.key;
        state.key = key;
        var left = hero(sa, sb, list, all).replace("vp-hero vp-reveal", "vp-hero vp-reveal" + (intro ? " is-intro" : "")) + (state.pick ? picker() : "");
        var right = "";
        if (list.length) right = tabs() + '<div class="vp-panel' + (state.anim === "tab" || intro ? " vp-swapin" : "") + '">' + detail(list, sa, sb) + "</div>";
        else if (!all.length) right = '<div class="vp-card vp-empty-big vp-reveal"><span>🤝</span><b>هنوز رودررو نشده‌اند</b><small>اولین بازی‌شون رو از تب ثبت وارد کن.</small></div>';
        html += '<div class="vp-split"><div class="vp-col">' + left + '</div><div class="vp-col">' + right + "</div></div>";
      } else {
        state.key = "";
        html += stage() + rivalries();
      }
    }
    root.innerHTML = html;
    root.classList.toggle("vp-calm", !!(ready && !intro));
    state.anim = "";
    if (ready && intro) countUp(root);
    var cards = root.querySelectorAll(".vp-reveal");
    for (var i = 0; i < cards.length; i++) cards[i].style.animationDelay = Math.min(i * 60, 420) + "ms";
    return true;
  }

  /* عدد بردها از صفر تا مقدار واقعی بالا می‌ره */
  function countUp(root) {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !window.requestAnimationFrame) return;
    var els = root.querySelectorAll(".vp-corner-score[data-n]");
    var t0 = 0, D = 700, DELAY = 250;
    function frame(ts) {
      if (!t0) t0 = ts;
      var k = Math.min(1, Math.max(0, (ts - t0 - DELAY) / D));
      var e = 1 - Math.pow(1 - k, 3);
      for (var i = 0; i < els.length; i++) {
        if (!els[i].isConnected) return;
        els[i].textContent = N(Math.round(Number(els[i].getAttribute("data-n")) * e));
      }
      if (k < 1) requestAnimationFrame(frame);
    }
    for (var i = 0; i < els.length; i++) els[i].textContent = N(0);
    requestAnimationFrame(frame);
  }

  function onClick(e) {
    var t = e.target.closest ? e.target.closest("[data-vp-slot],[data-vp-name],[data-vp-swap],[data-vp-period],[data-vp-more],[data-vp-pair],[data-vp-tab]") : null;
    if (!t) return;
    if (t.hasAttribute("data-vp-tab")) {
      if (state.tab === t.getAttribute("data-vp-tab")) return;
      state.tab = t.getAttribute("data-vp-tab");
      state.anim = "tab";
    } else if (t.hasAttribute("data-vp-slot") && state.a && state.b) {
      var ps = t.getAttribute("data-vp-slot");
      state.pick = state.pick === ps ? "" : ps;
      if (state.pick) state.anim = "pick";
    } else if (t.hasAttribute("data-vp-name") && state.pick) {
      var nm = t.getAttribute("data-vp-name"), other = state.pick === "a" ? "b" : "a";
      if (state[other] === nm) state[other] = state[state.pick];
      state[state.pick] = nm;
      state.pick = "";
      state.more = false;
    } else if (t.hasAttribute("data-vp-slot")) {
      var slot = t.getAttribute("data-vp-slot");
      if (state.slot === slot && state[slot]) {
        state[slot] = "";
        state.more = false;
      }
      state.slot = slot;
    } else if (t.hasAttribute("data-vp-name")) {
      var name = t.getAttribute("data-vp-name");
      if (state.a === name) { state.a = ""; state.slot = "a"; }
      else if (state.b === name) { state.b = ""; state.slot = "b"; }
      else {
        state[state.slot] = name;
        state.more = false;
        if (state.slot === "a" && !state.b) state.slot = "b";
        else if (state.slot === "b" && !state.a) state.slot = "a";
      }
    } else if (t.hasAttribute("data-vp-swap")) {
      var x = state.a; state.a = state.b; state.b = x;
    } else if (t.hasAttribute("data-vp-period")) {
      state.period = t.getAttribute("data-vp-period");
    } else if (t.hasAttribute("data-vp-more")) {
      state.more = !state.more;
      state.anim = "tab";
    } else if (t.hasAttribute("data-vp-pair")) {
      var p = t.getAttribute("data-vp-pair").split("\u0001");
      state.a = p[0]; state.b = p[1]; state.more = false; state.tab = "cmp";
    }
    save();
    render();
  }

  function bind() {
    var root = document.getElementById("vsPro");
    if (!root || root.dataset.bound) return;
    root.dataset.bound = "1";
    root.addEventListener("click", onClick);
  }

  window.VersusPro = {
    render: function () { bind(); return render(); },
    _state: state,
  };
})();
