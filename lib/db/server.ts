import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { clientEnv } from "@/lib/env/client";
import { features } from "@/lib/env/server";

/**
 * Supabase client for server components, route handlers and server actions.
 *
 * Acts as the signed-in user, so every query is subject to Row Level Security.
 * This is the client almost all application code should use — reach for the
 * admin client only where a privileged operation genuinely requires it.
 */
export async function createSupabaseServerClient() {
  if (!features.database) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  const cookieStore = await cookies();

  return createServerClient(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL!,
    clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Called from a server component, where cookies are read-only.
            // Session refresh is handled in `proxy.ts`, so this is safe to skip.
          }
        },
      },
    },
  );
}
