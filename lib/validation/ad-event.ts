import { z } from "zod";

/**
 * Advertiser beacon events (`/api/track`) and the monthly report's month switch.
 *
 * Pure and dependency-free apart from zod, so the static town pages' contract
 * can be unit-tested without a database. The same rules are enforced again by
 * check constraints in `0015_ad_events.sql`; this layer just refuses bad input
 * before it costs a round trip.
 */

export const AD_EVENTS = ["view", "profile", "call", "text", "website", "reviews"] as const;
export type AdEvent = (typeof AD_EVENTS)[number];

/** Events that count as someone reaching out, for the report's "contacts" column. */
export const CONTACT_EVENTS = ["call", "text", "website"] as const satisfies readonly AdEvent[];

/** A beacon is three short slugs; anything bigger than this is not one. */
export const MAX_BEACON_BYTES = 512;

const slug = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/);

/** `{"b":"story-remodeling","t":"broken-arrow","e":"call"}` — extra keys are ignored. */
export const adEventSchema = z.object({
  b: slug,
  t: slug,
  e: z.enum(AD_EVENTS),
});

export type AdEventInput = z.infer<typeof adEventSchema>;

/**
 * Parse a raw beacon body. `navigator.sendBeacon` with a string sends
 * `text/plain`, so the body is read as text and parsed here regardless of the
 * content-type. Returns null for anything that is not a valid event; never
 * throws.
 */
export function parseAdEventBody(raw: string): AdEventInput | null {
  if (raw.length === 0 || raw.length > MAX_BEACON_BYTES) return null;

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }

  const parsed = adEventSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/**
 * The report's `?month=YYYY-MM`. Falls back to the current month in the given
 * timezone when missing or malformed, so a bad link shows this month rather
 * than an error.
 */
export function resolveReportMonth(
  value: string | string[] | undefined,
  now: Date = new Date(),
  timeZone = "America/Chicago",
): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (candidate && /^\d{4}-(0[1-9]|1[0-2])$/.test(candidate)) return candidate;
  return monthInTimeZone(now, timeZone);
}

/** `YYYY-MM` for an instant, as the calendar reads in `timeZone`. */
export function monthInTimeZone(at: Date, timeZone = "America/Chicago"): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(at);
  const year = parts.find((part) => part.type === "year")?.value ?? "1970";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

/** Shift a `YYYY-MM` month by whole months. */
export function shiftMonth(month: string, by: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year!, monthNumber! - 1 + by, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
