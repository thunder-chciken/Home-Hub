import type { Metadata } from "next";

import { DashboardNav, type DashboardNavItem } from "@/components/dashboards/dashboard-nav";
import { SignOutButton } from "@/components/dashboards/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { requireUser, roleLabel, type UserRole } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Dashboard",
  // Nothing under /dashboard is ever indexable: it is all private data.
  robots: { index: false, follow: false },
};

const navByRole: Record<UserRole, readonly DashboardNavItem[]> = {
  homeowner: [
    { href: "/dashboard/homeowner/requests", label: "My requests" },
    { href: "/dashboard/homeowner/garage-sales", label: "My garage sales" },
    { href: "/dashboard/homeowner/saved", label: "Saved" },
  ],
  provider_member: [
    { href: "/dashboard/provider/leads", label: "Leads" },
    { href: "/dashboard/provider/profile", label: "Business profile" },
    { href: "/dashboard/provider/credentials", label: "Credentials" },
    { href: "/dashboard/provider/advertising", label: "Advertising" },
  ],
  admin: [
    { href: "/dashboard/admin", label: "Overview" },
    { href: "/dashboard/admin/requests", label: "Requests" },
    { href: "/dashboard/admin/providers", label: "Providers" },
    { href: "/dashboard/admin/garage-sales", label: "Garage sales" },
    { href: "/dashboard/admin/reports", label: "Reports" },
    { href: "/dashboard/admin/advertisers", label: "Advertisers" },
    { href: "/agents/panel", label: "Agents" },
  ],
};

/**
 * Dashboard shell.
 *
 * The `requireUser()` here is the layout-level check. It is convenience, not
 * the boundary — each page re-checks its own role, because a layout guard alone
 * is not a security control: Next.js does not guarantee a layout re-renders on
 * every navigation beneath it. Row-level security is what actually protects the
 * data underneath either.
 */
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser("/dashboard");
  const nav = navByRole[user.role];

  return (
    <Container width="wide" className="py-8 lg:py-12">
      <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="border-line bg-surface rounded-card border p-4">
            <p className="text-ink-strong font-display font-semibold">
              {user.displayName ?? user.email}
            </p>
            <p className="mt-1.5">
              <Badge tone="info">{roleLabel(user.role)}</Badge>
            </p>
            <div className="border-line mt-4 border-t pt-4">
              <DashboardNav items={nav} />
            </div>
            <div className="border-line mt-4 border-t pt-4">
              <SignOutButton />
            </div>
          </div>
        </aside>

        <div className="min-w-0">{children}</div>
      </div>
    </Container>
  );
}
