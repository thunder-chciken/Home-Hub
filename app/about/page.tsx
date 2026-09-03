import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { activeLocality } from "@/lib/config/locality";

export const metadata: Metadata = {
  title: "About",
  description:
    "Why Plano Home Hub covers one city instead of everywhere, and what that means for homeowners and local businesses.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="One city, done properly"
        width="default"
        trail={[{ href: "/about", label: "About" }]}
        description="Plano Home Hub covers Plano, Texas and nowhere else. That is a deliberate constraint, not a stage we are trying to grow out of."
      />

      <Container width="default" className="py-12 lg:py-16">
        <div className="space-y-6 leading-relaxed">
          <h2 className="text-2xl">Why only Plano?</h2>
          <p className="text-ink-muted">
            National home-service directories have a structural problem: they are paid per lead, so
            the incentive is to sell the same request to as many businesses as possible. Homeowners
            end up with six phone calls in an hour, and the businesses pay for leads they mostly
            lose.
          </p>
          <p className="text-ink-muted">
            Covering one city lets us do the opposite. A person reads every request. Requests go to
            at most three providers who actually serve that ZIP code. When a category has no
            provider yet, we say so instead of matching you with somebody in another county.
          </p>

          <h2 className="mt-10 text-2xl">What &ldquo;serving Plano&rdquo; means</h2>
          <p className="text-ink-muted">
            Providers on this site are businesses that serve Plano. Some are headquartered here;
            others are nearby and cover Plano as part of their service area. We do not claim every
            listed business is physically based in Plano, because that would not be true. What we
            require is that the business genuinely serves the ZIP codes it says it does — currently{" "}
            {activeLocality.residentialZipCodes.join(", ")} — and an administrator reviews that
            claim.
          </p>

          <h2 className="mt-10 text-2xl">How we make money</h2>
          <p className="text-ink-muted">
            Businesses pay for listing plans and for sponsored placement on category pages.
            Homeowners pay nothing. Sponsored placement is advertising: it changes where a business
            appears on a page, and nothing else. It never affects who receives your request, and it
            is always labelled.{" "}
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
            This site is under construction and the directory is still small. Rather than fill it
            with businesses we have not reviewed, or with reviews nobody wrote, we show empty states
            and say what is missing. That will look sparse for a while. We think it is the right
            trade.
          </p>
        </div>
      </Container>
    </>
  );
}
