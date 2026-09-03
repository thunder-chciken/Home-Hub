import { clientEnv } from "@/lib/env/client";
import { activeLocality } from "@/lib/config/locality";
import type { GarageSaleSummary } from "@/lib/types";

/**
 * Garage-sale data.
 *
 * Milestone 1 reads from the fictional fixtures below; Milestone 5 replaces the
 * source with moderated database rows and real geocoding.
 *
 * Two rules hold in every milestone and are modelled here from the start:
 *
 *   1. **Exact addresses are never in a public payload before reveal time.**
 *      `GarageSaleSummary` has no street-address field at all, so there is
 *      nothing to leak. The approximate area is all the public API carries
 *      until `addressRevealAt` passes.
 *   2. **A sale disappears from public output the moment it ends.** Expiry is
 *      computed on read as well as by the scheduled job, so a listing cannot
 *      linger publicly because a cron run was missed.
 */

/** Return the given weekday (0 = Sunday) in the coming week, at a set hour. */
function upcomingWeekday(weekday: number, hour: number, minute = 0): Date {
  const now = new Date();
  const result = new Date(now);
  const delta = (weekday - now.getUTCDay() + 7) % 7 || 7;
  result.setUTCDate(now.getUTCDate() + delta);
  // Fixture times are expressed in Central Standard Time (UTC-6) for stability.
  result.setUTCHours(hour + 6, minute, 0, 0);
  return result;
}

function buildDemoSales(): readonly GarageSaleSummary[] {
  const saturday = upcomingWeekday(6, 8);
  const saturdayEnd = new Date(saturday);
  saturdayEnd.setUTCHours(saturday.getUTCHours() + 6);

  const sunday = upcomingWeekday(0, 9);
  const sundayEnd = new Date(sunday);
  sundayEnd.setUTCHours(sunday.getUTCHours() + 4);

  // Reveal the (placeholder) address the evening before each sale.
  const revealSaturday = new Date(saturday);
  revealSaturday.setUTCDate(revealSaturday.getUTCDate() - 1);

  const revealSunday = new Date(sunday);
  revealSunday.setUTCDate(revealSunday.getUTCDate() - 1);

  return [
    {
      id: "demo-sale-1",
      slug: "demo-listing-multi-family-sale",
      title: "Demo Listing — Not a Real Sale (Multi-Family)",
      description:
        "Seeded demo content used to build the garage-sale pages. No real sale is taking place and no resident address is represented. The address shown after reveal time is a placeholder.",
      neighborhood: "Downtown Plano",
      zipCode: "75074",
      approximateArea: "Near Downtown Plano — placeholder location",
      addressRevealAt: revealSaturday.toISOString(),
      startAt: saturday.toISOString(),
      endAt: saturdayEnd.toISOString(),
      rainDate: null,
      itemCategories: ["Furniture", "Kids & baby", "Books", "Tools"],
      paymentMethods: ["Cash", "Venmo"],
      accessNotes: "Placeholder access notes. Street parking on the demo block.",
      isDemo: true,
    },
    {
      id: "demo-sale-2",
      slug: "demo-listing-moving-sale",
      title: "Demo Listing — Not a Real Sale (Moving)",
      description:
        "Seeded demo content used to exercise the filters, the map fallback list, and the address-reveal countdown. No real sale, address or resident is represented.",
      neighborhood: "Willow Bend",
      zipCode: "75093",
      approximateArea: "Near Willow Bend — placeholder location",
      addressRevealAt: revealSunday.toISOString(),
      startAt: sunday.toISOString(),
      endAt: sundayEnd.toISOString(),
      rainDate: null,
      itemCategories: ["Home decor", "Kitchen", "Sporting goods"],
      paymentMethods: ["Cash"],
      accessNotes: null,
      isDemo: true,
    },
  ];
}

/** Sales that are published and have not yet ended. */
function activeSales(now = new Date()): readonly GarageSaleSummary[] {
  if (!clientEnv.NEXT_PUBLIC_DEMO_MODE) return [];
  return buildDemoSales().filter((sale) => new Date(sale.endAt) > now);
}

/** True once the poster's chosen reveal time has passed. */
export function isAddressRevealed(sale: GarageSaleSummary, now = new Date()): boolean {
  return new Date(sale.addressRevealAt) <= now && new Date(sale.endAt) > now;
}

/** True once the sale has finished. Expired sales are removed from public output. */
export function isExpired(sale: GarageSaleSummary, now = new Date()): boolean {
  return new Date(sale.endAt) <= now;
}

export type GarageSaleFilters = {
  /** Saturday and Sunday of the current week. */
  thisWeekendOnly?: boolean;
  /** ISO date (YYYY-MM-DD) in the market timezone. */
  date?: string;
  neighborhood?: string;
  itemCategory?: string;
};

/** Saturday 00:00 to Monday 00:00 of the coming weekend, in market time. */
function weekendWindow(now = new Date()): { start: Date; end: Date } {
  const start = new Date(now);
  const daysUntilSaturday = (6 - now.getUTCDay() + 7) % 7;
  start.setUTCDate(now.getUTCDate() + daysUntilSaturday);
  start.setUTCHours(6, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 2);
  return { start, end };
}

export async function listGarageSales(
  filters: GarageSaleFilters = {},
  now = new Date(),
): Promise<GarageSaleSummary[]> {
  let sales = [...activeSales(now)];

  if (filters.thisWeekendOnly) {
    const { start, end } = weekendWindow(now);
    sales = sales.filter((sale) => {
      const startAt = new Date(sale.startAt);
      return startAt >= start && startAt < end;
    });
  }

  if (filters.date) {
    sales = sales.filter((sale) => marketDateKey(sale.startAt) === filters.date);
  }

  if (filters.neighborhood) {
    sales = sales.filter((sale) => sale.neighborhood === filters.neighborhood);
  }

  if (filters.itemCategory) {
    const wanted = filters.itemCategory;
    sales = sales.filter((sale) => sale.itemCategories.includes(wanted));
  }

  return sales.toSorted((a, b) => a.startAt.localeCompare(b.startAt));
}

export async function getGarageSaleBySlug(
  slug: string,
  now = new Date(),
): Promise<GarageSaleSummary | undefined> {
  return activeSales(now).find((sale) => sale.slug === slug);
}

/** Every currently active sale slug. Expired sales are excluded (spec §18). */
export async function listGarageSaleSlugs(): Promise<string[]> {
  return activeSales().map((sale) => sale.slug);
}

/**
 * Slugs the sitemap may advertise: active, and not demo fixtures.
 *
 * Demo listings are served with `noindex`, so advertising them in the sitemap
 * would be self-contradictory.
 */
export async function listIndexableGarageSaleSlugs(): Promise<string[]> {
  return activeSales()
    .filter((sale) => !sale.isDemo)
    .map((sale) => sale.slug);
}

/** The YYYY-MM-DD key for an instant, in the market timezone. */
export function marketDateKey(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: activeLocality.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Item categories offered as filters. */
export const garageSaleItemCategories = [
  "Furniture",
  "Kids & baby",
  "Clothing",
  "Books",
  "Tools",
  "Home decor",
  "Kitchen",
  "Sporting goods",
  "Electronics",
  "Garden & outdoor",
  "Collectibles",
] as const;
