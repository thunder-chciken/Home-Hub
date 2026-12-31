import type { Metadata } from "next";

import { AgentPracticeFlow } from "@/components/agents/agent-practice-flow";

export const metadata: Metadata = {
  title: "Agent Sign Up (Practice)",
  robots: { index: false, follow: false },
};

/**
 * Practice sign-up for real estate agents and for owners selling their own
 * home (?role=owner). No account, nothing saved.
 */
export default async function AgentSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string | string[] }>;
}) {
  const { role } = await searchParams;
  return <AgentPracticeFlow initialRole={role === "owner" ? "owner" : "agent"} />;
}
