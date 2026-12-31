import "server-only";

import { cache } from "react";

import { createSupabasePublicClient } from "@/lib/db/public";
import { features } from "@/lib/env/server";

/**
 * Town and ZIP lookups (migration 0020).
 *
 * Every Oklahoma city and town and every ZIP code area is loaded from Census
 * data; only some towns have a page. `page_status` says which: 'live' has one
 * at `pagePath`, 'soon' is on the rollout list, 'none' is everything else.
 */

export type TownStatus = "live" | "soon" | "none";

export type Town = {
  geoid: string;
  slug: string;
  name: string;
  population: number;
  status: TownStatus;
  pagePath: string | null;
  latitude: number;
  longitude: number;
  marketSlug: string | null;
  marketName: string | null;
  /** True for "Elsewhere in Oklahoma": the town is outside every named metro. */
  marketIsCatchAll: boolean;
};

export type ZipTown = Town & {
  /** Rough count of the town's homes inside this ZIP. */
  estHomes: number;
  shareOfZip: number;
  isPrimary: boolean;
  /** 'nearest' = the ZIP touches no town; this is the closest one. */
  match: "overlap" | "nearest";
};

export type ZipLookup = {
  zip: string;
  latitude: number;
  longitude: number;
  /** Every town the ZIP overlaps, most homes first. */
  towns: ZipTown[];
};

const TOWN_FIELDS =
  "geoid, slug, name, population, page_status, page_path, latitude, longitude, markets(slug, name, is_catch_all)";

type TownRow = {
  geoid: string;
  slug: string;
  name: string;
  population: number;
  page_status: TownStatus;
  page_path: string | null;
  latitude: number;
  longitude: number;
  markets: { slug: string; name: string; is_catch_all: boolean } | null;
};

function toTown(row: TownRow): Town {
  return {
    geoid: row.geoid,
    slug: row.slug,
    name: row.name,
    population: row.population,
    status: row.page_status,
    pagePath: row.page_path,
    latitude: row.latitude,
    longitude: row.longitude,
    marketSlug: row.markets?.slug ?? null,
    marketName: row.markets?.name ?? null,
    marketIsCatchAll: Boolean(row.markets?.is_catch_all),
  };
}

/** Miles between two points (haversine). */
export function milesBetween(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

/** The towns a five-digit ZIP covers, or null when we have no such ZIP. */
export const lookupZip = cache(async (zip: string): Promise<ZipLookup | null> => {
  if (!/^\d{5}$/.test(zip) || !features.database) return null;
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("zip_codes")
    .select(
      `zip, latitude, longitude, zip_towns(est_homes, share_of_zip, is_primary, match, towns(${TOWN_FIELDS}))`,
    )
    .eq("zip", zip)
    .maybeSingle();
  if (error) {
    console.error("Could not look up ZIP", { message: error.message });
    return null;
  }
  if (!data) return null;

  type LinkRow = {
    est_homes: number;
    share_of_zip: number;
    is_primary: boolean;
    match: "overlap" | "nearest";
    towns: TownRow | null;
  };
  const links = (data.zip_towns ?? []) as unknown as LinkRow[];
  const towns = links
    .filter((l): l is LinkRow & { towns: TownRow } => l.towns !== null)
    .map((l) => ({
      ...toTown(l.towns),
      estHomes: l.est_homes,
      shareOfZip: Number(l.share_of_zip),
      isPrimary: l.is_primary,
      match: l.match,
    }))
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || b.estHomes - a.estHomes);

  return { zip: data.zip, latitude: data.latitude, longitude: data.longitude, towns };
});

/**
 * The towns a person in this ZIP could mean: the primary one, plus any other
 * town with a real share of the ZIP (5%+ of its area and 15%+ of the primary
 * town's homes). Slivers of a neighbouring city don't count.
 */
export function mainTowns(lookup: ZipLookup): ZipTown[] {
  const [top] = lookup.towns;
  if (!top) return [];
  return lookup.towns
    .filter(
      (t, i) =>
        i === 0 || (t.shareOfZip >= 0.05 && t.estHomes >= Math.max(50, top.estHomes * 0.15)),
    )
    .slice(0, 4);
}

/** Towns whose name starts with (or contains) the text, biggest first. */
export const searchTowns = cache(async (text: string, limit = 8): Promise<Town[]> => {
  const q = text.trim().replace(/[%_,()]/g, "");
  if (q.length < 2 || !features.database) return [];
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("towns")
    .select(TOWN_FIELDS)
    .ilike("name", `%${q}%`)
    .order("population", { ascending: false })
    .limit(40);
  if (error) {
    console.error("Could not search towns", { message: error.message });
    return [];
  }
  const lower = q.toLowerCase();
  return (data as unknown as TownRow[])
    .map(toTown)
    .sort(
      (a, b) =>
        Number(b.name.toLowerCase() === lower) - Number(a.name.toLowerCase() === lower) ||
        Number(b.name.toLowerCase().startsWith(lower)) -
          Number(a.name.toLowerCase().startsWith(lower)) ||
        b.population - a.population,
    )
    .slice(0, limit);
});

/** Every town with a live page. */
export const listLiveTowns = cache(async (): Promise<Town[]> => {
  if (!features.database) return [];
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("towns")
    .select(TOWN_FIELDS)
    .eq("page_status", "live")
    .order("population", { ascending: false });
  if (error) {
    console.error("Could not load live towns", { message: error.message });
    return [];
  }
  return (data as unknown as TownRow[]).map(toTown);
});

/** The closest live town to a point, with its distance in miles. */
export async function nearestLiveTown(point: {
  latitude: number;
  longitude: number;
}): Promise<{ town: Town; miles: number } | null> {
  const live = await listLiveTowns();
  let best: { town: Town; miles: number } | null = null;
  for (const town of live) {
    const miles = milesBetween(point, town);
    if (!best || miles < best.miles) best = { town, miles };
  }
  return best;
}
