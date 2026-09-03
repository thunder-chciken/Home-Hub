import {
  ArrowRight,
  CalendarOff,
  ClipboardList,
  MapPin,
  MessageSquareQuote,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import Link from "next/link";

import { CategorySearch } from "@/components/forms/category-search";
import { ZipSearch } from "@/components/forms/zip-search";
import { GarageSaleCard } from "@/components/garage-sales/garage-sale-card";
import { ProviderCard } from "@/components/providers/provider-card";
import { CategoryCard } from "@/components/services/category-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { siteConfig } from "@/lib/config/site";
import { getActiveCategories, getPopularCategories } from "@/lib/data/categories";
import { listGarageSales } from "@/lib/data/garage-sales";
import { coverageLabel } from "@/lib/data/geography";
import { listFeaturedProviders } from "@/lib/data/providers";
import { cn } from "@/lib/utils";

const steps = [
  {
    icon: ClipboardList,
    title: "Describe the job",
    body: "Tell us what your home needs, add photos if they help, and say when you would like it done. It takes a couple of minutes.",
  },
  {
    icon: MapPin,
    title: "We match up to three local providers",
    body: "A person reads every request and shares it with a small number of relevant businesses serving your area. Three is a hard limit, not a target — the database refuses a fourth.",
  },
  {
    icon: ShieldCheck,
    title: "You choose who does the work",
    body: "Compare whoever responds, ask your own questions, and hire the one you want. Or nobody. There is no obligation either way.",
  },
] as const;

const reasons = [
  {
    title: "Local means your metro",
    body: "We work metro by metro across Texas and Oklahoma, because a roofer two hundred miles away is not a useful answer however good they are.",
  },
  {
    title: "Three providers. Not six phone calls.",
    body: "Your request goes to at most three businesses that actually serve your area, and only with your explicit consent.",
  },
  {
    title: "Reviewed profiles, precise claims",
    body: "We tell you exactly which documents we looked at and through when. You will not find a vague 'verified' badge here, because we could not honestly support one.",
  },
  {
    title: "Your request stays private",
    body: "It is never published. Your address, phone number and photos are visible to you, our review team, and the providers you chose to share with.",
  },
] as const;

/**
 * Revalidated rather than fully static: the "this weekend" garage-sale section
 * is time-sensitive, so a build-time snapshot would show last week's sales.
 */
export const revalidate = 900;

export default async function HomePage() {
  const categories = getActiveCategories();
  const popular = getPopularCategories();
  const [featured, weekendSales, coverage] = await Promise.all([
    listFeaturedProviders(3),
    listGarageSales({ thisWeekendOnly: true }),
    coverageLabel(),
  ]);

  return (
    <>
      {/* 2. Hero */}
      <section aria-labelledby="hero-heading" className="border-line border-b">
        <Container width="wide" className="py-14 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-highlight-ink text-sm font-semibold tracking-wide uppercase">
              {siteConfig.coverage.label}
            </p>
            <h1 id="hero-heading" className="mt-3 text-4xl sm:text-5xl">
              {siteConfig.tagline}
            </h1>
            <p className="text-ink-muted mt-5 text-lg leading-relaxed">
              Tell us what your home needs and we&rsquo;ll connect you with up to three relevant
              providers serving your area. Free for homeowners, and your request is never published.
            </p>

            <div className="border-line bg-surface rounded-card shadow-card mt-8 border p-5">
              <ZipSearch
                label="Start with your ZIP code"
                hint={`We will show you who covers your area. Currently ${coverage}.`}
              />
            </div>

            <CategorySearch categories={categories} />

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/request-service" className={cn(buttonVariants({ size: "lg" }))}>
                Request a service
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                href="/providers"
                className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
              >
                Find a provider
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* 3. Popular services */}
      <Section
        title="Popular services"
        description="Ten categories in total, across every metro we cover."
        action={
          <Link
            href="/services"
            className="text-accent inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
          >
            All {categories.length} categories
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        }
      >
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((category) => (
            <li key={category.slug}>
              <CategoryCard category={category} />
            </li>
          ))}
        </ul>
      </Section>

      {/* 4. How it works */}
      <Section
        title="How it works"
        description="Three steps, and a person involved at the point that matters."
        className="bg-surface-sunken border-line border-y"
        action={
          <Link
            href="/how-it-works"
            className="text-accent inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
          >
            In more detail
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        }
      >
        <ol className="grid gap-5 md:grid-cols-3">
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
      </Section>

      {/* 5. Featured (sponsored) providers */}
      <Section
        title="Featured providers"
        description="These businesses pay for placement. It changes where they appear and nothing else — it never affects who receives your request."
      >
        {featured.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No sponsored placements running"
            action={
              <Link href="/advertise" className={cn(buttonVariants({ variant: "secondary" }))}>
                See advertising plans
              </Link>
            }
          >
            When a business sponsors a category in its metro, it appears here, clearly labelled. We
            leave this space empty rather than filling it with unpaid listings dressed up as
            featured ones.
          </EmptyState>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((provider) => (
              <li key={provider.slug}>
                <ProviderCard provider={provider} sponsored />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* 6. Garage sales this weekend */}
      <Section
        title="Garage sales this weekend"
        description="Posted by neighbours, reviewed before they appear, and removed automatically once they finish."
        className="bg-surface-sunken border-line border-y"
        action={
          <Link
            href="/garage-sales"
            className="text-accent inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
          >
            All garage sales
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        }
      >
        {weekendSales.length === 0 ? (
          <EmptyState
            icon={CalendarOff}
            title="Nothing posted for this weekend yet"
            action={
              <Link href="/garage-sales/post" className={cn(buttonVariants())}>
                Post your sale
              </Link>
            }
          >
            Sales usually appear a few days ahead. Check the full listing page for sales later in
            the month, or post your own — it is free.
          </EmptyState>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {weekendSales.map((sale) => (
              <li key={sale.slug}>
                <GarageSaleCard sale={sale} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* 7. Why us */}
      <Section title={`Why ${siteConfig.name}`}>
        <ul className="grid gap-5 sm:grid-cols-2">
          {reasons.map((reason) => (
            <li key={reason.title}>
              <Card className="h-full">
                <CardBody>
                  <h3 className="text-lg">{reason.title}</h3>
                  <p className="text-ink-muted mt-2 leading-relaxed">{reason.body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      </Section>

      {/* 8. Advertise */}
      <section aria-labelledby="advertise-heading" className="bg-surface-inverse">
        <Container width="wide" className="py-14 lg:py-20">
          <div className="grid items-center gap-8 lg:grid-cols-[1.5fr_1fr]">
            <div>
              <p className="text-highlight flex items-center gap-2 text-sm font-semibold tracking-wide uppercase">
                <Users aria-hidden="true" className="size-4" />
                For local businesses
              </p>
              <h2 id="advertise-heading" className="text-ink-inverse mt-3 text-3xl">
                Advertise to homeowners near you
              </h2>
              <p className="text-ink-inverse-muted mt-4 max-w-xl leading-relaxed">
                A free listing puts your business in the directory. Paid plans add profile depth,
                lead notifications and — when a slot is open — one labelled sponsored position on a
                category page. Five slots per category in each metro, and that is the whole
                inventory.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link
                href="/advertise"
                className={cn(buttonVariants({ variant: "highlight", size: "lg" }))}
              >
                See plans
              </Link>
              <Link
                href="/providers/apply"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "border-ink-inverse-muted/40 text-ink-inverse border bg-transparent hover:bg-white/10",
                )}
              >
                Apply to list
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* 9. Recent reviews */}
      <Section
        title="Recent reviews"
        description="Only homeowners whose request was completed through this site can leave one, and every review is moderated before it appears."
      >
        <EmptyState
          icon={MessageSquareQuote}
          title="No reviews yet"
          action={
            <Link href="/how-it-works" className={cn(buttonVariants({ variant: "secondary" }))}>
              How reviews work
            </Link>
          }
        >
          This section stays empty until a real homeowner writes a real review about a real
          completed job. We will not put invented testimonials here to make the site look busier
          than it is.
        </EmptyState>
      </Section>
    </>
  );
}
