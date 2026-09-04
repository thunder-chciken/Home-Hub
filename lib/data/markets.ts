import "server-only";

import { cache } from "react";

import { ACTIVE_STATES, type StateCode } from "@/lib/config/geography";
import { createSupabasePublicClient } from "@/lib/db/public";
import { features } from "@/lib/env/server";

/**
 * Markets — the metros and cities we serve.
 *
 * Read from the database rather than a checked-in list: there are 37 today,
 * coverage grows, and an administrator adding a market should not require a
 * deploy. Public reads go through the cookie-free client so market pages stay
 * statically renderable.
 */

export type Market = {
  id: string;
  stateCode: StateCode;
  stateName: string;
  name: string;
  slug: string;
  kind: "metro" | "city" | "statewide_other";
  description: string;
  displayOrder: number;
  /** The fallback market for its state — what makes coverage genuinely statewide. */
  isCatchAll: boolean;
  /** Approximate centre, for opening a map somewhere sensible. */
  latitude: number | null;
  longitude: number | null;
  mapZoom: number;
};

type MarketRow = {
  id: string;
  state_code: string;
  name: string;
  slug: string;
  kind: string;
  description: string;
  display_order: number;
  is_catch_all: boolean;
  latitude: number | null;
  longitude: number | null;
  map_zoom: number;
};

function toMarket(row: MarketRow): Market {
  const state = ACTIVE_STATES.find((entry) => entry.code === row.state_code);
  return {
    id: row.id,
    stateCode: row.state_code as StateCode,
    stateName: state?.name ?? row.state_code,
    name: row.name,
    slug: row.slug,
    kind: row.kind as Market["kind"],
    description: row.description,
    displayOrder: row.display_order,
    isCatchAll: row.is_catch_all,
    latitude: row.latitude,
    longitude: row.longitude,
    mapZoom: row.map_zoom ?? 10,
  };
}

const loadMarkets = cache(async (): Promise<Market[]> => {
  if (!features.database) return [];

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("markets")
    .select(
      "id, state_code, name, slug, kind, description, display_order, is_catch_all, latitude, longitude, map_zoom",
    )
    .eq("is_active", true)
    .order("state_code")
    .order("display_order");

  if (error) {
    console.error("Could not load markets", { message: error.message });
    return [];
  }

  return (data as MarketRow[]).map(toMarket);
});

export async function listMarkets(): Promise<Market[]> {
  return loadMarkets();
}

/** Markets grouped by state, in display order — the shape a picker wants. */
export async function listMarketsByState(): Promise<
  { code: StateCode; name: string; markets: Market[] }[]
> {
  const markets = await loadMarkets();

  return ACTIVE_STATES.map((state) => ({
    code: state.code,
    name: state.name,
    markets: markets.filter((market) => market.stateCode === state.code),
  })).filter((group) => group.markets.length > 0);
}

export async function getMarketBySlug(slug: string): Promise<Market | undefined> {
  const markets = await loadMarkets();
  return markets.find((market) => market.slug === slug);
}

export async function getMarketById(id: string): Promise<Market | undefined> {
  const markets = await loadMarkets();
  return markets.find((market) => market.id === id);
}

/** Named metros only — the catch-all rows are a fallback, not a destination. */
export async function listBrowsableMarkets(): Promise<Market[]> {
  const markets = await loadMarkets();
  return markets.filter((market) => !market.isCatchAll);
}

/** The largest markets, for the homepage. Display order encodes size. */
export async function listFeaturedMarkets(limit = 6): Promise<Market[]> {
  const markets = await listBrowsableMarkets();
  return markets.toSorted((a, b) => a.displayOrder - b.displayOrder).slice(0, limit);
}
