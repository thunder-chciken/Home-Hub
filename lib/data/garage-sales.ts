import "server-only";

import { cache } from "react";

import { activeLocality } from "@/lib/config/locality";
import { createSupabasePublicClient } from "@/lib/db/public";
import { features } from "@/lib/env/server";
import type { GarageSaleSummary } from "@/lib/types";

/**
 * Garage-sale reads.
 *
 * Two guarantees hold here, and both are made in SQL rather than in this file
 * (see `public_garage_sale_listings` and `docs/PRIVACY_MODEL.md`):
 *
 *   1. The exact address and coordinates are null until the poster's chosen
 *      reveal time. This module never sees them before then, so it cannot leak
 *      them by mistake.
 *   2. A sale disappears from the view the moment it ends — checked on read,
 *      not only by the scheduled job, so a missed cron run cannot expose an
 *      address.
 */

type ListingRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  neighborhood: string;
  zip_code: string;
  start_at: string;
  end_at: string;
  rain_date: string | null;
  address_reveal_at: string;
  payment_methods_json: string[] | null;
  access_notes: string | null;
  is_demo: boolean;
  address_revealed: boolean;
  address_line1: string | null;
  item_categories: string[] | null;
};

function toSale(row: ListingRow): GarageSaleSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    neighborhood: row.neighborhood,
    zipCode: row.zip_code,
    // Before reveal the view gives us no address, so the approximate area is
    // all there is to show. After reveal we show the real thing.
    approximateArea: row.address_revealed
      ? (row.address_line1 ?? `Near ${row.neighborhood}`)
      : `Near ${row.neighborhood}`,
    addressRevealAt: row.address_reveal_at,
    startAt: row.start_at,
    endAt: row.end_at,
    rainDate: row.rain_date,
    itemCategories: row.item_categories ?? [],
    paymentMethods: row.payment_methods_json ?? [],
    accessNotes: row.access_notes,
    isDemo: row.is_demo,
  };
}

const loadListings = cache(async (): Promise<GarageSaleSummary[]> => {
  if (!features.database) return [];

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("public_garage_sale_listings")
    .select("*")
    .order("start_at");

  if (error) {
    console.error("Failed to load garage sales", { message: error.message });
    return [];
  }

  return (data as ListingRow[]).map(toSale);
});

/** True once the poster's chosen reveal time has passed and the sale is live. */
export function isAddressRevealed(sale: GarageSaleSummary, now = new Date()): boolean {
  return new Date(sale.addressRevealAt) <= now && new Date(sale.endAt) > now;
}

/** True once the sale has finished. Expired sales leave public output. */
export function isExpired(sale: GarageSaleSummary, now = new Date()): boolean {
  return new Date(sale.endAt) <= now;
}

export type GarageSaleFilters = {
  /** Saturday and Sunday of the coming weekend. */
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
  let sales = await loadListings();

  // Belt and braces: the view already excludes finished sales.
  sales = sales.filter((sale) => !isExpired(sale, now));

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
  const sales = await loadListings();
  return sales.find((sale) => sale.slug === slug && !isExpired(sale, now));
}

/** Every currently active sale slug. */
export async function listGarageSaleSlugs(): Promise<string[]> {
  const sales = await loadListings();
  return sales.map((sale) => sale.slug);
}

/** Slugs the sitemap may advertise: active, and not demo records. */
export async function listIndexableGarageSaleSlugs(): Promise<string[]> {
  const sales = await loadListings();
  return sales.filter((sale) => !sale.isDemo).map((sale) => sale.slug);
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

/** Item categories offered as browsing filters. */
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
