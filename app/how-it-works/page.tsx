import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "How we connect homeowners across Texas and Oklahoma with up to three local providers, and what happens to your information at each step.",
  alternates: { canonical: "/how-it-works" },
};

const homeownerSteps = [
  {
    title: "Describe the job",
    body: "Pick a category, tell us what needs doing, and say which metro you are in. Photos help. The address and ZIP let us check the job is in an area we cover and match providers who genuinely serve it.",
  },
  {
    title: "Confirm it is you",
    body: "We send a link to your email address. Nothing is shared with anyone until you click it. This is what stops the queue filling with requests nobody made.",
  },
  {
    title: "A person reviews it",
    body: "Every request is read by our team before it goes anywhere. If something is unclear, or nobody covers your category where you live yet, we will come back to you rather than pass it on.",
  },
  {
    title: "Up to three providers, and no more",
    body: "We share your request with a maximum of three approved providers who work in that category and serve your metro. Three is a hard limit, not a target. You consent to that sharing explicitly, and we record which providers received it and when.",
  },
  {
    title: "They contact you; you decide",
    body: "Providers reach out using the contact method you chose. Compare them, ask your own questions, and hire whoever you want — or nobody. You can close or cancel the request at any time.",
  },
] as const;

const providerSteps = [
  {
    title: "Apply",
    body: "Tell us about your business: the categories you work in, the metros you serve, your hours, and your licence, insurance and certification documents.",
  },
  {
    title: "We review it",
    body: "A person reviews the business and each credential document separately. Documents are stored privately and are never published. We only publish a statement about what we actually looked at.",
  },
  {
    title: "Your profile goes live",
    body: "Once approved, your profile appears in the directory and in your categories. Approval is a human decision. It cannot be bought, and paying does not publish an unapproved business.",
  },
  {
    title: "Leads arrive",
    body: "You see only the requests assigned to you — never the general queue, and never another business's leads. You can accept, decline, and update where each one has got to.",
  },
] as const;

export default function HowItWorksPage() {
  return (
    <>
      <PageHeader
        title="How it works"
        trail={[{ href: "/how-it-works", label: "How it works" }]}
        description="We are a connection service. We introduce homeowners to local home-service businesses — we do not do the work, and we do not stand behind it."
      />

      <Section
        title="If you own a home"
        description="Submitting a request is free, and your request is never published."
      >
        <ol className="space-y-4">
          {homeownerSteps.map((step, index) => (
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
                    <h3 className="text-lg">{step.title}</h3>
                    <p className="text-ink-muted mt-1.5 leading-relaxed">{step.body}</p>
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <Link href="/request-service" className={cn(buttonVariants({ size: "lg" }))}>
            Request a service
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </Section>

      <Section
        title="If you run a home-service business"
        description="Serving the metro is the requirement. Being headquartered in it is not."
        className="bg-surface-sunken border-line border-y"
      >
        <ol className="space-y-4">
          {providerSteps.map((step, index) => (
            <li key={step.title}>
              <Card>
                <CardBody className="flex gap-4 sm:gap-6">
                  <span
                    aria-hidden="true"
                    className="bg-highlight-soft text-highlight-ink font-display flex size-10 shrink-0 items-center justify-center rounded-full text-lg font-semibold"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-lg">{step.title}</h3>
                    <p className="text-ink-muted mt-1.5 leading-relaxed">{step.body}</p>
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/providers/apply" className={cn(buttonVariants({ size: "lg" }))}>
            Apply to list your business
          </Link>
          <Link
            href="/advertise"
            className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
          >
            See plans
          </Link>
        </div>
      </Section>

      <Container width="default" className="py-16 lg:py-20">
        <h2 className="text-2xl">What we do not do</h2>
        <ul className="text-ink-muted mt-4 list-disc space-y-2.5 pl-6 leading-relaxed">
          <li>We do not guarantee, certify or stand behind any provider&rsquo;s work.</li>
          <li>We do not publish your request, your address or your contact details.</li>
          <li>We do not sell homeowner information to unrelated businesses.</li>
          <li>We do not send a request to more than three providers.</li>
          <li>We do not let payment change who receives a request.</li>
          <li>We do not operate outside Texas and Oklahoma.</li>
        </ul>
      </Container>
    </>
  );
}
