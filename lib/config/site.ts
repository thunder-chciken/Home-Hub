import { clientEnv } from "@/lib/env/client";

/**
 * Single source of truth for product identity and navigation.
 *
 * Copy rules (spec sections 8 and 29): no "best", "top-rated", "fully
 * verified" or comparable unsupported claims anywhere in this file.
 */
export const siteConfig = {
  name: clientEnv.NEXT_PUBLIC_APP_NAME,
  url: clientEnv.NEXT_PUBLIC_APP_URL,
  market: {
    city: "Plano",
    state: "Texas",
    stateAbbr: "TX",
    label: "Plano, Texas",
    timeZone: "America/Chicago",
  },
  tagline: "Plano's Local Home-Service Connection",
  description:
    "Tell us what your Plano home needs and we'll connect you with up to three relevant local providers. Plus neighbourhood garage sales, all in one place.",
  contactEmail: "hello@planohomehub.example",
} as const;

export type NavItem = {
  href: string;
  label: string;
  description?: string;
};

/** Primary header navigation. */
export const primaryNav: readonly NavItem[] = [
  { href: "/services", label: "Find a Service" },
  { href: "/garage-sales", label: "Garage Sales" },
  { href: "/providers", label: "For Providers" },
  { href: "/advertise", label: "Advertise" },
] as const;

/** Footer navigation, grouped by column. */
export const footerNav: readonly { title: string; items: readonly NavItem[] }[] = [
  {
    title: "Homeowners",
    items: [
      { href: "/services", label: "Browse services" },
      { href: "/request-service", label: "Request a service" },
      { href: "/garage-sales", label: "Garage sales" },
      { href: "/how-it-works", label: "How it works" },
    ],
  },
  {
    title: "Providers",
    items: [
      { href: "/providers", label: "Provider directory" },
      { href: "/providers/apply", label: "Apply to join" },
      { href: "/advertise", label: "Advertising plans" },
      { href: "/provider-agreement", label: "Provider agreement" },
    ],
  },
  {
    title: "About",
    items: [
      { href: "/about", label: "About us" },
      { href: "/trust-and-safety", label: "Trust and safety" },
      { href: "/contact", label: "Contact" },
      { href: "/report", label: "Report a listing" },
    ],
  },
  {
    title: "Policies",
    items: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "/advertising-disclosure", label: "Advertising disclosure" },
      { href: "/garage-sale-rules", label: "Garage-sale rules" },
    ],
  },
] as const;
