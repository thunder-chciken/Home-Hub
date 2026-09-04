import "server-only";

import { requireRole, requireUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { createSupabaseServerClient } from "@/lib/db/server";
import { features } from "@/lib/env/server";

/**
 * Reads of the private garage-sale table.
 *
 * Everything public goes through `lib/data/garage-sales.ts` and the narrow view
 * behind it. This module is the other side: the poster's own listings and the
 * moderation queue, both of which need the exact address that the public
 * surface has no column for.
 *
 * The owner query runs as the signed-in user, so row-level security is what
 * decides whose listings come back — not a `where owner_id = …` that a future
 * edit could drop. The admin queue uses the privileged client, but only after
 * `requireRole(["admin"])` has already refused everyone else.
 */

export type GarageSaleStatus =
  "draft" | "pending_review" | "published" | "rejected" | "canceled" | "expired";

export type OwnedGarageSale = {
  id: string;
  slug: string;
  title: string;
  status: GarageSaleStatus;
  marketName: string;
  stateCode: string;
  zipCode: string;
  neighborhood: string | null;
  addressLine1: string;
  startAt: string;
  endAt: string;
  addressRevealAt: string;
  rejectionReason: string | null;
  createdAt: string;
  itemCategories: string[];
};

type SaleRow = {
  id: string;
  slug: string;
  title: string;
  status: GarageSaleStatus;
  zip_code: string;
  neighborhood: string | null;
  address_line1: string;
  start_at: string;
  end_at: string;
  address_reveal_at: string;
  rejection_reason: string | null;
  created_at: string;
  markets: { name: string; state_code: string } | null;
  garage_sale_category_links: { garage_sale_categories: { name: string } | null }[] | null;
};

const SALE_COLUMNS =
  "id, slug, title, status, zip_code, neighborhood, address_line1, start_at, end_at, " +
  "address_reveal_at, rejection_reason, created_at, markets(name, state_code), " +
  "garage_sale_category_links(garage_sale_categories(name))";

function toOwned(row: SaleRow): OwnedGarageSale {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    status: row.status,
    marketName: row.markets?.name ?? "Unknown area",
    stateCode: row.markets?.state_code ?? "",
    zipCode: row.zip_code,
    neighborhood: row.neighborhood,
    addressLine1: row.address_line1,
    startAt: row.start_at,
    endAt: row.end_at,
    addressRevealAt: row.address_reveal_at,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at,
    itemCategories: (row.garage_sale_category_links ?? [])
      .map((link) => link.garage_sale_categories?.name)
      .filter((name): name is string => Boolean(name)),
  };
}

/** The signed-in poster's own listings, newest first. */
export async function listOwnGarageSales(): Promise<OwnedGarageSale[]> {
  if (!features.database) return [];
  await requireUser("/dashboard/homeowner/garage-sales");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("garage_sales")
    .select(SALE_COLUMNS)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Could not load your garage sales", { message: error.message });
    return [];
  }

  return (data as unknown as SaleRow[]).map(toOwned);
}

export type QueuedGarageSale = OwnedGarageSale & {
  description: string;
  addressLine2: string | null;
  accessNotes: string | null;
  publicContact: string | null;
  contactName: string | null;
  contactEmail: string | null;
  paymentMethods: string[];
  rainDate: string | null;
  submittedAt: string | null;
  hasCoordinates: boolean;
};

/**
 * The moderation queue.
 *
 * `draft` is deliberately absent: an anonymous listing sits there until the
 * poster clicks their confirmation link, and showing unconfirmed submissions to
 * a reviewer would waste their time on listings that may never be confirmed.
 */
export async function listGarageSaleQueue(
  statuses: GarageSaleStatus[] = ["pending_review", "published"],
): Promise<QueuedGarageSale[]> {
  if (!features.databaseAdmin) return [];
  await requireRole(["admin"], "/dashboard/admin/garage-sales");

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("garage_sales")
    .select(
      `${SALE_COLUMNS}, description, address_line2, access_notes, public_contact, ` +
        "contact_name, contact_email, payment_methods_json, rain_date, submitted_at, exact_latitude",
    )
    .in("status", statuses)
    .order("submitted_at", { ascending: true, nullsFirst: false })
    .limit(100);

  if (error) {
    console.error("Could not load the garage-sale queue", { message: error.message });
    return [];
  }

  return (data as unknown as (SaleRow & Record<string, unknown>)[]).map((row) => ({
    ...toOwned(row),
    description: (row.description as string) ?? "",
    addressLine2: (row.address_line2 as string | null) ?? null,
    accessNotes: (row.access_notes as string | null) ?? null,
    publicContact: (row.public_contact as string | null) ?? null,
    contactName: (row.contact_name as string | null) ?? null,
    contactEmail: (row.contact_email as string | null) ?? null,
    paymentMethods: (row.payment_methods_json as string[] | null) ?? [],
    rainDate: (row.rain_date as string | null) ?? null,
    submittedAt: (row.submitted_at as string | null) ?? null,
    hasCoordinates: row.exact_latitude !== null,
  }));
}
