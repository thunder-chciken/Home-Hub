import Link from "next/link";

import { Button } from "@/components/ui/button";
import { activeLocality } from "@/lib/config/locality";
import { getActiveCategories } from "@/lib/data/categories";
import type { ProviderFilters } from "@/lib/data/providers";

const selectClass =
  "border-line-strong bg-surface text-ink rounded-control mt-1.5 min-h-11 w-full border px-3 py-2 text-base";

/**
 * Directory filters as a plain GET form.
 *
 * No client JavaScript: the form submits to the same route with query
 * parameters, which keeps it operable without JS, shareable as a URL, and
 * server-rendered. `aria-controls` ties it to the results region.
 */
export function ProviderFiltersForm({
  filters,
  resultsId,
}: {
  filters: ProviderFilters;
  resultsId: string;
}) {
  const categories = getActiveCategories();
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
          <label htmlFor="filter-zip" className="text-ink-strong text-sm font-medium">
            Plano ZIP served
          </label>
          <select
            id="filter-zip"
            name="zip"
            defaultValue={filters.zip ?? ""}
            className={selectClass}
          >
            <option value="">Any Plano ZIP</option>
            {activeLocality.residentialZipCodes.map((zip) => (
              <option key={zip} value={zip}>
                {zip}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-neighborhood" className="text-ink-strong text-sm font-medium">
            Neighbourhood served
          </label>
          <select
            id="filter-neighborhood"
            name="neighborhood"
            defaultValue={filters.neighborhood ?? ""}
            className={selectClass}
          >
            <option value="">Any neighbourhood</option>
            {activeLocality.neighborhoods.map((neighborhood) => (
              <option key={neighborhood} value={neighborhood}>
                {neighborhood}
              </option>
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
