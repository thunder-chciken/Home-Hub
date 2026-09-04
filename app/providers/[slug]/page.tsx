import { BadgeCheck, Globe, MapPin, MessageSquareQuote, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCategoryBySlug } from "@/lib/data/categories";
import { LocationMap } from "@/components/maps/location-map";
import { fitView, getProviderPins } from "@/lib/data/map";
import { getProviderBySlug, listProviderSlugs } from "@/lib/data/providers";
import { siteConfig } from "@/lib/config/site";
import { cn } from "@/lib/utils";

export async function generateStaticParams() {
  const slugs = await listProviderSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata(props: PageProps<"/providers/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const provider = await getProviderBySlug(slug);
  if (!provider) return { title: "Provider not found", robots: { index: false } };

  return {
    title: provider.publicName,
    description: provider.tagline,
    alternates: { canonical: `/providers/${provider.slug}` },
    // Demo fixtures must never be indexed as if they were real businesses.
    robots: provider.isDemo ? { index: false, follow: false } : undefined,
  };
}

export default async function ProviderProfilePage(props: PageProps<"/providers/[slug]">) {
  const { slug } = await props.params;
  const provider = await getProviderBySlug(slug);
  if (!provider) notFound();

  // One exact pin if the business chose to publish its address; otherwise a pin
  // at the centre of each metro it serves, which reads as coverage rather than
  // as a precise dot in the wrong place.
  const pins = await getProviderPins(slug);
  const isExact = pins.some((pin) => pin.isExactLocation);

  const categories = provider.categorySlugs
    .map((categorySlug) => getCategoryBySlug(categorySlug))
    .filter((category) => category !== undefined);

  /**
   * `LocalBusiness` describes the business itself and nothing more. We do not
   * emit `aggregateRating` (there are no verified reviews yet), and we make no
   * platform-level claim on the business's behalf (spec §18). Demo fixtures
   * emit no structured data at all.
   */
  const jsonLd = provider.isDemo
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        name: provider.publicName,
        description: provider.description,
        url: new URL(`/providers/${provider.slug}`, siteConfig.url).toString(),
        ...(provider.publicPhone ? { telephone: provider.publicPhone } : {}),
        ...(provider.websiteUrl ? { sameAs: [provider.websiteUrl] } : {}),
        // Area served is the markets the business actually named, not a
        // platform-wide claim on its behalf (spec §18).
        areaServed: provider.markets.map((market) => ({
          "@type": "AdministrativeArea",
          name: market.name,
        })),
      };

  return (
    <>
      <PageHeader
        title={provider.publicName}
        trail={[
          { href: "/providers", label: "Providers" },
          { href: `/providers/${provider.slug}`, label: provider.publicName },
        ]}
        description={provider.tagline}
        actions={
          <>
            <Link
              href={`/request-service?provider=${provider.slug}`}
              className={cn(buttonVariants({ size: "lg" }))}
            >
              Request a quote
            </Link>
            {provider.publicPhone ? (
              <a
                href={`tel:${provider.publicPhone.replace(/[^\d+]/g, "")}`}
                className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
              >
                <Phone aria-hidden="true" />
                {provider.publicPhone}
              </a>
            ) : null}
          </>
        }
      />

      {provider.isDemo ? (
        <Container width="wide" className="pt-8">
          <div className="border-highlight/40 bg-highlight-soft text-highlight-ink rounded-card border p-4">
            <p className="text-sm leading-relaxed">
              <strong className="font-semibold">This is a demo listing.</strong> It is seeded
              development content, not a real business. Nothing on this page describes an actual
              company, and no work can be requested from it.
            </p>
          </div>
        </Container>
      ) : null}

      <Container width="wide" className="py-12 lg:py-16">
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-8">
            <section aria-labelledby="about-heading">
              <h2 id="about-heading" className="text-2xl">
                About this business
              </h2>
              <p className="text-ink-muted mt-3 leading-relaxed">{provider.description}</p>
            </section>

            <section aria-labelledby="services-heading">
              <h2 id="services-heading" className="text-2xl">
                Services offered
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {categories.map((category) => (
                  <li key={category.slug}>
                    <Link
                      href={`/services/${category.slug}`}
                      className="border-line-strong bg-surface hover:border-accent rounded-control inline-flex min-h-9 items-center border px-3 text-sm font-medium"
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            {pins.length > 0 ? (
              <section aria-labelledby="map-heading">
                <h2 id="map-heading" className="text-2xl">
                  {isExact ? "Where they are" : "Where they work"}
                </h2>
                <LocationMap
                  className="mt-4"
                  pins={pins}
                  view={
                    isExact
                      ? { latitude: pins[0]!.latitude, longitude: pins[0]!.longitude, zoom: 15 }
                      : fitView(pins, {
                          latitude: pins[0]!.latitude,
                          longitude: pins[0]!.longitude,
                          zoom: 9,
                        })
                  }
                  caption={
                    isExact
                      ? "This business publishes its address."
                      : `Each pin marks the centre of an area this business serves — not where it is based. Most trades work from a home address, which we do not publish.`
                  }
                />
              </section>
            ) : null}

            <section aria-labelledby="reviews-heading">
              <h2 id="reviews-heading" className="text-2xl">
                Reviews
              </h2>
              <div className="mt-4">
                {provider.rating === null ? (
                  <EmptyState icon={MessageSquareQuote} title="No reviews yet">
                    Reviews here can only be left by a homeowner whose request was completed through
                    this site, and each one is moderated before it appears. We do not accept
                    anonymous reviews, and we never publish invented ones — so this stays empty
                    until a real review exists.
                  </EmptyState>
                ) : null}
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            <Card>
              <CardBody>
                <h2 className="text-lg">What we have reviewed</h2>
                {provider.credentials.length > 0 ? (
                  <ul className="mt-4 space-y-3">
                    {provider.credentials.map((credential) => (
                      <li key={credential.label} className="flex items-start gap-2.5 text-sm">
                        <BadgeCheck
                          aria-hidden="true"
                          className="text-green mt-0.5 size-4 shrink-0"
                        />
                        <span className="leading-snug">{credential.label}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-ink-muted mt-3 text-sm leading-relaxed">
                    No credential documents are on file for this business yet.
                  </p>
                )}
                <p className="text-ink-muted border-line mt-4 border-t pt-4 text-sm leading-relaxed">
                  These statements describe documents our team has looked at, and nothing more. They
                  are not a guarantee, a certification, or a background check. Verify anything that
                  matters to you directly with the issuing authority.{" "}
                  <Link
                    href="/trust-and-safety"
                    className="text-accent underline underline-offset-2"
                  >
                    What these labels mean
                  </Link>
                </p>
              </CardBody>
            </Card>

            <Card>
              <CardBody>
                <h2 className="text-lg">Details</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-ink-muted">Years in business</dt>
                    <dd className="text-ink mt-0.5">{provider.yearsInBusiness}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Areas served</dt>
                    <dd className="text-ink mt-0.5 flex items-start gap-1.5">
                      <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span>
                        {provider.markets.length > 0
                          ? provider.markets.map((market) => market.name).join(", ")
                          : "Not stated"}
                      </span>
                    </dd>
                  </div>
                  {provider.serviceAreaZips.length > 0 ? (
                    <div>
                      <dt className="text-ink-muted">ZIP codes listed</dt>
                      <dd className="text-ink mt-0.5">{provider.serviceAreaZips.join(", ")}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-ink-muted">After-hours service</dt>
                    <dd className="mt-1">
                      <Badge tone={provider.emergencyAvailable ? "success" : "neutral"}>
                        {provider.emergencyAvailable ? "Available" : "Not offered"}
                      </Badge>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Financing</dt>
                    <dd className="mt-1">
                      <Badge tone={provider.financingAvailable ? "success" : "neutral"}>
                        {provider.financingAvailable ? "Available" : "Not offered"}
                      </Badge>
                    </dd>
                  </div>
                  {provider.websiteUrl ? (
                    <div>
                      <dt className="text-ink-muted">Website</dt>
                      <dd className="mt-0.5 flex items-start gap-1.5">
                        <Globe
                          aria-hidden="true"
                          className="text-ink-muted mt-0.5 size-4 shrink-0"
                        />
                        <a
                          href={provider.websiteUrl}
                          rel="nofollow noopener noreferrer"
                          target="_blank"
                          className="text-accent underline underline-offset-2"
                        >
                          {new URL(provider.websiteUrl).hostname}
                        </a>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </CardBody>
            </Card>

            <p className="text-ink-muted text-sm leading-relaxed">
              Something wrong with this listing?{" "}
              <Link href="/report" className="text-accent underline underline-offset-2">
                Report it
              </Link>
              .
            </p>
          </aside>
        </div>
      </Container>

      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
    </>
  );
}
