import "server-only";

import { requireRole } from "@/lib/auth/session";
import { siteConfig } from "@/lib/config/site";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { features } from "@/lib/env/server";
import { AD_EVENTS, CONTACT_EVENTS, type AdEvent } from "@/lib/validation/ad-event";

/**
 * The monthly advertiser report: one row per business + town.
 *
 * `advertiser_events` has no RLS policies, so only the service-role client can
 * read it. That is safe here only because `requireRole(["admin"])` runs first
 * and refuses everyone else — the page checks too, this is belt and braces.
 */

export type AdvertiserReportRow = {
  business: string;
  town: string;
  counts: Record<AdEvent, number>;
  /** call + text + website */
  contacts: number;
};

export type AdvertiserReport =
  | { status: "ok"; rows: AdvertiserReportRow[] }
  | { status: "not_configured" }
  | { status: "error" };

type CountRow = { business: string; town: string; event: string; events: number | string };

function emptyCounts(): Record<AdEvent, number> {
  return Object.fromEntries(AD_EVENTS.map((event) => [event, 0])) as Record<AdEvent, number>;
}

/** Pivot `(business, town, event, events)` rows into one row per business + town. */
export function pivotCounts(rows: readonly CountRow[]): AdvertiserReportRow[] {
  const byKey = new Map<string, AdvertiserReportRow>();

  for (const row of rows) {
    if (!(AD_EVENTS as readonly string[]).includes(row.event)) continue;
    const key = `${row.business}\u0000${row.town}`;
    let entry = byKey.get(key);
    if (!entry) {
      entry = { business: row.business, town: row.town, counts: emptyCounts(), contacts: 0 };
      byKey.set(key, entry);
    }
    entry.counts[row.event as AdEvent] += Number(row.events) || 0;
  }

  const result = [...byKey.values()];
  for (const entry of result) {
    entry.contacts = CONTACT_EVENTS.reduce((sum, event) => sum + entry.counts[event], 0);
  }

  return result.sort(
    (a, b) => a.business.localeCompare(b.business) || a.town.localeCompare(b.town),
  );
}

/** `month` is `YYYY-MM`, already validated by `resolveReportMonth`. */
export async function getAdvertiserReport(month: string): Promise<AdvertiserReport> {
  await requireRole(["admin"], "/dashboard/admin/advertisers");

  if (!features.databaseAdmin) return { status: "not_configured" };

  try {
    const { data, error } = await createSupabaseAdminClient().rpc("advertiser_event_counts", {
      report_month: `${month}-01`,
      report_time_zone: siteConfig.coverage.timeZone,
    });

    if (error) {
      console.error("Advertiser report query failed", { message: error.message });
      return { status: "error" };
    }

    return { status: "ok", rows: pivotCounts((data ?? []) as CountRow[]) };
  } catch (cause) {
    console.error("Advertiser report query threw", {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return { status: "error" };
  }
}
