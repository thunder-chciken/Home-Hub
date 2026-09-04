import { z } from "zod";

/**
 * Provider application validation (spec §9.2).
 *
 * The application is draftable, so almost everything is optional while saving
 * and required only at submission. Two schemas rather than one flag: a draft
 * that refuses to save because a field is blank is a draft in name only.
 */

export const PROVIDER_AGREEMENT_VERSION = "2026-09-03";

export const PAYMENT_METHOD_OPTIONS = [
  "Cash",
  "Check",
  "Credit card",
  "Debit card",
  "Bank transfer",
  "Financing",
] as const;

export const CREDENTIAL_TYPE_OPTIONS = [
  { value: "license", label: "Licence or registration" },
  { value: "insurance", label: "Proof of insurance" },
  { value: "certification", label: "Certification" },
  { value: "bond", label: "Bond" },
] as const;

/** Uploads we accept for a credential document. */
export const CREDENTIAL_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const CREDENTIAL_MAX_BYTES = 10 * 1024 * 1024;

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

const url = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .refine(
    (value) => !value || /^https?:\/\/\S+\.\S+/.test(value),
    "Enter a full web address, starting with https://",
  );

/**
 * What a draft may contain. Everything optional: the point of a draft is to
 * hold half-finished work.
 */
export const providerDraftSchema = z.object({
  publicName: z.string().trim().min(1, "Your business needs a name").max(160),
  legalName: optionalText(160),
  tagline: optionalText(160),
  description: optionalText(4000),
  primaryContactName: optionalText(120),
  publicPhone: optionalText(40),
  publicEmail: z.union([z.email("Enter a valid email address"), z.literal("")]).optional(),
  websiteUrl: url,
  addressLine1: optionalText(200),
  addressCity: optionalText(120),
  addressState: optionalText(2),
  addressZip: optionalText(10),
  yearsInBusiness: z.union([z.coerce.number().int().min(0).max(200), z.literal("")]).optional(),
  emergencyAvailable: z.unknown().optional(),
  financingAvailable: z.unknown().optional(),
  /**
   * Publish the business address and pin it on the public map.
   *
   * Off unless the business ticks it. The application has always said the
   * address is never published, and many trades run from a home — so this is a
   * decision only the business gets to make, and it is reversible.
   */
  showPublicAddress: z.unknown().optional(),
  warrantyInformation: optionalText(2000),
  categorySlugs: z.array(z.string()).default([]),
  marketIds: z.array(z.uuid()).default([]),
  paymentMethods: z.array(z.string()).default([]),
});

export type ProviderDraftInput = z.infer<typeof providerDraftSchema>;

/**
 * What must be true to submit for review.
 *
 * Deliberately narrow. We ask for what a homeowner needs to judge a business
 * and what an administrator needs to review it — not every field on the form.
 * A longer required list produces abandoned applications, not better ones.
 */
export const providerSubmissionSchema = providerDraftSchema
  .extend({
    publicName: z.string().trim().min(2, "Your business needs a name").max(160),
    legalName: z.string().trim().min(2, "We need the legal business name for our records").max(160),
    primaryContactName: z.string().trim().min(2, "Who should we speak to?").max(120),
    description: z
      .string()
      .trim()
      .min(60, "Tell homeowners what you do — 60 characters at least")
      .max(4000),
    publicEmail: z.email("We need an email address to reach you"),
    categorySlugs: z.array(z.string()).min(1, "Choose at least one service category"),
    marketIds: z.array(z.uuid()).min(1, "Choose at least one area you serve"),
    agreementAccepted: z
      .union([z.literal("on"), z.literal("true"), z.boolean()])
      .refine((value) => value === true || value === "on" || value === "true", {
        message: "You need to accept the provider agreement",
      }),
  })
  .refine((data) => Boolean(data.publicPhone?.trim()) || Boolean(data.publicEmail?.trim()), {
    message: "Give us a phone number or an email address homeowners can use",
    path: ["publicPhone"],
  });

export const credentialSchema = z.object({
  credentialType: z.enum(["license", "insurance", "certification", "bond"]),
  name: z.string().trim().min(2, "Give the document a name").max(160),
  identifier: optionalText(120),
  issuingAuthority: optionalText(160),
  issuedAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker")
    .optional()
    .or(z.literal("")),
  expiresAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date picker")
    .optional()
    .or(z.literal("")),
});

export type CredentialInput = z.infer<typeof credentialSchema>;

/**
 * The public sentence an administrator writes about a reviewed credential.
 *
 * Constrained on purpose. A reviewer must describe what they actually looked at
 * — "Insurance document reviewed through June 2027" — and must not claim
 * verification we did not perform. The banned words are the ones that would
 * turn a narrow statement into a guarantee (spec §9.2, §29).
 */
const BANNED_LABEL_TERMS =
  /\b(verified|certified by us|guaranteed|background[- ]checked|vetted|approved by|endorsed|fully insured|licensed and insured)\b/i;

export const credentialReviewSchema = z
  .object({
    reviewStatus: z.enum(["submitted", "reviewed", "expired", "rejected", "not_provided"]),
    publicLabel: z.string().trim().max(200).optional().or(z.literal("")),
    reviewNotes: optionalText(1000),
  })
  .refine((data) => data.reviewStatus !== "reviewed" || Boolean(data.publicLabel?.trim()), {
    message: "A reviewed credential needs the exact public wording",
    path: ["publicLabel"],
  })
  .refine((data) => !data.publicLabel || !BANNED_LABEL_TERMS.test(data.publicLabel), {
    message:
      "That wording claims more than we checked. Describe the document you looked at — for example “Insurance document reviewed through June 2027”.",
    path: ["publicLabel"],
  });

export function isOverclaimingLabel(label: string): boolean {
  return BANNED_LABEL_TERMS.test(label);
}
