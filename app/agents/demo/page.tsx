import type { Metadata } from "next";

import { AgentDemo } from "@/components/agents/agent-demo";
import { Container } from "@/components/ui/container";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Sample Agent Dashboards",
  robots: { index: false, follow: false },
};

export default function AgentDemoPage() {
  return (
    <>
      <PageHeader
        title="Sample agent dashboards"
        eyebrow="For real estate agents"
        description="Five made-up agents with made-up numbers. Click one to see the stats dashboard the way they would."
        trail={[
          { href: "/agents", label: "For Agents" },
          { href: "/agents/demo", label: "Samples" },
        ]}
      />
      <Container width="default" className="py-8 lg:py-12">
        <AgentDemo />
      </Container>
    </>
  );
}
