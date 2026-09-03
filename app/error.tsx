"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

/**
 * Route-level error boundary. Shows a generic message: server error details
 * are never surfaced to the visitor (spec section 13).
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error", { digest: error.digest });
  }, [error]);

  return (
    <Container width="prose" className="py-24 text-center">
      <h1 className="text-3xl">Something went wrong</h1>
      <p className="text-ink-muted mt-4 leading-relaxed">
        We hit an unexpected problem loading this page. Trying again often clears it. If it keeps
        happening, let us know and include what you were doing at the time.
      </p>
      {error.digest ? (
        <p className="text-ink-muted mt-3 text-sm">
          Reference code: <code className="font-mono">{error.digest}</code>
        </p>
      ) : null}
      <div className="mt-8 flex justify-center">
        <Button onClick={reset}>Try again</Button>
      </div>
    </Container>
  );
}
