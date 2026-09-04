import "server-only";

import type { ProviderDraft } from "@/components/forms/provider-application-form";
import { createSupabaseAdminClient } from "@/lib/db/admin";
import { createSupabaseServerClient } from "@/lib/db/server";

/**
 * Reads for provider onboarding.
 *
 * A business reading its own record goes through the session-bound client, so
 * row-level security decides what comes back. Only the admin review queue uses
 * the privileged client, because a queue by definition spans every business —
 * and the caller has already proved it is an administrator.
 *
 * Note what is absent from every type below: `document_path`. Whether a
 * document exists is all any interface needs; the path itself never leaves the
 * server, and the file comes out only through a short-lived signed URL.
 */

export type ProviderCredential = {
  id: string;
  credentialType: string;
  name: string;
  identifier: string | null;
  issuingAuthority: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  hasDocument: boolean;
  reviewStatus: string;
  publicLabel: string | null;
  reviewNotes: string | null;
};

function embeddedName(value: unknown): string | null {
  const related = value as { name: string }[] | { name: string } | null;
  if (!related) return null;
  return Array.isArray(related) ? (related[0]?.name ?? null) : related.name;
}

function toCredential(row: Record<string, unknown>): ProviderCredential {
  return {
    id: row.id as string,
    credentialType: row.credential_type as string,
    name: row.name as string,
    identifier: (row.identifier as string | null) ?? null,
    issuingAuthority: (row.issuing_authority as string | null) ?? null,
    issuedAt: (row.issued_at as string | null) ?? null,
    expiresAt: (row.expires_at as string | null) ?? null,
    hasDocument: Boolean(row.document_path),
    reviewStatus: row.review_status as string,
    publicLabel: (row.public_label as string | null) ?? null,
    reviewNotes: (row.review_notes as string | null) ?? null,
  };
}

export async function getMyProviderDraft(providerId: string): Promise<ProviderDraft | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("providers")
    .select(
      `id, public_name, legal_name, tagline, description, primary_contact_name,
       public_phone, public_email, website_url, address_line1, address_city,
       address_state, address_zip, years_in_business, emergency_available,
       financing_available, show_public_address, warranty_information, payment_methods_json,
       application_status, publication_status, review_notes,
       provider_services(service_categories(slug)),
       provider_markets(market_id)`,
    )
    .eq("id", providerId)
    .maybeSingle();

  if (error || !data) return null;

  const categorySlugs = ((data.provider_services ?? []) as Record<string, unknown>[])
    .map((row) => {
      const related = row.service_categories as { slug: string }[] | { slug: string } | null;
      if (!related) return null;
      return Array.isArray(related) ? (related[0]?.slug ?? null) : related.slug;
    })
    .filter((slug): slug is string => Boolean(slug));

  return {
    id: data.id as string,
    publicName: (data.public_name as string) ?? "",
    legalName: (data.legal_name as string) ?? "",
    tagline: (data.tagline as string) ?? "",
    description: (data.description as string) ?? "",
    primaryContactName: (data.primary_contact_name as string) ?? "",
    publicPhone: (data.public_phone as string) ?? "",
    publicEmail: (data.public_email as string) ?? "",
    websiteUrl: (data.website_url as string) ?? "",
    addressLine1: (data.address_line1 as string) ?? "",
    addressCity: (data.address_city as string) ?? "",
    addressState: (data.address_state as string) ?? "",
    addressZip: (data.address_zip as string) ?? "",
    yearsInBusiness:
      data.years_in_business === null ? "" : String(data.years_in_business as number),
    emergencyAvailable: Boolean(data.emergency_available),
    financingAvailable: Boolean(data.financing_available),
    showPublicAddress: Boolean(data.show_public_address),
    warrantyInformation: (data.warranty_information as string) ?? "",
    categorySlugs,
    marketIds: ((data.provider_markets ?? []) as { market_id: string }[]).map(
      (row) => row.market_id,
    ),
    paymentMethods: (data.payment_methods_json as string[]) ?? [],
    applicationStatus: data.application_status as string,
    reviewNotes: (data.review_notes as string | null) ?? null,
  };
}

export async function getProviderStatus(providerId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("providers")
    .select("id, slug, public_name, application_status, publication_status, review_notes")
    .eq("id", providerId)
    .maybeSingle();
  return data;
}

/** Credentials for a business, as its own members see them. */
export async function listMyCredentials(providerId: string): Promise<ProviderCredential[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("provider_credentials")
    .select(
      `id, credential_type, name, identifier, issuing_authority, issued_at, expires_at,
       document_path, review_status, public_label, review_notes`,
    )
    .eq("provider_id", providerId)
    .order("credential_type");

  return (data ?? []).map(toCredential);
}

export type AdminProviderApplication = {
  id: string;
  slug: string;
  publicName: string;
  legalName: string;
  tagline: string | null;
  description: string;
  primaryContactName: string;
  publicPhone: string | null;
  publicEmail: string | null;
  websiteUrl: string | null;
  addressLine1: string | null;
  addressCity: string | null;
  addressState: string | null;
  addressZip: string | null;
  yearsInBusiness: number | null;
  emergencyAvailable: boolean;
  financingAvailable: boolean;
  applicationStatus: string;
  publicationStatus: string;
  submittedAt: string | null;
  agreementVersion: string | null;
  agreementAcceptedAt: string | null;
  reviewNotes: string | null;
  categories: string[];
  markets: string[];
  credentials: ProviderCredential[];
};

/** The review queue. The caller must already have proved it is an admin. */
export async function listProviderApplications(
  statuses: string[],
): Promise<AdminProviderApplication[]> {
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("providers")
    .select(
      `id, slug, public_name, legal_name, tagline, description, primary_contact_name,
       public_phone, public_email, website_url, address_line1, address_city, address_state,
       address_zip, years_in_business, emergency_available, financing_available,
       application_status, publication_status, submitted_at, agreement_version,
       agreement_accepted_at, review_notes,
       provider_services(service_categories(name)),
       provider_markets(markets(name)),
       provider_credentials(id, credential_type, name, identifier, issuing_authority,
                            issued_at, expires_at, document_path, review_status,
                            public_label, review_notes)`,
    )
    .in("application_status", statuses)
    .order("submitted_at", { ascending: true, nullsFirst: false });

  if (error) {
    console.error("Could not load provider applications", { message: error.message });
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id as string,
    slug: row.slug as string,
    publicName: row.public_name as string,
    legalName: row.legal_name as string,
    tagline: (row.tagline as string | null) ?? null,
    description: (row.description as string) ?? "",
    primaryContactName: (row.primary_contact_name as string) ?? "",
    publicPhone: (row.public_phone as string | null) ?? null,
    publicEmail: (row.public_email as string | null) ?? null,
    websiteUrl: (row.website_url as string | null) ?? null,
    addressLine1: (row.address_line1 as string | null) ?? null,
    addressCity: (row.address_city as string | null) ?? null,
    addressState: (row.address_state as string | null) ?? null,
    addressZip: (row.address_zip as string | null) ?? null,
    yearsInBusiness: (row.years_in_business as number | null) ?? null,
    emergencyAvailable: Boolean(row.emergency_available),
    financingAvailable: Boolean(row.financing_available),
    applicationStatus: row.application_status as string,
    publicationStatus: row.publication_status as string,
    submittedAt: (row.submitted_at as string | null) ?? null,
    agreementVersion: (row.agreement_version as string | null) ?? null,
    agreementAcceptedAt: (row.agreement_accepted_at as string | null) ?? null,
    reviewNotes: (row.review_notes as string | null) ?? null,
    categories: ((row.provider_services ?? []) as Record<string, unknown>[])
      .map((entry) => embeddedName(entry.service_categories))
      .filter((value): value is string => Boolean(value)),
    markets: ((row.provider_markets ?? []) as Record<string, unknown>[])
      .map((entry) => embeddedName(entry.markets))
      .filter((value): value is string => Boolean(value)),
    credentials: ((row.provider_credentials ?? []) as Record<string, unknown>[]).map(toCredential),
  }));
}
