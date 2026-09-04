"use client";

import { MapPin as MapPinIcon, Store } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import type { MapPin, MapView } from "@/lib/data/map";
import { cn } from "@/lib/utils";

/**
 * Map plus list.
 *
 * The list is the accessible interface, not a fallback (spec §17: map
 * information must also be available as a list). It renders regardless of
 * whether the map loads, carries exactly the same pins, and every destination
 * is reachable from it — the map is the enhancement.
 *
 * The Leaflet canvas is loaded with `ssr: false` because Leaflet touches
 * `window` at import. That also means the list is what a visitor sees first,
 * which is the right way round.
 */
const MapCanvas = dynamic(() => import("@/components/maps/map-canvas"), {
  ssr: false,
  loading: () => (
    <div className="bg-surface-sunken flex h-full min-h-[26rem] items-center justify-center lg:min-h-[34rem]">
      <p className="text-ink-muted text-sm">Loading the map…</p>
    </div>
  ),
});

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

export function LiveMap({
  pins,
  view,
  emptyMessage,
  className,
}: {
  pins: MapPin[];
  view: MapView;
  emptyMessage: string;
  className?: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  const sorted = useMemo(
    () =>
      [...pins].sort((a, b) => {
        // Sales first — they are time-limited, so they are the perishable half.
        if (a.kind !== b.kind) return a.kind === "sale" ? -1 : 1;
        if (a.kind === "sale" && b.kind === "sale") return a.startAt.localeCompare(b.startAt);
        const aLabel = a.kind === "sale" ? a.title : a.name;
        const bLabel = b.kind === "sale" ? b.title : b.name;
        return aLabel.localeCompare(bLabel);
      }),
    [pins],
  );

  return (
    <div className={cn("grid gap-5 lg:grid-cols-[1fr_22rem]", className)}>
      <div className="border-line rounded-card relative min-h-[26rem] overflow-hidden border lg:min-h-[34rem]">
        <MapCanvas pins={sorted} view={view} selected={selected} onSelect={setSelected} />
      </div>

      <section aria-label="Locations" className="lg:max-h-[34rem] lg:overflow-y-auto">
        <h3 className="text-ink-strong text-sm font-semibold">
          {pins.length} {pins.length === 1 ? "location" : "locations"}
        </h3>

        {pins.length === 0 ? (
          <p className="text-ink-muted mt-3 text-sm leading-relaxed">{emptyMessage}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {sorted.map((pin) => {
              const isSelected = selected === pin.id;
              return (
                <li
                  key={pin.id}
                  className={cn(
                    "rounded-control border p-3 transition-colors",
                    isSelected ? "border-green bg-green-tint" : "border-line bg-surface",
                  )}
                >
                  <div className="flex items-start gap-2">
                    {pin.kind === "sale" ? (
                      <MapPinIcon
                        aria-hidden="true"
                        className="text-highlight-ink mt-0.5 size-4 shrink-0"
                      />
                    ) : (
                      <Store aria-hidden="true" className="text-accent mt-0.5 size-4 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-ink-strong text-sm font-medium">
                        {pin.kind === "sale" ? pin.title : pin.name}
                      </p>

                      {pin.kind === "sale" ? (
                        <>
                          <p className="text-ink-muted mt-0.5 text-sm">{formatWhen(pin.startAt)}</p>
                          <p className="text-ink-muted mt-0.5 text-sm">
                            {pin.addressRevealed ? (
                              pin.address
                            ) : (
                              <>
                                {pin.neighborhood} <Badge tone="warning">Approximate</Badge>
                              </>
                            )}
                          </p>
                        </>
                      ) : (
                        <p className="text-ink-muted mt-0.5 text-sm">
                          {pin.isExactLocation ? pin.address : <>Serves {pin.marketName}</>}
                        </p>
                      )}

                      {/* A button and a link, side by side rather than nested —
                          one moves the map, the other leaves the page. */}
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setSelected(pin.id)}
                          aria-pressed={isSelected}
                          className="text-accent rounded-sm text-sm underline underline-offset-2"
                        >
                          {isSelected ? "Shown on map" : "Show on map"}
                        </button>
                        <Link
                          href={
                            pin.kind === "sale"
                              ? `/garage-sales/${pin.slug}`
                              : `/providers/${pin.slug}`
                          }
                          className="text-accent rounded-sm text-sm underline underline-offset-2"
                        >
                          {pin.kind === "sale" ? "View the sale" : "View the profile"}
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
