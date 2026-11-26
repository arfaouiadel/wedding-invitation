(function () {
  "use strict";

  var envelope = document.getElementById("envelope-screen");
  var invitation = document.getElementById("invitation-screen");
  if (!envelope || !invitation) return;

  // ---- Auto scroll after opening; stops as soon as the user interacts ----
  var autoScrolling = false;
  var autoY = 0;
  var autoLast = 0;
  var autoEvents = ["wheel", "touchstart", "keydown", "mousedown"];

  function stopAutoScroll(e) {
    if (e && e.target && e.target.closest && e.target.closest(".lang-switch")) return;
    autoScrolling = false;
    autoEvents.forEach(function (n) { window.removeEventListener(n, stopAutoScroll, true); });
  }

  function autoStep(ts) {
    if (!autoScrolling) return;
    var dt = autoLast ? Math.min(ts - autoLast, 50) : 0;
    autoLast = ts;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    autoY += (dt * 45) / 1000;
    if (autoY >= max) {
      window.scrollTo(0, max);
      return stopAutoScroll();
    }
    window.scrollTo(0, autoY);
    requestAnimationFrame(autoStep);
  }

  function startAutoScroll() {
    if (autoScrolling) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    autoScrolling = true;
    autoY = window.pageYOffset || 0;
    autoLast = 0;
    autoEvents.forEach(function (n) { window.addEventListener(n, stopAutoScroll, true); });
    requestAnimationFrame(autoStep);
  }

  function showInvitation(animate) {
    document.body.classList.add("invitation-open");
    if (animate && envelope) {
      envelope.classList.add("is-leaving");
      setTimeout(function () {
        envelope.hidden = true;
        envelope.style.display = "none";
        invitation.hidden = false;
        window.scrollTo(0, 0);
        setTimeout(startAutoScroll, 1200);
      }, 550);
    } else {
      if (envelope) {
        envelope.hidden = true;
        envelope.style.display = "none";
      }
      invitation.hidden = false;
    }
    try {
      var url = new URL(window.location.href);
      url.searchParams.set("open", "1");
      history.replaceState(null, "", url);
    } catch (e) {}
  }

  function showEnvelope() {
    document.body.classList.remove("invitation-open");
    if (invitation) invitation.hidden = true;
    if (envelope) {
      envelope.hidden = false;
      envelope.style.display = "";
      envelope.classList.remove("is-leaving");
    }
  }

  // Deep link ?open=1
  var params = new URLSearchParams(window.location.search);
  if (params.get("open") === "1") {
    showInvitation(false);
  } else {
    showEnvelope();
  }

  // Open button (anchor href="?open=1" -> intercept)
  document.addEventListener(
    "click",
    function (e) {
      var a = e.target.closest && e.target.closest('a[href="?open=1"]');
      if (!a) return;
      e.preventDefault();
      showInvitation(true);
    },
    true
  );

  // ---- Background music (assets/perfect.mp3, starts on the Open click) ----
  var MUSIC_START = 18;
  var audio = new Audio("assets/perfect.mp3");
  audio.preload = "auto";
  var playing = false;
  var musicBtn = document.getElementById("music-toggle");

  function setMusicUi() {
    if (!musicBtn) return;
    musicBtn.classList.toggle("active", playing);
    musicBtn.setAttribute("aria-pressed", String(playing));
    musicBtn.style.opacity = playing ? "1" : "0.6";
  }

  // Seek to the start point; loops restart from it too
  function seekStart() {
    try { audio.currentTime = MUSIC_START; } catch (e) {}
  }
  audio.addEventListener("ended", function () {
    seekStart();
    audio.play();
  });

  function playMusic() {
    if (audio.readyState < 1) {
      audio.addEventListener("loadedmetadata", seekStart, { once: true });
    } else if (audio.currentTime < MUSIC_START && !audio.dataset.started) {
      seekStart();
    }
    audio.dataset.started = "1";
    return audio.play().then(function () {
      playing = true;
      setMusicUi();
    }).catch(function () {
      playing = false;
      setMusicUi();
    });
  }

  function startMusic() {
    playMusic();
  }

  if (musicBtn) {
    musicBtn.addEventListener("click", function () {
      if (playing) {
        audio.pause();
        playing = false;
        setMusicUi();
      } else {
        playMusic();
      }
    });
  }

  // Autoplay needs a user gesture: the Open click, or the first click on a deep link
  document.addEventListener("click", startMusicOnce, true);
  function startMusicOnce(e) {
    if (e.target.closest && e.target.closest("#music-toggle")) return;
    if (!document.body.classList.contains("invitation-open") &&
        !(e.target.closest && e.target.closest('a[href="?open=1"]'))) return;
    document.removeEventListener("click", startMusicOnce, true);
    startMusic();
  }

  // ---- Fade-in on scroll ----
  var contentBlock = invitation.querySelector("[data-showcase-root] > div:nth-of-type(2)");
  if (contentBlock && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    Array.prototype.forEach.call(contentBlock.children, function (el) {
      el.classList.add("reveal");
      io.observe(el);
    });
  }

  // ---- Countdown to Feb 2, 2027 18:00 local ----
  var target = new Date(2026, 10, 28, 20, 0, 0);
  var countdownEl = document.getElementById("countdown");
  function findCountdown() {
    return countdownEl;
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  // ---- i18n (content translations live in assets/i18n/translations.json) ----
  var translations = null;
  var currentLang = "en";
  var cover = document.getElementById("envelope-screen");

  function lookup(dict, key) {
    return key.split(".").reduce(function (o, k) {
      return o == null ? o : o[k];
    }, dict);
  }

  function applyLang(lang) {
    if (!translations || !translations[lang]) return;
    currentLang = lang;
    var dict = translations[lang];
    invitation.querySelectorAll("[data-i18n]").forEach(function (el) {
      var v = lookup(dict, el.getAttribute("data-i18n"));
      if (typeof v === "string") el.textContent = v;
    });
    invitation.setAttribute("lang", lang);
    invitation.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    document.title = lookup(dict, "meta.title") || document.title;
    document.querySelectorAll(".lang-switch [data-lang]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lang") === lang);
    });
    try { localStorage.setItem("lang", lang); } catch (e) {}
    tick();
  }

  function units() {
    var u = translations && translations[currentLang] && translations[currentLang].countdownUnits;
    return u || { d: "d", h: "h", m: "m", s: "s", done: "It's time!" };
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".lang-switch [data-lang]");
    if (!b) return;
    e.preventDefault();
    applyLang(b.getAttribute("data-lang"));
  });

  if (window.I18N) {
    translations = window.I18N;
    var saved = null;
    try { saved = localStorage.getItem("lang"); } catch (e) {}
    applyLang(saved && translations[saved] ? saved : "en");
  }

  function tick() {
    var el = findCountdown();
    if (!el) return;
    var now = new Date();
    var diff = target - now;
    var u = units();
    if (diff <= 0) {
      el.textContent = u.done;
      return;
    }
    var s = Math.floor(diff / 1000);
    var d = Math.floor(s / 86400);
    s -= d * 86400;
    var h = Math.floor(s / 3600);
    s -= h * 3600;
    var m = Math.floor(s / 60);
    s -= m * 60;
    el.textContent = d + u.d + " " + pad(h) + u.h + " " + pad(m) + u.m + " " + pad(s) + u.s;
    el.style.direction = "ltr";
  }
  tick();
  setInterval(tick, 1000);

  // ---- Photo gallery (3D coverflow) ----
  var galleryRoot = invitation.querySelector('[class*="touch-pan-y"]');
  if (galleryRoot) {
    var slides = Array.prototype.slice.call(
      galleryRoot.querySelectorAll("div[style*='aspect-ratio']")
    );
    var counter = invitation.querySelector(".tabular-nums");
    var index = 0;
    var total = slides.length;

    // positions relative to current index, circular
    function layout() {
      slides.forEach(function (slide, i) {
        var offset = i - index;
        // wrap to shortest path
        if (offset > total / 2) offset -= total;
        if (offset < -total / 2) offset += total;

        var tx, tz, ry, scale, opacity, z;
        if (offset === 0) {
          tx = 0; tz = 0; ry = 0; scale = 1; opacity = 1; z = 100;
        } else {
          var dir = offset > 0 ? 1 : -1;
          var mag = Math.abs(offset);
          tx = dir * (60 + (mag - 1) * 60);
          tz = -150 * mag;
          ry = dir * (45 + (mag - 1) * 45);
          scale = Math.max(0.7, 1 - 0.15 * mag);
          opacity = Math.max(0.3, 1 - 0.25 * mag);
          z = 100 - mag;
          if (mag >= 3) {
            scale = 0.7;
            opacity = 0.3;
          }
        }
        slide.style.transform =
          "translateX(" + tx + "%) translateZ(" + tz + "px) rotateY(" + ry + "deg) scale(" + scale + ")";
        slide.style.opacity = String(opacity);
        slide.style.zIndex = String(z);
        slide.style.transitionDuration = "1100ms";
        if (offset === 0) {
          slide.classList.add("ring-2", "ring-white/30");
        } else {
          slide.classList.remove("ring-2", "ring-white/30");
        }
      });
      if (counter) counter.textContent = index + 1 + " / " + total;
    }

    function go(delta) {
      index = (index + delta + total) % total;
      layout();
    }

    layout();

    var prevBtn = invitation.querySelector('button[aria-label="Previous photo"]');
    var nextBtn = invitation.querySelector('button[aria-label="Next photo"]');
    if (prevBtn) prevBtn.addEventListener("click", function (e) { e.stopPropagation(); go(-1); });
    if (nextBtn) nextBtn.addEventListener("click", function (e) { e.stopPropagation(); go(1); });

    // click side of gallery to navigate
    galleryRoot.addEventListener("click", function (e) {
      var rect = galleryRoot.getBoundingClientRect();
      var x = e.clientX - rect.left;
      if (x < rect.width * 0.35) go(-1);
      else if (x > rect.width * 0.65) go(1);
      else go(1);
    });

    // touch swipe
    var startX = null;
    galleryRoot.addEventListener(
      "touchstart",
      function (e) {
        startX = e.touches[0].clientX;
      },
      { passive: true }
    );
    galleryRoot.addEventListener(
      "touchend",
      function (e) {
        if (startX == null) return;
        var dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        startX = null;
      },
      { passive: true }
    );
  }

  // ---- RSVP dialogs: daisyUI <dialog> ----
  function wireDialogOpen(selector, dialogSelector) {
    invitation.querySelectorAll(selector).forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var dlg = invitation.querySelector(dialogSelector);
        if (dlg && typeof dlg.showModal === "function") dlg.showModal();
      });
    });
  }
  // CONFIRM ATTENDANCE button - find its dialog sibling by scanning
  invitation.querySelectorAll("button").forEach(function (btn) {
    if ((btn.textContent || "").indexOf("CONFIRM ATTENDANCE") !== -1) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        // find nearest dialog after this button's section
        var section = btn.closest("section") || btn.parentElement;
        var dlg = section.querySelector("dialog") || invitation.querySelector("dialog");
        if (dlg && typeof dlg.showModal === "function") dlg.showModal();
      });
    }
  });
  // Gift box button (Tap to open)
  invitation.querySelectorAll("button").forEach(function (btn) {
    if ((btn.textContent || "").indexOf("Tap to open") !== -1 || btn.className.indexOf("igb") !== -1) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var dlg = btn.closest("section")?.querySelector("dialog") || invitation.querySelector("dialog");
        if (dlg && typeof dlg.showModal === "function") dlg.showModal();
      });
    }
  });
  // Close buttons inside dialogs
  invitation.querySelectorAll("dialog .btn").forEach(function (b) {
    if ((b.textContent || "").trim().toLowerCase() === "close") {
      b.addEventListener("click", function () {
        var d = b.closest("dialog");
        if (d) d.close();
      });
    }
  });

  // Pause: click on invitation root shouldn't trigger gallery when clicking links
  invitation.addEventListener("click", function (e) {
    if (e.target.closest("a") || e.target.closest("button") || e.target.closest("dialog")) {
      e.stopPropagation();
    }
  });
})();
