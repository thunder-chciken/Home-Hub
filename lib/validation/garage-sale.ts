import { z } from "zod";

import { normalizeZip } from "@/lib/config/geography";

/**
 * Garage-sale submission (spec §9.4).
 *
 * Posting a garage sale means telling strangers where you live, so the reveal
 * control is a first-class field rather than a setting buried somewhere. The
 * default is the safest useful option, not the most convenient one.
 */

export const REVEAL_OPTIONS = [
  {
    value: "12h",
    label: "12 hours before it starts",
    hint: "The default. Long enough for people to plan the morning, short enough that your address is not advertised for days.",
  },
  {
    value: "24h",
    label: "The day before",
    hint: "A little more notice, a little more exposure.",
  },
  {
    value: "start",
    label: "When the sale opens",
    hint: "Most private. People will see the area beforehand and the exact address on the day.",
  },
  {
    value: "approved",
    label: "As soon as it is approved",
    hint: "Most exposure. Only sensible if the address is already public — a shop front, a church hall, a community centre.",
  },
] as const;

export type RevealOption = (typeof REVEAL_OPTIONS)[number]["value"];

/** Turn a reveal choice into an actual timestamp. */
export function resolveRevealAt(option: RevealOption, startAt: Date, now = new Date()): Date {
  switch (option) {
    case "approved":
      return now;
    case "24h":
      return new Date(startAt.getTime() - 24 * 60 * 60_000);
    case "start":
      return startAt;
    case "12h":
    default:
      return new Date(startAt.getTime() - 12 * 60 * 60_000);
  }
}

/**
 * Read a stored reveal time back as the option that produced it.
 *
 * The dashboard shows this control preselected. Without this it would always
 * read "12 hours before it starts" regardless of what the poster actually
 * chose — which is worse than showing nothing, because it states something
 * false about their own privacy setting and invites them to submit it back.
 *
 * Anything that does not land on one of the offered offsets reads as
 * "as soon as it is approved", which is the honest answer for a reveal time
 * already in the past.
 */
export function revealOptionFor(startAt: Date | string, revealAt: Date | string): RevealOption {
  const start = typeof startAt === "string" ? new Date(startAt) : startAt;
  const reveal = typeof revealAt === "string" ? new Date(revealAt) : revealAt;

  const hoursBefore = (start.getTime() - reveal.getTime()) / 3_600_000;
  const near = (target: number) => Math.abs(hoursBefore - target) < 0.5;

  if (near(0)) return "start";
  if (near(12)) return "12h";
  if (near(24)) return "24h";
  return "approved";
}

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker");

const isoTime = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}$/, "Use the time picker");

/**
 * How long one listing may run. A sale is one day by default; a poster can
 * stretch it to two weeks (same hours every day), never more. Once the last
 * day ends it is off the site at once, and the record itself is deleted a
 * week later by the daily clean-up job (app/api/cron/cleanup).
 */
export const MAX_SALE_DAYS = 14;
export const DELETE_SALE_AFTER_DAYS = 7;

/** Photos on one garage sale. */
export const MAX_SALE_PHOTOS = 10;
/** Per photo, after the browser has shrunk it. */
export const MAX_SALE_PHOTO_BYTES = 3 * 1024 * 1024;

/** Whole days from one YYYY-MM-DD to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

export const garageSaleSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, "Give your sale a short title")
      .max(120, "Keep the title under 120 characters"),
    description: z
      .string()
      .trim()
      .min(20, "Say a little about what you are selling")
      .max(3000, "Keep the description under 3000 characters"),

    marketId: z.uuid("Choose the city or metro you are in"),
    addressLine1: z
      .string()
      .trim()
      .min(4, "We need the street address — it stays private until you release it")
      .max(200),
    addressLine2: optionalText(120),
    zipCode: z
      .string()
      .trim()
      .min(1, "Enter your ZIP code")
      .transform((value, ctx) => {
        const zip = normalizeZip(value);
        if (!zip) {
          ctx.addIssue({ code: "custom", message: "Enter a 5-digit ZIP code" });
          return z.NEVER;
        }
        return zip;
      }),
    neighborhood: optionalText(120),

    startDate: isoDate,
    /** Last day of the sale. Blank means a one-day sale. */
    endDate: isoDate.optional().or(z.literal("")),
    startTime: isoTime,
    endTime: isoTime,
    rainDate: isoDate.optional().or(z.literal("")),

    revealOption: z.enum(["12h", "24h", "start", "approved"]),

    itemCategories: z.array(z.string()).default([]),
    paymentMethods: z.array(z.string()).default([]),
    accessNotes: optionalText(500),
    publicContact: optionalText(120),

    /** Honeypot: a field a human never sees and never fills. */
    website: z.string().max(0, "Rejected").optional().or(z.literal("")),

    contactName: z.string().trim().min(1, "Tell us what to call you").max(120),
    contactEmail: z.email("Enter a valid email address"),

    rulesAccepted: z
      .union([z.literal("on"), z.literal("true"), z.boolean()])
      .refine((value) => value === true || value === "on" || value === "true", {
        message: "Please confirm you have read the posting rules",
      }),
  })
  .refine((data) => data.endTime > data.startTime, {
    message: "The sale has to end after it starts",
    path: ["endTime"],
  })
  .refine((data) => !data.endDate || daysBetween(data.startDate, data.endDate) >= 0, {
    message: "The last day can't be before the first day",
    path: ["endDate"],
  })
  .refine((data) => !data.endDate || daysBetween(data.startDate, data.endDate) < MAX_SALE_DAYS, {
    message: `A sale can run for up to ${MAX_SALE_DAYS / 7} weeks`,
    path: ["endDate"],
  })
  .refine(
    (data) => {
      const start = new Date(`${data.startDate}T${data.startTime}`);
      // A sale in the past helps nobody, and a sale years out is almost always
      // a typo in the year.
      const now = new Date();
      const horizon = new Date(now.getTime() + 365 * 24 * 60 * 60_000);
      return start > new Date(now.getTime() - 24 * 60 * 60_000) && start < horizon;
    },
    { message: "Pick a date in the next year", path: ["startDate"] },
  );

export type GarageSaleInput = z.infer<typeof garageSaleSchema>;

/**
 * Rounded coordinates for public display.
 *
 * Two decimal places is roughly a kilometre — enough to say "this sale is in
 * this part of town" and not enough to say which house. Three would be about
 * 110 metres, which on most streets is the house, so it is not an option.
 *
 * Plain rounding rather than random jitter: rounding is deterministic, so the
 * pin does not wander between page loads, and it cannot be averaged out across
 * repeated requests the way jitter can.
 */
export function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}
