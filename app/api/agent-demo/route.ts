import { NextResponse } from "next/server";

import { createSupabaseAdminClient } from "@/lib/db/admin";
import { features } from "@/lib/env/server";

/**
 * Data for the sample agent dashboards at /agents/demo: the five fictional
 * agents made by scripts/seed-demo-agents.mts, their listings and 90 days
 * of daily stats. Read-only, and limited to @demo.homehub.test accounts, so
 * no real agent's numbers can come out of here.
 */
export const dynamic = "force-dynamic";

const DEMO_EMAIL = "%@demo.homehub.test";

export async function GET() {
  if (!features.databaseAdmin) return NextResponse.json({ agents: [], listings: [], stats: [] });
  const db = createSupabaseAdminClient();

  const agents = await db.from("agents").select("*").ilike("email", DEMO_EMAIL).order("full_name");
  if (agents.error) return NextResponse.json({ error: "load failed" }, { status: 500 });
  const ids = agents.data.map((a: { id: string }) => a.id);
  if (ids.length === 0) return NextResponse.json({ agents: [], listings: [], stats: [] });

  const listings = await db
    .from("agent_listings")
    .select("*, photos:agent_listing_photos(id, storage_path, width, height, position)")
    .in("agent_id", ids)
    .order("created_at", { ascending: false });
  if (listings.error) return NextResponse.json({ error: "load failed" }, { status: 500 });

  const since = new Date(Date.now() - 91 * 86_400_000).toISOString().slice(0, 10);
  const stats = await db
    .from("agent_listing_daily")
    .select("listing_id, day, impressions, views, calls, texts, emails")
    .in(
      "listing_id",
      listings.data.map((l: { id: string }) => l.id),
    )
    .gte("day", since)
    .order("day");
  if (stats.error) return NextResponse.json({ error: "load failed" }, { status: 500 });

  return NextResponse.json(
    { agents: agents.data, listings: listings.data, stats: stats.data },
    { headers: { "Cache-Control": "no-store" } },
  );
}
