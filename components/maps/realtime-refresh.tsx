"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { createSupabaseBrowserClient } from "@/lib/db/browser";
import { clientEnv } from "@/lib/env/client";

/**
 * Keeps an open map current as listings change.
 *
 * Subscribes to Postgres change events on the two tables the map draws from and
 * calls `router.refresh()`, which re-runs the server component and streams the
 * new pins in — no client-side data layer, no second copy of the query, and no
 * chance of the map and the list disagreeing.
 *
 * Two things worth knowing about the design:
 *
 * **It refreshes rather than patching.** A change event says a row changed, not
 * what the *public projection* of that row now is — and the projection is where
 * every privacy rule lives (reveal time, publication status, opt-in address).
 * Applying a raw row on the client would bypass all of it. Re-asking the server
 * cannot.
 *
 * **It is debounced.** A moderator approving five sales in a row would
 * otherwise trigger five refreshes; this coalesces them into one.
 *
 * Realtime must be enabled per table in Supabase. If it is not, this silently
 * does nothing and the page still works — it just needs a reload to update,
 * which is exactly how it behaved before.
 */
export function RealtimeRefresh() {
  const router = useRouter();
  const [connected, setConnected] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL || !clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;

    const supabase = createSupabaseBrowserClient();

    function scheduleRefresh() {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400);
    }

    const channel = supabase
      .channel("map-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "garage_sales" },
        scheduleRefresh,
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "providers" }, scheduleRefresh)
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
      });

    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [router]);

  return (
    <p className="text-ink-muted mt-3 flex items-center gap-2 text-sm" role="status">
      <span
        aria-hidden="true"
        className={
          connected
            ? "bg-green inline-block size-2 rounded-full"
            : "bg-line-strong inline-block size-2 rounded-full"
        }
      />
      {connected
        ? "Live — new and updated listings appear automatically."
        : "Showing the latest listings. Reload for updates."}
    </p>
  );
}
