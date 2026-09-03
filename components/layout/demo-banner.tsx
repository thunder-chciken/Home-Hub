import { TriangleAlert } from "lucide-react";

import { Container } from "@/components/ui/container";
import { clientEnv } from "@/lib/env/client";

/**
 * Site-wide notice shown whenever seeded demo content is enabled.
 *
 * Required by spec section 21: demo data must be unmistakably fictional and
 * the visitor must be told. Rendered above everything, including the header.
 */
export function DemoBanner() {
  if (!clientEnv.NEXT_PUBLIC_DEMO_MODE) return null;

  return (
    <div className="bg-highlight-soft text-highlight-ink border-highlight/40 border-b">
      <Container width="wide" className="flex items-start gap-2.5 py-2 text-sm">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <p>
          <strong className="font-semibold">Demo mode.</strong> Providers, reviews and garage sales
          shown here are fictional placeholders for development. No real business, address or
          resident is represented.
        </p>
      </Container>
    </div>
  );
}
