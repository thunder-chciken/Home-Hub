import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["provider_member", "admin"], "/dashboard/provider/leads");

  return (
    <DashboardPage
      title="Leads"
      description="Requests assigned to your business. Only these — never the general queue."
    >
      <PendingFeature title="No leads assigned yet" milestone="Milestone 3">
        <p>
          When an administrator assigns your business a request, it appears here with the
          homeowner&rsquo;s details and photos. You will be able to accept, decline, and record how
          the job progressed. You will never see a request that was not assigned to you.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
