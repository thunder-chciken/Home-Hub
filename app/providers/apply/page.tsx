import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Apply to List Your Business in Plano, TX",
  description:
    "Apply to be listed in the Plano Home Hub directory and receive homeowner requests in your categories.",
  alternates: { canonical: "/providers/apply" },
};

export default function Page() {
  return (
    <>
      <PageHeader
        title="Apply to list your business"
        trail={[{ href: "/providers/apply", label: "Apply to list your business" }]}
        description="Apply to be listed in the Plano Home Hub directory and receive homeowner requests in your categories."
      />
      <Container width="default" className="py-12 lg:py-16">
        <PendingFeature
          title="The provider application is not open yet"
          milestone="Milestone 4"
          action={
            <Link href="/services" className={cn(buttonVariants({ variant: "secondary" }))}>
              Browse service categories
            </Link>
          }
        >
          <p>
            The application will collect your business details, the Plano ZIP codes and categories
            you serve, your hours, and your licence, insurance and certification documents.
            Credential documents are stored privately and are only ever seen by our review team —
            they are never published. Approval is a human decision and cannot be bought.
          </p>
        </PendingFeature>
      </Container>
    </>
  );
}
