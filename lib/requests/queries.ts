import "server-only";

import { createSupabaseAdminClient } from "@/lib/db/admin";
import { createSupabaseServerClient } from "@/lib/db/server";

/**
 * Reads for the request dashboards.
 *
 * The homeowner and provider queries use the **session-bound** client, so
 * row-level security decides what comes back. That is deliberate: if the
 * policies were wrong, these queries would return nothing rather than quietly
 * over-sharing, and the integration tests exercise exactly this path.
 *
 * Only the admin queue uses the privileged client, because a moderation queue
 * by definition spans everybody's rows — and the caller has already proved it
 * is an administrator.
 */

export type RequestStatus =
  | "draft"
  | "pending_verification"
  | "pending_review"
  | "approved"
  | "matched"
  | "in_progress"
  | "completed"
  | "canceled"
  | "rejected";

export type LeadStatus =
  "assigned" | "viewed" | "accepted" | "declined" | "contacted" | "won" | "lost" | "closed";

export type HomeownerRequest = {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  urgency: string;
  zipCode: string;
  marketName: string;
  createdAt: string;
  rejectionReason: string | null;
  categoryName: string;
  /** Who received it, and why — the homeowner is entitled to know (spec §9.1). */
  assignments: {
    providerName: string;
    assignedAt: string;
    status: LeadStatus;
    reason: string | null;
  }[];
};

function embeddedOne<T>(value: T[] | T | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function listHomeownerRequests(): Promise<HomeownerRequest[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("service_requests")
    .select(
      `id, title, description, status, urgency, zip_code, created_at, rejection_reason,
       service_categories(name), markets(name),
       lead_assignments(assigned_at, status, assignment_reason, providers(public_name))`,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Could not load homeowner requests", { message: error.message });
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id as string,
    title: row.title as string,
    description: row.description as string,
    status: row.status as RequestStatus,
    urgency: row.urgency as string,
    zipCode: row.zip_code as string,
    marketName: embeddedOne(row.markets as { name: string }[] | null)?.name ?? "",
    createdAt: row.created_at as string,
    rejectionReason: row.rejection_reason as string | null,
    categoryName:
      embeddedOne(row.service_categories as { name: string }[] | null)?.name ?? "Service",
    assignments: ((row.lead_assignments ?? []) as Record<string, unknown>[]).map((assignment) => ({
      providerName:
        embeddedOne(assignment.providers as { public_name: string }[] | null)?.public_name ??
        "Provider",
      assignedAt: assignment.assigned_at as string,
      status: assignment.status as LeadStatus,
      reason: (assignment.assignment_reason as string | null) ?? null,
    })),
  }));
}

export type ProviderLead = {
  assignmentId: string;
  requestId: string;
  status: LeadStatus;
  assignedAt: string;
  firstViewedAt: string | null;
  respondedAt: string | null;
  providerName: string;
  title: string;
  description: string;
  categoryName: string;
  urgency: string;
  preferredDate: string | null;
  zipCode: string;
  marketName: string;
  neighborhood: string | null;
  /** Private homeowner details — visible only because of this assignment. */
  addressLine1: string | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  preferredContact: string;
};

/**
 * Leads assigned to the businesses this user belongs to.
 *
 * Read through the user's own session, so RLS is what limits it. There is no
 * `provider_id` filter in this query at all — the policy supplies the boundary,
 * and adding a redundant filter here would hide a policy regression rather than
 * expose it.
 */
export async function listProviderLeads(): Promise<ProviderLead[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("lead_assignments")
    .select(
      `id, request_id, status, assigned_at, first_viewed_at, responded_at,
       providers(public_name),
       service_requests(
         title, description, urgency, preferred_date, zip_code, neighborhood,
         address_line1, contact_name, contact_email, contact_phone, preferred_contact,
         service_categories(name), markets(name)
       )`,
    )
    .order("assigned_at", { ascending: false });

  if (error) {
    console.error("Could not load provider leads", { message: error.message });
    return [];
  }

  return (data ?? [])
    .map((row) => {
      const request = embeddedOne(row.service_requests as Record<string, unknown>[] | null);
      if (!request) return null;

      return {
        assignmentId: row.id as string,
        requestId: row.request_id as string,
        status: row.status as LeadStatus,
        assignedAt: row.assigned_at as string,
        firstViewedAt: row.first_viewed_at as string | null,
        respondedAt: row.responded_at as string | null,
        providerName:
          embeddedOne(row.providers as { public_name: string }[] | null)?.public_name ??
          "Your business",
        title: request.title as string,
        description: request.description as string,
        categoryName:
          embeddedOne(request.service_categories as { name: string }[] | null)?.name ?? "Service",
        urgency: request.urgency as string,
        preferredDate: request.preferred_date as string | null,
        zipCode: request.zip_code as string,
        marketName: embeddedOne(request.markets as { name: string }[] | null)?.name ?? "",
        neighborhood: request.neighborhood as string | null,
        addressLine1: request.address_line1 as string | null,
        contactName: request.contact_name as string,
        contactEmail: request.contact_email as string,
        contactPhone: request.contact_phone as string | null,
        preferredContact: request.preferred_contact as string,
      } satisfies ProviderLead;
    })
    .filter((lead): lead is ProviderLead => lead !== null);
}

export type AdminQueueRequest = {
  id: string;
  title: string;
  description: string;
  status: RequestStatus;
  urgency: string;
  createdAt: string;
  verifiedAt: string | null;
  zipCode: string;
  neighborhood: string | null;
  categoryId: string;
  categoryName: string;
  marketId: string;
  marketName: string;
  stateCode: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  preferredContact: string;
  addressLine1: string | null;
  shareConsentAt: string | null;
  shareConsentVersion: string | null;
  assignments: {
    providerId: string;
    providerName: string;
    status: LeadStatus;
    assignedAt: string;
  }[];
};

/** The moderation queue. Caller must already have proved it is an admin. */
export async function listAdminQueue(statuses: RequestStatus[]): Promise<AdminQueueRequest[]> {
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("service_requests")
    .select(
      `id, title, description, status, urgency, created_at, verified_at, zip_code, neighborhood,
       category_id, market_id, contact_name, contact_email, contact_phone, preferred_contact,
       address_line1, share_consent_at, share_consent_version,
       service_categories(name),
       markets(name, state_code),
       lead_assignments(provider_id, status, assigned_at, providers(public_name))`,
    )
    .in("status", statuses)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Could not load the admin queue", { message: error.message });
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id as string,
    title: row.title as string,
    description: row.description as string,
    status: row.status as RequestStatus,
    urgency: row.urgency as string,
    createdAt: row.created_at as string,
    verifiedAt: row.verified_at as string | null,
    zipCode: row.zip_code as string,
    neighborhood: row.neighborhood as string | null,
    categoryId: row.category_id as string,
    categoryName:
      embeddedOne(row.service_categories as { name: string }[] | null)?.name ?? "Service",
    marketId: row.market_id as string,
    marketName:
      embeddedOne(row.markets as { name: string; state_code: string }[] | null)?.name ?? "Unknown",
    stateCode:
      embeddedOne(row.markets as { name: string; state_code: string }[] | null)?.state_code ?? "",
    contactName: row.contact_name as string,
    contactEmail: row.contact_email as string,
    contactPhone: row.contact_phone as string | null,
    preferredContact: row.preferred_contact as string,
    addressLine1: row.address_line1 as string | null,
    shareConsentAt: row.share_consent_at as string | null,
    shareConsentVersion: row.share_consent_version as string | null,
    assignments: ((row.lead_assignments ?? []) as Record<string, unknown>[]).map((assignment) => ({
      providerId: assignment.provider_id as string,
      providerName:
        embeddedOne(assignment.providers as { public_name: string }[] | null)?.public_name ??
        "Provider",
      status: assignment.status as LeadStatus,
      assignedAt: assignment.assigned_at as string,
    })),
  }));
}
