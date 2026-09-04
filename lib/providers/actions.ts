"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { createSupabaseServerClient } from "@/lib/db/server";
import { features } from "@/lib/env/server";
import { geocodeAddress } from "@/lib/maps/geocode";
import { slugify } from "@/lib/utils";
import {
  CREDENTIAL_MAX_BYTES,
  CREDENTIAL_MIME_TYPES,
  credentialSchema,
  PROVIDER_AGREEMENT_VERSION,
  providerDraftSchema,
  providerSubmissionSchema,
} from "@/lib/validation/provider-application";

/**
 * Provider onboarding actions.
 *
 * The privileged client appears exactly twice here, both times for something a
 * user genuinely cannot do for themselves:
 *
 *   - creating the application, because `provider_members` is admin-only by
 *     trigger (otherwise anyone could add themselves to another business), and
 *   - assigning the slug, which is admin-only for the same reason a business
 *     cannot rename itself onto a competitor's URL.
 *
 * Everything else — editing the draft, uploading a document, submitting for
 * review — runs as the signed-in user, so row-level security decides.
 */

export type ProviderFormState = {
  error: string | null;
  success?: string;
  fieldErrors?: Record<string, string[]>;
};

function readCheckbox(value: FormDataEntryValue | null): boolean {
  return value === "on" || value === "true";
}

function readDraft(formData: FormData) {
  return {
    publicName: formData.get("publicName"),
    legalName: formData.get("legalName") ?? "",
    tagline: formData.get("tagline") ?? "",
    description: formData.get("description") ?? "",
    primaryContactName: formData.get("primaryContactName") ?? "",
    publicPhone: formData.get("publicPhone") ?? "",
    publicEmail: formData.get("publicEmail") ?? "",
    websiteUrl: formData.get("websiteUrl") ?? "",
    addressLine1: formData.get("addressLine1") ?? "",
    addressCity: formData.get("addressCity") ?? "",
    addressState: formData.get("addressState") ?? "",
    addressZip: formData.get("addressZip") ?? "",
    yearsInBusiness: formData.get("yearsInBusiness") ?? "",
    emergencyAvailable: readCheckbox(formData.get("emergencyAvailable")),
    financingAvailable: readCheckbox(formData.get("financingAvailable")),
    showPublicAddress: readCheckbox(formData.get("showPublicAddress")),
    warrantyInformation: formData.get("warrantyInformation") ?? "",
    categorySlugs: formData.getAll("categorySlugs").map(String),
    marketIds: formData.getAll("marketIds").map(String),
    paymentMethods: formData.getAll("paymentMethods").map(String),
  };
}

/** A slug nobody else holds. Suffixes only when the obvious one is taken. */
async function uniqueSlug(base: string): Promise<string> {
  const admin = createSupabaseAdminClient();
  const root = slugify(base).slice(0, 60) || "provider";

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = attempt === 0 ? root : `${root}-${attempt + 1}`;
    const { data } = await admin.from("providers").select("id").eq("slug", candidate).maybeSingle();
    if (!data) return candidate;
  }

  return `${root}-${randomUUID().slice(0, 8)}`;
}

/**
 * Start an application, or return the one this user already has.
 *
 * Idempotent by design: somebody who clicks "apply" twice, or comes back a week
 * later, should land in the draft they already started rather than creating a
 * second one.
 */
export async function startProviderApplication(): Promise<
  { ok: true; providerId: string } | { ok: false; error: string }
> {
  if (!features.databaseAdmin) {
    return { ok: false, error: "Applications cannot be taken in this environment yet." };
  }

  const user = await requireUser("/providers/apply");
  const admin = createSupabaseAdminClient();

  const { data: existing } = await admin
    .from("provider_members")
    .select("provider_id, providers(application_status)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (existing?.provider_id) {
    return { ok: true, providerId: existing.provider_id as string };
  }

  const displayName = user.displayName ?? user.email.split("@")[0]!;
  const slug = await uniqueSlug(`${displayName}-business`);

  const { data: created, error } = await admin
    .from("providers")
    .insert({
      slug,
      legal_name: "",
      public_name: "",
      primary_contact_name: user.displayName ?? "",
      public_email: user.email,
      application_status: "draft",
      publication_status: "draft",
    })
    .select("id")
    .single();

  if (error || !created) {
    console.error("Could not start provider application", { message: error?.message });
    return { ok: false, error: "Could not start an application. Try again in a moment." };
  }

  // Membership is admin-only by trigger, so this is the privileged step that
  // makes the applicant the owner of the row they just created.
  const { error: memberError } = await admin.from("provider_members").insert({
    provider_id: created.id,
    user_id: user.id,
    member_role: "owner",
  });

  if (memberError) {
    // Do not leave an orphan provider nobody can reach.
    await admin.from("providers").delete().eq("id", created.id);
    console.error("Could not link applicant to provider", { message: memberError.message });
    return { ok: false, error: "Could not start an application. Try again in a moment." };
  }

  // Everyone starts as a homeowner; becoming a provider member is this moment.
  if (user.role === "homeowner") {
    await admin.from("profiles").update({ role: "provider_member" }).eq("id", user.id);
  }

  return { ok: true, providerId: created.id as string };
}

async function saveDraft(
  providerId: string,
  formData: FormData,
  { submitting }: { submitting: boolean },
): Promise<ProviderFormState> {
  const schema = submitting ? providerSubmissionSchema : providerDraftSchema;
  const payload = submitting
    ? { ...readDraft(formData), agreementAccepted: formData.get("agreementAccepted") ?? false }
    : readDraft(formData);

  const parsed = schema.safeParse(payload);

  if (!parsed.success) {
    return {
      error: submitting ? "Some details are still needed before we can review this." : null,
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  }

  const input = parsed.data;
  // Written as the signed-in user, so RLS decides whether this business is
  // theirs. A stranger's provider id simply updates nothing.
  const supabase = await createSupabaseServerClient();

  const { data: updated, error } = await supabase
    .from("providers")
    .update({
      public_name: input.publicName,
      legal_name: input.legalName || input.publicName,
      tagline: input.tagline || null,
      description: input.description || "",
      primary_contact_name: input.primaryContactName || "",
      public_phone: input.publicPhone || null,
      public_email: input.publicEmail || null,
      website_url: input.websiteUrl || null,
      address_line1: input.addressLine1 || null,
      address_city: input.addressCity || null,
      address_state: input.addressState || null,
      address_zip: input.addressZip || null,
      years_in_business: typeof input.yearsInBusiness === "number" ? input.yearsInBusiness : null,
      emergency_available: Boolean(input.emergencyAvailable),
      financing_available: Boolean(input.financingAvailable),
      show_public_address: Boolean(input.showPublicAddress),
      warranty_information: input.warrantyInformation || null,
      payment_methods_json: input.paymentMethods,
      ...(submitting
        ? {
            agreement_version: PROVIDER_AGREEMENT_VERSION,
            agreement_accepted_at: new Date().toISOString(),
          }
        : {}),
    })
    .eq("id", providerId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not save provider draft", { message: error.message });
    return { error: "Could not save. Try again in a moment." };
  }

  if (!updated) return { error: "That application does not belong to you." };

  await syncCategories(supabase, providerId, input.categorySlugs);
  await syncMarkets(supabase, providerId, input.marketIds);

  // Geocode only when the business asked to be pinned at its address. Opting
  // out clears the coordinates by trigger, so there is nothing to undo here.
  if (input.showPublicAddress) {
    await geocodeProviderAddress(providerId, {
      line1: input.addressLine1 || null,
      city: input.addressCity || null,
      state: input.addressState || null,
      zip: input.addressZip || null,
    });
  }

  return { error: null, success: submitting ? "Submitted." : "Saved." };
}

type SupabaseClientLike = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function syncCategories(supabase: SupabaseClientLike, providerId: string, slugs: string[]) {
  const { data: categories } = await supabase
    .from("service_categories")
    .select("id, slug")
    .in("slug", slugs.length > 0 ? slugs : ["__none__"]);

  const wanted = new Set((categories ?? []).map((row) => row.id as string));

  const { data: current } = await supabase
    .from("provider_services")
    .select("id, category_id")
    .eq("provider_id", providerId);

  const existing = new Map((current ?? []).map((row) => [row.category_id as string, row.id]));

  for (const [categoryId, rowId] of existing) {
    if (!wanted.has(categoryId)) {
      await supabase.from("provider_services").delete().eq("id", rowId);
    }
  }

  for (const categoryId of wanted) {
    if (!existing.has(categoryId)) {
      await supabase.from("provider_services").insert({
        provider_id: providerId,
        category_id: categoryId,
      });
    }
  }
}

async function syncMarkets(supabase: SupabaseClientLike, providerId: string, marketIds: string[]) {
  const wanted = new Set(marketIds);

  const { data: current } = await supabase
    .from("provider_markets")
    .select("id, market_id")
    .eq("provider_id", providerId);

  const existing = new Map((current ?? []).map((row) => [row.market_id as string, row.id]));

  for (const [marketId, rowId] of existing) {
    if (!wanted.has(marketId)) {
      await supabase.from("provider_markets").delete().eq("id", rowId);
    }
  }

  for (const marketId of wanted) {
    if (!existing.has(marketId)) {
      await supabase.from("provider_markets").insert({
        provider_id: providerId,
        market_id: marketId,
      });
    }
  }
}

/**
 * Save a draft, or submit it for review.
 *
 * One action rather than two, dispatched on `intent` — which arrives because
 * the submit buttons carry `name="intent"` and their own value, so the browser
 * includes whichever one was actually pressed. Two `formAction`s on one form
 * would each need their own state, and `useActionState` binds one.
 */
export async function saveOrSubmitProviderApplication(
  _prev: ProviderFormState,
  formData: FormData,
): Promise<ProviderFormState> {
  await requireUser("/providers/apply");

  const providerId = z.uuid().safeParse(formData.get("providerId"));
  if (!providerId.success) return { error: "That application could not be found." };

  const submitting = formData.get("intent") === "submit";
  const result = await saveDraft(providerId.data, formData, { submitting });

  revalidatePath("/providers/apply");
  revalidatePath("/dashboard/provider/profile");

  if (!submitting || result.fieldErrors || result.error) return result;

  // The status change is its own statement, and it runs as the user: the guard
  // trigger allows exactly draft/changes_requested -> pending_review for an
  // owner or manager, and refuses everything else. Approval stays admin-only.
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("providers")
    .update({ application_status: "pending_review" })
    .eq("id", providerId.data)
    .in("application_status", ["draft", "changes_requested"])
    .select("id")
    .maybeSingle();

  if (error) {
    if (/administrator/i.test(error.message)) {
      return { error: "Only an owner or manager can submit this application." };
    }
    console.error("Could not submit application", { message: error.message });
    return { error: "Could not submit. Try again in a moment." };
  }

  if (!data) return { error: "This application has already been submitted." };

  revalidatePath("/dashboard/admin/providers");
  redirect("/dashboard/provider/profile?submitted=1");
}

// ---------------------------------------------------------------------------
// Credentials
// ---------------------------------------------------------------------------

/**
 * Attach a credential document.
 *
 * The file is validated here — type, size, and a server-generated filename —
 * because a client-supplied path is not to be trusted (spec §12). The upload
 * runs as the user, so the storage policy decides whether this business is
 * theirs, and the object lands under `<provider_id>/`, which is what that
 * policy reads.
 */
export async function addProviderCredential(
  _prev: ProviderFormState,
  formData: FormData,
): Promise<ProviderFormState> {
  await requireUser("/dashboard/provider/credentials");

  const providerId = z.uuid().safeParse(formData.get("providerId"));
  if (!providerId.success) return { error: "That business could not be found." };

  const parsed = credentialSchema.safeParse({
    credentialType: formData.get("credentialType"),
    name: formData.get("name"),
    identifier: formData.get("identifier") ?? "",
    issuingAuthority: formData.get("issuingAuthority") ?? "",
    issuedAt: formData.get("issuedAt") ?? "",
    expiresAt: formData.get("expiresAt") ?? "",
  });

  if (!parsed.success) {
    return {
      error: "Check the details below.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  }

  const file = formData.get("document");
  let documentPath: string | null = null;

  if (file instanceof File && file.size > 0) {
    if (!CREDENTIAL_MIME_TYPES.includes(file.type as (typeof CREDENTIAL_MIME_TYPES)[number])) {
      return {
        error: null,
        fieldErrors: { document: ["Upload a PDF, JPEG, PNG or WebP."] },
      };
    }
    if (file.size > CREDENTIAL_MAX_BYTES) {
      return {
        error: null,
        fieldErrors: { document: ["That file is over 10 MB."] },
      };
    }

    // Server-generated name. The client's filename is never used as a path.
    const extension =
      file.type === "application/pdf"
        ? "pdf"
        : file.type === "image/png"
          ? "png"
          : file.type === "image/webp"
            ? "webp"
            : "jpg";

    const path = `${providerId.data}/${randomUUID()}.${extension}`;
    const supabase = await createSupabaseServerClient();

    const { error: uploadError } = await supabase.storage
      .from("provider-credentials")
      .upload(path, file, { contentType: file.type, upsert: false });

    if (uploadError) {
      console.error("Credential upload failed", { message: uploadError.message });
      return { error: "The document could not be uploaded. Try again in a moment." };
    }

    documentPath = path;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("provider_credentials")
    .insert({
      provider_id: providerId.data,
      credential_type: parsed.data.credentialType,
      name: parsed.data.name,
      identifier: parsed.data.identifier || null,
      issuing_authority: parsed.data.issuingAuthority || null,
      issued_at: parsed.data.issuedAt || null,
      expires_at: parsed.data.expiresAt || null,
      document_path: documentPath,
      review_status: "submitted",
    })
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not add credential", { message: error.message });
    return { error: "Could not save that credential." };
  }
  if (!data) return { error: "That business does not belong to you." };

  revalidatePath("/dashboard/provider/credentials");
  return { error: null, success: "Added. Our team will review it." };
}

export async function deleteProviderCredential(
  _prev: ProviderFormState,
  formData: FormData,
): Promise<ProviderFormState> {
  await requireUser("/dashboard/provider/credentials");

  const credentialId = z.uuid().safeParse(formData.get("credentialId"));
  if (!credentialId.success) return { error: "That credential could not be found." };

  const supabase = await createSupabaseServerClient();

  const { data: credential } = await supabase
    .from("provider_credentials")
    .select("id, document_path")
    .eq("id", credentialId.data)
    .maybeSingle();

  if (!credential) return { error: "That credential does not belong to you." };

  const { error } = await supabase
    .from("provider_credentials")
    .delete()
    .eq("id", credentialId.data);

  if (error) return { error: "Could not remove that credential." };

  // Remove the file too. A document nobody can reach is still a document we
  // are storing, and retention should mean what it says.
  if (credential.document_path) {
    await supabase.storage
      .from("provider-credentials")
      .remove([credential.document_path as string]);
  }

  revalidatePath("/dashboard/provider/credentials");
  return { error: null, success: "Removed." };
}

/** The business this user belongs to, if any. */
export async function getMyProviderId(): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user || !features.database) return null;

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("provider_members")
    .select("provider_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  return (data?.provider_id as string | undefined) ?? null;
}

/**
 * Resolve a published business address to coordinates.
 *
 * Written with the privileged client because the coordinate columns are not
 * something a business sets directly — it supplies an address and opts in; we
 * decide where that is. Failure is non-fatal: no coordinates simply means the
 * business keeps its metro pin.
 */
async function geocodeProviderAddress(
  providerId: string,
  parts: { line1: string | null; city: string | null; state: string | null; zip: string | null },
) {
  const result = await geocodeAddress(parts);
  if (!result) return;

  const admin = createSupabaseAdminClient();
  await admin
    .from("providers")
    .update({
      public_latitude: result.latitude,
      public_longitude: result.longitude,
      geocoded_at: new Date().toISOString(),
    })
    .eq("id", providerId)
    .eq("show_public_address", true);
}
