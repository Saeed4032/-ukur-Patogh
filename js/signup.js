(function () {
  function initSignupForm() {
    if (document.getElementById("supaSignupOverlay")) return;
    var authOverlay = document.getElementById("supaAuthOverlay");
    if (!authOverlay) return;

    var overlay = document.createElement("div");
    overlay.id = "supaSignupOverlay";
    overlay.className = "login-overlay";
    overlay.style.display = "none";
    overlay.innerHTML =
      '<div class="login-card" role="dialog" aria-labelledby="signupTitle">' +
      '<div class="login-brand">' +
      '<div class="login-logo"><img src="img/logo-crane.jpg" alt="" aria-hidden="true"></div>' +
      '<h1 class="login-title" id="signupTitle">پاتوق تخته‌نرد</h1>' +
      '<p class="login-sub">ساخت حساب جدید</p>' +
      "</div>" +
      '<div class="login-form">' +
      '<label class="login-field"><span class="login-label">شماره موبایل</span>' +
      '<span class="login-input"><span class="login-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18h3"/></svg></span><input id="signupPhone" type="tel" inputmode="numeric" placeholder="۰۹۱۲۳۴۵۶۷۸۹" autocomplete="tel" enterkeyhint="next" dir="auto"></span></label>' +
      '<label class="login-field"><span class="login-label">نام نمایشی</span>' +
      '<span class="login-input"><span class="login-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c1-4 3.2-6 8-6s7 2 8 6"/><circle cx="12" cy="8" r="4"/><path d="M15.5 4.5l2-2M17.5 6.5l2.5-.5"/></svg></span><input id="signupName" type="text" placeholder="مثلاً علی جان" maxlength="30" autocomplete="nickname" enterkeyhint="next" dir="auto"></span></label>' +
      '<label class="login-field"><span class="login-label">رمز عبور</span>' +
      '<span class="login-input"><span class="login-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg></span><input id="signupPass" type="password" placeholder="حداقل ۶ کاراکتر" autocomplete="new-password" enterkeyhint="next" dir="auto"></span></label>' +
      '<label class="login-field"><span class="login-label">تکرار رمز عبور</span>' +
      '<span class="login-input"><span class="login-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg></span><input id="signupPass2" type="password" placeholder="همون رمز، دوباره" autocomplete="new-password" enterkeyhint="go" dir="auto"></span></label>' +
      '<div id="signupErr" class="login-msg" role="alert" style="display:none"></div>' +
      '<button id="signupSubmit" class="login-btn primary">ساختن حساب</button>' +
      '<button id="signupCancel" class="login-btn ghost">بازگشت به ورود</button>' +
      "</div></div>";
    document.body.appendChild(overlay);

    var signupBtn = document.getElementById("supaSignup");
    var cancelBtn = document.getElementById("signupCancel");
    var submitBtn = document.getElementById("signupSubmit");
    var errBox = document.getElementById("signupErr");

    if (signupBtn) {
      signupBtn.onclick = function () {
        authOverlay.style.display = "none";
        overlay.style.display = "flex";
        errBox.style.display = "none";
      };
    }

    /* Enter: خانهٔ بعدی، و در آخری ساختن حساب */
    var order = ["signupPhone", "signupName", "signupPass", "signupPass2"];
    order.forEach(function (id, i) {
      var f = document.getElementById(id);
      if (f && f.addEventListener)
        f.addEventListener("keydown", function (ev) {
          if (ev.key !== "Enter") return;
          ev.preventDefault();
          var nx = order[i + 1] && document.getElementById(order[i + 1]);
          if (nx && nx.focus) nx.focus();
          else submitBtn.click();
        });
    });

    cancelBtn.onclick = function () {
      overlay.style.display = "none";
      authOverlay.style.display = "flex";
    };
    submitBtn.onclick = async function () {
      var phone = String(document.getElementById("signupPhone").value || "")
        .replace(/[۰-۹]/g, function (d) {
          return String(d.charCodeAt(0) - 1776);
        })
        .replace(/[٠-٩]/g, function (d) {
          return String(d.charCodeAt(0) - 1632);
        })
        .trim();
      var name = document.getElementById("signupName").value.trim();
      var pass = document.getElementById("signupPass").value;
      var pass2 = document.getElementById("signupPass2").value;

      function showErr(msg) {
        errBox.style.background = "rgba(170,80,75,.15)";
        errBox.style.borderColor = "var(--danger)";
        errBox.style.color = "#f8d8d6";
        errBox.textContent = msg;
        errBox.style.display = "block";
      }
      function showOk(msg) {
        errBox.style.background = "rgba(84,139,103,.15)";
        errBox.style.borderColor = "var(--success)";
        errBox.style.color = "#d8f0e0";
        errBox.textContent = msg;
        errBox.style.display = "block";
      }

      errBox.style.display = "none";

      if (!/^0\d{10}$/.test(phone)) return showErr("شماره باید با ۰ شروع بشه و ۱۱ رقم باشه");
      if (!name) return showErr("نام نمایشی رو وارد کن");
      if (
        window.__playerNames &&
        window.__playerNames().some(function (p) {
          return p.toLowerCase() === name.toLowerCase();
        })
      )
        return showErr("این نام قبلاً استفاده شده. یه نام دیگه انتخاب کن.");
      if (pass.length < 6) return showErr("رمز باید حداقل ۶ کاراکتر باشه");
      if (pass !== pass2) return showErr("دو تا رمز یکسان نیستن");

      if (!window.__sb) return showErr("اتصال به سرور برقرار نیست");

      submitBtn.disabled = true;
      submitBtn.textContent = "در حال ساخت...";

      try {
        var r = await window.withTimeout(
          window.__sb.auth.signUp({
            email: window.__fakeEmail(phone),
            password: pass,
            options: { data: { display_name: name, phone: phone } },
          }),
          window.NET_TIMEOUT,
          "signup",
        );

        submitBtn.disabled = false;
        submitBtn.textContent = "ساختن حساب";

        if (r.error) {
          if (r.error.message && r.error.message.indexOf("already") > -1) {
            return showErr("این شماره قبلاً ثبت‌نام کرده");
          }
          return showErr("ثبت‌نام انجام نشد: " + r.error.message);
        }

        showOk("✅ حساب ساخته شد! حالا می‌تونی وارد بشی");
      } catch (e) {
        submitBtn.disabled = false;
        submitBtn.textContent = "ساختن حساب";
        showErr("خطای غیرمنتظره: " + (e.message || "ناشناخته"));
      }
    };
  }

  initSignupForm();
})();
