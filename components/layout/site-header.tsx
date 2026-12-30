import Link from "next/link";

import { AuthNav } from "@/components/layout/auth-nav";
import { BrandMark } from "@/components/layout/brand-mark";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NavLink } from "@/components/layout/nav-link";
import { Container } from "@/components/ui/container";
import { primaryNav } from "@/lib/config/site";

export function SiteHeader() {
  return (
    <header className="bg-surface/85 sticky top-0 z-40 backdrop-blur-xl">
      <Container width="full" className="relative flex h-[72px] items-center justify-between gap-4">
        <Link href="/" className="rounded-control -m-1 p-1">
          <BrandMark />
          <span className="sr-only">— home</span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex lg:items-center lg:gap-2">
          {primaryNav.map((item) => (
            <NavLink key={item.href} href={item.href}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/pros/signup"
            className="hidden h-9 items-center rounded-full bg-[#0449f0] px-4 text-[14px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(4,73,240,0.7)] transition-colors hover:bg-[#0338c0] focus-visible:ring-2 focus-visible:ring-[#0449f0] focus-visible:ring-offset-2 focus-visible:outline-none sm:inline-flex"
          >
            Pro sign up
          </Link>
          <Link
            href="/agents/signup"
            className="hidden h-9 items-center rounded-full bg-[#e8f0ff] px-4 text-[14px] font-semibold text-[#0338c0] transition-colors hover:bg-[#d8e5ff] focus-visible:ring-2 focus-visible:ring-[#0449f0] focus-visible:ring-offset-2 focus-visible:outline-none sm:inline-flex"
          >
            Agent sign up
          </Link>
          <AuthNav />
          <MobileNav />
        </div>
      </Container>
    </header>
  );
}
