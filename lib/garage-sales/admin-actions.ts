"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { sendEmail } from "@/lib/email/send";
import { garageSalePublishedEmail, garageSaleRejectedEmail } from "@/lib/email/templates";
import { geocodeAddress } from "@/lib/maps/geocode";
import type { AdminActionState } from "@/lib/requests/admin-actions";

/**
 * Administrator moderation of garage-sale listings.
 *
 * Approving does three things, in this order, and the order matters:
 *
 *   1. Geocode the address. This is the only place a sale ever gets a
 *      coordinate — a database trigger refuses one written by the poster.
 *   2. Store the exact pair. A second trigger derives the rounded public pair
 *      from it, so the ~1 km approximation cannot be skipped by forgetting to
 *      compute it here.
 *   3. Publish. `public_garage_sale_listings` then decides, per read, whether a
 *      visitor sees the exact pin or the rounded one, based on the reveal time
 *      the poster chose.
 *
 * A failed geocode does not block approval. The listing publishes with no pin
 * and stays perfectly usable — it still has a neighbourhood, a ZIP and, at
 * reveal time, a street address. Refusing to publish somebody's sale because
 * OpenStreetMap was slow would be the worse outcome.
 */

const uuid = z.uuid();

type SaleForApproval = {
  id: string;
  title: string;
  slug: string;
  status: string;
  address_line1: string;
  zip_code: string;
  contact_name: string | null;
  contact_email: string | null;
  address_reveal_at: string;
  exact_latitude: number | null;
  markets: { name: string; state_code: string } | null;
};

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
    entity_type: "garage_sale",
    entity_id: params.entityId,
    before_data: params.before ?? null,
    after_data: params.after ?? null,
  });
  if (error) console.error("Audit write failed", { action: params.action, message: error.message });
}

export async function approveGarageSale(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const user = await requireRole(["admin"], "/dashboard/admin/garage-sales");

  const saleId = uuid.safeParse(formData.get("saleId"));
  if (!saleId.success) return { error: "That listing could not be found." };

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("garage_sales")
    .select(
      "id, title, slug, status, address_line1, zip_code, contact_name, contact_email, " +
        "address_reveal_at, exact_latitude, market_id, markets(name, state_code)",
    )
    .eq("id", saleId.data)
    .maybeSingle();

  // The select string is assembled from two literals, which loses the inference
  // supabase-js does on a single template literal. The shape is asserted here
  // rather than restructuring the query for the type checker's benefit.
  const sale = data as unknown as SaleForApproval | null;

  if (!sale) return { error: "That listing could not be found." };
  if (sale.status !== "pending_review") {
    return { error: "That listing is not waiting for review." };
  }

  // Street, state and ZIP — no city. A sale's market is a metro
  // ("Dallas–Fort Worth"), which is not a city any geocoder can resolve and
  // would only muddy the query; the ZIP already pins the town.
  //
  // Only geocode if we do not already have a coordinate — re-approving a
  // listing should not send another request to a geocoder we are a guest of.
  const located =
    sale.exact_latitude === null
      ? await geocodeAddress({
          line1: sale.address_line1,
          state: sale.markets?.state_code,
          zip: sale.zip_code,
        })
      : null;

  const now = new Date().toISOString();
  const { error } = await admin
    .from("garage_sales")
    .update({
      status: "published",
      published_at: now,
      reviewed_at: now,
      moderated_by: user.id,
      rejection_reason: null,
      ...(located ? { exact_latitude: located.latitude, exact_longitude: located.longitude } : {}),
    })
    .eq("id", saleId.data)
    .eq("status", "pending_review");

  if (error) {
    console.error("Could not approve garage sale", { message: error.message });
    return { error: "Could not publish that listing." };
  }

  // Photos were reviewed on the same screen as the listing; they go live with it.
  await admin
    .from("garage_sale_media")
    .update({ moderation_status: "approved" })
    .eq("garage_sale_id", saleId.data)
    .eq("moderation_status", "pending");

  await writeAudit({
    actorId: user.id,
    action: "garage_sale.published",
    entityId: saleId.data,
    before: { status: sale.status },
    after: { status: "published", geocoded: Boolean(located) },
  });

  if (sale.contact_email) {
    await sendEmail(
      garageSalePublishedEmail({
        to: sale.contact_email,
        name: sale.contact_name ?? "there",
        title: sale.title,
        url: `/garage-sales/${sale.slug}`,
        revealAt: sale.address_reveal_at,
      }),
    );
  }

  revalidatePath("/dashboard/admin/garage-sales");
  revalidatePath("/garage-sales");
  revalidatePath("/map");

  return {
    error: null,
    success: located
      ? "Published, and pinned on the map."
      : "Published. The address would not geocode, so it has no map pin — everything else works.",
  };
}

export async function rejectGarageSale(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const user = await requireRole(["admin"], "/dashboard/admin/garage-sales");

  const saleId = uuid.safeParse(formData.get("saleId"));
  const reason = z
    .string()
    .trim()
    .min(10, "Give a reason")
    .max(1000)
    .safeParse(formData.get("reason"));

  if (!saleId.success) return { error: "That listing could not be found." };
  // A rejection with no reason is a dead end for the poster, who cannot then
  // fix whatever was wrong.
  if (!reason.success) return { error: "Give a reason — the poster is told exactly this." };

  const admin = createSupabaseAdminClient();
  const { data: sale } = await admin
    .from("garage_sales")
    .select("id, title, status, contact_name, contact_email")
    .eq("id", saleId.data)
    .maybeSingle();

  if (!sale) return { error: "That listing could not be found." };

  const { error } = await admin
    .from("garage_sales")
    .update({
      status: "rejected",
      rejection_reason: reason.data,
      reviewed_at: new Date().toISOString(),
      moderated_by: user.id,
      // A listing we have refused has no reason to keep holding the address.
      address_line1: "",
      address_line2: null,
      exact_latitude: null,
      exact_longitude: null,
    })
    .eq("id", saleId.data);

  if (error) {
    console.error("Could not reject garage sale", { message: error.message });
    return { error: "Could not reject that listing." };
  }

  await writeAudit({
    actorId: user.id,
    action: "garage_sale.rejected",
    entityId: saleId.data,
    before: { status: sale.status },
    after: { status: "rejected", reason: reason.data },
  });

  if (sale.contact_email) {
    await sendEmail(
      garageSaleRejectedEmail({
        to: sale.contact_email,
        name: sale.contact_name ?? "there",
        title: sale.title,
        reason: reason.data,
      }),
    );
  }

  revalidatePath("/dashboard/admin/garage-sales");
  return { error: null, success: "Rejected, and the poster has been told why." };
}

/**
 * Pull a published listing back down.
 *
 * For the case that only shows up after publication — a report, a duplicate, a
 * sale that turns out to be a shop. The address is erased on the way out, for
 * the same reason it is on rejection.
 */
export async function unpublishGarageSale(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const user = await requireRole(["admin"], "/dashboard/admin/garage-sales");

  const saleId = uuid.safeParse(formData.get("saleId"));
  const reason = z
    .string()
    .trim()
    .max(1000)
    .safeParse(formData.get("reason") ?? "");
  if (!saleId.success) return { error: "That listing could not be found." };

  const admin = createSupabaseAdminClient();
  const { data: sale } = await admin
    .from("garage_sales")
    .select("id, status")
    .eq("id", saleId.data)
    .maybeSingle();

  if (!sale) return { error: "That listing could not be found." };

  const { error } = await admin
    .from("garage_sales")
    .update({
      status: "canceled",
      rejection_reason: reason.success && reason.data ? reason.data : null,
      reviewed_at: new Date().toISOString(),
      moderated_by: user.id,
      address_line1: "",
      address_line2: null,
      exact_latitude: null,
      exact_longitude: null,
    })
    .eq("id", saleId.data);

  if (error) return { error: "Could not take that listing down." };

  await writeAudit({
    actorId: user.id,
    action: "garage_sale.unpublished",
    entityId: saleId.data,
    before: { status: sale.status },
    after: { status: "canceled" },
  });

  revalidatePath("/dashboard/admin/garage-sales");
  revalidatePath("/garage-sales");
  revalidatePath("/map");
  return { error: null, success: "Taken down." };
}
