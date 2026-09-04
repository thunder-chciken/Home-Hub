import type { ReactNode } from "react";

import { Container } from "@/components/ui/container";
import { cn, slugify } from "@/lib/utils";

/**
 * A labelled page section.
 *
 * Always wires the heading to the section with `aria-labelledby`, so the page
 * never produces an unnamed region in the accessibility tree.
 *
 * Two arrangements. `start` is the working default — a left-aligned title with
 * an optional action pinned to the right, which is what a dense listing page
 * wants. `center` is the editorial one: a tracked-out eyebrow above a serif
 * title, both centred, with the action moved below the content where it stops
 * competing with the heading.
 */
export function Section({
  title,
  eyebrow,
  description,
  action,
  children,
  className,
  containerWidth = "wide",
  headingLevel: Heading = "h2",
  align = "start",
  id,
}: {
  title: string;
  eyebrow?: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  containerWidth?: "prose" | "default" | "wide";
  headingLevel?: "h2" | "h3";
  align?: "start" | "center";
  /** Overrides the id derived from `title` when two sections share a title. */
  id?: string;
}) {
  // Derived rather than `useId`: this is a server component, and a stable,
  // readable id also gives us a usable in-page anchor.
  const headingId = id ?? `section-${slugify(title)}`;
  const centered = align === "center";

  return (
    <section aria-labelledby={headingId} className={cn("py-14 lg:py-20", className)}>
      <Container width={containerWidth}>
        <div
          className={cn(
            "flex flex-wrap gap-4",
            centered ? "flex-col items-center text-center" : "items-end justify-between",
          )}
        >
          <div className={cn(centered ? "max-w-2xl" : "max-w-2xl")}>
            {eyebrow ? (
              <p className={cn("eyebrow mb-3", !centered && "eyebrow-rule")}>{eyebrow}</p>
            ) : null}
            <Heading id={headingId} className="text-3xl sm:text-4xl">
              {title}
            </Heading>
            {description ? (
              <div
                className={cn(
                  "text-ink-muted mt-3 leading-relaxed",
                  centered && "mx-auto max-w-xl",
                )}
              >
                {description}
              </div>
            ) : null}
          </div>
          {action && !centered ? action : null}
        </div>

        <div className={cn(centered ? "mt-10" : "mt-8")}>{children}</div>

        {action && centered ? <div className="mt-10 flex justify-center">{action}</div> : null}
      </Container>
    </section>
  );
}
