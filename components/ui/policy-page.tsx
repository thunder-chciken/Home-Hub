import { Scale } from "lucide-react";
import type { ReactNode } from "react";

import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

/**
 * Shell for legal and policy pages.
 *
 * Every one of these is an unreviewed draft. The banner is not optional and is
 * not a placeholder to be quietly deleted — it comes off only when a qualified
 * Texas attorney has reviewed the document (spec §29).
 */
export function PolicyPage({
  title,
  href,
  summary,
  lastUpdated,
  children,
}: {
  title: string;
  href: string;
  summary: string;
  lastUpdated: string;
  children: ReactNode;
}) {
  return (
    <>
      <PageHeader
        title={title}
        width="default"
        trail={[{ href, label: title }]}
        description={summary}
      />
      <Container width="default" className="py-12 lg:py-16">
        <div className="border-danger/30 bg-danger-tint rounded-card border p-5">
          <h2 className="text-danger flex items-center gap-2 text-base font-semibold">
            <Scale aria-hidden="true" className="size-5 shrink-0" />
            Draft — not legal advice, not yet reviewed
          </h2>
          <p className="text-ink mt-2 text-sm leading-relaxed">
            This document is a working draft written during development. It has not been reviewed by
            a lawyer and must not be relied on. Before this site accepts real users, a qualified
            Texas attorney needs to review and replace it.
          </p>
        </div>

        <div className="[&_p]:text-ink-muted [&_ul]:text-ink-muted mt-10 space-y-6 leading-relaxed [&_h2]:mt-10 [&_h2]:text-xl [&_h2:first-child]:mt-0 [&_li]:leading-relaxed [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
          {children}
        </div>

        <p className="text-ink-muted border-line mt-12 border-t pt-6 text-sm">
          Draft last updated {lastUpdated}.
        </p>
      </Container>
    </>
  );
}
