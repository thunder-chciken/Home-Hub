"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { sendEmail } from "@/lib/email/send";
import {
  providerApprovedEmail,
  providerChangesRequestedEmail,
  providerRejectedEmail,
} from "@/lib/email/templates";
import { credentialReviewSchema } from "@/lib/validation/provider-application";
import type { ProviderFormState } from "@/lib/providers/actions";

/**
 * Administrator review of provider applications and credentials.
 *
 * Two separations are load-bearing here and are kept apart on purpose:
 *
 *   **Approval is not publication.** Approving says the business passed
 *   review. Publishing puts it in front of homeowners. A payment can do
 *   neither, and a database constraint refuses publication of an unapproved
 *   provider regardless of what this file does.
 *
 *   **Reviewing a document is not verifying a fact.** The reviewer writes the
 *   exact sentence the public will read, and the schema refuses wording that
 *   claims more than we checked — "verified", "background-checked", "fully
 *   insured" and friends. The label describes the document that was opened.
 */

const uuid = z.uuid();

async function writeAudit(params: {
  actorId: string;
  action: string;
  entityId: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
}) {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("audit_logs").insert({
    actor_user_id: params.actorId,
    action: params.action,
    entity_type: "provider",
    entity_id: params.entityId,
    before_data: params.before ?? null,
    after_data: params.after ?? null,
  });
  if (error) console.error("Audit write failed", { action: params.action, message: error.message });
}

/** Everyone we should tell about a decision on this business. */
async function memberEmails(providerId: string): Promise<{ id: string; email: string }[]> {
  const admin = createSupabaseAdminClient();
  const { data: members } = await admin
    .from("provider_members")
    .select("user_id")
    .eq("provider_id", providerId);

  if (!members?.length) return [];

  const { data: profiles } = await admin
    .from("profiles")
    .select("id, email")
    .in(
      "id",
      members.map((member) => member.user_id as string),
    );

  return (profiles ?? []).map((profile) => ({
    id: profile.id as string,
    email: profile.email as string,
  }));
}

export async function approveProvider(
  _prev: ProviderFormState,
  formData: FormData,
): Promise<ProviderFormState> {
  const user = await requireRole(["admin"], "/dashboard/admin/providers");

  const providerId = uuid.safeParse(formData.get("providerId"));
  if (!providerId.success) return { error: "That application could not be found." };

  // Publishing is opt-in on the same form, not automatic. Approving a business
  // and putting it in front of homeowners are different decisions, and a
  // reviewer should be able to make the first without the second.
  const alsoPublish = formData.get("publish") === "on";

  const admin = createSupabaseAdminClient();
  const { data: before } = await admin
    .from("providers")
    .select("id, public_name, application_status, publication_status")
    .eq("id", providerId.data)
    .maybeSingle();

  if (!before) return { error: "That application could not be found." };

  const { error } = await admin
    .from("providers")
    .update({
      application_status: "approved",
      publication_status: alsoPublish ? "published" : before.publication_status,
      approved_at: new Date().toISOString(),
      approved_by: user.id,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
      serves_market_confirmed_at: new Date().toISOString(),
      review_notes: null,
    })
    .eq("id", providerId.data);

  if (error) {
    console.error("Could not approve provider", { message: error.message });
    return { error: "Could not approve that application." };
  }

  await writeAudit({
    actorId: user.id,
    action: alsoPublish ? "provider.approved_and_published" : "provider.approved",
    entityId: providerId.data,
    before: {
      application_status: before.application_status,
      publication_status: before.publication_status,
    },
    after: {
      application_status: "approved",
      publication_status: alsoPublish ? "published" : before.publication_status,
    },
  });

  for (const member of await memberEmails(providerId.data)) {
    await sendEmail(
      providerApprovedEmail({
        to: member.email,
        businessName: before.public_name as string,
        published: alsoPublish,
        userId: member.id,
      }),
    );
  }

  revalidatePath("/dashboard/admin/providers");
  revalidatePath("/providers");
  return {
    error: null,
    success: alsoPublish ? "Approved and published." : "Approved. Publish when ready.",
  };
}

export async function requestProviderChanges(
  _prev: ProviderFormState,
  formData: FormData,
): Promise<ProviderFormState> {
  const user = await requireRole(["admin"], "/dashboard/admin/providers");

  const providerId = uuid.safeParse(formData.get("providerId"));
  const notes = z
    .string()
    .trim()
    .min(10, "Say what needs changing")
    .max(2000)
    .safeParse(formData.get("notes"));

  if (!providerId.success) return { error: "That application could not be found." };
  if (!notes.success) {
    // "Changes requested" with no explanation is a dead end for the applicant.
    return { error: "Say what needs changing — the applicant reads this." };
  }

  const admin = createSupabaseAdminClient();
  const { data: provider } = await admin
    .from("providers")
    .select("id, public_name, application_status")
    .eq("id", providerId.data)
    .maybeSingle();

  if (!provider) return { error: "That application could not be found." };

  const { error } = await admin
    .from("providers")
    .update({
      application_status: "changes_requested",
      review_notes: notes.data,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
    })
    .eq("id", providerId.data);

  if (error) return { error: "Could not update that application." };

  await writeAudit({
    actorId: user.id,
    action: "provider.changes_requested",
    entityId: providerId.data,
    before: { application_status: provider.application_status },
    after: { application_status: "changes_requested", notes: notes.data },
  });

  for (const member of await memberEmails(providerId.data)) {
    await sendEmail(
      providerChangesRequestedEmail({
        to: member.email,
        businessName: provider.public_name as string,
        notes: notes.data,
        userId: member.id,
      }),
    );
  }

  revalidatePath("/dashboard/admin/providers");
  return { error: null, success: "Sent back with your notes." };
}

export async function rejectProvider(
  _prev: ProviderFormState,
  formData: FormData,
): Promise<ProviderFormState> {
  const user = await requireRole(["admin"], "/dashboard/admin/providers");

  const providerId = uuid.safeParse(formData.get("providerId"));
  const notes = z
    .string()
    .trim()
    .min(10, "Give a reason")
    .max(2000)
    .safeParse(formData.get("notes"));

  if (!providerId.success) return { error: "That application could not be found." };
  if (!notes.success) return { error: "Give a reason — the applicant is told." };

  const admin = createSupabaseAdminClient();
  const { data: provider } = await admin
    .from("providers")
    .select("id, public_name, application_status")
    .eq("id", providerId.data)
    .maybeSingle();

  if (!provider) return { error: "That application could not be found." };

  const { error } = await admin
    .from("providers")
    .update({
      application_status: "rejected",
      // Rejecting also unpublishes: an approved-then-rejected business must not
      // stay visible while its status says otherwise.
      publication_status: "archived",
      review_notes: notes.data,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
    })
    .eq("id", providerId.data);

  if (error) return { error: "Could not reject that application." };

  await writeAudit({
    actorId: user.id,
    action: "provider.rejected",
    entityId: providerId.data,
    before: { application_status: provider.application_status },
    after: { application_status: "rejected", notes: notes.data },
  });

  for (const member of await memberEmails(providerId.data)) {
    await sendEmail(
      providerRejectedEmail({
        to: member.email,
        businessName: provider.public_name as string,
        reason: notes.data,
        userId: member.id,
      }),
    );
  }

  revalidatePath("/dashboard/admin/providers");
  revalidatePath("/providers");
  return { error: null, success: "Rejected, and the applicant has been told why." };
}

/** Publish or unpublish an approved business. */
export async function setProviderPublication(
  _prev: ProviderFormState,
  formData: FormData,
): Promise<ProviderFormState> {
  const user = await requireRole(["admin"], "/dashboard/admin/providers");

  const providerId = uuid.safeParse(formData.get("providerId"));
  const status = z
    .enum(["published", "draft", "suspended", "archived"])
    .safeParse(formData.get("publicationStatus"));

  if (!providerId.success || !status.success) return { error: "That change is not valid." };

  const admin = createSupabaseAdminClient();
  const { data: before } = await admin
    .from("providers")
    .select("publication_status, application_status")
    .eq("id", providerId.data)
    .maybeSingle();

  if (!before) return { error: "That business could not be found." };

  const { error } = await admin
    .from("providers")
    .update({
      publication_status: status.data,
      ...(status.data === "suspended"
        ? { suspended_at: new Date().toISOString() }
        : { suspended_at: null, suspension_reason: null }),
    })
    .eq("id", providerId.data);

  if (error) {
    // The constraint, not this action, is what actually guarantees it.
    if (/published_requires_approval/i.test(error.message)) {
      return { error: "That business has not been approved yet, so it cannot be published." };
    }
    return { error: "Could not change that." };
  }

  await writeAudit({
    actorId: user.id,
    action: `provider.publication.${status.data}`,
    entityId: providerId.data,
    before: { publication_status: before.publication_status },
    after: { publication_status: status.data },
  });

  revalidatePath("/dashboard/admin/providers");
  revalidatePath("/providers");
  return { error: null, success: `Now ${status.data}.` };
}

/**
 * Record the outcome of reviewing one credential document.
 *
 * The public label is written by hand, not generated. A template would produce
 * a sentence nobody read before it was published, and the whole point is that a
 * person looked at a document and said exactly what they saw.
 */
export async function reviewCredential(
  _prev: ProviderFormState,
  formData: FormData,
): Promise<ProviderFormState> {
  const user = await requireRole(["admin"], "/dashboard/admin/providers");

  const credentialId = uuid.safeParse(formData.get("credentialId"));
  if (!credentialId.success) return { error: "That credential could not be found." };

  const parsed = credentialReviewSchema.safeParse({
    reviewStatus: formData.get("reviewStatus"),
    publicLabel: formData.get("publicLabel") ?? "",
    reviewNotes: formData.get("reviewNotes") ?? "",
  });

  if (!parsed.success) {
    return {
      error: null,
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: before } = await admin
    .from("provider_credentials")
    .select("id, provider_id, review_status, public_label")
    .eq("id", credentialId.data)
    .maybeSingle();

  if (!before) return { error: "That credential could not be found." };

  const { error } = await admin
    .from("provider_credentials")
    .update({
      review_status: parsed.data.reviewStatus,
      // A label only survives on a reviewed credential; anything else clears it,
      // so a rejected or expired document cannot leave a claim standing.
      public_label: parsed.data.reviewStatus === "reviewed" ? parsed.data.publicLabel : null,
      review_notes: parsed.data.reviewNotes || null,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
    })
    .eq("id", credentialId.data);

  if (error) {
    console.error("Could not review credential", { message: error.message });
    return { error: "Could not save that review." };
  }

  await writeAudit({
    actorId: user.id,
    action: "provider.credential_reviewed",
    entityId: before.provider_id as string,
    before: { status: before.review_status, label: before.public_label },
    after: { status: parsed.data.reviewStatus, label: parsed.data.publicLabel || null },
  });

  revalidatePath("/dashboard/admin/providers");
  revalidatePath("/providers");
  return { error: null, success: "Review recorded." };
}

/**
 * A short-lived link to a credential document, for a reviewer.
 *
 * Signed and expiring: the bucket is private, and this is the only way anything
 * comes out of it. The URL is good for five minutes, which is long enough to
 * open a PDF and short enough that a copied link is not a lasting leak.
 */
export async function getCredentialDocumentUrl(credentialId: string): Promise<string | null> {
  await requireRole(["admin"], "/dashboard/admin/providers");

  const admin = createSupabaseAdminClient();
  const { data: credential } = await admin
    .from("provider_credentials")
    .select("document_path")
    .eq("id", credentialId)
    .maybeSingle();

  const path = credential?.document_path as string | undefined;
  if (!path) return null;

  const { data, error } = await admin.storage
    .from("provider-credentials")
    .createSignedUrl(path, 300);

  if (error) {
    console.error("Could not sign credential URL", { message: error.message });
    return null;
  }

  return data?.signedUrl ?? null;
}
