"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { createSupabaseBrowserClient } from "@/lib/db/browser";
import { clientEnv } from "@/lib/env/client";
import { cn } from "@/lib/utils";

/**
 * The header's "Sign in" / "Dashboard" slot.
 *
 * Why this is a client component rather than a server one: reading the session
 * on the server means calling `cookies()` in the root layout, which opts every
 * page in the app out of static rendering. That is a poor trade for a local
 * directory whose category and policy pages are the same for everyone and want
 * to be served from a CDN.
 *
 * So the server renders "Sign in" — correct for the overwhelming majority of
 * visitors — and this upgrades it to "Dashboard" once the browser confirms a
 * session. A signed-in user who clicks "Sign in" before that resolves is
 * redirected to their dashboard by `proxy.ts` anyway, so the intermediate state
 * is never a dead end.
 */
const supabaseConfigured = Boolean(
  clientEnv.NEXT_PUBLIC_SUPABASE_URL && clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

export function AuthNav() {
  // Derived, not set in an effect: with no project configured there is nothing
  // to resolve, so `false` is the correct initial state rather than a state to
  // transition into.
  const [signedIn, setSignedIn] = useState<boolean | null>(supabaseConfigured ? null : false);

  useEffect(() => {
    if (!supabaseConfigured) return;

    const supabase = createSupabaseBrowserClient();
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setSignedIn(Boolean(data.session));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setSignedIn(Boolean(session));
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (signedIn) {
    return (
      <Link
        href="/dashboard"
        className={cn(
          buttonVariants({ variant: "ghost", size: "sm" }),
          "text-ink-strong hidden bg-[#efeff1] sm:inline-flex",
        )}
      >
        Dashboard
      </Link>
    );
  }

  return (
    <Link
      href="/sign-in"
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "text-ink-strong hidden bg-[#efeff1] sm:inline-flex",
      )}
    >
      Sign in
    </Link>
  );
}
