import type { ReactNode } from "react";

/** Consistent masthead for a dashboard page. */
export function DashboardPage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl">{title}</h1>
          {description ? (
            <div className="text-ink-muted mt-2 max-w-2xl leading-relaxed">{description}</div>
          ) : null}
        </div>
        {actions}
      </div>
      <div className="mt-8">{children}</div>
    </div>
  );
}
