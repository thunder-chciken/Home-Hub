import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["provider_member", "admin"], "/dashboard/provider/profile");

  return (
    <DashboardPage
      title="Business profile"
      description="What Plano homeowners see when they look you up."
    >
      <PendingFeature title="The profile editor is not built yet" milestone="Milestone 4">
        <p>
          You will be able to edit your public name, description, categories, Plano ZIP codes
          served, hours, payment methods and gallery. Approval state and publication are not
          editable here — those are an administrator&rsquo;s decision, and the database enforces
          that.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
