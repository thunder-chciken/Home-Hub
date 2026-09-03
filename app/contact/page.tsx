import { Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardBody } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { PendingFeature } from "@/components/ui/pending-feature";
import { siteConfig } from "@/lib/config/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach Plano Home Hub about a listing, a request, an advert or a report.",
  alternates: { canonical: "/contact" },
};

const routes = [
  {
    title: "A problem with a listing",
    body: "Provider profiles, adverts and garage sales each have a report link. That goes straight to the moderation queue with the listing attached, which is faster than email.",
    href: "/report",
    linkLabel: "Report a listing",
  },
  {
    title: "Listing your business",
    body: "Everything about applying, credentials, plans and sponsored placement starts with the provider application.",
    href: "/providers/apply",
    linkLabel: "Apply to list your business",
  },
  {
    title: "A service request you already sent",
    body: "Requests are managed from your dashboard once accounts are available. Until then, reply to the confirmation email you received.",
    href: "/how-it-works",
    linkLabel: "How requests work",
  },
] as const;

export default function ContactPage() {
  return (
    <>
      <PageHeader
        title="Contact"
        width="default"
        trail={[{ href: "/contact", label: "Contact" }]}
        description="Most things have a faster route than email. If yours does not, the address below reaches us."
      />

      <Container width="default" className="py-12 lg:py-16">
        <ul className="space-y-4">
          {routes.map((route) => (
            <li key={route.href}>
              <Card>
                <CardBody>
                  <h2 className="text-lg">{route.title}</h2>
                  <p className="text-ink-muted mt-2 leading-relaxed">{route.body}</p>
                  <p className="mt-3">
                    <Link href={route.href} className="text-accent underline underline-offset-2">
                      {route.linkLabel}
                    </Link>
                  </p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>

        <Card className="mt-8">
          <CardBody>
            <h2 className="flex items-center gap-2.5 text-lg">
              <Mail aria-hidden="true" className="text-accent size-5" />
              Everything else
            </h2>
            <p className="text-ink-muted mt-2 leading-relaxed">
              Email{" "}
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="text-accent underline underline-offset-2"
              >
                {siteConfig.contactEmail}
              </a>
              . This is a placeholder address during development and does not yet receive mail.
            </p>
          </CardBody>
        </Card>

        <div className="mt-8">
          <PendingFeature title="The contact form is not built yet" milestone="Milestone 7">
            <p>
              A contact form with spam protection lands alongside the reporting tools. Until then,
              the routes above cover everything the site can currently act on.
            </p>
          </PendingFeature>
        </div>
      </Container>
    </>
  );
}
