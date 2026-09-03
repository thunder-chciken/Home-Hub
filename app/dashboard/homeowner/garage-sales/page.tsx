import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["homeowner", "admin"], "/dashboard/homeowner/garage-sales");

  return (
    <DashboardPage
      title="My garage sales"
      description="Listings you have posted, and when each address becomes visible."
    >
      <PendingFeature title="No garage sales yet" milestone="Milestone 5">
        <p>
          Sales you post will appear here with their moderation status, and you will be able to
          change when the exact address becomes public or cancel the listing entirely.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
