import { CircleCheck, Inbox, Info, Mail, MapPin, Phone } from "lucide-react";

import { ActionForm } from "@/components/dashboards/action-form";
import { DashboardPage } from "@/components/dashboards/dashboard-page";
import {
  LeadStatusBadge,
  RequestStatusBadge,
  urgencyLabel,
} from "@/components/dashboards/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/session";
import { findEligibleProviders, MAX_ACTIVE_ASSIGNMENTS } from "@/lib/matching/eligibility";
import {
  approveRequest,
  assignProvider,
  notifyHomeownerOfMatches,
  rejectRequest,
} from "@/lib/requests/admin-actions";
import { listAdminQueue, type AdminQueueRequest } from "@/lib/requests/queries";
import { formatInMarketTimezone } from "@/lib/utils";

export default async function AdminRequestsPage() {
  await requireRole(["admin"], "/dashboard/admin/requests");

  const queue = await listAdminQueue(["pending_review", "approved", "matched", "in_progress"]);

  // Recommendations are computed per request. Deterministic, and payment is not
  // an input — see lib/matching/eligibility.ts.
  const withEligibility = await Promise.all(
    queue.map(async (request) => ({
      request,
      eligibility:
        request.status === "pending_review"
          ? null
          : await findEligibleProviders({
              requestId: request.id,
              categoryId: request.categoryId,
              marketId: request.marketId,
              marketName: request.marketName,
              zipCode: request.zipCode,
            }),
    })),
  );

  return (
    <DashboardPage
      title="Request moderation"
      description={`Read every request before it goes anywhere, then assign at most ${MAX_ACTIVE_ASSIGNMENTS} relevant providers.`}
    >
      {queue.length === 0 ? (
        <EmptyState icon={Inbox} title="The queue is empty">
          Nothing is waiting for review. Confirmed requests appear here as they arrive — unconfirmed
          ones never do, because nothing happens until a homeowner clicks their verification link.
        </EmptyState>
      ) : (
        <ul className="space-y-6">
          {withEligibility.map(({ request, eligibility }) => (
            <li key={request.id}>
              <QueueCard request={request} eligibility={eligibility} />
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}

function QueueCard({
  request,
  eligibility,
}: {
  request: AdminQueueRequest;
  eligibility: Awaited<ReturnType<typeof findEligibleProviders>> | null;
}) {
  const activeCount = request.assignments.filter(
    (assignment) => !["declined", "lost", "closed"].includes(assignment.status),
  ).length;
  const slotsLeft = MAX_ACTIVE_ASSIGNMENTS - activeCount;

  return (
    <Card>
      <CardBody>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg">{request.title}</h2>
            <p className="text-ink-muted mt-1 text-sm">
              {request.categoryName} · {request.marketName} · {request.zipCode}
              {request.neighborhood ? ` · ${request.neighborhood}` : ""} ·{" "}
              {urgencyLabel(request.urgency)} ·{" "}
              <time dateTime={request.createdAt}>{formatInMarketTimezone(request.createdAt)}</time>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {request.urgency === "urgent" ? <Badge tone="danger">Urgent</Badge> : null}
            <RequestStatusBadge status={request.status} />
          </div>
        </div>

        <p className="text-ink-muted mt-3 leading-relaxed">{request.description}</p>

        <div className="border-line bg-surface-sunken rounded-card mt-4 border p-4">
          <h3 className="text-ink-strong text-sm font-semibold">Homeowner</h3>
          <dl className="mt-2 space-y-1.5 text-sm">
            <div className="flex items-start gap-2">
              <dt className="sr-only">Name</dt>
              <dd className="text-ink font-medium">{request.contactName}</dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className="sr-only">Address</dt>
              <MapPin aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
              <dd className="text-ink">
                {request.addressLine1 ? `${request.addressLine1}, ` : ""}
                {request.marketName}, {request.stateCode} {request.zipCode}
              </dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className="sr-only">Email</dt>
              <Mail aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
              <dd className="text-ink">{request.contactEmail}</dd>
            </div>
            {request.contactPhone ? (
              <div className="flex items-start gap-2">
                <dt className="sr-only">Phone</dt>
                <Phone aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
                <dd className="text-ink">{request.contactPhone}</dd>
              </div>
            ) : null}
          </dl>
          {/* The consent record, shown to whoever is about to act on it. */}
          {request.shareConsentAt ? (
            <p className="text-ink-muted border-line mt-3 flex items-start gap-1.5 border-t pt-3 text-sm">
              <CircleCheck aria-hidden="true" className="text-green mt-0.5 size-4 shrink-0" />
              Consented to sharing with up to three providers on{" "}
              <time dateTime={request.shareConsentAt}>
                {formatInMarketTimezone(request.shareConsentAt)}
              </time>{" "}
              (wording {request.shareConsentVersion}).
            </p>
          ) : (
            <p className="text-danger border-line mt-3 border-t pt-3 text-sm">
              No sharing consent recorded. Do not assign providers.
            </p>
          )}
        </div>

        {/* -------------------------------------------------------------- */}
        {request.status === "pending_review" ? (
          <div className="border-line mt-5 flex flex-wrap items-start gap-3 border-t pt-5">
            <ActionForm action={approveRequest} label="Approve" pendingLabel="Approving…">
              <input type="hidden" name="requestId" value={request.id} />
            </ActionForm>

            <ActionForm
              action={rejectRequest}
              label="Reject"
              pendingLabel="Rejecting…"
              variant="secondary"
              className="flex-1 basis-72"
            >
              <input type="hidden" name="requestId" value={request.id} />
              <label htmlFor={`reason-${request.id}`} className="sr-only">
                Reason for rejecting, sent to the homeowner
              </label>
              <input
                id={`reason-${request.id}`}
                name="reason"
                type="text"
                maxLength={500}
                placeholder="Reason — this is emailed to the homeowner"
                className="border-line-strong bg-surface text-ink rounded-control mb-2 min-h-11 w-full border px-3 py-2 text-sm"
              />
            </ActionForm>
          </div>
        ) : null}

        {/* -------------------------------------------------------------- */}
        {request.assignments.length > 0 ? (
          <div className="border-line mt-5 border-t pt-5">
            <h3 className="text-ink-strong text-sm font-semibold">
              Assigned ({activeCount} of {MAX_ACTIVE_ASSIGNMENTS} slots used)
            </h3>
            <ul className="mt-2 space-y-2">
              {request.assignments.map((assignment) => (
                <li
                  key={assignment.providerId}
                  className="flex flex-wrap items-center gap-2 text-sm"
                >
                  <span className="text-ink font-medium">{assignment.providerName}</span>
                  <LeadStatusBadge status={assignment.status} />
                  <span className="text-ink-muted">
                    <time dateTime={assignment.assignedAt}>
                      {formatInMarketTimezone(assignment.assignedAt)}
                    </time>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-3">
              <ActionForm
                action={notifyHomeownerOfMatches}
                label="Email the homeowner"
                pendingLabel="Sending…"
                variant="secondary"
              >
                <input type="hidden" name="requestId" value={request.id} />
              </ActionForm>
            </div>
          </div>
        ) : null}

        {/* -------------------------------------------------------------- */}
        {eligibility ? (
          <div className="border-line mt-5 border-t pt-5">
            <h3 className="text-ink-strong text-sm font-semibold">
              Eligible providers{" "}
              <span className="text-ink-muted font-normal">
                — {slotsLeft} slot{slotsLeft === 1 ? "" : "s"} left
              </span>
            </h3>
            <p className="text-ink-muted mt-1 text-sm leading-relaxed">
              Ordered by fair rotation, then responsiveness, then experience. Paid plans are not an
              input to this list.
            </p>

            {eligibility.eligible.length === 0 ? (
              <p className="text-ink-muted mt-3 text-sm">
                No provider is eligible for {request.categoryName} in {request.marketName} yet.
                Reject the request and tell the homeowner honestly rather than assigning someone
                unsuitable.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {eligibility.eligible.map((provider) => (
                  <li
                    key={provider.id}
                    className="border-line rounded-control flex flex-wrap items-center justify-between gap-3 border p-3"
                  >
                    <div>
                      <p className="text-ink font-medium">{provider.publicName}</p>
                      <p className="text-ink-muted mt-0.5 text-sm">
                        {provider.reasons.join(" · ")} · {provider.recentLeadCount} lead
                        {provider.recentLeadCount === 1 ? "" : "s"} in 30 days
                        {provider.responseRate !== null
                          ? ` · responds to ${Math.round(provider.responseRate * 100)}%`
                          : " · no history yet"}
                      </p>
                    </div>

                    {provider.alreadyAssigned ? (
                      <Badge tone="success">Assigned</Badge>
                    ) : slotsLeft <= 0 ? (
                      <span className="text-ink-muted text-sm">No slots left</span>
                    ) : (
                      <ActionForm action={assignProvider} label="Assign" pendingLabel="Assigning…">
                        <input type="hidden" name="requestId" value={request.id} />
                        <input type="hidden" name="providerId" value={provider.id} />
                        <input
                          type="hidden"
                          name="assignmentReason"
                          value={provider.reasons.join("; ")}
                        />
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {eligibility.excluded.length > 0 ? (
              <p className="text-ink-muted mt-3 flex items-start gap-1.5 text-sm">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                Excluded:{" "}
                {eligibility.excluded
                  .map((entry) => `${entry.count} ${entry.reason.toLowerCase()}`)
                  .join(", ")}
                .
              </p>
            ) : null}
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}
