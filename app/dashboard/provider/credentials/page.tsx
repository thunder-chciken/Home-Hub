import { FileText, Lock, Store } from "lucide-react";
import Link from "next/link";

import { ActionForm } from "@/components/dashboards/action-form";
import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { Field } from "@/components/forms/field";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/session";
import {
  addProviderCredential,
  deleteProviderCredential,
  getMyProviderId,
} from "@/lib/providers/actions";
import { listMyCredentials } from "@/lib/providers/queries";
import { CREDENTIAL_TYPE_OPTIONS } from "@/lib/validation/provider-application";
import { cn, formatInMarketTimezone } from "@/lib/utils";

const REVIEW_STATUS: Record<
  string,
  { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger"; help: string }
> = {
  submitted: {
    label: "Awaiting review",
    tone: "info",
    help: "We have it. Nothing appears publicly until a person has looked at it.",
  },
  reviewed: {
    label: "Reviewed",
    tone: "success",
    help: "A statement about this document appears on your public profile.",
  },
  expired: {
    label: "Expired",
    tone: "warning",
    help: "The date has passed, so we removed the public statement. Upload the current document.",
  },
  rejected: {
    label: "Not accepted",
    tone: "danger",
    help: "We could not accept this document. See the note below.",
  },
  not_provided: { label: "Not provided", tone: "neutral", help: "" },
};

const TYPE_LABELS: Record<string, string> = Object.fromEntries(
  CREDENTIAL_TYPE_OPTIONS.map((option) => [option.value, option.label]),
);

export default async function ProviderCredentialsPage() {
  await requireRole(["provider_member", "admin"], "/dashboard/provider/credentials");

  const providerId = await getMyProviderId();

  if (!providerId) {
    return (
      <DashboardPage title="Credentials">
        <EmptyState
          icon={Store}
          title="No business yet"
          action={
            <Link href="/providers/apply" className={cn(buttonVariants())}>
              Start an application
            </Link>
          }
        >
          Your account is not linked to a business yet.
        </EmptyState>
      </DashboardPage>
    );
  }

  const credentials = await listMyCredentials(providerId);

  return (
    <DashboardPage
      title="Credentials"
      description="Licences, insurance and certifications you have given us."
    >
      <div className="border-accent/25 bg-accent-soft rounded-card mb-6 flex items-start gap-2.5 border p-4">
        <Lock aria-hidden="true" className="text-accent-hover mt-0.5 size-5 shrink-0" />
        <div className="text-ink text-sm leading-relaxed">
          <p className="font-semibold">Your documents are never published.</p>
          <p className="mt-1">
            They are stored in a private bucket that only you and our review team can reach, and
            they are only ever served through a link that expires in minutes. What appears on your
            public profile is a sentence written by a reviewer describing what they looked at — for
            example &ldquo;Insurance document reviewed through June 2027&rdquo;. We will never
            describe you as verified, certified or background-checked, because we do not do those
            checks.
          </p>
        </div>
      </div>

      {credentials.length === 0 ? (
        <EmptyState icon={FileText} title="Nothing uploaded yet">
          You can apply and be reviewed without these, but we can only publish a statement about a
          document we have actually seen — and most homeowners look for one.
        </EmptyState>
      ) : (
        <ul className="mb-8 space-y-4">
          {credentials.map((credential) => {
            const status = REVIEW_STATUS[credential.reviewStatus] ?? REVIEW_STATUS.submitted!;
            return (
              <li key={credential.id}>
                <Card>
                  <CardBody>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg">{credential.name}</h2>
                        <p className="text-ink-muted mt-1 text-sm">
                          {TYPE_LABELS[credential.credentialType] ?? credential.credentialType}
                          {credential.issuingAuthority ? ` · ${credential.issuingAuthority}` : ""}
                          {credential.expiresAt
                            ? ` · expires ${formatInMarketTimezone(credential.expiresAt)}`
                            : ""}
                        </p>
                      </div>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </div>

                    <p className="text-ink-muted mt-2 text-sm">{status.help}</p>

                    {credential.publicLabel ? (
                      <p className="border-green/25 bg-green-tint text-ink rounded-control mt-3 border p-3 text-sm">
                        <span className="font-semibold">Shown publicly:</span>{" "}
                        {credential.publicLabel}
                      </p>
                    ) : null}

                    {credential.reviewNotes ? (
                      <p className="border-line bg-surface-sunken text-ink rounded-control mt-3 border p-3 text-sm leading-relaxed">
                        <span className="font-semibold">Note from our reviewer:</span>{" "}
                        {credential.reviewNotes}
                      </p>
                    ) : null}

                    <div className="border-line mt-4 flex flex-wrap items-center gap-3 border-t pt-4">
                      <p className="text-ink-muted text-sm">
                        {credential.hasDocument ? "Document on file" : "No document attached"}
                      </p>
                      <ActionForm
                        action={deleteProviderCredential}
                        label="Remove"
                        pendingLabel="Removing…"
                        variant="secondary"
                      >
                        <input type="hidden" name="credentialId" value={credential.id} />
                      </ActionForm>
                    </div>
                  </CardBody>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Card>
        <CardBody className="sm:p-8">
          <h2 className="text-xl">Add a credential</h2>
          <ActionForm
            action={addProviderCredential}
            label="Upload"
            pendingLabel="Uploading…"
            size="lg"
            className="mt-5 space-y-5"
          >
            <input type="hidden" name="providerId" value={providerId} />

            <div>
              <label htmlFor="credentialType" className="text-ink-strong block text-sm font-medium">
                Type
              </label>
              <select
                id="credentialType"
                name="credentialType"
                required
                className="border-line-strong bg-surface text-ink rounded-control mt-1.5 min-h-11 w-full border px-3 py-2 text-base"
              >
                {CREDENTIAL_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <Field id="name" label="What is it called?" required maxLength={160} />
            <Field id="identifier" label="Number or reference" maxLength={120} />
            <Field id="issuingAuthority" label="Who issued it?" maxLength={160} />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="issuedAt" label="Issued" type="date" />
              <Field
                id="expiresAt"
                label="Expires"
                type="date"
                hint="We will remind you before this date."
              />
            </div>

            <div>
              <label htmlFor="document" className="text-ink-strong block text-sm font-medium">
                The document
              </label>
              <p id="document-hint" className="text-ink-muted mt-1 text-sm">
                PDF, JPEG, PNG or WebP, up to 10 MB. Stored privately.
              </p>
              <input
                id="document"
                name="document"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                aria-describedby="document-hint"
                className="border-line-strong bg-surface text-ink rounded-control file:bg-accent-soft file:text-accent-hover mt-1.5 w-full border px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:px-3 file:py-1.5 file:text-sm"
              />
            </div>
          </ActionForm>
        </CardBody>
      </Card>
    </DashboardPage>
  );
}
