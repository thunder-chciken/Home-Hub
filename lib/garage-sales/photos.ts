import "server-only";

import { randomUUID } from "node:crypto";

import sharp from "sharp";

import { createSupabaseAdminClient } from "@/lib/db/admin";
import { MAX_SALE_PHOTO_BYTES, MAX_SALE_PHOTOS } from "@/lib/validation/garage-sale";

/**
 * Garage-sale photos.
 *
 * The browser shrinks each photo before the form is sent; here every one is
 * decoded and re-encoded with sharp anyway. Re-encoding drops all metadata,
 * and that matters: a phone photo's EXIF block usually holds the GPS position
 * it was taken at, which for a garage sale is the poster's house. The address
 * is meant to stay private until the poster's chosen reveal time.
 *
 * Files live in the private 'garage-sale-media' bucket as <sale id>/<uuid>.webp
 * and are shown through short-lived signed URLs, only once the sale is
 * published (the admin approves photos together with the sale).
 */

const BUCKET = "garage-sale-media";
const SIGNED_SECONDS = 60 * 60;

export type PhotoCheck = { photos: Buffer[]; error: null } | { photos: null; error: string };

export async function readSalePhotos(formData: FormData): Promise<PhotoCheck> {
  const files = formData
    .getAll("photos")
    .filter((f): f is File => f instanceof File && f.size > 0);

  if (files.length > MAX_SALE_PHOTOS) {
    return { photos: null, error: `You can add up to ${MAX_SALE_PHOTOS} photos.` };
  }

  const photos: Buffer[] = [];
  for (const file of files) {
    if (file.size > MAX_SALE_PHOTO_BYTES) {
      return { photos: null, error: "One of the photos is too large. Try a smaller one." };
    }
    try {
      const out = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      photos.push(out);
    } catch {
      return { photos: null, error: "One of the photos couldn't be read. Try a JPG or PNG." };
    }
  }
  return { photos, error: null };
}

export async function saveSalePhotos(saleId: string, photos: Buffer[]): Promise<void> {
  if (photos.length === 0) return;
  const admin = createSupabaseAdminClient();
  const rows: { garage_sale_id: string; storage_path: string; display_order: number }[] = [];

  for (const [index, photo] of photos.entries()) {
    const path = `${saleId}/${randomUUID()}.webp`;
    const { error } = await admin.storage
      .from(BUCKET)
      .upload(path, photo, { contentType: "image/webp", upsert: false });
    if (error) {
      console.error("Could not upload garage sale photo", { message: error.message });
      continue;
    }
    rows.push({ garage_sale_id: saleId, storage_path: path, display_order: index });
  }

  if (rows.length) {
    const { error } = await admin.from("garage_sale_media").insert(rows);
    if (error) console.error("Could not record garage sale photos", { message: error.message });
  }
}

/**
 * Signed photo URLs per sale, in order. `approvedOnly` is for public pages;
 * the admin review page passes false so it can see what it is approving.
 */
export async function salePhotoUrls(
  saleIds: string[],
  { approvedOnly = true } = {},
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (saleIds.length === 0) return out;

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("garage_sale_media")
    .select("garage_sale_id, storage_path, display_order")
    .in("garage_sale_id", saleIds)
    .order("display_order");
  if (approvedOnly) query = query.eq("moderation_status", "approved");
  const { data, error } = await query;
  if (error || !data?.length) return out;

  const rows = data as { garage_sale_id: string; storage_path: string }[];
  const signed = await admin.storage.from(BUCKET).createSignedUrls(
    rows.map((r) => r.storage_path),
    SIGNED_SECONDS,
  );
  if (signed.error) return out;

  rows.forEach((row, i) => {
    const url = signed.data[i]?.signedUrl;
    if (!url) return;
    const list = out.get(row.garage_sale_id) ?? [];
    list.push(url);
    out.set(row.garage_sale_id, list);
  });
  return out;
}
