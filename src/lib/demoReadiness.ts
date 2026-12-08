/**
 * Demo readiness probe — decides when an embedded demo is *really* ready.
 *
 * Why: visitors have very different connections. A demo that opens while its
 * scroll film / hero video / images are still arriving feels broken and loses
 * the client. The preview shell keeps a loading screen on top of the iframe
 * until everything that makes the scroll experience work is loaded.
 *
 * Same-origin demos (all local ones) are inspected directly. Cross-origin
 * demos (e.g. junesun.com.tr) cannot be inspected; they report through
 * postMessage ({ type: "izden:progress" | "izden:ready" }).
 */

export type ReadinessSnapshot = {
  /** 0–100, monotonic, never reaches 100 before `ready` */
  pct: number;
  /** Everything loaded and the DOM has stopped changing */
  ready: boolean;
  /** Short Turkish status line for the loading screen */
  label: string;
  /** Debug: what we are still waiting for */
  pending: string[];
};

type Unit = { key: string; weight: number; frac: number; label: string };

const LOADER_SELECTORS = [
  "#loader",
  "#iz-boot",
  ".iz-boot",
  "[data-iz-boot]",
  "#preloader",
  ".preloader",
  ".loading-screen",
  "#boot",
  ".boot-loader",
  "#intro-loader",
  ".loader",
];

const SCRUB_VIDEO_SELECTOR = [
  "[data-iz-film-scrub] video",
  "video.iz-film",
  "video[data-scrub]",
  "video[data-iz-scrub]",
  "#v",
  "#vVariety",
  ".vhero__video",
  ".stage-pin video",
  ".iz-scrub--film video",
].join(",");

/** Markers that mean a scroll-film experience is expected even before <video src> lands */
const FILM_STAGE_SELECTOR = [
  "[data-iz-film-scrub]",
  ".iz-scrub--film",
  ".stage-pin",
  "#track.stage-track",
  ".stage-track",
  "video#v",
  "#vVariety",
  ".vhero__video",
  "script[data-iz-chapters]",
].join(",");

/** Stall window: browser stopped buffering a huge file but playback is possible */
const STALL_ACCEPT_MS = 4500;
/** Minimum buffered fraction before a stall can count as ready */
const STALL_MIN_FRAC = 0.55;
/** DOM must stay unchanged this long before we call it ready */
const SETTLE_MS = 700;
/** Never settle earlier than this after the iframe `load` event */
const MIN_AFTER_LOAD_MS = 900;
/** If we're stuck near the end with no meaningful progress, open anyway */
const HIGH_STALL_MS = 4200;
const HIGH_STALL_PCT = 88;
/** Film stage without a scrub video forever — give up waiting */
const FILM_ORPHAN_MS = 7000;

function bufferedFraction(v: HTMLVideoElement): number {
  const d = v.duration;
  if (!Number.isFinite(d) || d <= 0) return 0;
  let covered = 0;
  try {
    for (let i = 0; i < v.buffered.length; i += 1) {
      covered += v.buffered.end(i) - v.buffered.start(i);
    }
  } catch {
    return 0;
  }
  return Math.min(1, covered / d);
}

function videoSrc(v: HTMLVideoElement): string {
  return (
    v.currentSrc ||
    v.getAttribute("src") ||
    v.querySelector("source")?.getAttribute("src") ||
    ""
  );
}

function isScrubVideo(v: HTMLVideoElement, doc: Document): boolean {
  if (v.matches(SCRUB_VIDEO_SELECTOR)) return true;
  // Only treat non-loop videos as scrub when a film stage exists AND the video
  // sits inside that stage — not every hero MP4 without loop.
  if (!doc.querySelector(FILM_STAGE_SELECTOR)) return false;
  if (v.loop) return false;
  return Boolean(
    v.closest(
      "[data-iz-film-scrub], .iz-scrub--film, .stage-pin, .stage-track, #track"
    )
  );
}

function visibleOverlay(win: Window, el: Element): boolean {
  const cs = win.getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden") return false;
  if (parseFloat(cs.opacity || "1") < 0.4) return false;
  if (cs.position !== "fixed" && cs.position !== "absolute") return false;
  const r = el.getBoundingClientRect();
  return r.width >= win.innerWidth * 0.6 && r.height >= win.innerHeight * 0.6;
}

function imageDone(img: HTMLImageElement): boolean {
  // complete + naturalWidth 0 = broken asset; treat as done so it never blocks at 97%
  return img.complete;
}

export type SameOriginProbe = {
  tick(): ReadinessSnapshot;
};

export function createSameOriginProbe(frame: HTMLIFrameElement): SameOriginProbe {
  let bestPct = 0;
  let sig = "";
  let sigSince = performance.now();
  let highSince: number | null = null;
  let filmOrphanSince: number | null = null;
  /* The iframe is server-rendered, so its `load` event can fire before React
     hydrates — never rely on onLoad; watch readyState instead. */
  let completeAt: number | null = null;
  const stalls = new WeakMap<HTMLVideoElement, { frac: number; since: number }>();
  const primed = new WeakSet<Element>();
  const sizes = new Map<string, number>();
  const sizeAsked = new Set<string>();

  const askSize = (url: string) => {
    if (!url || sizeAsked.has(url)) return;
    sizeAsked.add(url);
    fetch(url, { method: "HEAD", cache: "force-cache" })
      .then((r) => {
        const n = Number(r.headers.get("content-length") || 0);
        if (n > 0) sizes.set(url, n);
      })
      .catch(() => {});
  };

  return {
    tick() {
      const win = frame.contentWindow;
      const doc = frame.contentDocument;
      const units: Unit[] = [];
      const pending: string[] = [];
      const now = performance.now();

      if (!win || !doc) {
        return { pct: bestPct, ready: false, label: "Sayfa açılıyor", pending: ["frame"] };
      }

      // 1. Document
      const docDone = doc.readyState === "complete";
      if (docDone && completeAt === null) completeAt = now;
      if (!docDone) completeAt = null; // navigated again
      units.push({ key: "doc", weight: 0.6, frac: docDone ? 1 : 0.3, label: "Sayfa açılıyor" });
      if (!docDone) pending.push("document");

      // 2. Fonts
      const fontsDone = !doc.fonts || doc.fonts.status === "loaded";
      units.push({ key: "fonts", weight: 0.4, frac: fontsDone ? 1 : 0, label: "Yazı tipleri hazırlanıyor" });
      if (!fontsDone) pending.push("fonts");

      // 3. Images (force lazy ones — a half-loaded gallery is a broken gallery)
      const imgs = Array.from(doc.images).filter((img) => {
        const s = img.currentSrc || img.src || "";
        return s && !s.startsWith("data:");
      });
      let imgDone = 0;
      for (const img of imgs) {
        if (img.loading === "lazy" && !primed.has(img)) {
          primed.add(img);
          try {
            img.loading = "eager";
          } catch {
            /* noop */
          }
        }
        // Broken images (complete + naturalWidth 0) must not block forever
        if (imageDone(img) || (img.complete && img.naturalWidth === 0)) imgDone += 1;
      }
      if (imgs.length) {
        units.push({
          key: "img",
          weight: Math.min(12, Math.max(0.5, imgs.length * 0.2)),
          frac: imgDone / imgs.length,
          label: "Görseller hazırlanıyor",
        });
        // Don't block ready on a few leftover images once most are in
        const imgFrac = imgDone / imgs.length;
        if (imgFrac < 0.92) pending.push(`img ${imgDone}/${imgs.length}`);
      }

      // 4. Videos — ONLY real scrub/film targets, not every non-looping clip
      const videoEls = Array.from(doc.querySelectorAll("video"));
      const scrubEls = videoEls.filter((v) => isScrubVideo(v, doc));
      const expectsFilm =
        Boolean(doc.querySelector(FILM_STAGE_SELECTOR)) || scrubEls.length > 0;
      let scrubReadyCount = 0;

      for (const v of videoEls) {
        const url = videoSrc(v);
        const scrub = isScrubVideo(v, doc);
        if (!primed.has(v)) {
          primed.add(v);
          try {
            if (scrub && v.preload !== "auto") {
              v.preload = "auto";
              if (url && v.readyState === 0) v.load();
            }
          } catch {
            /* noop */
          }
        }
        if (v.error) continue; // never block on a broken file

        if (!url) {
          if (scrub) {
            units.push({
              key: `vid:pending:${scrubReadyCount}`,
              weight: 14,
              frac: 0.08,
              label: "Sahneler yükleniyor",
            });
            pending.push("scrub pending");
          }
          continue;
        }

        const frac = bufferedFraction(v);
        if (scrub) {
          askSize(url);
          const size = sizes.get(url) || 0;
          const weight = size ? Math.min(60, Math.max(2, size / 1e6)) : 12;
          let done =
            frac >= 0.92 ||
            (v.readyState >= 3 && frac >= 0.75) ||
            (v.readyState >= 4 && frac >= 0.55);
          if (!done && v.readyState >= 1) {
            const st = stalls.get(v);
            if (!st || frac > st.frac + 0.004) {
              stalls.set(v, { frac, since: now });
            } else if (
              now - st.since > STALL_ACCEPT_MS &&
              frac >= STALL_MIN_FRAC
            ) {
              done = true;
            } else if (
              now - st.since > STALL_ACCEPT_MS * 1.6 &&
              v.readyState >= 2
            ) {
              // Metadata + some buffer: enough for seek-scrub to start
              done = true;
            }
          }
          if (done) scrubReadyCount += 1;
          const f = done ? 1 : Math.min(0.99, Math.max(0.05, frac));
          units.push({
            key: `vid:${url}`,
            weight,
            frac: f,
            label: "Sahneler yükleniyor",
          });
          if (!done)
            pending.push(
              `scrub ${url.split("/").pop()} ${Math.round(frac * 100)}%`
            );
        } else {
          // Ambient / loop / hero clip — only need first frames
          const done = v.readyState >= 2 || frac >= 0.15;
          units.push({
            key: `vid:${url}`,
            weight: 1.2,
            frac: done ? 1 : Math.max(0.1, frac),
            label: "Medya hazırlanıyor",
          });
          if (!done) pending.push(`clip ${url.split("/").pop()}`);
        }
      }

      // Film stage present but scrub not ready yet (src arrives after hydration)
      if (expectsFilm && scrubReadyCount === 0) {
        const alreadyPendingScrub = pending.some((p) => p.startsWith("scrub"));
        if (!alreadyPendingScrub) {
          if (filmOrphanSince === null) filmOrphanSince = now;
          const orphanLong = now - (filmOrphanSince || now) > FILM_ORPHAN_MS;
          if (!orphanLong) {
            units.push({
              key: "film-stage",
              weight: 16,
              frac: 0.18,
              label: "Sahneler yükleniyor",
            });
            pending.push("film stage");
          } else {
            // Stage marker without a real scrub video — don't trap at 97%
            units.push({
              key: "film-stage",
              weight: 2,
              frac: 1,
              label: "Sahneler yükleniyor",
            });
          }
        }
      } else {
        filmOrphanSince = null;
      }

      // 5. The demo's own loading screen / loading classes
      let loaderUp = false;
      for (const sel of LOADER_SELECTORS) {
        const el = doc.querySelector(sel);
        if (!el) continue;
        if (
          el.classList.contains("is-done") ||
          el.getAttribute("aria-hidden") === "true"
        )
          continue;
        if (el && visibleOverlay(win, el)) {
          loaderUp = true;
          break;
        }
      }
      const rootLoading =
        doc.documentElement.classList.contains("is-loading") ||
        Boolean(doc.body?.classList.contains("is-loading"));
      // Soft-wait on page loaders: don't hard-block forever if only loader remains
      if (loaderUp || rootLoading) {
        pending.push("page loader");
      }
      units.push({
        key: "loader",
        weight: 1.0,
        frac: loaderUp || rootLoading ? 0.4 : 1,
        label: "Deneyim hazırlanıyor",
      });

      // Weighted progress
      let wSum = 0;
      let fSum = 0;
      for (const u of units) {
        wSum += u.weight;
        fSum += u.weight * u.frac;
      }
      const raw = wSum ? fSum / wSum : 0;

      // Critical pending = scrub/doc/fonts; soft pending can be waived when high
      const criticalPending = pending.filter(
        (p) =>
          p === "document" ||
          p === "fonts" ||
          p === "frame" ||
          p.startsWith("scrub") ||
          p === "film stage"
      );
      const softOnly =
        pending.length > 0 &&
        criticalPending.length === 0 &&
        raw >= 0.9;

      // DOM stability
      const nextSig = [
        imgs.length,
        videoEls.length,
        scrubReadyCount,
        videoEls.filter((v) => Boolean(videoSrc(v))).length,
        doc.querySelectorAll("canvas").length,
        doc.body ? doc.body.childElementCount : 0,
      ].join("|");
      if (nextSig !== sig) {
        sig = nextSig;
        sigSince = now;
      }
      const settled = now - sigSince >= SETTLE_MS;
      const afterLoad =
        completeAt !== null && now - completeAt >= MIN_AFTER_LOAD_MS;

      let ready =
        (pending.length === 0 || softOnly) && settled && afterLoad;

      // High-stall escape: stuck at ~97 visually because ready never flips
      const displayPct = ready ? 100 : Math.min(97, Math.round(raw * 100));
      if (!ready && displayPct >= HIGH_STALL_PCT) {
        if (highSince === null) highSince = now;
        else if (now - highSince > HIGH_STALL_MS && afterLoad) {
          ready = true;
        }
      } else if (!ready) {
        highSince = null;
      }

      bestPct = Math.max(bestPct, ready ? 100 : displayPct);

      const worst = units
        .filter((u) => u.frac < 1)
        .sort((a, b) => b.weight * (1 - b.frac) - a.weight * (1 - a.frac))[0];
      const label = ready ? "Hazır" : worst?.label ?? "Son dokunuşlar";

      return { pct: bestPct, ready, label, pending };
    },
  };
}
