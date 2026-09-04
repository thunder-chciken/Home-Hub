import { FileText, Globe, Inbox, Lock, Mail, MapPin, Phone } from "lucide-react";

import { ActionForm } from "@/components/dashboards/action-form";
import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/session";
import {
  approveProvider,
  rejectProvider,
  requestProviderChanges,
  reviewCredential,
  setProviderPublication,
} from "@/lib/providers/admin-actions";
import { listProviderApplications, type AdminProviderApplication } from "@/lib/providers/queries";
import { CREDENTIAL_TYPE_OPTIONS } from "@/lib/validation/provider-application";
import { formatInMarketTimezone } from "@/lib/utils";

const TYPE_LABELS: Record<string, string> = Object.fromEntries(
  CREDENTIAL_TYPE_OPTIONS.map((option) => [option.value, option.label]),
);

const inputClass =
  "border-line-strong bg-surface text-ink rounded-control mb-2 min-h-11 w-full border px-3 py-2 text-sm";

export default async function AdminProvidersPage() {
  await requireRole(["admin"], "/dashboard/admin/providers");

  const [queue, decided] = await Promise.all([
    listProviderApplications(["pending_review", "changes_requested"]),
    listProviderApplications(["approved"]),
  ]);

  return (
    <DashboardPage
      title="Provider applications"
      description="Review the business and each document separately. Approval and publication are different decisions, and neither can be bought."
    >
      <section aria-labelledby="queue-heading">
        <h2 id="queue-heading" className="text-lg">
          Awaiting review ({queue.length})
        </h2>

        {queue.length === 0 ? (
          <div className="mt-4">
            <EmptyState icon={Inbox} title="Nothing waiting">
              Applications appear here once a business submits them. Drafts never do — an unfinished
              application is nobody&rsquo;s business but the applicant&rsquo;s.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-4 space-y-6">
            {queue.map((application) => (
              <li key={application.id}>
                <ApplicationCard application={application} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {decided.length > 0 ? (
        <section aria-labelledby="approved-heading" className="mt-10">
          <h2 id="approved-heading" className="text-lg">
            Approved ({decided.length})
          </h2>
          <ul className="mt-4 space-y-4">
            {decided.map((application) => (
              <li key={application.id}>
                <Card>
                  <CardBody className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-ink-strong font-display font-semibold">
                        {application.publicName}
                      </p>
                      <p className="text-ink-muted mt-1 text-sm">
                        {application.categories.join(", ") || "No categories"} ·{" "}
                        {application.markets.length} area
                        {application.markets.length === 1 ? "" : "s"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={application.publicationStatus === "published" ? "success" : "neutral"}
                      >
                        {application.publicationStatus}
                      </Badge>
                      <ActionForm
                        action={setProviderPublication}
                        label={
                          application.publicationStatus === "published" ? "Unpublish" : "Publish"
                        }
                        pendingLabel="Saving…"
                        variant={
                          application.publicationStatus === "published" ? "secondary" : "primary"
                        }
                      >
                        <input type="hidden" name="providerId" value={application.id} />
                        <input
                          type="hidden"
                          name="publicationStatus"
                          value={
                            application.publicationStatus === "published" ? "draft" : "published"
                          }
                        />
                      </ActionForm>
                    </div>
                  </CardBody>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </DashboardPage>
  );
}

function ApplicationCard({ application }: { application: AdminProviderApplication }) {
  const unreviewed = application.credentials.filter(
    (credential) => credential.reviewStatus === "submitted",
  ).length;

  return (
    <Card>
      <CardBody>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg">{application.publicName}</h3>
            <p className="text-ink-muted mt-1 text-sm">
              Legal name: {application.legalName || "—"}
              {application.submittedAt ? (
                <>
                  {" "}
                  · submitted{" "}
                  <time dateTime={application.submittedAt}>
                    {formatInMarketTimezone(application.submittedAt)}
                  </time>
                </>
              ) : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {unreviewed > 0 ? <Badge tone="warning">{unreviewed} document to review</Badge> : null}
            <Badge tone={application.applicationStatus === "pending_review" ? "info" : "warning"}>
              {application.applicationStatus.replace("_", " ")}
            </Badge>
          </div>
        </div>

        <p className="text-ink-muted mt-3 leading-relaxed">
          {application.description || "No description given."}
        </p>

        <div className="border-line bg-surface-sunken rounded-card mt-4 border p-4">
          <dl className="space-y-1.5 text-sm">
            <div className="flex items-start gap-2">
              <dt className="sr-only">Contact</dt>
              <dd className="text-ink font-medium">{application.primaryContactName || "—"}</dd>
            </div>
            {application.publicEmail ? (
              <div className="flex items-start gap-2">
                <dt className="sr-only">Email</dt>
                <Mail aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
                <dd className="text-ink">{application.publicEmail}</dd>
              </div>
            ) : null}
            {application.publicPhone ? (
              <div className="flex items-start gap-2">
                <dt className="sr-only">Phone</dt>
                <Phone aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
                <dd className="text-ink">{application.publicPhone}</dd>
              </div>
            ) : null}
            {application.websiteUrl ? (
              <div className="flex items-start gap-2">
                <dt className="sr-only">Website</dt>
                <Globe aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
                <dd className="text-ink break-all">{application.websiteUrl}</dd>
              </div>
            ) : null}
            <div className="flex items-start gap-2">
              <dt className="sr-only">Business address</dt>
              <MapPin aria-hidden="true" className="text-ink-muted mt-0.5 size-4 shrink-0" />
              <dd className="text-ink">
                {[
                  application.addressLine1,
                  application.addressCity,
                  application.addressState,
                  application.addressZip,
                ]
                  .filter(Boolean)
                  .join(", ") || "Not given"}
              </dd>
            </div>
          </dl>

          <div className="border-line mt-3 border-t pt-3 text-sm">
            <p className="text-ink">
              <span className="text-ink-muted">Categories:</span>{" "}
              {application.categories.join(", ") || "None chosen"}
            </p>
            <p className="text-ink mt-1">
              <span className="text-ink-muted">Areas:</span>{" "}
              {application.markets.join(", ") || "None chosen"}
            </p>
            <p className="text-ink-muted mt-2">
              {application.agreementAcceptedAt ? (
                <>
                  Accepted the provider agreement ({application.agreementVersion}) on{" "}
                  <time dateTime={application.agreementAcceptedAt}>
                    {formatInMarketTimezone(application.agreementAcceptedAt)}
                  </time>
                  .
                </>
              ) : (
                <span className="text-danger">No provider agreement on record.</span>
              )}
            </p>
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        <div className="border-line mt-5 border-t pt-5">
          <h4 className="text-ink-strong flex items-center gap-2 text-sm font-semibold">
            <Lock aria-hidden="true" className="size-4" />
            Credentials ({application.credentials.length})
          </h4>
          <p className="text-ink-muted mt-1 text-sm leading-relaxed">
            Review each document separately, and write the exact sentence the public will read.
            Describe what you actually looked at — wording that claims verification we do not
            perform is refused.
          </p>

          {application.credentials.length === 0 ? (
            <p className="text-ink-muted mt-3 text-sm">No documents uploaded.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {application.credentials.map((credential) => (
                <li key={credential.id} className="border-line rounded-card border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-ink font-medium">{credential.name}</p>
                      <p className="text-ink-muted mt-0.5 text-sm">
                        {TYPE_LABELS[credential.credentialType] ?? credential.credentialType}
                        {credential.identifier ? ` · ${credential.identifier}` : ""}
                        {credential.issuingAuthority ? ` · ${credential.issuingAuthority}` : ""}
                        {credential.expiresAt
                          ? ` · expires ${formatInMarketTimezone(credential.expiresAt)}`
                          : " · no expiry given"}
                      </p>
                    </div>
                    <Badge
                      tone={
                        credential.reviewStatus === "reviewed"
                          ? "success"
                          : credential.reviewStatus === "rejected"
                            ? "danger"
                            : "info"
                      }
                    >
                      {credential.reviewStatus}
                    </Badge>
                  </div>

                  <p className="text-ink-muted mt-2 flex items-center gap-1.5 text-sm">
                    <FileText aria-hidden="true" className="size-4" />
                    {credential.hasDocument
                      ? "Document attached — open it from Supabase storage to review."
                      : "No document attached. Do not mark this reviewed."}
                  </p>

                  <ActionForm
                    action={reviewCredential}
                    label="Record review"
                    pendingLabel="Saving…"
                    className="mt-3"
                  >
                    <input type="hidden" name="credentialId" value={credential.id} />

                    <label htmlFor={`status-${credential.id}`} className="sr-only">
                      Review outcome
                    </label>
                    <select
                      id={`status-${credential.id}`}
                      name="reviewStatus"
                      defaultValue={credential.reviewStatus}
                      className={inputClass}
                    >
                      <option value="submitted">Awaiting review</option>
                      <option value="reviewed">Reviewed — publish a statement</option>
                      <option value="expired">Expired</option>
                      <option value="rejected">Not accepted</option>
                      <option value="not_provided">Not provided</option>
                    </select>

                    <label htmlFor={`label-${credential.id}`} className="sr-only">
                      Exact public wording
                    </label>
                    <input
                      id={`label-${credential.id}`}
                      name="publicLabel"
                      type="text"
                      maxLength={200}
                      defaultValue={credential.publicLabel ?? ""}
                      placeholder="e.g. Insurance document reviewed through June 2027"
                      className={inputClass}
                    />

                    <label htmlFor={`notes-${credential.id}`} className="sr-only">
                      Internal note to the applicant
                    </label>
                    <input
                      id={`notes-${credential.id}`}
                      name="reviewNotes"
                      type="text"
                      maxLength={1000}
                      defaultValue={credential.reviewNotes ?? ""}
                      placeholder="Note shown to the applicant (optional)"
                      className={inputClass}
                    />
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ------------------------------------------------------------- */}
        <div className="border-line mt-5 space-y-4 border-t pt-5">
          <div className="flex flex-wrap items-start gap-3">
            <ActionForm action={approveProvider} label="Approve" pendingLabel="Approving…">
              <input type="hidden" name="providerId" value={application.id} />
              <label className="text-ink mb-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="publish"
                  className="border-line-strong text-accent size-4 rounded"
                />
                Publish immediately
              </label>
            </ActionForm>
          </div>

          <ActionForm
            action={requestProviderChanges}
            label="Request changes"
            pendingLabel="Sending…"
            variant="secondary"
          >
            <input type="hidden" name="providerId" value={application.id} />
            <label htmlFor={`changes-${application.id}`} className="sr-only">
              What needs changing
            </label>
            <input
              id={`changes-${application.id}`}
              name="notes"
              type="text"
              maxLength={2000}
              placeholder="What needs changing — the applicant reads this"
              className={inputClass}
            />
          </ActionForm>

          <ActionForm
            action={rejectProvider}
            label="Reject"
            pendingLabel="Rejecting…"
            variant="secondary"
          >
            <input type="hidden" name="providerId" value={application.id} />
            <label htmlFor={`reject-${application.id}`} className="sr-only">
              Reason for rejecting
            </label>
            <input
              id={`reject-${application.id}`}
              name="notes"
              type="text"
              maxLength={2000}
              placeholder="Reason — the applicant is told"
              className={inputClass}
            />
          </ActionForm>
        </div>
      </CardBody>
    </Card>
  );
}
