import { redirect } from "next/navigation";

import { dashboardPathForRole, requireUser } from "@/lib/auth/session";

/** Role-aware entry point: sends each user to the dashboard that fits them. */
export default async function DashboardIndexPage() {
  const user = await requireUser("/dashboard");
  redirect(dashboardPathForRole(user.role));
}
