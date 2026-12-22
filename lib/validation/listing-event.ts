import { z } from "zod";

/**
 * Listing-stats beacon body (POST /api/listing-track).
 *
 *   {"l":"<listing uuid>","e":"view"}
 *   {"l":["<uuid>","<uuid>"],"e":"impression"}   // a town page's cards, batched
 */
export const LISTING_EVENTS = ["impression", "view", "call", "text", "email"] as const;
export type ListingEvent = (typeof LISTING_EVENTS)[number];

export const MAX_LISTING_BEACON_BYTES = 4096;
export const MAX_LISTINGS_PER_BEACON = 60;

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const schema = z.object({
  l: z.union([uuid, z.array(uuid).min(1).max(MAX_LISTINGS_PER_BEACON)]),
  e: z.enum(LISTING_EVENTS),
});

export function parseListingEventBody(
  raw: string,
): { listings: string[]; event: ListingEvent } | null {
  if (raw.length === 0 || raw.length > MAX_LISTING_BEACON_BYTES) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return null;
  const listings = [...new Set(Array.isArray(parsed.data.l) ? parsed.data.l : [parsed.data.l])];
  // Only impressions come in batches; everything else is one tap on one listing.
  if (listings.length > 1 && parsed.data.e !== "impression") return null;
  return { listings: listings.map((id) => id.toLowerCase()), event: parsed.data.e };
}
