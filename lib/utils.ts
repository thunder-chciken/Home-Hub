import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge conditional class names, letting later Tailwind utilities win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format integer cents as USD. Money is stored in cents, never as a float. */
export function formatCents(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

/** Render a UTC instant in the market's local timezone. */
export function formatInMarketTimezone(
  value: Date | string,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
  timeZone = "America/Chicago",
) {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(date);
}

/**
 * A wall-clock date and time in a named timezone, as a UTC instant.
 *
 * The tempting shortcut is `new Date("2026-09-14T08:00:00-06:00")`, and it is
 * wrong for two thirds of the year: Texas and Oklahoma are UTC-6 in winter and
 * UTC-5 under daylight saving, so a fixed offset publishes every summer garage
 * sale an hour later than the person typed. An hour is enough to miss a sale
 * that runs from eight until noon.
 *
 * The zone's offset is asked for at the instant in question rather than
 * assumed. The second pass covers the case where the first guess lands on the
 * other side of a daylight-saving boundary from the real answer.
 */
export function zonedTimeToUtc(
  localDate: string,
  localTime: string,
  timeZone = "America/Chicago",
): Date {
  const asIfUtc = new Date(`${localDate}T${localTime}:00Z`);
  if (Number.isNaN(asIfUtc.getTime())) return asIfUtc;

  const first = zoneOffsetMs(asIfUtc, timeZone);
  const candidate = new Date(asIfUtc.getTime() - first);
  const second = zoneOffsetMs(candidate, timeZone);

  return second === first ? candidate : new Date(asIfUtc.getTime() - second);
}

/** How far ahead of UTC `timeZone` is at a given instant, in milliseconds. */
function zoneOffsetMs(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");

  const wallClock = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    // `hour12: false` renders midnight as 24 in some engines.
    get("hour") % 24,
    get("minute"),
    get("second"),
  );

  return wallClock - at.getTime();
}

/** Lowercase, hyphenated, ASCII-safe slug. Used for ids and anchors. */
export function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
