"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { siteConfig } from "@/lib/config/site";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { sendEmail } from "@/lib/email/send";
import {
  leadAssignedEmail,
  requestMatchedEmail,
  requestRejectedEmail,
} from "@/lib/email/templates";
import { countActiveAssignments, MAX_ACTIVE_ASSIGNMENTS } from "@/lib/matching/eligibility";

/**
 * Administrator actions on the service-request queue.
 *
 * Every one of these starts with `requireRole(["admin"])`. That check is the
 * application's; the database has its own, so a missed check here still cannot
 * hand a non-admin the ability to assign a lead. Both exist on purpose.
 *
 * Every privileged action writes an audit entry (spec §13).
 */

export type AdminActionState = { error: string | null; success?: string };

async function writeAudit(params: {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
}) {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("audit_logs").insert({
    actor_user_id: params.actorId,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId,
    before_data: params.before ?? null,
    after_data: params.after ?? null,
  });
  // An audit failure must be visible, but must not silently undo the action it
  // was recording — the caller has already committed.
  if (error) console.error("Audit write failed", { action: params.action, message: error.message });
}

const uuid = z.uuid();

export async function approveRequest(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const user = await requireRole(["admin"], "/dashboard/admin/requests");

  const requestId = uuid.safeParse(formData.get("requestId"));
  if (!requestId.success) return { error: "That request could not be found." };

  const admin = createSupabaseAdminClient();
  const { data: before } = await admin
    .from("service_requests")
    .select("status")
    .eq("id", requestId.data)
    .maybeSingle();

  if (!before) return { error: "That request could not be found." };
  if (before.status !== "pending_review") {
    return { error: `This request is ${before.status.replace("_", " ")}, not awaiting review.` };
  }

  const { error } = await admin
    .from("service_requests")
    .update({
      status: "approved",
      approved_at: new Date().toISOString(),
      approved_by: user.id,
    })
    .eq("id", requestId.data)
    .eq("status", "pending_review");

  if (error) return { error: "Could not approve the request." };

  await writeAudit({
    actorId: user.id,
    action: "service_request.approved",
    entityType: "service_request",
    entityId: requestId.data,
    before: { status: before.status },
    after: { status: "approved" },
  });

  revalidatePath("/dashboard/admin/requests");
  return { error: null, success: "Approved. You can now assign providers." };
}

export async function rejectRequest(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const user = await requireRole(["admin"], "/dashboard/admin/requests");

  const requestId = uuid.safeParse(formData.get("requestId"));
  const reason = z
    .string()
    .trim()
    .min(5, "Give a reason")
    .max(500)
    .safeParse(formData.get("reason"));

  if (!requestId.success) return { error: "That request could not be found." };
  if (!reason.success) {
    // The reason is emailed to the homeowner, so it cannot be blank.
    return { error: "Give a short reason — it is sent to the homeowner." };
  }

  const admin = createSupabaseAdminClient();
  const { data: request } = await admin
    .from("service_requests")
    .select("id, status, title, contact_name, contact_email, homeowner_id")
    .eq("id", requestId.data)
    .maybeSingle();

  if (!request) return { error: "That request could not be found." };

  const { error } = await admin
    .from("service_requests")
    .update({
      status: "rejected",
      rejection_reason: reason.data,
      closed_at: new Date().toISOString(),
    })
    .eq("id", requestId.data);

  if (error) return { error: "Could not reject the request." };

  await writeAudit({
    actorId: user.id,
    action: "service_request.rejected",
    entityType: "service_request",
    entityId: requestId.data,
    before: { status: request.status },
    after: { status: "rejected", reason: reason.data },
  });

  await sendEmail(
    requestRejectedEmail({
      to: request.contact_email,
      name: request.contact_name,
      title: request.title,
      reason: reason.data,
      userId: request.homeowner_id,
    }),
  );

  revalidatePath("/dashboard/admin/requests");
  return { error: null, success: "Rejected, and the homeowner has been told why." };
}

/**
 * Assign a request to one provider.
 *
 * The three-provider cap is checked here so the administrator gets a clear
 * message, and enforced again by a database trigger so it holds even if this
 * check were wrong or bypassed. The trigger is the guarantee; this is the
 * explanation.
 */
export async function assignProvider(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const user = await requireRole(["admin"], "/dashboard/admin/requests");

  const requestId = uuid.safeParse(formData.get("requestId"));
  const providerId = uuid.safeParse(formData.get("providerId"));
  if (!requestId.success || !providerId.success)
    return { error: "That provider could not be found." };

  const admin = createSupabaseAdminClient();

  const { data: request } = await admin
    .from("service_requests")
    .select(
      "id, status, title, zip_code, contact_name, contact_email, homeowner_id, category_id, market_id",
    )
    .eq("id", requestId.data)
    .maybeSingle();

  if (!request) return { error: "That request could not be found." };
  if (!["approved", "matched", "in_progress"].includes(request.status)) {
    return { error: "Approve the request before assigning providers." };
  }

  const active = await countActiveAssignments(requestId.data);
  if (active >= MAX_ACTIVE_ASSIGNMENTS) {
    return {
      error: `This request already has ${MAX_ACTIVE_ASSIGNMENTS} active providers. Decline one before adding another.`,
    };
  }

  const reason = (formData.get("assignmentReason")?.toString() ?? "").trim();

  const { error } = await admin.from("lead_assignments").insert({
    request_id: requestId.data,
    provider_id: providerId.data,
    assigned_by: user.id,
    assignment_reason: reason || "Matched on category and service area",
  });

  if (error) {
    if (/more than three/i.test(error.message)) {
      return { error: "The database refused: a request cannot go to more than three providers." };
    }
    if (/duplicate key/i.test(error.message)) {
      return { error: "That provider is already assigned to this request." };
    }
    console.error("Could not assign provider", { message: error.message });
    return { error: "Could not assign that provider." };
  }

  await admin
    .from("service_requests")
    .update({ status: "matched" })
    .eq("id", requestId.data)
    .eq("status", "approved");

  await writeAudit({
    actorId: user.id,
    action: "lead.assigned",
    entityType: "service_request",
    entityId: requestId.data,
    after: { providerId: providerId.data, reason },
  });

  // Tell the provider's members. Notification failure must not roll back an
  // assignment that has already happened.
  const [{ data: provider }, { data: members }, { data: category }, { data: market }] =
    await Promise.all([
      admin.from("providers").select("public_name").eq("id", providerId.data).maybeSingle(),
      admin.from("provider_members").select("user_id").eq("provider_id", providerId.data),
      admin.from("service_categories").select("name").eq("id", request.category_id).maybeSingle(),
      admin.from("markets").select("name").eq("id", request.market_id).maybeSingle(),
    ]);

  const marketName = (market?.name as string) ?? "your area";

  if (members?.length) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, email")
      .in(
        "id",
        members.map((member) => member.user_id as string),
      );

    for (const profile of profiles ?? []) {
      await sendEmail(
        leadAssignedEmail({
          to: profile.email as string,
          providerName: (provider?.public_name as string) ?? "Provider",
          categoryName: (category?.name as string) ?? "Home service",
          marketName: marketName,
          zipCode: request.zip_code,
          leadsUrl: `${siteConfig.url}/dashboard/provider/leads`,
          userId: profile.id as string,
        }),
      );
    }
  }

  revalidatePath("/dashboard/admin/requests");
  revalidatePath("/dashboard/provider/leads");
  return { error: null, success: `Assigned to ${provider?.public_name ?? "the provider"}.` };
}

/** Tell the homeowner which providers received their request. */
export async function notifyHomeownerOfMatches(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const user = await requireRole(["admin"], "/dashboard/admin/requests");

  const requestId = uuid.safeParse(formData.get("requestId"));
  if (!requestId.success) return { error: "That request could not be found." };

  const admin = createSupabaseAdminClient();

  const { data: request } = await admin
    .from("service_requests")
    .select("id, title, contact_name, contact_email, homeowner_id")
    .eq("id", requestId.data)
    .maybeSingle();

  if (!request) return { error: "That request could not be found." };

  const { data: assignments } = await admin
    .from("lead_assignments")
    .select("providers(public_name)")
    .eq("request_id", requestId.data);

  // PostgREST types an embedded relation as an array even when the foreign key
  // makes it at most one row, so normalise rather than assert.
  const names = (assignments ?? [])
    .flatMap((row) => {
      const related = row.providers as { public_name: string }[] | { public_name: string } | null;
      if (!related) return [];
      return Array.isArray(related) ? related : [related];
    })
    .map((provider) => provider.public_name)
    .filter((name): name is string => Boolean(name));

  if (names.length === 0) return { error: "Assign at least one provider first." };

  await sendEmail(
    requestMatchedEmail({
      to: request.contact_email,
      name: request.contact_name,
      title: request.title,
      providerNames: names,
      userId: request.homeowner_id,
    }),
  );

  await writeAudit({
    actorId: user.id,
    action: "service_request.homeowner_notified",
    entityType: "service_request",
    entityId: requestId.data,
    after: { providers: names },
  });

  revalidatePath("/dashboard/admin/requests");
  return { error: null, success: `Told the homeowner about ${names.length} provider(s).` };
}
