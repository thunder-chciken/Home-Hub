import { notFound } from "next/navigation";

import { HOMEOWNER_REQUESTS } from "@/lib/config/site";

/** The general request flow is switched off; see HOMEOWNER_REQUESTS. */
export default function RequestServiceLayout({ children }: { children: React.ReactNode }) {
  if (!HOMEOWNER_REQUESTS) notFound();
  return children;
}
