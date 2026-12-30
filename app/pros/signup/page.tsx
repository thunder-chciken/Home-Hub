import type { Metadata } from "next";

import { SignupFlow } from "@/components/pros/signup-flow";

export const metadata: Metadata = {
  title: "Pro Sign Up (Practice)",
  robots: { index: false, follow: false },
};

/** Practice sign-up for home service pros. No account, nothing saved. */
export default function ProSignupPage() {
  return <SignupFlow />;
}
