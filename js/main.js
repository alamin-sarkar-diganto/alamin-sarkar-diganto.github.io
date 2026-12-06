(function(){
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var veil = document.getElementById("veil");
  var nav = document.getElementById("topnav");
  var progressBar = document.getElementById("progressBar");
  var cleanups = [];

  /* Card detail toggles — plain DOM + CSS, work with no animation library at all. */
  document.querySelectorAll(".card__btn").forEach(function(btn){
    btn.addEventListener("click", function(){
      var card = btn.closest(".card");
      var open = card.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      var label = btn.querySelector(".card__btn-label");
      if (label) label.textContent = open ? "Close" : "Details";
    });
  });

  /* ---------- Lenis smooth scroll (its own rAF loop; Motion never drives scroll) ---------- */
  var lenis = null;
  if (!reduced && typeof window.Lenis !== "undefined"){
    try {
      lenis = new Lenis({ duration: 1.1, smoothWheel: true });
      var rafId = 0;
      var rafLoop = function(time){ lenis.raf(time); rafId = requestAnimationFrame(rafLoop); };
      rafId = requestAnimationFrame(rafLoop);
      cleanups.push(function(){ cancelAnimationFrame(rafId); if (lenis.destroy) lenis.destroy(); });
    } catch(e){ lenis = null; }
  }

  function scrollToTarget(sel){
    var el = document.querySelector(sel);
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -64, duration: 1.1 });
    else el.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  }
  document.querySelectorAll("[data-scroll]").forEach(function(a){
    a.addEventListener("click", function(e){
      var href = a.getAttribute("href");
      if (href && href.charAt(0) === "#"){ e.preventDefault(); scrollToTarget(href); }
    });
  });
  document.getElementById("toTop").addEventListener("click", function(){
    if (lenis) lenis.scrollTo(0, { duration: 1.1 });
    else window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  });

  /* ---------- nav state + fallback progress (used when Motion is unavailable) ---------- */
  function onScrollFallback(){
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    progressBar.style.transform = "scaleX(" + (max > 0 ? window.scrollY / max : 0) + ")";
    nav.classList.toggle("is-scrolled", window.scrollY > 40);
  }

  /* ---------- active nav link ---------- */
  var navObserver = null;
  if ("IntersectionObserver" in window){
    navObserver = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if (entry.isIntersecting){
          document.querySelectorAll(".nav__link").forEach(function(l){
            l.classList.toggle("is-active", l.getAttribute("data-nav") === entry.target.id);
          });
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["home","about","resume","portfolio"].forEach(function(id){
      var s = document.getElementById(id);
      if (s) navObserver.observe(s);
    });
    cleanups.push(function(){ navObserver.disconnect(); });
  }

  var M = (!reduced && typeof window.Motion !== "undefined") ? window.Motion : null;

  if (!M){
    /* No Motion (or reduced motion): everything stays visible, nothing was pre-hidden. */
    if (veil) veil.style.display = "none";
    window.addEventListener("scroll", onScrollFallback, { passive: true });
    onScrollFallback();
    return;
  }

  var animate = M.animate, inView = M.inView, scroll = M.scroll, stagger = M.stagger;
  var EASE = [0.22, 1, 0.36, 1];

  /* ---------- scroll progress + nav background, driven by Motion's scroll ---------- */
  try {
    var stopProgress = scroll(animate(progressBar, { scaleX: [0, 1] }));
    if (typeof stopProgress === "function") cleanups.push(stopProgress);
  } catch(e){
    window.addEventListener("scroll", onScrollFallback, { passive: true });
  }
  var navOnScroll = function(){ nav.classList.toggle("is-scrolled", window.scrollY > 40); };
  window.addEventListener("scroll", navOnScroll, { passive: true });
  cleanups.push(function(){ window.removeEventListener("scroll", navOnScroll); });

  /* ---------- entrance sequence ---------- */
  try {
    animate(".veil__word", { opacity: [0, 1], transform: ["translateY(10px)", "translateY(0px)"] },
      { duration: 0.5, easing: EASE });
    animate(veil, { opacity: [1, 0] },
      { duration: 0.55, delay: 0.65, easing: "ease-out" });
    setTimeout(function(){ veil.style.display = "none"; }, 1400);

    animate("#heroBg", { clipPath: ["inset(0 0 100% 0)", "inset(0 0 0% 0)"] },
      { duration: 1.0, delay: 0.55, easing: EASE });
    animate("#topnav", { opacity: [0, 1], transform: ["translateY(-18px)", "translateY(0px)"] },
      { duration: 0.6, delay: 0.95, easing: EASE });
    animate(".hero__name .line-in", { transform: ["translateY(112%)", "translateY(0%)"] },
      { duration: 0.9, delay: stagger(0.12, { start: 0.8 }), easing: EASE });
    animate("#heroRole", { opacity: [0, 1], transform: ["translateY(16px)", "translateY(0px)"] },
      { duration: 0.55, delay: 1.35, easing: EASE });
    animate("#heroDesc", { opacity: [0, 1], transform: ["translateY(18px)", "translateY(0px)"] },
      { duration: 0.6, delay: 1.5, easing: EASE });
    animate("#heroCta .btn", { opacity: [0, 1], transform: ["translateY(18px)", "translateY(0px)"] },
      { duration: 0.6, delay: stagger(0.09, { start: 1.62 }), easing: [0.34, 1.25, 0.64, 1] });
    animate("#heroSocials .soc", { opacity: [0, 1], transform: ["translateY(12px)", "translateY(0px)"] },
      { duration: 0.45, delay: stagger(0.07, { start: 1.78 }), easing: EASE });
  } catch(e){
    veil.style.display = "none";
  }

  /* ---------- subtle parallax (hero photo only), Motion scroll-linked.
     The About portrait is deliberately NOT animated, clipped or masked:
     it is plain content and must render with no JS and no CDN at all. ---------- */
  try {
    var stopHero = scroll(
      animate("#heroImg", { transform: ["translateY(0px)", "translateY(56px)"] }),
      { target: document.querySelector(".hero"), offset: ["start start", "end start"] }
    );
    if (typeof stopHero === "function") cleanups.push(stopHero);
  } catch(e){}
  /* ---------- scroll-triggered reveals ----------
     Visibility rule: nothing is hidden before it is registered in `pending`,
     and a timed safety net force-reveals everything still pending — so a
     reveal callback that never fires can never leave content hidden.
     The portrait is never registered here: nothing clips, masks, moves
     or fades it, in CSS or in JS. */
  var pending = [];
  function armHide(el){ if (pending.indexOf(el) === -1) pending.push(el); }
  function revealDone(el){
    var i = pending.indexOf(el);
    if (i !== -1) pending.splice(i, 1);
  }
  function forceShow(el){
    el.style.opacity = ""; el.style.transform = ""; el.style.clipPath = "";
  }
  setTimeout(function(){
    pending.slice().forEach(forceShow);
    pending.length = 0;
  }, 3500);

  try {
    document.querySelectorAll("[data-reveal]").forEach(function(el){
      armHide(el);
      el.style.opacity = "0";
      var stop = inView(el, function(){
        revealDone(el);
        animate(el, { opacity: [0, 1], transform: ["translateY(28px)", "translateY(0px)"] },
          { duration: 0.75, easing: EASE });
      }, { amount: 0.25 });
      if (typeof stop === "function") cleanups.push(stop);
    });
    document.querySelectorAll("[data-reveal-group]").forEach(function(group){
      var kids = Array.prototype.slice.call(group.children);
      kids.forEach(function(k){ armHide(k); k.style.opacity = "0"; });
      var stopG = inView(group, function(){
        kids.forEach(revealDone);
        animate(kids, { opacity: [0, 1], transform: ["translateY(14px)", "translateY(0px)"] },
          { duration: 0.5, delay: stagger(0.055), easing: EASE });
      }, { amount: 0.3 });
      if (typeof stopG === "function") cleanups.push(stopG);
    });

    /* about lead — line by line */
    var leadLines = document.querySelectorAll("#aboutLead .line-in");
    leadLines.forEach(function(l){ armHide(l); l.style.transform = "translateY(112%)"; });
    var stopLead = inView("#aboutLead", function(){
      leadLines.forEach(revealDone);
      animate(Array.prototype.slice.call(leadLines), { transform: ["translateY(112%)", "translateY(0%)"] },
        { duration: 0.85, delay: stagger(0.11), easing: EASE });
    }, { amount: 0.4 });
    if (typeof stopLead === "function") cleanups.push(stopLead);

    /* project cards — staggered, once */
    var cards = document.querySelectorAll("[data-card]");
    cards.forEach(function(c){ armHide(c); c.style.opacity = "0"; });
    var stopCards = inView(".cards", function(){
      cards.forEach(revealDone);
      animate(Array.prototype.slice.call(cards), { opacity: [0, 1], transform: ["translateY(36px)", "translateY(0px)"] },
        { duration: 0.8, delay: stagger(0.1), easing: EASE });
    }, { amount: 0.12 });
    if (typeof stopCards === "function") cleanups.push(stopCards);
  } catch(e){
    /* If anything above failed mid-way, never leave content hidden. */
    pending.slice().forEach(forceShow);
    pending.length = 0;
    document.querySelectorAll("[data-reveal], [data-reveal-group] *, [data-card]").forEach(forceShow);
    document.querySelectorAll("#aboutLead .line-in").forEach(function(l){ l.style.transform = ""; });
  }

  window.addEventListener("pagehide", function(){
    cleanups.forEach(function(fn){ try { fn(); } catch(e){} });
  }, { once: true });
})();
