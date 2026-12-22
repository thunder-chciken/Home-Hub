import type { NextRequest } from "next/server";

import { createSupabasePublicClient } from "@/lib/db/public";
import { features } from "@/lib/env/server";
import { cities } from "@/lib/data/home-showcase";

/**
 * Approved home service businesses for a static town page.
 *
 *   GET /api/pro-businesses?town=broken-arrow
 *   200 [{ slug, name, trade, phone, website, googleUrl, description,
 *          services, towns, licensed, insured, adUrl, plan }]
 *
 * Reads go through the publishable key, so row-level security only lets out
 * approved businesses. Spotlight first, then Featured, then Basic.
 */

export const dynamic = "force-dynamic";

const BUCKET = "pro-media";
const RANK = { spotlight: 0, featured: 1, basic: 2 } as const;

type Row = {
  slug: string;
  name: string;
  trade: string;
  phone: string;
  website: string;
  google_url: string;
  description: string;
  services: string[];
  towns: string[];
  license_number: string;
  insured: boolean;
  ad_path: string | null;
  plan: keyof typeof RANK;
  created_at: string;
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
    .from("pro_businesses")
    .select(
      "slug, name, trade, phone, website, google_url, description, services, towns, license_number, insured, ad_path, plan, created_at",
    )
    .eq("review", "approved")
    .contains("towns", [town])
    .limit(200);
  if (error) return json({ error: "unavailable" }, 503, 0);

  const townName = (slug: string) => cities.find((c) => c.slug === slug)?.name ?? slug;
  const rows = (data as Row[]).sort(
    (a, b) => RANK[a.plan] - RANK[b.plan] || a.created_at.localeCompare(b.created_at),
  );

  return json(
    rows.map((r) => ({
      slug: r.slug,
      name: r.name,
      trade: r.trade,
      phone: r.phone,
      website: /^https?:\/\//.test(r.website) ? r.website : "",
      googleUrl: /^https:\/\//.test(r.google_url) ? r.google_url : "",
      description: r.description,
      services: r.services,
      towns: r.towns.map(townName),
      licensed: Boolean(r.license_number),
      insured: r.insured,
      adUrl: r.ad_path ? db.storage.from(BUCKET).getPublicUrl(r.ad_path).data.publicUrl : "",
      plan: r.plan,
    })),
  );
}
