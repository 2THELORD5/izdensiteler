"use client";

import { useEffect, useRef, useState } from "react";

const END = Date.parse("2026-12-31T23:59:59+03:00") + 1000;
const START = Date.parse("2026-11-24T00:00:00+03:00");
const STORAGE_STRIP = "izden-yb-serit";

function campaignOpen(now = Date.now()) {
  return now >= START && now < END;
}

export function NewYearSeason() {
  const [open, setOpen] = useState(false);
  const [stripClosed, setStripClosed] = useState(false);
  const [left, setLeft] = useState({ d: 0, h: 0, m: 0, s: 0 });
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(STORAGE_STRIP) === "kapali") setStripClosed(true);
    } catch {
      /* ignore */
    }
    if (!campaignOpen()) return;
    document.documentElement.classList.add("yilbasi-acik");
    setOpen(true);
    return () => document.documentElement.classList.remove("yilbasi-acik");
  }, []);

  useEffect(() => {
    if (!open) return;
    const tick = () => {
      const ms = Math.max(0, END - Date.now());
      const s = Math.floor(ms / 1000);
      setLeft({
        d: Math.floor(s / 86400),
        h: Math.floor((s % 86400) / 3600),
        m: Math.floor((s % 3600) / 60),
        s: s % 60,
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const reduce =
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mobile =
      typeof matchMedia === "function" && matchMedia("(max-width: 900px)").matches;
    if (reduce || mobile) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    type Flake = { x: number; y: number; r: number; v: number; f: number };
    let flakes: Flake[] = [];
    let sprite: HTMLCanvasElement | null = null;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    let visible = true;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);

    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.25);
      w = innerWidth;
      h = innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const s = document.createElement("canvas");
      const d = Math.ceil(4 * dpr) + 2;
      s.width = s.height = d;
      const x = s.getContext("2d")!;
      const g = x.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.5, "rgba(255,255,255,.7)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, d, d);
      sprite = s;
      const n = Math.min(36, Math.round((w * h) / 30000));
      flakes = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: rnd(0.7, 1.7),
        v: rnd(16, 34),
        f: Math.random() * 6.28,
      }));
    };

    const frame = (t: number) => {
      if (!visible) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!sprite) return;
      const wind = Math.sin(t / 9000) * 5;
      ctx.globalAlpha = 0.42;
      for (const p of flakes) {
        p.f += dt * 0.7;
        p.y += p.v * dt;
        p.x += (Math.sin(p.f) * 6 + wind) * dt;
        if (p.y > h + 6) {
          p.y = -6;
          p.x = Math.random() * w;
        }
        if (p.x > w + 6) p.x = -6;
        else if (p.x < -6) p.x = w + 6;
        const d = p.r * 2.8 * dpr;
        ctx.drawImage(sprite, p.x * dpr - d / 2, p.y * dpr - d / 2, d, d);
      }
    };

    resize();
    raf = requestAnimationFrame(frame);
    let rz = 0;
    const onResize = () => {
      clearTimeout(rz);
      rz = window.setTimeout(resize, 220);
    };
    const onVis = () => {
      visible = !document.hidden;
      if (visible && !raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(rz);
      removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [open]);

  if (!open) return null;
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));

  return (
    <>
      {!stripClosed ? (
        <div className="yb-serit" role="region" aria-label="Yılbaşı dönemi">
          <div className="yb-serit-inner">
            <span className="yb-serit-star" aria-hidden>
              ✦
            </span>
            <span className="yb-serit-label">Yılbaşı dönemi · İzden</span>
            <span className="yb-serit-time" aria-live="polite">
              {left.d}g {pad(left.h)}:{pad(left.m)}:{pad(left.s)}
            </span>
            <a href="#teklif" className="yb-serit-cta">
              Teklif al →
            </a>
            <button
              type="button"
              className="yb-serit-kapat"
              aria-label="Kampanya şeridini kapat"
              onClick={() => {
                setStripClosed(true);
                try {
                  sessionStorage.setItem(STORAGE_STRIP, "kapali");
                } catch {
                  /* ignore */
                }
              }}
            >
              ×
            </button>
          </div>
        </div>
      ) : null}
      <canvas ref={canvasRef} className="yb-kar" aria-hidden />
    </>
  );
}
