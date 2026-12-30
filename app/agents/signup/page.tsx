import type { Metadata } from "next";

import { AgentPracticeFlow } from "@/components/agents/agent-practice-flow";

export const metadata: Metadata = {
  title: "Agent Sign Up (Practice)",
  robots: { index: false, follow: false },
};

/** Practice sign-up for real estate agents. No account, nothing saved. */
export default function AgentSignupPage() {
  return <AgentPracticeFlow />;
}
