import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { siteConfig } from "@/lib/config/site";
import { listBrowsableMarkets } from "@/lib/data/markets";

export const metadata: Metadata = {
  title: "About",
  description:
    "How we connect homeowners across Texas and Oklahoma with local providers, and what we deliberately do not do.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const markets = await listBrowsableMarkets();
  const texas = markets.filter((market) => market.stateCode === "TX").length;
  const oklahoma = markets.filter((market) => market.stateCode === "OK").length;

  return (
    <>
      <PageHeader
        title="Local, at the scale of a metro"
        width="default"
        trail={[{ href: "/about", label: "About" }]}
        description={`We cover ${siteConfig.coverage.label} — but we work one metro at a time, because that is the only scale at which "local provider" means anything.`}
      />

      <Container width="default" className="py-12 lg:py-16">
        <div className="space-y-6 leading-relaxed">
          <h2 className="text-2xl">The problem with big directories</h2>
          <p className="text-ink-muted">
            National home-service directories have a structural problem: they are paid per lead, so
            the incentive is to sell the same request to as many businesses as possible. Homeowners
            end up with six phone calls in an hour, and the businesses pay for leads they mostly
            lose.
          </p>
          <p className="text-ink-muted">
            Covering two states does not oblige us to work that way. The thing that produces six
            phone calls is the pay-per-lead business model, not the size of the map. We share a
            request with at most three providers because that is the rule, and the database refuses
            a fourth.
          </p>

          <h2 className="mt-10 text-2xl">Why metros, not a map of everywhere</h2>
          <p className="text-ink-muted">
            A roofer in Tulsa is not a useful answer to a homeowner in Houston, however good they
            are. So the unit we work in is the metro: {texas} across Texas and {oklahoma} across
            Oklahoma, plus a catch-all for each state so a rural address is still served rather than
            turned away. Providers choose the metros they actually sell into, homeowners pick where
            they live, and matching happens inside that boundary.
          </p>
          <p className="text-ink-muted">
            It also means a metro can be honestly empty. If nobody covers your category where you
            live yet, we will tell you that rather than forwarding your request to somebody four
            hours away.
          </p>

          <h2 className="mt-10 text-2xl">What we can and cannot promise at this size</h2>
          <p className="text-ink-muted">
            Worth being straight about, because it changed when we grew. A person reviews every
            request today, and that is genuinely true at current volume. It is a commitment about
            how we want to work rather than a law of nature — if demand outgrows it we will say so
            here and explain what replaced it, rather than quietly letting a queue become an
            algorithm.
          </p>
          <p className="text-ink-muted">
            What does not change with scale: your request is never published, it goes to at most
            three providers, we record which ones and why, and we never claim a business is
            verified, licensed or insured beyond the specific documents we have actually looked at.
          </p>

          <h2 className="mt-10 text-2xl">What &ldquo;serving your area&rdquo; means</h2>
          <p className="text-ink-muted">
            Providers here are businesses that say they serve a given metro, and an administrator
            reviews that claim. Some are headquartered in the metro; others are nearby and cover it
            as part of their service area. We do not claim every listed business is physically based
            where you live, because that would not be true.
          </p>

          <h2 className="mt-10 text-2xl">How we make money</h2>
          <p className="text-ink-muted">
            Businesses pay for listing plans and for sponsored placement on category pages.
            Homeowners pay nothing. Sponsored placement is advertising: it changes where a business
            appears on a page in a metro it already serves, and nothing else. It never affects who
            receives your request, and it is always labelled.{" "}
            <Link
              href="/advertising-disclosure"
              className="text-accent underline underline-offset-2"
            >
              The full disclosure is here
            </Link>
            .
          </p>
          <p className="text-ink-muted">
            We do not sell homeowner information to unrelated businesses, and we do not run a
            pay-per-lead auction.
          </p>

          <h2 className="mt-10 text-2xl">Where we are today</h2>
          <p className="text-ink-muted">
            This site is under construction and the directory is still small — genuinely small, in
            most of the {markets.length} metros we list. Rather than fill it with businesses we have
            not reviewed, or with reviews nobody wrote, we show empty states and say what is
            missing. That will look sparse for a while. We think it is the right trade.
          </p>
        </div>
      </Container>
    </>
  );
}
