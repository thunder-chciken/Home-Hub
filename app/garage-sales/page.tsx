import { CalendarOff, Map as MapIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { GarageSaleCard } from "@/components/garage-sales/garage-sale-card";
import { GarageSaleFiltersForm } from "@/components/garage-sales/garage-sale-filters";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listGarageSales, type GarageSaleFilters } from "@/lib/data/garage-sales";
import { features } from "@/lib/env/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Garage Sales in Texas & Oklahoma",
  description:
    "Browse upcoming garage sales near you across Texas and Oklahoma. Filter by area, weekend, date and item category.",
  alternates: { canonical: "/garage-sales" },
};

const RESULTS_ID = "garage-sale-results";

function readString(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

export default async function GarageSalesPage(props: PageProps<"/garage-sales">) {
  const params = await props.searchParams;

  const filters: GarageSaleFilters = {
    thisWeekendOnly: readString(params.weekend) === "1",
    date: readString(params.date),
    marketSlug: readString(params.market),
    neighborhood: readString(params.neighborhood),
    itemCategory: readString(params.items),
  };

  const sales = await listGarageSales(filters);

  return (
    <>
      <PageHeader
        title="Garage sales"
        trail={[{ href: "/garage-sales", label: "Garage sales" }]}
        description="Sales posted by neighbours and reviewed before they appear. Listings disappear automatically once the sale ends."
        actions={
          <Link href="/garage-sales/post" className={cn(buttonVariants({ size: "lg" }))}>
            Post your sale
          </Link>
        }
      />

      <Container width="wide" className="py-12 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[18rem_1fr]">
          <aside aria-label="Filters">
            <GarageSaleFiltersForm filters={filters} resultsId={RESULTS_ID} />

            {!features.maps ? (
              <div className="border-line bg-surface-sunken rounded-card mt-6 border p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <MapIcon aria-hidden="true" className="size-4" />
                  Map view unavailable
                </h2>
                <p className="text-ink-muted mt-2 text-sm leading-relaxed">
                  No map provider is configured, so sales are shown as a list. The list always
                  carries the same information as the map, so nothing is missing here.
                </p>
              </div>
            ) : null}

            <p className="text-ink-muted mt-6 text-sm leading-relaxed">
              Exact addresses stay hidden until shortly before each sale — the poster chooses when.
              See the{" "}
              <Link href="/garage-sale-rules" className="text-accent underline underline-offset-2">
                posting rules
              </Link>
              .
            </p>
          </aside>

          <section id={RESULTS_ID} aria-label="Results" aria-live="polite">
            <p className="text-ink-muted mb-5">
              {sales.length === 0
                ? "No upcoming sales match these filters."
                : `${sales.length} upcoming sale${sales.length === 1 ? "" : "s"}.`}
            </p>

            {sales.length === 0 ? (
              <EmptyState
                icon={CalendarOff}
                title="Nothing scheduled that matches"
                action={
                  <div className="flex flex-wrap justify-center gap-3">
                    <Link
                      href="/garage-sales"
                      className={cn(buttonVariants({ variant: "secondary" }))}
                    >
                      Clear filters
                    </Link>
                    <Link href="/garage-sales/post" className={cn(buttonVariants())}>
                      Post a sale
                    </Link>
                  </div>
                }
              >
                Sales are removed the moment they finish, so this page only ever shows what is
                actually still coming up. Check back later in the week, or post your own.
              </EmptyState>
            ) : (
              <ul className="grid gap-5 sm:grid-cols-2">
                {sales.map((sale) => (
                  <li key={sale.slug}>
                    <GarageSaleCard sale={sale} />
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
