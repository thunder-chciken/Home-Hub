"use client";

import { Info } from "lucide-react";
import dynamic from "next/dynamic";

import type { MapPin, MapView } from "@/lib/data/map";
import { cn } from "@/lib/utils";

/**
 * A small map showing where one thing is.
 *
 * Used on a garage-sale and provider detail page, where the page already states
 * the location in words — so this is purely an enhancement. The canvas is
 * `aria-hidden` and there is no list beside it, because the surrounding page
 * *is* the accessible version: the "Where" card on a sale and the "Areas
 * served" list on a profile carry the same information in readable form.
 *
 * `caption` says what the pin actually means. That matters more here than on
 * the browse map: a single dot looks precise, and for an unrevealed sale or a
 * business pinned at its metro it is not. Saying so under the map is the
 * difference between a useful approximation and a misleading one.
 */
const MapCanvas = dynamic(() => import("@/components/maps/map-canvas"), {
  ssr: false,
  loading: () => (
    <div className="bg-surface-sunken flex h-full min-h-[16rem] items-center justify-center">
      <p className="text-ink-muted text-sm">Loading the map…</p>
    </div>
  ),
});

export function LocationMap({
  pins,
  view,
  caption,
  className,
}: {
  pins: MapPin[];
  view: MapView;
  caption: string;
  className?: string;
}) {
  if (pins.length === 0) return null;

  return (
    <div className={className}>
      <div
        className={cn(
          "border-line rounded-card overflow-hidden border",
          "[&_.leaflet-container]:min-h-[16rem] [&_.leaflet-container]:sm:min-h-[20rem]",
        )}
      >
        <MapCanvas pins={pins} view={view} selected={null} onSelect={() => {}} />
      </div>

      <p className="text-ink-muted mt-2 flex items-start gap-1.5 text-sm leading-relaxed">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {caption}
      </p>
    </div>
  );
}
