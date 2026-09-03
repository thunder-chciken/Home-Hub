import { Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ProviderCard } from "@/components/providers/provider-card";
import { ProviderFiltersForm } from "@/components/providers/provider-filters";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCategoryBySlug } from "@/lib/data/categories";
import { getMarketBySlug } from "@/lib/data/markets";
import { listProviders, type ProviderFilters } from "@/lib/data/providers";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Home-Service Providers in Texas & Oklahoma",
  description:
    "Browse home-service businesses serving your area across Texas and Oklahoma. Filter by category, area served, after-hours availability and financing.",
  alternates: { canonical: "/providers" },
};

const RESULTS_ID = "provider-results";

function readString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export default async function ProvidersPage(props: PageProps<"/providers">) {
  const params = await props.searchParams;

  const filters: ProviderFilters = {
    categorySlug: readString(params.category),
    marketSlug: readString(params.market),
    emergencyOnly: readString(params.emergency) === "1",
    financingOnly: readString(params.financing) === "1",
  };

  const [providers, market] = await Promise.all([
    listProviders(filters),
    filters.marketSlug ? getMarketBySlug(filters.marketSlug) : Promise.resolve(undefined),
  ]);
  const category = filters.categorySlug ? getCategoryBySlug(filters.categorySlug) : undefined;

  return (
    <>
      <PageHeader
        title="Providers"
        trail={[{ href: "/providers", label: "Providers" }]}
        description="Businesses reviewed by our team that publish a profile here. We show what we have actually checked — we do not certify anyone's work, and we do not rank by payment."
      />

      <Container width="wide" className="py-12 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
          <aside aria-label="Filters">
            <ProviderFiltersForm filters={filters} resultsId={RESULTS_ID} />
          </aside>

          <section id={RESULTS_ID} aria-label="Results" aria-live="polite">
            <p className="text-ink-muted mb-5">
              {providers.length === 0
                ? "No providers match these filters."
                : `${providers.length} provider${providers.length === 1 ? "" : "s"}`}
              {category ? ` in ${category.name}` : ""}
              {market ? ` serving ${market.name}` : ""}.
            </p>

            {providers.length === 0 ? (
              <EmptyState
                icon={Store}
                title="Nothing matches those filters yet"
                action={
                  <div className="flex flex-wrap justify-center gap-3">
                    <Link
                      href="/providers"
                      className={cn(buttonVariants({ variant: "secondary" }))}
                    >
                      Clear filters
                    </Link>
                    <Link href="/request-service" className={cn(buttonVariants())}>
                      Describe your job
                    </Link>
                  </div>
                }
              >
                The directory is still small — we would rather show you an empty list than pad it
                with businesses that do not serve your area. Submitting a request is often faster
                than browsing: a person reviews it and matches you with up to three relevant
                providers.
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
