"use client";

import { ChevronDown, Home, KeyRound, Store, Wrench } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const ITEMS = [
  {
    href: "/pros/signup",
    title: "Home service pro",
    line: "Plumbers, roofers, electricians…",
    Icon: Wrench,
  },
  {
    href: "/agents/signup",
    title: "Real estate agent",
    line: "Post listings, get calls",
    Icon: Home,
  },
  {
    href: "/agents/signup?role=owner",
    title: "For sale by owner",
    line: "Sell your own home, no agent",
    Icon: KeyRound,
  },
  {
    href: "/places/signup",
    title: "Restaurant or shop",
    line: "Eat, drink & shop listings",
    Icon: Store,
  },
] as const;

/** One "Sign up" button in the header with a small menu of the practice sign-ups. */
export function SignupMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={root} className="relative hidden sm:block">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1 rounded-full bg-[#0449f0] pr-3 pl-4 text-[14px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(4,73,240,0.7)] transition-colors hover:bg-[#0338c0] focus-visible:ring-2 focus-visible:ring-[#0449f0] focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.97]"
      >
        Sign up
        <ChevronDown
          aria-hidden="true"
          className="size-4 transition-transform duration-200"
          style={{ transform: open ? "rotate(180deg)" : undefined }}
        />
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            style={{ transformOrigin: "top right" }}
            className="absolute top-11 right-0 z-50 w-[290px] overflow-hidden rounded-[18px] border border-white/60 bg-white/90 p-1.5 shadow-[0_18px_48px_-12px_rgba(16,32,74,0.35)] backdrop-blur-xl"
          >
            {ITEMS.map(({ href, title, line, Icon }) => (
              <Link
                key={href}
                href={href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-[12px] px-3 py-2.5 outline-none hover:bg-[#eef3ff] focus-visible:bg-[#eef3ff]"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#e8f0ff] text-[#0338c0]">
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold text-[#07080b]">{title}</span>
                  <span className="block truncate text-[13px] text-[#575e6c]">{line}</span>
                </span>
              </Link>
            ))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
