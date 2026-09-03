import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Report a Listing or Provider",
  description:
    "Report a provider profile, an advertisement or a garage-sale listing that breaks our rules.",
  alternates: { canonical: "/report" },
};

export default function Page() {
  return (
    <>
      <PageHeader
        title="Report a listing"
        trail={[{ href: "/report", label: "Report a listing" }]}
        description="Report a provider profile, an advertisement or a garage-sale listing that breaks our rules."
      />
      <Container width="default" className="py-12 lg:py-16">
        <PendingFeature
          title="The reporting form is not built yet"
          milestone="Milestone 7"
          action={
            <Link href="/services" className={cn(buttonVariants({ variant: "secondary" }))}>
              Browse service categories
            </Link>
          }
        >
          <p>
            Reporting will be available to anyone, signed in or not, for any provider profile,
            advertisement or garage-sale listing. Until the form exists, there is nothing published
            here that can be reported: the only listings on the site are clearly labelled demo
            fixtures.
          </p>
        </PendingFeature>
      </Container>
    </>
  );
}
