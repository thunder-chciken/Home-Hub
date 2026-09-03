import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Request a Home Service in Plano, TX",
  description:
    "Describe what your Plano home needs and we will share it with up to three relevant local providers.",
  alternates: { canonical: "/request-service" },
};

export default function Page() {
  return (
    <>
      <PageHeader
        title="Request a service"
        trail={[{ href: "/request-service", label: "Request a service" }]}
        description="Describe what your Plano home needs and we will share it with up to three relevant local providers."
      />
      <Container width="default" className="py-12 lg:py-16">
        <PendingFeature
          title="The request form is not built yet"
          milestone="Milestone 3"
          action={
            <Link href="/services" className={cn(buttonVariants({ variant: "secondary" }))}>
              Browse service categories
            </Link>
          }
        >
          <p>
            When it is ready, this will be a short multi-step form: pick a category, describe the
            job, add photos, confirm your Plano address, and choose how you would like to be
            contacted. Your request will never be published — it goes to our review queue and then
            to no more than three matched providers, with your explicit consent.
          </p>
        </PendingFeature>
      </Container>
    </>
  );
}
