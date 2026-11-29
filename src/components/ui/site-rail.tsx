"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { PORTAL_SITES, type Site } from "@/lib/sites";

function mobileSrc(site: Site): string {
  if (site.previewMobile) return site.previewMobile;
  return site.preview;
}

const css = `
.site-rail {
  position: relative;
  width: 100%;
  background: #050506;
  color: #e8e8ea;
  padding: clamp(3rem, 8vw, 5.5rem) 0 clamp(2.5rem, 6vw, 4rem);
  overflow: hidden;
}
.site-rail__head {
  display: flex;
  flex-direction: column;
  gap: .55rem;
  padding: 0 clamp(1.25rem, 4vw, 3rem);
  margin-bottom: clamp(1.5rem, 4vw, 2.25rem);
  max-width: 40rem;
}
.site-rail__kicker {
  margin: 0;
  font-size: .72rem;
  letter-spacing: .18em;
  text-transform: uppercase;
  color: rgba(232,232,234,.45);
  font-weight: 600;
}
.site-rail__title {
  margin: 0;
  font-size: clamp(1.45rem, 3.2vw, 2rem);
  font-weight: 600;
  letter-spacing: -.02em;
  line-height: 1.15;
  color: #f2f2f4;
}
.site-rail__hint {
  margin: 0;
  font-size: .9rem;
  line-height: 1.45;
  color: rgba(232,232,234,.52);
}
.site-rail__track-wrap {
  position: relative;
}
.site-rail__fade {
  pointer-events: none;
  position: absolute;
  top: 0;
  bottom: 1.25rem;
  width: clamp(2rem, 6vw, 4.5rem);
  z-index: 2;
}
.site-rail__fade--l {
  left: 0;
  background: linear-gradient(90deg, #050506 0%, transparent 100%);
}
.site-rail__fade--r {
  right: 0;
  background: linear-gradient(270deg, #050506 0%, transparent 100%);
}
.site-rail__track {
  display: flex;
  gap: clamp(1rem, 2.5vw, 1.6rem);
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding: .35rem clamp(1.25rem, 4vw, 3rem) 1.4rem;
  overscroll-behavior-x: contain;
}
.site-rail__track::-webkit-scrollbar { display: none; }
.site-rail__card {
  flex: 0 0 auto;
  width: min(42vw, 168px);
  scroll-snap-align: center;
  text-decoration: none;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: .7rem;
}
@media (min-width: 900px) {
  .site-rail__card { width: min(18vw, 196px); }
}
.site-rail__phone {
  position: relative;
  aspect-ratio: 9 / 19.2;
  border-radius: 1.35rem;
  background: #111114;
  border: 1px solid rgba(255,255,255,.1);
  box-shadow:
    0 0 0 1px rgba(0,0,0,.55),
    0 18px 40px rgba(0,0,0,.45);
  overflow: hidden;
}
.site-rail__phone::after {
  content: "";
  position: absolute;
  top: .45rem;
  left: 50%;
  transform: translateX(-50%);
  width: 28%;
  height: .28rem;
  border-radius: 999px;
  background: rgba(0,0,0,.45);
  z-index: 2;
}
.site-rail__shot {
  object-fit: cover;
  object-position: top center;
}
.site-rail__meta {
  display: flex;
  flex-direction: column;
  gap: .15rem;
  padding: 0 .15rem;
}
.site-rail__name {
  margin: 0;
  font-size: .86rem;
  font-weight: 600;
  letter-spacing: -.01em;
  color: #f0f0f2;
}
.site-rail__cat {
  margin: 0;
  font-size: .72rem;
  color: rgba(232,232,234,.48);
}
@media (prefers-reduced-motion: reduce) {
  .site-rail__track { scroll-behavior: auto; }
}
`;

export default function SiteRail() {
  const trackRef = useRef<HTMLDivElement>(null);
  const sites = PORTAL_SITES;

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let raf = 0;
    let paused = false;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(32, now - last);
      last = now;
      if (!paused && track.scrollWidth > track.clientWidth) {
        track.scrollLeft += dt * 0.028;
        if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) {
          track.scrollLeft = 0;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const pause = () => {
      paused = true;
    };
    const resume = () => {
      paused = false;
      last = performance.now();
    };

    track.addEventListener("pointerdown", pause);
    track.addEventListener("touchstart", pause, { passive: true });
    track.addEventListener("wheel", pause, { passive: true });
    track.addEventListener("pointerleave", resume);

    return () => {
      cancelAnimationFrame(raf);
      track.removeEventListener("pointerdown", pause);
      track.removeEventListener("touchstart", pause);
      track.removeEventListener("wheel", pause);
      track.removeEventListener("pointerleave", resume);
    };
  }, []);

  return (
    <section className="site-rail" aria-label="Örnek siteler">
      <style>{css}</style>
      <div className="site-rail__head">
        <p className="site-rail__kicker">Portföy</p>
        <h2 className="site-rail__title">Örnek siteler</h2>
        <p className="site-rail__hint">Kaydırın — her biri canlı demoya açılır.</p>
      </div>
      <div className="site-rail__track-wrap">
        <div className="site-rail__fade site-rail__fade--l" aria-hidden />
        <div className="site-rail__fade site-rail__fade--r" aria-hidden />
        <div className="site-rail__track" ref={trackRef}>
          {sites.map((site) => (
            <Link
              key={site.slug}
              href={`/incele/${site.slug}`}
              className="site-rail__card"
            >
              <div className="site-rail__phone">
                <Image
                  src={mobileSrc(site)}
                  alt=""
                  fill
                  unoptimized
                  sizes="196px"
                  className="site-rail__shot"
                />
              </div>
              <div className="site-rail__meta">
                <p className="site-rail__name">{site.name}</p>
                <p className="site-rail__cat">{site.category}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
