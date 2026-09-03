import type { Metadata } from "next";
import Link from "next/link";

import { ServiceRequestForm } from "@/components/forms/service-request-form";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { getCurrentUser } from "@/lib/auth/session";
import { getActiveCategories, getCategoryBySlug } from "@/lib/data/categories";
import { features } from "@/lib/env/server";

export const metadata: Metadata = {
  title: "Request a Home Service in Plano, TX",
  description:
    "Describe what your Plano home needs and we will share it with up to three relevant local providers. Free, and your request is never published.",
  alternates: { canonical: "/request-service" },
};

export default async function RequestServicePage(props: PageProps<"/request-service">) {
  const params = await props.searchParams;
  const requested = typeof params.category === "string" ? params.category : undefined;
  const category = requested ? getCategoryBySlug(requested) : undefined;

  const [categories, user] = await Promise.all([
    Promise.resolve(getActiveCategories()),
    getCurrentUser(),
  ]);

  return (
    <>
      <PageHeader
        title="Request a service"
        width="default"
        trail={[{ href: "/request-service", label: "Request a service" }]}
        description="Tell us what your home needs. A person reads every request, and we share it with at most three local providers who actually serve your ZIP code."
      />

      <Container width="default" className="py-10 lg:py-14">
        {features.databaseAdmin ? (
          <>
            <ServiceRequestForm
              categories={categories}
              initialCategorySlug={category?.slug}
              signedInEmail={user?.email ?? null}
            />
            {!user ? (
              <p className="text-ink-muted border-line mt-8 border-t pt-6 text-sm leading-relaxed">
                You do not need an account to send a request — we will email you a link to confirm
                it.{" "}
                <Link href="/sign-up" className="text-accent underline underline-offset-2">
                  Creating one
                </Link>{" "}
                lets you track the request and see which providers received it.
              </p>
            ) : null}
          </>
        ) : (
          <PendingFeature title="Requests cannot be submitted here" milestone="Milestone 3">
            <p>
              This environment has no database configured, so there is nowhere to store a request.
              Set the Supabase variables described in <code>.env.example</code>.
            </p>
          </PendingFeature>
        )}
      </Container>
    </>
  );
}
