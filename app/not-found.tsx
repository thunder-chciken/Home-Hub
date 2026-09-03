import Link from "next/link";
import type { Metadata } from "next";

import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <Container width="prose" className="py-24 text-center">
      <p className="text-ink-muted text-sm font-semibold tracking-wide uppercase">404</p>
      <h1 className="mt-3 text-3xl">We couldn&rsquo;t find that page</h1>
      <p className="text-ink-muted mt-4 leading-relaxed">
        The link may be out of date, or the listing may have expired. Garage sales are removed from
        the site automatically once they finish.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className={cn(buttonVariants())}>
          Go to the homepage
        </Link>
        <Link href="/services" className={cn(buttonVariants({ variant: "secondary" }))}>
          Browse services
        </Link>
      </div>
    </Container>
  );
}
