import Link from "next/link";

import { BrandMark } from "@/components/layout/brand-mark";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NavLink } from "@/components/layout/nav-link";
import { buttonVariants } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { primaryNav } from "@/lib/config/site";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  return (
    <header className="border-line bg-surface/95 sticky top-0 z-40 border-b backdrop-blur-sm">
      <Container width="wide" className="relative flex h-16 items-center justify-between gap-4">
        <Link href="/" className="rounded-control -m-1 p-1">
          <BrandMark />
          <span className="sr-only">— home</span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex lg:items-center lg:gap-1">
          {primaryNav.map((item) => (
            <NavLink key={item.href} href={item.href}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/sign-in"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "hidden sm:inline-flex",
            )}
          >
            Sign in
          </Link>
          <Link
            href="/request-service"
            className={cn(buttonVariants({ size: "sm" }), "hidden sm:inline-flex")}
          >
            Request a service
          </Link>
          <MobileNav />
        </div>
      </Container>
    </header>
  );
}
