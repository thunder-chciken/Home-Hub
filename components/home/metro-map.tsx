"use client";

import Script from "next/script";
import { useEffect } from "react";

import type { City } from "@/lib/data/home-showcase";

declare global {
  interface Window {
    __hhMapBoot?: () => void;
  }
}

/**
 * The animated Tulsa-metro map, in the same style as the Window Fellas
 * service-area map: a marker tours the towns, each banner glows as it lands,
 * and hovering a town (chip or banner) dims the map and draws a gold line out
 * from Broken Arrow. Built with the animated-service-map skill; the source
 * art and map.json live in Brain Storming/home-hub/tulsa-map.
 *
 * The script finds its chips by the `.hh-map-chip` class inside the nearest
 * <section>, matching each chip's text to a banner. Live towns are links, so
 * their banner opens the town page too; coming-soon towns only light up.
 */
export function MetroMap({ cities }: { cities: readonly City[] }) {
  // Script only runs once per page load; after a client-side return to the
  // home page, boot the map again ourselves.
  useEffect(() => {
    window.__hhMapBoot?.();
  }, []);

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,.75fr)_minmax(0,1.5fr)] lg:gap-12">
      {/* eslint-disable-next-line @next/next/no-css-tags -- the map's own stylesheet, shipped with it */}
      <link rel="stylesheet" href="/maps/hh-tulsa-map.css" precedence="default" />

      <div>
        <p className="text-ink-muted mb-5 text-[15px] leading-relaxed">
          Broken Arrow is open now. Point at a town to see where it sits; the rest of the metro
          follows through 2027.
        </p>
        <ul className="flex flex-wrap gap-2.5">
          {cities.map((city) => (
            <li key={city.slug}>
              {city.href ? (
                <a href={city.href} className="hh-map-chip is-live">
                  {city.name}
                </a>
              ) : (
                <span tabIndex={0} className="hh-map-chip">
                  {city.name}
                </span>
              )}
            </li>
          ))}
          <li>
            <span tabIndex={0} className="hh-map-chip is-all">
              All towns
            </span>
          </li>
        </ul>
      </div>

      <div
        className="wf-map"
        data-wf-map
        role="img"
        aria-label="Illustrated map of the Tulsa metro: Tulsa, Owasso, Broken Arrow, Jenks, Bixby and Coweta"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the script lays banners over this exact image */}
        <img
          className="wf-map__base"
          src="/maps/hh-tulsa-map.webp"
          width={1672}
          height={941}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </div>

      <Script
        src="/maps/hh-tulsa-map.js?v=1"
        strategy="lazyOnload"
        onReady={() => window.__hhMapBoot?.()}
      />
    </div>
  );
}
