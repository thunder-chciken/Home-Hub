import { clientEnv } from "@/lib/env/client";
import type { ProviderSummary, SponsoredPlacement } from "@/lib/types";

/**
 * Provider directory data.
 *
 * Milestone 1 reads from the fictional fixtures below. Milestone 2 replaces the
 * fixture source with database queries — the exported accessor signatures are
 * already async so that swap does not ripple through the UI.
 *
 * Fixture rules (spec §21):
 *   - Every name is unmistakably fictional and says so.
 *   - Phone numbers use the 555-01xx block reserved for fiction.
 *   - Domains use `example.com`, which is reserved and cannot be registered.
 *   - Ratings are `null`. We never invent reviews to make the site look busy.
 *   - Credential labels state exactly what was reviewed, never "verified".
 */
const demoProviders: readonly ProviderSummary[] = [
  {
    id: "demo-provider-1",
    slug: "demo-provider-north-plano-mechanical",
    publicName: "Demo Provider — Not a Real Business (Mechanical)",
    tagline: "Placeholder listing used to develop the air conditioning category.",
    description:
      "This is seeded demo content, not a real company. It exists so the directory, category pages and profile layout can be built and reviewed before real providers apply. Nothing here describes an actual business, and no work can be requested from this listing.",
    categorySlugs: ["air-conditioning-heating", "electrical"],
    serviceAreaZips: ["75023", "75024", "75025", "75074", "75075", "75093", "75094"],
    neighborhoods: ["West Plano", "Legacy West", "Willow Bend"],
    yearsInBusiness: 12,
    emergencyAvailable: true,
    financingAvailable: true,
    publicPhone: "(972) 555-0142",
    websiteUrl: "https://example.com",
    credentials: [
      {
        type: "insurance",
        label: "Insurance document reviewed through June 2027",
        reviewedThrough: "2027-06-30",
      },
      {
        type: "license",
        label: "Licence number on file and reviewed",
        reviewedThrough: null,
      },
    ],
    rating: null,
    isDemo: true,
  },
  {
    id: "demo-provider-2",
    slug: "demo-provider-east-plano-exteriors",
    publicName: "Demo Provider — Not a Real Business (Exteriors)",
    tagline: "Placeholder listing used to develop the roofing and painting categories.",
    description:
      "This is seeded demo content, not a real company. It is here to exercise multi-category listings, service-area filtering and the credential display rules. It represents no actual business.",
    categorySlugs: ["roofing", "painting", "handyman-remodeling"],
    serviceAreaZips: ["75023", "75074", "75075", "75094"],
    neighborhoods: ["East Plano", "Downtown Plano", "Los Rios"],
    yearsInBusiness: 6,
    emergencyAvailable: false,
    financingAvailable: false,
    publicPhone: "(972) 555-0177",
    websiteUrl: null,
    credentials: [
      {
        type: "insurance",
        label: "Insurance document reviewed through January 2027",
        reviewedThrough: "2027-01-31",
      },
    ],
    rating: null,
    isDemo: true,
  },
  {
    id: "demo-provider-3",
    slug: "demo-provider-plano-grounds",
    publicName: "Demo Provider — Not a Real Business (Grounds)",
    tagline: "Placeholder listing used to develop the lawn care category.",
    description:
      "This is seeded demo content, not a real company. It exercises the free-listing presentation: a single category, no credentials on file, and no paid placement. It represents no actual business.",
    categorySlugs: ["lawn-care-landscaping"],
    serviceAreaZips: ["75024", "75025", "75093"],
    neighborhoods: ["Deerfield", "Prestonwood"],
    yearsInBusiness: 3,
    emergencyAvailable: false,
    financingAvailable: false,
    publicPhone: null,
    websiteUrl: null,
    credentials: [],
    rating: null,
    isDemo: true,
  },
] as const;

/**
 * One demo sponsored placement (spec §21). Sponsorship is presentation only —
 * it never affects which providers receive a homeowner's request.
 */
const demoPlacements: readonly SponsoredPlacement[] = [
  {
    id: "demo-placement-1",
    providerSlug: "demo-provider-north-plano-mechanical",
    categorySlug: "air-conditioning-heating",
    displayOrder: 1,
    isDemo: true,
  },
] as const;

/** Hard cap on sponsored slots per category, enforced everywhere (spec §9.5). */
export const MAX_SPONSORED_SLOTS_PER_CATEGORY = 5;

function published(): readonly ProviderSummary[] {
  // Outside demo mode there are no real approved providers yet, so the public
  // directory is genuinely empty rather than padded with placeholders.
  return clientEnv.NEXT_PUBLIC_DEMO_MODE ? demoProviders : [];
}

/**
 * Deterministic, fair default ordering for the organic directory: longest
 * established first, then alphabetical. Paid placement plays no part in this.
 */
function organicOrder(a: ProviderSummary, b: ProviderSummary): number {
  return b.yearsInBusiness - a.yearsInBusiness || a.publicName.localeCompare(b.publicName);
}

export type ProviderFilters = {
  categorySlug?: string;
  zip?: string;
  neighborhood?: string;
  emergencyOnly?: boolean;
  financingOnly?: boolean;
};

export async function listProviders(filters: ProviderFilters = {}): Promise<ProviderSummary[]> {
  return published()
    .filter((provider) => {
      if (filters.categorySlug && !provider.categorySlugs.includes(filters.categorySlug)) {
        return false;
      }
      if (filters.zip && !provider.serviceAreaZips.includes(filters.zip)) return false;
      if (filters.neighborhood && !provider.neighborhoods.includes(filters.neighborhood)) {
        return false;
      }
      if (filters.emergencyOnly && !provider.emergencyAvailable) return false;
      if (filters.financingOnly && !provider.financingAvailable) return false;
      return true;
    })
    .toSorted(organicOrder);
}

export async function getProviderBySlug(slug: string): Promise<ProviderSummary | undefined> {
  return published().find((provider) => provider.slug === slug);
}

/**
 * Sponsored providers for a category, in paid display order.
 *
 * Never more than {@link MAX_SPONSORED_SLOTS_PER_CATEGORY}. Callers must render
 * these in a separately labelled region — sponsored results are never mixed
 * into organic results (spec §15).
 */
export async function listSponsoredProviders(categorySlug: string): Promise<ProviderSummary[]> {
  if (!clientEnv.NEXT_PUBLIC_DEMO_MODE) return [];

  const providersBySlug = new Map(demoProviders.map((provider) => [provider.slug, provider]));

  return demoPlacements
    .filter((placement) => placement.categorySlug === categorySlug)
    .toSorted((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, MAX_SPONSORED_SLOTS_PER_CATEGORY)
    .map((placement) => providersBySlug.get(placement.providerSlug))
    .filter((provider): provider is ProviderSummary => provider !== undefined);
}

/** Sponsored providers to feature on the homepage, across all categories. */
export async function listFeaturedProviders(limit = 3): Promise<ProviderSummary[]> {
  if (!clientEnv.NEXT_PUBLIC_DEMO_MODE) return [];

  const providersBySlug = new Map(demoProviders.map((provider) => [provider.slug, provider]));

  return demoPlacements
    .toSorted((a, b) => a.displayOrder - b.displayOrder)
    .map((placement) => providersBySlug.get(placement.providerSlug))
    .filter((provider): provider is ProviderSummary => provider !== undefined)
    .slice(0, limit);
}

/** Every published provider slug. Used to prerender profile pages. */
export async function listProviderSlugs(): Promise<string[]> {
  return published().map((provider) => provider.slug);
}

/**
 * Slugs the sitemap may advertise.
 *
 * Demo fixtures are excluded: their pages are served with `noindex`, and a
 * sitemap that lists a noindex URL is telling search engines two contradictory
 * things. The page still exists and is reachable — it is just not advertised.
 */
export async function listIndexableProviderSlugs(): Promise<string[]> {
  return published()
    .filter((provider) => !provider.isDemo)
    .map((provider) => provider.slug);
}
