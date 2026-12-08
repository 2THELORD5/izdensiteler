(() => {
  /**
   * Continuous film scrub — coalesced currentTime seeks (bidirectional).
   * Prefer dense-keyframe .web.mp4 sources when present.
   */
  const root = document.querySelector("[data-iz-film-scrub]");
  if (!root) return;

  const HERO_END = 0.1;
  const pin = root.querySelector(".iz-scrub__pin") || root;
  const video =
    root.querySelector("video.iz-film") ||
    root.querySelector("video") ||
    (() => {
      const v = document.createElement("video");
      v.className = "iz-film";
      v.muted = true;
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.preload = "auto";
      v.disablePictureInPicture = true;
      const stage = root.querySelector(".iz-scrub__stage") || pin;
      stage.prepend(v);
      return v;
    })();

  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.removeAttribute("loop");
  video.removeAttribute("autoplay");

  const actEl = root.querySelector("[data-iz-act]");
  const titleEl = root.querySelector("[data-iz-title]");
  const bodyEl = root.querySelector("[data-iz-body]");
  const hintEl = root.querySelector(".iz-scrub__hint");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobileMq = matchMedia(
    "(max-width:900px), (hover: none) and (pointer: coarse), (orientation: portrait)"
  );

  let chapters = [];
  const json = root.querySelector("[data-iz-chapters]");
  if (json) {
    try {
      chapters = JSON.parse(json.textContent || "[]");
    } catch {
      chapters = [];
    }
  }
  if (!chapters.length) {
    root.querySelectorAll(".iz-scrub__frame").forEach((f, i) => {
      chapters.push({
        act: f.dataset.act || `0${i + 1}`,
        title: f.dataset.title || "",
        body: f.dataset.body || "",
      });
    });
  }

  const preferWeb = (url) => {
    if (!url) return "";
    if (/\.web\.mp4(\?|$)/i.test(url)) return url;
    if (/\.mp4(\?|$)/i.test(url)) {
      const web = url.replace(/\.mp4(\?|$)/i, ".web.mp4$1");
      return web;
    }
    return url;
  };

  const pickSrc = () => {
    const mob = mobileMq.matches;
    const raw =
      (mob && root.dataset.filmMob) ||
      root.dataset.filmPc ||
      video.getAttribute("src") ||
      "";
    return preferWeb(raw) || raw;
  };

  const pickPoster = () => {
    const mob = mobileMq.matches;
    return (
      (mob && root.dataset.posterMob) ||
      root.dataset.poster ||
      root.querySelector(".iz-scrub__frame img")?.getAttribute("src") ||
      video.getAttribute("poster") ||
      ""
    );
  };

  const applyPoster = () => {
    const p = pickPoster();
    if (p && video.getAttribute("poster") !== p) video.setAttribute("poster", p);
  };
  applyPoster();

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  let duration = 0;
  let ready = false;
  let seeking = false;
  let pending = null;
  let lastApplied = -1;
  let lastDir = 0;
  let lastChapter = -1;
  let lastPublished = -1;
  let pastHero = null;
  let targetP = 0;
  let currentP = 0;
  let raf = 0;
  let last = 0;
  let seekWatch = 0;
  let loadAttempts = 0;
  let activeSrc = "";

  /* Mobile: slightly softer follow; desktop: snappier. Direction flips skip EPS gate. */
  const SEEK_EPS = () => (mobileMq.matches ? 0.012 : 0.008);
  const STIFF = () => (mobileMq.matches ? 26 : 32);

  const applyChapter = (p) => {
    if (!chapters.length) return;
    const i = Math.min(chapters.length - 1, Math.floor(p * chapters.length));
    if (i === lastChapter) return;
    lastChapter = i;
    const c = chapters[i];
    if (actEl) actEl.textContent = c.act || "";
    if (titleEl) titleEl.textContent = c.title || "";
    if (bodyEl) bodyEl.textContent = c.body || "";
    root.dataset.izChapter = String(i);
  };

  const publish = (p) => {
    if (Math.abs(p - lastPublished) < 0.0005 && lastPublished >= 0) return;
    lastPublished = p;
    root.style.setProperty("--iz-p", p.toFixed(4));
    const past = p > HERO_END;
    if (past !== pastHero) {
      pastHero = past;
      root.classList.toggle("is-past-hero", past);
    }
  };

  const flush = () => {
    if (pending == null) return;
    const t = pending;
    pending = null;
    seek(t);
  };

  const seek = (t) => {
    if (!ready || duration <= 0) return;
    const next = clamp(t, 0, Math.max(0, duration - 0.05));
    const dir = Math.sign(next - lastApplied) || lastDir;
    const reversed = lastDir !== 0 && dir !== 0 && dir !== lastDir;
    lastDir = dir || lastDir;

    const eps = reversed ? SEEK_EPS() * 0.25 : SEEK_EPS();
    if (
      !reversed &&
      Math.abs(next - lastApplied) < eps &&
      Math.abs(next - (video.currentTime || 0)) < eps * 1.4
    ) {
      return;
    }
    if (seeking) {
      pending = next;
      return;
    }
    seeking = true;
    lastApplied = next;
    try {
      // Prefer currentTime over fastSeek — more reliable reverse scrub on Safari
      video.currentTime = next;
    } catch {
      seeking = false;
      return;
    }
    if (seekWatch) clearTimeout(seekWatch);
    seekWatch = setTimeout(() => {
      seekWatch = 0;
      if (!seeking) return;
      seeking = false;
      flush();
      wake();
    }, mobileMq.matches ? 120 : 90);
  };

  video.addEventListener("seeked", () => {
    seeking = false;
    if (seekWatch) {
      clearTimeout(seekWatch);
      seekWatch = 0;
    }
    flush();
  });

  const readP = () => {
    const pinEl = root.querySelector(".iz-scrub__pin");
    const pinTop = pinEl ? parseFloat(getComputedStyle(pinEl).top) || 0 : 0;
    const travelH = Math.max(1, window.innerHeight - pinTop);
    const total = Math.max(1, root.offsetHeight - travelH);
    const top = root.getBoundingClientRect().top;
    return clamp(-top / total);
  };

  const markReady = () => {
    const d = video.duration;
    if (Number.isFinite(d) && d > 0.2) {
      duration = d;
      ready = true;
      root.classList.add("is-film-ready");
      return true;
    }
    return false;
  };

  const setSrc = (src) => {
    if (!src) return;
    if (activeSrc === src && ready) return;
    activeSrc = src;
    ready = false;
    duration = 0;
    lastApplied = -1;
    seeking = false;
    pending = null;
    video.src = src;
    try {
      video.load();
    } catch {
      /* ignore */
    }
  };

  const loadSrc = () => {
    applyPoster();
    const preferred = pickSrc();
    if (!preferred) return;
    // Try .web.mp4 first; on error fall back to original .mp4
    setSrc(preferred);
  };

  const fallbackOriginal = () => {
    const mob = mobileMq.matches;
    const raw =
      (mob && root.dataset.filmMob) ||
      root.dataset.filmPc ||
      "";
    if (!raw || raw === activeSrc) return false;
    if (/\.web\.mp4/i.test(activeSrc) && /\.mp4/i.test(raw) && !/\.web\.mp4/i.test(raw)) {
      setSrc(raw);
      return true;
    }
    // if dataset already points at .web, strip .web
    if (/\.web\.mp4/i.test(activeSrc)) {
      setSrc(activeSrc.replace(/\.web\.mp4/i, ".mp4"));
      return true;
    }
    return false;
  };

  video.addEventListener("error", () => {
    seeking = false;
    if (seekWatch) {
      clearTimeout(seekWatch);
      seekWatch = 0;
    }
    if (loadAttempts >= 3) return;
    loadAttempts += 1;
    if (fallbackOriginal()) {
      warm();
      return;
    }
    setTimeout(() => {
      const src = activeSrc || pickSrc();
      if (!src) return;
      ready = false;
      video.removeAttribute("src");
      try {
        video.load();
      } catch {
        /* ignore */
      }
      setSrc(src);
      warm();
    }, 280 * loadAttempts);
  });

  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.045, Math.max(0.001, (now - last) / 1000));
    last = now;
    const k = 1 - Math.exp(-STIFF() * dt);
    currentP += (targetP - currentP) * k;
    const settled = Math.abs(targetP - currentP) < 0.00025;
    if (settled) currentP = targetP;

    if (ready && duration > 0) {
      seek(currentP * Math.max(0.05, duration - 0.05));
      // Follow scroll progress for chapter copy (stable on reverse)
      applyChapter(currentP);
    } else {
      applyChapter(currentP);
    }
    publish(currentP);

    if (!settled || seeking || pending != null) raf = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const onScroll = () => {
    targetP = readP();
    if (hintEl) hintEl.classList.toggle("is-hide", targetP > 0.04);
    wake();
  };

  if (reduced) {
    root.classList.add("iz-scrub--static");
    applyPoster();
    video.removeAttribute("src");
    video.preload = "none";
    applyChapter(0);
    publish(0);
    if (hintEl) hintEl.style.display = "none";
    return;
  }

  const warm = async () => {
    await new Promise((resolve) => {
      if (video.readyState >= 2 && video.duration > 0) return resolve();
      const done = () => resolve();
      video.addEventListener("loadeddata", done, { once: true });
      video.addEventListener("loadedmetadata", done, { once: true });
      video.addEventListener("error", done, { once: true });
      setTimeout(done, mobileMq.matches ? 5000 : 10000);
    });
    if (!markReady()) return;
    try {
      video.pause();
      const p = video.play();
      if (p && typeof p.then === "function") await p.catch(() => {});
      video.pause();
    } catch {
      /* unlock on gesture */
    }
    try {
      video.currentTime = Math.max(0.01, readP() * duration);
    } catch {
      /* ignore */
    }
    targetP = readP();
    currentP = targetP;
    applyChapter(currentP);
    publish(currentP);
    wake();
  };

  video.addEventListener("loadedmetadata", () => {
    markReady();
    wake();
  });
  video.addEventListener("durationchange", markReady);
  video.addEventListener("canplay", () => {
    markReady();
    wake();
  });

  const unlock = () => {
    try {
      const p = video.play();
      if (p && typeof p.then === "function") {
        p.then(() => video.pause()).catch(() => {});
      } else video.pause();
    } catch {
      /* ignore */
    }
    markReady();
    wake();
  };

  loadSrc();
  warm();

  mobileMq.addEventListener?.("change", () => {
    loadAttempts = 0;
    loadSrc();
    warm();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          targetP = readP();
          wake();
        } else if (Math.abs(targetP - currentP) < 0.002 && !seeking && pending == null) {
          stop();
        }
      },
      { rootMargin: "50% 0px 50% 0px" }
    ).observe(root);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  window.addEventListener("touchstart", unlock, { once: true, passive: true });
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("load", onScroll, { once: true });
  window.addEventListener("izden:boot-done", () => {
    markReady();
    onScroll();
    wake();
  });

  targetP = readP();
  currentP = targetP;
  applyChapter(currentP);
  publish(currentP);

  root.querySelectorAll(".iz-scrub__frame").forEach((f) => {
    f.style.opacity = "0";
    f.style.pointerEvents = "none";
  });
  root.classList.add("iz-scrub--film");
})();
