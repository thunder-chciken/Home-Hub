import { NextResponse, type NextRequest } from "next/server";

import { LISTING_NOTICE_DAYS } from "@/lib/agent-proto/types";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { sendEmail } from "@/lib/email/send";
import { listingExpiringEmail } from "@/lib/email/templates";
import { features, serverEnv } from "@/lib/env/server";
import { DELETE_SALE_AFTER_DAYS } from "@/lib/validation/garage-sale";
import { formatInMarketTimezone } from "@/lib/utils";

/**
 * Daily clean-up (Vercel Cron, see vercel.json).
 *
 *   1. Garage sales: the public view hides a sale the moment it ends. Seven
 *      days after its last day, the record and its photos are deleted.
 *   2. Agent listings: 14 days before a listing's 180 days are up, the agent
 *      gets one email (expiry_notice_at makes it one). "Keep it up 6 more
 *      months" in the dashboard resets the clock and the notice.
 *   3. Agent listings past their date are deleted, photos and all.
 *
 * Idempotent: running it twice deletes nothing extra and sends no second email.
 */

export const dynamic = "force-dynamic";

const DAY = 86_400_000;

function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided || provided.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < provided.length; i += 1) {
    mismatch |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

function authorize(request: NextRequest): boolean {
  // No secret configured: refuse everything rather than run unauthenticated.
  const secret = serverEnv.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;
  return secretMatches(bearer, secret);
}

type ListingRow = {
  id: string;
  unparsed_address: string;
  expires_at: string;
  agent_id: string;
  agent: { full_name: string; email: string } | null;
};

export async function POST(request: NextRequest) {
  if (!authorize(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!features.databaseAdmin) {
    return NextResponse.json({ error: "database not configured" }, { status: 503 });
  }

  const admin = createSupabaseAdminClient();
  const now = Date.now();
  const report = { salesDeleted: 0, noticesSent: 0, listingsDeleted: 0, errors: [] as string[] };

  // 1. Garage sales that ended more than a week ago.
  const saleCutoff = new Date(now - DELETE_SALE_AFTER_DAYS * DAY).toISOString();
  const sales = await admin
    .from("garage_sales")
    .select("id, media:garage_sale_media(storage_path)")
    .lt("end_at", saleCutoff)
    // The two seed fixtures (scripts/db-seed.mts) are past sales on purpose:
    // the integration tests use them to check that ended sales stay hidden.
    .not("slug", "like", "demo-listing-%");
  if (sales.error) {
    report.errors.push(`sales: ${sales.error.message}`);
  } else if (sales.data.length) {
    const rows = sales.data as { id: string; media: { storage_path: string }[] }[];
    const paths = rows.flatMap((r) => r.media.map((m) => m.storage_path));
    if (paths.length) await admin.storage.from("garage-sale-media").remove(paths);
    const del = await admin
      .from("garage_sales")
      .delete()
      .in(
        "id",
        rows.map((r) => r.id),
      );
    if (del.error) report.errors.push(`sales delete: ${del.error.message}`);
    else report.salesDeleted = rows.length;
  }

  // 2. Listings coming down within 14 days that haven't been warned yet.
  const noticeBy = new Date(now + LISTING_NOTICE_DAYS * DAY).toISOString();
  const due = await admin
    .from("agent_listings")
    .select("id, unparsed_address, expires_at, agent_id, agent:agents(full_name, email)")
    .is("expiry_notice_at", null)
    .gt("expires_at", new Date(now).toISOString())
    .lte("expires_at", noticeBy)
    .neq("standard_status", "Closed");
  if (due.error) {
    report.errors.push(`notices: ${due.error.message}`);
  } else {
    for (const row of due.data as unknown as ListingRow[]) {
      if (row.agent?.email) {
        await sendEmail(
          listingExpiringEmail({
            to: row.agent.email,
            agentName: row.agent.full_name.split(" ")[0] || row.agent.full_name,
            address: row.unparsed_address,
            endsOn: formatInMarketTimezone(row.expires_at, {
              weekday: "long",
              month: "long",
              day: "numeric",
            }),
            daysLeft: Math.max(1, Math.ceil((Date.parse(row.expires_at) - now) / DAY)),
            userId: row.agent_id,
          }),
        );
      }
      const stamp = await admin
        .from("agent_listings")
        .update({ expiry_notice_at: new Date().toISOString() })
        .eq("id", row.id);
      if (stamp.error) report.errors.push(`notice stamp: ${stamp.error.message}`);
      else report.noticesSent += 1;
    }
  }

  // 3. Listings whose six months are up.
  const expired = await admin
    .from("agent_listings")
    .select("id, photos:agent_listing_photos(storage_path)")
    .lte("expires_at", new Date(now).toISOString());
  if (expired.error) {
    report.errors.push(`listings: ${expired.error.message}`);
  } else if (expired.data.length) {
    const rows = expired.data as { id: string; photos: { storage_path: string }[] }[];
    const paths = rows.flatMap((r) => r.photos.map((p) => p.storage_path));
    if (paths.length) await admin.storage.from("agent-media").remove(paths);
    const del = await admin
      .from("agent_listings")
      .delete()
      .in(
        "id",
        rows.map((r) => r.id),
      );
    if (del.error) report.errors.push(`listings delete: ${del.error.message}`);
    else report.listingsDeleted = rows.length;
  }

  if (report.errors.length) console.error("Clean-up finished with errors", report.errors);
  return NextResponse.json(report, { status: report.errors.length ? 500 : 200 });
}

/** Vercel Cron sends GET; same check, same work. */
export async function GET(request: NextRequest) {
  return POST(request);
}
