import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/db/server";
import { features } from "@/lib/env/server";

/**
 * The data access layer for identity.
 *
 * Every server component, server action and route handler that needs to know
 * who is asking goes through here rather than reading the session itself. That
 * keeps the role checks in one auditable place, and makes it obvious when a
 * caller has skipped one.
 *
 * This is a convenience layer, not the security boundary. Row-level security is
 * what actually protects the data: even if a check here were forgotten, the
 * database would still refuse to hand a provider someone else's request. See
 * `docs/AUTHORIZATION_MATRIX.md`.
 */

export type UserRole = "homeowner" | "provider_member" | "admin";

export type CurrentUser = {
  id: string;
  email: string;
  displayName: string | null;
  role: UserRole;
  status: "active" | "suspended" | "deleted";
};

/**
 * The signed-in user, or null.
 *
 * `cache()` deduplicates this across one render pass, so a layout and three
 * nested components asking independently costs one round trip rather than four.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!features.database) return null;

  const supabase = await createSupabaseServerClient();

  // `getUser()` revalidates with the auth server. `getSession()` would trust
  // the cookie, which is exactly what an attacker would like us to do.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, display_name, role, status")
    .eq("id", user.id)
    .single();

  if (!profile) return null;

  // A suspended or deleted account is treated as signed out everywhere.
  if (profile.status !== "active") return null;

  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.display_name,
    role: profile.role,
    status: profile.status,
  };
});

/** The signed-in user, or a redirect to sign in and come back here. */
export async function requireUser(returnTo?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user) return user;

  const target = returnTo ? `/sign-in?next=${encodeURIComponent(returnTo)}` : "/sign-in";
  redirect(target);
}

/**
 * The signed-in user, if they hold one of `roles`.
 *
 * An authenticated user who lacks the role is sent to their own dashboard
 * rather than to sign-in: they are not anonymous, they are simply in the wrong
 * place, and bouncing them to a login form they have already completed is
 * confusing.
 */
export async function requireRole(
  roles: readonly UserRole[],
  returnTo?: string,
): Promise<CurrentUser> {
  const user = await requireUser(returnTo);
  if (!roles.includes(user.role)) redirect(dashboardPathForRole(user.role));
  return user;
}

/** Where a role's dashboard lives. */
export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "admin":
      return "/dashboard/admin";
    case "provider_member":
      return "/dashboard/provider/leads";
    case "homeowner":
      return "/dashboard/homeowner/requests";
  }
}

/** Human-readable role label for the UI. */
export function roleLabel(role: UserRole): string {
  switch (role) {
    case "admin":
      return "Administrator";
    case "provider_member":
      return "Provider";
    case "homeowner":
      return "Homeowner";
  }
}
