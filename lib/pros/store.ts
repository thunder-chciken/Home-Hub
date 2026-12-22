"use client";

/**
 * Business panel: reads and writes straight from the browser to Supabase as
 * the signed-in user. Row-level security and the guard trigger in
 * 0018_pro_businesses.sql are the real gatekeepers: an owner only ever sees
 * and edits their own business, and only an admin can approve one.
 *
 * Ad photos and logos are shrunk to WebP in the browser, then uploaded to the
 * public 'pro-media' bucket under <owner id>/.
 */
import type { DailyStat } from "@/lib/agent-proto/store";
import { toWebp } from "@/lib/agent-proto/store";
import { createSupabaseBrowserClient } from "@/lib/db/browser";

import type { ProBusiness, ProInput, ProPlan, ProReview } from "./types";

const BUCKET = "pro-media";

let client: ReturnType<typeof createSupabaseBrowserClient> | null = null;
const db = () => (client ??= createSupabaseBrowserClient());

type Row = {
  id: string;
  slug: string;
  name: string;
  trade: string;
  phone: string;
  email: string;
  website: string;
  google_url: string;
  description: string;
  services: string[];
  towns: string[];
  license_number: string;
  insured: boolean;
  ad_path: string | null;
  logo_path: string | null;
  plan: ProPlan;
  review: ProReview;
  created_at: string;
};

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`${what}: ${error?.message ?? "unknown error"}`);
}

export function mediaUrl(path: string | null): string | null {
  return path ? db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl : null;
}

function toBusiness(r: Row): ProBusiness {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    trade: r.trade,
    phone: r.phone,
    email: r.email,
    website: r.website,
    googleUrl: r.google_url,
    description: r.description,
    services: r.services,
    towns: r.towns,
    licenseNumber: r.license_number,
    insured: r.insured,
    adUrl: mediaUrl(r.ad_path),
    logoUrl: mediaUrl(r.logo_path),
    plan: r.plan,
    review: r.review,
    createdAt: r.created_at,
  };
}

export async function currentUserId(): Promise<string | null> {
  const { data } = await db().auth.getUser();
  return data.user?.id ?? null;
}

/** The signed-in owner's business, or null if they haven't set one up. */
export async function getMyBusiness(): Promise<ProBusiness | null> {
  const id = await currentUserId();
  if (!id) return null;
  const { data, error } = await db().from("pro_businesses").select("*").eq("id", id).maybeSingle();
  if (error) fail("Could not load your business", error);
  return data ? toBusiness(data as Row) : null;
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "business";

async function upload(owner: string, name: string, blob: Blob): Promise<string> {
  // A new file name each time so browsers and the CDN never show a stale picture.
  const path = `${owner}/${name}-${Date.now().toString(36)}.webp`;
  const { error } = await db()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: "image/webp", upsert: true });
  if (error) fail("Could not upload the picture", error);
  return path;
}

/** Creates or updates the owner's business. New pictures are uploaded first. */
export async function saveBusiness(
  input: ProInput,
  pictures: { ad?: Blob | null; logo?: Blob | null } = {},
): Promise<ProBusiness> {
  const owner = await currentUserId();
  if (!owner) throw new Error("Sign in first.");

  const existing = await getMyBusiness();
  const row: Record<string, unknown> = {
    name: input.name.trim(),
    trade: input.trade,
    phone: input.phone.trim(),
    email: input.email.trim(),
    website: input.website.trim(),
    google_url: input.googleUrl.trim(),
    description: input.description.trim(),
    services: input.services,
    towns: input.towns,
    license_number: input.licenseNumber.trim(),
    insured: input.insured,
    plan: input.plan,
  };
  if (pictures.ad) {
    const { blob } = await toWebp(pictures.ad, 1600, 0.84);
    row.ad_path = await upload(owner, "ad", blob);
  }
  if (pictures.logo) {
    const { blob } = await toWebp(pictures.logo, 400, 0.9);
    row.logo_path = await upload(owner, "logo", blob);
  }

  if (existing) {
    const { data, error } = await db()
      .from("pro_businesses")
      .update(row)
      .eq("id", owner)
      .select("*")
      .single();
    if (error) fail("Could not save your business", error);
    return toBusiness(data as Row);
  }

  const slug = `${slugify(input.name)}-${crypto.randomUUID().slice(0, 4)}`;
  const { data, error } = await db()
    .from("pro_businesses")
    .insert({ ...row, id: owner, slug })
    .select("*")
    .single();
  if (error) fail("Could not set up your business", error);
  return toBusiness(data as Row);
}

export async function setPlan(plan: ProPlan): Promise<void> {
  const owner = await currentUserId();
  if (!owner) throw new Error("Sign in first.");
  const { error } = await db().from("pro_businesses").update({ plan }).eq("id", owner);
  if (error) fail("Could not change your plan", error);
}

/* ------------------------------------------------------------------ */
/* stats                                                               */

/**
 * Daily counts for one business, shaped like the agent stats rows so the
 * same dashboard draws them: seen on a town page → impressions, profile
 * opens → views, website taps → emails.
 */
export async function businessStats(businessId: string, fromDay: string): Promise<DailyStat[]> {
  const { data, error } = await db().rpc("pro_business_daily", {
    p_business: businessId,
    p_from: fromDay,
  });
  if (error) fail("Could not load your stats", error);
  const byDay = new Map<string, DailyStat>();
  for (const r of (data ?? []) as { day: string; event: string; n: number | string }[]) {
    const d = byDay.get(r.day) ?? {
      listingId: businessId,
      day: r.day,
      impressions: 0,
      views: 0,
      calls: 0,
      texts: 0,
      emails: 0,
    };
    const n = Number(r.n);
    if (r.event === "view") d.impressions += n;
    else if (r.event === "profile") d.views += n;
    else if (r.event === "call") d.calls += n;
    else if (r.event === "text") d.texts += n;
    else if (r.event === "website") d.emails += n;
    byDay.set(r.day, d);
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/* ------------------------------------------------------------------ */
/* Home Hub team                                                       */

export async function listAllBusinesses(): Promise<ProBusiness[]> {
  const { data, error } = await db()
    .from("pro_businesses")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) fail("Could not load businesses", error);
  return (data as Row[]).map(toBusiness);
}

export async function setBusinessReview(id: string, review: ProReview): Promise<void> {
  const { error } = await db().from("pro_businesses").update({ review }).eq("id", id);
  if (error) fail("Could not update the business", error);
}
