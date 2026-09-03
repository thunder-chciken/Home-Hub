import { BadgeCheck, CircleAlert, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Trust and Safety",
  description:
    "Exactly what our provider credential labels mean, what we do not check, and how to hire safely in Plano.",
  alternates: { canonical: "/trust-and-safety" },
};

/**
 * The definitions on this page are the contract for every badge in the product.
 * If a label appears on a provider profile, its meaning must be stated here —
 * and no label may say more than what was actually reviewed (spec §29).
 */
const labelMeanings = [
  {
    label: "Insurance document reviewed through <date>",
    meaning:
      "Someone on our team opened a certificate of insurance supplied by the business and read the expiry date shown on it. That is all. We did not contact the insurer, and we cannot tell you the policy is still in force today.",
  },
  {
    label: "Licence number on file and reviewed",
    meaning:
      "The business gave us a licence number and we recorded it. We looked at the document. We are not the licensing authority and we do not confirm current standing — check the number yourself with the issuing body.",
  },
  {
    label: "Certification reviewed through <date>",
    meaning:
      "We saw a certificate with that expiry date. It says nothing about the quality of any particular job.",
  },
  {
    label: "No credential documents on file yet",
    meaning:
      "Exactly what it says. The business has not given us documents, or we have not reviewed them yet. It is not an accusation.",
  },
] as const;

const notChecked = [
  "We do not run criminal background checks on providers or their staff.",
  "We do not verify licences with state or municipal authorities on your behalf.",
  "We do not confirm that an insurance policy is still active on the day you hire.",
  "We do not inspect anyone's work, past or present.",
  "We do not certify, endorse, or recommend any business.",
] as const;

export default function TrustAndSafetyPage() {
  return (
    <>
      <PageHeader
        title="Trust and safety"
        width="default"
        trail={[{ href: "/trust-and-safety", label: "Trust and safety" }]}
        description="We would rather tell you precisely what little we have checked than imply we have checked everything. Here is exactly what our labels mean."
      />

      <Section
        title="What our labels mean"
        containerWidth="default"
        description="You will not find a 'verified provider' badge anywhere on this site. A single badge covering licences, insurance, background checks and workmanship would be a claim we cannot support, so we do not make it."
      >
        <dl className="space-y-4">
          {labelMeanings.map((item) => (
            <div key={item.label}>
              <Card>
                <CardBody>
                  <dt className="flex items-start gap-2.5">
                    <BadgeCheck aria-hidden="true" className="text-green mt-0.5 size-5 shrink-0" />
                    <span className="text-ink-strong font-display font-semibold">{item.label}</span>
                  </dt>
                  <dd className="text-ink-muted mt-2 pl-7 leading-relaxed">{item.meaning}</dd>
                </CardBody>
              </Card>
            </div>
          ))}
        </dl>
      </Section>

      <Section
        title="What we do not check"
        containerWidth="default"
        className="bg-surface-sunken border-line border-y"
      >
        <Card>
          <CardBody>
            <ul className="space-y-3">
              {notChecked.map((item) => (
                <li key={item} className="text-ink flex items-start gap-2.5 leading-relaxed">
                  <CircleAlert aria-hidden="true" className="text-danger mt-0.5 size-5 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </Section>

      <Container width="default" className="py-12 lg:py-16">
        <h2 className="flex items-center gap-2.5 text-2xl">
          <ShieldCheck aria-hidden="true" className="text-accent size-6" />
          Hiring safely
        </h2>
        <p className="text-ink-muted mt-3 leading-relaxed">
          None of this is unique to us — it is the ordinary advice that applies to hiring any
          contractor, anywhere.
        </p>
        <ul className="text-ink-muted mt-4 list-disc space-y-2.5 pl-6 leading-relaxed">
          <li>Get more than one written quote for anything substantial.</li>
          <li>
            Ask for the licence number and check it yourself with the issuing authority. Ask for a
            certificate of insurance naming the current policy period.
          </li>
          <li>
            Ask who is pulling the permit, and confirm that the work needing one actually gets one.
          </li>
          <li>
            Be wary of large up-front deposits, cash-only demands, and pressure to sign today.
          </li>
          <li>
            Be especially careful with door-knocking after a storm, and with anyone offering to
            handle your insurance claim or cover your deductible.
          </li>
          <li>Keep the quote, the contract and the warranty in writing.</li>
        </ul>

        <h2 className="mt-10 text-2xl">Your privacy</h2>
        <p className="text-ink-muted mt-3 leading-relaxed">
          Your service request is never published. Your address, phone number, email and photos are
          visible to you, to our review team, and to the providers you consented to share with —
          nobody else. We record which providers received your request and when. We do not sell your
          information.
        </p>

        <h2 className="mt-10 text-2xl">Something wrong?</h2>
        <p className="text-ink-muted mt-3 leading-relaxed">
          If a provider profile, an advertisement or a garage-sale listing breaks our rules or
          misrepresents a business, tell us.{" "}
          <Link href="/report" className="text-accent underline underline-offset-2">
            Report it here
          </Link>
          . If you believe a crime has been committed, contact the Plano Police Department — we are
          not an emergency service and we cannot act on your behalf.
        </p>
      </Container>
    </>
  );
}
