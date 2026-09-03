import type { Metadata } from "next";
import Link from "next/link";

import { PolicyPage } from "@/components/ui/policy-page";

export const metadata: Metadata = {
  title: "Privacy Policy (Draft)",
  description: "Draft privacy policy: what we collect, who can see it, and how long it is kept.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy policy"
      href="/privacy"
      lastUpdated="2 September 2026"
      summary="What we collect, who can see it, and how long we keep it. Written plainly, because a privacy policy nobody can read is not a privacy policy."
    >
      <h2>The short version</h2>
      <ul>
        <li>Your service request is never published. It is not a public page.</li>
        <li>
          Your name, address, phone number, email and photos are visible to you, to our review team,
          and to the providers you consented to share with. Nobody else.
        </li>
        <li>We never share a request with more than three providers.</li>
        <li>We do not sell your information to unrelated businesses.</li>
        <li>Transactional email is not marketing email. Marketing needs a separate opt-in.</li>
      </ul>

      <h2>What we collect</h2>
      <p>From homeowners submitting a service request:</p>
      <ul>
        <li>The category, description and photos of the job.</li>
        <li>Your address, ZIP code and the metro you are in, and optionally your neighbourhood.</li>
        <li>Your name, email address, phone number and preferred contact method.</li>
        <li>Your preferred timing and how urgent the job is.</li>
        <li>
          A record of the consent you gave — what the text said, which version, and when you agreed.
        </li>
      </ul>
      <p>From businesses applying to be listed:</p>
      <ul>
        <li>Business details, contact information, service areas and categories.</li>
        <li>
          Licence numbers, certifications, proof of insurance and bonding documents. These are
          stored privately and are never published.
        </li>
      </ul>
      <p>From residents posting a garage sale:</p>
      <ul>
        <li>The sale details, dates, hours and photos.</li>
        <li>
          The exact address and its coordinates. These are stored privately. Public map output uses
          rounded coordinates until the reveal time you choose, and the exact address is removed
          from public output once the sale ends.
        </li>
      </ul>

      <h2>Who can see what</h2>
      <p>
        Access is enforced in the database, not just hidden in the interface. A provider can only
        read a request that was explicitly assigned to them. A homeowner can only read their own
        requests. Credential documents and private addresses are never included in a public
        response.
      </p>
      <p>
        When a provider is given access to your request, we record which provider, when, and why.
        That record is available to you.
      </p>

      <h2>Email and messaging</h2>
      <p>
        Transactional email — verifying your address, confirming a request, telling you a provider
        responded — is part of using the service. Marketing email is separate: it requires its own
        unchecked opt-in, and every marketing message carries an unsubscribe link. Agreeing to one
        never signs you up for the other.
      </p>

      <h2>Analytics</h2>
      <p>
        We record aggregate events — how many requests a category receives, how many people clicked
        a sponsored placement — so we can run the service. We do not use fingerprinting, and we do
        not copy the contents of your request into analytics records.
      </p>

      <h2>Retention and deletion</h2>
      <p>
        This section is a placeholder. A specific retention schedule for requests, uploaded photos,
        credential documents and expired garage sales must be set and documented before launch, and
        reviewed by a Texas attorney. Do not rely on this draft for any retention commitment.
      </p>

      <h2>Your choices</h2>
      <p>
        You can close or cancel a request at any time. Once accounts are available you will be able
        to view and delete your own data from your dashboard. Until then, contact us using the
        details on the{" "}
        <Link href="/contact" className="text-accent underline underline-offset-2">
          contact page
        </Link>
        .
      </p>
    </PolicyPage>
  );
}
