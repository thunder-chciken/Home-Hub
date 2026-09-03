import { MapPin, Search } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * "Find providers near me" — a ZIP box.
 *
 * A plain GET form rather than a client component with an autocomplete. It
 * works without JavaScript, the result is a shareable URL, and the answer comes
 * from the database (`resolve_zip`) rather than from rules duplicated into a
 * browser bundle. That last part is what lets a third state be an INSERT.
 *
 * `inputMode="numeric"` gets the numeric keypad on a phone without the spinner
 * and validation quirks of `type="number"`, which is the wrong type for a ZIP
 * anyway — a ZIP is a label, not a quantity.
 */
export function ZipSearch({
  action = "/providers",
  defaultZip,
  categorySlug,
  label = "Find providers near you",
  hint,
  size = "lg",
  className,
}: {
  action?: string;
  defaultZip?: string;
  /** Carried through so a category page keeps its category when you search. */
  categorySlug?: string;
  label?: string;
  hint?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const inputId = `zip-search-${action.replace(/\W/g, "")}`;

  return (
    <form method="get" action={action} role="search" className={className}>
      {categorySlug ? <input type="hidden" name="category" value={categorySlug} /> : null}

      <label htmlFor={inputId} className="text-ink-strong block text-sm font-medium">
        {label}
      </label>

      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <MapPin
            aria-hidden="true"
            className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
          />
          <input
            id={inputId}
            name="zip"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            pattern="\d{5}(-\d{4})?"
            maxLength={10}
            defaultValue={defaultZip}
            placeholder="ZIP code"
            aria-describedby={hint ? `${inputId}-hint` : undefined}
            className="border-line-strong bg-surface text-ink placeholder:text-ink-muted rounded-control min-h-12 w-full border py-2 pr-3 pl-10 text-base"
          />
        </div>
        <Button type="submit" size={size} className="sm:w-auto">
          <Search aria-hidden="true" />
          Search
        </Button>
      </div>

      {hint ? (
        <p id={`${inputId}-hint`} className="text-ink-muted mt-2 text-sm">
          {hint}
        </p>
      ) : null}
    </form>
  );
}
