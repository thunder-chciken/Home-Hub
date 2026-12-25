import { Ban, FileX, Info, PhoneCall } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PricingTiers } from "@/components/pricing/pricing-tiers";
import { Container } from "@/components/ui/container";
import { advertisingLimits, getActivePlans } from "@/lib/data/plans";
import { MAX_SPONSORED_SLOTS_PER_CATEGORY } from "@/lib/data/providers";

export const metadata: Metadata = {
  title: "Advertise to Homeowners in Oklahoma & Texas",
  description:
    "Free listing, Featured or Spotlight. One flat monthly price, no lead fees, no contracts. Homeowners call you directly.",
  alternates: { canonical: "/advertise" },
};

const PROMISES = [
  {
    icon: Ban,
    tint: "#ff3b30",
    title: "No lead fees",
    body: "One flat monthly price. We never charge per lead or sell your leads to anyone.",
  },
  {
    icon: FileX,
    tint: "#ff9500",
    title: "No contracts",
    body: "Month to month. No setup fee. Cancel any time from your panel.",
  },
  {
    icon: PhoneCall,
    tint: "#34c759",
    title: "They call you",
    body: "Homeowners tap to call, text or visit your site. The customer is yours.",
  },
];

const card =
  "rounded-[22px] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.05)]";

export default function AdvertisePage() {
  const plans = getActivePlans();

  return (
    <div className="hh-apple bg-[var(--ios-bg)]">
      {/* hero */}
      <Container width="default" className="pt-16 pb-10 text-center lg:pt-24">
        <p className="text-[15px] font-semibold text-[#1f7a3d]">For home service businesses</p>
        <h1 className="mx-auto mt-2 max-w-3xl text-[44px] leading-[1.04] font-bold tracking-[-0.035em] text-[var(--ios-label)] sm:text-[64px]">
          Get found. Get called.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-[19px] leading-relaxed text-[var(--ios-secondary)] sm:text-[21px]">
          Put your business in front of homeowners in your town. One flat monthly price, no lead
          fees, no contracts. Homeowners call you directly.
        </p>
        <p className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[17px]">
          <Link href="/pros/demo" className="text-[#0449f0] hover:underline">
            See a sample dashboard ›
          </Link>
          <Link href="/pros/panel" className="text-[#0449f0] hover:underline">
            Already listed? Open your panel ›
          </Link>
        </p>
      </Container>

      {/* plans */}
      <Container width="wide" className="pb-16">
        <PricingTiers plans={plans} joinHref="/pros/join" />
        <p className="mx-auto mt-6 max-w-2xl text-center text-[13px] text-[var(--ios-secondary)]">
          Introductory pricing while we open these markets, confirmed in writing before any charge.
          Featured has {MAX_SPONSORED_SLOTS_PER_CATEGORY} spots per trade in each metro; Spotlight
          has one per trade in each town.
        </p>
      </Container>

      {/* promises */}
      <Container width="wide" className="pb-16">
        <ul className="grid gap-4 md:grid-cols-3">
          {PROMISES.map((p) => (
            <li key={p.title} className={`${card} p-6`}>
              <span
                className="grid size-11 place-items-center rounded-[12px] text-white"
                style={{ background: p.tint }}
              >
                <p.icon aria-hidden="true" className="size-6" strokeWidth={2.2} />
              </span>
              <h2 className="mt-4 text-[20px] font-bold tracking-[-0.015em] text-[var(--ios-label)]">
                {p.title}
              </h2>
              <p className="mt-1 text-[15px] leading-relaxed text-[var(--ios-secondary)]">
                {p.body}
              </p>
            </li>
          ))}
        </ul>
      </Container>

      {/* the honest part */}
      <Container width="default" className="pb-20">
        <h2 className="px-4 text-[13px] font-semibold tracking-wide text-[var(--ios-secondary)] uppercase">
          What paying does not buy
        </h2>
        <ul className={`${card} mt-2 overflow-hidden`}>
          {advertisingLimits.map((limit, i) => (
            <li key={limit} className="relative flex gap-3 px-5 py-4">
              {i > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-0 right-0 left-[52px] h-px bg-[var(--ios-sep)]"
                />
              ) : null}
              <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[#0449f0]" />
              <span className="text-[15px] leading-relaxed text-[var(--ios-label)]">{limit}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 px-4 text-[13px] text-[var(--ios-secondary)]">
          Every sponsored spot is labelled “Sponsored”.{" "}
          <Link href="/advertising-disclosure" className="text-[#0449f0] hover:underline">
            Read the full advertising disclosure
          </Link>
        </p>
      </Container>
    </div>
  );
}
