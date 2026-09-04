import { Info, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ZipSearch } from "@/components/forms/zip-search";
import { LiveMap } from "@/components/maps/live-map";
import { RealtimeRefresh } from "@/components/maps/realtime-refresh";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { getActiveCategories } from "@/lib/data/categories";
import { coverageLabel, resolveZip } from "@/lib/data/geography";
import { fitView, listGarageSalePins, listProviderPins, type MapPin } from "@/lib/data/map";
import { getMarketBySlug, listMarketsByState } from "@/lib/data/markets";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Map of Providers & Garage Sales",
  description:
    "See home-service providers and upcoming garage sales on a map across Texas and Oklahoma. Enter your ZIP code to centre it on your area.",
  alternates: { canonical: "/map" },
};

/**
 * Live pins move as the underlying data does, so this must not be a build-time
 * snapshot. Rendered per request, and `RealtimeRefresh` keeps an open session
 * current without a reload.
 */
export const dynamic = "force-dynamic";

const selectClass =
  "border-line-strong bg-surface text-ink rounded-control mt-1.5 min-h-11 w-full border px-3 py-2 text-base";

function readString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export default async function MapPage(props: PageProps<"/map">) {
  const params = await props.searchParams;

  const rawZip = readString(params.zip);
  const zipResult = rawZip ? await resolveZip(rawZip) : null;
  const marketSlug = zipResult?.marketSlug ?? readString(params.market);
  const categorySlug = readString(params.category);
  const show = readString(params.show) ?? "all";

  const [providerPins, salePins, market, marketGroups, coverage] = await Promise.all([
    show === "sales" ? Promise.resolve([]) : listProviderPins({ marketSlug, categorySlug }),
    show === "providers" ? Promise.resolve([]) : listGarageSalePins({ marketSlug }),
    marketSlug ? getMarketBySlug(marketSlug) : Promise.resolve(undefined),
    listMarketsByState(),
    coverageLabel(),
  ]);

  const pins: MapPin[] = [...salePins, ...providerPins];

  // Centre on the chosen metro if there is one, otherwise fit to the pins so an
  // empty region does not open on an empty ocean.
  const view =
    market?.slug && market.latitude && market.longitude
      ? { latitude: market.latitude, longitude: market.longitude, zoom: market.mapZoom }
      : fitView(pins, { latitude: 32.5, longitude: -97.5, zoom: 6 });

  const categories = getActiveCategories();

  return (
    <>
      <PageHeader
        title="Map"
        trail={[{ href: "/map", label: "Map" }]}
        description={`Providers and upcoming garage sales across ${coverage}. Updates as listings change — no need to reload.`}
      />

      <Container width="wide" className="py-8 lg:py-12">
        <form method="get" action="/map" className="border-line bg-surface rounded-card border p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="map-zip" className="text-ink-strong block text-sm font-medium">
                ZIP code
              </label>
              <input
                id="map-zip"
                name="zip"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                pattern="\d{5}(-\d{4})?"
                maxLength={10}
                defaultValue={zipResult?.zip ?? rawZip}
                placeholder="Centre the map"
                className={selectClass}
              />
            </div>

            <div>
              <label htmlFor="map-market" className="text-ink-strong block text-sm font-medium">
                Area
              </label>
              <select
                id="map-market"
                name="market"
                defaultValue={marketSlug ?? ""}
                className={selectClass}
              >
                <option value="">Everywhere we cover</option>
                {marketGroups.map((group) => (
                  <optgroup key={group.code} label={group.name}>
                    {group.markets.map((entry) => (
                      <option key={entry.slug} value={entry.slug}>
                        {entry.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="map-category" className="text-ink-strong block text-sm font-medium">
                Service
              </label>
              <select
                id="map-category"
                name="category"
                defaultValue={categorySlug ?? ""}
                className={selectClass}
              >
                <option value="">All services</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="map-show" className="text-ink-strong block text-sm font-medium">
                Show
              </label>
              <select id="map-show" name="show" defaultValue={show} className={selectClass}>
                <option value="all">Providers and garage sales</option>
                <option value="providers">Providers only</option>
                <option value="sales">Garage sales only</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" className={cn(buttonVariants({ size: "sm" }))}>
              Update map
            </button>
            {marketSlug || categorySlug || rawZip ? (
              <Link href="/map" className="text-accent text-sm underline underline-offset-2">
                Clear
              </Link>
            ) : null}
            {zipResult ? (
              <p className="text-ink-muted text-sm">
                Centred on {zipResult.marketName}, {zipResult.stateName}.
              </p>
            ) : null}
            {rawZip && !zipResult ? (
              <p className="text-danger text-sm">
                We could not place {rawZip}. We cover {coverage}.
              </p>
            ) : null}
          </div>
        </form>

        <div className="mt-6">
          <LiveMap
            pins={pins}
            view={view}
            emptyMessage={
              market
                ? `Nothing to show in ${market.name} yet. Providers appear once they are approved and published, and garage sales appear once they are approved — and disappear the moment they finish.`
                : "Nothing to show yet. Providers appear once approved and published; garage sales appear once approved, and disappear the moment they finish."
            }
          />
        </div>

        {/* Keeps an open map current as listings change. */}
        <RealtimeRefresh />

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <Card>
            <CardBody>
              <h2 className="flex items-center gap-2 text-lg">
                <Lock aria-hidden="true" className="text-accent size-5" />
                What these pins do and do not show
              </h2>
              <ul className="text-ink-muted mt-3 space-y-2 text-sm leading-relaxed">
                <li>
                  <strong className="text-ink">Garage sales</strong> sit at an approximate location
                  until the poster&rsquo;s reveal time, then at the exact address. Once a sale ends
                  the pin disappears and the address stops being published at all.
                </li>
                <li>
                  <strong className="text-ink">Providers</strong> sit at the centre of each area
                  they serve, not at their address. Many trades are run from home, and we told every
                  business their address would not be published.
                </li>
                <li>
                  A business with a storefront can <strong className="text-ink">choose</strong> to
                  publish its address and be pinned there. That is a decision the business makes,
                  and it can be undone — opting out erases the stored coordinates rather than just
                  hiding them.
                </li>
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <h2 className="flex items-center gap-2 text-lg">
                <Info aria-hidden="true" className="text-accent size-5" />
                Looking for someone specific?
              </h2>
              <p className="text-ink-muted mt-2 text-sm leading-relaxed">
                A map is good for browsing and bad for comparing. If you know what you need, telling
                us is faster — a person reads it and matches you with up to three providers who
                actually serve your area.
              </p>
              <div className="mt-4">
                <ZipSearch
                  action="/providers"
                  label="Find providers by ZIP"
                  hint={`We cover ${coverage}.`}
                  size="md"
                />
              </div>
            </CardBody>
          </Card>
        </div>
      </Container>
    </>
  );
}
