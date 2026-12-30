import {
  ArrowRight,
  ArrowUpRight,
  Bath,
  BedDouble,
  ChevronRight,
  Phone,
  Ruler,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { CitySearch } from "@/components/home/city-search";
import { HeroVideo } from "@/components/home/hero-video";
import styles from "@/components/home/home.module.css";
import { MetroMapLive } from "@/components/home/metro-map-live";
import {
  type Entrance,
  Parallax,
  PopUp,
  Reveal,
  Tilt,
  TileArt,
  WordRise,
} from "@/components/home/motion";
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
 * The network home, built to the approved "neighborhood" design
 * (docs/redesign/reference-home.webp): a moving street under the search bar,
 * illustrated category tiles, and the Home Hub handyman.
 *
 * Every figure on it is placeholder content (see lib/data/home-showcase.ts),
 * except Story Remodeling, which is a real advertiser.
 */

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const tiles: readonly {
  label: string;
  href: string;
  art: string;
  entrance: Entrance;
  idle: string | undefined;
}[] = [
  {
    label: "Homes for sale",
    href: "/broken-arrow#homes",
    art: "tile-homes",
    entrance: "grow",
    idle: styles.sway,
  },
  {
    label: "Home services",
    href: "/broken-arrow#services",
    art: "tile-services",
    entrance: "drop",
    idle: styles.rattle,
  },
  {
    label: "Eat & shop",
    href: "/broken-arrow#around",
    art: "tile-eat",
    entrance: "grow",
    idle: styles.sway,
  },
  {
    label: "Garage sales",
    href: "/garage-sales",
    art: "tile-garage",
    entrance: "roll",
    idle: styles.wheelie,
  },
  {
    label: "Local businesses",
    href: "/broken-arrow#directory",
    art: "tile-business",
    entrance: "grow",
    idle: styles.sway,
  },
];

const leaves = [
  { right: "9%", animationDelay: "0s" },
  { right: "17%", animationDelay: "2.6s" },
  { right: "25%", animationDelay: "5.1s" },
  { right: "13%", animationDelay: "7.4s" },
  { right: "31%", animationDelay: "9.2s" },
];

/** Where the three pins sit on the downtown picture. */
const pins = [
  { left: "30%", top: "53%", animationDelay: "0s" },
  { left: "64%", top: "69%", animationDelay: "1.2s" },
  { left: "25%", top: "85%", animationDelay: "2.4s" },
];

/** Same status colors as the agent listing card and the Broken Arrow page. */
const STATUS_COLOR: Record<string, string> = {
  "": "#248a3d",
  New: "#0449f0",
  "Price cut": "#8944ab",
  "Open Sat": "#0071a4",
  "Open house": "#0071a4",
  Pending: "#c93400",
  Sold: "#d70015",
};

export default function HomePage() {
  const liveCities = states.flatMap((state) =>
    state.metros.flatMap((metro) => (metro.cities ?? []).filter((c) => c.status === "live")),
  );
  const liveStates = states.filter((state) => state.status === "live");
  const nextState = states.find((state) => state.status === "soon");

  return (
    <>
      {/* Without JavaScript nothing would ever slide in, so show it all. */}
      <noscript>
        <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
      </noscript>

      <section aria-labelledby="hero-heading" className={styles.hero}>
        <div className={styles.heroCopy}>
          <h1 id="hero-heading" className={styles.headline}>
            <span className={styles.sentence}>Your state.</span>{" "}
            <span className={styles.sentence}>Your metro.</span>{" "}
            <span className={styles.sentence}>Your town.</span>
          </h1>
          <p className={styles.lede}>Homes, local pros and places to go, right where you live.</p>
          <CitySearch states={states} />
        </div>
        <div className={styles.street}>
          <HeroVideo
            src="/home/hero-sky.mp4"
            smallSrc="/home/hero-sky-small.mp4"
            poster="/home/hero-sky-poster.webp"
            alt="A sunny neighborhood street under a blue sky, with a corner café, a white cottage and a garage sale"
          />
        </div>
      </section>

      {/* ---------------- Explore Broken Arrow ---------------- */}
      <section aria-labelledby="explore-heading" className="pt-14 lg:pt-20">
        <Container width="full">
          <h2 id="explore-heading" className={cn(styles.title, "mb-7 lg:mb-10")}>
            <WordRise text="Explore" />
            <WordRise text="Broken Arrow." className="text-accent" />
          </h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {tiles.map((tile, i) => (
              <li key={tile.label} className="last:col-span-2 md:last:col-span-1">
                <Reveal className="h-full" delay={i * 0.07}>
                  <Tilt className="h-full">
                    <a href={tile.href} className={styles.tile}>
                      <TileArt
                        entrance={tile.entrance}
                        delay={0.18 + i * 0.1}
                        className={styles.tileArt}
                      >
                        <div className={cn(styles.idle, tile.idle)}>
                          <div className={styles.object}>
                            <Image
                              src={`/home/${tile.art}.webp`}
                              alt=""
                              fill
                              sizes="(min-width: 768px) 19vw, 46vw"
                            />
                          </div>
                        </div>
                      </TileArt>
                      <span className={styles.tileLabel}>{tile.label}</span>
                    </a>
                  </Tilt>
                </Reveal>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* ---------------- Find a local pro ---------------- */}
      <section aria-labelledby="pro-heading" className="pt-6 lg:pt-9">
        <Container width="full">
          <Reveal y={70}>
            <div className={styles.banner}>
              <Parallax className={styles.bannerArt} amount={3} zoom={1.07}>
                <Image
                  src="/home/pro-van.webp"
                  alt="The Home Hub handyman leaning on his blue van"
                  fill
                  sizes="(min-width: 1480px) 1420px, 100vw"
                  className="object-cover object-[92%_100%] md:object-center"
                />
              </Parallax>
              {leaves.map((leaf) => (
                <span key={leaf.right} aria-hidden="true" className={styles.leaf} style={leaf} />
              ))}
              <div className={styles.bannerCopy}>
                <h2 id="pro-heading" className={styles.titleSm}>
                  <WordRise text="Find a local pro." />
                </h2>
                <p className={styles.bannerLede}>
                  Browse the pros in your town, read their reviews and call them yourself.
                </p>
                <Link href="/services" className={styles.pill}>
                  Get started
                  <ArrowRight aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      {/* ---------------- Featured local pros ---------------- */}
      <section aria-labelledby="services-heading" className="pt-12 lg:pt-16">
        <Container width="full">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-x-4">
              <h2 id="services-heading" className={styles.titleSm}>
                <WordRise text="Featured local pros." />
              </h2>
              <span className="text-ink-muted text-lg">Sponsored</span>
            </div>
            <a
              href="/broken-arrow#services"
              className="text-accent hover:text-accent-hover inline-flex items-center gap-1 text-lg font-bold tracking-[-0.03em]"
            >
              View all services
              <ChevronRight aria-hidden="true" className="size-5" />
            </a>
          </div>

          <ul className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {sponsors.map((business, i) => (
              <li key={business.name}>
                <Reveal delay={(i % 3) * 0.1} className={cn("relative", styles.pro)}>
                  <div className={styles.proPhoto}>
                    <Image
                      src={business.photo}
                      alt={business.alt}
                      fill
                      sizes="(min-width: 1024px) 31vw, (min-width: 640px) 48vw, 100vw"
                    />
                    <span aria-hidden="true" className={styles.proArrow}>
                      <ArrowRight className="size-6" />
                    </span>
                  </div>
                  <div className="px-2 pt-4">
                    <h3 className="text-2xl tracking-[-0.04em]">
                      <a
                        href={`/broken-arrow#pro-${sponsorSlug(business.name)}`}
                        className="after:absolute after:inset-0 after:rounded-[28px]"
                      >
                        {business.name}
                        <span className="sr-only"> (sponsored), view profile</span>
                      </a>
                    </h3>
                    <p className="text-ink-muted text-lg leading-snug">{business.trade}</p>
                    <div className="relative z-[1] mt-3 flex flex-wrap gap-2 text-sm font-semibold">
                      <a
                        href={`tel:${business.tel}`}
                        className="bg-accent-soft text-accent-text hover:bg-accent inline-flex min-h-10 items-center gap-2 rounded-full px-4 transition-colors hover:text-white"
                      >
                        <Phone aria-hidden="true" className="size-4" />
                        {business.phoneText}
                      </a>
                      <a
                        href={business.reviewUrl ?? reviewSearchUrl(business.name)}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="border-line hover:border-accent inline-flex min-h-10 items-center gap-2 rounded-full border bg-white px-4 transition-colors"
                      >
                        <GoogleG />
                        Reviews
                      </a>
                      {business.website ? (
                        <a
                          href={business.website}
                          target="_blank"
                          rel="noopener"
                          className="border-line hover:border-accent inline-flex min-h-10 items-center gap-1 rounded-full border bg-white px-4 transition-colors"
                        >
                          Website
                          <ArrowUpRight aria-hidden="true" className="size-4" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
          <p className="text-ink-muted mt-7 px-2 text-xs">
            These businesses pay for featured placement. Sponsorship does not imply endorsement.
            Reviews are each business&rsquo;s own on Google.
          </p>
        </Container>
      </section>

      {/* ---------------- Around town + Weekend finds ---------------- */}
      <section aria-label="Around town and garage sales" className="pt-10 lg:pt-14">
        <Container width="full" className="grid gap-5 md:grid-cols-2">
          <Reveal>
            <Link href="/map" className={cn(styles.scene, "bg-[#e6f6ef]")}>
              <Parallax className={styles.bannerArt} amount={3} zoom={1.07}>
                <Image
                  src="/home/town.webp"
                  alt="Downtown Broken Arrow from above, with its water tower"
                  fill
                  sizes="(min-width: 768px) 50vw, 100vw"
                  className="object-cover object-top"
                />
              </Parallax>
              {pins.map((pin) => (
                <span key={pin.left} aria-hidden="true" className={styles.mapPin} style={pin}>
                  <MapMarker />
                </span>
              ))}
              <div className={styles.sceneCopy}>
                <h2 className={styles.titleSm}>
                  <WordRise text="Around town." />
                </h2>
                <span className={styles.sceneLink}>
                  Open map <ChevronRight aria-hidden="true" />
                </span>
              </div>
            </Link>
          </Reveal>
          <Reveal delay={0.12}>
            <Link href="/garage-sales" className={cn(styles.scene, "bg-[#fef4db]")}>
              <Parallax className={styles.bannerArt} amount={3} zoom={1.07}>
                <Image
                  src="/home/weekend.webp"
                  alt="A driveway garage sale with furniture, a lamp and a red bicycle"
                  fill
                  sizes="(min-width: 768px) 50vw, 100vw"
                  className="object-cover object-top"
                />
              </Parallax>
              <div className={styles.sceneCopy}>
                <h2 className={styles.titleSm}>
                  <WordRise text="Weekend finds." />
                </h2>
                <span className={styles.sceneLink}>
                  Browse garage sales <ChevronRight aria-hidden="true" />
                </span>
              </div>
            </Link>
          </Reveal>
        </Container>
      </section>

      {/* ---------------- Homes for sale ---------------- */}
      <section aria-labelledby="homes-heading" className="pt-16 lg:pt-24">
        <Container width="full">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <h2 id="homes-heading" className={styles.titleSm}>
                <WordRise text="New this week." />
              </h2>
              <p className="text-ink-muted mt-2 text-lg">
                Homes for sale in Broken Arrow. The city site has all of them, on a map.
              </p>
            </div>
            <a
              href="/broken-arrow#homes"
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
            >
              See all 142 homes
              <ArrowRight aria-hidden="true" />
            </a>
          </div>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredHomes.map((home, i) => (
              <li key={home.address}>
                <Reveal delay={i * 0.09}>
                  <a href="/broken-arrow#homes" className="group hh-card hh-card-hover block">
                    <div className="relative aspect-[3/2] overflow-hidden">
                      <Image
                        src={home.photo}
                        alt={`${home.address}, ${home.area}`}
                        fill
                        sizes="(min-width: 1024px) 31vw, (min-width: 640px) 48vw, 100vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      <span
                        className="absolute top-3 left-3 rounded-full px-2.5 py-px text-[12px] font-bold text-white shadow-[0_1px_4px_rgba(0,0,0,.18)]"
                        style={{ background: STATUS_COLOR[home.status ?? ""] ?? "#248a3d" }}
                      >
                        {home.status || "For sale"}
                      </span>
                    </div>
                    <div className="p-5">
                      <p className="text-ink-strong text-2xl font-bold tracking-[-0.02em]">
                        {money.format(home.price)}
                      </p>
                      <p className="text-ink mt-1 flex flex-wrap gap-x-3 text-sm">
                        <span className="inline-flex items-center gap-1">
                          <BedDouble aria-hidden="true" className="text-ink-muted size-4" />
                          {home.beds} bd
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Bath aria-hidden="true" className="text-ink-muted size-4" />
                          {home.baths} ba
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Ruler aria-hidden="true" className="text-ink-muted size-4" />
                          {home.sqft.toLocaleString("en-US")} sq ft
                        </span>
                      </p>
                      <p className="text-ink-muted mt-1.5 text-sm">
                        {home.address}, Broken Arrow, OK
                      </p>
                      <p className="text-ink-muted mt-0.5 text-[13px] opacity-80">{home.area}</p>
                    </div>
                  </a>
                </Reveal>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* ---------------- Find your area: state, metro, town ---------------- */}
      <section aria-labelledby="areas-heading" className="py-16 lg:py-24">
        <Container width="full">
          <div className="mb-10">
            <h2 id="areas-heading" className={styles.titleSm}>
              <WordRise text="Find your" />
              <WordRise text="area." className="text-accent" />
            </h2>
            <p className="text-ink-muted mt-3 max-w-3xl text-lg">
              One site per state, built city by city. Each state is split into its main metros, and
              each metro into the towns around it, so every page is about the place you actually
              live.
            </p>
            <p className="hh-update-pill">
              <span className="hh-update-dot" aria-hidden="true" />
              {liveStates.map((state) => state.name).join(", ")} is live
              {" · "}
              {liveCities.map((city) => city.name).join(", ")} open now
              {nextState ? ` · ${nextState.name} next` : null}
            </p>
          </div>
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
                        : "text-ink-muted bg-highlight-soft",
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
                        <h4 className="text-xl">{metro.name}</h4>
                        <span className="text-ink-muted text-sm">{metro.note}</span>
                      </div>

                      {metro.cities ? (
                        <>
                          <div className="mb-10">
                            <MetroMapLive towns={metro.cities} />
                          </div>
                          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                            {metro.cities.map((city, i) => (
                              <li key={city.slug}>
                                <Reveal className="h-full" delay={(i % 3) * 0.08}>
                                  <CityCard city={city} />
                                </Reveal>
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

      <section aria-label="Brands sold and used locally" className="hh-logo-band">
        <Container width="full">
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
        <Container width="full">
          <p className="hh-logo-note">
            Trademarks are the property of their respective owners. No affiliation, sponsorship or
            endorsement is implied.
          </p>
        </Container>
      </section>

      {/* ---------------- Own a local business? ---------------- */}
      <section aria-labelledby="advertise-heading" className="overflow-hidden">
        <Container width="full">
          <div className={styles.band}>
            <div className={styles.bandFill}>
              <h2 id="advertise-heading" className={cn(styles.titleSm, "!text-white")}>
                <WordRise text="Own a local business?" />
              </h2>
              <p className="mt-3 max-w-xl text-lg leading-snug text-white/90">
                List free in the city directory, or feature your photo, phone number and Google
                reviews. Six featured spots per city.
              </p>
              <div className="relative z-[1] mt-6 flex flex-wrap gap-3">
                <Link
                  href="/providers/apply"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "text-ink-strong bg-white px-9 text-lg hover:scale-[1.03] hover:bg-[#e8f0ff]",
                  )}
                >
                  List my business free
                </Link>
                <Link
                  href="/advertise"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "border border-white/50 bg-transparent text-lg text-white hover:bg-white/15",
                  )}
                >
                  See plans
                </Link>
              </div>
            </div>
            <div className={styles.mascotWindow}>
              <PopUp className={styles.mascot}>
                <div className={styles.mascotBob}>
                  <Image
                    src="/home/mascot-thumbs.webp"
                    alt="The Home Hub handyman smiling with a thumbs up"
                    fill
                    sizes="500px"
                    className="object-contain object-bottom"
                  />
                </div>
              </PopUp>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

function MapMarker() {
  return (
    <svg viewBox="0 0 40 52">
      <path
        d="M20 1C9.5 1 1 9.4 1 19.8 1 33.6 20 51 20 51s19-17.4 19-31.2C39 9.4 30.5 1 20 1z"
        fill="#0449f0"
        stroke="#fff"
        strokeWidth="2"
      />
      <circle cx="20" cy="19.5" r="7.5" fill="#fff" />
    </svg>
  );
}

function CityCard({ city }: { city: City }) {
  const isLive = city.status === "live";
  const body = (
    <>
      <div className="bg-accent-soft relative aspect-video overflow-hidden">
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
            "absolute top-3 left-3 z-[1] rounded-full px-3 py-1 text-[10px] font-extrabold tracking-[.1em] uppercase shadow-[0_1px_6px_rgba(10,26,74,.3)]",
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
