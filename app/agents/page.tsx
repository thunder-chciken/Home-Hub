import { BadgeCheck, Camera, Handshake, PhoneCall } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "For Real Estate Agents: Post Your Listings Free",
  description:
    "Post your Broken Arrow and Tulsa-metro listings on Home Hub for free. Every call, text and email goes straight to you. We never sell or share your leads.",
  alternates: { canonical: "/agents" },
};

const points = [
  {
    icon: Handshake,
    title: "Free to post",
    body: "No fee to list a home, no lead fees and no contract.",
  },
  {
    icon: PhoneCall,
    title: "Every lead is yours",
    body: "Buyers call, text or email you directly. We never sell, share or reroute them.",
  },
  {
    icon: Camera,
    title: "Photos, video and 3D",
    body: "Up to 40 photos, plus your YouTube, Vimeo or Matterport links.",
  },
  {
    icon: BadgeCheck,
    title: "Your name and brokerage",
    body: "“Listed by you, your brokerage” on every listing, as Oklahoma rules require.",
  },
] as const;

/** Landing page for the realtor panel (Council verdict 2026-12-21). */
export default function AgentsPage() {
  return (
    <>
      <PageHeader
        eyebrow="For real estate agents"
        title="Put your listings in front of your town"
        trail={[{ href: "/agents", label: "For Agents" }]}
        description="Home Hub is the local site for each town: homes, home pros and places to go. Post your listings on your town's page for free. Buyers contact you, and only you."
        actions={
          <Link href="/agents/panel" className={buttonVariants({ size: "lg" })}>
            Open the agent panel
          </Link>
        }
      />
      <Section title="Why post here">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {points.map(({ icon: Icon, title, body }) => (
            <li key={title}>
              <Card className="h-full">
                <CardBody>
                  <Icon aria-hidden="true" className="text-accent-text size-7" />
                  <h3 className="mt-3 text-lg">{title}</h3>
                  <p className="text-ink-muted mt-2 text-sm leading-relaxed">{body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
        <p className="text-ink-muted mt-8 max-w-3xl text-sm leading-relaxed">
          Prototype: the panel saves to this browser only while we build the real accounts. Posting
          on Home Hub doesn&rsquo;t replace your MLS: if you market a listing publicly, follow your
          MLS&rsquo;s rules for entering it.
        </p>
      </Section>
    </>
  );
}
