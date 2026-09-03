import "server-only";

import { createSupabaseAdminClient } from "@/lib/db/admin";
import { features } from "@/lib/env/server";

/**
 * A modest, database-backed rate limit for anonymous forms (spec §13).
 *
 * Counts recent rows in a table keyed by a column you name. That is deliberately
 * unglamorous: it needs no extra infrastructure, it survives a serverless cold
 * start (unlike an in-memory counter, which resets per instance and is
 * effectively no limit at all), and it is honest about what it is.
 *
 * What it is not: protection against a distributed flood. That belongs at the
 * edge — Vercel's firewall or a WAF — and is noted as a launch task rather than
 * pretended away here.
 */
export type RateLimitResult = { allowed: boolean; retryAfterMinutes?: number };

export async function checkRateLimit(params: {
  table: string;
  column: string;
  value: string;
  windowMinutes: number;
  max: number;
}): Promise<RateLimitResult> {
  // With no privileged client there is nothing to count. Fail open rather than
  // blocking every submission — and the caller still validates everything else.
  if (!features.databaseAdmin) return { allowed: true };

  const since = new Date(Date.now() - params.windowMinutes * 60_000).toISOString();

  try {
    const admin = createSupabaseAdminClient();
    const { count, error } = await admin
      .from(params.table)
      .select("id", { count: "exact", head: true })
      .eq(params.column, params.value)
      .gte("created_at", since);

    if (error) {
      console.error("Rate limit check failed", { table: params.table, message: error.message });
      return { allowed: true };
    }

    if ((count ?? 0) >= params.max) {
      return { allowed: false, retryAfterMinutes: params.windowMinutes };
    }

    return { allowed: true };
  } catch (cause) {
    console.error("Rate limit check threw", {
      table: params.table,
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return { allowed: true };
  }
}
