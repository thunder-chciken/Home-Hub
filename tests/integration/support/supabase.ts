import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Test harness for the real Supabase project.
 *
 * Authorization is tested through the same path the browser uses — PostgREST
 * with a user's JWT — rather than through a privileged psql session. A policy
 * that passes here is a policy that actually holds in production.
 */

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

/** Integration tests skip rather than fail when no project is configured. */
export const supabaseConfigured = Boolean(supabaseUrl && anonKey && serviceKey);

/** Unique suffix so concurrent or repeated runs never collide. */
export function runId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Privileged client. Bypasses RLS — used only to build and tear down fixtures. */
export function adminClient(): SupabaseClient {
  return createClient(supabaseUrl!, serviceKey!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storageKey: `test-admin-${runId()}`,
    },
  });
}

/**
 * Anonymous client: exactly what a logged-out visitor gets.
 *
 * Each client gets its own `storageKey`. Without it they all share
 * `sb-<ref>-auth-token` in the jsdom environment, and GoTrue warns that
 * concurrent instances under one key are undefined behaviour — which for a
 * suite that signs in five different users at once is a real hazard, not just
 * noise.
 */
export function anonymousClient(): SupabaseClient {
  return createClient(supabaseUrl!, anonKey!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storageKey: `test-anon-${runId()}`,
    },
  });
}

/** A client authenticated as a specific user. Subject to RLS like any visitor. */
export async function signedInClient(email: string, password: string): Promise<SupabaseClient> {
  const client = createClient(supabaseUrl!, anonKey!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storageKey: `test-user-${email}`,
    },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Could not sign in ${email}: ${error.message}`);
  return client;
}

export const TEST_PASSWORD = "IntegrationTest!2026";

export type TestUser = { id: string; email: string; client: SupabaseClient };

export async function createTestUser(
  admin: SupabaseClient,
  label: string,
  suffix: string,
): Promise<TestUser> {
  const email = `test-${label}-${suffix}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: TEST_PASSWORD,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(`Creating ${email} failed: ${error?.message}`);
  return { id: data.user.id, email, client: await signedInClient(email, TEST_PASSWORD) };
}

export async function deleteTestUsers(admin: SupabaseClient, users: TestUser[]) {
  for (const user of users) {
    await admin.auth.admin.deleteUser(user.id).catch(() => {});
  }
}
