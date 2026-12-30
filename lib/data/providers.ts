import "server-only";

import { cache } from "react";

import { createSupabasePublicClient } from "@/lib/db/public";
import { features } from "@/lib/env/server";
import type { CredentialSummary, MarketRef, ProviderSummary } from "@/lib/types";

import { providerPhotos } from "./provider-photos";

/**
 * Provider directory reads.
 *
 * These read `public_provider_directory` — a view that contains no private
 * column at all, so a stray `select *` has nothing to leak. The base
 * `providers` table has no anonymous policy; see `docs/PRIVACY_MODEL.md`.
 *
 * There are deliberately no in-repo fixtures here any more. Demo content lives
 * in the database, written by `npm run db:seed:demo` and labelled `is_demo`.
 * Two copies of the same records was a bug waiting to happen.
 *
 * With no database configured, every accessor returns empty. The public pages
 * already render honest empty states, which is the right answer for "we cannot
 * reach the directory" — better than inventing businesses that do not exist.
 */

/** Hard cap on sponsored slots per category (spec §9.5). */
export const MAX_SPONSORED_SLOTS_PER_CATEGORY = 5;

type DirectoryRow = {
  id: string;
  slug: string;
  public_name: string;
  tagline: string;
  description: string;
  public_phone: string | null;
  website_url: string | null;
  years_in_business: number;
  emergency_available: boolean;
  financing_available: boolean;
  is_demo: boolean;
  category_slugs: string[] | null;
  markets: MarketRef[] | null;
  service_area_zips: string[] | null;
  credentials: { type: string; label: string; reviewedThrough: string | null }[] | null;
  rating_average: number | string | null;
  rating_count: number | null;
};

function toProvider(row: DirectoryRow): ProviderSummary {
  const count = row.rating_count ?? 0;
  const average = row.rating_average === null ? null : Number(row.rating_average);

  return {
    id: row.id,
    slug: row.slug,
    publicName: row.public_name,
    tagline: row.tagline,
    description: row.description,
    categorySlugs: row.category_slugs ?? [],
    markets: row.markets ?? [],
    serviceAreaZips: row.service_area_zips ?? [],
    yearsInBusiness: row.years_in_business,
    emergencyAvailable: row.emergency_available,
    financingAvailable: row.financing_available,
    publicPhone: row.public_phone,
    websiteUrl: row.website_url,
    credentials: (row.credentials ?? []).map((credential): CredentialSummary => ({
      type: credential.type as CredentialSummary["type"],
      label: credential.label,
      reviewedThrough: credential.reviewedThrough,
    })),
    // Null unless real published reviews exist. We never invent a score.
    rating: average !== null && count > 0 ? { average, count } : null,
    isDemo: row.is_demo,
    photo: providerPhotos[row.slug] ?? null,
  };
}

/** One round trip per render pass, however many components ask. */
const loadDirectory = cache(async (): Promise<ProviderSummary[]> => {
  if (!features.database) return [];

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.from("public_provider_directory").select("*");

  if (error) {
    // A directory that cannot be read renders as empty rather than as a crash.
    console.error("Failed to load provider directory", { message: error.message });
    return [];
  }

  return (data as DirectoryRow[]).map(toProvider);
});

/**
 * Deterministic, fair default ordering: longest established first, then
 * alphabetical. Paid placement plays no part in it (spec §15).
 */
function organicOrder(a: ProviderSummary, b: ProviderSummary): number {
  return b.yearsInBusiness - a.yearsInBusiness || a.publicName.localeCompare(b.publicName);
}

export type ProviderFilters = {
  categorySlug?: string;
  /** Market slug — the area filter now that coverage spans two states. */
  marketSlug?: string;
  emergencyOnly?: boolean;
  financingOnly?: boolean;
};

export async function listProviders(filters: ProviderFilters = {}): Promise<ProviderSummary[]> {
  const providers = await loadDirectory();

  return providers
    .filter((provider) => {
      if (filters.categorySlug && !provider.categorySlugs.includes(filters.categorySlug)) {
        return false;
      }
      if (
        filters.marketSlug &&
        !provider.markets.some((market) => market.slug === filters.marketSlug)
      ) {
        return false;
      }
      if (filters.emergencyOnly && !provider.emergencyAvailable) return false;
      if (filters.financingOnly && !provider.financingAvailable) return false;
      return true;
    })
    .toSorted(organicOrder);
}

export async function getProviderBySlug(slug: string): Promise<ProviderSummary | undefined> {
  const providers = await loadDirectory();
  return providers.find((provider) => provider.slug === slug);
}

/**
 * Sponsored providers for a category, in paid display order.
 *
 * Never more than {@link MAX_SPONSORED_SLOTS_PER_CATEGORY} — the database
 * enforces that too, via a trigger and a partial unique index. Callers must
 * render these in a separately labelled region (spec §15).
 */
export async function listSponsoredProviders(categorySlug: string): Promise<ProviderSummary[]> {
  if (!features.database) return [];

  const supabase = createSupabasePublicClient();

  const { data: category } = await supabase
    .from("service_categories")
    .select("id")
    .eq("slug", categorySlug)
    .maybeSingle();

  if (!category) return [];

  const { data: placements, error } = await supabase
    .from("public_sponsored_placements")
    .select("provider_id, display_order")
    .eq("category_id", category.id)
    .order("display_order")
    .limit(MAX_SPONSORED_SLOTS_PER_CATEGORY);

  if (error || !placements?.length) return [];

  const providers = await loadDirectory();
  const byId = new Map(providers.map((provider) => [provider.id, provider]));

  return placements
    .map((placement) => byId.get(placement.provider_id as string))
    .filter((provider): provider is ProviderSummary => provider !== undefined);
}

/** Sponsored providers to feature on the homepage, across all categories. */
export async function listFeaturedProviders(limit = 3): Promise<ProviderSummary[]> {
  if (!features.database) return [];

  const supabase = createSupabasePublicClient();
  const { data: placements, error } = await supabase
    .from("public_sponsored_placements")
    .select("provider_id, display_order")
    .order("display_order")
    .limit(limit * 2);

  if (error || !placements?.length) return [];

  const providers = await loadDirectory();
  const byId = new Map(providers.map((provider) => [provider.id, provider]));

  const seen = new Set<string>();
  const featured: ProviderSummary[] = [];

  for (const placement of placements) {
    const provider = byId.get(placement.provider_id as string);
    if (!provider || seen.has(provider.slug)) continue;
    seen.add(provider.slug);
    featured.push(provider);
    if (featured.length === limit) break;
  }

  return featured;
}

/** Every published provider slug. Used to prerender profile pages. */
export async function listProviderSlugs(): Promise<string[]> {
  const providers = await loadDirectory();
  return providers.map((provider) => provider.slug);
}

/**
 * Slugs the sitemap may advertise.
 *
 * Demo records are excluded: their pages are served `noindex`, and a sitemap
 * that lists a noindex URL tells search engines two contradictory things.
 */
export async function listIndexableProviderSlugs(): Promise<string[]> {
  const providers = await loadDirectory();
  return providers.filter((provider) => !provider.isDemo).map((provider) => provider.slug);
}
