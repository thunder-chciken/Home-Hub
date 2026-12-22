import type { Metadata } from "next";

import { AgentPanel } from "@/components/agents/agent-panel";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Agent Panel",
  robots: { index: false, follow: false },
};

export default function AgentPanelPage() {
  return (
    <>
      <PageHeader
        title="Agent panel"
        eyebrow="Prototype · saves to this browser"
        trail={[
          { href: "/agents", label: "For Agents" },
          { href: "/agents/panel", label: "Panel" },
        ]}
      />
      <Container width="default" className="py-8 lg:py-12">
        <AgentPanel />
      </Container>
    </>
  );
}
