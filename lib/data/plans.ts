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
    name: "Free Listing",
    slug: "free",
    priceCents: 0,
    billingInterval: "month",
    priceQualifier: null,
    summary: "Be findable in the directory at no cost.",
    features: [
      { label: "Basic company information", included: true },
      { label: "One service category", included: true },
      { label: "Limited photo gallery", included: true },
      { label: "Standard directory placement", included: true },
      { label: "Multiple service categories", included: false },
      { label: "Lead notifications", included: false },
      { label: "Reviews on your profile", included: false },
      { label: "Performance analytics", included: false },
    ],
    isActive: true,
  },
  {
    id: "plan-professional",
    name: "Professional Listing",
    slug: "professional",
    priceCents: 7900,
    billingInterval: "month",
    priceQualifier: null,
    summary: "A fuller profile, lead notifications and basic performance data.",
    features: [
      { label: "Everything in Free Listing", included: true },
      { label: "Multiple service categories", included: true },
      { label: "Enhanced profile and larger gallery", included: true },
      { label: "Lead notifications", included: true },
      { label: "Reviews on your profile", included: true },
      { label: "Basic analytics", included: true },
      { label: "Sponsored category placement", included: false },
    ],
    isActive: true,
  },
  {
    id: "plan-featured",
    name: "Featured Sponsor",
    slug: "featured",
    priceCents: 19900,
    billingInterval: "month",
    priceQualifier: "per category, per metro",
    summary: "One clearly labelled sponsored position on a category page.",
    features: [
      { label: "Everything in Professional Listing", included: true },
      { label: "One sponsored position on a category page", included: true },
      { label: "Subject to availability — five slots per category, per metro", included: true },
      { label: "Placement performance report", included: true },
      { label: "Clearly labelled as Sponsored", included: true },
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
