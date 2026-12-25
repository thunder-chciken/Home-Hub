import Link from "next/link";

import { BrandMark } from "@/components/layout/brand-mark";
import { Container } from "@/components/ui/container";
import { footerNav, siteConfig } from "@/lib/config/site";

const quickLinks = [
  { href: "/about", label: "About us" },
  { href: "/advertise", label: "For Pros" },
  { href: "/agents", label: "For Agents" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
] as const;

export function SiteFooter() {
  const year = new Date().getUTCFullYear();

  return (
    <footer className="text-ink-muted mt-auto bg-white">
      <Container width="full">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 py-8">
          <BrandMark accentRoof />
          <nav aria-label="Quick links">
            <ul className="text-ink-strong flex flex-wrap gap-x-8 gap-y-2 text-sm font-medium">
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:text-accent transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="text-ink-strong text-sm">
            &copy; {year} {siteConfig.name}.
          </p>
        </div>

        <div className="border-line grid grid-cols-2 gap-8 border-t py-10 lg:grid-cols-4">
          {footerNav.map((group) => (
            <nav key={group.title} aria-labelledby={`footer-${group.title.toLowerCase()}`}>
              <h2
                id={`footer-${group.title.toLowerCase()}`}
                className="text-sm font-bold tracking-normal"
              >
                {group.title}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className="hover:text-accent transition-colors">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-line border-t py-6 text-xs leading-relaxed">
          <p>
            A connection service for {siteConfig.coverage.label}. We introduce homeowners to local
            home-service businesses. We do not perform the work or guarantee its outcome. Sponsored
            placements are paid advertising and are labelled &ldquo;Sponsored&rdquo; wherever they
            appear. Paid placement does not imply endorsement, and never determines which providers
            receive a homeowner&rsquo;s request. See our{" "}
            <Link href="/advertising-disclosure" className="text-accent-text underline">
              advertising disclosure
            </Link>
            .
          </p>
        </div>
      </Container>
    </footer>
  );
}
