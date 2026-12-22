import { ArrowRight, ArrowUpRight, ClipboardList, Phone, Store, UsersRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { CitySearch } from "@/components/home/city-search";
import { HeroVideo } from "@/components/home/hero-video";
import { MetroMap } from "@/components/home/metro-map";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import {
  brands,
  featuredHomes,
  reviewSearchUrl,
  sponsorSlug,
  sponsors,
  states,
  type City,
} from "@/lib/data/home-showcase";
import { cn } from "@/lib/utils";

/**
 * The network home, in the Broken Arrow city page's look: video hero with a
 * cream scrim, heavy green headlines, white cards on warm cream.
 *
 * Every figure on it is placeholder content (see lib/data/home-showcase.ts),
 * except Story Remodeling, which is a real advertiser.
 */

const steps = [
  {
    icon: ClipboardList,
    title: "Tell us the job",
    body: "A couple of minutes: what needs doing, a photo if it helps, and when you'd like it done.",
  },
  {
    icon: UsersRound,
    title: "Hear from up to three locals",
    body: "We pass it to at most three businesses that actually work in your city. Never six, never a bidding war.",
  },
  {
    icon: Phone,
    title: "Pick who you like",
    body: "Compare, ask your own questions and hire the one you want — or nobody. Free for homeowners.",
  },
] as const;

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function SectionHeading({
  eyebrow,
  title,
  description,
  aside,
  id,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  aside?: React.ReactNode;
  id: string;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
      <div>
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h2 id={id} className="text-[clamp(1.6rem,2.3vw,2.25rem)]">
          {title}
        </h2>
        {description ? <p className="text-ink-muted mt-1.5 text-[15px]">{description}</p> : null}
      </div>
      {aside}
    </div>
  );
}

export default function HomePage() {
  const liveCities = states.flatMap((state) =>
    state.metros.flatMap((metro) => (metro.cities ?? []).filter((c) => c.status === "live")),
  );
  const liveStates = states.filter((state) => state.status === "live");
  const nextState = states.find((state) => state.status === "soon");

  return (
    <>
      {/* ================================================================ */}
      {/* Hero — the Broken Arrow video behind a cream scrim.              */}
      {/* ================================================================ */}
      <section aria-labelledby="hero-heading" className="hh-hero">
        <HeroVideo src="/broken-arrow/hero.mp4?v=1" poster="/broken-arrow/hero-poster.jpg?v=1" />

        <Container width="wide" className="relative z-[2]">
          <p className="eyebrow mb-4">Your state. Your metro. Your town.</p>

          <h1
            id="hero-heading"
            className="mb-8 max-w-[17em] text-[clamp(2.1rem,3.6vw,3.5rem)] leading-[1.07]"
          >
            Homes, local pros and places to go, right where you live.
          </h1>

          <CitySearch states={states} />

          <p className="hh-update-pill">
            <span className="hh-update-dot" aria-hidden="true" />
            {liveStates.map((state) => state.name).join(", ")} is live
            {" · "}
            {liveCities.map((city) => city.name).join(", ")} open now
            {nextState ? ` · ${nextState.name} next` : null}
          </p>
        </Container>
      </section>

      {/* ================================================================ */}
      {/* Find your area — state, then metro, then town.                   */}
      {/* ================================================================ */}
      <section aria-labelledby="areas-heading" className="py-16 lg:py-20">
        <Container width="wide">
          <SectionHeading
            id="areas-heading"
            eyebrow="Find your area"
            title="One site per state, built city by city"
            description="Each state is split into its main metros, and each metro into the towns around it, so every page is about the place you actually live."
          />

          <div className="space-y-14">
            {states.map((state) => (
              <div key={state.slug} aria-labelledby={`state-${state.slug}`}>
                <div className="border-line mb-7 flex flex-wrap items-center gap-x-4 gap-y-2 border-b pb-4">
                  <span
                    className={cn(
                      "grid size-12 place-items-center rounded-full text-sm font-extrabold",
                      state.status === "live"
                        ? "bg-accent text-white"
                        : "text-ink-muted border-line-strong border bg-white",
                    )}
                    aria-hidden="true"
                  >
                    {state.abbr}
                  </span>
                  <h3 id={`state-${state.slug}`} className="text-[1.75rem]">
                    {state.name}
                  </h3>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-[10px] font-extrabold tracking-[.1em] uppercase",
                      state.status === "live"
                        ? "bg-accent-soft text-accent-text"
                        : "text-ink-muted bg-[#f4ecdb]",
                    )}
                  >
                    {state.note}
                  </span>
                </div>

                {/* Photo metros take the full width; name-only metros sit
                    two to a row so a state of chips does not run long. */}
                <div className="grid gap-x-12 gap-y-9 lg:grid-cols-2">
                  {state.metros.map((metro) => (
                    <div key={metro.name} className={metro.cities ? "lg:col-span-2" : undefined}>
                      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h4 className="text-lg">{metro.name}</h4>
                        <span className="text-ink-muted text-sm">{metro.note}</span>
                      </div>

                      {metro.cities ? (
                        <>
                          <div className="mb-10">
                            <MetroMap cities={metro.cities} />
                          </div>
                          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {metro.cities.map((city) => (
                              <li key={city.slug}>
                                <CityCard city={city} />
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <ul className="flex flex-wrap gap-2.5">
                          {metro.towns?.map((town) => (
                            <li
                              key={town}
                              className="border-line text-ink-muted rounded-full border bg-white px-4 py-2 text-sm font-semibold"
                            >
                              {town}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* ================================================================ */}
      {/* Featured homes                                                   */}
      {/* ================================================================ */}
      <section
        aria-labelledby="homes-heading"
        className="border-line border-t bg-[#faf5ea] py-16 lg:py-20"
      >
        <Container width="wide">
          <SectionHeading
            id="homes-heading"
            eyebrow="New this week"
            title="Homes for sale in Broken Arrow"
            description="A few of this week's listings. The city site has all of them, on a map."
            aside={
              <a
                href="/broken-arrow#homes"
                className={cn(buttonVariants({ variant: "secondary" }))}
              >
                See all 142 homes
                <ArrowRight aria-hidden="true" />
              </a>
            }
          />

          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredHomes.map((home) => (
              <li key={home.address}>
                <a href="/broken-arrow#homes" className="group hh-card hh-card-hover block">
                  <div className="relative aspect-[3/2] overflow-hidden">
                    <Image
                      src={home.photo}
                      alt={`${home.address}, ${home.area}`}
                      fill
                      sizes="(min-width: 1024px) 31vw, (min-width: 640px) 48vw, 100vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    {home.status ? (
                      <span className="bg-accent absolute top-3 left-3 rounded-full px-3 py-1 text-[10px] font-extrabold tracking-[.1em] text-white uppercase shadow-[0_1px_6px_rgba(17,30,23,.35)]">
                        {home.status}
                      </span>
                    ) : null}
                  </div>
                  <div className="p-5">
                    <p className="text-ink-strong text-2xl font-extrabold tracking-[-0.03em]">
                      {money.format(home.price)}
                    </p>
                    <p className="text-ink mt-1 text-sm font-semibold">
                      {home.beds} bd · {home.baths} ba · {home.sqft.toLocaleString("en-US")} sq ft
                    </p>
                    <p className="text-ink-muted mt-2 text-sm">
                      {home.address} · {home.area}
                    </p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* ================================================================ */}
      {/* Brand marquee — same strip as the city page.                     */}
      {/* ================================================================ */}
      <section aria-label="Brands sold and used locally" className="hh-logo-band">
        <Container width="wide">
          <p className="hh-logo-label">Brands you&rsquo;ll find on local job sites</p>
        </Container>
        <div className="hh-marquee">
          <div className="hh-marquee-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="hh-marquee-row" aria-hidden={copy === 1 || undefined}>
                {brands.map((brand) => (
                  // eslint-disable-next-line @next/next/no-img-element -- SVG marks at fixed heights; next/image adds nothing here.
                  <img
                    key={brand.file}
                    src={`/broken-arrow/logos/${brand.file}.svg?v=3`}
                    alt={copy === 0 ? brand.name : ""}
                    style={{ height: brand.height }}
                    loading="lazy"
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        <Container width="wide">
          <p className="hh-logo-note">
            Trademarks are the property of their respective owners. No affiliation, sponsorship or
            endorsement is implied.
          </p>
        </Container>
      </section>

      {/* ================================================================ */}
      {/* Sponsored home services — the same six cards as Broken Arrow.    */}
      {/* ================================================================ */}
      <section aria-labelledby="services-heading" className="py-16 lg:py-20">
        <Container width="wide">
          <SectionHeading
            id="services-heading"
            eyebrow="Local business spotlight"
            title="Home services near you"
            description="Local professionals for your next home project."
            aside={
              <p className="text-ink-muted max-w-sm text-xs leading-relaxed">
                These businesses pay for featured placement. Sponsorship does not imply endorsement.
                Reviews are each business&rsquo;s own on Google.
              </p>
            }
          />

          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {sponsors.map((business) => (
              <li key={business.name} className="hh-card flex flex-col">
                <div className="relative aspect-video overflow-hidden">
                  <Image
                    src={business.photo}
                    alt={business.alt}
                    fill
                    sizes="(min-width: 1024px) 31vw, (min-width: 640px) 48vw, 100vw"
                    className="object-cover"
                  />
                  {/* Top-right, so it never sits on an advertiser's own headline. */}
                  <span className="hh-sponsor-pill">Sponsored</span>
                </div>
                <div className="flex flex-1 flex-col items-start p-5">
                  <p className="eyebrow">{business.trade}</p>
                  <h3 className="mt-1 text-xl">{business.name}</h3>
                  <a
                    href={business.reviewUrl ?? reviewSearchUrl(business.name)}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="hh-review-link"
                  >
                    <GoogleG />
                    See their Google reviews
                    <ArrowUpRight aria-hidden="true" className="size-3 opacity-50" />
                  </a>
                  <p className="text-ink-muted mb-4 text-sm">{business.description}</p>
                  <a
                    href={`tel:${business.tel}`}
                    className="border-accent text-accent-text hover:bg-accent mt-auto w-full rounded-lg border-[1.5px] py-2.5 text-center text-sm font-bold transition-colors hover:text-white"
                  >
                    {business.phoneText}
                  </a>
                  <div className="mt-2 flex w-full gap-2">
                    {business.website ? (
                      <a
                        href={business.website}
                        target="_blank"
                        rel="noopener"
                        className="border-line text-ink-muted hover:border-accent hover:text-accent-text flex-1 rounded-lg border py-2 text-center text-xs font-bold transition-colors"
                      >
                        Website
                      </a>
                    ) : null}
                    <a
                      href={`/broken-arrow#pro-${sponsorSlug(business.name)}`}
                      className="border-line text-ink-muted hover:border-accent hover:text-accent-text flex-1 rounded-lg border py-2 text-center text-xs font-bold transition-colors"
                    >
                      View profile
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-8 text-center">
            <a
              href="/broken-arrow#services"
              className={cn(buttonVariants({ variant: "secondary" }))}
            >
              All Broken Arrow home services
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </Container>
      </section>

      {/* ================================================================ */}
      {/* How it works                                                     */}
      {/* ================================================================ */}
      <section
        aria-labelledby="how-heading"
        className="border-line border-y bg-[#faf5ea] py-16 lg:py-20"
      >
        <Container width="wide">
          <SectionHeading
            id="how-heading"
            eyebrow="Need something fixed?"
            title="One request, up to three local pros"
            aside={
              <Link href="/request-service" className={cn(buttonVariants({ size: "lg" }))}>
                Request a service
                <ArrowRight aria-hidden="true" />
              </Link>
            }
          />

          <ol className="grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="hh-card p-7">
                <div className="flex items-center gap-3">
                  <span className="bg-accent-soft text-accent-text grid size-11 place-items-center rounded-full">
                    <step.icon aria-hidden="true" className="size-5" strokeWidth={2} />
                  </span>
                  <span className="text-accent text-sm font-extrabold">0{index + 1}</span>
                </div>
                <h3 className="mt-5 text-xl">{step.title}</h3>
                <p className="text-ink-muted mt-2 text-[15px] leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* ================================================================ */}
      {/* For businesses                                                   */}
      {/* ================================================================ */}
      <section aria-labelledby="advertise-heading" className="py-16 lg:py-20">
        <Container width="wide">
          <div className="bg-surface-inverse relative overflow-hidden rounded-[14px] px-8 py-12 lg:px-14 lg:py-16">
            <div
              aria-hidden="true"
              className="absolute -top-24 -right-24 size-72 rounded-full bg-white/[.04]"
            />
            <div className="relative grid items-center gap-8 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <p className="eyebrow flex items-center gap-2 !text-[#9fd3b4]">
                  <Store aria-hidden="true" className="size-3.5" />
                  For local businesses
                </p>
                <h2 id="advertise-heading" className="!text-ink-inverse mt-3 text-3xl sm:text-4xl">
                  Get in front of homeowners in your own town
                </h2>
                <p className="text-ink-inverse-muted mt-4 max-w-xl leading-relaxed">
                  A free listing puts you in the city directory. A featured spot puts your photo,
                  your phone number and your Google reviews right where people are choosing who to
                  call. Six spots per city.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 lg:justify-end">
                <Link
                  href="/advertise"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "text-ink-strong bg-white hover:bg-[#e9f1ec]",
                  )}
                >
                  See plans
                </Link>
                <Link
                  href="/providers/apply"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "border border-white/35 bg-transparent text-white hover:bg-white/10",
                  )}
                >
                  List my business free
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

function CityCard({ city }: { city: City }) {
  const isLive = city.status === "live";
  const body = (
    <>
      <div className="relative aspect-video overflow-hidden bg-[#e9f1ec]">
        <Image
          src={city.photo}
          alt={city.alt}
          fill
          sizes="(min-width: 1024px) 31vw, (min-width: 640px) 48vw, 100vw"
          className={cn(
            "object-cover transition-transform duration-500",
            isLive ? "group-hover:scale-[1.04]" : "saturate-[.8]",
          )}
        />
        <span
          className={cn(
            "absolute top-3 left-3 z-[1] rounded-full px-3 py-1 text-[10px] font-extrabold tracking-[.1em] uppercase shadow-[0_1px_6px_rgba(17,30,23,.35)]",
            isLive ? "bg-accent text-white" : "text-ink-muted bg-white/95",
          )}
        >
          {isLive ? "Live now" : "Coming soon"}
        </span>
      </div>
      <div className="flex flex-1 items-end justify-between gap-4 p-5">
        <div>
          <p className="text-ink-strong text-xl font-bold tracking-[-0.025em]">
            {city.name}, {city.state}
          </p>
          <p className="text-ink-muted mt-1 text-sm">{city.note}</p>
        </div>
        {isLive ? (
          <span className="bg-accent text-accent-ink grid size-10 shrink-0 place-items-center rounded-full transition-transform group-hover:translate-x-0.5">
            <ArrowRight aria-hidden="true" className="size-4" />
          </span>
        ) : null}
      </div>
    </>
  );

  return isLive && city.href ? (
    <a
      href={city.href}
      className="group hh-card hh-card-hover flex h-full flex-col"
      aria-label={`${city.name}, ${city.state} — open the city site`}
    >
      {body}
    </a>
  ) : (
    <div className="hh-card flex h-full flex-col">{body}</div>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[13px] shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.94l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}
