import { after, type NextRequest } from "next/server";

import { createBeaconLimiter } from "@/lib/ad-events/beacon-limit";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { features } from "@/lib/env/server";
import { MAX_LISTING_BEACON_BYTES, parseListingEventBody } from "@/lib/validation/listing-event";

/**
 * Listing-stats beacon: a town-page impression, a listing view or a contact
 * tap, for the agents' stats dashboard.
 *
 *   POST /api/listing-track   {"l":"<uuid>","e":"call"}
 *   204  accepted or quietly dropped (rate limited, not approved, no database)
 *   400  not a valid event
 *
 * Same shape as /api/track: the write runs in `after()`, nothing is stored
 * about the visitor (the IP is only an in-memory rate-limit key), and the
 * route is excluded from `proxy.ts` so no session cookie rides on it.
 * record_listing_event() ignores listings that aren't approved.
 */

export const dynamic = "force-dynamic";

const limiter = createBeaconLimiter({ max: 120, windowMs: 60_000 });

const reply = (status: 204 | 400) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

function clientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: NextRequest): Promise<Response> {
  try {
    const declared = Number(request.headers.get("content-length") ?? "0");
    if (declared > MAX_LISTING_BEACON_BYTES) return reply(400);

    const body = parseListingEventBody(await request.text());
    if (!body) return reply(400);

    if (!limiter.hit(clientKey(request))) return reply(204);
    if (!features.databaseAdmin) return reply(204);

    after(async () => {
      const db = createSupabaseAdminClient();
      for (const id of body.listings) {
        const { error } = await db.rpc("record_listing_event", {
          p_listing: id,
          p_event: body.event,
        });
        if (error) {
          console.error("Listing event failed", { message: error.message });
          return;
        }
      }
    });

    return reply(204);
  } catch (cause) {
    console.error("Listing beacon failed", {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return reply(204);
  }
}
