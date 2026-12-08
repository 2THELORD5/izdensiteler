(() => {
  /**
   * Black Block (.vhero) — enable scrub on PC + mobile, denser web encode,
   * high-res poster, coalesced seeks (fixes “fotoğraf geçişi” + mobile off).
   */
  const section = document.querySelector("section.vhero");
  if (!section) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const video = section.querySelector("video.vhero__video");
  const poster = section.querySelector(".vhero__poster, img.vhero__poster");
  if (!video) return;

  const SRC = "/demos/moos-blok/video/hero-scrub.web.mp4";
  const SRC_FALLBACK = "/demos/moos-blok/video/hero-scrub.mp4?v=hq1";
  const POSTER = "/demos/moos-blok/video/hero-poster.jpg";

  let duration = 0;
  let ready = false;
  let seeking = false;
  let pending = null;
  let lastT = -1;
  let targetP = 0;
  let currentP = 0;
  let raf = 0;
  let last = 0;
  let seekWatch = 0;

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mobile = matchMedia("(max-width:900px), (hover: none) and (pointer: coarse)").matches;
  const STIFF = mobile ? 24 : 30;
  const EPS = mobile ? 0.014 : 0.01;

  section.setAttribute("data-scrub", "true");
  section.classList.add("iz-vhero-scrub");

  if (poster) {
    // Prefer sharp poster over soft hero-still
    if (poster.tagName === "IMG") {
      poster.src = POSTER;
      poster.removeAttribute("srcset");
      poster.sizes = "100vw";
    }
  }

  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.setAttribute("poster", POSTER);
  video.setAttribute("src", SRC);
  try {
    video.load();
  } catch {
    /* ignore */
  }

  const markReady = () => {
    if (Number.isFinite(video.duration) && video.duration > 0.2) {
      duration = video.duration;
      ready = true;
      video.dataset.ready = "true";
      section.classList.add("is-vhero-ready");
      return true;
    }
    return false;
  };

  const flush = () => {
    if (pending == null || seeking) return;
    const next = pending;
    pending = null;
    if (Math.abs(next - lastT) < EPS && Math.abs(next - (video.currentTime || 0)) < EPS * 1.5) return;
    seeking = true;
    lastT = next;
    try {
      video.currentTime = next;
    } catch {
      seeking = false;
      return;
    }
    if (seekWatch) clearTimeout(seekWatch);
    seekWatch = setTimeout(() => {
      seekWatch = 0;
      seeking = false;
      flush();
    }, 110);
  };

  video.addEventListener("seeked", () => {
    seeking = false;
    if (seekWatch) {
      clearTimeout(seekWatch);
      seekWatch = 0;
    }
    flush();
  });

  video.addEventListener("error", () => {
    if (video.getAttribute("src") !== SRC_FALLBACK) {
      video.setAttribute("src", SRC_FALLBACK);
      video.load();
    }
  });

  const readP = () => {
    const range = Math.max(1, section.offsetHeight - window.innerHeight);
    return clamp(-section.getBoundingClientRect().top / range);
  };

  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.045, Math.max(0.001, (now - last) / 1000));
    last = now;
    const k = 1 - Math.exp(-STIFF * dt);
    currentP += (targetP - currentP) * k;
    if (Math.abs(targetP - currentP) < 0.0003) currentP = targetP;
    section.style.setProperty("--vhero-p", currentP.toFixed(4));

    if (ready && duration > 0) {
      pending = clamp(currentP, 0, 0.999) * Math.max(0.05, duration - 0.05);
      flush();
    }

    if (Math.abs(targetP - currentP) > 0.0003 || seeking || pending != null) {
      raf = requestAnimationFrame(tick);
    }
  };

  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const onScroll = () => {
    targetP = readP();
    wake();
  };

  const warm = async () => {
    await new Promise((resolve) => {
      if (video.readyState >= 2 && video.duration > 0) return resolve();
      video.addEventListener("loadeddata", resolve, { once: true });
      video.addEventListener("error", resolve, { once: true });
      setTimeout(resolve, 8000);
    });
    if (!markReady()) return;
    try {
      const p = video.play();
      if (p && p.then) await p.catch(() => {});
      video.pause();
    } catch {
      /* ignore */
    }
    onScroll();
  };

  video.addEventListener("loadedmetadata", () => {
    markReady();
    wake();
  });

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  window.addEventListener(
    "touchstart",
    () => {
      try {
        const p = video.play();
        if (p && p.then) p.then(() => video.pause()).catch(() => {});
      } catch {
        /* ignore */
      }
      markReady();
    },
    { once: true, passive: true }
  );
  window.addEventListener("izden:boot-done", onScroll);

  warm();
})();
