/**
 * Public-facing domain types.
 *
 * These describe only what may be shown to a visitor. Private fields — exact
 * addresses, homeowner contact details, credential documents — are modelled
 * separately in the database layer and must never be widened into these types.
 */

/** A market as it appears on a public card: enough to name and link it. */
export type MarketRef = {
  slug: string;
  name: string;
  stateCode: string;
};

export type ServiceCategory = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  /** Longer, regional copy for the category landing page. */
  longDescription: string;
  iconKey: string;
  displayOrder: number;
  isActive: boolean;
  seoTitle: string;
  seoDescription: string;
  /** Questions worth answering on the category page. Not medical/legal advice. */
  faqs: readonly { question: string; answer: string }[];
};

/**
 * A credential the admin team has actually looked at.
 *
 * `label` must state exactly what was reviewed and through when — for example
 * "Insurance document reviewed through June 2027". There is deliberately no
 * blanket "verified provider" concept anywhere in this codebase (spec §9.2).
 */
export type CredentialSummary = {
  type: "license" | "insurance" | "certification" | "bond";
  label: string;
  reviewedThrough: string | null;
};

export type ProviderSummary = {
  id: string;
  slug: string;
  /** Public trading name. The legal name is never shown publicly. */
  publicName: string;
  tagline: string;
  description: string;
  categorySlugs: readonly string[];
  /** The metros and cities the business says it serves — the matching unit. */
  markets: readonly MarketRef[];
  /** Optional ZIP detail a business may publish. Display only, not matching. */
  serviceAreaZips: readonly string[];
  yearsInBusiness: number;
  emergencyAvailable: boolean;
  financingAvailable: boolean;
  publicPhone: string | null;
  websiteUrl: string | null;
  credentials: readonly CredentialSummary[];
  /** Set only when a real, completed-workflow review exists. */
  rating: { average: number; count: number } | null;
  /** True for seeded fixtures. Demo records are always labelled in the UI. */
  isDemo: boolean;
  /** Cover photo for the directory card, when the business has one. */
  photo: string | null;
};

export type GarageSaleSummary = {
  id: string;
  slug: string;
  title: string;
  description: string;
  neighborhood: string;
  zipCode: string;
  marketSlug: string;
  marketName: string;
  stateCode: string;
  /**
   * Approximate location only. Exact coordinates and the street address are
   * stored privately and released at `addressRevealAt` (spec §9.4).
   */
  approximateArea: string;
  addressRevealAt: string;
  startAt: string;
  endAt: string;
  rainDate: string | null;
  itemCategories: readonly string[];
  paymentMethods: readonly string[];
  accessNotes: string | null;
  isDemo: boolean;
  /** Signed URLs of approved photos, cover first. */
  photos?: readonly string[];
};

/**
 * A paid category placement. Presentation only: sponsorship never affects
 * which providers receive a homeowner's request (spec §9.3).
 */
export type SponsoredPlacement = {
  id: string;
  providerSlug: string;
  categorySlug: string;
  displayOrder: number;
  isDemo: boolean;
};

export type PlanFeature = { label: string; included: boolean };

export type Plan = {
  id: string;
  name: string;
  slug: string;
  /** Money is always integer cents. */
  priceCents: number;
  billingInterval: "month" | "year";
  /** e.g. "per category" — shown next to the price, never buried. */
  priceQualifier: string | null;
  summary: string;
  features: readonly PlanFeature[];
  isActive: boolean;
};
