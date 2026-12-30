import type { Metadata } from "next";

import { PlaceSignupFlow } from "@/components/places/place-signup-flow";

export const metadata: Metadata = {
  title: "Restaurant & Shop Sign Up (Practice)",
  robots: { index: false, follow: false },
};

/** Practice sign-up for the Eat & Shop section. No account, nothing saved. */
export default function PlaceSignupPage() {
  return <PlaceSignupFlow />;
}
