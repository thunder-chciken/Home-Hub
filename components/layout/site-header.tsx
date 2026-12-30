import Link from "next/link";

import { AuthNav } from "@/components/layout/auth-nav";
import { BrandMark } from "@/components/layout/brand-mark";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NavLink } from "@/components/layout/nav-link";
import { SignupMenu } from "@/components/layout/signup-menu";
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
          <SignupMenu />
          <AuthNav />
          <MobileNav />
        </div>
      </Container>
    </header>
  );
}
