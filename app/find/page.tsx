import { ArrowRight, Clock, MapPin, Search, ShoppingBag, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { lookupZip, mainTowns, nearestLiveTown, searchTowns, type Town } from "@/lib/data/towns";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Find Your Town",
  // A results page, not content: keep it out of search results.
  robots: { index: false, follow: true },
};

const SECTIONS = new Set(["homes", "services", "around", "directory", "sales"]);
const CARD =
  "rounded-[22px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)]";
const BLUE = "#0449f0";

/**
 * /find?q=74012 or /find?q=Owasso: the home-page search lands here.
 *
 * A ZIP (or town) with a live page jumps straight to it. A ZIP shared by
 * several towns asks which one; a town without a page yet says so and points
 * to the closest live town and the pros who already serve that ZIP.
 */
export default async function FindPage({ searchParams }: PageProps<"/find">) {
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 80);
  const section =
    typeof params.section === "string" && SECTIONS.has(params.section) ? params.section : "";
  const hash = section ? `#${section}` : "";
  const digits = q.replace(/\D/g, "");
  const isZip = digits.length >= 5 && /^[\d\s-]+$/.test(q);

  if (isZip) {
    const zip = digits.slice(0, 5);
    const lookup = await lookupZip(zip);
    if (!lookup || lookup.towns.length === 0) {
      return (
        <Shell q={q} section={section}>
          <Message
            title={`We couldn’t find ZIP ${zip}`}
            body="Home Hub covers Oklahoma for now. Check the ZIP, or type your town’s name instead."
          />
        </Shell>
      );
    }
    const [top] = lookup.towns;
    const towns = mainTowns(lookup);
    if (towns.length === 1 && top!.status === "live" && top!.pagePath) {
      redirect(`${top!.pagePath}${hash}`);
    }
    const nearest = await nearestLiveTown(lookup);
    return (
      <Shell q={q} section={section}>
        <header className="px-1">
          <p className="text-[15px] font-semibold" style={{ color: BLUE }}>
            ZIP {zip}
          </p>
          <h1 className="mt-1 text-[32px] leading-tight font-bold tracking-[-0.03em] text-[var(--ios-label)] sm:text-[40px]">
            {towns.length > 1
              ? `Which town are you in?`
              : top!.match === "nearest"
                ? `Closest town: ${top!.name}`
                : `You’re in ${top!.name}`}
          </h1>
          {towns.length > 1 ? (
            <p className="mt-2 text-[17px] text-[var(--ios-secondary)]">
              {zip} covers parts of {listNames(towns.map((t) => t.name))}.
            </p>
          ) : null}
        </header>
        <div className="grid gap-3 sm:grid-cols-2">
          {towns.map((town) => (
            <TownCard key={town.geoid} town={town} hash={hash} />
          ))}
        </div>
        {towns.every((t) => t.status !== "live") ? (
          <WhileYouWait zip={zip} nearest={nearest} hash={hash} />
        ) : null}
      </Shell>
    );
  }

  if (q.length >= 2) {
    const towns = await searchTowns(q, 8);
    const exact = towns.filter((t) => t.name.toLowerCase() === q.toLowerCase());
    if (exact.length === 1 && exact[0]!.status === "live" && exact[0]!.pagePath) {
      redirect(`${exact[0]!.pagePath}${hash}`);
    }
    if (towns.length === 0) {
      return (
        <Shell q={q} section={section}>
          <Message
            title={`No Oklahoma town called “${q}”`}
            body="Check the spelling, or try your 5-digit ZIP code."
          />
        </Shell>
      );
    }
    const first = exact[0] ?? towns[0]!;
    const nearest = first.status === "live" ? null : await nearestLiveTown(first);
    return (
      <Shell q={q} section={section}>
        <header className="px-1">
          <h1 className="text-[32px] leading-tight font-bold tracking-[-0.03em] text-[var(--ios-label)] sm:text-[40px]">
            {exact.length === 1 ? exact[0]!.name : `Towns matching “${q}”`}
          </h1>
        </header>
        <div className="grid gap-3 sm:grid-cols-2">
          {(exact.length === 1 ? exact : towns).map((town) => (
            <TownCard key={town.geoid} town={town} hash={hash} />
          ))}
        </div>
        {exact.length === 1 && first.status !== "live" ? (
          <WhileYouWait zip={null} nearest={nearest} hash={hash} />
        ) : null}
      </Shell>
    );
  }

  return (
    <Shell q={q} section={section}>
      <Message
        title="Find your town"
        body="Type a 5-digit ZIP code or a town name to see what’s on Home Hub near you."
      />
    </Shell>
  );
}

/* ------------------------------------------------------------------ */

function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function metroLabel(town: Town): string {
  if (!town.marketName || town.marketIsCatchAll) return "Oklahoma";
  return town.marketName === town.name ? `${town.name} area` : `${town.marketName} metro`;
}

function Shell({
  q,
  section,
  children,
}: {
  q: string;
  section: string;
  children: React.ReactNode;
}) {
  return (
    <div className="hh-apple min-h-[70vh] bg-[var(--ios-bg)] pb-24">
      <div className="mx-auto max-w-3xl space-y-6 px-4 pt-8 sm:pt-12">
        <form
          method="get"
          action="/find"
          role="search"
          className={cn(CARD, "flex items-center gap-2 p-2 pl-4")}
        >
          <MapPin aria-hidden="true" className="size-5 shrink-0 text-[var(--ios-secondary)]" />
          <label htmlFor="find-q" className="sr-only">
            ZIP code or town
          </label>
          <input
            id="find-q"
            name="q"
            defaultValue={q}
            placeholder="ZIP code or town"
            autoComplete="postal-code"
            className="h-11 min-w-0 flex-1 bg-transparent text-[17px] text-[var(--ios-label)] outline-none placeholder:text-[var(--ios-tertiary)]"
          />
          {section ? <input type="hidden" name="section" value={section} /> : null}
          <button
            type="submit"
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-[16px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0] focus-visible:ring-offset-2"
            style={{ background: BLUE }}
          >
            <Search aria-hidden="true" className="size-4" /> Search
          </button>
        </form>
        {children}
      </div>
    </div>
  );
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className={cn(CARD, "px-6 py-10 text-center")}>
      <h1 className="text-[28px] font-bold tracking-[-0.025em] text-[var(--ios-label)]">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-[16px] text-[var(--ios-secondary)]">{body}</p>
    </div>
  );
}

function TownCard({ town, hash }: { town: Town; hash: string }) {
  const live = town.status === "live" && town.pagePath;
  return (
    <div className={cn(CARD, "flex flex-col p-5")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[22px] font-bold tracking-[-0.02em] text-[var(--ios-label)]">
            {town.name}
          </p>
          <p className="text-[14px] text-[var(--ios-secondary)]">
            {metroLabel(town)} · {town.population.toLocaleString("en-US")} people
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold",
            live
              ? "bg-[#e6f6ea] text-[#1d6b31]"
              : town.status === "soon"
                ? "bg-[#fff1e5] text-[#c93400]"
                : "bg-[#f1f1f4] text-[#6c6c70]",
          )}
        >
          {live ? "Live" : town.status === "soon" ? "Coming soon" : "Not here yet"}
        </span>
      </div>
      <div className="mt-4 flex-1" />
      {live ? (
        // Town pages are static HTML outside the Next router.
        <a
          href={`${town.pagePath}${hash}`}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full text-[16px] font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-[#0449f0] focus-visible:ring-offset-2"
          style={{ background: BLUE }}
        >
          Open {town.name} <ArrowRight aria-hidden="true" className="size-4" />
        </a>
      ) : (
        <p className="flex items-center gap-1.5 text-[14px] text-[var(--ios-secondary)]">
          <Clock aria-hidden="true" className="size-4" />
          {town.status === "soon"
            ? `We’re building the ${town.name} page.`
            : `${town.name} doesn’t have a page yet.`}
        </p>
      )}
    </div>
  );
}

function WhileYouWait({
  zip,
  nearest,
  hash,
}: {
  zip: string | null;
  nearest: { town: Town; miles: number } | null;
  hash: string;
}) {
  const rows = [
    nearest?.town.pagePath
      ? {
          href: `${nearest.town.pagePath}${hash}`,
          external: true,
          Icon: MapPin,
          title: `Closest live town: ${nearest.town.name}`,
          line: `About ${Math.max(1, Math.round(nearest.miles))} miles away`,
        }
      : null,
    {
      href: zip ? `/providers?zip=${zip}` : "/services",
      external: false,
      Icon: Wrench,
      title: zip ? `Home pros who serve ${zip}` : "Find a home pro",
      line: "Roofers, plumbers, electricians and more",
    },
    {
      href: "/garage-sales",
      external: false,
      Icon: ShoppingBag,
      title: "Garage sales near you",
      line: "This weekend across the Tulsa area",
    },
  ].filter((r): r is NonNullable<typeof r> => r !== null);
  return (
    <section>
      <h2 className="mb-2 px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
        While you wait
      </h2>
      <div className={cn(CARD, "overflow-hidden")}>
        {rows.map((r, i) => {
          const inner = (
            <>
              {i > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 right-0 left-16 h-px bg-[var(--ios-sep)]"
                />
              ) : null}
              <span
                className="grid size-9 shrink-0 place-items-center rounded-full text-white"
                style={{ background: BLUE }}
              >
                <r.Icon aria-hidden="true" className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-[var(--ios-label)]">
                  {r.title}
                </span>
                <span className="block text-[14px] text-[var(--ios-secondary)]">{r.line}</span>
              </span>
              <ArrowRight aria-hidden="true" className="size-4 text-[var(--ios-tertiary)]" />
            </>
          );
          const cls =
            "relative flex items-center gap-3 px-4 py-3.5 outline-none hover:bg-black/[0.03] focus-visible:bg-black/5";
          return r.external ? (
            <a key={r.title} href={r.href} className={cls}>
              {inner}
            </a>
          ) : (
            <Link key={r.title} href={r.href} className={cls}>
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
