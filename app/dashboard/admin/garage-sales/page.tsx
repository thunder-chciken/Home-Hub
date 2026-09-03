import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["admin"], "/dashboard/admin/garage-sales");

  return (
    <DashboardPage
      title="Garage-sale moderation"
      description="Review sales before they appear, and act on reports."
    >
      <PendingFeature title="Garage-sale moderation is not built yet" milestone="Milestone 5">
        <p>
          Every listing is reviewed before publication. Expiry is automatic and is checked on read
          as well as on a schedule, so a finished sale cannot linger because a job failed to run.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
