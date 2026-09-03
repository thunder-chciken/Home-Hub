import { Inbox, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";

import { ActionForm } from "@/components/dashboards/action-form";
import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { LeadStatusBadge, urgencyLabel } from "@/components/dashboards/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/session";
import { updateLeadStatus } from "@/lib/requests/provider-actions";
import { listProviderLeads } from "@/lib/requests/queries";
import { cn, formatInMarketTimezone } from "@/lib/utils";

const CONTACT_LABEL: Record<string, string> = {
  phone: "Prefers a phone call",
  text: "Prefers a text message",
  email: "Prefers email",
};

export default async function ProviderLeadsPage() {
  await requireRole(["provider_member", "admin"], "/dashboard/provider/leads");

  // Read through the user's own session: row-level security is what limits this
  // to leads assigned to their business. There is no provider filter in the
  // query — adding one would mask a policy regression rather than reveal it.
  const leads = await listProviderLeads();

  const open = leads.filter((lead) => !["declined", "lost", "closed"].includes(lead.status));
  const closed = leads.filter((lead) => ["declined", "lost", "closed"].includes(lead.status));

  return (
    <DashboardPage
      title="Leads"
      description="Requests assigned to your business. You will never see one that was not assigned to you."
    >
      {leads.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No leads yet"
          action={
            <Link
              href="/dashboard/provider/profile"
              className={cn(buttonVariants({ variant: "secondary" }))}
            >
              Check your profile
            </Link>
          }
        >
          When an administrator matches a homeowner&rsquo;s request to your business, it appears
          here with their contact details. Requests go to at most three providers, so this stays a
          short list rather than a firehose.
        </EmptyState>
      ) : (
        <div className="space-y-8">
          <section aria-labelledby="open-leads">
            <h2 id="open-leads" className="text-lg">
              Open ({open.length})
            </h2>
            {open.length === 0 ? (
              <p className="text-ink-muted mt-2">Nothing open right now.</p>
            ) : (
              <ul className="mt-4 space-y-5">
                {open.map((lead) => (
                  <li key={lead.assignmentId}>
                    <LeadCard lead={lead} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {closed.length > 0 ? (
            <section aria-labelledby="closed-leads">
              <h2 id="closed-leads" className="text-lg">
                Closed ({closed.length})
              </h2>
              <ul className="mt-4 space-y-5">
                {closed.map((lead) => (
                  <li key={lead.assignmentId}>
                    <LeadCard lead={lead} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </DashboardPage>
  );
}

function LeadCard({ lead }: { lead: Awaited<ReturnType<typeof listProviderLeads>>[number] }) {
  const isClosed = ["declined", "lost", "closed"].includes(lead.status);

  return (
    <Card>
      <CardBody>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg">{lead.title}</h3>
            <p className="text-ink-muted mt-1 text-sm">
              {lead.categoryName} · {urgencyLabel(lead.urgency)} · assigned{" "}
              <time dateTime={lead.assignedAt}>{formatInMarketTimezone(lead.assignedAt)}</time>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {lead.urgency === "urgent" ? <Badge tone="danger">Urgent</Badge> : null}
            <LeadStatusBadge status={lead.status} />
          </div>
        </div>

        <p className="text-ink-muted mt-3 leading-relaxed">{lead.description}</p>

        {/* Private homeowner details. Visible here only because this business
            holds an assignment; revoking it revokes this. */}
        <div className="border-line bg-surface-sunken rounded-card mt-4 border p-4">
          <h4 className="text-ink-strong text-sm font-semibold">Homeowner details</h4>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex items-start gap-2">
              <dt className="sr-only">Name</dt>
              <dd className="text-ink font-medium">{lead.contactName}</dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className="sr-only">Address</dt>
              <MapPin aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
              <dd className="text-ink">
                {lead.addressLine1 ? `${lead.addressLine1}, ` : ""}
                {lead.marketName} {lead.zipCode}
                {lead.neighborhood ? ` · ${lead.neighborhood}` : ""}
              </dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className="sr-only">Email</dt>
              <Mail aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
              <dd>
                <a
                  href={`mailto:${lead.contactEmail}`}
                  className="text-accent underline underline-offset-2"
                >
                  {lead.contactEmail}
                </a>
              </dd>
            </div>
            {lead.contactPhone ? (
              <div className="flex items-start gap-2">
                <dt className="sr-only">Phone</dt>
                <Phone aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
                <dd>
                  <a
                    href={`tel:${lead.contactPhone.replace(/[^\d+]/g, "")}`}
                    className="text-accent underline underline-offset-2"
                  >
                    {lead.contactPhone}
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
          <p className="text-ink-muted border-line mt-3 border-t pt-3 text-sm">
            {CONTACT_LABEL[lead.preferredContact] ?? "Prefers email"}. Please use that method, and
            use these details only for this job.
          </p>
        </div>

        {!isClosed ? (
          <div className="border-line mt-4 flex flex-wrap gap-2 border-t pt-4">
            {(
              [
                { status: "accepted", label: "Accept", variant: "primary" as const },
                { status: "contacted", label: "Mark contacted", variant: "secondary" as const },
                { status: "won", label: "Won the job", variant: "secondary" as const },
                { status: "declined", label: "Decline", variant: "secondary" as const },
              ] satisfies { status: string; label: string; variant: "primary" | "secondary" }[]
            ).map((option) => (
              <ActionForm
                key={option.status}
                action={updateLeadStatus}
                label={option.label}
                pendingLabel="Saving…"
                variant={option.variant}
              >
                <input type="hidden" name="assignmentId" value={lead.assignmentId} />
                <input type="hidden" name="status" value={option.status} />
              </ActionForm>
            ))}
          </div>
        ) : (
          <p className="text-ink-muted border-line mt-4 border-t pt-4 text-sm">
            This lead is closed. Declining released the slot, so the homeowner can be matched with
            another provider.
          </p>
        )}
      </CardBody>
    </Card>
  );
}
