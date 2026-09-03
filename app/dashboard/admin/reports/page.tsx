import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["admin"], "/dashboard/admin/reports");

  return (
    <DashboardPage title="Reports" description="Complaints about providers, adverts and listings.">
      <PendingFeature title="The report queue is not built yet" milestone="Milestone 7">
        <p>
          Reports will arrive here with the reported item attached. Resolutions are recorded in the
          audit log alongside every other privileged action.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
