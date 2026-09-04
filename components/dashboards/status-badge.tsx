import { Badge } from "@/components/ui/badge";
import type { LeadStatus, RequestStatus } from "@/lib/requests/queries";

/**
 * Status presentation for requests and leads.
 *
 * Every status carries a plain-English label, never colour alone, and the
 * wording says what is actually true rather than a system enum leaked into the
 * interface.
 */
const requestStatuses: Record<
  RequestStatus,
  { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }
> = {
  draft: { label: "Draft", tone: "neutral" },
  pending_verification: { label: "Waiting for you to confirm", tone: "warning" },
  pending_review: { label: "Awaiting review", tone: "info" },
  approved: { label: "Approved", tone: "info" },
  matched: { label: "Shared with providers", tone: "success" },
  in_progress: { label: "In progress", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  canceled: { label: "Cancelled", tone: "neutral" },
  rejected: { label: "Not taken forward", tone: "danger" },
};

const leadStatuses: Record<
  LeadStatus,
  { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }
> = {
  assigned: { label: "New", tone: "info" },
  viewed: { label: "Viewed", tone: "neutral" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined", tone: "neutral" },
  contacted: { label: "Contacted", tone: "success" },
  won: { label: "Won", tone: "success" },
  lost: { label: "Lost", tone: "neutral" },
  closed: { label: "Closed", tone: "neutral" },
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const entry = requestStatuses[status];
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

export function LeadStatusBadge({ status }: { status: LeadStatus }) {
  const entry = leadStatuses[status];
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}

export function urgencyLabel(urgency: string): string {
  if (urgency === "urgent") return "Urgent";
  if (urgency === "soon") return "Soon";
  return "Flexible";
}

const garageSaleStatuses: Record<
  string,
  { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }
> = {
  draft: { label: "Waiting for you to confirm", tone: "warning" },
  pending_review: { label: "Awaiting review", tone: "info" },
  published: { label: "Live", tone: "success" },
  rejected: { label: "Not published", tone: "danger" },
  canceled: { label: "Cancelled", tone: "neutral" },
  expired: { label: "Finished", tone: "neutral" },
};

export function GarageSaleStatusBadge({ status }: { status: string }) {
  const entry = garageSaleStatuses[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={entry.tone}>{entry.label}</Badge>;
}
