import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Post a Garage Sale in Plano, TX",
  description:
    "Post a garage sale for Plano neighbours, and choose when your exact address becomes visible.",
  alternates: { canonical: "/garage-sales/post" },
};

export default function Page() {
  return (
    <>
      <PageHeader
        title="Post a garage sale"
        trail={[{ href: "/garage-sales/post", label: "Post a garage sale" }]}
        description="Post a garage sale for Plano neighbours, and choose when your exact address becomes visible."
      />
      <Container width="default" className="py-12 lg:py-16">
        <PendingFeature
          title="Posting is not open yet"
          milestone="Milestone 5"
          action={
            <Link href="/services" className={cn(buttonVariants({ variant: "secondary" }))}>
              Browse service categories
            </Link>
          }
        >
          <p>
            When it opens, you will be able to post a sale with dates, hours, item categories and
            photos — and choose when the exact address becomes public, defaulting to shortly before
            the sale starts. Listings are reviewed before they appear and are removed automatically
            once the sale ends.
          </p>
        </PendingFeature>
      </Container>
    </>
  );
}
