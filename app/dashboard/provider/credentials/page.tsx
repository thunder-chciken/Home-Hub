import { DashboardPage } from "@/components/dashboards/dashboard-page";
import { PendingFeature } from "@/components/ui/pending-feature";
import { requireRole } from "@/lib/auth/session";

export default async function Page() {
  await requireRole(["provider_member", "admin"], "/dashboard/provider/credentials");

  return (
    <DashboardPage
      title="Credentials"
      description="Licences, insurance and certifications you have given us."
    >
      <PendingFeature title="Credential management is not built yet" milestone="Milestone 4">
        <p>
          Documents you upload are stored privately and are never published. What appears publicly
          is a sentence describing what our team reviewed and through when — written by an
          administrator, not generated from your upload.
        </p>
      </PendingFeature>
    </DashboardPage>
  );
}
