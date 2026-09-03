import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardBody } from "@/components/ui/card";

/**
 * Honest empty state.
 *
 * Used wherever there is genuinely nothing to show. The product never pads an
 * empty list with invented providers, reviews or listings (spec §8), so these
 * need to be good enough to stand on their own.
 */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="bg-surface-sunken">
      <CardBody className="flex flex-col items-center px-6 py-12 text-center">
        <div className="bg-surface border-line text-ink-muted flex size-12 items-center justify-center rounded-full border">
          <Icon aria-hidden="true" className="size-5" />
        </div>
        <h3 className="mt-4 text-lg">{title}</h3>
        <div className="text-ink-muted mt-2 max-w-md leading-relaxed">{children}</div>
        {action ? <div className="mt-6">{action}</div> : null}
      </CardBody>
    </Card>
  );
}
