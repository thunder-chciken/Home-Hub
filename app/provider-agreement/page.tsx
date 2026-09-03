import type { Metadata } from "next";
import Link from "next/link";

import { PolicyPage } from "@/components/ui/policy-page";

export const metadata: Metadata = {
  title: "Provider Agreement (Draft)",
  description: "Draft agreement for businesses listed on Plano Home Hub.",
  alternates: { canonical: "/provider-agreement" },
};

export default function ProviderAgreementPage() {
  return (
    <PolicyPage
      title="Provider agreement"
      href="/provider-agreement"
      lastUpdated="2 September 2026"
      summary="What a business commits to by being listed here, and what we commit to in return."
    >
      <h2>Being listed</h2>
      <ul>
        <li>
          You must genuinely serve the Plano ZIP codes you list. Being headquartered elsewhere is
          fine; claiming a service area you do not cover is not.
        </li>
        <li>
          Your public profile must describe your business accurately, including years in business,
          services offered and availability.
        </li>
        <li>
          You must hold whatever licences, registrations and insurance the work you offer requires,
          and keep them current.
        </li>
        <li>
          You must tell us when a licence, certification or insurance policy lapses or is revoked.
        </li>
      </ul>

      <h2>Credential documents</h2>
      <p>
        Documents you upload are stored privately. We never publish them. What we publish is a
        statement of what we reviewed — for example &ldquo;Insurance document reviewed through June
        2027&rdquo;. You may not describe yourself on this site as verified, certified or approved
        by us beyond exactly what those labels say.
      </p>

      <h2>Homeowner information</h2>
      <ul>
        <li>A request assigned to you is for quoting and performing that job. Nothing else.</li>
        <li>You may not add a homeowner to a marketing list because they sent you a request.</li>
        <li>You may not resell, share or transfer homeowner information to anyone.</li>
        <li>You may not contact a homeowner by a method they did not choose.</li>
        <li>
          You may only access requests assigned to you. Attempting to access others is grounds for
          immediate suspension.
        </li>
      </ul>

      <h2>Reviews</h2>
      <p>
        Reviews can only be left by a homeowner whose request was completed. You may post one
        response to each review. You may not offer anything of value in exchange for a review, write
        reviews of your own business, or ask us to remove a review because it is unflattering.
      </p>

      <h2>Advertising</h2>
      <p>
        Sponsored placement is advertising and is always labelled. It does not affect which requests
        you receive, and it does not substitute for approval. See the{" "}
        <Link href="/advertising-disclosure" className="text-accent underline underline-offset-2">
          advertising disclosure
        </Link>
        .
      </p>

      <h2>Suspension</h2>
      <p>
        We may suspend or remove a listing for misrepresentation, lapsed required credentials,
        misuse of homeowner information, review manipulation, or repeated substantiated complaints.
        Where we can, we will tell you why and give you a chance to respond. We keep an audit record
        either way.
      </p>

      <h2>Billing</h2>
      <p>
        Paid plans are billed through Stripe. Cancelling stops future billing at the end of the
        current period; a sponsored slot is released when its placement ends. Specific billing,
        refund and cancellation terms are a placeholder in this draft and must be written by a
        qualified Texas attorney before any real charge is taken.
      </p>
    </PolicyPage>
  );
}
