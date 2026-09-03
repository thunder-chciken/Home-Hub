import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["provider_member", "admin"], "/dashboard/provider/advertising");

  return (
    <DashboardPage
      title="Advertising"
      description="Your plan, any sponsored placement, and how it performed."
    >
      <PendingFeature title="Advertising is not connected yet" milestone="Milestone 6">
        <p>
          Once Stripe is wired up, this page will show your plan and billing status, any sponsored
          category placement you hold, and an honest performance report. Placements are activated by
          an administrator; paying never publishes an unapproved business.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
