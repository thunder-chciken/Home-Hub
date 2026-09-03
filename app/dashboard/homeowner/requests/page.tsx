import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["homeowner", "admin"], "/dashboard/homeowner/requests");

  return (
    <DashboardPage
      title="My requests"
      description="Everything you have sent us, and which providers received it."
    >
      <PendingFeature title="No requests yet" milestone="Milestone 3">
        <p>
          Once the request form is live, everything you submit appears here — its status, which
          providers we shared it with, when, and why. You will be able to close or cancel a request
          from this page at any time.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
