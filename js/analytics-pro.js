/* پاتوق تخته‌نرد — تب آمار (طراحی جدید)
   داشبورد موبایل‌محور: بازه‌ی زمانی، شاخص‌های کلیدی، تمرکز روی یک بازیکن،
   روند امتیاز/درصد برد، ماتریس رودررو، ترکیب بردها، تالار افتخار و الگوی فعالیت.
   داده از window.__analyticsSource() (در app.js) خوانده می‌شود. */
(function () {
  "use strict";

  var state = { period: "all", focus: "all", trend: "points", pair: 0, tab: "overview", key: "", anim: "" };
  var TABS = [
    { k: "overview", label: "نمای کلی" },
    { k: "players", label: "بازیکن‌ها" },
    { k: "honors", label: "افتخارات" },
    { k: "patterns", label: "الگوها" },
  ];
  var DAY = 86400000;
  var WEEK = ["شنبه", "یک‌شنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];
  var TYPE_META = [
    { k: "normal", label: "عادی", color: "#4e9a6e" },
    { k: "mars", label: "مارس", color: "#c07f38" },
    { k: "black", label: "سیاه مارس", color: "#9a3f4e" },
  ];
  var PERIODS = [
    { k: "all", label: "همه" },
    { k: "30", label: "۳۰ روز" },
    { k: "7", label: "۷ روز" },
  ];
  var S; // منبع داده‌ی همین رندر

  function E(x) {
    return S.esc(x);
  }
  function N(x, d) {
    return S.n(x, d == null ? 0 : d);
  }
  function pct(r) {
    return N(r * 100, r * 100 % 1 ? 1 : 0) + "٪";
  }
  function first(name) {
    return String(name).split(" ")[0];
  }
  function colorOf(p) {
    var i = S.players.indexOf(p);
    return S.colors[(i < 0 ? 0 : i) % S.colors.length];
  }
  function involves(g, p) {
    return g.player1 === p || g.player2 === p;
  }
  function byTime(a, b) {
    return a.timestamp - b.timestamp;
  }
  function dayStart(t) {
    var d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  // ---------- محاسبات ----------
  function scoped() {
    var list = S.games.slice().sort(byTime);
    if (state.period === "all") return list;
    var from = dayStart(Date.now()) - (Number(state.period) - 1) * DAY;
    return list.filter(function (g) {
      return g.timestamp >= from;
    });
  }

  function playerStats(p, list) {
    var s = { name: p, games: 0, wins: 0, losses: 0, points: 0, normal: 0, mars: 0, black: 0,
      lNormal: 0, lMars: 0, lBlack: 0, form: [], best: 0, cur: 0, curType: "", aw: { w: 0, t: 0 }, al: { w: 0, t: 0 } };
    var run = 0, prev = null;
    list.forEach(function (g) {
      if (!involves(g, p)) return;
      var won = g.winner === p;
      s.games++;
      if (won) {
        s.wins++;
        s[g.type] = (s[g.type] || 0) + 1;
        s.points += S.pts(g.type);
        run = run > 0 ? run + 1 : 1;
      } else {
        s.losses++;
        if (g.type === "normal") s.lNormal++;
        else if (g.type === "mars") s.lMars++;
        else if (g.type === "black") s.lBlack++;
        run = run < 0 ? run - 1 : -1;
      }
      if (run > s.best) s.best = run;
      if (prev !== null) {
        var b = prev ? s.aw : s.al;
        b.t++;
        if (won) b.w++;
      }
      prev = won;
      s.form.push(won ? 1 : 0);
    });
    s.cur = run;
    s.rate = s.games ? s.wins / s.games : 0;
    s.form = s.form.slice(-10);
    return s;
  }

  function pairStats(a, b, list) {
    var r = { a: a, b: b, aw: 0, bw: 0, ap: 0, bp: 0, games: [] };
    list.forEach(function (g) {
      if (!(involves(g, a) && involves(g, b))) return;
      r.games.push(g);
      if (g.winner === a) {
        r.aw++;
        r.ap += S.pts(g.type);
      } else if (g.winner === b) {
        r.bw++;
        r.bp += S.pts(g.type);
      }
    });
    r.total = r.aw + r.bw;
    return r;
  }

  function sortedStats(list) {
    return S.players
      .map(function (p) {
        return playerStats(p, list);
      })
      .sort(function (x, y) {
        var px = x.games < 5, py = y.games < 5;
        if (px !== py) return px ? 1 : -1;
        return y.rate - x.rate || y.points - x.points || y.wins - x.wins;
      });
  }

  // ---------- اجزای SVG ----------
  function svg(w, h, body, cls) {
    return '<svg class="ap-svg ' + (cls || "") + '" viewBox="0 0 ' + w + " " + h + '" role="img">' + body + "</svg>";
  }
  function ring(rate, color, size) {
    var r = 15.9155, c = 100, v = Math.max(0, Math.min(1, rate)) * c;
    return (
      '<svg class="ap-ring" viewBox="0 0 36 36" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<circle cx="18" cy="18" r="' + r + '" fill="none" stroke="rgba(244,207,106,.12)" stroke-width="3.2"/>' +
      '<circle class="ap-ring-val" cx="18" cy="18" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="3.2" stroke-linecap="round" ' +
      'stroke-dasharray="' + v.toFixed(2) + " " + (c - v).toFixed(2) + '" transform="rotate(-90 18 18)"/></svg>'
    );
  }
  function formDots(form) {
    if (!form.length) return '<span class="ap-muted">—</span>';
    return (
      '<span class="ap-form" aria-label="فرم اخیر">' +
      form
        .map(function (w) {
          return '<i class="' + (w ? "w" : "l") + '"></i>';
        })
        .join("") +
      "</span>"
    );
  }
  function streakBadge(cur) {
    if (!cur) return '<span class="ap-muted">—</span>';
    return cur > 0
      ? '<span class="ap-streak up">▲ ' + N(cur) + "</span>"
      : '<span class="ap-streak down">▼ ' + N(-cur) + "</span>";
  }

  function lineChart(series, opts) {
    // series: [{name,color,values,dim}]
    var W = 360, H = 200, L = 30, R = 10, T = 12, B = 24;
    var len = 0, max = opts.max || 0;
    series.forEach(function (s) {
      len = Math.max(len, s.values.length);
      if (!opts.max) s.values.forEach(function (v) { if (v > max) max = v; });
    });
    if (len < 2) return '<div class="ap-empty">برای این نمودار هنوز داده‌ی کافی نیست.</div>';
    max = max || 1;
    var iw = W - L - R, ih = H - T - B;
    function X(i) { return L + (iw * i) / (len - 1); }
    function Y(v) { return T + ih * (1 - v / max); }
    var g = "<defs>";
    series.forEach(function (s, j) {
      g += '<linearGradient id="apg' + opts.id + j + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + s.color + '" stop-opacity=".32"/><stop offset="1" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient>';
    });
    g += "</defs>";
    var ticks = opts.ticks || [0, max / 2, max];
    ticks.forEach(function (v) {
      var y = Y(v).toFixed(1);
      g += '<line class="ap-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/>';
      g += '<text class="ap-axis" x="' + (L - 6) + '" y="' + (+y + 3) + '" text-anchor="end">' + N(v) + (opts.suffix || "") + "</text>";
    });
    g += '<text class="ap-axis" x="' + L + '" y="' + (H - 6) + '" text-anchor="middle">' + N(1) + "</text>";
    g += '<text class="ap-axis" x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="middle">' + N(len - 1) + "</text>";
    g += '<text class="ap-axis" x="' + (L + iw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">بازی‌ها</text>';
    var ordered = series.filter(function (s) { return s.dim; }).concat(series.filter(function (s) { return !s.dim; }));
    ordered.forEach(function (s) {
      var j = series.indexOf(s);
      var pts = s.values.map(function (v, i) { return X(i).toFixed(1) + "," + Y(v).toFixed(1); });
      if (!s.dim && opts.area) {
        g += '<polygon class="ap-area" fill="url(#apg' + opts.id + j + ')" points="' + L + "," + (T + ih) + " " + pts.join(" ") + " " + X(s.values.length - 1).toFixed(1) + "," + (T + ih) + '"/>';
      }
      g += '<polyline class="ap-line' + (s.dim ? " dim" : "") + '" points="' + pts.join(" ") + '" stroke="' + s.color + '"/>';
      if (!s.dim) {
        var lv = s.values[s.values.length - 1];
        var lx = X(s.values.length - 1), ly = Y(lv);
        g += '<circle class="ap-end" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="3.6" fill="' + s.color + '"/>';
      }
    });
    return svg(W, H, g, "ap-line-chart");
  }

  // ---------- بخش‌ها ----------
  function head(list) {
    var last = list.length ? list[list.length - 1] : null;
    return (
      '<header class="ap-head">' +
      '<div><h2 class="ap-title">آمار پاتوق</h2>' +
      '<p class="ap-sub">' +
      (last ? N(list.length) + " بازی · آخرین بازی " + E(S.pdate(last.timestamp)) : "در این بازه بازی‌ای ثبت نشده") +
      "</p></div>" +
      '<div class="ap-seg" role="tablist" aria-label="بازه‌ی زمانی">' +
      PERIODS.map(function (p) {
        var on = state.period === p.k;
        return '<button type="button" role="tab" data-ap-period="' + p.k + '" aria-selected="' + on + '" class="' + (on ? "on" : "") + '">' + p.label + "</button>";
      }).join("") +
      "</div></header>" +
      '<nav class="ap-tabs" role="tablist" aria-label="بخش‌های آمار">' +
      TABS.map(function (t) {
        var on = state.tab === t.k;
        return '<button type="button" role="tab" aria-selected="' + on + '" class="' + (on ? "on" : "") + '" data-ap-tab="' + t.k + '">' + t.label + "</button>";
      }).join("") +
      "</nav>"
    );
  }

  /* عدد شمارشی: هنگام ورود از صفر تا مقدار واقعی بالا می‌ره */
  function cnt(v, d, suf) {
    return '<span data-cnt="' + v + '" data-d="' + (d || 0) + '" data-s="' + (suf || "") + '">' + N(v, d || 0) + (suf || "") + "</span>";
  }
  function countUp(root) {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !window.requestAnimationFrame) return;
    var els = root.querySelectorAll("[data-cnt]");
    if (!els.length) return;
    var t0 = 0, D = 750, DELAY = 180;
    function put(el, e) {
      var v = Number(el.getAttribute("data-cnt")) * e, d = Number(el.getAttribute("data-d"));
      el.textContent = N(e < 1 ? (d ? v : Math.round(v)) : Number(el.getAttribute("data-cnt")), d) + el.getAttribute("data-s");
    }
    function frame(ts) {
      if (!t0) t0 = ts;
      var k = Math.min(1, Math.max(0, (ts - t0 - DELAY) / D));
      var e = 1 - Math.pow(1 - k, 3);
      for (var i = 0; i < els.length; i++) {
        if (!els[i].isConnected) return;
        put(els[i], e);
      }
      if (k < 1) requestAnimationFrame(frame);
    }
    for (var i = 0; i < els.length; i++) put(els[i], 0);
    requestAnimationFrame(frame);
  }

  function kpis(list, ranked) {
    var pts = 0, mars = 0, days = {};
    list.forEach(function (g) {
      pts += S.pts(g.type);
      if (g.type !== "normal") mars++;
      days[dayStart(g.timestamp)] = 1;
    });
    var nd = Object.keys(days).length;
    var lead = ranked.filter(function (s) { return s.games; })[0];
    function tile(label, value, hint, extra) {
      return '<div class="ap-kpi' + (extra ? " " + extra : "") + '"><span class="ap-kpi-l">' + label + '</span><strong class="ap-kpi-v">' + value + "</strong>" + (hint ? '<small class="ap-kpi-h">' + hint + "</small>" : "") + "</div>";
    }
    return (
      '<section class="ap-kpis ap-reveal">' +
      (lead
        ? '<div class="ap-kpi ap-kpi-lead">' + S.avatarHTML(lead.name, 46) +
          '<div class="ap-lead-txt"><span class="ap-kpi-l">صدرنشین</span><strong>' + E(lead.name) + '</strong><small>' +
          pct(lead.rate) + " برد · " + N(lead.points) + " امتیاز" + (lead.games < 5 ? " · در حال ارزیابی" : "") +
          "</small></div>" + '<div class="ap-lead-ring">' + ring(lead.rate, "#f4cf6a", 58) + "<b>" + cnt(Math.round(lead.rate * 100), 0, "٪") + "</b></div></div>"
        : "") +
      tile("بازی‌ها", cnt(list.length), nd ? N(nd) + " روز فعال" : "") +
      tile("امتیاز توزیع‌شده", cnt(pts), list.length ? "میانگین " + N(pts / list.length, 2) + " در هر بازی" : "") +
      tile("مارس و سیاه مارس", list.length ? cnt(Math.round((mars / list.length) * 1000) / 10, (mars * 1000 / list.length) % 10 ? 1 : 0, "٪") : "—", N(mars) + " بازی") +
      tile("میانگین روزانه", nd ? cnt(Math.round((list.length / nd) * 10) / 10, (list.length * 10 / nd) % 10 ? 1 : 0) : "—", "بازی در هر روز فعال") +
      "</section>"
    );
  }

  function chips() {
    return (
      '<nav class="ap-chips" aria-label="انتخاب بازیکن">' +
      '<button type="button" data-ap-focus="all" class="ap-chip' + (state.focus === "all" ? " on" : "") + '" aria-pressed="' + (state.focus === "all") + '"><span class="ap-chip-all">★</span>همه</button>' +
      S.players
        .map(function (p) {
          var on = state.focus === p;
          return '<button type="button" data-ap-focus="' + E(p) + '" class="ap-chip' + (on ? " on" : "") + '" aria-pressed="' + on + '" style="--c:' + colorOf(p) + '">' + S.avatarHTML(p, 26) + E(first(p)) + "</button>";
        })
        .join("") +
      "</nav>"
    );
  }

  function board(ranked) {
    var rows = ranked
      .map(function (s, i) {
        var medal = s.games ? ["🥇", "🥈", "🥉"][i] || N(i + 1) : "—";
        return (
          '<button type="button" class="ap-row" data-ap-focus="' + E(s.name) + '" style="--c:' + colorOf(s.name) + '">' +
          '<span class="ap-rank">' + medal + "</span>" +
          '<span class="ap-who">' + S.avatarHTML(s.name, 34) + '<span><b>' + E(s.name) + "</b><small>" + N(s.games) + " بازی · " + N(s.points) + " امتیاز</small></span></span>" +
          '<span class="ap-rate"><b>' + pct(s.rate) + '</b><i class="ap-bar"><i style="width:' + (s.rate * 100).toFixed(1) + "%;background:" + colorOf(s.name) + '"></i></i></span>' +
          '<span class="ap-row-meta">' + formDots(s.form) + streakBadge(s.cur) + "</span>" +
          "</button>"
        );
      })
      .join("");
    return card("جدول مقایسه", "فرم ۱۰ بازی اخیر و نوار فعلی؛ روی هر بازیکن بزن تا کارنامه‌اش باز شه", '<div class="ap-board">' + rows + "</div>");
  }

  function spotlight(p, list) {
    var s = playerStats(p, list);
    var c = colorOf(p);
    var opp = S.players
      .filter(function (o) { return o !== p; })
      .map(function (o) {
        var h = pairStats(p, o, list);
        return { o: o, w: h.aw, l: h.bw, t: h.total, r: h.total ? h.aw / h.total : 0 };
      })
      .filter(function (x) { return x.t; });
    var bestOpp = opp.slice().sort(function (a, b) { return b.r - a.r || b.t - a.t; })[0];
    var worstOpp = opp.slice().sort(function (a, b) { return a.r - b.r || b.t - a.t; })[0];
    var winMix = typeMix([s.normal, s.mars, s.black], "برد");
    var lossMix = typeMix([s.lNormal, s.lMars, s.lBlack], "باخت");
    function mini(label, v, sub) {
      return '<div class="ap-mini"><span>' + label + "</span><b>" + v + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>";
    }
    var body =
      '<div class="ap-spot-top" style="--c:' + c + '">' +
      '<div class="ap-spot-ring">' + ring(s.rate, c, 112) + '<div class="ap-spot-ring-txt"><b>' + pct(s.rate) + "</b><small>درصد برد</small></div></div>" +
      '<div class="ap-spot-id">' + S.avatarHTML(p, 52) + "<h3>" + E(p) + "</h3>" + formDots(s.form) + "</div></div>" +
      '<div class="ap-minis">' +
      mini("بازی", N(s.games), N(s.wins) + " برد · " + N(s.losses) + " باخت") +
      mini("امتیاز", N(s.points), s.games ? "میانگین " + N(s.points / s.games, 2) : "") +
      mini("بهترین نوار برد", N(s.best), "نوار فعلی " + (s.cur > 0 ? N(s.cur) + " برد" : s.cur < 0 ? N(-s.cur) + " باخت" : "—")) +
      mini("بعد از برد", s.aw.t ? pct(s.aw.w / s.aw.t) : "—", "بعد از باخت " + (s.al.t ? pct(s.al.w / s.al.t) : "—")) +
      "</div>" +
      (bestOpp
        ? '<div class="ap-opps">' +
          '<div class="ap-opp good"><span>شکار محبوب</span>' + S.avatarHTML(bestOpp.o, 28) + "<b>" + E(first(bestOpp.o)) + "</b><small>" + N(bestOpp.w) + "–" + N(bestOpp.l) + "</small></div>" +
          '<div class="ap-opp bad"><span>حریف سخت</span>' + S.avatarHTML(worstOpp.o, 28) + "<b>" + E(first(worstOpp.o)) + "</b><small>" + N(worstOpp.w) + "–" + N(worstOpp.l) + "</small></div>" +
          "</div>"
        : "") +
      winMix +
      lossMix;
    return card("کارنامه‌ی " + E(first(p)), "", body, "ap-spot");
  }

  function typeMix(vals, word) {
    var t = vals[0] + vals[1] + vals[2];
    if (!t) return "";
    return (
      '<div class="ap-mix"><div class="ap-mix-h"><span>ترکیب ' + word + "‌ها</span><small>" + N(t) + " " + word + "</small></div>" +
      '<div class="ap-stack">' +
      vals
        .map(function (v, i) {
          return v ? '<i style="flex:' + v + ";background:" + TYPE_META[i].color + '" title="' + TYPE_META[i].label + '"></i>' : "";
        })
        .join("") +
      '</div><div class="ap-mix-l">' +
      vals
        .map(function (v, i) {
          return '<span><i style="background:' + TYPE_META[i].color + '"></i>' + TYPE_META[i].label + " " + N(v) + "</span>";
        })
        .join("") +
      "</div></div>"
    );
  }

  function trend(list) {
    var pointsMode = state.trend === "points";
    var acc = {};
    S.players.forEach(function (p) { acc[p] = { v: [0], w: 0, t: 0 }; });
    list.forEach(function (g) {
      S.players.forEach(function (p) {
        var a = acc[p];
        if (pointsMode) {
          a.v.push(a.v[a.v.length - 1] + (g.winner === p ? S.pts(g.type) : 0));
        } else {
          if (involves(g, p)) {
            a.t++;
            if (g.winner === p) a.w++;
          }
          a.v.push(a.t ? (a.w * 100) / a.t : a.v[a.v.length - 1]);
        }
      });
    });
    var focus = state.focus;
    var series = S.players.map(function (p) {
      return { name: p, color: colorOf(p), values: acc[p].v, dim: focus !== "all" && focus !== p };
    });
    var chart = lineChart(series, pointsMode ? { id: "p", area: focus !== "all" } : { id: "r", max: 100, ticks: [0, 50, 100], suffix: "٪", area: focus !== "all" });
    var legend =
      '<div class="ap-legend">' +
      series
        .slice()
        .sort(function (a, b) { return b.values[b.values.length - 1] - a.values[a.values.length - 1]; })
        .map(function (s) {
          var last = s.values[s.values.length - 1];
          return '<span class="' + (s.dim ? "dim" : "") + '"><i style="background:' + s.color + '"></i>' + E(first(s.name)) + "<b>" + (pointsMode ? N(last) : N(last, 0) + "٪") + "</b></span>";
        })
        .join("") +
      "</div>";
    var tabs =
      '<div class="ap-seg ap-seg-sm" role="tablist">' +
      [["points", "امتیاز تجمعی"], ["rate", "درصد برد"]]
        .map(function (t) {
          var on = state.trend === t[0];
          return '<button type="button" role="tab" data-ap-trend="' + t[0] + '" aria-selected="' + on + '" class="' + (on ? "on" : "") + '">' + t[1] + "</button>";
        })
        .join("") +
      "</div>";
    return card("روند", "", tabs + '<div class="ap-chart">' + chart + "</div>" + legend);
  }

  function matrix(list) {
    var P = S.players;
    if (P.length < 2) return "";
    var head = '<div class="ap-mx-c ap-mx-corner"><small>ردیف مقابل ستون</small></div>' +
      P.map(function (p) { return '<div class="ap-mx-c ap-mx-h">' + S.avatarHTML(p, 26) + "<small>" + E(first(p)) + "</small></div>"; }).join("");
    var body = P.map(function (a) {
      return '<div class="ap-mx-c ap-mx-h ap-mx-rh">' + S.avatarHTML(a, 26) + "<small>" + E(first(a)) + "</small></div>" +
        P.map(function (b) {
          if (a === b) return '<div class="ap-mx-c ap-mx-self"></div>';
          var h = pairStats(a, b, list);
          if (!h.total) return '<div class="ap-mx-c ap-mx-none">—</div>';
          var r = h.aw / h.total;
          var tone = r >= 0.5 ? "rgba(244,207,106," + (0.12 + 0.6 * (r - 0.5) * 2).toFixed(2) + ")" : "rgba(196,87,79," + (0.12 + 0.6 * (0.5 - r) * 2).toFixed(2) + ")";
          return '<button type="button" class="ap-mx-c ap-mx-v" data-ap-vs="' + E(a) + "\u0001" + E(b) + '" aria-label="رودررو ' + E(a) + " و " + E(b) + '" style="background:' + tone + '"><b>' + N(r * 100, 0) + "٪</b><small>" + N(h.aw) + "–" + N(h.bw) + "</small></button>";
        }).join("");
    }).join("");
    return card("ماتریس رودررو", "درصد برد بازیکن هر ردیف در برابر بازیکن هر ستون؛ روی هر خانه بزن تا رودرروی کاملش باز بشه", '<div class="ap-mx-wrap"><div class="ap-mx" style="grid-template-columns:repeat(' + (P.length + 1) + ',minmax(54px,1fr))">' + head + body + "</div></div>");
  }

  function types(list, ranked) {
    var tot = [0, 0, 0];
    list.forEach(function (g) {
      var i = g.type === "mars" ? 1 : g.type === "black" ? 2 : 0;
      tot[i]++;
    });
    var all = tot[0] + tot[1] + tot[2];
    if (!all) return "";
    var r = 15.9155, off = 25, arcs = "";
    tot.forEach(function (v, i) {
      if (!v) return;
      var len = (v / all) * 100;
      arcs += '<circle cx="18" cy="18" r="' + r + '" fill="none" stroke="' + TYPE_META[i].color + '" stroke-width="4.2" stroke-dasharray="' + len.toFixed(2) + " " + (100 - len).toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '"/>';
      off -= len;
    });
    var donut =
      '<div class="ap-donut"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="' + r + '" fill="none" stroke="rgba(255,255,255,.05)" stroke-width="4.2"/>' + arcs + "</svg>" +
      '<div class="ap-donut-c"><b>' + N(all) + "</b><small>بازی</small></div></div>" +
      '<ul class="ap-donut-l">' +
      tot.map(function (v, i) {
        return '<li><i style="background:' + TYPE_META[i].color + '"></i><span>' + TYPE_META[i].label + "</span><b>" + pct(v / all) + "</b><small>" + N(v) + "</small></li>";
      }).join("") +
      "</ul>";
    var maxW = 1;
    ranked.forEach(function (s) { maxW = Math.max(maxW, s.wins); });
    var rows = ranked
      .filter(function (s) { return s.wins; })
      .map(function (s) {
        return '<div class="ap-tr"><span>' + E(first(s.name)) + '</span><div class="ap-tr-bar" style="width:' + ((s.wins / maxW) * 100).toFixed(1) + '%">' +
          [s.normal, s.mars, s.black].map(function (v, i) {
            return v ? '<i style="flex:' + v + ";background:" + TYPE_META[i].color + '"><em>' + N(v) + "</em></i>" : "";
          }).join("") + "</div></div>";
      })
      .join("");
    return card("نوع بردها", "سهم برد عادی، مارس و سیاه مارس", '<div class="ap-donut-wrap">' + donut + '</div><div class="ap-trs">' + rows + "</div>");
  }

  function records(list, ranked) {
    var played = ranked.filter(function (s) { return s.games; });
    if (!played.length) return "";
    function top(fn, min) {
      var b = null;
      played.forEach(function (s) {
        if (min && s.games < min) return;
        var v = fn(s);
        if (v > 0 && (!b || v > b.v)) b = { s: s, v: v };
      });
      return b;
    }
    var hunter = null;
    for (var i = 0; i < S.players.length; i++)
      for (var j = 0; j < S.players.length; j++) {
        if (i === j) continue;
        var h = pairStats(S.players[i], S.players[j], list);
        if (h.total < 3) continue;
        var r = h.aw / h.total;
        if (!hunter || r > hunter.r || (r === hunter.r && h.total > hunter.t)) hunter = { p: S.players[i], o: S.players[j], r: r, t: h.total };
      }
    var wall = null;
    played.forEach(function (s) {
      if (s.games < 10) return;
      if (!wall || s.rate > wall.rate) wall = s;
    });
    var bestDay = null;
    played.forEach(function (s) {
      var bk = {};
      list.forEach(function (g) {
        if (!involves(g, s.name)) return;
        var d = (new Date(g.timestamp).getDay() + 1) % 7;
        bk[d] = bk[d] || { w: 0, t: 0 };
        bk[d].t++;
        if (g.winner === s.name) bk[d].w++;
      });
      Object.keys(bk).forEach(function (d) {
        var x = bk[d];
        if (x.t < 3) return;
        var rr = x.w / x.t;
        if (!bestDay || rr > bestDay.r || (rr === bestDay.r && x.t > bestDay.t)) bestDay = { p: s.name, d: +d, r: rr, t: x.t };
      });
    });
    var items = [];
    function add(icon, title, who, value, sub, tone) {
      items.push({ icon: icon, title: title, who: who, value: value, sub: sub, tone: tone || "" });
    }
    var x;
    if ((x = top(function (s) { return s.best; }))) add("🏆", "بیشترین برد متوالی", x.s.name, N(x.v), "برد پشت‌سرهم", "gold");
    if ((x = top(function (s) { return s.cur > 0 ? s.cur : 0; }))) add("🔥", "داغ‌ترین نوار فعلی", x.s.name, N(x.v), "برد پیاپی تا الان", "gold");
    if (hunter) add("🎯", "شکارچی حریف", hunter.p, pct(hunter.r), "مقابل " + first(hunter.o) + " در " + N(hunter.t) + " بازی");
    if (wall) add("🛡️", "دیوار آهنین", wall.name, pct(1 - wall.rate), "نرخ برد حریف‌ها مقابلش");
    if ((x = top(function (s) { return s.mars; }))) add("🔥", "استاد مارس", x.s.name, N(x.v), "برد مارس");
    if ((x = top(function (s) { return s.black; }))) add("💀", "سلطان سیاه مارس", x.s.name, N(x.v), "برد سیاه مارس");
    if ((x = top(function (s) { return s.aw.t >= 5 ? s.aw.w / s.aw.t : 0; }))) add("💪", "بی‌وقفه", x.s.name, pct(x.v), "برد بعد از برد");
    if ((x = top(function (s) { return s.al.t >= 5 ? s.al.w / s.al.t : 0; }))) add("🩹", "بازگشت قهرمانانه", x.s.name, pct(x.v), "برد بعد از باخت");
    if (bestDay) add("📅", "روز طلایی", bestDay.p, WEEK[bestDay.d], pct(bestDay.r) + " برد در " + N(bestDay.t) + " بازی");
    if ((x = top(function (s) { return s.cur < 0 ? -s.cur : 0; }))) add("🥶", "طلسم باخت", x.s.name, N(x.v), "باخت پیاپی تا الان", "cold");
    if ((x = top(function (s) { return s.lMars + s.lBlack; }))) add("☠️", "بیشترین مارس‌شده", x.s.name, N(x.v), "باخت مارس یا سیاه مارس", "cold");
    if (!items.length) return "";
    var html = items
      .map(function (it) {
        return (
          '<article class="ap-rec ' + it.tone + '" style="--c:' + colorOf(it.who) + '">' +
          '<div class="ap-rec-top"><span class="ap-rec-ico">' + it.icon + "</span><small>" + it.title + "</small></div>" +
          '<strong class="ap-rec-v">' + E(it.value) + "</strong>" +
          '<div class="ap-rec-who">' + S.avatarHTML(it.who, 22) + "<b>" + E(first(it.who)) + "</b></div>" +
          '<small class="ap-rec-sub">' + E(it.sub) + "</small>" +
          "</article>"
        );
      })
      .join("");
    return card("تالار افتخار", "", '<div class="ap-recs">' + html + "</div>");
  }

  function activity(list) {
    var t = dayStart(Date.now()), v = [], labels = [];
    for (var i = 13; i >= 0; i--) {
      var d = t - i * DAY;
      var c = 0;
      S.games.forEach(function (g) { if (g.timestamp >= d && g.timestamp < d + DAY) c++; });
      v.push(c);
      labels.push(WEEK[(new Date(d).getDay() + 1) % 7].charAt(0));
    }
    var max = Math.max.apply(null, v.concat([1]));
    var bars = v
      .map(function (c, i) {
        return '<div class="ap-col' + (i === 13 ? " today" : "") + '"><em>' + (c ? N(c) : "") + '</em><i style="height:' + Math.max(c ? 8 : 3, (c / max) * 78).toFixed(1) + '%"></i><small>' + labels[i] + "</small></div>";
      })
      .join("");
    var total = v.reduce(function (a, b) { return a + b; }, 0);
    // نقشه‌ی حرارتی: روز هفته × بازه‌های سه‌ساعته
    var grid = [], hm = 1;
    for (var d2 = 0; d2 < 7; d2++) { grid.push([0, 0, 0, 0, 0, 0, 0, 0]); }
    list.forEach(function (g) {
      var dd = new Date(g.timestamp);
      var r = grid[(dd.getDay() + 1) % 7];
      r[Math.floor(dd.getHours() / 3)]++;
    });
    grid.forEach(function (r) { r.forEach(function (c) { if (c > hm) hm = c; }); });
    var peak = null;
    grid.forEach(function (r, di) { r.forEach(function (c, hi) { if (c && (!peak || c > peak.c)) peak = { c: c, d: di, h: hi }; }); });
    var heat =
      '<div class="ap-heat"><span></span>' +
      ["۰", "۳", "۶", "۹", "۱۲", "۱۵", "۱۸", "۲۱"].map(function (h) { return "<small>" + h + "</small>"; }).join("") +
      grid
        .map(function (r, di) {
          return "<small>" + WEEK[di] + "</small>" +
            r.map(function (c) {
              var a = c ? 0.14 + 0.86 * (c / hm) : 0;
              return '<i style="background:' + (c ? "rgba(244,207,106," + a.toFixed(2) + ")" : "rgba(255,255,255,.035)") + '" title="' + N(c) + '">' + (c ? N(c) : "") + "</i>";
            }).join("");
        })
        .join("") +
      "</div>";
    return card(
      "ریتم بازی",
      "",
      '<div class="ap-act-h"><span>۱۴ روز اخیر</span><b>' + N(total) + " بازی</b></div>" +
        '<div class="ap-cols">' + bars + "</div>" +
        '<div class="ap-act-h"><span>شلوغ‌ترین ساعت‌ها</span>' + (peak ? "<b>" + WEEK[peak.d] + "، ساعت " + N(peak.h * 3) + " تا " + N(peak.h * 3 + 3) + "</b>" : "") + "</div>" +
        heat
    );
  }

  function card(title, sub, body, extra) {
    return (
      '<section class="ap-card ap-reveal ' + (extra || "") + '"><header class="ap-card-h"><h3>' + title + "</h3>" +
      (sub ? "<p>" + sub + "</p>" : "") + "</header>" + body + "</section>"
    );
  }

  // ---------- رندر ----------
  function render() {
    var root = document.getElementById("anPro");
    if (!root || typeof window.__analyticsSource !== "function") return false;
    S = window.__analyticsSource();
    if (state.focus !== "all" && S.players.indexOf(state.focus) < 0) state.focus = "all";
    var list = scoped();
    var html;
    if (!S.players.length) {
      html = head(list) + '<div class="ap-card ap-empty-big"><span>🎲</span><b>هنوز بازیکنی وجود ندارد</b><small>از تب ثبت، بازیکن‌ها و اولین بازی رو اضافه کن.</small></div>';
    } else {
      var ranked = sortedStats(list);
      var body;
      if (!list.length && state.tab !== "patterns")
        body = '<div class="ap-card ap-empty-big"><span>⏳</span><b>در این بازه بازی‌ای نیست</b><small>بازه‌ی «همه» رو امتحان کن.</small></div>';
      else if (state.tab === "players")
        body = chips() + (state.focus === "all" ? board(ranked) : spotlight(state.focus, list) + board(ranked));
      else if (state.tab === "honors")
        body = records(list, ranked) || '<div class="ap-card ap-empty-big"><span>🏆</span><b>هنوز رکوردی ثبت نشده</b></div>';
      else if (state.tab === "patterns")
        body = (list.length ? matrix(list) + types(list, ranked) : "") + activity(list);
      else body = kpis(list, ranked) + trend(list);
      html = '<div class="ap-top">' + head(list) + "</div>" + '<div class="ap-panel ap-tab-' + state.tab + '">' + body + "</div>";
    }
    var key = state.period + "|" + state.tab;
    var intro = key !== state.key;
    var fresh = intro || state.anim === "focus";
    state.key = key;
    state.anim = "";
    root.innerHTML = html;
    root.classList.toggle("ap-calm", !fresh);
    if (intro) countUp(root);
    var cards = root.querySelectorAll(".ap-reveal");
    for (var i = 0; i < cards.length; i++) cards[i].style.animationDelay = Math.min(i * 60, 480) + "ms";
    return true;
  }

  function onClick(e) {
    var t = e.target.closest ? e.target.closest("[data-ap-period],[data-ap-focus],[data-ap-trend],[data-ap-tab],[data-ap-vs]") : null;
    if (!t) return;
    if (t.hasAttribute("data-ap-vs")) { openVersus(t.getAttribute("data-ap-vs").split("\u0001")); return; }
    if (t.hasAttribute("data-ap-tab")) {
      if (state.tab === t.getAttribute("data-ap-tab")) return;
      state.tab = t.getAttribute("data-ap-tab");
      var sc = document.getElementById("analytics");
      if (sc && sc.scrollTop > 0) sc.scrollTop = 0;
    } else if (t.hasAttribute("data-ap-period")) state.period = t.getAttribute("data-ap-period");
    else if (t.hasAttribute("data-ap-trend")) state.trend = t.getAttribute("data-ap-trend");
    else if (t.hasAttribute("data-ap-focus")) {
      var f = t.getAttribute("data-ap-focus");
      state.focus = state.focus === f && f !== "all" ? "all" : f;
      state.anim = "focus";
      if (t.classList.contains("ap-row")) {
        var root = document.getElementById("anPro");
        if (root && root.scrollIntoView) setTimeout(function () { root.scrollIntoView({ block: "start", behavior: "smooth" }); }, 0);
      }
    }
    render();
  }
  /* از خانهٔ ماتریس مستقیم به تب رودررو با همان دو بازیکن */
  function openVersus(p) {
    try { sessionStorage.setItem("patogh_versus", JSON.stringify({ a: p[0], b: p[1] })); } catch (err) {}
    if (window.VersusPro && window.VersusPro._state) {
      window.VersusPro._state.a = p[0];
      window.VersusPro._state.b = p[1];
      window.VersusPro._state.loaded = true;
      window.VersusPro._state.tab = "cmp";
    }
    var nav = document.querySelector('.nav-item[data-page="versus"]') || document.getElementById("tab-versus");
    if (nav) nav.click();
  }

  function onChange(e) {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute("data-ap-pair")) {
      state.pair = Number(e.target.value) || 0;
      render();
    }
  }

  function bind() {
    var root = document.getElementById("anPro");
    if (!root || root.dataset.bound) return;
    root.dataset.bound = "1";
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
  }

  window.AnalyticsPro = {
    render: function () {
      bind();
      return render();
    },
    _state: state,
  };
})();
