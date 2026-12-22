import { after, type NextRequest } from "next/server";

import { createBeaconLimiter } from "@/lib/ad-events/beacon-limit";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { features } from "@/lib/env/server";
import { MAX_BEACON_BYTES, parseAdEventBody } from "@/lib/validation/ad-event";

/**
 * Advertiser beacon: one view or button tap on a sponsored business.
 *
 *   POST /api/track
 *   body: {"b":"story-remodeling","t":"broken-arrow","e":"call"}
 *   (any content-type — `navigator.sendBeacon` sends text/plain)
 *
 *   204  accepted, or quietly dropped (rate limited, database not configured,
 *        insert failed). The page has nothing useful to do with a failure.
 *   400  not a valid event: bad JSON, unknown event, bad slug, too big.
 *
 * The insert runs in `after()`, once the 204 is on its way, so a slow database
 * never holds up the page that sent it. Nothing here sets a cookie or stores
 * the IP; the IP is used only as an in-memory rate-limit key (see
 * `lib/ad-events/beacon-limit.ts`). This route is also excluded from
 * `proxy.ts`, so no session refresh or auth cookie rides on a beacon.
 */

export const dynamic = "force-dynamic";

const limiter = createBeaconLimiter({ max: 120, windowMs: 60_000 });

function noContent(): Response {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

function badRequest(): Response {
  return new Response(null, { status: 400, headers: { "Cache-Control": "no-store" } });
}

function clientKey(request: NextRequest): string {
  // On Vercel the platform sets x-forwarded-for; the first entry is the client.
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: NextRequest): Promise<Response> {
  try {
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (declaredLength > MAX_BEACON_BYTES) return badRequest();

    const event = parseAdEventBody(await request.text());
    if (!event) return badRequest();

    if (!limiter.hit(clientKey(request))) return noContent();
    if (!features.databaseAdmin) return noContent();

    after(async () => {
      try {
        const { error } = await createSupabaseAdminClient()
          .from("advertiser_events")
          .insert({ business: event.b, town: event.t, event: event.e });
        if (error) console.error("Ad event insert failed", { message: error.message });
      } catch (cause) {
        console.error("Ad event insert threw", {
          cause: cause instanceof Error ? cause.message : String(cause),
        });
      }
    });

    return noContent();
  } catch (cause) {
    // Reading the body can throw on an aborted request. Never let a beacon 500.
    console.error("Ad event beacon failed", {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return noContent();
  }
}
