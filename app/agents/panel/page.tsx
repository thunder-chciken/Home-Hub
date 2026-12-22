import type { Metadata } from "next";

import { AgentPanel } from "@/components/agents/agent-panel";
import { Notice } from "@/components/agents/shared";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth/session";
import { features } from "@/lib/env/server";

export const metadata: Metadata = {
  title: "Agent Panel",
  robots: { index: false, follow: false },
};

export default async function AgentPanelPage() {
  // Sign in (or create an account) first; the panel then sets up the agent
  // profile on top of that account.
  const user = features.database ? await requireUser("/agents/panel") : null;

  return (
    <>
      <PageHeader
        title="Agent panel"
        eyebrow="For real estate agents"
        trail={[
          { href: "/agents", label: "For Agents" },
          { href: "/agents/panel", label: "Panel" },
        ]}
      />
      <Container width="default" className="py-8 lg:py-12">
        {user ? (
          <AgentPanel isAdmin={user.role === "admin"} />
        ) : (
          <Notice tone="warning">The agent panel isn&rsquo;t available right now.</Notice>
        )}
      </Container>
    </>
  );
}
