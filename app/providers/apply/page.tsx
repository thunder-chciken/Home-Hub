import { ArrowRight, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { getCurrentUser } from "@/lib/auth/session";
import { coverageLabel } from "@/lib/data/geography";
import { features } from "@/lib/env/server";
import { getMyProviderId, startProviderApplication } from "@/lib/providers/actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Apply to List Your Business",
  description:
    "Apply to be listed in the directory and receive homeowner requests in the categories and areas you serve.",
  alternates: { canonical: "/providers/apply" },
};

const steps = [
  {
    title: "Tell us about your business",
    body: "Name, contact details, the categories you work in and the metros you serve. Saved as a draft as you go, so you can come back to it.",
  },
  {
    title: "Upload your documents",
    body: "Licence, insurance, certifications. Stored privately and never published — what we publish is a sentence describing what we reviewed.",
  },
  {
    title: "A person reviews it",
    body: "We look at the business and each document separately. If something is missing we will say what, and your draft stays exactly as you left it.",
  },
  {
    title: "Your profile goes live",
    body: "Approval and publication are separate steps, and neither can be bought. Once published you start receiving leads in your categories and areas.",
  },
] as const;

/**
 * The application entry point.
 *
 * Deliberately not the form itself. The application needs a provider row to
 * hang on — drafts, credential uploads and storage paths all key off it — so
 * this page explains what is involved, and starting creates that row and hands
 * over to the editor. Someone who already has an application is sent straight
 * there instead of being offered a second one.
 */
export default async function ProviderApplyPage() {
  const [user, coverage] = await Promise.all([getCurrentUser(), coverageLabel()]);

  if (user) {
    const existing = await getMyProviderId();
    if (existing) redirect("/dashboard/provider/profile");
  }

  async function begin() {
    "use server";
    const result = await startProviderApplication();
    if (result.ok) redirect("/dashboard/provider/profile");
    redirect("/providers/apply?error=1");
  }

  return (
    <>
      <PageHeader
        title="List your business"
        width="default"
        trail={[
          { href: "/providers", label: "Providers" },
          { href: "/providers/apply", label: "Apply" },
        ]}
        description={`We connect homeowners across ${coverage} with local providers. Requests go to at most three businesses, so a lead here is a real one rather than a race.`}
      />

      <Container width="default" className="py-12 lg:py-16">
        {!features.databaseAdmin ? (
          <PendingFeature title="Applications are not open here" milestone="Milestone 4">
            <p>
              This environment has no database configured, so there is nowhere to store an
              application. Set the Supabase variables described in <code>.env.example</code>.
            </p>
          </PendingFeature>
        ) : (
          <>
            <ol className="space-y-4">
              {steps.map((step, index) => (
                <li key={step.title}>
                  <Card>
                    <CardBody className="flex gap-4 sm:gap-6">
                      <span
                        aria-hidden="true"
                        className="bg-accent-soft text-accent-hover font-display flex size-10 shrink-0 items-center justify-center rounded-full text-lg font-semibold"
                      >
                        {index + 1}
                      </span>
                      <div>
                        <h2 className="text-lg">{step.title}</h2>
                        <p className="text-ink-muted mt-1.5 leading-relaxed">{step.body}</p>
                      </div>
                    </CardBody>
                  </Card>
                </li>
              ))}
            </ol>

            <Card className="bg-surface-sunken mt-8">
              <CardBody>
                <h2 className="flex items-center gap-2.5 text-lg">
                  <ShieldCheck aria-hidden="true" className="text-accent size-5" />
                  What listing here does not mean
                </h2>
                <p className="text-ink-muted mt-2 leading-relaxed">
                  We do not certify you. We publish precise statements about documents we have
                  actually looked at — never that a business is &ldquo;verified&rdquo;, &ldquo;fully
                  insured&rdquo; or background-checked, because we do not check those things. That
                  protects you as much as it does the homeowner:{" "}
                  <Link
                    href="/trust-and-safety"
                    className="text-accent underline underline-offset-2"
                  >
                    the exact wording is published here
                  </Link>
                  .
                </p>
              </CardBody>
            </Card>

            <div className="mt-8">
              {user ? (
                <form action={begin}>
                  <button type="submit" className={cn(buttonVariants({ size: "lg" }))}>
                    Start my application
                    <ArrowRight aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <>
                  <Link
                    href="/sign-up?next=%2Fproviders%2Fapply"
                    className={cn(buttonVariants({ size: "lg" }))}
                  >
                    Create an account to apply
                    <ArrowRight aria-hidden="true" />
                  </Link>
                  <p className="text-ink-muted mt-3 text-sm">
                    Already have one?{" "}
                    <Link
                      href="/sign-in?next=%2Fproviders%2Fapply"
                      className="text-accent underline underline-offset-2"
                    >
                      Sign in
                    </Link>
                    .
                  </p>
                </>
              )}
            </div>
          </>
        )}
      </Container>
    </>
  );
}
