import { Construction } from "lucide-react";
import type { ReactNode } from "react";

import { Card, CardBody } from "@/components/ui/card";

/**
 * Honest placeholder for a route whose workflow has not been built yet.
 *
 * Deliberately not a fake form. A form that looks real but silently discards a
 * submission is worse than no form, so these pages say plainly what is missing
 * and which milestone delivers it.
 */
export function PendingFeature({
  title,
  milestone,
  children,
  action,
}: {
  title: string;
  milestone: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="bg-surface-sunken">
      <CardBody className="px-6 py-10 sm:px-10">
        <div className="bg-highlight-soft text-highlight-ink flex size-12 items-center justify-center rounded-full">
          <Construction aria-hidden="true" className="size-5" />
        </div>
        <h2 className="mt-4 text-xl">{title}</h2>
        <div className="text-ink-muted mt-3 max-w-2xl leading-relaxed">{children}</div>
        <p className="text-ink-muted border-line mt-6 border-t pt-4 text-sm">
          Planned for <strong className="text-ink font-medium">{milestone}</strong>. Progress is
          tracked in{" "}
          <code className="bg-surface border-line rounded border px-1.5 py-0.5">
            IMPLEMENTATION_STATUS.md
          </code>
          .
        </p>
        {action ? <div className="mt-6">{action}</div> : null}
      </CardBody>
    </Card>
  );
}
