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
        "rounded-full px-[15px] py-[9px] text-sm font-semibold",
        "transition-colors",
        // A filled pill marks "you are here" — a shape change as well as a
        // colour one, so it survives greyscale and colour-blindness.
        isActive
          ? "bg-accent text-accent-ink"
          : "text-ink-strong hover:bg-accent-soft hover:text-accent-text",
        className,
      )}
    >
      {children}
    </Link>
  );
}
