import type { ReactNode } from "react";

import { Breadcrumbs, type Crumb } from "@/components/ui/breadcrumbs";
import { Container } from "@/components/ui/container";

/** Standard page masthead: breadcrumbs, H1, supporting copy and actions. */
export function PageHeader({
  title,
  description,
  trail,
  eyebrow,
  actions,
  width = "wide",
}: {
  title: string;
  description?: ReactNode;
  trail?: readonly Crumb[];
  eyebrow?: string;
  actions?: ReactNode;
  width?: "prose" | "default" | "wide";
}) {
  return (
    <div className="border-line bg-surface border-b">
      <Container width={width} className="py-8 lg:py-12">
        {trail ? <Breadcrumbs trail={trail} /> : null}
        {eyebrow ? (
          <p className="text-highlight-ink mt-4 text-sm font-semibold tracking-wide uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1
          className={trail && !eyebrow ? "mt-4 text-3xl sm:text-4xl" : "mt-2 text-3xl sm:text-4xl"}
        >
          {title}
        </h1>
        {description ? (
          <div className="text-ink-muted mt-4 max-w-2xl text-lg leading-relaxed">{description}</div>
        ) : null}
        {actions ? <div className="mt-6 flex flex-wrap gap-3">{actions}</div> : null}
      </Container>
    </div>
  );
}
