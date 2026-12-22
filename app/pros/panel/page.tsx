import type { Metadata } from "next";

import { ProPanel } from "@/components/pros/pro-panel";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth/session";
import { features } from "@/lib/env/server";
import { planFromParam } from "@/lib/pros/types";

export const metadata: Metadata = {
  title: "Business Panel",
  robots: { index: false, follow: false },
};

export default async function ProPanelPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const { plan } = await searchParams;
  const initialPlan = planFromParam(plan);
  // Sign in (or create an account) first; the panel then sets up the
  // business on top of that account.
  const user = features.database
    ? await requireUser(`/pros/panel${plan ? `?plan=${initialPlan}` : ""}`)
    : null;

  return (
    <>
      <PageHeader
        title="Business panel"
        eyebrow="For home service pros"
        trail={[
          { href: "/advertise", label: "For Pros" },
          { href: "/pros/panel", label: "Panel" },
        ]}
      />
      <Container width="wide" className="py-8 lg:py-12">
        {user ? (
          <ProPanel isAdmin={user.role === "admin"} initialPlan={initialPlan} />
        ) : (
          <p className="text-ink-muted">The business panel isn&rsquo;t available right now.</p>
        )}
      </Container>
    </>
  );
}
