import { CircleAlert, MapPin, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ZipSearch } from "@/components/forms/zip-search";
import { ProviderCard } from "@/components/providers/provider-card";
import { ProviderFiltersForm } from "@/components/providers/provider-filters";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCategoryBySlug } from "@/lib/data/categories";
import { coverageLabel, resolveZip } from "@/lib/data/geography";
import { getMarketBySlug } from "@/lib/data/markets";
import { listProviders, type ProviderFilters } from "@/lib/data/providers";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Home-Service Providers in Texas & Oklahoma",
  description:
    "Enter your ZIP code to find home-service businesses serving your area across Texas and Oklahoma. Filter by category, availability and financing.",
  alternates: { canonical: "/providers" },
};

const RESULTS_ID = "provider-results";

function readString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export default async function ProvidersPage(props: PageProps<"/providers">) {
  const params = await props.searchParams;

  const rawZip = readString(params.zip);
  const explicitMarket = readString(params.market);

  // A ZIP wins over a market parameter: if somebody has just typed a ZIP, that
  // is the more recent statement of where they are.
  const zipResult = rawZip ? await resolveZip(rawZip) : null;
  const marketSlug = zipResult?.marketSlug ?? explicitMarket;

  const filters: ProviderFilters = {
    categorySlug: readString(params.category),
    marketSlug,
    emergencyOnly: readString(params.emergency) === "1",
    financingOnly: readString(params.financing) === "1",
  };

  const [providers, market, coverage] = await Promise.all([
    listProviders(filters),
    marketSlug ? getMarketBySlug(marketSlug) : Promise.resolve(undefined),
    coverageLabel(),
  ]);

  const category = filters.categorySlug ? getCategoryBySlug(filters.categorySlug) : undefined;
  const zipOutsideCoverage = Boolean(rawZip) && zipResult === null;

  return (
    <>
      <PageHeader
        title="Providers"
        trail={[{ href: "/providers", label: "Providers" }]}
        description="Businesses reviewed by our team that publish a profile here. We show what we have actually checked — we do not certify anyone's work, and we do not rank by payment."
      />

      <Container width="wide" className="py-12 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
          <aside aria-label="Filters" className="space-y-6">
            <div className="border-line bg-surface rounded-card border p-5">
              <ZipSearch
                defaultZip={zipResult?.zip ?? rawZip}
                categorySlug={filters.categorySlug}
                label="Your ZIP code"
                hint={`We cover ${coverage}.`}
                size="md"
              />
            </div>
            <ProviderFiltersForm filters={filters} resultsId={RESULTS_ID} />
          </aside>

          <section id={RESULTS_ID} aria-label="Results" aria-live="polite">
            {/* The ZIP answer is shown back, so nobody has to guess whether we
                understood them — and so a wrong guess can be corrected. */}
            {zipResult ? (
              <div className="border-accent/25 bg-accent-soft rounded-card mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 border p-4">
                <MapPin aria-hidden="true" className="text-accent-hover size-5 shrink-0" />
                <p className="text-ink text-sm">
                  <strong className="font-semibold">{zipResult.zip}</strong> is in{" "}
                  <strong className="font-semibold">{zipResult.marketName}</strong>,{" "}
                  {zipResult.stateName}.
                </p>
                {zipResult.confidence === "state" ? (
                  <Badge tone="warning">Approximate</Badge>
                ) : null}
                <Link
                  href={`/providers${filters.categorySlug ? `?category=${filters.categorySlug}` : ""}`}
                  className="text-accent-hover text-sm underline underline-offset-2"
                >
                  Clear
                </Link>
                {zipResult.confidence === "state" ? (
                  <p className="text-ink-muted w-full text-sm">
                    That ZIP is not in one of our named metros, so this is everything in{" "}
                    {zipResult.stateName}. Pick a nearer metro below if one fits better.
                  </p>
                ) : null}
              </div>
            ) : null}

            {zipOutsideCoverage ? (
              <div className="border-danger/30 bg-danger-tint rounded-card mb-5 flex items-start gap-2.5 border p-4">
                <CircleAlert aria-hidden="true" className="text-danger mt-0.5 size-5 shrink-0" />
                <p className="text-ink text-sm leading-relaxed">
                  We could not place <strong className="font-semibold">{rawZip}</strong>. We cover{" "}
                  {coverage} — if you are in one of those and this looks wrong, pick your area from
                  the filter instead.
                </p>
              </div>
            ) : null}

            <p className="text-ink-muted mb-5">
              {providers.length === 0
                ? "No providers match yet."
                : `${providers.length} provider${providers.length === 1 ? "" : "s"}`}
              {category ? ` in ${category.name}` : ""}
              {market ? ` serving ${market.name}` : ""}.
            </p>

            {providers.length === 0 ? (
              <EmptyState
                icon={Store}
                title={
                  market
                    ? `Nobody covers ${category ? category.name.toLowerCase() : "this"} in ${market.name} yet`
                    : "Nothing matches those filters yet"
                }
                action={
                  <div className="flex flex-wrap justify-center gap-3">
                    <Link href="/request-service" className={cn(buttonVariants())}>
                      Describe your job anyway
                    </Link>
                    <Link
                      href="/providers"
                      className={cn(buttonVariants({ variant: "secondary" }))}
                    >
                      Clear filters
                    </Link>
                  </div>
                }
              >
                We would rather show you an empty list than pad it with businesses that do not serve
                your area. Submitting a request is often faster than browsing — a person reads it,
                and if we genuinely cannot match it we will say so rather than sending it to
                somebody unsuitable.
              </EmptyState>
            ) : (
              <ul className="grid gap-5 sm:grid-cols-2">
                {providers.map((provider) => (
                  <li key={provider.slug}>
                    <ProviderCard provider={provider} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </Container>
    </>
  );
}
