"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/db/server";
import type { AdminActionState } from "@/lib/requests/admin-actions";

/**
 * Provider actions on their own leads.
 *
 * These write through the **session-bound** client, not the privileged one, so
 * row-level security decides whether the update lands. A provider updating
 * someone else's lead is refused by the database, not merely by the absence of
 * a button — and a trigger separately refuses any attempt to change which
 * business or request a lead belongs to.
 */

const uuid = z.uuid();

const nextStatus = z.enum(["viewed", "accepted", "declined", "contacted", "won", "lost", "closed"]);

export async function updateLeadStatus(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requireRole(["provider_member", "admin"], "/dashboard/provider/leads");

  const assignmentId = uuid.safeParse(formData.get("assignmentId"));
  const status = nextStatus.safeParse(formData.get("status"));

  if (!assignmentId.success) return { error: "That lead could not be found." };
  if (!status.success) return { error: "That is not a status we recognise." };

  const supabase = await createSupabaseServerClient();

  const patch: Record<string, unknown> = { status: status.data };
  // Stamp the first substantive response, so responsiveness can be measured
  // without guessing. Only set once — a later status change is not a new
  // response.
  if (["accepted", "declined", "contacted"].includes(status.data)) {
    patch.responded_at = new Date().toISOString();
  }
  if (["won", "lost", "closed", "declined"].includes(status.data)) {
    patch.closed_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("lead_assignments")
    .update(patch)
    .eq("id", assignmentId.data)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not update lead", { message: error.message });
    return { error: "Could not update that lead." };
  }

  // RLS denies an update by returning no rows rather than an error, so a null
  // result here means "not yours" — worth reporting honestly.
  if (!data) return { error: "That lead does not belong to your business." };

  revalidatePath("/dashboard/provider/leads");
  return { error: null, success: "Updated." };
}

/** Record that a provider has opened a lead for the first time. */
export async function markLeadViewed(assignmentId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("lead_assignments")
    .update({ status: "viewed", first_viewed_at: new Date().toISOString() })
    .eq("id", assignmentId)
    .eq("status", "assigned")
    .is("first_viewed_at", null);
}
