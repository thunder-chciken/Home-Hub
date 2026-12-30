"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { Circle, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";

import { cn } from "@/lib/utils";

import styles from "./service-area-map.module.css";

/**
 * Real map for the "Where do you work?" step of the pro sign-up.
 *
 * Every picked town gets a pin that drops in and a see-through circle showing
 * how far the pro will drive from it. Unpicked towns are small dots that can be
 * tapped to pick them. Client-only (Leaflet touches `window` on import), so it
 * is loaded with `next/dynamic({ ssr: false })`.
 */

/** Town centres (city hall area), from public map data. */
export const TOWN_POINTS: Record<string, [number, number]> = {
  "broken-arrow": [36.0526, -95.7908],
  tulsa: [36.154, -95.9928],
  jenks: [36.0229, -95.9683],
  bixby: [35.942, -95.8833],
  owasso: [36.2695, -95.8547],
  coweta: [35.9518, -95.6508],
};

const METERS_PER_MILE = 1609.344;
const BLUE = "#0449f0";

const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="46" viewBox="0 0 26 36" aria-hidden="true">
  <path d="M13 0C5.8 0 0 5.8 0 13c0 9.5 11.6 21.9 12.1 22.5a1.2 1.2 0 0 0 1.8 0C14.4 34.9 26 22.5 26 13 26 5.8 20.2 0 13 0z" fill="${BLUE}"/>
  <circle cx="13" cy="13" r="5.2" fill="#fff"/>
</svg>`;

function pinIcon(name: string) {
  return L.divIcon({
    className: styles.pin,
    iconSize: [34, 46],
    iconAnchor: [17, 46],
    html: `<div class="${styles.pinInner}">${PIN_SVG}<span class="${styles.ripple}"></span><span class="${styles.label}">${name}</span></div>`,
  });
}

function dotIcon(name: string) {
  return L.divIcon({
    className: styles.dot,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div class="${styles.dotInner}"></div><span class="${styles.dotLabel}">${name}</span>`,
  });
}

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A circle that grows from nothing, and glides to a new radius when it changes. */
function GrowingCircle({ center, radius }: { center: [number, number]; radius: number }) {
  const [r, setR] = useState(reduced() ? radius : 0);
  const current = useRef(r);

  useEffect(() => {
    const from = current.current;
    const start = performance.now();
    const duration = reduced() ? 1 : 700;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (radius - from) * eased;
      current.current = next;
      setR(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [radius]);

  return (
    <Circle
      center={center}
      radius={Math.max(1, r)}
      pathOptions={{
        color: BLUE,
        weight: 2,
        opacity: 0.55,
        dashArray: "6 6",
        fillColor: BLUE,
        fillOpacity: 0.12,
      }}
      interactive={false}
    />
  );
}

/** Zooms the map so every circle fits, whenever the towns or distance change. */
function FitCircles({ towns, meters }: { towns: string; meters: number }) {
  const map = useMap();
  const bounds = useMemo(() => {
    const list = towns
      .split("|")
      .map((t) => TOWN_POINTS[t])
      .filter((p): p is [number, number] => Boolean(p));
    if (!list.length) list.push(TOWN_POINTS["broken-arrow"]!);
    // No drive distance (agents): frame the towns with a few miles around them.
    const box = meters > 0 ? meters * 2 : 12_000;
    let b = L.latLng(list[0]!).toBounds(box);
    for (const p of list.slice(1)) b = b.extend(L.latLng(p).toBounds(box));
    return b;
  }, [towns, meters]);
  const latest = useRef(bounds);

  // The map mounts mid-slide, so its first size can be wrong. Whenever the
  // box changes size, re-measure and snap to the current circles.
  useEffect(() => {
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
      map.fitBounds(latest.current, { padding: [24, 24], maxZoom: 12, animate: false });
    });
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);

  useEffect(() => {
    latest.current = bounds;
    map.flyToBounds(bounds, { padding: [24, 24], duration: reduced() ? 0 : 0.8, maxZoom: 12 });
  }, [bounds, map]);
  return null;
}

export default function ServiceAreaMap({
  towns,
  names,
  miles,
  onToggle,
}: {
  /** Picked town slugs. */
  towns: string[];
  /** slug -> display name, for every town that can be picked. */
  names: Record<string, string>;
  /** Drive distance; 0 draws pins only. */
  miles: number;
  onToggle: (slug: string) => void;
}) {
  const meters = miles * METERS_PER_MILE;
  const picked = towns.filter((t) => TOWN_POINTS[t]);
  const icons = useMemo(
    () =>
      Object.fromEntries(
        Object.keys(names).map((slug) => [
          slug,
          { pin: pinIcon(names[slug]!), dot: dotIcon(names[slug]!) },
        ]),
      ),
    [names],
  );

  return (
    <MapContainer
      center={TOWN_POINTS["broken-arrow"]}
      zoom={9}
      zoomSnap={0.25}
      zoomDelta={0.5}
      scrollWheelZoom={false}
      zoomControl={false}
      attributionControl
      className={cn("h-full w-full", styles.map)}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <FitCircles towns={picked.join("|")} meters={meters} />

      {(meters > 0 ? picked : []).map((slug) => (
        <GrowingCircle key={`c-${slug}`} center={TOWN_POINTS[slug]!} radius={meters} />
      ))}

      {Object.keys(names).map((slug) => {
        const at = TOWN_POINTS[slug];
        if (!at) return null;
        const on = towns.includes(slug);
        return (
          <Marker
            // A new key on pick re-mounts the marker so the drop plays again.
            key={`${slug}-${on ? "pin" : "dot"}`}
            position={at}
            icon={on ? icons[slug]!.pin : icons[slug]!.dot}
            zIndexOffset={on ? 1000 : 0}
            eventHandlers={{ click: () => onToggle(slug) }}
            title={on ? `Remove ${names[slug]}` : `Add ${names[slug]}`}
          />
        );
      })}
    </MapContainer>
  );
}
