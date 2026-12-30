"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getCurrentUser, requireUser } from "@/lib/auth/session";
import { issueVerificationToken } from "@/lib/auth/tokens";
import { siteConfig } from "@/lib/config/site";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { createSupabaseServerClient } from "@/lib/db/server";
import { sendEmail } from "@/lib/email/send";
import { garageSaleReceivedEmail, verifyGarageSaleEmail } from "@/lib/email/templates";
import { features } from "@/lib/env/server";
import { readSalePhotos, saveSalePhotos } from "@/lib/garage-sales/photos";
import { checkRateLimit } from "@/lib/rate-limit";
import { slugify, zonedTimeToUtc } from "@/lib/utils";
import { VERIFICATION_HOURS } from "@/lib/validation/service-request";
import { garageSaleSchema, resolveRevealAt } from "@/lib/validation/garage-sale";

export type GarageSaleFormState = {
  error: string | null;
  fieldErrors?: Record<string, string[]>;
};

/**
 * Post a garage sale.
 *
 * Mirrors the service-request flow, and for the same reason: a signed-in
 * poster's address is already verified, an anonymous one's is not, and nothing
 * is published until we know the email is real.
 *
 *   Signed in  → `pending_review`, straight into the moderation queue.
 *   Anonymous  → `draft`, and nothing happens until the emailed link is
 *                clicked. `garage_sale_status` has no `pending_verification`
 *                member, and `draft` is the right resting place anyway: it is
 *                absent from every public view and from the review queue, so an
 *                unconfirmed listing is invisible to visitors and to reviewers
 *                alike.
 *
 * The exact address is stored from the first moment, and it is private from the
 * first moment. `public_garage_sale_listings` decides what a visitor sees, and
 * that decision is made in SQL — this file never has to remember to withhold
 * anything.
 */
export async function submitGarageSale(
  _prev: GarageSaleFormState,
  formData: FormData,
): Promise<GarageSaleFormState> {
  if (!features.databaseAdmin) {
    return { error: "Garage sales cannot be posted in this environment yet." };
  }

  const parsed = garageSaleSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    marketId: formData.get("marketId"),
    addressLine1: formData.get("addressLine1"),
    addressLine2: formData.get("addressLine2") ?? "",
    zipCode: formData.get("zipCode"),
    neighborhood: formData.get("neighborhood") ?? "",
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate") ?? "",
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
    rainDate: formData.get("rainDate") ?? "",
    revealOption: formData.get("revealOption"),
    itemCategories: formData.getAll("itemCategories").map(String),
    paymentMethods: formData.getAll("paymentMethods").map(String),
    accessNotes: formData.get("accessNotes") ?? "",
    publicContact: formData.get("publicContact") ?? "",
    website: formData.get("website") ?? "",
    contactName: formData.get("contactName"),
    contactEmail: formData.get("contactEmail"),
    rulesAccepted: formData.get("rulesAccepted") ?? false,
  });

  if (!parsed.success) {
    return {
      error: "Some details need another look.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  }

  const input = parsed.data;

  // A filled honeypot is automated. The friendly reply is deliberate: telling a
  // bot it was detected teaches whoever wrote it how to get past next time.
  if (input.website) redirect("/garage-sales/posted?state=verify");

  const limit = await checkRateLimit({
    table: "garage_sales",
    column: "contact_email",
    value: input.contactEmail,
    windowMinutes: 60,
    max: 4,
  });

  if (!limit.allowed) {
    return {
      error: "That is a lot of listings from one address in a short time. Give it an hour.",
    };
  }

  // Entered as wall-clock time, stored as UTC. `zonedTimeToUtc` asks the zone
  // for its offset at that date rather than assuming one, so a summer sale is
  // not published an hour late. Both states are Central today; the timezone
  // becomes a per-market value the day coverage crosses one.
  const startAt = zonedTimeToUtc(input.startDate, input.startTime, siteConfig.coverage.timeZone);
  // A multi-day sale keeps the same hours each day and ends on its last day.
  const endAt = zonedTimeToUtc(
    input.endDate || input.startDate,
    input.endTime,
    siteConfig.coverage.timeZone,
  );
  const revealAt = resolveRevealAt(input.revealOption, startAt);

  // Photos are checked before anything is saved, so a bad file never leaves a
  // half-made listing behind.
  const photoCheck = await readSalePhotos(formData);
  if (photoCheck.error !== null) return { error: photoCheck.error };

  const user = await getCurrentUser();
  const admin = createSupabaseAdminClient();

  const slug = await uniqueSlug(input.title);

  const { data: created, error } = await admin
    .from("garage_sales")
    .insert({
      owner_id: user?.id ?? null,
      slug,
      title: input.title,
      description: input.description,
      market_id: input.marketId,
      address_line1: input.addressLine1,
      address_line2: input.addressLine2 || null,
      zip_code: input.zipCode,
      neighborhood: input.neighborhood || null,
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      rain_date: input.rainDate || null,
      // Never later than the end of the sale — the database has a constraint
      // saying so, and an address released after everyone has gone home would
      // be pure downside.
      address_reveal_at: new Date(Math.min(revealAt.getTime(), endAt.getTime())).toISOString(),
      payment_methods_json: input.paymentMethods,
      access_notes: input.accessNotes || null,
      // `public_contact` is printed on the listing. It gets what the poster
      // typed into the field labelled as public, and nothing else — defaulting
      // it to their contact email would publish an address they only gave us so
      // we could send them a confirmation link.
      public_contact: input.publicContact || null,
      contact_name: input.contactName,
      contact_email: input.contactEmail,
      status: user ? "pending_review" : "draft",
      submitted_at: user ? new Date().toISOString() : null,
    })
    .select("id")
    .single();

  if (error) {
    if (/states we serve|location is in|location is required/i.test(error.message)) {
      return {
        error: null,
        fieldErrors: { zipCode: [`We cover ${siteConfig.coverage.label}.`] },
      };
    }
    console.error("Could not create garage sale", { message: error.message });
    return { error: "Something went wrong saving your listing. Try again in a moment." };
  }

  const saleId = created.id as string;
  await linkItemCategories(saleId, input.itemCategories);
  await saveSalePhotos(saleId, photoCheck.photos);

  if (user) {
    await sendEmail(
      garageSaleReceivedEmail({
        to: input.contactEmail,
        name: input.contactName,
        title: input.title,
        userId: user.id,
      }),
    );
    redirect("/garage-sales/posted?state=received");
  }

  const token = await issueVerificationToken({
    purpose: "garage_sale",
    email: input.contactEmail,
    entityId: saleId,
    ttlHours: VERIFICATION_HOURS,
  });

  await sendEmail(
    verifyGarageSaleEmail({
      to: input.contactEmail,
      name: input.contactName,
      title: input.title,
      verifyUrl: `${siteConfig.url}/garage-sales/verify?token=${encodeURIComponent(token)}`,
      expiresInHours: VERIFICATION_HOURS,
    }),
  );

  redirect("/garage-sales/posted?state=verify");
}

async function uniqueSlug(title: string): Promise<string> {
  const admin = createSupabaseAdminClient();
  const root = slugify(title).slice(0, 60) || "garage-sale";

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = attempt === 0 ? root : `${root}-${attempt + 1}`;
    const { data } = await admin
      .from("garage_sales")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();
    if (!data) return candidate;
  }
  return `${root}-${randomUUID().slice(0, 8)}`;
}

async function linkItemCategories(saleId: string, names: string[]) {
  if (names.length === 0) return;
  const admin = createSupabaseAdminClient();

  const { data: categories } = await admin
    .from("garage_sale_categories")
    .select("id, name")
    .in("name", names);

  for (const category of categories ?? []) {
    await admin
      .from("garage_sale_category_links")
      .insert({ garage_sale_id: saleId, category_id: category.id })
      .select("garage_sale_id")
      .maybeSingle();
  }
}

/**
 * Cancel a listing.
 *
 * Runs as the poster, so row-level security decides whether it is theirs. The
 * exact address is erased at the same time: a cancelled sale has no reason to
 * keep holding somebody's address, and "cancelled" should mean the data is gone
 * rather than merely hidden.
 */
export async function cancelGarageSale(
  _prev: GarageSaleFormState,
  formData: FormData,
): Promise<GarageSaleFormState> {
  await requireUser("/dashboard/homeowner/garage-sales");

  const saleId = z.uuid().safeParse(formData.get("saleId"));
  if (!saleId.success) return { error: "That listing could not be found." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("garage_sales")
    .update({
      status: "canceled",
      address_line1: "",
      address_line2: null,
      exact_latitude: null,
      exact_longitude: null,
    })
    .eq("id", saleId.data)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not cancel garage sale", { message: error.message });
    return { error: "Could not cancel that listing." };
  }
  if (!data) return { error: "That listing does not belong to you." };

  revalidatePath("/dashboard/homeowner/garage-sales");
  revalidatePath("/garage-sales");
  revalidatePath("/map");
  return { error: null };
}

/** Change when the exact address becomes visible. The poster's call, always. */
export async function updateRevealTime(
  _prev: GarageSaleFormState,
  formData: FormData,
): Promise<GarageSaleFormState> {
  await requireUser("/dashboard/homeowner/garage-sales");

  const saleId = z.uuid().safeParse(formData.get("saleId"));
  const option = z
    .enum(["12h", "24h", "start", "approved"])
    .safeParse(formData.get("revealOption"));

  if (!saleId.success || !option.success) return { error: "That change is not valid." };

  const supabase = await createSupabaseServerClient();
  const { data: sale } = await supabase
    .from("garage_sales")
    .select("id, start_at, end_at")
    .eq("id", saleId.data)
    .maybeSingle();

  if (!sale) return { error: "That listing does not belong to you." };

  const startAt = new Date(sale.start_at as string);
  const endAt = new Date(sale.end_at as string);
  const revealAt = resolveRevealAt(option.data, startAt);

  const { error } = await supabase
    .from("garage_sales")
    .update({
      address_reveal_at: new Date(Math.min(revealAt.getTime(), endAt.getTime())).toISOString(),
    })
    .eq("id", saleId.data);

  if (error) return { error: "Could not change that." };

  revalidatePath("/dashboard/homeowner/garage-sales");
  revalidatePath("/map");
  return { error: null };
}
