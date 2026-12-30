import { MapPin, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ZipSearch } from "@/components/forms/zip-search";
import { ProviderCard } from "@/components/providers/provider-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { siteConfig } from "@/lib/config/site";
import { getActiveCategories, getCategoryBySlug } from "@/lib/data/categories";
import { getMarketBySlug, listBrowsableMarkets } from "@/lib/data/markets";
import { listProviders, listSponsoredProviders } from "@/lib/data/providers";
import { cn } from "@/lib/utils";

/**
 * "Plumbers in Dallas–Fort Worth" — the category × metro landing page.
 *
 * This is the page that local search actually wants, and the gap the statewide
 * pivot opened: a single national category page ranks for nothing.
 *
 * Spec §18 warns against doorway pages, and that warning is taken seriously
 * here rather than waved at. The guard is `robots`: a page with no providers in
 * that metro is served `noindex`. It still exists and is still useful to a
 * person who navigates to it — it explains the situation and offers a request
 * form — but it is not offered to a search engine as an answer, because it is
 * not one yet. Pages earn indexing by having something on them.
 */

export async function generateStaticParams() {
  // Every combination is a valid route; only some are indexable. Prerendering
  // them all keeps navigation fast, and `robots` decides what is advertised.
  const [categories, markets] = [getActiveCategories(), await listBrowsableMarkets()];
  return categories.flatMap((category) =>
    markets.map((market) => ({ slug: category.slug, market: market.slug })),
  );
}

export async function generateMetadata(
  props: PageProps<"/services/[slug]/[market]">,
): Promise<Metadata> {
  const { slug, market: marketSlug } = await props.params;
  const [category, market] = [getCategoryBySlug(slug), await getMarketBySlug(marketSlug)];

  if (!category || !market) return { title: "Not found", robots: { index: false } };

  const providers = await listProviders({ categorySlug: category.slug, marketSlug: market.slug });
  const title = `${category.name} in ${market.name}`;

  return {
    title,
    description: `${category.shortDescription} Find providers serving ${market.name}, ${market.stateName}, or describe your job and we'll match you with up to three.`,
    alternates: { canonical: `/services/${category.slug}/${market.slug}` },
    // An empty page is not an answer. It is not offered as one.
    robots: providers.length === 0 ? { index: false, follow: true } : undefined,
    openGraph: {
      title,
      url: `/services/${category.slug}/${market.slug}`,
    },
  };
}

export default async function CategoryMarketPage(props: PageProps<"/services/[slug]/[market]">) {
  const { slug, market: marketSlug } = await props.params;
  const category = getCategoryBySlug(slug);
  const market = await getMarketBySlug(marketSlug);

  if (!category || !market) notFound();

  const [sponsored, providers, otherMarkets] = await Promise.all([
    listSponsoredProviders(category.slug),
    listProviders({ categorySlug: category.slug, marketSlug: market.slug }),
    listBrowsableMarkets(),
  ]);

  // Sponsorship is per metro, so only show a sponsor that serves this one.
  const sponsoredHere = sponsored.filter((provider) =>
    provider.markets.some((entry) => entry.slug === market.slug),
  );

  // Everyone else goes in the list below, so no business appears twice.
  const sponsoredSlugs = new Set(sponsoredHere.map((provider) => provider.slug));
  const others = providers.filter((provider) => !sponsoredSlugs.has(provider.slug));

  const nearby = otherMarkets
    .filter((entry) => entry.stateCode === market.stateCode && entry.slug !== market.slug)
    .slice(0, 6);

  return (
    <>
      <PageHeader
        eyebrow={`${market.name}, ${market.stateName}`}
        title={`${category.name} in ${market.name}`}
        trail={[
          { href: "/services", label: "Services" },
          { href: `/services/${category.slug}`, label: category.name },
          { href: `/services/${category.slug}/${market.slug}`, label: market.name },
        ]}
        description={category.longDescription}
        actions={
          <>
            <Link
              href={`/services/${category.slug}`}
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
            >
              All areas
            </Link>
          </>
        }
      />

      {sponsoredHere.length > 0 ? (
        <Section
          title={`Sponsored providers in ${market.name}`}
          description="These businesses pay for placement in this category and this metro. Paid placement is advertising — it never affects which providers receive your request."
          className="bg-surface-sunken border-line border-b py-10 lg:py-12"
        >
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {sponsoredHere.map((provider) => (
              <li key={provider.slug}>
                <ProviderCard provider={provider} sponsored />
              </li>
            ))}
          </ul>
          <p className="text-ink-muted mt-5 text-sm">
            Want your business in this spot?{" "}
            <Link
              href="/advertise"
              className="text-accent font-semibold underline-offset-4 hover:underline"
            >
              See ad plans
            </Link>
          </p>
        </Section>
      ) : null}

      <Section
        title={
          sponsoredHere.length > 0
            ? `More ${category.name.toLowerCase()} providers serving ${market.name}`
            : `${category.name} providers serving ${market.name}`
        }
        description={`${providers.length} ${providers.length === 1 ? "business serves" : "businesses serve"} ${market.name} for this service. Below are the ones not shown above, longest established first, then alphabetically. Payment plays no part in this order.`}
      >
        {providers.length === 0 ? (
          <EmptyState
            icon={Store}
            title={`No ${category.name.toLowerCase()} providers in ${market.name} yet`}
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  href="/providers/apply"
                  className={cn(buttonVariants({ variant: "secondary" }))}
                >
                  List your business
                </Link>
              </div>
            }
          >
            We are still onboarding businesses here. Submit a request anyway — a person reads every
            one, and if we genuinely cannot match it we will tell you honestly rather than sending
            it to somebody four hours away.
          </EmptyState>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((provider) => (
              <li key={provider.slug}>
                <ProviderCard provider={provider} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Container width="wide" className="pb-12">
        <Card>
          <CardBody className="sm:p-8">
            <h2 className="flex items-center gap-2 text-xl">
              <MapPin aria-hidden="true" className="text-accent size-5" />
              Not in {market.name}?
            </h2>
            <ZipSearch
              action="/providers"
              categorySlug={category.slug}
              label="Enter your ZIP code"
              hint="We will find the right area for you."
              size="md"
              className="mt-4 max-w-md"
            />
            {nearby.length > 0 ? (
              <>
                <p className="text-ink-muted mt-6 text-sm font-medium">
                  Other areas in {market.stateName}
                </p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {nearby.map((entry) => (
                    <li key={entry.slug}>
                      <Link
                        href={`/services/${category.slug}/${entry.slug}`}
                        className="border-line-strong bg-surface hover:border-accent rounded-control inline-flex min-h-9 items-center px-3 text-sm"
                      >
                        {entry.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </CardBody>
        </Card>
      </Container>

      {category.faqs.length > 0 ? (
        <Container width="wide" className="pb-16 lg:pb-24">
          <Card>
            <CardBody className="sm:p-8">
              <h2 className="text-2xl">Before you hire — {category.name.toLowerCase()}</h2>
              <dl className="divide-line mt-6 divide-y">
                {category.faqs.map((faq) => (
                  <div key={faq.question} className="py-4 first:pt-0 last:pb-0">
                    <dt className="text-ink-strong font-display font-semibold">{faq.question}</dt>
                    <dd className="text-ink-muted mt-2 leading-relaxed">{faq.answer}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>
        </Container>
      ) : null}

      {/* Structured data only where the page has genuine content behind it. */}
      {providers.length > 0 ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: category.faqs.map((faq) => ({
                "@type": "Question",
                name: faq.question,
                acceptedAnswer: { "@type": "Answer", text: faq.answer },
              })),
            }),
          }}
        />
      ) : null}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: `${category.name} in ${market.name}`,
            url: new URL(`/services/${category.slug}/${market.slug}`, siteConfig.url).toString(),
            about: { "@type": "Service", name: category.name },
            contentLocation: { "@type": "AdministrativeArea", name: market.name },
          }),
        }}
      />
    </>
  );
}
