/**
 * İZDEN boot — keep the page locked until fonts + hero film/images are ready.
 * Safe to call once; auto-injects markup if missing.
 */
(function () {
  "use strict";
  if (window.__izdenBootRunning) return;
  window.__izdenBootRunning = true;

  const opts = window.IZDEN_BOOT || {};
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const slowNet =
    conn &&
    (/2g|slow-2g/i.test(conn.effectiveType || "") ||
      conn.saveData === true ||
      (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 1.5));
  const minMs = opts.minMs || (slowNet ? 1100 : 800);
  const maxMs = opts.maxMs || (slowNet ? 18000 : 12000);
  const brand =
    opts.brand ||
    document.body?.dataset?.brand ||
    (document.title || "İZDEN").split(/[·|—–-]/)[0].trim() || "İZDEN";

  function ensureMarkup() {
    let loader =
      document.getElementById("iz-boot") ||
      document.querySelector("[data-iz-boot]") ||
      document.getElementById("loader");
    if (!loader) {
      loader = document.createElement("div");
      loader.id = "iz-boot";
      loader.className = "iz-boot";
      loader.setAttribute("data-iz-boot", "");
      loader.setAttribute("role", "status");
      loader.setAttribute("aria-live", "polite");
      loader.setAttribute("aria-label", "Loading");
      loader.innerHTML =
        `<p class="iz-boot__mark">${brand}</p>` +
        `<div class="iz-boot__bar" aria-hidden="true"><span class="iz-boot__fill" id="loaderBar"></span></div>` +
        `<p class="iz-boot__pct"><span id="loaderPct">0</span>%</p>` +
        `<p class="iz-boot__note">Kesintisiz bir dijital deneyim için tüm sahneler önceden yüklenmektedir.<br />Yükleme süresi, internet bağlantınızın hızına bağlı olarak değişiklik gösterebilir.</p>`;
      (document.body || document.documentElement).appendChild(loader);
    } else {
      loader.setAttribute("data-iz-boot", "");
      if (!loader.querySelector("#loaderBar, .iz-boot__fill, .loader__fill, .loader__bar > i")) {
        const bar = document.createElement("div");
        bar.className = "iz-boot__bar";
        bar.innerHTML = '<span class="iz-boot__fill" id="loaderBar"></span>';
        loader.appendChild(bar);
      }
      if (!loader.querySelector("#loaderPct, .iz-boot__pct, .loader__pct")) {
        const pct = document.createElement("p");
        pct.className = "iz-boot__pct";
        pct.innerHTML = '<span id="loaderPct">0</span>%';
        loader.appendChild(pct);
      }
      if (!loader.querySelector(".iz-boot__note, .loader__note, .loader__hint")) {
        const note = document.createElement("p");
        note.className = "iz-boot__note";
        note.innerHTML =
          "Kesintisiz bir dijital deneyim için tüm sahneler önceden yüklenmektedir.<br />Yükleme süresi, internet bağlantınızın hızına bağlı olarak değişiklik gösterebilir.";
        loader.appendChild(note);
      }
    }
    return loader;
  }

  const loader = ensureMarkup();
  const bar =
    document.getElementById("loaderBar") ||
    loader.querySelector(".iz-boot__fill, .loader__fill, .loader__bar > i");
  const pct = document.getElementById("loaderPct") || loader.querySelector(".iz-boot__pct span");

  document.documentElement.classList.add("is-loading");
  document.body && document.body.classList.add("is-loading");

  const start = performance.now();
  let progress = 0;
  let finished = false;

  const tick = (p) => {
    progress = Math.max(progress, Math.min(100, p));
    if (bar) {
      if (bar.style) bar.style.width = `${progress}%`;
      else bar.setAttribute("style", `width:${progress}%`);
    }
    if (pct) pct.textContent = String(Math.round(progress));
  };

  tick(6);

  const waitEvent = (el, ev, ms) =>
    new Promise((resolve) => {
      if (!el) return resolve();
      let done = false;
      const end = () => {
        if (done) return;
        done = true;
        resolve();
      };
      el.addEventListener(ev, end, { once: true });
      setTimeout(end, ms);
    });

  const waitVideo = (video) =>
    new Promise((resolve) => {
      if (!video) return resolve();
      // readyState >= 3 (HAVE_FUTURE_DATA) — enough buffered to scrub without a blank first frame.
      if (video.readyState >= 3 && Number.isFinite(video.duration) && video.duration > 0) {
        return resolve();
      }
      let done = false;
      const end = () => {
        if (done) return;
        done = true;
        resolve();
      };
      video.addEventListener("canplaythrough", end, { once: true });
      video.addEventListener("canplay", end, { once: true });
      video.addEventListener("loadeddata", end, { once: true });
      video.addEventListener("error", end, { once: true });
      try {
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        // Ensure a concrete src exists before waiting (static exports sometimes leave empty video tags).
        if (!video.getAttribute("src") && !video.querySelector("source")) {
          const host = video.closest("[data-iz-film-scrub], .vhero, .hero");
          let fromData =
            host?.dataset?.filmPc ||
            host?.dataset?.filmMob ||
            video.dataset?.src ||
            "";
          if (fromData && !/\.web\.mp4/i.test(fromData)) {
            fromData = fromData.replace(/\.mp4(\?|$)/i, ".web.mp4$1");
          }
          if (fromData) video.src = fromData;
        }
        video.load?.();
      } catch {}
      setTimeout(end, Math.min(maxMs, slowNet ? 16000 : 11000));
    });

  const heroVideo = () =>
    document.querySelector(
      "[data-iz-film-scrub] video.iz-film, [data-iz-film-scrub] video, .iz-scrub--film video.iz-film, .vhero__video[data-ready='true'], .vhero__video, .hero__video, #vVariety, #v"
    );

  const waitImages = () => {
    const imgs = [...document.images].filter((img) => {
      const src = img.currentSrc || img.src || "";
      if (!src || src.startsWith("data:")) return false;
      // skip tiny tracking pixels
      return true;
    });
    if (!imgs.length) return Promise.resolve();
    let loaded = 0;
    const total = imgs.length;
    return Promise.all(
      imgs.map(
        (img) =>
          new Promise((resolve) => {
            const mark = () => {
              loaded += 1;
              tick(12 + (loaded / total) * 55);
              resolve();
            };
            if (img.complete && img.naturalWidth > 0) mark();
            else {
              img.addEventListener("load", mark, { once: true });
              img.addEventListener("error", mark, { once: true });
              setTimeout(mark, 5000);
            }
          })
      )
    );
  };

  const fontsReady = document.fonts?.ready || Promise.resolve();

  const finish = () => {
    if (finished) return;
    finished = true;
    tick(100);
    const elapsed = performance.now() - start;
    const wait = Math.max(0, minMs - elapsed);
    setTimeout(() => {
      document.documentElement.classList.remove("is-loading");
      document.body && document.body.classList.remove("is-loading");
      loader.classList.add("is-done");
      loader.setAttribute("aria-hidden", "true");
      window.dispatchEvent(new CustomEvent("izden:boot-done"));
      if (typeof opts.onDone === "function") opts.onDone();
    }, wait + 160);
  };

  const hard = setTimeout(finish, maxMs);

  Promise.resolve()
    .then(() => tick(10))
    .then(() => fontsReady.then(() => tick(Math.max(progress, 22))))
    .then(() => waitImages())
    .then(() => {
      tick(Math.max(progress, 78));
      return waitVideo(heroVideo());
    })
    .then(() =>
      document.readyState === "complete"
        ? Promise.resolve()
        : waitEvent(window, "load", maxMs)
    )
    .then(() => {
      tick(96);
      clearTimeout(hard);
      setTimeout(finish, 100);
    })
    .catch(() => {
      clearTimeout(hard);
      finish();
    });

  window.IzdenBoot = function IzdenBoot() {
    /* already running — keep API for older call sites */
  };
})();
