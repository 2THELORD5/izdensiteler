"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";

/** Portal site previews — local assets, not external CDNs. */
const IMAGE_URLS = [
  "/previews/kumrucu.jpg",
  "/previews/junesun.jpg",
  "/previews/cafe.jpg",
  "/previews/burger.jpg",
  "/previews/insaat.jpg",
  "/previews/galeri.jpg",
  "/previews/signal.jpg",
  "/previews/leaft.jpg",
  "/previews/ores.jpg",
  "/previews/peak.jpg",
  "/previews/blok.jpg",
  "/previews/greenit.jpg",
];

const Z_FAR = -2400;
const Z_NEAR = 780;
const RANGE = Z_NEAR - Z_FAR;
const DURATION = 18;
const FADE_IN = 0.06;
const FADE_OUT = 0.04;

const css = `
.endless-root,
.endless-root *,
.endless-root *::before,
.endless-root *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

.endless-root {
  position: relative;
  width: 100%;
  height: min(100svh, 920px);
  overflow: hidden;
  background-color: #000000;
  color: #ffffff;
  font-family: inherit;
  user-select: none;
  pointer-events: none;
}

.endless-root .endless-scene {
  position: absolute;
  inset: 0;
  -webkit-perspective: 1100px;
  perspective: 1100px;
  -webkit-perspective-origin: 50% 50%;
  perspective-origin: 50% 50%;
  -webkit-transform-style: preserve-3d;
  transform-style: preserve-3d;
}

.endless-root .endless-world {
  position: absolute;
  inset: 0;
  -webkit-transform: translate3d(0, 0, 0);
  transform: translate3d(0, 0, 0);
  -webkit-transform-style: preserve-3d;
  transform-style: preserve-3d;
}

.endless-root .endless-plane {
  position: absolute;
  top: 50%;
  left: 50%;
  background-color: #000000;
  -webkit-transform-style: preserve-3d;
  transform-style: preserve-3d;
  transform-origin: 50% 50%;
  -webkit-backface-visibility: hidden;
  backface-visibility: hidden;
  will-change: transform;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 18px 50px rgba(0,0,0,.45);
}

.endless-root .endless-plane img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  /* keep site logos / headers in frame — don't crop the top */
  object-position: center 12%;
  pointer-events: none;
  -webkit-transform: translateZ(0);
  transform: translateZ(0);
}

.endless-root .endless-title {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 50;
  transform: translate(-50%, -50%);
  color: #ffffff;
  font-family: inherit;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  line-height: 1;
  white-space: nowrap;
}

@media (min-width: 768px) {
  .endless-root .endless-title {
    font-size: 1.15rem;
  }
}

@media (min-width: 1200px) {
  .endless-root .endless-title {
    font-size: 1.45rem;
  }
}

.endless-root .endless-footer {
  position: absolute;
  bottom: max(1.5rem, env(safe-area-inset-bottom));
  left: 50%;
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  transform: translateX(-50%);
  color: #707070;
}

.endless-root .endless-globe {
  display: block;
  flex-shrink: 0;
}

.endless-root .endless-caption {
  color: #707070;
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  line-height: 1.3;
  text-align: center;
  white-space: nowrap;
}

@supports (-webkit-touch-callout: none) {
  .endless-root {
    overflow: visible;
    -webkit-clip-path: inset(0);
    clip-path: inset(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .endless-root .endless-plane {
    opacity: 0.55 !important;
  }
}
`;

function opacityForProgress(progress: number) {
  if (progress < FADE_IN) return Math.max(0, progress / FADE_IN);
  if (progress > 1 - FADE_OUT) return Math.max(0, (1 - progress) / FADE_OUT);
  return 1;
}

function getLayout() {
  const width = window.innerWidth;
  // Slightly taller planes so brand marks in the top of previews stay readable
  const planeW =
    width < 768 ? Math.min(width * 0.34, 196) : Math.min(width * 0.26, 420);
  return {
    planeW,
    planeH: planeW * (5 / 4),
    offsetX: width < 768 ? width * 0.28 : width * 0.3,
    angle: width < 768 ? 14 : 20,
  };
}

export default function Endless() {
  const worldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const world = worldRef.current;
    if (!world) return;
    const root = world.closest(".endless-root") as HTMLElement | null;

    const mobile = window.matchMedia("(max-width: 900px)").matches;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const allPlanes = Array.from(world.querySelectorAll<HTMLElement>(".endless-plane"));
    // Fewer planes on mobile = less GPU thrash
    const activeCount = mobile ? 6 : allPlanes.length;
    allPlanes.forEach((plane, i) => {
      plane.style.display = i < activeCount ? "" : "none";
    });
    const planes = allPlanes.slice(0, activeCount);
    const total = planes.length;
    const tweens: gsap.core.Tween[] = [];

    gsap.ticker.lagSmoothing(1000, 33);
    gsap.set(world, { force3D: true });

    const applyLayout = () => {
      const { planeW, planeH, offsetX, angle } = getLayout();
      planes.forEach((plane, index) => {
        const isLeft = index % 2 === 0;
        plane.style.width = `${planeW}px`;
        plane.style.height = `${planeH}px`;
        gsap.set(plane, {
          xPercent: -50,
          yPercent: -50,
          x: isLeft ? -offsetX : offsetX,
          y: 0,
          rotationY: isLeft ? angle : -angle,
          force3D: true,
        });
      });
    };

    applyLayout();

    planes.forEach((plane, index) => {
      const img = plane.querySelector("img") as HTMLImageElement;
      const startProgress = index / total;

      gsap.set(plane, { z: Z_FAR + startProgress * RANGE });
      img.style.opacity = String(opacityForProgress(startProgress));
      plane.style.zIndex = String(Math.round(startProgress * 1000));

      if (reduceMotion) return;

      const tween = gsap.fromTo(
        plane,
        { z: Z_FAR },
        {
          z: Z_NEAR,
          duration: mobile ? DURATION + 4 : DURATION,
          ease: "none",
          repeat: -1,
          immediateRender: false,
          onUpdate() {
            const progress = this.progress();
            img.style.opacity = String(opacityForProgress(progress));
            plane.style.zIndex = String(Math.round(progress * 1000));
          },
        }
      );

      tween.progress(startProgress);
      tweens.push(tween);
    });

    const pause = () => tweens.forEach((t) => t.pause());
    const play = () => tweens.forEach((t) => t.resume());
    let io: IntersectionObserver | null = null;
    if (root && "IntersectionObserver" in window) {
      io = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) play();
          else pause();
        },
        { threshold: 0.05 }
      );
      io.observe(root);
    }

    window.addEventListener("resize", applyLayout);

    return () => {
      window.removeEventListener("resize", applyLayout);
      io?.disconnect();
      tweens.forEach((tween) => tween.kill());
      gsap.killTweensOf(planes);
    };
  }, []);

  return (
    <section className="endless-root" aria-label="Demo görselleri koridoru">
      <style>{css}</style>
      <div className="endless-scene">
        <div className="endless-world" ref={worldRef}>
          {IMAGE_URLS.map((url) => (
            <div className="endless-plane" key={url}>
              <img src={url} alt="" loading="eager" decoding="async" />
            </div>
          ))}
        </div>
      </div>
      <h2 className="endless-title">Örnek siteler</h2>
      <div className="endless-footer">
        <svg
          className="endless-globe"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          height="22"
          width="22"
          aria-hidden="true"
        >
          <path
            stroke="currentColor"
            strokeWidth="1"
            d="M23 12c0 -6.075 -4.925 -11 -11 -11m11 11c0 6.075 -4.925 11 -11 11m11 -11c0 2.21 -4.925 4 -11 4S1 14.21 1 12M12 1C5.925 1 1 5.925 1 12M12 1c2.761 0 5 4.925 5 11s-2.239 11 -5 11m0 -22C9.239 1 7 5.925 7 12s2.239 11 5 11M1 12c0 6.075 4.925 11 11 11"
          />
        </svg>
        <p className="endless-caption">Fikirler markaları ileri taşır</p>
      </div>
    </section>
  );
}

export { Endless as Component };
