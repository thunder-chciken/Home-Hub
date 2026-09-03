import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import Link from "next/link";

import { CategoryCard } from "@/components/services/category-card";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getActiveCategories } from "@/lib/data/categories";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Home Services in Texas & Oklahoma",
  description:
    "Browse the ten home-service categories we cover across Texas and Oklahoma. Describe your job once and we'll connect you with up to three relevant local providers.",
  alternates: { canonical: "/services" },
};

/** Match a free-text query against a category's name and description. */
function matches(haystack: string, query: string): boolean {
  return haystack.toLowerCase().includes(query.toLowerCase());
}

export default async function ServicesPage(props: PageProps<"/services">) {
  const { q } = await props.searchParams;
  const query = typeof q === "string" ? q.trim() : "";

  const categories = getActiveCategories();
  const results = query
    ? categories.filter(
        (category) =>
          matches(category.name, query) ||
          matches(category.shortDescription, query) ||
          matches(category.longDescription, query),
      )
    : categories;

  return (
    <>
      <PageHeader
        title="Home services"
        trail={[{ href: "/services", label: "Services" }]}
        description="Ten categories, across Texas and Oklahoma. Pick the one that fits your job — you can describe the details in the request itself."
      />

      <Container width="wide" className="py-12 lg:py-16">
        {query ? (
          <p className="text-ink-muted mb-6" role="status">
            {results.length === 0
              ? `No categories match “${query}”.`
              : `${results.length} categor${results.length === 1 ? "y" : "ies"} matching “${query}”.`}{" "}
            <Link href="/services" className="text-accent underline underline-offset-2">
              Show all categories
            </Link>
          </p>
        ) : null}

        {results.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Nothing matched that search"
            action={
              <Link href="/request-service" className={cn(buttonVariants())}>
                Describe the job instead
              </Link>
            }
          >
            We cover ten categories today. If your job does not fit neatly into one of them, submit
            a request anyway and describe it in your own words — a person reads every request.
          </EmptyState>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((category) => (
              <li key={category.slug}>
                <CategoryCard category={category} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}
