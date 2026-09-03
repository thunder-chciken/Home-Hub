import type { ReactNode } from "react";

import { Container } from "@/components/ui/container";
import { cn, slugify } from "@/lib/utils";

/**
 * A labelled page section.
 *
 * Always wires the heading to the section with `aria-labelledby`, so the page
 * never produces an unnamed region in the accessibility tree.
 */
export function Section({
  title,
  description,
  action,
  children,
  className,
  containerWidth = "wide",
  headingLevel: Heading = "h2",
  id,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  containerWidth?: "prose" | "default" | "wide";
  headingLevel?: "h2" | "h3";
  /** Overrides the id derived from `title` when two sections share a title. */
  id?: string;
}) {
  // Derived rather than `useId`: this is a server component, and a stable,
  // readable id also gives us a usable in-page anchor.
  const headingId = id ?? `section-${slugify(title)}`;

  return (
    <section aria-labelledby={headingId} className={cn("py-12 lg:py-16", className)}>
      <Container width={containerWidth}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <Heading id={headingId} className="text-2xl sm:text-3xl">
              {title}
            </Heading>
            {description ? (
              <div className="text-ink-muted mt-2 leading-relaxed">{description}</div>
            ) : null}
          </div>
          {action}
        </div>
        <div className="mt-8">{children}</div>
      </Container>
    </section>
  );
}
