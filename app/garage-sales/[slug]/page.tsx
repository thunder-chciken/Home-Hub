import { CalendarDays, Clock, CreditCard, Info, MapPin, Tag } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { LocationMap } from "@/components/maps/location-map";
import { getGarageSaleBySlug, isAddressRevealed } from "@/lib/data/garage-sales";
import { getGarageSalePin } from "@/lib/data/map";
import { formatInMarketTimezone } from "@/lib/utils";

/**
 * Rendered per request, never prerendered.
 *
 * Both address reveal and expiry are decided by comparing the sale's timestamps
 * against the current time. A page cached at build time would keep serving a
 * finished sale — and, worse, would reveal an address on a schedule frozen at
 * deploy time. Correctness here outranks the cache hit.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata(
  props: PageProps<"/garage-sales/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const sale = await getGarageSaleBySlug(slug);

  // Expired or unknown sales are `notFound()` below; either way they must never
  // be indexed (spec §18).
  if (!sale) return { title: "Sale not found", robots: { index: false, follow: false } };

  return {
    title: `${sale.title} — ${sale.neighborhood}`,
    description: `Garage sale in ${sale.marketName} on ${formatInMarketTimezone(sale.startAt, { weekday: "long", month: "long", day: "numeric" })}.`,
    alternates: { canonical: `/garage-sales/${sale.slug}` },
    robots: sale.isDemo ? { index: false, follow: false } : undefined,
  };
}

export default async function GarageSaleDetailPage(props: PageProps<"/garage-sales/[slug]">) {
  const { slug } = await props.params;
  const sale = await getGarageSaleBySlug(slug);

  // `getGarageSaleBySlug` already excludes anything that has ended, so an
  // expired sale 404s rather than lingering with its details on show.
  if (!sale) notFound();

  const revealed = isAddressRevealed(sale);

  // Fetched from the map projection rather than from the sale itself: that type
  // has no coordinate field by design, and this view decides rounded-versus-
  // exact in SQL.
  const pin = await getGarageSalePin(slug);

  return (
    <>
      <PageHeader
        eyebrow={sale.neighborhood}
        title={sale.title}
        trail={[
          { href: "/garage-sales", label: "Garage sales" },
          { href: `/garage-sales/${sale.slug}`, label: sale.title },
        ]}
      />

      {sale.isDemo ? (
        <Container width="wide" className="pt-8">
          <div className="border-highlight/40 bg-highlight-soft text-highlight-ink rounded-card border p-4">
            <p className="text-sm leading-relaxed">
              <strong className="font-semibold">This is a demo listing.</strong> No real sale is
              taking place, and the location shown is a placeholder — not a resident&rsquo;s
              address.
            </p>
          </div>
        </Container>
      ) : null}

      <Container width="wide" className="py-12 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-8">
            <section aria-labelledby="details-heading">
              <h2 id="details-heading" className="text-2xl">
                About this sale
              </h2>
              <p className="text-ink-muted mt-3 leading-relaxed">{sale.description}</p>
            </section>

            {pin ? (
              <section aria-labelledby="map-heading">
                <h2 id="map-heading" className="text-2xl">
                  Where it is
                </h2>
                <LocationMap
                  className="mt-4"
                  pins={[pin]}
                  view={{
                    latitude: pin.latitude,
                    longitude: pin.longitude,
                    // Close in once the address is real; stay wide while it is
                    // deliberately approximate, so the map does not imply a
                    // precision the pin does not have.
                    zoom: pin.addressRevealed ? 15 : 12,
                  }}
                  caption={
                    pin.addressRevealed
                      ? "The exact address, now that the poster has released it."
                      : "Approximate. The poster chose when the exact address appears, so this pin is deliberately imprecise until then."
                  }
                />
              </section>
            ) : null}

            {sale.photos?.length ? (
              <section aria-labelledby="photos-heading">
                <h2 id="photos-heading" className="text-2xl">
                  Photos
                </h2>
                <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {sale.photos.map((url, i) => (
                    <li key={url} className={i === 0 ? "col-span-2 sm:col-span-3" : ""}>
                      <a href={url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                        <img
                          src={url}
                          alt={`Photo ${i + 1} of ${sale.photos?.length ?? 0} from ${sale.title}`}
                          loading={i === 0 ? "eager" : "lazy"}
                          className={`rounded-card border-line w-full border object-cover ${
                            i === 0 ? "aspect-[16/9]" : "aspect-square"
                          }`}
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {sale.itemCategories.length > 0 ? (
              <section aria-labelledby="items-heading">
                <h2 id="items-heading" className="text-2xl">
                  What&rsquo;s for sale
                </h2>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {sale.itemCategories.map((item) => (
                    <li key={item}>
                      <Badge tone="neutral">
                        <Tag aria-hidden="true" className="size-3" />
                        {item}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {sale.accessNotes ? (
              <section aria-labelledby="access-heading">
                <h2 id="access-heading" className="text-2xl">
                  Parking and access
                </h2>
                <p className="text-ink-muted mt-3 leading-relaxed">{sale.accessNotes}</p>
              </section>
            ) : null}
          </div>

          <aside className="space-y-6">
            <Card>
              <CardBody>
                <h2 className="text-lg">When</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-start gap-2">
                    <dt className="sr-only">Date</dt>
                    <CalendarDays
                      aria-hidden="true"
                      className="text-ink-muted mt-0.5 size-4 shrink-0"
                    />
                    <dd className="text-ink">
                      <time dateTime={sale.startAt}>
                        {formatInMarketTimezone(sale.startAt, {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                        })}
                      </time>
                      {formatInMarketTimezone(sale.startAt, { dateStyle: "short" }) !==
                      formatInMarketTimezone(sale.endAt, { dateStyle: "short" }) ? (
                        <>
                          {" "}
                          through{" "}
                          <time dateTime={sale.endAt}>
                            {formatInMarketTimezone(sale.endAt, {
                              weekday: "long",
                              month: "long",
                              day: "numeric",
                            })}
                          </time>
                          <span className="text-ink-muted block">Same hours each day</span>
                        </>
                      ) : null}
                    </dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <dt className="sr-only">Hours</dt>
                    <Clock aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
                    <dd className="text-ink">
                      {formatInMarketTimezone(sale.startAt, { hour: "numeric", minute: "2-digit" })}{" "}
                      – {formatInMarketTimezone(sale.endAt, { hour: "numeric", minute: "2-digit" })}{" "}
                      <span className="text-ink-muted">(Central)</span>
                    </dd>
                  </div>
                  {sale.rainDate ? (
                    <div className="flex items-start gap-2">
                      <dt className="text-ink-muted">Rain date</dt>
                      <dd className="text-ink">
                        {formatInMarketTimezone(sale.rainDate, {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                        })}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <h2 className="text-lg">Where</h2>
                {revealed ? (
                  <div className="mt-3 flex items-start gap-2 text-sm">
                    <MapPin aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
                    <p className="text-ink leading-relaxed">
                      {sale.approximateArea}
                      <span className="text-ink-muted mt-1 block">
                        {sale.marketName} {sale.zipCode}
                      </span>
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 flex items-start gap-2 text-sm">
                      <MapPin
                        aria-hidden="true"
                        className="text-ink-muted mt-0.5 size-4 shrink-0"
                      />
                      <p className="text-ink leading-relaxed">
                        {sale.approximateArea}
                        <span className="text-ink-muted mt-1 block">
                          {sale.marketName} {sale.zipCode}
                        </span>
                      </p>
                    </div>
                    <p className="border-line text-ink-muted mt-4 flex items-start gap-2 border-t pt-4 text-sm leading-relaxed">
                      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span>
                        The exact address appears from{" "}
                        <time dateTime={sale.addressRevealAt} className="text-ink font-medium">
                          {formatInMarketTimezone(sale.addressRevealAt, {
                            weekday: "long",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </time>
                        . Posters choose when to release it, so a sale is not advertised at a
                        precise address days in advance.
                      </span>
                    </p>
                  </>
                )}
              </CardBody>
            </Card>

            {sale.paymentMethods.length > 0 ? (
              <Card>
                <CardBody>
                  <h2 className="text-lg">Payment accepted</h2>
                  <p className="text-ink mt-3 flex items-start gap-2 text-sm">
                    <CreditCard
                      aria-hidden="true"
                      className="text-ink-muted mt-0.5 size-4 shrink-0"
                    />
                    {sale.paymentMethods.join(", ")}
                  </p>
                </CardBody>
              </Card>
            ) : null}

            <p className="text-ink-muted text-sm leading-relaxed">
              Something wrong with this listing?{" "}
              <Link href="/report" className="text-accent underline underline-offset-2">
                Report it
              </Link>
              .
            </p>
          </aside>
        </div>
      </Container>
    </>
  );
}
