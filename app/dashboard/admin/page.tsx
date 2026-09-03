import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["admin"], "/dashboard/admin");

  return (
    <DashboardPage title="Operations" description="What needs a person today.">
      <PendingFeature title="The operations overview is not built yet" milestone="Milestone 3">
        <p>
          This will show the moderation queues at a glance: requests awaiting review, provider
          applications, garage sales pending approval, open reports, and credentials expiring soon.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
