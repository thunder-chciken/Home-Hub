import { CalendarDays, MapPin, Tag } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { isAddressRevealed } from "@/lib/data/garage-sales";
import type { GarageSaleSummary } from "@/lib/types";
import { formatInMarketTimezone } from "@/lib/utils";

/**
 * Listing card for a garage sale.
 *
 * The card shows the approximate area only. The exact address is not present in
 * the data this component receives, so it cannot be revealed early even by
 * mistake — see the note at the top of `lib/data/garage-sales.ts`.
 */
export function GarageSaleCard({
  sale,
  now = new Date(),
}: {
  sale: GarageSaleSummary;
  now?: Date;
}) {
  const revealed = isAddressRevealed(sale, now);

  const firstDay = formatInMarketTimezone(sale.startAt, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  const lastDay = formatInMarketTimezone(sale.endAt, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
  // A multi-day sale runs the same hours each day, through its last day.
  const day = firstDay === lastDay ? firstDay : `${firstDay} – ${lastDay}`;
  const startTime = formatInMarketTimezone(sale.startAt, { hour: "numeric", minute: "2-digit" });
  const endTime = formatInMarketTimezone(sale.endAt, { hour: "numeric", minute: "2-digit" });

  return (
    <Card className="hover:border-line-strong relative h-full overflow-hidden transition-colors">
      {sale.photos?.[0] ? (
        <div className="relative aspect-[16/9] bg-[var(--color-line)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
          <img src={sale.photos[0]} alt="" loading="lazy" className="h-full w-full object-cover" />
          {sale.photos.length > 1 ? (
            <span className="absolute right-2 bottom-2 rounded-full bg-black/65 px-2 py-0.5 text-xs font-semibold text-white">
              {sale.photos.length} photos
            </span>
          ) : null}
        </div>
      ) : null}
      <CardBody className="flex h-full flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{sale.neighborhood}</Badge>
          {sale.isDemo ? <Badge tone="warning">Demo listing</Badge> : null}
        </div>

        <h3 className="mt-3 text-lg">
          <Link href={`/garage-sales/${sale.slug}`} className="after:absolute after:inset-0">
            {sale.title}
          </Link>
        </h3>

        <dl className="text-ink-muted mt-3 space-y-1.5 text-sm">
          <div className="flex items-start gap-2">
            <dt className="sr-only">When</dt>
            <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <dd>
              <time dateTime={sale.startAt}>{day}</time>, {startTime} – {endTime}
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <dt className="sr-only">Where</dt>
            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <dd>
              {revealed ? (
                <>Address available on the listing</>
              ) : (
                <>
                  {sale.approximateArea}
                  <span className="block text-xs">
                    Exact address shown from{" "}
                    <time dateTime={sale.addressRevealAt}>
                      {formatInMarketTimezone(sale.addressRevealAt, {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                      })}
                    </time>
                  </span>
                </>
              )}
            </dd>
          </div>
          {sale.itemCategories.length > 0 ? (
            <div className="flex items-start gap-2">
              <dt className="sr-only">Items</dt>
              <Tag aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <dd>{sale.itemCategories.join(" · ")}</dd>
            </div>
          ) : null}
        </dl>

        <p className="text-ink-muted mt-3 line-clamp-3 flex-1 text-sm leading-relaxed">
          {sale.description}
        </p>
      </CardBody>
    </Card>
  );
}
