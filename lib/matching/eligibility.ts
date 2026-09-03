import "server-only";

import { createSupabaseAdminClient } from "@/lib/db/admin";

/**
 * Deterministic provider recommendations for a service request (spec §9.3).
 *
 * This produces a *suggestion list*, not an assignment. An administrator still
 * confirms every match, and the cap of three is enforced by the database
 * regardless of what this returns.
 *
 * Two rules shape the design:
 *
 *   1. **Eligibility is absolute.** A provider that is not approved, not
 *      published, does not offer the category, or does not serve the market is
 *      not in the list at all. There is no score high enough to get past that.
 *   2. **Payment is not an input.** A paid plan does not appear anywhere in
 *      this file. Sponsored placement changes where a business appears on a
 *      public page and nothing else.
 *
 * Ordering is fully deterministic — same request, same data, same list, for
 * every administrator — so a recommendation can be explained rather than
 * guessed at.
 */

export const MAX_ACTIVE_ASSIGNMENTS = 3;

/** Assignment states that still occupy one of the three slots. */
export const ACTIVE_LEAD_STATUSES = ["assigned", "viewed", "accepted", "contacted", "won"] as const;

export type EligibleProvider = {
  id: string;
  slug: string;
  publicName: string;
  yearsInBusiness: number;
  emergencyAvailable: boolean;
  /** Assignments currently occupying a slot, across all requests. */
  openLeadCount: number;
  /** Leads received in the last 30 days — the fairness signal. */
  recentLeadCount: number;
  /** Share of leads this provider has ever responded to, or null if none yet. */
  responseRate: number | null;
  /** Already assigned to this request. */
  alreadyAssigned: boolean;
  /** Human-readable reasons this provider is a match. */
  reasons: string[];
};

export type EligibilityResult = {
  eligible: EligibleProvider[];
  /** How many providers were excluded, and why — shown to the admin. */
  excluded: { reason: string; count: number }[];
};

export async function findEligibleProviders(params: {
  requestId: string;
  categoryId: string;
  /** The metro or city the job is in. Market membership is the area test now. */
  marketId: string;
  marketName: string;
  zipCode: string;
}): Promise<EligibilityResult> {
  const admin = createSupabaseAdminClient();

  // Approved, published, and offering this category.
  const { data: candidates } = await admin
    .from("providers")
    .select(
      `id, slug, public_name, years_in_business, emergency_available,
       application_status, publication_status, suspended_at,
       provider_services!inner(category_id),
       provider_markets(market_id)`,
    )
    .eq("provider_services.category_id", params.categoryId);

  const excluded: { reason: string; count: number }[] = [];
  let notApproved = 0;
  let notServingMarket = 0;
  let suspended = 0;

  const shortlist = (candidates ?? []).filter((provider) => {
    if (provider.suspended_at) {
      suspended += 1;
      return false;
    }
    if (provider.application_status !== "approved" || provider.publication_status !== "published") {
      notApproved += 1;
      return false;
    }
    const markets = (provider.provider_markets ?? []).map(
      (entry: { market_id: string }) => entry.market_id,
    );
    if (!markets.includes(params.marketId)) {
      notServingMarket += 1;
      return false;
    }
    return true;
  });

  if (notApproved) excluded.push({ reason: "Not approved or not published", count: notApproved });
  if (suspended) excluded.push({ reason: "Suspended", count: suspended });
  if (notServingMarket)
    excluded.push({ reason: `Does not serve ${params.marketName}`, count: notServingMarket });

  if (shortlist.length === 0) return { eligible: [], excluded };

  const ids = shortlist.map((provider) => provider.id as string);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString();

  const [{ data: assignments }, { data: onThisRequest }] = await Promise.all([
    admin
      .from("lead_assignments")
      .select("provider_id, status, assigned_at, responded_at")
      .in("provider_id", ids),
    admin.from("lead_assignments").select("provider_id").eq("request_id", params.requestId),
  ]);

  const assignedHere = new Set((onThisRequest ?? []).map((row) => row.provider_id as string));

  const stats = new Map<
    string,
    { open: number; recent: number; total: number; responded: number }
  >();
  for (const id of ids) stats.set(id, { open: 0, recent: 0, total: 0, responded: 0 });

  for (const row of assignments ?? []) {
    const stat = stats.get(row.provider_id as string);
    if (!stat) continue;
    stat.total += 1;
    if (row.responded_at) stat.responded += 1;
    if ((ACTIVE_LEAD_STATUSES as readonly string[]).includes(row.status as string)) stat.open += 1;
    if ((row.assigned_at as string) >= thirtyDaysAgo) stat.recent += 1;
  }

  const eligible: EligibleProvider[] = shortlist.map((provider) => {
    const id = provider.id as string;
    const stat = stats.get(id)!;
    const reasons = ["Offers this category", `Serves ${params.marketName}`];
    if (provider.emergency_available) reasons.push("Available after hours");
    if (stat.recent === 0) reasons.push("No leads in the last 30 days");

    return {
      id,
      slug: provider.slug as string,
      publicName: provider.public_name as string,
      yearsInBusiness: (provider.years_in_business as number | null) ?? 0,
      emergencyAvailable: Boolean(provider.emergency_available),
      openLeadCount: stat.open,
      recentLeadCount: stat.recent,
      responseRate: stat.total > 0 ? stat.responded / stat.total : null,
      alreadyAssigned: assignedHere.has(id),
      reasons,
    };
  });

  /**
   * Fair rotation first, then responsiveness, then experience.
   *
   * Leading with recent lead count is what stops the same two businesses
   * absorbing every request: a provider who has had none lately sorts above one
   * who has had several, regardless of anything else. Every tiebreak below it
   * is deterministic, ending on slug so the order never wobbles.
   */
  eligible.sort((a, b) => {
    if (a.alreadyAssigned !== b.alreadyAssigned) return a.alreadyAssigned ? 1 : -1;
    if (a.recentLeadCount !== b.recentLeadCount) return a.recentLeadCount - b.recentLeadCount;
    if (a.openLeadCount !== b.openLeadCount) return a.openLeadCount - b.openLeadCount;

    // A provider with no history yet is neither rewarded nor punished: they sort
    // as if average, so a single early non-response cannot bury a new business.
    const aRate = a.responseRate ?? 0.5;
    const bRate = b.responseRate ?? 0.5;
    if (aRate !== bRate) return bRate - aRate;

    if (a.yearsInBusiness !== b.yearsInBusiness) return b.yearsInBusiness - a.yearsInBusiness;
    return a.slug.localeCompare(b.slug);
  });

  return { eligible, excluded };
}

/** How many providers currently occupy a slot on this request. */
export async function countActiveAssignments(requestId: string): Promise<number> {
  const admin = createSupabaseAdminClient();
  const { count } = await admin
    .from("lead_assignments")
    .select("id", { count: "exact", head: true })
    .eq("request_id", requestId)
    .in("status", ACTIVE_LEAD_STATUSES);
  return count ?? 0;
}
