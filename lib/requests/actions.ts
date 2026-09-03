"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth/session";
import { issueVerificationToken } from "@/lib/auth/tokens";
import { siteConfig } from "@/lib/config/site";
import { getCategoryBySlug } from "@/lib/data/categories";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { sendEmail } from "@/lib/email/send";
import { requestReceivedEmail, verifyServiceRequestEmail } from "@/lib/email/templates";
import { features } from "@/lib/env/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  SHARE_CONSENT_VERSION,
  serviceRequestSchema,
  VERIFICATION_HOURS,
} from "@/lib/validation/service-request";

export type RequestFormState = {
  error: string | null;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Create a service request.
 *
 * Two paths, and the difference is whether we already know the email address is
 * real:
 *
 *   Signed in  — the address is already verified, so the request goes straight
 *                into `pending_review` and is linked to the account.
 *   Anonymous  — the request is created in `pending_verification` and nothing
 *                happens until the emailed link is clicked. It is not reviewed,
 *                and it is not shared with anybody.
 *
 * The write uses the privileged client because an anonymous submitter has no
 * session for RLS to check against. That is exactly the situation the admin
 * client exists for, and everything it writes has been validated here first:
 * the schema above, the rate limit, the honeypot, and — for the ZIP — a
 * database trigger that re-checks independently.
 */
export async function submitServiceRequest(
  _prev: RequestFormState,
  formData: FormData,
): Promise<RequestFormState> {
  if (!features.databaseAdmin) {
    return { error: "Requests cannot be submitted in this environment yet." };
  }

  const parsed = serviceRequestSchema.safeParse({
    categorySlug: formData.get("categorySlug"),
    title: formData.get("title"),
    description: formData.get("description"),
    addressLine1: formData.get("addressLine1") ?? "",
    marketId: formData.get("marketId"),
    zipCode: formData.get("zipCode"),
    neighborhood: formData.get("neighborhood") ?? "",
    urgency: formData.get("urgency"),
    preferredDate: formData.get("preferredDate") ?? "",
    contactName: formData.get("contactName"),
    contactEmail: formData.get("contactEmail"),
    contactPhone: formData.get("contactPhone") ?? "",
    preferredContact: formData.get("preferredContact"),
    shareConsent: formData.get("shareConsent") ?? false,
    marketingConsent: formData.get("marketingConsent"),
    website: formData.get("website") ?? "",
  });

  if (!parsed.success) {
    return {
      error: "Some details need another look.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  }

  const input = parsed.data;

  // The honeypot is a field no human sees. A filled one is a bot, and the
  // friendly reply is deliberate: telling a bot it was detected teaches whoever
  // wrote it how to get past next time.
  if (input.website) {
    redirect("/request-service/submitted?state=verify");
  }

  const category = getCategoryBySlug(input.categorySlug);
  if (!category) {
    return {
      error: "That service category is not available.",
      fieldErrors: { categorySlug: ["Choose a service"] },
    };
  }

  const limit = await checkRateLimit({
    table: "service_requests",
    column: "contact_email",
    value: input.contactEmail,
    windowMinutes: 60,
    max: 5,
  });

  if (!limit.allowed) {
    return {
      error:
        "That is a lot of requests from one address in a short time. Give it an hour, or contact us if something is wrong.",
    };
  }

  const user = await getCurrentUser();
  const admin = createSupabaseAdminClient();

  const { data: categoryRow } = await admin
    .from("service_categories")
    .select("id")
    .eq("slug", input.categorySlug)
    .maybeSingle();

  if (!categoryRow) return { error: "That service category is not available." };

  const now = new Date().toISOString();

  const { data: created, error } = await admin
    .from("service_requests")
    .insert({
      homeowner_id: user?.id ?? null,
      category_id: categoryRow.id,
      title: input.title,
      description: input.description,
      address_line1: input.addressLine1 || null,
      market_id: input.marketId,
      zip_code: input.zipCode,
      neighborhood: input.neighborhood || null,
      preferred_date: input.preferredDate || null,
      is_flexible_timing: !input.preferredDate,
      urgency: input.urgency,
      contact_name: input.contactName,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone || null,
      preferred_contact: input.preferredContact,
      // Recorded with the exact wording version that was agreed to, so we can
      // always say what the person actually consented to.
      share_consent_at: now,
      share_consent_version: SHARE_CONSENT_VERSION,
      marketing_consent_at: input.marketingConsent ? now : null,
      status: user ? "pending_review" : "pending_verification",
      verified_at: user ? now : null,
    })
    .select("id")
    .single();

  if (error) {
    // The location trigger is the likely culprit and deserves a useful message.
    if (/service area|states we serve|location is in/i.test(error.message)) {
      return {
        error: null,
        fieldErrors: {
          zipCode: [`We cover ${siteConfig.coverage.label}.`],
        },
      };
    }
    console.error("Could not create service request", { message: error.message });
    return { error: "Something went wrong saving your request. Try again in a moment." };
  }

  const requestId = created.id as string;

  if (user) {
    await sendEmail(
      requestReceivedEmail({
        to: input.contactEmail,
        name: input.contactName,
        title: input.title,
        userId: user.id,
      }),
    );
    redirect("/request-service/submitted?state=received");
  }

  const token = await issueVerificationToken({
    purpose: "service_request",
    email: input.contactEmail,
    entityId: requestId,
    ttlHours: VERIFICATION_HOURS,
  });

  await sendEmail(
    verifyServiceRequestEmail({
      to: input.contactEmail,
      name: input.contactName,
      title: input.title,
      verifyUrl: `${siteConfig.url}/request-service/verify?token=${encodeURIComponent(token)}`,
      expiresInHours: VERIFICATION_HOURS,
    }),
  );

  redirect("/request-service/submitted?state=verify");
}
