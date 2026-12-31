"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { NavLink } from "@/components/layout/nav-link";
import { buttonVariants } from "@/components/ui/button";
import { primaryNav } from "@/lib/config/site";
import { cn } from "@/lib/utils";

/** Header navigation for small screens: an accessible disclosure panel. */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const pathname = usePathname();
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Close on any route change — including browser back/forward — so the panel
  // never survives a navigation. Adjusting state during render (rather than in
  // an effect) avoids a flash of the stale open panel.
  const [renderedPath, setRenderedPath] = useState(pathname);
  if (renderedPath !== pathname) {
    setRenderedPath(pathname);
    setOpen(false);
  }

  // Escape closes the panel and returns focus to the control that opened it.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="text-ink-strong hover:bg-accent-soft rounded-control inline-flex size-11 items-center justify-center"
      >
        {open ? (
          <X aria-hidden="true" className="size-6" />
        ) : (
          <Menu aria-hidden="true" className="size-6" />
        )}
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="border-line bg-surface shadow-raised absolute inset-x-0 top-full border-b"
      >
        <nav aria-label="Site" className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 sm:px-6">
          {primaryNav.map((item) => (
            <NavLink key={item.href} href={item.href} className="px-3 py-3 text-base">
              {item.label}
            </NavLink>
          ))}
          <div className="border-line mt-2 flex flex-col gap-2 border-t pt-4">
            <Link href="/pros/signup" className={cn(buttonVariants({ block: true }))}>
              Service provider sign up
            </Link>
            <Link
              href="/agents/signup"
              className={cn(buttonVariants({ variant: "secondary", block: true }))}
            >
              Real estate agent sign up
            </Link>
            <Link
              href="/agents/signup?role=owner"
              className={cn(buttonVariants({ variant: "secondary", block: true }))}
            >
              For sale by owner sign up
            </Link>
            <Link
              href="/places/signup"
              className={cn(buttonVariants({ variant: "secondary", block: true }))}
            >
              Restaurant or shop sign up
            </Link>
            <Link
              href="/sign-in"
              className={cn(buttonVariants({ variant: "secondary", block: true }))}
            >
              Sign in
            </Link>
          </div>
        </nav>
      </div>
    </div>
  );
}
