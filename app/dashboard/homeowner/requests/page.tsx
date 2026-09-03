import { ClipboardList } from "lucide-react";
import Link from "next/link";

import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { RequestStatusBadge, urgencyLabel } from "@/components/dashboards/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/session";
import { listHomeownerRequests } from "@/lib/requests/queries";
import { cn, formatInMarketTimezone } from "@/lib/utils";

export default async function HomeownerRequestsPage() {
  await requireRole(["homeowner", "admin"], "/dashboard/homeowner/requests");
  const requests = await listHomeownerRequests();

  return (
    <DashboardPage
      title="My requests"
      description="Everything you have sent us, and which providers received it."
      actions={
        <Link href="/request-service" className={cn(buttonVariants())}>
          New request
        </Link>
      }
    >
      {requests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No requests yet"
          action={
            <Link href="/request-service" className={cn(buttonVariants())}>
              Describe a job
            </Link>
          }
        >
          Requests you send appear here with their status and — once we have shared them — exactly
          which providers received them and when.
        </EmptyState>
      ) : (
        <ul className="space-y-5">
          {requests.map((request) => (
            <li key={request.id}>
              <Card>
                <CardBody>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg">{request.title}</h2>
                      <p className="text-ink-muted mt-1 text-sm">
                        {request.categoryName} · {request.marketName} · {request.zipCode} ·{" "}
                        {urgencyLabel(request.urgency)} · sent{" "}
                        <time dateTime={request.createdAt}>
                          {formatInMarketTimezone(request.createdAt)}
                        </time>
                      </p>
                    </div>
                    <RequestStatusBadge status={request.status} />
                  </div>

                  <p className="text-ink-muted mt-3 leading-relaxed">{request.description}</p>

                  {request.status === "rejected" && request.rejectionReason ? (
                    <p className="border-danger/30 bg-danger-tint text-ink rounded-control mt-4 border p-3 text-sm leading-relaxed">
                      <strong className="font-semibold">Why:</strong> {request.rejectionReason}
                    </p>
                  ) : null}

                  {/* Spec §9.1: the homeowner can see which providers received
                      their request, when, and the reason recorded at the time. */}
                  {request.assignments.length > 0 ? (
                    <div className="border-line mt-4 border-t pt-4">
                      <h3 className="text-ink-strong text-sm font-semibold">
                        Shared with {request.assignments.length} provider
                        {request.assignments.length === 1 ? "" : "s"}
                      </h3>
                      <ul className="mt-2 space-y-2">
                        {request.assignments.map((assignment) => (
                          <li key={assignment.providerName} className="text-sm">
                            <span className="text-ink font-medium">{assignment.providerName}</span>
                            <span className="text-ink-muted">
                              {" "}
                              — shared{" "}
                              <time dateTime={assignment.assignedAt}>
                                {formatInMarketTimezone(assignment.assignedAt)}
                              </time>
                              {assignment.reason ? ` · ${assignment.reason}` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-ink-muted border-line mt-4 border-t pt-4 text-sm">
                      Not shared with anybody yet.
                    </p>
                  )}
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </DashboardPage>
  );
}
