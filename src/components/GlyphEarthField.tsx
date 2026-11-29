"use client";

import { useEffect, useRef } from "react";

/**
 * Space-view Earth with city lights — fills GlyphPortal letter windows.
 */
export function GlyphEarthField() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduce =
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches;

    let dead = false;
    let raf = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let ro: ResizeObserver | null = null;

    (async () => {
      const THREE = await import("three");
      if (dead || !hostRef.current) return;
      const el = hostRef.current;
      const w0 = el.clientWidth || 800;
      const h0 = el.clientHeight || 800;

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(w0, h0, false);
      renderer.setClearColor(0x02040a, 1);
      el.appendChild(renderer.domElement);
      Object.assign(renderer.domElement.style, {
        width: "100%",
        height: "100%",
        display: "block",
      });

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, w0 / h0, 0.1, 80);
      camera.position.set(0, 0.15, 3.55);

      // soft starfield
      const starGeo = new THREE.BufferGeometry();
      const starCount = 900;
      const positions = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 40;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 40;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 40 - 8;
      }
      starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      scene.add(
        new THREE.Points(
          starGeo,
          new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.035,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
          })
        )
      );

      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      const [dayMap, nightMap] = await Promise.all([
        loader.loadAsync(
          "https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg"
        ),
        loader.loadAsync(
          "https://threejs.org/examples/textures/planets/earth_lights_2048.png"
        ),
      ]);
      if (dead) return;
      dayMap.colorSpace = THREE.SRGBColorSpace;
      nightMap.colorSpace = THREE.SRGBColorSpace;

      const globe = new THREE.Group();
      scene.add(globe);

      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(1.28, 64, 64),
        new THREE.MeshStandardMaterial({
          map: dayMap,
          emissiveMap: nightMap,
          emissive: new THREE.Color(0xfff1d6),
          emissiveIntensity: 2.6,
          roughness: 0.88,
          metalness: 0.06,
          color: new THREE.Color(0x6a7a8a),
        })
      );
      earth.rotation.y = Math.PI * 0.92;
      globe.add(earth);

      globe.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(1.32, 48, 48),
          new THREE.MeshBasicMaterial({
            color: 0x88b4ff,
            transparent: true,
            opacity: 0.08,
            side: THREE.BackSide,
          })
        )
      );

      const key = new THREE.DirectionalLight(0xdde8ff, 0.48);
      key.position.set(-3.0, 0.8, 1.6);
      scene.add(key);
      scene.add(new THREE.AmbientLight(0x0c141e, 0.4));
      const rim = new THREE.PointLight(0x6a90ff, 0.45, 16);
      rim.position.set(2.4, -0.6, 2.2);
      scene.add(rim);

      const resize = () => {
        if (!renderer || !hostRef.current) return;
        const w = hostRef.current.clientWidth;
        const h = hostRef.current.clientHeight;
        if (w < 2 || h < 2) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      ro = new ResizeObserver(resize);
      ro.observe(el);

      let last = performance.now();
      const tick = (now: number) => {
        if (dead || !renderer) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!reduce) earth.rotation.y += dt * 0.07;
        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })().catch(() => {
      /* letter windows still work with fallback bg */
    });

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
        renderer = null;
      }
      host.replaceChildren();
    };
  }, []);

  return (
    <div
      aria-hidden
      className="gp-field-photo gp-field-earth"
      style={{
        position: "absolute",
        inset: 0,
        background: "#02040a",
        transform: "scale(var(--gp-field-scale, 1))",
        transformOrigin: "center center",
      }}
    >
      <div ref={hostRef} style={{ position: "absolute", inset: 0 }} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse 55% 50% at 50% 48%, transparent 30%, rgba(2,4,10,0.35) 70%, rgba(2,4,10,0.72) 100%)",
        }}
      />
    </div>
  );
}
