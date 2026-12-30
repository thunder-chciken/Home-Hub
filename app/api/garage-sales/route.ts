import type { NextRequest } from "next/server";

import { listGarageSales } from "@/lib/data/garage-sales";
import { features } from "@/lib/env/server";

/**
 * Upcoming garage sales for a static town page.
 *
 *   GET /api/garage-sales?town=broken-arrow
 *   200 [{ slug, title, neighborhood, startAt, endAt, items, photo, photoCount, isDemo }]
 *
 * Only what the public sale page already shows: never the street address.
 * Photos are short-lived signed URLs (an hour), so the cache stays well under that.
 */

export const dynamic = "force-dynamic";

/** ZIP codes that belong to each town page. */
const TOWN_ZIPS: Record<string, readonly string[]> = {
  "broken-arrow": ["74011", "74012", "74014"],
};

export async function GET(request: NextRequest) {
  const zips = TOWN_ZIPS[request.nextUrl.searchParams.get("town") ?? ""];
  if (!zips) return Response.json({ error: "town" }, { status: 400 });
  if (!features.database) return Response.json([]);

  const sales = (await listGarageSales()).filter((sale) => zips.includes(sale.zipCode));

  const body = sales.slice(0, 12).map((sale) => ({
    slug: sale.slug,
    title: sale.title,
    neighborhood: sale.neighborhood,
    startAt: sale.startAt,
    endAt: sale.endAt,
    items: sale.itemCategories.slice(0, 4),
    photo: sale.photos?.[0] ?? "",
    photoCount: sale.photos?.length ?? 0,
    isDemo: sale.isDemo,
  }));

  return Response.json(body, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
  });
}
