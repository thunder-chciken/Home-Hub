import { z } from "zod";

import { COVERAGE_LABEL, normalizeZip, zipState } from "@/lib/config/geography";

/**
 * Service-request validation (spec §9.1).
 *
 * One schema, used by the browser and by the server action. The client copy is
 * a courtesy for the person typing; the server copy is the one that counts, and
 * the database re-checks the ZIP with its own trigger regardless.
 */

export const URGENCY_OPTIONS = [
  {
    value: "flexible",
    label: "Flexible",
    hint: "No particular rush — whenever suits.",
  },
  {
    value: "soon",
    label: "Soon",
    hint: "Within the next week or two.",
  },
  {
    value: "urgent",
    label: "Urgent",
    hint: "Something is broken, leaking, or unsafe.",
  },
] as const;

export const CONTACT_METHOD_OPTIONS = [
  { value: "phone", label: "Phone call" },
  { value: "text", label: "Text message" },
  { value: "email", label: "Email" },
] as const;

/**
 * The exact wording a homeowner agrees to. Stored with the request alongside a
 * version string, so we can always say what was actually agreed rather than
 * what the current page happens to say (spec §9.1).
 */
// Bumped for the statewide launch: the wording changed, so the version must
// too, or a stored consent record would point at text nobody agreed to.
export const SHARE_CONSENT_VERSION = "2026-09-03-r2";
export const SHARE_CONSENT_TEXT =
  "I agree that my request — including my address and contact details — may be shared with up to three relevant providers serving my area so they can contact me about this job.";

export const MARKETING_CONSENT_TEXT =
  "Send me occasional email. Optional, and separate from messages about this request.";

const serviceableZip = z
  .string()
  .trim()
  .min(1, "Enter your ZIP code")
  .transform((value, ctx) => {
    const zip = normalizeZip(value);
    if (!zip) {
      ctx.addIssue({ code: "custom", message: "Enter a 5-digit ZIP code" });
      return z.NEVER;
    }
    if (!zipState(zip)) {
      ctx.addIssue({
        code: "custom",
        // Naming the coverage area beats "invalid": someone in Kansas deserves
        // to know why, not just that.
        message: `We cover ${COVERAGE_LABEL}. ${zip} looks like it is outside both.`,
      });
      return z.NEVER;
    }
    return zip;
  });

/** Step 1 — what the job is. */
export const jobDetailsSchema = z.object({
  categorySlug: z.string().min(1, "Choose the service you need"),
  title: z
    .string()
    .trim()
    .min(5, "Give the job a short title")
    .max(120, "Keep the title under 120 characters"),
  description: z
    .string()
    .trim()
    .min(20, "Tell us a little more — 20 characters at least")
    .max(4000, "Keep the description under 4000 characters"),
});

/** Step 2 — where and when. */
export const locationSchema = z.object({
  addressLine1: z.string().trim().max(200).optional().or(z.literal("")),
  /** The metro or city this job is in. Chosen explicitly, not inferred. */
  marketId: z.uuid("Choose the city or metro you are in"),
  zipCode: serviceableZip,
  // Free text now: neighbourhood names do not generalise across 37 markets, so
  // this is a hint for the provider rather than a filter.
  neighborhood: z.string().trim().max(120).optional().or(z.literal("")),
  urgency: z.enum(["flexible", "soon", "urgent"]),
  preferredDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker")
    .optional()
    .or(z.literal("")),
});

/** Step 3 — how to reach you, and what you consent to. */
export const contactSchema = z.object({
  contactName: z.string().trim().min(1, "Tell us what to call you").max(120),
  contactEmail: z.email("Enter a valid email address"),
  contactPhone: z.string().trim().max(40).optional().or(z.literal("")),
  preferredContact: z.enum(["phone", "text", "email"]),
  shareConsent: z
    .union([z.literal("on"), z.literal("true"), z.boolean()])
    .refine((value) => value === true || value === "on" || value === "true", {
      message: "We cannot share your request without your agreement",
    }),
  // Deliberately optional and separate. Transactional consent is not marketing
  // consent, and this box is never pre-ticked.
  marketingConsent: z.unknown().optional(),
  /** Honeypot: a field a human never sees and never fills. */
  website: z.string().max(0, "Rejected").optional().or(z.literal("")),
});

export const serviceRequestSchema = jobDetailsSchema
  .extend(locationSchema.shape)
  .extend(contactSchema.shape)
  .refine((data) => data.preferredContact !== "phone" || Boolean(data.contactPhone?.trim()), {
    message: "Add a phone number, or choose email instead",
    path: ["contactPhone"],
  })
  .refine((data) => data.preferredContact !== "text" || Boolean(data.contactPhone?.trim()), {
    message: "Add a phone number, or choose email instead",
    path: ["contactPhone"],
  });

export type ServiceRequestInput = z.infer<typeof serviceRequestSchema>;

/** The per-step field lists, so the form can validate one step at a time. */
export const STEP_FIELDS = {
  1: ["categorySlug", "title", "description"],
  2: ["marketId", "zipCode", "addressLine1", "neighborhood", "urgency", "preferredDate"],
  3: ["contactName", "contactEmail", "contactPhone", "preferredContact", "shareConsent", "website"],
} as const satisfies Record<number, readonly string[]>;

export const TOTAL_STEPS = 3;

/** How long a verification link stays valid. */
export const VERIFICATION_HOURS = 48;
