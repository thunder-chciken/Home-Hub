import type { Metadata } from "next";
import Link from "next/link";

import { PolicyPage } from "@/components/ui/policy-page";

export const metadata: Metadata = {
  title: "Terms of Service (Draft)",
  description: "Draft terms of service for Plano Home Hub.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms of service"
      href="/terms"
      lastUpdated="2 September 2026"
      summary="The rules for using Plano Home Hub, and the limits of what we are responsible for."
    >
      <h2>What this service is</h2>
      <p>
        Plano Home Hub is a connection platform. We introduce homeowners in Plano, Texas to local
        home-service businesses. We do not perform home-service work, we do not employ or control
        the businesses listed here, and we are not a party to any agreement you make with one.
      </p>

      <h2>What we do not promise</h2>
      <ul>
        <li>
          We do not guarantee the quality, timeliness, legality or safety of any work performed by a
          provider.
        </li>
        <li>
          We do not certify that a provider is licensed, insured, bonded or background-checked.
          Where we display a statement about a credential, it means exactly what the{" "}
          <Link href="/trust-and-safety" className="text-accent underline underline-offset-2">
            trust and safety page
          </Link>{" "}
          says it means, and no more.
        </li>
        <li>
          We do not guarantee that any provider will respond to your request, or that any request
          will be matched at all.
        </li>
        <li>We do not guarantee any volume of leads, revenue or outcome to a listed business.</li>
      </ul>

      <h2>Using the service</h2>
      <ul>
        <li>You must give accurate information, and you must have the right to give it.</li>
        <li>
          You may only submit a service request or garage sale for a location in Plano, Texas.
        </li>
        <li>
          You may not use the service to harass anyone, to scrape or resell our content, or to
          submit requests you did not intend to make.
        </li>
        <li>You may not post content you do not own the rights to, or content that is unlawful.</li>
      </ul>

      <h2>Provider obligations</h2>
      <p>
        Businesses listed here agree to the{" "}
        <Link href="/provider-agreement" className="text-accent underline underline-offset-2">
          provider agreement
        </Link>
        , which covers accurate representation, licensing, use of homeowner information, and grounds
        for suspension.
      </p>

      <h2>Content you submit</h2>
      <p>
        You keep ownership of what you submit. You give us permission to store it and to display it
        where the product is designed to display it — which, for a service request, is to you, our
        review team, and the providers you consented to share it with. Never publicly.
      </p>

      <h2>Moderation and suspension</h2>
      <p>
        We review providers, service requests, garage sales and reports. We can decline, hide or
        remove content, and suspend an account, where our rules are broken. We keep an audit record
        of those decisions.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        This section is a placeholder. Liability limitations, disclaimers of warranty,
        indemnification and dispute-resolution terms must be drafted by a qualified Texas attorney
        before this service accepts real users. Nothing in this draft limits or defines any legal
        liability.
      </p>

      <h2>Changes</h2>
      <p>
        We will record the version of these terms in effect when you accepted them, and we will tell
        you when they change in a way that affects you.
      </p>
    </PolicyPage>
  );
}
