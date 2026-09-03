import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["homeowner", "admin"], "/dashboard/homeowner/saved");

  return (
    <DashboardPage title="Saved" description="Providers and garage sales you have kept for later.">
      <PendingFeature title="Nothing saved yet" milestone="Milestone 7">
        <p>
          Saving a provider or a garage sale is planned alongside reviews. Until then this page is
          empty by design rather than by accident.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
