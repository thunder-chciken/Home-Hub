import Link from "next/link";

import { BrandMark } from "@/components/layout/brand-mark";
import { Container } from "@/components/ui/container";
import { footerNav, siteConfig } from "@/lib/config/site";

export function SiteFooter() {
  const year = new Date().getUTCFullYear();

  return (
    <footer className="bg-surface-inverse text-ink-inverse-muted mt-auto">
      <Container width="wide" className="py-14 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_repeat(4,1fr)]">
          <div className="max-w-xs">
            <BrandMark inverse />
            <p className="mt-5 text-sm leading-relaxed">
              A connection service for {siteConfig.coverage.label}. We introduce homeowners to local
              home-service businesses — we do not perform the work or guarantee its outcome.
            </p>
          </div>

          {footerNav.map((group) => (
            <nav key={group.title} aria-labelledby={`footer-${group.title.toLowerCase()}`}>
              <h2
                id={`footer-${group.title.toLowerCase()}`}
                className="eyebrow text-ink-inverse font-sans"
              >
                {group.title}
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="hover:text-ink-inverse rounded-sm underline-offset-4 transition-colors hover:underline"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-ink-inverse-muted/25 mt-14 border-t pt-6 text-sm">
          <p>
            Sponsored placements are paid advertising and are labelled &ldquo;Sponsored&rdquo;
            wherever they appear. Paid placement does not imply endorsement, and never determines
            which providers receive a homeowner&rsquo;s request. See our{" "}
            <Link
              href="/advertising-disclosure"
              className="text-ink-inverse underline underline-offset-2"
            >
              advertising disclosure
            </Link>
            .
          </p>
          <p className="mt-4">
            &copy; {year} {siteConfig.name}. Serving {siteConfig.coverage.label}.
          </p>
        </div>
      </Container>
    </footer>
  );
}
