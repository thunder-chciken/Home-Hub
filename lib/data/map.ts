import "server-only";

import { cache } from "react";

import { createSupabasePublicClient } from "@/lib/db/public";
import { features } from "@/lib/env/server";

/**
 * Map data.
 *
 * Deliberately narrow. A map needs a coordinate, a label and a link; giving it
 * the full directory projection would make the map endpoint an accidental bulk
 * export of everything. These types carry what a pin draws and nothing else.
 *
 * Two privacy rules are already resolved in SQL before anything reaches here:
 *
 *   Providers  a business appears at its own address only if it opted in to
 *              publishing that address. Otherwise it appears at the centre of
 *              each metro it serves, and the address columns come back null.
 *   Sales      exact coordinates only after the poster's reveal time, rounded
 *              ones before it, and the row disappears entirely once the sale
 *              has ended.
 *
 * Neither decision is made in TypeScript, so neither can be got wrong at a call
 * site.
 */

export type ProviderPin = {
  kind: "provider";
  id: string;
  slug: string;
  name: string;
  tagline: string;
  latitude: number;
  longitude: number;
  /** True when the pin is the business's own address rather than a metro centre. */
  isExactLocation: boolean;
  address: string | null;
  marketSlug: string;
  marketName: string;
  categorySlugs: string[];
  isDemo: boolean;
};

export type GarageSalePin = {
  kind: "sale";
  id: string;
  slug: string;
  title: string;
  latitude: number;
  longitude: number;
  /** True once the poster's reveal time has passed. */
  addressRevealed: boolean;
  address: string | null;
  neighborhood: string;
  marketSlug: string;
  marketName: string;
  startAt: string;
  endAt: string;
  itemCategories: string[];
  isDemo: boolean;
};

export type MapPin = ProviderPin | GarageSalePin;

type ProviderMapRow = {
  id: string;
  slug: string;
  public_name: string;
  tagline: string;
  is_demo: boolean;
  show_public_address: boolean;
  address_line1: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  latitude: number | null;
  longitude: number | null;
  is_exact_location: boolean;
  market_slug: string;
  market_name: string;
  state_code: string;
  category_slugs: string[] | null;
};

function formatAddress(row: ProviderMapRow): string | null {
  if (!row.show_public_address) return null;
  const parts = [row.address_line1, row.address_city, row.address_state, row.address_zip].filter(
    Boolean,
  );
  return parts.length > 0 ? parts.join(", ") : null;
}

export const listProviderPins = cache(
  async (filters: { marketSlug?: string; categorySlug?: string } = {}): Promise<ProviderPin[]> => {
    if (!features.database) return [];

    const supabase = createSupabasePublicClient();
    let query = supabase.from("public_provider_map").select("*");

    if (filters.marketSlug) query = query.eq("market_slug", filters.marketSlug);

    const { data, error } = await query;

    if (error) {
      console.error("Could not load provider pins", { message: error.message });
      return [];
    }

    return (data as ProviderMapRow[])
      .filter((row) => row.latitude !== null && row.longitude !== null)
      .filter(
        (row) => !filters.categorySlug || (row.category_slugs ?? []).includes(filters.categorySlug),
      )
      .map((row) => ({
        kind: "provider" as const,
        // A business serving three metros produces three pins, so the id has to
        // include the metro or React sees duplicate keys.
        id: `${row.id}:${row.market_slug}`,
        slug: row.slug,
        name: row.public_name,
        tagline: row.tagline,
        latitude: row.latitude!,
        longitude: row.longitude!,
        isExactLocation: Boolean(row.is_exact_location),
        address: formatAddress(row),
        marketSlug: row.market_slug,
        marketName: row.market_name,
        categorySlugs: row.category_slugs ?? [],
        isDemo: Boolean(row.is_demo),
      }));
  },
);

type SaleMapRow = {
  id: string;
  slug: string;
  title: string;
  neighborhood: string;
  zip_code: string;
  market_slug: string;
  market_name: string;
  start_at: string;
  end_at: string;
  address_revealed: boolean;
  address_line1: string | null;
  latitude: number | null;
  longitude: number | null;
  item_categories: string[] | null;
  is_demo: boolean;
};

export const listGarageSalePins = cache(
  async (filters: { marketSlug?: string } = {}): Promise<GarageSalePin[]> => {
    if (!features.database) return [];

    const supabase = createSupabasePublicClient();
    let query = supabase.from("public_garage_sale_listings").select("*").order("start_at");

    if (filters.marketSlug) query = query.eq("market_slug", filters.marketSlug);

    const { data, error } = await query;

    if (error) {
      console.error("Could not load garage sale pins", { message: error.message });
      return [];
    }

    return (data as SaleMapRow[])
      .filter((row) => row.latitude !== null && row.longitude !== null)
      .map((row) => ({
        kind: "sale" as const,
        id: row.id,
        slug: row.slug,
        title: row.title,
        latitude: row.latitude!,
        longitude: row.longitude!,
        addressRevealed: Boolean(row.address_revealed),
        // Null before reveal — the view withholds it, so there is nothing here
        // to leak early.
        address: row.address_revealed
          ? [row.address_line1, row.market_name, row.zip_code].filter(Boolean).join(", ")
          : null,
        neighborhood: row.neighborhood || row.market_name,
        marketSlug: row.market_slug,
        marketName: row.market_name,
        startAt: row.start_at,
        endAt: row.end_at,
        itemCategories: row.item_categories ?? [],
        isDemo: Boolean(row.is_demo),
      }));
  },
);

export type MapView = { latitude: number; longitude: number; zoom: number };

/**
 * Where to open the map.
 *
 * A named metro opens on that metro. Otherwise the view is fitted to whatever
 * pins there are, so an empty region does not open on an empty ocean.
 */
export function fitView(pins: MapPin[], fallback: MapView): MapView {
  if (pins.length === 0) return fallback;
  if (pins.length === 1) {
    return { latitude: pins[0]!.latitude, longitude: pins[0]!.longitude, zoom: 12 };
  }

  const lats = pins.map((pin) => pin.latitude);
  const lngs = pins.map((pin) => pin.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const span = Math.max(maxLat - minLat, maxLng - minLng);
  // Rough but adequate: each zoom level halves the visible span.
  const zoom = span > 12 ? 4 : span > 6 ? 5 : span > 3 ? 6 : span > 1.5 ? 8 : span > 0.5 ? 9 : 11;

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    zoom,
  };
}

/**
 * The pin for one garage sale.
 *
 * Fetched from the map projection rather than by widening `GarageSaleSummary`
 * with coordinates. That type deliberately has nowhere to put a latitude — a
 * unit test enforces it — and that structural guarantee is worth more than the
 * convenience of one fewer query. This view resolves rounded-versus-exact in
 * SQL, so a detail page cannot show a precise pin early even if it tried.
 */
export async function getGarageSalePin(slug: string): Promise<GarageSalePin | null> {
  const pins = await listGarageSalePins();
  return pins.find((pin) => pin.slug === slug) ?? null;
}

/**
 * Every pin for one provider.
 *
 * A business that opted in to publishing its address gets a single exact pin.
 * One that did not gets a pin at the centre of each metro it serves — which on
 * a profile page reads as coverage, and is the honest answer rather than a
 * precise-looking dot in the wrong place.
 */
export async function getProviderPins(slug: string): Promise<ProviderPin[]> {
  const pins = await listProviderPins();
  return pins.filter((pin) => pin.slug === slug);
}
