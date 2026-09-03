import Link from "next/link";

import { Button } from "@/components/ui/button";
import { getActiveCategories } from "@/lib/data/categories";
import { listMarketsByState } from "@/lib/data/markets";
import type { ProviderFilters } from "@/lib/data/providers";

const selectClass =
  "border-line-strong bg-surface text-ink rounded-control mt-1.5 min-h-11 w-full border px-3 py-2 text-base";

/**
 * Directory filters as a plain GET form.
 *
 * No client JavaScript: the form submits to the same route with query
 * parameters, which keeps it operable without JS, shareable as a URL, and
 * server-rendered. `aria-controls` ties it to the results region.
 *
 * The area filter is a market, not a ZIP code. Across two states a ZIP picker
 * would be ~3,300 options; a metro is also what someone actually knows about
 * themselves — people say "I'm in Tulsa", not "I'm in 74103".
 */
export async function ProviderFiltersForm({
  filters,
  resultsId,
}: {
  filters: ProviderFilters;
  resultsId: string;
}) {
  const categories = getActiveCategories();
  const marketGroups = await listMarketsByState();
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <form
      method="get"
      action="/providers"
      aria-controls={resultsId}
      className="border-line bg-surface rounded-card border p-5"
    >
      <h2 className="text-lg">Filter</h2>

      <div className="mt-4 space-y-4">
        <div>
          <label htmlFor="filter-category" className="text-ink-strong text-sm font-medium">
            Service category
          </label>
          <select
            id="filter-category"
            name="category"
            defaultValue={filters.categorySlug ?? ""}
            className={selectClass}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-market" className="text-ink-strong text-sm font-medium">
            Area served
          </label>
          <select
            id="filter-market"
            name="market"
            defaultValue={filters.marketSlug ?? ""}
            className={selectClass}
          >
            <option value="">Anywhere we cover</option>
            {/* Grouped by state: a flat list of 37 markets across two states is
                hard to scan, and the state is the first thing people look for. */}
            {marketGroups.map((group) => (
              <optgroup key={group.code} label={group.name}>
                {group.markets.map((market) => (
                  <option key={market.slug} value={market.slug}>
                    {market.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="text-ink-strong text-sm font-medium">Availability</legend>
          <div className="mt-2 space-y-2">
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                name="emergency"
                value="1"
                defaultChecked={filters.emergencyOnly}
                className="border-line-strong text-accent size-5 rounded"
              />
              After-hours or emergency service
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                name="financing"
                value="1"
                defaultChecked={filters.financingOnly}
                className="border-line-strong text-accent size-5 rounded"
              />
              Financing available
            </label>
          </div>
        </fieldset>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button type="submit" size="sm">
          Apply filters
        </Button>
        {hasFilters ? (
          <Link
            href="/providers"
            className="text-accent rounded-control inline-flex min-h-9 items-center px-3 text-sm font-medium underline-offset-2 hover:underline"
          >
            Clear all
          </Link>
        ) : null}
      </div>

      <p className="text-ink-muted mt-4 text-sm leading-relaxed">
        Filters describe what each business tells us it offers. They are not a statement about the
        quality of anyone&rsquo;s work.
      </p>
    </form>
  );
}
