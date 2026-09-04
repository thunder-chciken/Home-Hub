import {
  ArrowRight,
  CalendarOff,
  Handshake,
  Lock,
  MapPin,
  MessageSquareQuote,
  ScrollText,
  Store,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { CategorySearch } from "@/components/forms/category-search";
import { ZipSearch } from "@/components/forms/zip-search";
import { GarageSaleCard } from "@/components/garage-sales/garage-sale-card";
import { ProviderCard } from "@/components/providers/provider-card";
import { CategoryCard } from "@/components/services/category-card";
import { buttonVariants } from "@/components/ui/button";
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
    number: "01",
    title: "Describe the job",
    body: "Tell us what your home needs, add photos if they help, and say when you would like it done. It takes a couple of minutes.",
  },
  {
    number: "02",
    title: "We match up to three local providers",
    body: "A person reads every request and shares it with a small number of relevant businesses serving your area. Three is a hard limit, not a target — the database refuses a fourth.",
  },
  {
    number: "03",
    title: "You choose who does the work",
    body: "Compare whoever responds, ask your own questions, and hire the one you want. Or nobody. There is no obligation either way.",
  },
] as const;

const reasons = [
  {
    icon: MapPin,
    title: "Local means your metro",
    body: "A roofer two hundred miles away is not a useful answer, however good they are.",
  },
  {
    icon: Handshake,
    title: "Three providers, not six calls",
    body: "At most three businesses that actually serve your area, and only with your consent.",
  },
  {
    icon: ScrollText,
    title: "Precise claims, not badges",
    body: "We say which documents we looked at and through when, rather than calling it verified.",
  },
  {
    icon: Lock,
    title: "Your request stays private",
    body: "It is never published. Only you, our review team and the providers you chose can see it.",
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
      {/* ================================================================== */}
      {/* Hero — full-bleed photograph with the working card set into it.    */}
      {/*                                                                    */}
      {/* On large screens the card is absolutely positioned over the photo. */}
      {/* Below that it drops beneath the image and pulls up over the bottom */}
      {/* edge, because a text card floating on a phone-width crop of a wide */}
      {/* photograph leaves neither the words nor the house legible.         */}
      {/* ================================================================== */}
      <section aria-labelledby="hero-heading" className="border-line relative border-b">
        <div className="relative h-[46vh] min-h-[19rem] w-full lg:h-[80vh] lg:max-h-[46rem]">
          <Image
            src="/hero-farmhouse.webp"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-[52%_62%]"
          />
        </div>

        <Container
          width="wide"
          className="relative z-10 lg:pointer-events-none lg:absolute lg:inset-0 lg:flex lg:items-center"
        >
          <div
            className={cn(
              "bg-page border-line -mt-14 border p-7 sm:p-9",
              "lg:pointer-events-auto lg:mt-0 lg:max-w-[34rem] lg:p-11",
              "shadow-raised lg:shadow-none",
            )}
          >
            <p className="eyebrow eyebrow-rule">{siteConfig.coverage.label}</p>

            <h1
              id="hero-heading"
              className="mt-5 text-[2.5rem] leading-[1.08] sm:text-5xl lg:text-[3.5rem]"
            >
              Good work.
              <br />
              Close to home.
            </h1>

            <p className="text-ink-muted mt-5 leading-relaxed">
              Tell us what your home needs and we&rsquo;ll connect you with up to three relevant
              providers serving your area. Free for homeowners, and your request is never published.
            </p>

            <div className="border-line mt-7 border-t pt-7">
              <ZipSearch
                label="Start with your ZIP code"
                hint={`We will show you who covers your area. Currently ${coverage}.`}
              />
            </div>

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

      {/* ================================================================== */}
      {/* Category quick-search.                                              */}
      {/*                                                                     */}
      {/* Centred and narrow rather than spanning the page. Full width it sat */}
      {/* between the hero and the first section looking like neither.        */}
      {/* ================================================================== */}
      <Container width="wide" className="pt-14 lg:pt-20">
        <div className="border-line bg-surface mx-auto max-w-2xl border p-7 text-center sm:p-9">
          <CategorySearch categories={categories} />
        </div>
      </Container>

      {/* ================================================================== */}
      {/* Popular services                                                    */}
      {/* ================================================================== */}
      <Section
        eyebrow="What we help with"
        title="Ten categories. Every metro we cover."
        align="center"
        description="Pick the one that fits, and we will show you who actually works in your area."
        action={
          <Link href="/services" className={cn(buttonVariants({ variant: "secondary" }))}>
            All {categories.length} categories
            <ArrowRight aria-hidden="true" />
          </Link>
        }
      >
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((category) => (
            <li key={category.slug}>
              <CategoryCard category={category} />
            </li>
          ))}
        </ul>
      </Section>

      {/* ================================================================== */}
      {/* How it works — image beside the three steps.                        */}
      {/* ================================================================== */}
      <section aria-labelledby="how-heading" className="bg-surface-sunken border-line border-y">
        <Container width="wide" className="py-14 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            {/* The same photograph, but scaled into the covered porch rather
                than cropped from the whole elevation. Without the scale it is
                recognisably the hero image again a screen later, which reads
                as running out of pictures rather than as a second view. The
                source is 1672px wide, so 2x in a ~600px column still has
                pixels to spare. */}
            <div className="relative aspect-4/3 w-full overflow-hidden lg:aspect-4/5">
              <Image
                src="/hero-farmhouse.webp"
                alt=""
                fill
                sizes="(min-width: 1024px) 45vw, 100vw"
                className="scale-[2] object-cover object-[40%_54%]"
              />
            </div>

            <div>
              <p className="eyebrow eyebrow-rule">How it works</p>
              <h2 id="how-heading" className="mt-4 text-3xl sm:text-4xl">
                Three steps, and a person involved where it matters.
              </h2>

              <ol className="mt-9 space-y-8">
                {steps.map((step) => (
                  <li key={step.title} className="flex gap-5">
                    <span
                      aria-hidden="true"
                      className="font-display text-accent-text text-2xl leading-none"
                    >
                      {step.number}
                    </span>
                    <div className="border-line flex-1 border-l pl-5">
                      <h3 className="text-xl">{step.title}</h3>
                      <p className="text-ink-muted mt-2 leading-relaxed">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <Link
                href="/how-it-works"
                className={cn(buttonVariants({ variant: "secondary" }), "mt-9")}
              >
                In more detail
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* ================================================================== */}
      {/* Why us — a hairline row of four.                                    */}
      {/* ================================================================== */}
      <Section eyebrow="Why us" title={`What ${siteConfig.name} does differently`} align="center">
        {/* `gap-px` over a line-coloured ground draws the hairline grid, so
            there is no double border where two cells meet. */}
        <ul className="border-line bg-line grid gap-px border md:grid-cols-2 lg:grid-cols-4">
          {reasons.map((reason) => (
            <li
              key={reason.title}
              className="bg-page flex flex-col items-center px-6 py-9 text-center"
            >
              <reason.icon
                aria-hidden="true"
                className="text-accent-text size-7"
                strokeWidth={1.2}
              />
              <h3 className="mt-5 text-xl">{reason.title}</h3>
              <p className="text-ink-muted mt-2.5 text-sm leading-relaxed">{reason.body}</p>
            </li>
          ))}
        </ul>
      </Section>

      {/* ================================================================== */}
      {/* Featured (sponsored) providers                                      */}
      {/* ================================================================== */}
      <Section
        eyebrow="Sponsored"
        title="Featured providers"
        className="bg-surface-sunken border-line border-y"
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
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((provider) => (
              <li key={provider.slug}>
                <ProviderCard provider={provider} sponsored />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* ================================================================== */}
      {/* Garage sales this weekend                                           */}
      {/* ================================================================== */}
      <Section
        eyebrow="This weekend"
        title="Garage sales near you"
        description="Posted by neighbours, reviewed before they appear, and removed automatically once they finish."
        action={
          <Link
            href="/garage-sales"
            className="text-accent-text inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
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
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {weekendSales.map((sale) => (
              <li key={sale.slug}>
                <GarageSaleCard sale={sale} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* ================================================================== */}
      {/* A statement band. Deliberately our own words, not a testimonial —   */}
      {/* the site has no real reviews yet and will not invent one to fill a  */}
      {/* nice-looking slot.                                                  */}
      {/* ================================================================== */}
      <section aria-labelledby="statement-heading" className="bg-surface-inverse">
        <Container width="default" className="py-16 text-center lg:py-24">
          <span
            aria-hidden="true"
            className="font-display text-ink-inverse-muted/35 block text-[7rem] leading-[0.5]"
          >
            &ldquo;
          </span>
          <h2
            id="statement-heading"
            className="text-ink-inverse mx-auto mt-6 max-w-3xl text-3xl leading-snug sm:text-4xl"
          >
            Three providers. Not six phone calls, and not a bidding war you did not ask for.
          </h2>
          <p className="text-ink-inverse-muted mx-auto mt-6 max-w-xl leading-relaxed">
            Your request goes to at most three businesses that serve your area, only with your
            explicit consent, and never to whoever paid the most.
          </p>
          <Link
            href="/how-it-works"
            className={cn(
              buttonVariants({ size: "lg" }),
              "border-ink-inverse-muted/40 text-ink-inverse mt-9 border bg-transparent hover:bg-white/10",
            )}
          >
            How we match
          </Link>
        </Container>
      </section>

      {/* ================================================================== */}
      {/* Reviews                                                             */}
      {/* ================================================================== */}
      <Section
        eyebrow="Reviews"
        title="Recent reviews"
        align="center"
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

      {/* ================================================================== */}
      {/* For businesses                                                      */}
      {/* ================================================================== */}
      <section aria-labelledby="advertise-heading" className="border-line border-t">
        <Container width="wide" className="py-14 lg:py-20">
          <div className="border-line bg-surface border p-9 lg:p-14">
            <div className="grid items-center gap-8 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <p className="eyebrow eyebrow-rule flex items-center gap-2">
                  <Users aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
                  For local businesses
                </p>
                <h2 id="advertise-heading" className="mt-4 text-3xl sm:text-4xl">
                  Advertise to homeowners near you
                </h2>
                <p className="text-ink-muted mt-4 max-w-xl leading-relaxed">
                  A free listing puts your business in the directory. Paid plans add profile depth,
                  lead notifications and — when a slot is open — one labelled sponsored position on
                  a category page. Five slots per category in each metro, and that is the whole
                  inventory.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:justify-end">
                <Link href="/advertise" className={cn(buttonVariants({ size: "lg" }))}>
                  See plans
                </Link>
                <Link
                  href="/providers/apply"
                  className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
                >
                  Apply to list
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
