"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import type { ServiceCategory } from "@/lib/types";

/**
 * Category search for the hero.
 *
 * Uses a native `<datalist>` rather than a custom combobox: it is keyboard and
 * screen-reader accessible for free, degrades to a plain text input, and needs
 * no focus-trap or ARIA bookkeeping. A free-text entry that does not match a
 * category falls through to `/services?q=…` rather than dead-ending.
 */
export function CategorySearch({ categories }: { categories: readonly ServiceCategory[] }) {
  const [value, setValue] = useState("");
  const router = useRouter();
  const inputId = useId();
  const listId = useId();
  const hintId = useId();

  const bySearchKey = useMemo(
    () => new Map(categories.map((category) => [category.name.toLowerCase(), category.slug])),
    [categories],
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = value.trim();
    if (!query) {
      router.push("/services");
      return;
    }
    const slug = bySearchKey.get(query.toLowerCase());
    router.push(slug ? `/services/${slug}` : `/services?q=${encodeURIComponent(query)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8" role="search">
      <label htmlFor={inputId} className="text-ink-strong block text-sm font-medium">
        What does your home need?
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="text-ink-muted pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
          />
          <input
            id={inputId}
            name="q"
            type="search"
            list={listId}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            aria-describedby={hintId}
            placeholder="Air conditioning, roofing, lawn care…"
            className="border-line-strong bg-surface text-ink placeholder:text-ink-muted rounded-control min-h-12 w-full border py-2 pr-3 pl-10 text-base"
          />
          <datalist id={listId}>
            {categories.map((category) => (
              <option key={category.slug} value={category.name} />
            ))}
          </datalist>
        </div>
        <Button type="submit" size="lg" className="sm:w-auto">
          Search
        </Button>
      </div>
      <p id={hintId} className="text-ink-muted mt-2 text-sm">
        Ten service categories across Texas and Oklahoma. Choose one or describe the job in your own
        words.
      </p>
    </form>
  );
}
