import { ArrowRight, Store } from "lucide-react";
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
import { getActiveCategories, getCategoryBySlug } from "@/lib/data/categories";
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
  const [sponsored, organic] = await Promise.all([
    listSponsoredProviders(category.slug),
    listProviders({ categorySlug: category.slug }),
  ]);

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
        eyebrow="Plano, Texas"
        title={category.name}
        trail={[
          { href: "/services", label: "Services" },
          { href: `/services/${category.slug}`, label: category.name },
        ]}
        description={category.longDescription}
        actions={
          <>
            <Link
              href={`/request-service?category=${category.slug}`}
              className={cn(buttonVariants({ size: "lg" }))}
            >
              Request {category.name.toLowerCase()}
              <ArrowRight aria-hidden="true" />
            </Link>
            <Link
              href={`/providers?category=${category.slug}`}
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
            >
              See all providers
            </Link>
          </>
        }
      />

      {sponsored.length > 0 ? (
        <Section
          title="Sponsored Plano providers"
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
        </Section>
      ) : null}

      <Section
        title={`All ${category.name.toLowerCase()} providers serving Plano`}
        description="Every provider in this category, sponsored or not, in a fixed order that does not depend on payment: longest established first, then alphabetically."
      >
        {organic.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No providers listed in this category yet"
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Link href="/request-service" className={cn(buttonVariants())}>
                  Submit a request anyway
                </Link>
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
            who is not a relevant, approved Plano provider.
          </EmptyState>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {organic.map((provider) => (
              <li key={provider.slug}>
                <ProviderCard provider={provider} />
              </li>
            ))}
          </ul>
        )}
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
