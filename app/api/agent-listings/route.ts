import type { NextRequest } from "next/server";

import { visibility } from "@/lib/agent-proto/rules";
import type { Listing } from "@/lib/agent-proto/types";
import { createSupabasePublicClient } from "@/lib/db/public";
import { features } from "@/lib/env/server";

/**
 * Agent listings for a static town page.
 *
 *   GET /api/agent-listings?town=broken-arrow
 *   200 [{ id, price, beds, baths, sqft, address, status, openHouse, photo, photoCount,
 *          listedBy, createdAt }]
 *
 * The town pages are plain HTML in /public, so they fetch this and drop the
 * homes into their grid. Reads go through the publishable key: row-level
 * security only lets out approved listings, and the 14-day "still for sale"
 * and 30-day sold rules, and the six-month limit, are applied here (lib/agent-proto/rules.ts), so a
 * stale listing never reaches a page.
 */

export const dynamic = "force-dynamic";

const BUCKET = "agent-media";
const DAY = 86_400_000;

type Row = {
  id: string;
  unparsed_address: string;
  town: string;
  list_price_cents: number;
  bedrooms_total: number;
  bathrooms_total_integer: number;
  living_area: number;
  standard_status: Listing["StandardStatus"];
  status_change_timestamp: string;
  open_house_date: string | null;
  open_house_end: string | null;
  review: Listing["review"];
  confirmed_at: string;
  created_at: string;
  expires_at: string;
  photos: { storage_path: string; position: number }[];
  agent: { full_name: string; brokerage: string } | null;
};

function json(body: unknown, status = 200, maxAge = 60) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=300` },
  });
}

export async function GET(request: NextRequest) {
  const town = request.nextUrl.searchParams.get("town") ?? "";
  if (!/^[a-z0-9-]{2,60}$/.test(town)) return json({ error: "town" }, 400, 0);
  if (!features.database) return json([]);

  const db = createSupabasePublicClient();
  const { data, error } = await db
    .from("agent_listings")
    .select(
      "id, unparsed_address, town, list_price_cents, bedrooms_total, bathrooms_total_integer, living_area, standard_status, status_change_timestamp, open_house_date, open_house_end, review, confirmed_at, created_at, expires_at, photos:agent_listing_photos(storage_path, position), agent:agents(full_name, brokerage)",
    )
    .eq("town", town)
    .eq("review", "approved")
    .order("created_at", { ascending: false })
    .limit(60);

  if (error) return json([], 200, 10);

  const now = Date.now();
  const out = (data as unknown as Row[])
    .filter(
      (r) =>
        visibility({
          review: r.review,
          StandardStatus: r.standard_status,
          StatusChangeTimestamp: r.status_change_timestamp,
          confirmedAt: r.confirmed_at,
          expiresAt: r.expires_at,
        } as Listing).shown,
    )
    .map((r) => {
      const cover = [...r.photos].sort((a, b) => a.position - b.position)[0];
      const openEnds = r.open_house_date
        ? Date.parse(`${r.open_house_date}T${(r.open_house_end || "23:59").slice(0, 5)}:00-06:00`)
        : NaN;
      return {
        id: r.id,
        price: Math.round(Number(r.list_price_cents) / 100),
        beds: r.bedrooms_total,
        baths: r.bathrooms_total_integer,
        sqft: r.living_area,
        address: r.unparsed_address,
        status: r.standard_status,
        openHouse: openEnds > now && openEnds - now < 7 * DAY,
        photo: cover ? db.storage.from(BUCKET).getPublicUrl(cover.storage_path).data.publicUrl : "",
        photoCount: r.photos.length,
        listedBy: r.agent ? `Listed by ${r.agent.full_name}, ${r.agent.brokerage}` : "",
        createdAt: r.created_at,
      };
    });

  return json(out);
}
