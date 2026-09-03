import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["admin"], "/dashboard/admin/requests");

  return (
    <DashboardPage
      title="Request moderation"
      description="Review incoming requests and assign up to three eligible providers."
    >
      <PendingFeature title="The moderation queue is not built yet" milestone="Milestone 3">
        <p>
          Each request will show its details alongside a deterministic list of eligible providers —
          filtered by category, service area, approval status and current lead load. Assignment is a
          human decision, capped at three, and the reason is recorded.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
