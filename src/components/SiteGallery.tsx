"use client";

import { PORTAL_SITES } from "@/lib/sites";
import { SiteCard } from "./SiteCard";

export function SiteGallery() {
  return (
    <section id="siteler" className="sites">
      <div className="section-head">
        <p className="eyebrow">Örnekler</p>
        <h2>
          Canlı demolar.
          <br />
          <em>Gir · incele · karşılaştır.</em>
        </h2>
        <p className="section-sub">
          Tüm örnekler tek listede — beğendiğinizi işaretleyip teklife bağlayın.
        </p>
      </div>
      <div className="site-bento">
        {PORTAL_SITES.map((site, i) => (
          <SiteCard key={site.slug} site={site} index={i} />
        ))}
      </div>
    </section>
  );
}
