import { NextResponse, type NextRequest } from "next/server";

import { lookupZip, mainTowns, searchTowns, type Town } from "@/lib/data/towns";

/**
 * Autocomplete for the home-page search: GET /api/towns?q=bro or ?q=74012.
 * A town name returns matching towns; a full ZIP returns the towns it covers.
 */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  const digits = q.replace(/\D/g, "");

  let towns: Town[] = [];
  let zip: string | null = null;
  if (/^\d+$/.test(q)) {
    if (digits.length >= 5) {
      zip = digits.slice(0, 5);
      const lookup = await lookupZip(zip);
      towns = lookup ? mainTowns(lookup) : [];
    }
  } else {
    towns = await searchTowns(q, 6);
  }

  return NextResponse.json(
    {
      zip,
      towns: towns.map((t) => ({
        name: t.name,
        slug: t.slug,
        status: t.status,
        metro: t.marketIsCatchAll ? null : t.marketName,
      })),
    },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}
