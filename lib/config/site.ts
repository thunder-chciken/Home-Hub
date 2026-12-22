import { ACTIVE_STATES, COVERAGE_LABEL, COVERAGE_SHORT } from "@/lib/config/geography";
import { clientEnv } from "@/lib/env/client";

/**
 * Single source of truth for product identity and navigation.
 *
 * Copy rules (spec sections 8 and 29): no "best", "top-rated", "fully
 * verified" or comparable unsupported claims anywhere in this file.
 */
export const siteConfig = {
  /**
   * The product name comes from configuration, not from a literal in a
   * component. Renaming is `NEXT_PUBLIC_APP_NAME` plus a redeploy — which
   * mattered when the product went from one city to two states.
   */
  name: clientEnv.NEXT_PUBLIC_APP_NAME,
  url: clientEnv.NEXT_PUBLIC_APP_URL,
  coverage: {
    label: COVERAGE_LABEL,
    short: COVERAGE_SHORT,
    states: ACTIVE_STATES,
    /** Both states are Central; kept here so a future market need not be. */
    timeZone: "America/Chicago",
  },
  tagline: "Home services across Texas and Oklahoma",
  description:
    "Tell us what your home needs and we'll connect you with up to three relevant providers serving your area. Plus neighbourhood garage sales, all in one place.",
  contactEmail: "hello@example.com",
} as const;

export type NavItem = {
  href: string;
  label: string;
  description?: string;
};

/** Primary header navigation. */
export const primaryNav: readonly NavItem[] = [
  { href: "/services", label: "Find a Service" },
  { href: "/map", label: "Map" },
  { href: "/garage-sales", label: "Garage Sales" },
  { href: "/providers", label: "For Providers" },
  { href: "/agents", label: "For Agents" },
  { href: "/advertise", label: "Advertise" },
] as const;

/** Footer navigation, grouped by column. */
export const footerNav: readonly { title: string; items: readonly NavItem[] }[] = [
  {
    title: "Homeowners",
    items: [
      { href: "/services", label: "Browse services" },
      { href: "/garage-sales", label: "Garage sales" },
      { href: "/map", label: "Map" },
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

/**
 * The general "describe your job, we send it to up to three pros" request
 * flow. Off (Matt, Dec 2026): homeowners browse and pick a pro themselves;
 * any form belongs on a single pro's profile and goes to that pro only.
 * The /request-service code stays in place, unlinked, behind this switch.
 */
export const HOMEOWNER_REQUESTS = false;
