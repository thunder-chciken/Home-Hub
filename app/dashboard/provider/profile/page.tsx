import { CircleCheck, ExternalLink } from "lucide-react";
import Link from "next/link";

import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { ProviderApplicationForm } from "@/components/forms/provider-application-form";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/session";
import { getActiveCategories } from "@/lib/data/categories";
import { listMarketsByState } from "@/lib/data/markets";
import { getMyProviderId } from "@/lib/providers/actions";
import { getMyProviderDraft } from "@/lib/providers/queries";
import { cn } from "@/lib/utils";
import { Store } from "lucide-react";

const STATUS_LABELS: Record<
  string,
  { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger"; help: string }
> = {
  draft: {
    label: "Draft",
    tone: "neutral",
    help: "Not submitted yet. Nobody has seen this but you.",
  },
  pending_review: {
    label: "With our review team",
    tone: "info",
    help: "A person is looking at it. We will email you either way.",
  },
  changes_requested: {
    label: "Changes needed",
    tone: "warning",
    help: "Make the changes below and submit again — it comes straight back to us.",
  },
  approved: {
    label: "Approved",
    tone: "success",
    help: "Reviewed and accepted. Publication is a separate step.",
  },
  rejected: {
    label: "Not accepted",
    tone: "danger",
    help: "We are not able to list this business at the moment.",
  },
};

export default async function ProviderProfilePage(props: PageProps<"/dashboard/provider/profile">) {
  await requireRole(["provider_member", "admin"], "/dashboard/provider/profile");

  const params = await props.searchParams;
  const justSubmitted = params.submitted === "1";

  const providerId = await getMyProviderId();

  if (!providerId) {
    return (
      <DashboardPage title="Business profile">
        <EmptyState
          icon={Store}
          title="No business yet"
          action={
            <Link href="/providers/apply" className={cn(buttonVariants())}>
              Start an application
            </Link>
          }
        >
          Your account is not linked to a business. Start an application and we will create one.
        </EmptyState>
      </DashboardPage>
    );
  }

  const [draft, categories, marketGroups] = await Promise.all([
    getMyProviderDraft(providerId),
    Promise.resolve(getActiveCategories()),
    listMarketsByState(),
  ]);

  if (!draft) {
    return (
      <DashboardPage title="Business profile">
        <EmptyState icon={Store} title="We could not load that business">
          If this keeps happening, tell us — it means your account and the business have come apart,
          which should not be possible.
        </EmptyState>
      </DashboardPage>
    );
  }

  const status = STATUS_LABELS[draft.applicationStatus] ?? STATUS_LABELS.draft!;

  return (
    <DashboardPage
      title="Business profile"
      description="What homeowners see when they look you up, and what our review team reads."
      actions={
        draft.applicationStatus === "approved" ? (
          <Link
            href={`/providers/${draft.id}`}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            <ExternalLink aria-hidden="true" />
            View public profile
          </Link>
        ) : null
      }
    >
      {justSubmitted ? (
        <div
          role="status"
          className="border-green/30 bg-green-tint rounded-card mb-6 flex items-start gap-2.5 border p-4"
        >
          <CircleCheck aria-hidden="true" className="text-green mt-0.5 size-5 shrink-0" />
          <p className="text-ink text-sm leading-relaxed">
            Submitted. A person reads every application — we will email you either way, usually
            within a couple of working days.
          </p>
        </div>
      ) : null}

      <Card className="mb-6">
        <CardBody className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-ink-strong font-display font-semibold">
              {draft.publicName || "Untitled business"}
            </p>
            <p className="text-ink-muted mt-1 text-sm">{status.help}</p>
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </CardBody>
      </Card>

      <ProviderApplicationForm draft={draft} categories={categories} marketGroups={marketGroups} />

      <p className="text-ink-muted border-line mt-8 border-t pt-6 text-sm leading-relaxed">
        Licences, insurance and certifications live on the{" "}
        <Link
          href="/dashboard/provider/credentials"
          className="text-accent underline underline-offset-2"
        >
          credentials page
        </Link>
        . They are stored privately and are never published — what appears publicly is a sentence
        describing what our team reviewed.
      </p>
    </DashboardPage>
  );
}
