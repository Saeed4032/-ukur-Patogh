/* پاتوق — چت و پیام صوتی بین دو بازیکنِ بازی آنلاین تخته‌نرد.
   متن‌ها در جدول narde_chat و صداها در مخزن narde-voice می‌مانند (supabase/narde-chat.sql).
   فقط وقتی بازی آنلاین باز است و تخته جلوی چشم است، دکمهٔ چت دیده می‌شود. */
(function () {
  "use strict";
  if (window.NardeChat) return;

  var BUCKET = "narde-voice", MAX_SEC = 60, MAX_TXT = 300;
  var QUICK = ["سلام 👋", "خوب زدی 👏", "شانس آوردی 😅", "زود باش ⏳", "😂", "دست خوش 🤝"];

  var O = null, sb = null;
  var gid = null, msgs = [], lastId = 0, unread = 0, open = false, missing = false;
  var chan = null, live = false, pollT = null, urls = {};
  var ui = null, rec = null;

  function $(id) { return document.getElementById(id); }
  function esc(t) { var d = document.createElement("i"); d.textContent = t == null ? "" : String(t); return d.innerHTML; }
  function fa(n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function clock(s) { s = Math.max(0, Math.round(s)); return fa(Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2)); }
  function hhmm(t) { var d = new Date(t); return fa(("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2)); }
  function isMissing(e) { return !!e && (e.code === "PGRST205" || e.code === "42P01" || /narde_chat/.test(e.message || "") && /exist|schema cache/.test(e.message || "")); }
  function toast(t) { if (window.message) window.message(t, true); }

  /* ---------- رابط ---------- */
  function build() {
    if (ui) return true;
    var top = document.querySelector("#narde .nb-top"), app = $("nbApp");
    if (!top || !app) return false;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "nbChatBtn";
    btn.className = "nb-icon nb-chat-btn";
    btn.setAttribute("aria-label", "چت با حریف");
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 5.5h16v10.5H9.5L5 19.5V16H4z"/></svg><i class="nb-chat-badge" hidden></i>';
    top.appendChild(btn);

    var pop = document.createElement("div");
    pop.className = "nb-chat-pop";
    pop.hidden = true;
    app.appendChild(pop);

    var box = document.createElement("section");
    box.className = "nb-chat";
    box.id = "nbChat";
    box.hidden = true;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "چت بازی");
    box.innerHTML =
      '<header class="nb-chat-head"><span class="nb-chat-av"></span><b class="nb-chat-who"></b>' +
        '<button type="button" class="nb-icon nb-chat-x" aria-label="بستن چت">✕</button></header>' +
      '<div class="nb-chat-list" aria-live="polite"></div>' +
      '<div class="nb-chat-quick">' + QUICK.map(function (q) { return '<button type="button">' + esc(q) + "</button>"; }).join("") + "</div>" +
      '<form class="nb-chat-form" autocomplete="off">' +
        '<button type="button" class="nb-chat-mic" aria-label="ضبط پیام صوتی"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg></button>' +
        '<input type="text" maxlength="' + MAX_TXT + '" placeholder="پیام بنویس…" enterkeyhint="send">' +
        '<button type="submit" class="nb-chat-send" aria-label="فرستادن"><svg viewBox="0 0 24 24"><path d="M20 12 4 4.5l2.8 7.5L4 19.5z"/></svg></button>' +
        '<div class="nb-chat-rec" hidden><i class="nb-chat-dot"></i><b class="nb-chat-time">۰:۰۰</b><span>در حال ضبط…</span>' +
          '<button type="button" class="nb-chat-cancel">لغو</button><button type="button" class="nb-chat-done">فرستادن</button></div>' +
      "</form>";
    app.appendChild(box);

    ui = {
      btn: btn, badge: btn.querySelector(".nb-chat-badge"), pop: pop, box: box,
      list: box.querySelector(".nb-chat-list"), who: box.querySelector(".nb-chat-who"), av: box.querySelector(".nb-chat-av"),
      form: box.querySelector("form"), input: box.querySelector("input"), mic: box.querySelector(".nb-chat-mic"),
      rec: box.querySelector(".nb-chat-rec"), time: box.querySelector(".nb-chat-time")
    };
    btn.addEventListener("click", function () { setOpen(!open); });
    pop.addEventListener("click", function () { setOpen(true); });
    box.querySelector(".nb-chat-x").addEventListener("click", function () { setOpen(false); });
    ui.form.addEventListener("submit", function (e) { e.preventDefault(); sendText(ui.input.value); });
    box.querySelector(".nb-chat-quick").addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) sendText(b.textContent);
    });
    ui.mic.addEventListener("click", startRec);
    box.querySelector(".nb-chat-cancel").addEventListener("click", function () { stopRec(false); });
    box.querySelector(".nb-chat-done").addEventListener("click", function () { stopRec(true); });
    ui.list.addEventListener("click", function (e) {
      var b = e.target.closest(".nb-voice");
      if (b) play(b);
    });
    return true;
  }

  function onBoard() { return document.documentElement.classList.contains("narde-on") || ($("narde") && $("narde").classList.contains("active")); }

  function sync() {
    var g = O && O.game;
    var want = g && g.status === "playing" ? g.id : null;
    if (want !== gid) switchGame(want);
    if (!build()) return;
    var show = !!gid && onBoard();
    ui.btn.hidden = !show;
    document.querySelector("#narde .nb-top").classList.toggle("has-chat", show);
    if (!show) { if (open) setOpen(false); ui.pop.hidden = true; }
    if (gid) {
      var who = O.nameOf(O.rival(g));
      ui.who.textContent = who;
      ui.av.innerHTML = window.__avatarHTML ? window.__avatarHTML(who, 30) : "";
    }
  }

  function setOpen(v) {
    if (!ui) return;
    open = !!v && !!gid;
    ui.box.hidden = !open;
    ui.btn.classList.toggle("is-on", open);
    if (open) {
      unread = 0;
      badge();
      ui.pop.hidden = true;
      paint(true);
      if (missing) note("چت هنوز روی سرور فعال نشده؛ اسکریپت narde-chat.sql را در Supabase اجرا کن.");
    } else if (rec) stopRec(false);
  }

  function badge() {
    if (!ui) return;
    ui.badge.hidden = !unread;
    ui.badge.textContent = unread > 9 ? "۹+" : fa(unread);
  }

  function note(t) {
    if (!ui) return;
    var n = ui.list.querySelector(".nb-chat-note");
    if (!n) { n = document.createElement("p"); n.className = "nb-chat-note"; ui.list.appendChild(n); }
    n.textContent = t;
  }

  function bubble(m) {
    var mine = m.sender === O.uid();
    var body = m.kind === "voice"
      ? '<button type="button" class="nb-voice" data-path="' + esc(m.audio_path) + '" data-dur="' + (m.dur || 0) + '"><i class="nb-voice-ic">▶</i><span class="nb-voice-bar"><span></span></span><b>' + clock(m.dur || 0) + "</b></button>"
      : '<p>' + esc(m.body) + "</p>";
    return '<div class="nb-chat-msg' + (mine ? " is-me" : "") + (m.pending ? " is-pending" : "") + '" data-id="' + esc(m.id) + '">' + body + "<small>" + hhmm(m.created_at) + (m.pending ? " ⋯" : "") + "</small></div>";
  }

  function paint(scroll) {
    if (!ui || !open) return;
    var near = ui.list.scrollHeight - ui.list.scrollTop - ui.list.clientHeight < 60;
    ui.list.innerHTML = msgs.length ? msgs.map(bubble).join("") : '<p class="nb-chat-empty">هنوز پیامی نیست. یک سلام بفرست یا با میکروفون پیام صوتی بگذار.</p>';
    if (scroll || near) ui.list.scrollTop = ui.list.scrollHeight;
  }

  function popup(m) {
    if (!ui || open || ui.btn.hidden) return;
    ui.pop.innerHTML = "<b>" + esc(O.nameOf(m.sender)) + "</b><span>" + (m.kind === "voice" ? "🎤 پیام صوتی" : esc(m.body)) + "</span>";
    ui.pop.hidden = false;
    clearTimeout(ui.popT);
    ui.popT = setTimeout(function () { ui.pop.hidden = true; }, 4500);
    try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {}
  }

  /* ---------- داده ---------- */
  function add(rows, quiet) {
    var fresh = [];
    rows.forEach(function (r) {
      if (!r || r.game !== gid) return;
      if (msgs.some(function (m) { return m.id === r.id; })) return;
      var k = -1;
      if (r.sender === O.uid()) {
        for (var i = 0; i < msgs.length; i++) {
          var p = msgs[i];
          if (p.pending && p.kind === r.kind && (p.body || "") === (r.body || "") && (p.audio_path || "") === (r.audio_path || "")) { k = i; break; }
        }
      }
      if (k >= 0) msgs[k] = r; else { msgs.push(r); fresh.push(r); }
      if (r.id > lastId) lastId = r.id;
    });
    msgs.sort(function (a, b) { return (a.pending ? 1e15 : a.id) - (b.pending ? 1e15 : b.id); });
    if (msgs.length > 150) msgs = msgs.slice(-150);
    if (!quiet) fresh.forEach(function (r) {
      if (r.sender === O.uid()) return;
      if (!open) { unread++; badge(); popup(r); }
    });
    paint(false);
  }

  function load(full) {
    if (!gid || !sb || missing) return Promise.resolve();
    var game = gid;
    var q = sb.from("narde_chat").select("*").eq("game", game).order("id", { ascending: true }).limit(150);
    if (!full && lastId) q = q.gt("id", lastId);
    return q.then(function (r) {
      if (game !== gid) return;
      if (r.error) {
        if (isMissing(r.error)) { missing = true; if (open) note("چت هنوز روی سرور فعال نشده؛ اسکریپت narde-chat.sql را در Supabase اجرا کن."); }
        return;
      }
      add(r.data || [], full);
    }).catch(function () {});
  }

  function listen() {
    unlisten();
    if (!gid || !sb || missing) return;
    var game = gid;
    var c = sb.channel("narde-chat-" + game);
    chan = c;
    c.on("postgres_changes", { event: "INSERT", schema: "public", table: "narde_chat", filter: "game=eq." + game }, function (p) {
      if (chan === c && p && p.new) add([p.new]);
    });
    c.subscribe(function (st) {
      if (chan !== c) return;
      live = st === "SUBSCRIBED";
      if (live) load(false);
    });
    poll();
  }
  function unlisten() {
    clearTimeout(pollT);
    if (chan) { try { sb.removeChannel(chan); } catch (e) {} }
    chan = null;
    live = false;
  }
  function poll() {
    clearTimeout(pollT);
    if (!gid || missing) return;
    pollT = setTimeout(function () {
      if (!document.hidden) load(false);
      poll();
    }, live ? 15000 : (open ? 3000 : 6000));
  }

  function switchGame(id) {
    unlisten();
    if (rec) stopRec(false);
    gid = id;
    msgs = [];
    lastId = 0;
    unread = 0;
    missing = false;
    urls = {};
    badge();
    if (ui) { ui.pop.hidden = true; ui.list.innerHTML = ""; }
    if (!gid) { if (open) setOpen(false); return; }
    load(true).then(listen);
  }

  function insert(row) {
    var temp = { id: "t" + Date.now(), game: gid, sender: O.uid(), kind: row.kind, body: row.body || null, audio_path: row.audio_path || null, dur: row.dur || null, created_at: new Date().toISOString(), pending: true };
    msgs.push(temp);
    paint(true);
    var game = gid;
    return sb.from("narde_chat").insert(row).select().single().then(function (r) {
      if (r.error) throw r.error;
      if (game === gid) add([r.data], true);
    }).catch(function (e) {
      msgs = msgs.filter(function (m) { return m !== temp; });
      paint(false);
      if (isMissing(e)) { missing = true; note("چت هنوز روی سرور فعال نشده؛ اسکریپت narde-chat.sql را در Supabase اجرا کن."); }
      else toast("پیام نرفت. اتصال را چک کن و دوباره بفرست.");
    });
  }

  function sendText(t) {
    t = String(t || "").trim().slice(0, MAX_TXT);
    if (!t || !gid || !sb) return;
    if (missing) { note("چت هنوز روی سرور فعال نشده؛ اسکریپت narde-chat.sql را در Supabase اجرا کن."); return; }
    ui.input.value = "";
    insert({ game: gid, sender: O.uid(), kind: "text", body: t });
  }

  /* ---------- پیام صوتی ---------- */
  function pickType() {
    var MR = window.MediaRecorder;
    if (!MR || !MR.isTypeSupported) return "";
    var list = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"];
    for (var i = 0; i < list.length; i++) if (MR.isTypeSupported(list[i])) return list[i];
    return "";
  }

  function startRec() {
    if (rec || !gid) return;
    if (missing) { note("چت هنوز روی سرور فعال نشده؛ اسکریپت narde-chat.sql را در Supabase اجرا کن."); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
      toast("این مرورگر ضبط صدا را پشتیبانی نمی‌کند.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
      var type = pickType();
      var mr;
      try { mr = type ? new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream); }
      catch (e) { mr = new MediaRecorder(stream); }
      var r = { mr: mr, stream: stream, parts: [], t0: Date.now(), send: false };
      rec = r;
      mr.ondataavailable = function (e) { if (e.data && e.data.size) r.parts.push(e.data); };
      mr.onstop = function () { finishRec(r); };
      mr.start(250);
      ui.rec.hidden = false;
      ui.form.classList.add("is-rec");
      ui.time.textContent = clock(0);
      r.tick = setInterval(function () {
        var s = (Date.now() - r.t0) / 1000;
        ui.time.textContent = clock(s);
        if (s >= MAX_SEC) stopRec(true);
      }, 250);
    }).catch(function () {
      toast("اجازهٔ میکروفون داده نشد. از تنظیمات مرورگر اجازه بده.");
    });
  }

  function stopRec(send) {
    var r = rec;
    if (!r) return;
    rec = null;
    r.send = !!send;
    r.dur = Math.min(MAX_SEC, (Date.now() - r.t0) / 1000);
    clearInterval(r.tick);
    if (ui) { ui.rec.hidden = true; ui.form.classList.remove("is-rec"); }
    try { if (r.mr.state !== "inactive") r.mr.stop(); else finishRec(r); } catch (e) { finishRec(r); }
  }

  function finishRec(r) {
    if (r.done) return;
    r.done = true;
    r.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    if (!r.send || !gid) return;
    if (r.dur < 0.7) { toast("پیام صوتی خیلی کوتاه بود."); return; }
    var type = (r.mr.mimeType || r.parts[0] && r.parts[0].type || "audio/webm").split(";")[0];
    var blob = new Blob(r.parts, { type: type });
    var ext = /mp4|aac|m4a/.test(type) ? "m4a" : /ogg/.test(type) ? "ogg" : "webm";
    var path = gid + "/" + O.uid() + "/" + Date.now() + "." + ext;
    var dur = Math.round(r.dur);
    var game = gid;
    var temp = { id: "t" + Date.now(), game: gid, sender: O.uid(), kind: "voice", audio_path: path, dur: dur, created_at: new Date().toISOString(), pending: true };
    msgs.push(temp);
    paint(true);
    urls[path] = URL.createObjectURL(blob);
    sb.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false }).then(function (res) {
      if (res.error) throw res.error;
      if (game !== gid) return;
      msgs = msgs.filter(function (m) { return m !== temp; });
      return insert({ game: game, sender: O.uid(), kind: "voice", audio_path: path, dur: dur });
    }).catch(function (e) {
      msgs = msgs.filter(function (m) { return m !== temp; });
      paint(false);
      var bad = /bucket|not found/i.test((e && e.message) || "");
      if (bad) note("پیام صوتی هنوز روی سرور فعال نشده؛ اسکریپت narde-chat.sql را در Supabase اجرا کن.");
      else toast("پیام صوتی نرفت. دوباره امتحان کن.");
    });
  }

  var player = null, playing = null;
  function play(btn) {
    var path = btn.getAttribute("data-path");
    if (playing === btn && player && !player.paused) { player.pause(); return; }
    if (player) { player.pause(); }
    if (playing) reset(playing);
    playing = btn;
    btn.classList.add("is-loading");
    getUrl(path).then(function (u) {
      if (playing !== btn) return;
      player = new Audio(u);
      player.onplay = function () { btn.classList.remove("is-loading"); btn.classList.add("is-play"); btn.querySelector(".nb-voice-ic").textContent = "❚❚"; };
      player.onpause = player.onended = function () { reset(btn); };
      player.ontimeupdate = function () {
        var d = player.duration && isFinite(player.duration) ? player.duration : +btn.getAttribute("data-dur") || 1;
        btn.querySelector(".nb-voice-bar span").style.width = Math.min(100, player.currentTime / d * 100) + "%";
        btn.querySelector("b").textContent = clock(player.currentTime);
      };
      return player.play();
    }).catch(function () {
      reset(btn);
      toast("پخش پیام صوتی ممکن نشد.");
    });
  }
  function reset(btn) {
    btn.classList.remove("is-play", "is-loading");
    btn.querySelector(".nb-voice-ic").textContent = "▶";
    btn.querySelector(".nb-voice-bar span").style.width = "0";
    btn.querySelector("b").textContent = clock(+btn.getAttribute("data-dur") || 0);
    if (playing === btn) playing = null;
  }
  function getUrl(path) {
    if (urls[path]) return Promise.resolve(urls[path]);
    return sb.storage.from(BUCKET).createSignedUrl(path, 3600).then(function (r) {
      if (r.error || !r.data) throw r.error || new Error("no url");
      urls[path] = r.data.signedUrl;
      return urls[path];
    });
  }

  /* ---------- راه‌اندازی ---------- */
  function hook() {
    O = window.NardeOnline;
    if (!O || !window.__sb) { setTimeout(hook, 800); return; }
    sb = window.__sb;
    O.on(function () { sync(); });
    new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", function () { if (!document.hidden && gid) load(false); });
    setInterval(sync, 3000);
    sync();
  }
  window.NardeChat = { open: function () { setOpen(true); }, close: function () { setOpen(false); } };
  hook();
})();
