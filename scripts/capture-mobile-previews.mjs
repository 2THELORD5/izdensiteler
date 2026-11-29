#!/usr/bin/env node
/**
 * Capture 9:16 mobile hero screenshots from local demos / live originals.
 * Usage: node scripts/capture-mobile-previews.mjs
 */
import { chromium, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "public/previews/m");
const BASE = process.env.PORTAL_BASE || "http://127.0.0.1:5300";

const TARGETS = [
  { slug: "kumrucu", url: `${BASE}/demos/kumrucu/index.html` },
  { slug: "junesun", url: "https://www.junesun.com.tr/?intro=1" },
  { slug: "cafe", url: `${BASE}/demos/cafe/index.html` },
  { slug: "burger", url: `${BASE}/demos/burger/index.html` },
  { slug: "insaat", url: `${BASE}/demos/insaat/index.html` },
  { slug: "galeri", url: `${BASE}/demos/galeri/index.html` },
  { slug: "signal", url: `${BASE}/demos/signal/index.html` },
  { slug: "ores", url: `${BASE}/demos/moos-ores/index.html` },
  { slug: "leaft", url: `${BASE}/demos/moos-leaft/index.html` },
  { slug: "trio", url: `${BASE}/demos/moos-trio/index.html` },
  { slug: "sapa", url: `${BASE}/demos/moos-sapa/index.html` },
  { slug: "bold", url: `${BASE}/demos/moos-bold/index.html` },
  { slug: "kstudio", url: `${BASE}/demos/moos-kstudio/index.html` },
  { slug: "greenit", url: `${BASE}/demos/moos-greenit/index.html` },
  { slug: "grids", url: `${BASE}/demos/moos-grids/index.html` },
  { slug: "retro", url: `${BASE}/demos/moos-retro/index.html` },
  { slug: "peak", url: `${BASE}/demos/moos-peak/index.html` },
  { slug: "blok", url: `${BASE}/demos/moos-blok/index.html` },
  { slug: "niche", url: `${BASE}/demos/moos-niche/index.html` },
  { slug: "nacre", url: `${BASE}/demos/ascenta-nacre/index.html` },
  { slug: "pivoine", url: `${BASE}/demos/ascenta-pivoine/index.html` },
  { slug: "lumen", url: `${BASE}/demos/atelier-lumen/index.html` },
  { slug: "kor", url: `${BASE}/demos/atelier-kor/index.html` },
  { slug: "noir", url: `${BASE}/demos/atelier-noir/index.html` },
  { slug: "meridian", url: `${BASE}/demos/atelier-meridian/index.html` },
  { slug: "velvet", url: `${BASE}/demos/atelier-velvet/index.html` },
  { slug: "atlas", url: `${BASE}/demos/atelier-atlas/index.html` },
  { slug: "solace", url: `${BASE}/demos/atelier-solace/index.html` },
  { slug: "forge", url: `${BASE}/demos/atelier-forge/index.html` },
  { slug: "rivet", url: `${BASE}/demos/atelier-rivet/index.html` },
  { slug: "amber", url: `${BASE}/demos/atelier-amber/index.html` },
  { slug: "lumora-studio", url: `${BASE}/demos/lumora-studio/index.html` },
  { slug: "baseline", url: `${BASE}/demos/baseline/index.html` },
  { slug: "laocoon", url: `${BASE}/demos/laocoon/index.html` },
];

fs.mkdirSync(outDir, { recursive: true });

const phone = devices["iPhone 13"];

async function capture(browser, { slug, url }) {
  const context = await browser.newContext({
    ...phone,
    colorScheme: "dark",
    locale: "tr-TR",
  });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(1800);
    // dismiss common loaders / intros if present
    await page.evaluate(() => {
      document.querySelectorAll("[data-loader],.loader,.intro-skip,.skip").forEach((el) => {
        try {
          el.click?.();
        } catch {}
      });
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(600);
    const file = path.join(outDir, `${slug}.jpg`);
    await page.screenshot({
      path: file,
      type: "jpeg",
      quality: 82,
      fullPage: false,
    });
    console.log("ok", slug, file);
  } catch (err) {
    console.error("fail", slug, err.message);
  } finally {
    await context.close();
  }
}

const browser = await chromium.launch({ headless: true });
for (const t of TARGETS) {
  await capture(browser, t);
}
await browser.close();
console.log("done");
