import Link from "next/link";

import { Button } from "@/components/ui/button";
import { garageSaleItemCategories } from "@/lib/config/garage-sale-categories";
import type { GarageSaleFilters } from "@/lib/data/garage-sales";
import { listMarketsByState } from "@/lib/data/markets";

const fieldClass =
  "border-line-strong bg-surface text-ink rounded-control mt-1.5 min-h-11 w-full border px-3 py-2 text-base";

/** Garage-sale browsing filters (spec §9.4), as a JavaScript-free GET form. */
export async function GarageSaleFiltersForm({
  filters,
  resultsId,
}: {
  filters: GarageSaleFilters;
  resultsId: string;
}) {
  const marketGroups = await listMarketsByState();
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <form
      method="get"
      action="/garage-sales"
      aria-controls={resultsId}
      className="border-line bg-surface rounded-card border p-5"
    >
      <h2 className="text-lg">Filter sales</h2>

      <div className="mt-4 space-y-4">
        <label className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            name="weekend"
            value="1"
            defaultChecked={filters.thisWeekendOnly}
            className="border-line-strong text-accent mt-0.5 size-5 rounded"
          />
          <span>
            This weekend only
            <span className="text-ink-muted block text-xs">Saturday and Sunday coming up</span>
          </span>
        </label>

        <div>
          <label htmlFor="filter-date" className="text-ink-strong text-sm font-medium">
            Specific date
          </label>
          <input
            id="filter-date"
            name="date"
            type="date"
            defaultValue={filters.date ?? ""}
            className={fieldClass}
          />
        </div>

        <div>
          <label htmlFor="filter-market" className="text-ink-strong text-sm font-medium">
            Area
          </label>
          <select
            id="filter-market"
            name="market"
            defaultValue={filters.marketSlug ?? ""}
            className={fieldClass}
          >
            <option value="">Everywhere we cover</option>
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
          <p className="text-ink-muted mt-1.5 text-sm">
            {/* A statewide list of garage sales is nobody's idea of useful. */}
            Sales are worth a drive, not a road trip — pick your area.
          </p>
        </div>

        <div>
          <label htmlFor="filter-items" className="text-ink-strong text-sm font-medium">
            Item category
          </label>
          <select
            id="filter-items"
            name="items"
            defaultValue={filters.itemCategory ?? ""}
            className={fieldClass}
          >
            <option value="">Any items</option>
            {garageSaleItemCategories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Button type="submit" size="sm">
          Apply filters
        </Button>
        {hasFilters ? (
          <Link
            href="/garage-sales"
            className="text-accent rounded-control inline-flex min-h-9 items-center px-3 text-sm font-medium underline-offset-2 hover:underline"
          >
            Clear all
          </Link>
        ) : null}
      </div>
    </form>
  );
}
