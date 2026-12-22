import type { Plan } from "@/lib/types";

/**
 * Provider plans (spec §10).
 *
 * Prices are provisional test-mode defaults and are presented as introductory
 * pricing, never as a permanent promise. Money is integer cents. In Milestone 6
 * these move into a `plans` table with Stripe price identifiers; the shape here
 * matches that table so the swap is mechanical.
 */
export const plans: readonly Plan[] = [
  {
    id: "plan-free",
    name: "Basic",
    slug: "free",
    priceCents: 0,
    billingInterval: "month",
    priceQualifier: null,
    summary: "Get found in your town's business directory. Free for as long as you like.",
    features: [
      { label: "Business name, trade, phone and website", included: true },
      { label: "Listed in your town's directory under your trade", included: true },
      { label: "Free forever, no card needed", included: true },
      { label: "Featured card with your ad and photo", included: false },
      { label: "Your own profile page", included: false },
      { label: "Monthly views and calls report", included: false },
    ],
    isActive: true,
  },
  {
    // Council, Dec 2026: one simple paid tier. Kept for history; not offered.
    id: "plan-professional",
    name: "Professional Listing",
    slug: "professional",
    priceCents: 7900,
    billingInterval: "month",
    priceQualifier: null,
    summary: "Retired: folded into Featured.",
    features: [],
    isActive: false,
  },
  {
    id: "plan-featured",
    name: "Featured",
    slug: "featured",
    priceCents: 19900,
    billingInterval: "month",
    priceQualifier: "per category, per metro",
    summary:
      "A clearly labelled featured card where homeowners look first. One flat price, published here, the same for everyone.",
    features: [
      { label: "Everything in Basic", included: true },
      { label: "Featured card with your ad, photo and tap-to-call", included: true },
      { label: "Your own profile page: services, towns served, photos", included: true },
      { label: "Links straight to your Google reviews and website", included: true },
      { label: "Monthly report: views, calls, texts and website taps", included: true },
      { label: "Homeowners call you directly; we never sell or share leads", included: true },
      { label: "Month to month. No contract, no setup fee, cancel any time", included: true },
      { label: "Clearly labelled as Sponsored", included: true },
    ],
    isActive: true,
  },
  {
    // Dec 2026 (Matt): a third, top tier. Price and contents are a proposal
    // until Matt confirms them.
    id: "plan-spotlight",
    name: "Spotlight",
    slug: "spotlight",
    priceCents: 34900,
    billingInterval: "month",
    priceQualifier: "one per trade, per town",
    summary:
      "The top spot for your trade in your town. Only one business per trade, per town, can hold it.",
    features: [
      { label: "Everything in Featured", included: true },
      { label: "The #1 spot for your trade in your town", included: true },
      { label: "Only one Spotlight per trade, per town", included: true },
      { label: "Video ad on your card", included: true },
      { label: "Shown on the metro home page", included: true },
      { label: "Live stats dashboard, updated daily", included: true },
      { label: "Month to month. No contract, cancel any time", included: true },
    ],
    isActive: true,
  },
] as const;

export function getActivePlans(): readonly Plan[] {
  return plans.filter((plan) => plan.isActive);
}

export function getPlanBySlug(slug: string): Plan | undefined {
  return plans.find((plan) => plan.slug === slug && plan.isActive);
}

/**
 * What paid placement does and does not buy. Rendered verbatim on `/advertise`
 * and `/advertising-disclosure` so the two pages can never drift apart.
 */
export const advertisingLimits = [
  "Sponsored placement is advertising. It changes where a business appears on a category page in a metro it already serves, and nothing else.",
  "Paid placement never affects which providers receive a homeowner's service request. Matching is based on category, service area, availability and fairness.",
  "Every sponsored position is labelled “Sponsored” wherever it appears, and is kept in a separate region from organic results.",
  "Paying does not publish an unapproved provider. Admin approval is a separate requirement and cannot be bought.",
  "A sponsored position is not an endorsement, a recommendation, or a statement about the quality of the business's work.",
] as const;
