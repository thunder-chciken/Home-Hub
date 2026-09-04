import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseAdminClient } from "@/lib/db/admin";
import { sendEmail } from "@/lib/email/send";
import { credentialExpiringEmail } from "@/lib/email/templates";
import { features, serverEnv } from "@/lib/env/server";
import { formatInMarketTimezone } from "@/lib/utils";

/**
 * Credential expiry: remind, then expire (spec §22).
 *
 * Two things happen here, in this order:
 *
 *   1. Anyone whose document expires within 45 days — or already has — gets an
 *      email, at most once every 30 days.
 *   2. Reviewed credentials whose date has passed are marked expired **and
 *      their public label is cleared**. That second part is the point. A
 *      sentence saying "reviewed through June 2027" must stop being displayed
 *      once June 2027 is behind us, or the site is making a claim that is no
 *      longer true.
 *
 * Idempotent: running it twice sends one email and expires each credential
 * once. The `expiry_reminded_at` stamp is what makes that so.
 */

export const dynamic = "force-dynamic";

/**
 * Constant-time comparison of the shared secret.
 *
 * `===` on secrets leaks length and prefix through timing. The difference is
 * small over a network, but this costs nothing.
 */
function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided || provided.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < provided.length; i += 1) {
    mismatch |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

function authorize(request: NextRequest): boolean {
  const secret = serverEnv.CRON_SECRET;
  // With no secret configured the endpoint refuses everything rather than
  // running unauthenticated. An open cron endpoint is a way to send email on
  // somebody else's behalf.
  if (!secret) return false;

  const header = request.headers.get("authorization");
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;
  return secretMatches(bearer, secret);
}

export async function POST(request: NextRequest) {
  if (!authorize(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!features.databaseAdmin) {
    return NextResponse.json({ error: "database not configured" }, { status: 503 });
  }

  const admin = createSupabaseAdminClient();

  // ---------------------------------------------------------------- reminders
  const { data: due, error } = await admin.rpc("credentials_needing_expiry_reminder", {
    days_ahead: 45,
  });

  if (error) {
    console.error("Could not load expiring credentials", { message: error.message });
    return NextResponse.json({ error: "query failed" }, { status: 500 });
  }

  let reminded = 0;

  for (const row of (due ?? []) as Record<string, unknown>[]) {
    const providerId = row.provider_id as string;

    const { data: members } = await admin
      .from("provider_members")
      .select("user_id")
      .eq("provider_id", providerId);

    if (!members?.length) continue;

    const { data: profiles } = await admin
      .from("profiles")
      .select("id, email")
      .in(
        "id",
        members.map((member) => member.user_id as string),
      );

    for (const profile of profiles ?? []) {
      await sendEmail(
        credentialExpiringEmail({
          to: profile.email as string,
          businessName: row.provider_name as string,
          credentialName: row.credential_name as string,
          expiresAt: formatInMarketTimezone(row.expires_at as string),
          alreadyExpired: Boolean(row.already_expired),
          userId: profile.id as string,
        }),
      );
    }

    // Stamped after sending, so a failure mid-run is retried rather than
    // silently skipped on the next pass.
    await admin
      .from("provider_credentials")
      .update({ expiry_reminded_at: new Date().toISOString() })
      .eq("id", row.credential_id as string);

    reminded += 1;
  }

  // ------------------------------------------------------------- expiry sweep
  const { data: expiredCount, error: expireError } = await admin.rpc("expire_lapsed_credentials");

  if (expireError) {
    console.error("Could not expire lapsed credentials", { message: expireError.message });
  }

  return NextResponse.json({
    ok: true,
    reminded,
    expired: expireError ? null : (expiredCount ?? 0),
  });
}

/**
 * Vercel Cron issues GET requests, so this mirrors POST rather than refusing.
 * It carries the same authorization check — the verb is not the boundary.
 */
export async function GET(request: NextRequest) {
  return POST(request);
}
