import { ArrowRight, ClipboardList, MapPin, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";

const steps = [
  {
    icon: ClipboardList,
    title: "Describe the job",
    body: "Tell us what your home needs, add photos if it helps, and say when you would like it done.",
  },
  {
    icon: MapPin,
    title: "We match up to three Plano providers",
    body: "A person reviews every request and shares it with a small number of relevant local businesses — never more than three.",
  },
  {
    icon: ShieldCheck,
    title: "You choose who does the work",
    body: "Compare the providers who respond, ask your own questions, and hire whoever you prefer. Or nobody at all.",
  },
] as const;

export default function HomePage() {
  return (
    <>
      <section aria-labelledby="hero-heading" className="border-line border-b">
        <Container width="wide" className="py-16 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-highlight-ink text-sm font-semibold tracking-wide uppercase">
              {siteConfig.market.label}
            </p>
            <h1 id="hero-heading" className="mt-3 text-4xl sm:text-5xl">
              {siteConfig.tagline}
            </h1>
            <p className="text-ink-muted mt-5 text-lg leading-relaxed">
              Tell us what your Plano home needs and we&rsquo;ll connect you with up to three
              relevant local providers. Your request stays private — it is never published.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/request-service" className={cn(buttonVariants({ size: "lg" }))}>
                Request a service
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                href="/services"
                className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
              >
                Browse services
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <section aria-labelledby="how-it-works" className="py-16 lg:py-20">
        <Container width="wide">
          <h2 id="how-it-works" className="text-3xl">
            How it works
          </h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title}>
                <Card className="h-full">
                  <CardBody>
                    <div className="bg-accent-soft text-accent-hover flex size-11 items-center justify-center rounded-full">
                      <step.icon aria-hidden="true" className="size-5" />
                    </div>
                    <h3 className="mt-4 text-lg">
                      <span className="text-ink-muted mr-1.5 font-normal">{index + 1}. </span>
                      {step.title}
                    </h3>
                    <p className="text-ink-muted mt-2 leading-relaxed">{step.body}</p>
                  </CardBody>
                </Card>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-labelledby="build-status" className="pb-16 lg:pb-24">
        <Container width="wide">
          <Card className="bg-surface-sunken">
            <CardBody>
              <h2 id="build-status" className="text-xl">
                This site is still being built
              </h2>
              <p className="text-ink-muted mt-2 max-w-2xl leading-relaxed">
                The service directory, provider profiles, garage-sale listings and dashboards are
                under active development. Progress against each milestone is tracked in
                <code className="bg-surface border-line mx-1 rounded border px-1.5 py-0.5 text-sm">
                  IMPLEMENTATION_STATUS.md
                </code>
                in the repository.
              </p>
            </CardBody>
          </Card>
        </Container>
      </section>
    </>
  );
}
