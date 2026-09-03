import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to manage your requests, your business profile or your garage-sale listings.",
  alternates: { canonical: "/sign-in" },
};

export default function Page() {
  return (
    <>
      <PageHeader
        title="Sign in"
        trail={[{ href: "/sign-in", label: "Sign in" }]}
        description="Sign in to manage your requests, your business profile or your garage-sale listings."
      />
      <Container width="default" className="py-12 lg:py-16">
        <PendingFeature
          title="Accounts are not available yet"
          milestone="Milestone 2"
          action={
            <Link href="/services" className={cn(buttonVariants({ variant: "secondary" }))}>
              Browse service categories
            </Link>
          }
        >
          <p>
            Authentication and the homeowner, provider and administrator dashboards arrive together,
            once the database and its row-level security policies are in place. Building sign-in
            before those boundaries exist would be the wrong order.
          </p>
        </PendingFeature>
      </Container>
    </>
  );
}
