"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import type { City } from "@/lib/data/home-showcase";
import map from "@/lib/data/tulsa-metro-map.json";
import { cn } from "@/lib/utils";

type MapCity = {
  name: string;
  area: string;
  outline: string;
  label: [number, number];
  box: [number, number, number, number];
  perimeter: number;
};

const cities = map.cities as unknown as Record<string, MapCity>;
const W = map.width;
const H = map.height;

/** The order the idle tour visits the towns: zig-zags so the eye travels. */
const TOUR = ["broken-arrow", "tulsa", "jenks", "owasso", "bixby", "coweta"];
const TOUR_MS = 3400;

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeMotion(onChange: () => void) {
  const mq = window.matchMedia(MOTION_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
function prefersLessMotion() {
  return window.matchMedia(MOTION_QUERY).matches;
}

/**
 * A real map of the Tulsa metro in the brand navy: OpenStreetMap streets
 * and rivers baked into one image, with the Census city limits drawn on top.
 *
 * Point at a town (its pill, its chip on the left, or anywhere inside its
 * city limits) and its boundary draws itself as a marching dotted line,
 * with a postcard of the town above its pill. Left alone, the map tours the
 * towns on its own while it is on screen; it holds still for anybody who
 * has asked for less motion.
 *
 * Data comes from Brain Storming/home-hub/metro-map-data/build_metro_map.py.
 */
export function MetroMapLive({ towns }: { towns: readonly City[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [touring, setTouring] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const calm = useSyncExternalStore(subscribeMotion, prefersLessMotion, () => false);
  // With less motion there is no tour: Broken Arrow, the live town, stays lit.
  const active = hovered ?? (calm && visible ? "broken-arrow" : touring);

  const town = useCallback((slug: string) => towns.find((t) => t.slug === slug), [towns]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The idle tour: only on screen, only when nobody is pointing at anything.
  const last = useRef(-1);
  useEffect(() => {
    if (!visible || hovered || calm) return;
    const step = () => {
      last.current = (last.current + 1) % TOUR.length;
      setTouring(TOUR[last.current] ?? null);
    };
    const first = window.setTimeout(step, last.current < 0 ? 700 : TOUR_MS);
    const id = window.setInterval(step, TOUR_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [visible, hovered, calm]);

  const enter = (slug: string) => () => setHovered(slug);
  const leave = () => setHovered(null);

  return (
    <div
      ref={root}
      className={cn("hh-live-map", visible && "is-visible", calm && "is-calm")}
      onMouseLeave={leave}
    >
      {/* ---------------- the map ---------------- */}
      <div className="hh-live-map__stage">
        <div className="hh-live-map__inner">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="hh-live-map__svg"
            role="img"
            aria-label="Map of the Tulsa metro showing the city limits of Tulsa, Broken Arrow, Jenks, Bixby, Owasso and Coweta"
          >
            <defs>
              <filter id="hhm-glow" x="-10%" y="-10%" width="120%" height="120%">
                <feGaussianBlur stdDeviation="6" />
              </filter>
              {Object.entries(cities).map(([slug, c]) => (
                <mask
                  key={slug}
                  id={`hhm-draw-${slug}`}
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width={W}
                  height={H}
                >
                  <path
                    d={c.outline}
                    pathLength={1}
                    className={cn("hh-live-map__drawmask", active === slug && "is-on")}
                  />
                </mask>
              ))}
            </defs>

            <g className="hh-live-map__drift">
              <image href="/maps/tulsa-metro-base-blue.webp?v=1" width={W} height={H} />

              {/* water moving down the Arkansas, traffic on the interstates */}
              <path d={map.river} className="hh-live-map__flow" />
              <path d={map.highways} className="hh-live-map__traffic" />

              {/* city limits: a faint wash always, brighter for the active town */}
              {Object.entries(cities).map(([slug, c]) => (
                <path
                  key={slug}
                  d={c.area}
                  fillRule="evenodd"
                  className={cn(
                    "hh-live-map__area",
                    active === slug && "is-on",
                    active && active !== slug && "is-off",
                  )}
                  onMouseEnter={enter(slug)}
                  onClick={() => {
                    const href = town(slug)?.href;
                    if (href) window.location.assign(href);
                  }}
                />
              ))}

              {/* the dotted perimeter, drawn on through its mask, then marching */}
              {Object.entries(cities).map(([slug, c]) => (
                <g key={slug} mask={`url(#hhm-draw-${slug})`} className="hh-live-map__edge">
                  <path
                    d={c.outline}
                    className={cn("hh-live-map__halo", active === slug && "is-on")}
                  />
                  <path
                    d={c.outline}
                    className={cn("hh-live-map__dots", active === slug && "is-on")}
                  />
                </g>
              ))}
            </g>
          </svg>

          {/* pills and postcards sit in HTML so they stay crisp at any size */}
          {Object.entries(cities).map(([slug, c], i) => {
            const t = town(slug);
            if (!t) return null;
            const live = t.status === "live";
            const on = active === slug;
            const style = {
              left: `${(c.label[0] / W) * 100}%`,
              top: `${(c.label[1] / H) * 100}%`,
              transitionDelay: `${300 + i * 90}ms`,
            };
            const pill = (
              <>
                <span className={cn("hh-live-map__dot", live && "is-live")} aria-hidden="true" />
                {t.name}
                {live ? <ArrowUpRight aria-hidden="true" className="size-4" /> : null}
              </>
            );
            return (
              <div
                key={slug}
                className={cn("hh-live-map__pin", on && "is-on")}
                style={style}
                onMouseEnter={enter(slug)}
              >
                <div className="hh-live-map__card" aria-hidden={!on}>
                  <Image src={t.photo} alt="" width={240} height={135} sizes="200px" />
                  <span>{live ? "Open now" : t.note}</span>
                </div>
                {live && t.href ? (
                  <a
                    href={t.href}
                    className="hh-live-map__pill is-live"
                    onFocus={enter(slug)}
                    onBlur={leave}
                  >
                    {pill}
                  </a>
                ) : (
                  <span
                    tabIndex={0}
                    className="hh-live-map__pill"
                    onFocus={enter(slug)}
                    onBlur={leave}
                  >
                    {pill}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ---------------- the panel, blended over the map's left side ---------------- */}
      <div className="hh-live-map__panel">
        <p className="hh-live-map__eyebrow">Oklahoma · Tulsa metro</p>
        <h3 className="hh-live-map__title">
          Explore by <em>town.</em>
        </h3>
        <p className="hh-live-map__lede">
          Point at a town to see its city limits. Broken Arrow is open now; the rest of the metro
          follows through 2027.
        </p>
        <ul className="hh-live-map__list">
          {TOUR.map((slug) => {
            const t = town(slug);
            if (!t) return null;
            const live = t.status === "live";
            const inner = (
              <>
                <span className={cn("hh-live-map__dot", live && "is-live")} aria-hidden="true" />
                <span className="flex-1">{t.name}</span>
                <span className="hh-live-map__status">{live ? "Open now" : "Soon"}</span>
              </>
            );
            return (
              <li key={slug}>
                {live && t.href ? (
                  <a
                    href={t.href}
                    className={cn("hh-live-map__row", active === slug && "is-on")}
                    onMouseEnter={enter(slug)}
                    onFocus={enter(slug)}
                    onBlur={leave}
                  >
                    {inner}
                  </a>
                ) : (
                  <span
                    tabIndex={0}
                    className={cn("hh-live-map__row", active === slug && "is-on")}
                    onMouseEnter={enter(slug)}
                    onFocus={enter(slug)}
                    onBlur={leave}
                  >
                    {inner}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <p className="hh-live-map__credit">{map.attribution}</p>
      </div>
    </div>
  );
}
