import { Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProviderCard } from "@/components/providers/provider-card";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { ZipSearch } from "@/components/forms/zip-search";
import { getActiveCategories, getCategoryBySlug } from "@/lib/data/categories";
import { listBrowsableMarkets } from "@/lib/data/markets";
import { listProviders, listSponsoredProviders } from "@/lib/data/providers";
import { cn } from "@/lib/utils";

export function generateStaticParams() {
  return getActiveCategories().map((category) => ({ slug: category.slug }));
}

export async function generateMetadata(props: PageProps<"/services/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const category = getCategoryBySlug(slug);
  if (!category) return { title: "Category not found", robots: { index: false } };

  return {
    title: category.seoTitle,
    description: category.seoDescription,
    alternates: { canonical: `/services/${category.slug}` },
    openGraph: {
      title: category.seoTitle,
      description: category.seoDescription,
      url: `/services/${category.slug}`,
    },
  };
}

export default async function CategoryPage(props: PageProps<"/services/[slug]">) {
  const { slug } = await props.params;
  const category = getCategoryBySlug(slug);
  if (!category) notFound();

  // The sponsored region is *additional* promotion, not a replacement for the
  // directory: a sponsored business still appears in the full list, in its
  // ordinary organic position. Removing it from the list would understate how
  // many providers cover the category, and could leave the list reading "none"
  // while a paid card sat directly above it.
  const [sponsored, organic, markets] = await Promise.all([
    listSponsoredProviders(category.slug),
    listProviders({ categorySlug: category.slug }),
    listBrowsableMarkets(),
  ]);

  // Which metros actually have somebody in this category. Linking only to
  // those keeps the internal links pointing at pages with content on them,
  // rather than spraying links at empty ones.
  const marketsWithProviders = new Set(
    organic.flatMap((provider) => provider.markets.map((market) => market.slug)),
  );

  // Under the sponsored row, list everyone else, so a paying business is not
  // shown twice on one screen. The sponsored ones stay findable by their own
  // badge above, and the count still covers the whole category.
  const sponsoredSlugs = new Set(sponsored.map((provider) => provider.slug));
  const others = organic.filter((provider) => !sponsoredSlugs.has(provider.slug));

  const faqJsonLd =
    category.faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: category.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        }
      : null;

  return (
    <>
      <PageHeader
        title={category.name}
        trail={[
          { href: "/services", label: "Services" },
          { href: `/services/${category.slug}`, label: category.name },
        ]}
        description={category.longDescription}
        actions={
          <>
            <Link
              href={`/providers?category=${category.slug}`}
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
            >
              See all providers
            </Link>
          </>
        }
      />

      <div className="border-line bg-surface-sunken border-b">
        <Container width="wide" className="py-8">
          <ZipSearch
            categorySlug={category.slug}
            label={`Find ${category.name.toLowerCase()} near you`}
            hint="Enter your ZIP and we will show providers who serve your area."
            className="max-w-xl"
          />
        </Container>
      </div>

      {sponsored.length > 0 ? (
        <Section
          title="Sponsored providers"
          description="These businesses pay for placement in this category. Paid placement is advertising — it never affects which providers receive your request."
          className="bg-surface-sunken border-line border-b py-10 lg:py-12"
        >
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {sponsored.map((provider) => (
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
          sponsored.length > 0
            ? `More ${category.name.toLowerCase()} providers`
            : `All ${category.name.toLowerCase()} providers`
        }
        description={`${organic.length} ${organic.length === 1 ? "business offers" : "businesses offer"} this service. Below are the ones not shown above, longest established first, then alphabetically. Payment plays no part in this order.`}
      >
        {organic.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No providers listed in this category yet"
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
            We are still onboarding businesses in this category. You can still submit a request — we
            will tell you honestly if we cannot match it yet, and we will not share it with anyone
            who is not a relevant, approved provider for your area.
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

      <Section
        title={`${category.name} by area`}
        description="We work metro by metro. Pick yours to see who covers it."
        className="bg-surface-sunken border-line border-y"
      >
        <ul className="flex flex-wrap gap-2">
          {markets.map((market) => {
            const hasProviders = marketsWithProviders.has(market.slug);
            return (
              <li key={market.slug}>
                <Link
                  href={`/services/${category.slug}/${market.slug}`}
                  className="border-line-strong bg-surface hover:border-accent rounded-control inline-flex min-h-10 items-center gap-2 border px-3 text-sm"
                >
                  {market.name}
                  <span className="text-ink-muted text-xs">{market.stateCode}</span>
                  {hasProviders ? (
                    <span className="bg-green inline-block size-1.5 rounded-full">
                      <span className="sr-only">has providers</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="text-ink-muted mt-4 text-sm">
          A dot marks an area that already has providers in this category. The rest are honestly
          empty — you can still send a request there.
        </p>
      </Section>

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

      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      ) : null}
    </>
  );
}
