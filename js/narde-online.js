/* پاتوق — بازی تخته‌نرد با دو گوشی: دعوت، نوبت و خبر زنده.
   تاس و درستی حرکت‌ها کار سرور است (supabase/narde-online.sql)؛
   این فایل فقط پیام می‌برد و می‌آورد و نقاشی تخته با js/narde-board.js است. */
(function () {
  "use strict";
  if (window.NardeOnline) return;

  var sb = null, uid = null, channel = null, live = false, pollT = null, seq = 0;
  var listeners = [], noColor = false;
  var O = { ready: false, missing: false, me: null, people: [], game: null, incoming: [], outgoing: null };

  var ERR = {
    login: "برای بازی آنلاین باید وارد حسابت شوی.",
    nobody: "این بازیکن حساب ندارد.",
    busy: "الان یک بازی آنلاین باز داری.",
    theirbusy: "الان سر یک بازی دیگر است.",
    gone: "این بازی یا دعوت دیگر باز نیست.",
    stale: "بازی جلوتر رفته بود، تخته تازه شد.",
    illegal: "سرور این حرکت را قبول نکرد."
  };

  function emit(type, row) {
    banner();
    listeners.forEach(function (f) { try { f(type, row); } catch (e) { console.error("narde-online", e); } });
  }
  function nameOf(id) {
    for (var i = 0; i < O.people.length; i++) if (O.people[i].id === id) return O.people[i].name || "بازیکن";
    return "بازیکن";
  }
  function rival(g) { return g.host === uid ? g.guest : g.host; }
  function isMissing(e) {
    return !!e && (e.code === "PGRST205" || e.code === "PGRST202" || e.code === "42P01" || e.code === "42883");
  }
  function fail(e) {
    var m = String((e && e.message) || "").match(/narde:(\w+)/);
    var out = new Error(m && ERR[m[1]] ? ERR[m[1]] : isMissing(e) ? "بازی آنلاین هنوز روی سرور فعال نشده." : "اتصال به سرور برقرار نشد. دوباره بزن.");
    out.code = m ? m[1] : isMissing(e) ? "missing" : "net";
    return out;
  }
  function wait(p) {
    return window.withTimeout ? window.withTimeout(p, 12000, "narde") : Promise.resolve(p);
  }
  function one(d) { return Array.isArray(d) ? d[0] : d; }
  function rpc(fn, args) {
    if (!sb || !uid) return Promise.reject(fail({ message: "narde:login" }));
    return wait(sb.rpc(fn, args)).then(function (r) {
      if (r.error) throw r.error;
      var row = one(r.data);
      take(row);
      return row;
    }).catch(function (e) { throw e.code && ERR[e.code] ? e : fail(e); });
  }

  /* هر ردیفی که می‌رسد، از هر راهی، از همین‌جا رد می‌شود */
  var seen = {};
  function take(row) {
    if (!row || !row.id || !uid) return;
    if (seen[row.id] !== undefined && row.ver < seen[row.id]) return;
    var fresh = seen[row.id] !== row.ver;
    seen[row.id] = row.ver;
    seq++;
    O.incoming = O.incoming.filter(function (g) { return g.id !== row.id; });
    if (O.outgoing && O.outgoing.id === row.id && row.status !== "invited") {
      if (row.status === "cancelled" && row.left_by && row.left_by !== uid) O.note = nameOf(rival(row)) + " الان نمی‌تواند بازی کند.";
      O.outgoing = null;
    }
    if (row.status === "invited") {
      if (Date.now() - Date.parse(row.updated_at) < 3600000) {
        if (row.host === uid) O.outgoing = row; else O.incoming.push(row);
      }
    } else if (row.status === "playing") {
      O.game = row;
    } else if (O.game && O.game.id === row.id) {
      O.game = null;
    }
    if (fresh) emit("row", row);
    plan();
  }

  function refresh() {
    if (!sb || !uid) return Promise.resolve();
    var who = uid, at = seq;
    return wait(sb.from("narde_games").select("*").in("status", ["invited", "playing"])).then(function (r) {
      if (who !== uid) return;
      if (r.error) {
        if (isMissing(r.error)) { O.missing = true; O.ready = true; emit("state"); }
        return;
      }
      var was = O.missing || !O.ready;
      O.missing = false;
      O.ready = true;
      var rows = r.data || [], ids = {};
      rows.forEach(function (g) { ids[g.id] = 1; });
      var lost = at === seq && O.game && !ids[O.game.id] ? O.game.id : null;
      if (at === seq) {
        O.incoming = O.incoming.filter(function (g) { return ids[g.id]; });
        if (O.outgoing && !ids[O.outgoing.id]) O.outgoing = null;
      }
      rows.forEach(take);
      if (was) { listen(); emit("state"); }
      if (lost) return wait(sb.from("narde_games").select("*").eq("id", lost)).then(function (q) {
        if (q.data && q.data[0]) take(q.data[0]);
        else if (O.game && O.game.id === lost) { O.game = null; emit("state"); }
      });
    }).catch(function () {}).then(plan);
  }

  function loadPeople() {
    if (!sb || !uid || O.missing) return Promise.resolve();
    return wait(sb.rpc("narde_people")).then(function (r) {
      if (r.error) { if (isMissing(r.error)) O.missing = true; return; }
      O.people = r.data || [];
      O.people.forEach(function (p) { if (p.me) O.me = p; });
      emit("state");
    }).catch(function () {});
  }

  function listen() {
    if (!sb || !uid || O.missing) return;
    if (channel) { try { sb.removeChannel(channel); } catch (e) {} }
    live = false;
    var c = sb.channel("narde-" + uid);
    channel = c;
    ["host", "guest"].forEach(function (side) {
      c.on("postgres_changes", { event: "*", schema: "public", table: "narde_games", filter: side + "=eq." + uid }, function (p) {
        if (p && p.new && p.new.id) {
          if (!O.people.some(function (x) { return x.id === rival(p.new); })) loadPeople();
          take(p.new);
        }
      });
    });
    c.subscribe(function (st) {
      if (channel !== c) return;
      live = st === "SUBSCRIBED";
      if (live) refresh();
      else plan();
    });
  }

  /* اگر خبر زنده قطع باشد، خودمان سر می‌زنیم؛ وصل هم باشد، گاهی برای اطمینان */
  function plan() {
    clearTimeout(pollT);
    if (!uid || O.missing || document.hidden) return;
    var busy = O.game || O.outgoing;
    pollT = setTimeout(refresh, busy ? (live ? 6000 : 2500) : (live ? 90000 : 25000));
  }

  /* ---------- نوار خبر: دعوت، یا بازی بازِ منتظر ---------- */
  var bar = null, hushed = {};
  function onTable() { return document.documentElement.classList.contains("narde-on"); }
  function goTable() {
    var t = document.getElementById("tab-narde");
    if (t && !onTable()) t.click();
  }
  function banner() {
    var g = O.incoming[0], text = "", yes = "", no = "";
    if (g) {
      text = nameOf(g.host) + " به تخته دعوتت کرده";
      yes = "بازی می‌کنم"; no = "الان نه";
    } else if (O.game && !onTable() && !hushed[O.game.id]) {
      text = "بازی‌ات با " + nameOf(rival(O.game)) + " باز است";
      yes = "برو سر تخته"; no = "بعداً";
      g = O.game;
    }
    if (!text) { if (bar) bar.hidden = true; return; }
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "nb-call";
      bar.setAttribute("role", "alert");
      bar.innerHTML = '<span class="nb-call-av"></span><b></b><button type="button" class="is-yes"></button><button type="button" class="is-no"></button>';
    }
    var home = onTable() ? document.getElementById("nbApp") : document.body;
    if (home && bar.parentNode !== home) home.appendChild(bar);
    var b = bar.querySelectorAll("button"), who = nameOf(rival(g));
    bar.querySelector("b").textContent = text;
    bar.querySelector(".nb-call-av").innerHTML = window.__avatarHTML ? window.__avatarHTML(who, 34) : "";
    b[0].textContent = yes;
    b[1].textContent = no;
    b[0].disabled = b[1].disabled = false;
    b[0].onclick = function () {
      if (g.status === "playing") { goTable(); banner(); return; }
      b[0].disabled = b[1].disabled = true;
      O.answer(g.id, true).then(goTable, oops);
    };
    b[1].onclick = function () {
      if (g.status === "playing") { hushed[g.id] = 1; banner(); return; }
      b[0].disabled = b[1].disabled = true;
      O.answer(g.id, false).catch(oops);
    };
    bar.hidden = false;
  }
  function oops(e) {
    if (e.code === "gone") O.incoming = [];
    if (window.message) window.message(e.message, true);
    banner();
    refresh();
  }
  new MutationObserver(banner).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  /* ---------- ورود و خروج از حساب ---------- */
  function setUser(id) {
    if (id === uid) return;
    uid = id;
    seen = {};
    if (channel) { try { sb.removeChannel(channel); } catch (e) {} channel = null; }
    live = false;
    O.ready = false; O.missing = false; O.me = null; O.people = []; O.game = null; O.incoming = []; O.outgoing = null;
    clearTimeout(pollT);
    emit("state");
    if (uid) refresh().then(loadPeople);
  }
  function hook() {
    if (sb) return;
    if (!window.__sb) { setTimeout(hook, 700); return; }
    sb = window.__sb;
    sb.auth.onAuthStateChange(function (ev, s) {
      var id = s && s.user ? s.user.id : null;
      setTimeout(function () { setUser(id); }, 0);
    });
    sb.auth.getSession().then(function (r) {
      if (r.data && r.data.session) setUser(r.data.session.user.id);
    }).catch(function () {});
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(); });
  window.addEventListener("online", function () { refresh(); });

  O.on = function (f) { listeners.push(f); };
  O.uid = function () { return uid; };
  O.nameOf = nameOf;
  O.rival = rival;
  O.refresh = refresh;
  O.reload = function () { O.missing = false; return refresh().then(loadPeople); };
  O.invite = function (id, rules, color) {
    O.note = "";
    if (noColor || (color !== "white" && color !== "black" && color !== "random")) return rpc("narde_invite", { opponent: id, p_rules: rules });
    /* اگر سرور هنوز انتخاب رنگ را ندارد، همان دعوت قبلی (رنگ با قرعه) */
    return rpc("narde_invite", { opponent: id, p_rules: rules, p_color: color }).catch(function (e) {
      if (e.code !== "missing") throw e;
      noColor = true;
      return rpc("narde_invite", { opponent: id, p_rules: rules });
    });
  };
  O.answer = function (id, ok) { return rpc("narde_answer", { game: id, ok: ok }); };
  O.leave = function (id) { return rpc("narde_leave", { game: id }); };
  O.openRoll = function (id) { return rpc("narde_open_roll", { game: id }); };
  O.roll = function (id, ver) { return rpc("narde_roll", { game: id, p_ver: ver }); };
  O.play = function (id, ver, moves) { return rpc("narde_play", { game: id, p_ver: ver, moves: moves }); };
  window.NardeOnline = O;
  hook();

  /* وقتی تب «بازی آنلاین» بار اول در این صفحه باز می‌شود، اول برگهٔ «بازی تازه»
     می‌آید تا نوع بازی (دونفره، با کامپیوتر، آنلاین) و قواعد انتخاب شود.
     اگر بازی آنلاینِ بازی‌شده‌ای هست، خودش باز می‌شود و این برگه را می‌بندد. */
  (function () {
    var done = false;
    function check() {
      if (done) return;
      var pg = document.getElementById("narde");
      if (!pg || !pg.classList.contains("active")) return;
      var field = document.getElementById("nbField");
      if (!field || field.children.length < 24) return;
      done = true;
      mo.disconnect();
      if (O.game) return;
      var sheet = document.getElementById("nbSheet");
      var fresh = document.getElementById("nbNew");
      if (sheet && sheet.hidden && fresh) setTimeout(function () {
        if (sheet.hidden && !O.game) fresh.click();
      }, 0);
    }
    var mo = new MutationObserver(check);
    mo.observe(document.documentElement, { attributes: true, childList: true, subtree: true, attributeFilter: ["class", "hidden"] });
    check();
  })();
})();
