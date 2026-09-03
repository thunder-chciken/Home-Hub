import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { clientEnv } from "@/lib/env/client";

/**
 * Supabase client for public, session-independent reads.
 *
 * The provider directory and the garage-sale listings are identical for every
 * visitor, so reading them does not need — and must not require — a session.
 * Using the cookie-bound server client here would call `cookies()` and opt
 * every category, provider and policy page out of static rendering for no
 * benefit.
 *
 * It carries the publishable key and is fully subject to row-level security, so
 * it can only ever see what a logged-out visitor could see: the narrow
 * `public_*` views, and nothing else.
 */
let client: SupabaseClient | null = null;

export function createSupabasePublicClient(): SupabaseClient {
  const url = clientEnv.NEXT_PUBLIC_SUPABASE_URL;
  const key = clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Supabase is not configured; check `features.database` before calling this.");
  }

  // Reused across requests: it holds no session and no per-user state.
  client ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return client;
}
