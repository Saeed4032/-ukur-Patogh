(function () {
  var nav = document.getElementById("bottomNav");
  if (!nav) return;
  var pill = document.createElement("span");
  pill.className = "nav-pill";
  pill.setAttribute("aria-hidden", "true");
  nav.insertBefore(pill, nav.firstChild);
  var inset = 6;
  function place() {
    var a = nav.querySelector(".nav-item.active");
    if (!a) return;
    var nr = nav.getBoundingClientRect();
    var r = a.getBoundingClientRect();
    pill.style.width = Math.max(0, r.width - inset * 2) + "px";
    pill.style.transform = "translateX(" + (r.left - nr.left + inset) + "px)";
  }
  new MutationObserver(place).observe(nav, { attributes: true, subtree: true, attributeFilter: ["class"] });
  window.addEventListener("resize", place);
  window.addEventListener("load", place);
  setTimeout(place, 300);
  setTimeout(place, 1200);
})();
