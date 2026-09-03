import "server-only";

import { createClient } from "@supabase/supabase-js";

import { clientEnv } from "@/lib/env/client";
import { features, serverEnv } from "@/lib/env/server";

/**
 * Privileged Supabase client. **Bypasses Row Level Security entirely.**
 *
 * Only for operations that genuinely cannot run as the end user:
 *   - scheduled jobs (`/api/cron/*`), which have no user session at all
 *   - Stripe webhook processing, which is authenticated by signature
 *   - creating verification tokens for a request submitted anonymously
 *   - seeding and test fixtures
 *
 * Every call site must perform its own authorization check first. Reaching for
 * this client because an RLS policy is inconvenient is how private data leaks —
 * fix the policy instead.
 */
export function createSupabaseAdminClient() {
  if (!features.databaseAdmin) {
    throw new Error(
      "Supabase admin access is not configured. Set SUPABASE_SERVICE_ROLE_KEY (server-only).",
    );
  }

  return createClient(clientEnv.NEXT_PUBLIC_SUPABASE_URL!, serverEnv.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-application-name": "plano-home-hub-admin" } },
  });
}
