"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

/**
 * Navigation link that marks the current section with `aria-current` as well
 * as a visual treatment — status is never colour-only.
 */
export function NavLink({
  href,
  children,
  className,
  onNavigate,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "rounded-control px-3 py-2 text-sm font-medium transition-colors",
        isActive
          ? "text-accent-hover bg-accent-soft"
          : "text-ink hover:text-accent-hover hover:bg-accent-soft/60",
        className,
      )}
    >
      {children}
    </Link>
  );
}
