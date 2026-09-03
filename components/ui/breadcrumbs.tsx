import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { siteConfig } from "@/lib/config/site";

export type Crumb = { href: string; label: string };

/**
 * Breadcrumb trail for category and provider pages (spec §18).
 *
 * Emits matching `BreadcrumbList` structured data. The JSON-LD is generated
 * from exactly the same array that is rendered, so the markup can never claim
 * a trail the page does not actually show.
 */
export function Breadcrumbs({ trail }: { trail: readonly Crumb[] }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ href: "/", label: "Home" }, ...trail].map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      item: new URL(crumb.href, siteConfig.url).toString(),
    })),
  };

  return (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="text-ink-muted flex flex-wrap items-center gap-1 text-sm">
          <li>
            <Link
              href="/"
              className="hover:text-accent-hover rounded-sm underline-offset-2 hover:underline"
            >
              Home
            </Link>
          </li>
          {trail.map((crumb, index) => {
            const isLast = index === trail.length - 1;
            return (
              <li key={crumb.href} className="flex items-center gap-1">
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 opacity-60" />
                {isLast ? (
                  <span aria-current="page" className="text-ink">
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    href={crumb.href}
                    className="hover:text-accent-hover rounded-sm underline-offset-2 hover:underline"
                  >
                    {crumb.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </>
  );
}
