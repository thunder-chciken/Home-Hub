"use client";

/**
 * Realtor panel: reads and writes, straight from the browser to Supabase.
 *
 * Everything here runs as the signed-in user through the publishable key, so
 * row-level security in 0016_agent_listings.sql is the real gatekeeper: an
 * agent can only touch their own profile, listings and photos, and only an
 * admin can check a license or approve a listing (enforced by triggers, not
 * by this file).
 *
 * Photos are shrunk to WebP in the browser, then uploaded to the public
 * 'agent-media' bucket under <agent id>/<listing id>/<photo id>.webp.
 */
import { createSupabaseBrowserClient } from "@/lib/db/browser";

import type {
  Agent,
  Listing,
  ListingPhoto,
  PropertyType,
  ReviewState,
  StandardStatus,
} from "./types";

const BUCKET = "agent-media";

let client: ReturnType<typeof createSupabaseBrowserClient> | null = null;
const db = () => (client ??= createSupabaseBrowserClient());

/* ------------------------------------------------------------------ */
/* row shapes                                                          */

export type AgentRow = {
  id: string;
  full_name: string;
  brokerage: string;
  phone: string;
  email: string;
  license_number: string;
  bio: string;
  headshot_path: string | null;
  license_checked_at: string | null;
  created_at: string;
};

type PhotoRow = {
  id: string;
  storage_path: string;
  width: number;
  height: number;
  position: number;
};

export type ListingRow = {
  id: string;
  agent_id: string;
  listing_id: string;
  unparsed_address: string;
  town: string;
  postal_code: string;
  list_price_cents: number;
  bedrooms_total: number;
  bathrooms_total_integer: number;
  living_area: number;
  lot_size_acres: number | string | null;
  year_built: number | null;
  property_type: PropertyType;
  public_remarks: string;
  standard_status: StandardStatus;
  status_change_timestamp: string;
  virtual_tour_url: string;
  video_url: string;
  open_house_date: string | null;
  open_house_start: string | null;
  open_house_end: string | null;
  seller_consent_at: string;
  review: ReviewState;
  confirmed_at: string;
  created_at: string;
  updated_at: string;
  expires_at?: string;
  photos?: PhotoRow[];
  agent?: AgentRow | null;
};

const LISTING_SELECT = "*, photos:agent_listing_photos(id, storage_path, width, height, position)";
const LISTING_WITH_AGENT = `${LISTING_SELECT}, agent:agents(*)`;

export function publicUrl(path: string): string {
  return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

export function toAgent(r: AgentRow): Agent {
  return {
    id: r.id,
    fullName: r.full_name,
    brokerage: r.brokerage,
    phone: r.phone,
    email: r.email,
    licenseNumber: r.license_number,
    bio: r.bio,
    headshotUrl: r.headshot_path ? publicUrl(r.headshot_path) : null,
    verified: Boolean(r.license_checked_at),
    createdAt: r.created_at,
  };
}

/** "13:00:00" -> "13:00", the shape <input type="time"> wants. */
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");

export function toListing(r: ListingRow): Listing {
  return {
    ListingKey: r.id,
    agentId: r.agent_id,
    ListingId: r.listing_id,
    UnparsedAddress: r.unparsed_address,
    town: r.town,
    PostalCode: r.postal_code,
    ListPrice: Math.round(Number(r.list_price_cents) / 100),
    BedroomsTotal: r.bedrooms_total,
    BathroomsTotalInteger: r.bathrooms_total_integer,
    LivingArea: r.living_area,
    LotSizeAcres: r.lot_size_acres == null ? null : Number(r.lot_size_acres),
    YearBuilt: r.year_built,
    PropertyType: r.property_type,
    PublicRemarks: r.public_remarks,
    StandardStatus: r.standard_status,
    StatusChangeTimestamp: r.status_change_timestamp,
    VirtualTourURLUnbranded: r.virtual_tour_url,
    videoUrl: r.video_url,
    openHouseDate: r.open_house_date ?? "",
    openHouseStart: hhmm(r.open_house_start),
    openHouseEnd: hhmm(r.open_house_end),
    photos: [...(r.photos ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((p) => ({
        id: p.id,
        path: p.storage_path,
        url: publicUrl(p.storage_path),
        blob: null,
        width: p.width,
        height: p.height,
      })),
    sellerConsentAt: r.seller_consent_at,
    review: r.review,
    ModificationTimestamp: r.updated_at,
    confirmedAt: r.confirmed_at,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
  };
}

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what}: ${error?.message ?? "unknown error"}`);
}

/* ------------------------------------------------------------------ */
/* agents                                                              */

export async function currentUserId(): Promise<string | null> {
  const { data } = await db().auth.getUser();
  return data.user?.id ?? null;
}

/** The signed-in user's agent profile, or null if they haven't made one. */
export async function getAgent(): Promise<Agent | null> {
  const uid = await currentUserId();
  if (!uid) return null;
  const { data, error } = await db().from("agents").select("*").eq("id", uid).maybeSingle();
  if (error) fail("Could not load your profile", error);
  return data ? toAgent(data as AgentRow) : null;
}

export type AgentInput = Pick<
  Agent,
  "fullName" | "email" | "phone" | "licenseNumber" | "brokerage" | "bio"
>;

/**
 * Creates or updates the signed-in user's agent profile.
 * `headshot`: a new WebP to upload, null to remove it, undefined to keep it.
 */
export async function saveAgent(input: AgentInput, headshot?: Blob | null): Promise<Agent> {
  const uid = await currentUserId();
  if (!uid) throw new Error("Sign in first.");

  const row: Record<string, unknown> = {
    id: uid,
    full_name: input.fullName.trim(),
    brokerage: input.brokerage.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    license_number: input.licenseNumber.trim(),
    bio: input.bio.trim(),
  };

  if (headshot) {
    const path = `${uid}/headshot-${newKey()}.webp`;
    const up = await db()
      .storage.from(BUCKET)
      .upload(path, headshot, { contentType: "image/webp", upsert: false });
    if (up.error) fail("Could not upload your photo", up.error);
    row.headshot_path = path;
  } else if (headshot === null) {
    row.headshot_path = null;
  }

  const { data, error } = await db().from("agents").upsert(row).select("*").single();
  if (error) fail("Could not save your profile", error);
  return toAgent(data as AgentRow);
}

/* ------------------------------------------------------------------ */
/* listings                                                            */

/** The signed-in agent's own listings, newest first. */
export async function listListings(): Promise<Listing[]> {
  const uid = await currentUserId();
  if (!uid) return [];
  return listAgentListings(uid);
}

/** An agent's listings that the current visitor may see, newest first. */
export async function listAgentListings(agentId: string): Promise<Listing[]> {
  const { data, error } = await db()
    .from("agent_listings")
    .select(LISTING_SELECT)
    .eq("agent_id", agentId)
    .order("created_at", { ascending: false });
  if (error) fail("Could not load listings", error);
  return (data as ListingRow[]).map(toListing);
}

export async function getListing(
  id: string,
): Promise<{ listing: Listing; agent: Agent | null } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await db()
    .from("agent_listings")
    .select(LISTING_WITH_AGENT)
    .eq("id", id)
    .maybeSingle();
  if (error) fail("Could not load the listing", error);
  if (!data) return null;
  const row = data as ListingRow;
  return { listing: toListing(row), agent: row.agent ? toAgent(row.agent) : null };
}

/**
 * Creates or updates a listing and brings its photos in line with
 * `listing.photos`: new ones (with a blob) are uploaded, dropped ones are
 * deleted, and the order is saved. Review state is never written from here.
 */
export async function saveListing(listing: Listing): Promise<void> {
  const id = listing.ListingKey;
  const agentId = listing.agentId;

  const row = {
    id,
    agent_id: agentId,
    listing_id: listing.ListingId,
    unparsed_address: listing.UnparsedAddress,
    town: listing.town,
    postal_code: listing.PostalCode,
    list_price_cents: Math.round(listing.ListPrice * 100),
    bedrooms_total: listing.BedroomsTotal,
    bathrooms_total_integer: listing.BathroomsTotalInteger,
    living_area: listing.LivingArea,
    lot_size_acres: listing.LotSizeAcres,
    year_built: listing.YearBuilt,
    property_type: listing.PropertyType,
    public_remarks: listing.PublicRemarks,
    standard_status: listing.StandardStatus,
    virtual_tour_url: listing.VirtualTourURLUnbranded,
    video_url: listing.videoUrl,
    open_house_date: listing.openHouseDate || null,
    open_house_start: listing.openHouseStart || null,
    open_house_end: listing.openHouseEnd || null,
    seller_consent_at: listing.sellerConsentAt,
    confirmed_at: listing.confirmedAt,
  };
  const saved = await db().from("agent_listings").upsert(row);
  if (saved.error) fail("Could not save the listing", saved.error);

  await syncPhotos(agentId, id, listing.photos);
}

async function syncPhotos(agentId: string, listingId: string, photos: ListingPhoto[]) {
  const existing = await db()
    .from("agent_listing_photos")
    .select("id, storage_path")
    .eq("listing_id", listingId);
  if (existing.error) fail("Could not load photos", existing.error);

  const keep = new Set(photos.map((p) => p.id));
  const dropped = (existing.data as { id: string; storage_path: string }[]).filter(
    (p) => !keep.has(p.id),
  );
  if (dropped.length) {
    const del = await db()
      .from("agent_listing_photos")
      .delete()
      .in(
        "id",
        dropped.map((p) => p.id),
      );
    if (del.error) fail("Could not remove photos", del.error);
    await db()
      .storage.from(BUCKET)
      .remove(dropped.map((p) => p.storage_path));
  }

  const rows = [];
  for (const [position, p] of photos.entries()) {
    let path = p.path;
    if (!path) {
      if (!p.blob) continue;
      path = `${agentId}/${listingId}/${p.id}.webp`;
      const up = await db()
        .storage.from(BUCKET)
        .upload(path, p.blob, { contentType: "image/webp", upsert: true });
      if (up.error) fail(`Could not upload photo ${position + 1}`, up.error);
    }
    rows.push({
      id: p.id,
      listing_id: listingId,
      storage_path: path,
      width: p.width,
      height: p.height,
      position,
    });
  }
  if (rows.length) {
    const up = await db().from("agent_listing_photos").upsert(rows);
    if (up.error) fail("Could not save photos", up.error);
  }
}

/** Small updates from the listings list: status, "still for sale". */
export async function updateListing(
  id: string,
  patch: { standardStatus?: StandardStatus; confirmedAt?: string; expiresAt?: string },
): Promise<void> {
  const row: Record<string, unknown> = {};
  if (patch.standardStatus) row.standard_status = patch.standardStatus;
  if (patch.confirmedAt) row.confirmed_at = patch.confirmedAt;
  // The database clamps this to 180 days from today.
  if (patch.expiresAt) row.expires_at = patch.expiresAt;
  const { error } = await db().from("agent_listings").update(row).eq("id", id);
  if (error) fail("Could not update the listing", error);
}

export async function deleteListing(listing: Listing): Promise<void> {
  const { error } = await db().from("agent_listings").delete().eq("id", listing.ListingKey);
  if (error) fail("Could not take the listing down", error);
  const paths = listing.photos.map((p) => p.path).filter((p): p is string => Boolean(p));
  if (paths.length) await db().storage.from(BUCKET).remove(paths);
}

/* ------------------------------------------------------------------ */
/* Home Hub team (admins only: RLS and triggers refuse anyone else)    */

export type QueueItem = { listing: Listing; agent: Agent | null };

/** Listings not currently approved, across every agent, oldest first. */
export async function listReviewQueue(): Promise<QueueItem[]> {
  const { data, error } = await db()
    .from("agent_listings")
    .select(LISTING_WITH_AGENT)
    .neq("review", "approved")
    .order("created_at", { ascending: true });
  if (error) fail("Could not load the review queue", error);
  return (data as ListingRow[]).map((r) => ({
    listing: toListing(r),
    agent: r.agent ? toAgent(r.agent) : null,
  }));
}

/** Every agent whose license hasn't been checked yet. */
export async function listUncheckedAgents(): Promise<Agent[]> {
  const { data, error } = await db()
    .from("agents")
    .select("*")
    .is("license_checked_at", null)
    .order("created_at", { ascending: true });
  if (error) fail("Could not load agents", error);
  return (data as AgentRow[]).map(toAgent);
}

export async function setLicenseChecked(agentId: string, checked: boolean): Promise<void> {
  const uid = await currentUserId();
  const { error } = await db()
    .from("agents")
    .update(
      checked
        ? { license_checked_at: new Date().toISOString(), license_checked_by: uid }
        : { license_checked_at: null, license_checked_by: null },
    )
    .eq("id", agentId);
  if (error) fail("Could not update the license check", error);
}

export async function setReview(id: string, review: ReviewState): Promise<void> {
  const row: Record<string, unknown> = { review };
  // Approving counts as a fresh "still for sale".
  if (review === "approved") row.confirmed_at = new Date().toISOString();
  const { error } = await db().from("agent_listings").update(row).eq("id", id);
  if (error) fail("Could not update the listing", error);
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */

export function newKey(): string {
  return crypto.randomUUID();
}

/**
 * Shrinks a photo to WebP with its longest side at most `max` px. Phones
 * shoot 4000px+ JPEGs; 2048px is plenty for a full-screen gallery and keeps
 * each photo around 300-500 KB.
 */
export async function toWebp(
  file: Blob,
  max = 2048,
  quality = 0.82,
): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas support");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode"))),
      "image/webp",
      quality,
    ),
  );
  return { blob, width, height };
}

/* ------------------------------------------------------------------ */
/* stats                                                               */

export type DailyStat = {
  listingId: string;
  day: string; // YYYY-MM-DD, America/Chicago
  impressions: number;
  views: number;
  calls: number;
  texts: number;
  emails: number;
};

/** Daily counters for the given listings from `fromDay` on (RLS: own listings only). */
export async function listingStats(listingIds: string[], fromDay: string): Promise<DailyStat[]> {
  if (listingIds.length === 0) return [];
  const { data, error } = await db()
    .from("agent_listing_daily")
    .select("listing_id, day, impressions, views, calls, texts, emails")
    .in("listing_id", listingIds)
    .gte("day", fromDay)
    .order("day");
  if (error) fail("Could not load your stats", error);
  return (
    data as {
      listing_id: string;
      day: string;
      impressions: number;
      views: number;
      calls: number;
      texts: number;
      emails: number;
    }[]
  ).map((r) => ({
    listingId: r.listing_id,
    day: r.day,
    impressions: r.impressions,
    views: r.views,
    calls: r.calls,
    texts: r.texts,
    emails: r.emails,
  }));
}
