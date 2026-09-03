import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["admin"], "/dashboard/admin/providers");

  return (
    <DashboardPage
      title="Provider applications"
      description="Approve, reject, suspend and restore businesses."
    >
      <PendingFeature title="Provider review is not built yet" milestone="Milestone 4">
        <p>
          You will review the business and each credential document separately, marking each with a
          precise status and writing the exact public sentence. Approval and publication are
          separate steps, and neither can be bought.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
