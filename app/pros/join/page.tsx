import { redirect } from "next/navigation";

import { planFromParam } from "@/lib/pros/types";

/** The plan buttons on /advertise land here; sign-up lives in the panel. */
export default async function ProJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const { plan } = await searchParams;
  redirect(`/pros/panel?plan=${planFromParam(plan)}`);
}
