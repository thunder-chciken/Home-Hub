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
        "rounded-control px-3 py-2 text-[0.6875rem] font-medium tracking-[0.14em] uppercase",
        "transition-colors",
        // The active item carries an underline as well as a colour shift, so
        // "you are here" survives greyscale and colour-blindness.
        isActive
          ? "text-ink-strong decoration-accent underline decoration-2 underline-offset-[0.6rem]"
          : "text-ink-muted hover:text-ink-strong",
        className,
      )}
    >
      {children}
    </Link>
  );
}
