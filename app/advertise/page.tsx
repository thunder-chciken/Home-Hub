import { Check, Info, Minus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { getActiveCategories } from "@/lib/data/categories";
import { advertisingLimits, getActivePlans } from "@/lib/data/plans";
import { MAX_SPONSORED_SLOTS_PER_CATEGORY } from "@/lib/data/providers";
import { features } from "@/lib/env/server";
import { cn, formatCents } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Advertise to Homeowners in Texas & Oklahoma",
  description:
    "A free directory listing, or one flat monthly price for a featured spot. No lead fees, no contracts. Five featured spots per category, per metro, always labelled.",
  alternates: { canonical: "/advertise" },
};

export default function AdvertisePage() {
  const plans = getActivePlans();
  const categoryCount = getActiveCategories().length;

  return (
    <>
      <PageHeader
        title="Advertise to homeowners near you"
        trail={[{ href: "/advertise", label: "Advertise" }]}
        description="A free listing gets your business into your town’s directory. Featured adds your ad, a profile page and a monthly report, for one flat price. Homeowners call you directly: we never sell leads, charge per lead or lock you into a contract."
      />

      <Section
        title="Plans"
        description={
          <>
            Introductory pricing while we build these markets. Prices are provisional and will be
            confirmed in writing before any charge — nothing here is a permanent commitment.
          </>
        }
      >
        <ul className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
          {plans.map((plan) => (
            <li key={plan.slug}>
              <Card className="flex h-full flex-col">
                <CardBody className="flex h-full flex-col">
                  <h3 className="text-xl">{plan.name}</h3>
                  <p className="mt-3">
                    <span className="font-display text-ink-strong text-3xl font-semibold">
                      {formatCents(plan.priceCents)}
                    </span>
                    {plan.priceCents > 0 ? (
                      <span className="text-ink-muted"> / {plan.billingInterval}</span>
                    ) : null}
                    {plan.priceQualifier ? (
                      <span className="text-ink-muted block text-sm">{plan.priceQualifier}</span>
                    ) : null}
                  </p>
                  <p className="text-ink-muted mt-3 leading-relaxed">{plan.summary}</p>

                  <ul className="mt-5 flex-1 space-y-2.5 text-sm">
                    {plan.features.map((feature) => (
                      <li key={feature.label} className="flex items-start gap-2.5">
                        {feature.included ? (
                          <Check aria-hidden="true" className="text-green mt-0.5 size-4 shrink-0" />
                        ) : (
                          <Minus
                            aria-hidden="true"
                            className="text-ink-muted mt-0.5 size-4 shrink-0"
                          />
                        )}
                        <span className={feature.included ? "text-ink" : "text-ink-muted"}>
                          {feature.label}
                          <span className="sr-only">
                            {feature.included ? "" : " — not included"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6">
                    {features.payments ? (
                      <Link
                        href={`/providers/apply?plan=${plan.slug}`}
                        className={cn(buttonVariants({ block: true }))}
                      >
                        {plan.priceCents === 0 ? "Apply for free listing" : `Choose ${plan.name}`}
                      </Link>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled
                          className={cn(buttonVariants({ block: true }))}
                          aria-describedby={`plan-${plan.slug}-note`}
                        >
                          {plan.priceCents === 0 ? "Apply for free listing" : `Choose ${plan.name}`}
                        </button>
                        <p id={`plan-${plan.slug}-note`} className="text-ink-muted mt-2 text-sm">
                          Checkout is not connected yet — no payments can be taken.
                        </p>
                      </>
                    )}
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title="How sponsored placement works"
        className="bg-surface-sunken border-line border-y"
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardBody>
              <Badge tone="sponsored">Sponsored</Badge>
              <h3 className="mt-3 text-lg">Five slots per category, per metro.</h3>
              <p className="text-ink-muted mt-2 leading-relaxed">
                Each of our {categoryCount} categories has at most{" "}
                {MAX_SPONSORED_SLOTS_PER_CATEGORY} active sponsored positions{" "}
                <strong className="font-semibold">per metro</strong> — so sponsoring Houston does
                not put you in front of somebody in Tulsa. The limit is enforced in the database,
                not just in the interface, so it cannot be oversold. When a metro is full, it is
                full: there is no auction and no way to buy your way past the cap.
              </p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h3 className="text-lg">What paying does not buy</h3>
              <ul className="text-ink-muted mt-3 space-y-2.5 text-sm">
                {advertisingLimits.map((limit) => (
                  <li key={limit} className="flex items-start gap-2.5">
                    <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    <span className="leading-relaxed">{limit}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm">
                <Link
                  href="/advertising-disclosure"
                  className="text-accent underline underline-offset-2"
                >
                  Read the full advertising disclosure
                </Link>
              </p>
            </CardBody>
          </Card>
        </div>
      </Section>

      <Container width="default" className="py-16 text-center lg:py-20">
        <h2 className="text-2xl">Start with the application, not the payment</h2>
        <p className="text-ink-muted mx-auto mt-3 max-w-xl leading-relaxed">
          Every business is reviewed before it appears, on any plan. Apply first — if you are
          approved and a sponsored slot is free in your category, you can take it then.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/providers/apply" className={cn(buttonVariants({ size: "lg" }))}>
            Apply to list your business
          </Link>
        </div>
      </Container>
    </>
  );
}
