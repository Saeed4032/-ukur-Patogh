(function () {
  var nav = document.getElementById("bottomNav");
  if (!nav) return;
  var pill = document.createElement("span");
  pill.className = "nav-pill";
  pill.setAttribute("aria-hidden", "true");
  var sheen = document.createElement("span");
  sheen.className = "nav-pill-sheen";
  pill.appendChild(sheen);
  nav.insertBefore(pill, nav.firstChild);
  var inset = 6;
  var lastActive = null;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function place() {
    var a = nav.querySelector(".nav-item.active");
    if (!a) return;
    var nr = nav.getBoundingClientRect();
    var r = a.getBoundingClientRect();
    pill.style.width = Math.max(0, r.width - inset * 2) + "px";
    pill.style.transform = "translateX(" + (r.left - nr.left + inset) + "px)";
    if (a !== lastActive && lastActive && !reduce && sheen.animate) {
      sheen.animate(
        [{ left: "-60%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { left: "120%", opacity: 0 }],
        { duration: 700, easing: "ease-out" }
      );
    }
    lastActive = a;
  }
  new MutationObserver(place).observe(nav, { attributes: true, subtree: true, attributeFilter: ["class"] });
  window.addEventListener("resize", place);
  window.addEventListener("load", place);
  setTimeout(place, 300);
  setTimeout(place, 1200);
})();
