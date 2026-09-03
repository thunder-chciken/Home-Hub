import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { PolicyPage } from "@/components/ui/policy-page";
import { advertisingLimits } from "@/lib/data/plans";
import { MAX_SPONSORED_SLOTS_PER_CATEGORY } from "@/lib/data/providers";

export const metadata: Metadata = {
  title: "Advertising Disclosure",
  description: "How paid placement works here, what it buys, and what it explicitly does not.",
  alternates: { canonical: "/advertising-disclosure" },
};

export default function AdvertisingDisclosurePage() {
  return (
    <PolicyPage
      title="Advertising disclosure"
      href="/advertising-disclosure"
      lastUpdated="2 September 2026"
      summary="Some businesses pay us for placement. Here is exactly what that changes, and everything it does not."
    >
      <h2>How to spot paid placement</h2>
      <p>
        Every sponsored position carries a <Badge tone="sponsored">Sponsored</Badge> label, sits in
        a visually distinct card, and appears in its own separately headed region — never mixed into
        organic results. Screen readers hear the same thing: a sponsored card announces that it is a
        sponsored placement as part of its name.
      </p>

      <h2>What paying buys</h2>
      <ul>
        <li>
          One position in the sponsored region of a single category page in a single metro, subject
          to availability.
        </li>
        <li>
          Each category has at most {MAX_SPONSORED_SLOTS_PER_CATEGORY} active sponsored positions{" "}
          <strong>in each metro</strong>. The limit is enforced in the database, so it cannot be
          oversold, and there is no auction to bid past it. A business can only sponsor a metro it
          already serves.
        </li>
        <li>An enhanced profile, lead notifications and a performance report on paid plans.</li>
      </ul>

      <h2>What paying does not buy</h2>
      <ul>
        {advertisingLimits.map((limit) => (
          <li key={limit}>{limit}</li>
        ))}
      </ul>

      <h2>Organic ordering</h2>
      <p>
        The unpaid provider list is ordered deterministically and identically for everyone: longest
        established first, then alphabetically. It does not depend on payment, and it is not
        personalised.
      </p>

      <h2>How requests are matched</h2>
      <p>
        Matching considers category, service area, whether the business is approved and active, its
        current lead load, responsiveness and fair rotation. Payment is not an input. An
        administrator confirms every assignment, and no request goes to more than three providers.{" "}
        <Link href="/how-it-works" className="text-accent underline underline-offset-2">
          The full process is here
        </Link>
        .
      </p>

      <h2>Measurement</h2>
      <p>
        We record impressions and clicks on sponsored placements so advertisers get an honest
        report. We do not manufacture impression or click data, and we do not copy the contents of a
        homeowner&rsquo;s request into those records.
      </p>
    </PolicyPage>
  );
}
