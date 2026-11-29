"use client";

import { useEffect, useRef, useState } from "react";

const END = Date.parse("2026-12-31T23:59:59+03:00") + 1000;
const START = Date.parse("2026-11-24T00:00:00+03:00");
const STORAGE_SNOW = "izden-yb-kar";
const STORAGE_STRIP = "izden-yb-serit";

function campaignOpen(now = Date.now()) {
  return now >= START && now < END;
}

export function NewYearSeason() {
  const [open, setOpen] = useState(false);
  const [stripClosed, setStripClosed] = useState(false);
  const [snowOn, setSnowOn] = useState(true);
  const [left, setLeft] = useState({ d: 0, h: 0, m: 0, s: 0 });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lightsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce =
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      if (sessionStorage.getItem(STORAGE_STRIP) === "kapali") setStripClosed(true);
      const pref = localStorage.getItem(STORAGE_SNOW);
      setSnowOn(pref ? pref === "acik" : !reduce);
    } catch {
      setSnowOn(!reduce);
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
    if (!open || !lightsRef.current) return;
    const host = lightsRef.current;
    const draw = () => {
      const gap = innerWidth < 640 ? 46 : 58;
      const n = Math.ceil(innerWidth / gap) + 1;
      const colors = ["s", "k", "s", "y"] as const;
      host.innerHTML = Array.from({ length: n }, (_, i) => {
        const c = colors[i % 4];
        const leftPx = i * gap + gap / 2;
        const delay = ((i * 0.73) % 3.1).toFixed(2);
        const dur = (2.4 + ((i * 0.37) % 1.6)).toFixed(2);
        return `<i class="${c}" style="left:${leftPx}px;animation-delay:-${delay}s;animation-duration:${dur}s"></i>`;
      }).join("");
    };
    draw();
    let t = 0;
    const onResize = () => {
      clearTimeout(t);
      t = window.setTimeout(draw, 140);
    };
    addEventListener("resize", onResize);
    return () => {
      removeEventListener("resize", onResize);
      clearTimeout(t);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !snowOn) {
      const c = canvasRef.current;
      if (c) c.hidden = true;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.hidden = false;

    type Flake = { x: number; y: number; r: number; v: number; f: number; s: number; k: number };
    const layers = [
      { r: [0.6, 1.1] as const, v: [14, 26] as const, a: 0.32, pay: 0.5 },
      { r: [1.2, 1.9] as const, v: [26, 44] as const, a: 0.5, pay: 0.33 },
      { r: [2.0, 3.0] as const, v: [44, 70] as const, a: 0.72, pay: 0.17 },
    ];
    let flakes: Flake[] = [];
    let sprites: HTMLCanvasElement[] = [];
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const makeSprite = (r: number) => {
      const s = document.createElement("canvas");
      const d = Math.ceil(r * 2 * dpr) + 2;
      s.width = s.height = d;
      const x = s.getContext("2d")!;
      const g = x.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.45, "rgba(255,255,255,.85)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, d, d);
      return s;
    };
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth;
      h = innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      sprites = layers.map((k) => makeSprite(k.r[1] * 1.6));
      const mobile = w < 640;
      const n = Math.round(Math.min(mobile ? 50 : 130, (w * h) / (mobile ? 9500 : 12000)));
      flakes = [];
      layers.forEach((k, ki) => {
        for (let i = 0; i < Math.round(n * k.pay); i++) {
          flakes.push({
            k: ki,
            x: Math.random() * w,
            y: Math.random() * h,
            r: rnd(k.r[0], k.r[1]),
            v: rnd(k.v[0], k.v[1]),
            f: Math.random() * 6.28,
            s: rnd(0.4, 1.1),
          });
        }
      });
    };
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const wind = Math.sin(t / 7000) * 8;
      for (const p of flakes) {
        const k = layers[p.k];
        p.f += dt * p.s;
        p.y += p.v * dt;
        p.x += (Math.sin(p.f) * 10 * (p.k + 1) / 3 + wind) * dt;
        if (p.y > h + 6) {
          p.y = -6;
          p.x = Math.random() * w;
        }
        if (p.x > w + 6) p.x = -6;
        else if (p.x < -6) p.x = w + 6;
        const sp = sprites[p.k];
        const d = p.r * 3.2 * dpr;
        ctx.globalAlpha = k.a;
        ctx.drawImage(sp, p.x * dpr - d / 2, p.y * dpr - d / 2, d, d);
      }
    };
    resize();
    raf = requestAnimationFrame(frame);
    let rz = 0;
    const onResize = () => {
      clearTimeout(rz);
      rz = window.setTimeout(resize, 180);
    };
    addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(rz);
      removeEventListener("resize", onResize);
    };
  }, [open, snowOn]);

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
      <div ref={lightsRef} className="yb-isiklar" aria-hidden />
      <canvas ref={canvasRef} className="yb-kar" aria-hidden />
      <button
        type="button"
        className="yb-kar-dugme"
        aria-pressed={snowOn}
        aria-label={snowOn ? "Kar yağışını kapat" : "Kar yağışını aç"}
        onClick={() => {
          const next = !snowOn;
          setSnowOn(next);
          try {
            localStorage.setItem(STORAGE_SNOW, next ? "acik" : "kapali");
          } catch {
            /* ignore */
          }
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7" />
          <path d="m9.5 3.5 2.5 2 2.5-2M9.5 20.5l2.5-2 2.5 2M3.6 10.2l3.1-.5-1.1-3M20.4 13.8l-3.1.5 1.1 3M3.6 13.8l3.1.5-1.1 3M20.4 10.2l-3.1-.5 1.1-3" />
        </svg>
        <span>Kar: {snowOn ? "açık" : "kapalı"}</span>
      </button>
    </>
  );
}
