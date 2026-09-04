"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

import type { MapPin, MapView } from "@/lib/data/map";

/**
 * The Leaflet canvas.
 *
 * Kept in its own module because Leaflet touches `window` at import time, so
 * this file must never be evaluated on the server. `live-map.tsx` loads it with
 * `next/dynamic({ ssr: false })`, which is the boundary — importing this
 * directly anywhere else will break the build, and that is the intent.
 *
 * OpenStreetMap tiles: no API key, so the map works out of the box rather than
 * waiting on somebody to buy a Mapbox plan. `MAP_PROVIDER` stays the switch for
 * moving to Mapbox or Google later.
 *
 * `aria-hidden` on the map is deliberate. Everything drawn here is also in the
 * list beside it, in a form that can actually be read and operated; exposing an
 * unusable canvas to a screen reader is worse than exposing nothing.
 */

function makeIcon(color: string) {
  // Inline SVG: no external image request, and it uses the brand palette rather
  // than Leaflet's default marker, whose PNG path breaks under a bundler.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="38" viewBox="0 0 26 38">
    <path d="M13 0C5.8 0 0 5.8 0 13c0 9.5 11.6 23.4 12.1 24a1.2 1.2 0 0 0 1.8 0C14.4 36.4 26 22.5 26 13 26 5.8 20.2 0 13 0z" fill="${color}"/>
    <circle cx="13" cy="13" r="5" fill="#fff"/>
  </svg>`;

  return new L.Icon({
    iconUrl: `data:image/svg+xml;base64,${btoa(svg)}`,
    iconSize: [26, 38],
    iconAnchor: [13, 38],
    popupAnchor: [0, -34],
  });
}

// Kept in step with the brand primitives in app/globals.css. Leaflet builds
// these into a data: URI at module scope, so they cannot read a CSS variable.
const ICONS = {
  provider: makeIcon("#5f7150"),
  sale: makeIcon("#b08968"),
  selected: makeIcon("#3f4b35"),
};

/** Pans the map when the list selection changes. */
function MapController({ selected, pins }: { selected: string | null; pins: MapPin[] }) {
  const map = useMap();

  useEffect(() => {
    if (!selected) return;
    const pin = pins.find((entry) => entry.id === selected);
    if (!pin) return;
    map.flyTo([pin.latitude, pin.longitude], Math.max(map.getZoom(), 12), { duration: 0.6 });
  }, [selected, pins, map]);

  return null;
}

function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Chicago",
  }).format(new Date(iso));
}

export default function MapCanvas({
  pins,
  view,
  selected,
  onSelect,
}: {
  pins: MapPin[];
  view: MapView;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <MapContainer
      center={[view.latitude, view.longitude]}
      zoom={view.zoom}
      scrollWheelZoom={false}
      className="h-full min-h-[26rem] w-full lg:min-h-[34rem]"
      aria-hidden="true"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <MapController selected={selected} pins={pins} />

      {pins.map((pin) => (
        <Marker
          key={pin.id}
          position={[pin.latitude, pin.longitude]}
          icon={
            selected === pin.id ? ICONS.selected : pin.kind === "sale" ? ICONS.sale : ICONS.provider
          }
          eventHandlers={{ click: () => onSelect(pin.id) }}
        >
          <Popup>
            {pin.kind === "sale" ? (
              <>
                <strong>{pin.title}</strong>
                <br />
                {formatWhen(pin.startAt)}
                <br />
                {pin.addressRevealed ? (
                  pin.address
                ) : (
                  <em>Approximate — the exact address appears nearer the sale</em>
                )}
                <br />
                <a href={`/garage-sales/${pin.slug}`}>View the sale</a>
              </>
            ) : (
              <>
                <strong>{pin.name}</strong>
                <br />
                {pin.isExactLocation ? pin.address : <em>Serves {pin.marketName}</em>}
                <br />
                <a href={`/providers/${pin.slug}`}>View the profile</a>
              </>
            )}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
