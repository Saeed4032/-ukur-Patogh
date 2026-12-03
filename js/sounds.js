/* پاتوق — صداها
   صدای مهره و تاس روی میز چوبی، به‌علاوه‌ی صداهای ثبت/حذف/خطا. */
(function () {
  var root = typeof window !== "undefined" ? window : this;

  var ac = null;
  var master = null;
  var noise = null;

  /* ---------- موتور صدا ---------- */
  function ctx() {
    try {
      if (!ac) {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
        master = ac.createGain();
        master.gain.value = 0.85;
        master.connect(ac.destination);
        var n = (ac.sampleRate * 0.4) | 0;
        noise = ac.createBuffer(1, n, ac.sampleRate);
        var d = noise.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === "suspended") ac.resume();
    } catch (e) {
      return null;
    }
    return ac;
  }

  function out(pan) {
    var g = ac.createGain();
    g.gain.value = 0;
    if (ac.createStereoPanner) {
      var p = ac.createStereoPanner();
      p.pan.value = pan || 0;
      g.connect(p);
      p.connect(master);
    } else {
      g.connect(master);
    }
    return g;
  }

  /* ضربه‌ی نویز (اصطکاک چوب) */
  function burst(t, dur, freq, q, gain, pan) {
    var s = ac.createBufferSource();
    var f = ac.createBiquadFilter();
    var g = out(pan);
    s.buffer = noise;
    s.playbackRate.value = 0.85 + Math.random() * 0.3;
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q || 1;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f);
    f.connect(g);
    s.start(t, Math.random() * 0.15, dur + 0.03);
  }

  /* رزونانس بدنه‌ی چوب */
  function body(t, freq, dur, gain, pan, type) {
    var o = ac.createOscillator();
    var g = out(pan);
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(45, freq * 0.6), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /* ---------- صداهای میز ---------- */
  var sfx = {};

  /* برداشتن مهره */
  sfx.pick = function () {
    if (!ctx()) return;
    var t = ac.currentTime;
    var p = -0.25 + Math.random() * 0.5;
    burst(t, 0.018, 2400 + Math.random() * 600, 1.6, 0.05, p);
    body(t, 820 + Math.random() * 120, 0.028, 0.028, p);
  };

  /* گذاشتن مهره روی میز */
  sfx.place = function (hard) {
    if (!ctx()) return;
    var t = ac.currentTime;
    var p = -0.3 + Math.random() * 0.6;
    var v = hard ? 1 : 0.85;
    burst(t, 0.05, 1500 + Math.random() * 500, 1.1, 0.12 * v, p);
    body(t, 230 + Math.random() * 60, 0.08, 0.09 * v, p, "triangle");
    body(t, 620 + Math.random() * 160, 0.045, 0.06 * v, p);
    burst(t + 0.014, 0.03, 3000, 2, 0.035 * v, p);
  };

  /* خوردن مهره‌ی حریف */
  sfx.capture = function () {
    if (!ctx()) return;
    var t = ac.currentTime;
    var p = -0.2 + Math.random() * 0.4;
    burst(t, 0.03, 2600, 1.4, 0.1, p);
    body(t, 430, 0.07, 0.12, p, "triangle");
    body(t, 160, 0.16, 0.1, p, "triangle");
    burst(t + 0.05, 0.06, 900, 0.9, 0.06, p);
    body(t + 0.075, 300, 0.09, 0.07, p, "triangle");
  };

  /* یک تلنگر تاس */
  sfx.clack = function (vol) {
    if (!ctx()) return;
    var t = ac.currentTime;
    var v = vol || 0.12;
    var p = -0.35 + Math.random() * 0.7;
    burst(t, 0.038, 1700 + Math.random() * 900, 1.5, v, p);
    body(t, 700 + Math.random() * 320, 0.035, v * 0.8, p, "triangle");
    body(t, 190 + Math.random() * 70, 0.06, v * 0.7, p);
  };

  /* تلنگر دوتایی (پرش تاس) */
  sfx.bounce = function (vol) {
    if (!ctx()) return;
    sfx.clack(vol);
    setTimeout(function () {
      sfx.clack(vol * 0.5);
    }, 52 + Math.random() * 30);
    setTimeout(function () {
      sfx.clack(vol * 0.28);
    }, 128 + Math.random() * 45);
  };

  /* نشستن نهایی روی چوب */
  sfx.thud = function (v) {
    if (!ctx()) return;
    var t = ac.currentTime;
    var g = v || 0.05;
    body(t, 118, 0.12, g, 0, "triangle");
    burst(t, 0.04, 340, 0.8, g * 0.8, 0);
  };

  /* تکان دادن تاس‌ها در دست */
  sfx.shake = function () {
    if (!ctx()) return;
    var t = ac.currentTime + 0.005;
    for (var i = 0; i < 5; i++) {
      burst(
        t + i * 0.042 + Math.random() * 0.02,
        0.028,
        1900 + Math.random() * 1500,
        1.7,
        0.03 + Math.random() * 0.022,
        -0.3 + Math.random() * 0.6
      );
    }
  };

  /* ---------- صداهای قدیمی ثبت/حذف ---------- */
  function tone(freq, duration, type, volume) {
    var c = ctx();
    if (!c) return;
    try {
      var oscillator = c.createOscillator();
      var gain = c.createGain();

      oscillator.type = type || "sine";
      oscillator.frequency.value = freq;
      gain.gain.setValueAtTime(volume || 0.12, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);

      oscillator.connect(gain);
      gain.connect(c.destination);
      oscillator.start();
      oscillator.stop(c.currentTime + duration);
    } catch (e) {}
  }

  function winSound() {
    tone(523, 0.08, "sine", 0.18);
    setTimeout(function () {
      tone(659, 0.08, "sine", 0.18);
    }, 80);
    setTimeout(function () {
      tone(784, 0.16, "sine", 0.2);
    }, 160);
  }

  function deleteSound() {
    tone(330, 0.12, "triangle", 0.14);
    setTimeout(function () {
      tone(220, 0.18, "triangle", 0.12);
    }, 100);
  }

  function errorSound() {
    tone(200, 0.14, "square", 0.09);
    setTimeout(function () {
      tone(180, 0.18, "square", 0.07);
    }, 120);
  }

  var toast = document.getElementById("toast");

  if (toast && window.MutationObserver) {
    var lastText = "";

    new MutationObserver(function () {
      var text = toast.innerText || "";
      if (!text || text === lastText) return;
      lastText = text;

      if (text.indexOf("ثبت شد") !== -1) winSound();
      else if (text.indexOf("حذف شد") !== -1) deleteSound();
      else if (toast.classList.contains("bad") || text.indexOf("خطا") !== -1 || text.indexOf("ناموفق") !== -1)
        errorSound();
    }).observe(toast, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  /* ---------- تاس روی تخته ---------- */
  var lastRollAt = 0;

  function diceRoll() {
    var now = Date.now();
    if (now - lastRollAt < 700) return;
    lastRollAt = now;
    sfx.shake();
    setTimeout(function () {
      sfx.bounce(0.13);
    }, 200);
    setTimeout(function () {
      sfx.bounce(0.1);
    }, 510);
    setTimeout(function () {
      sfx.clack(0.06);
      sfx.thud(0.05);
    }, 860);
  }

  var rollBtn = document.getElementById("nardeRoll");
  if (rollBtn) rollBtn.addEventListener("click", diceRoll);

  /* ---------- مهره‌های روی تخته ---------- */
  function snap(felt) {
    var map = {};
    var nodes = felt.querySelectorAll("[data-pt]");
    for (var i = 0; i < nodes.length; i++) {
      var men = nodes[i].querySelectorAll(".narde-man");
      var p0 = 0;
      var p1 = 0;
      for (var j = 0; j < men.length; j++) {
        if (men[j].classList.contains("p0")) p0++;
        else p1++;
      }
      map[nodes[i].getAttribute("data-pt")] = [p0, p1];
    }
    return map;
  }

  function selectedKey(felt) {
    var el = felt.querySelector(".narde-pt.is-sel, .narde-bar.is-sel");
    return el ? el.getAttribute("data-pt") : "";
  }

  function diff(prev, next) {
    var res = { added: 0, removed: 0, bar: 0 };
    for (var k in next) {
      var a = prev[k] || [0, 0];
      var b = next[k];
      var d0 = b[0] - a[0];
      var d1 = b[1] - a[1];
      if (d0 > 0 || d1 > 0) {
        res.added++;
        if (k === "0") res.bar++;
      }
      if (d0 < 0 || d1 < 0) res.removed++;
    }
    return res;
  }

  function bindBoard() {
    var felt = document.getElementById("nardeFelt");
    if (!felt || felt.__sfxBound) return !!felt;
    felt.__sfxBound = true;

    var prev = snap(felt);
    var prevSel = selectedKey(felt);
    var queued = false;
    var lastSound = 0;

    function play(fn) {
      var now = Date.now();
      if (now - lastSound < 90) return;
      lastSound = now;
      fn();
    }

    function check() {
      queued = false;
      if (!felt.isConnected) return;
      var next = snap(felt);
      var sel = selectedKey(felt);
      var d = diff(prev, next);
      prev = next;

      if (d.bar) play(function () {
        sfx.capture();
      });
      else if (d.added) play(function () {
        sfx.place();
      });
      else if (sel && sel !== prevSel) play(function () {
        sfx.pick();
      });
      else if (d.removed) play(function () {
        sfx.pick();
      });

      prevSel = sel;
    }

    new MutationObserver(function () {
      if (queued) return;
      queued = true;
      setTimeout(check, 16);
    }).observe(felt, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    return true;
  }

  function boot() {
    if (bindBoard()) return;
    var tries = 0;
    (function retry() {
      if (bindBoard()) return;
      if (tries++ > 40) return;
      setTimeout(retry, 100);
    })();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  root.PatoghSfx = sfx;
})();
