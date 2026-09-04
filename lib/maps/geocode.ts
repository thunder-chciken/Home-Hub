import "server-only";

import { serverEnv } from "@/lib/env/server";

/**
 * Address → coordinates, behind an adapter.
 *
 * Only ever called for a business that has opted in to publishing its address.
 * A business that has not opted in is never geocoded, so there is no stored
 * coordinate to leak — see migration 0013.
 *
 * Providers, in order of preference:
 *
 *   Mapbox      when a token is configured. Fast, generous limits, permits
 *               storing the result.
 *   Nominatim   the OpenStreetMap geocoder. No key, which is why it is the
 *               default, but its usage policy asks for one request per second
 *               and an identifying User-Agent. Both are respected below. It is
 *               fine for geocoding a business at the moment it is approved; it
 *               is not something to run in a loop.
 *   none        returns null, and the business is pinned at its metro instead.
 *               Degrading to "roughly here" is much better than refusing to
 *               approve somebody because a geocoder was unavailable.
 */

export type GeocodeResult = { latitude: number; longitude: number; provider: string };

const NOMINATIM_MIN_INTERVAL_MS = 1_100;
let lastNominatimCall = 0;

async function respectNominatimRateLimit() {
  const since = Date.now() - lastNominatimCall;
  if (since < NOMINATIM_MIN_INTERVAL_MS) {
    await new Promise((resolve) => setTimeout(resolve, NOMINATIM_MIN_INTERVAL_MS - since));
  }
  lastNominatimCall = Date.now();
}

function buildQuery(parts: {
  line1?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
}): string | null {
  const query = [parts.line1, parts.city, parts.state, parts.zip]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");

  // A ZIP alone would geocode to the centre of the ZIP, which is not an address
  // and would be a misleading pin. A street is therefore required.
  //
  // Beyond that, either a city or a ZIP will do. Garage sales are located by
  // metro — "Dallas–Fort Worth" is the market name, and it is not a city a
  // geocoder can resolve — so a street plus a ZIP is the pair that actually
  // identifies the house in that case.
  if (!parts.line1?.trim()) return null;
  if (!parts.city?.trim() && !parts.zip?.trim()) return null;

  return query;
}

async function geocodeWithMapbox(query: string, token: string): Promise<GeocodeResult | null> {
  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`,
  );
  url.searchParams.set("access_token", token);
  url.searchParams.set("limit", "1");
  url.searchParams.set("country", "us");

  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;

  const body = (await response.json()) as { features?: { center?: [number, number] }[] };
  const centre = body.features?.[0]?.center;
  if (!centre) return null;

  // Mapbox returns [longitude, latitude], which is the opposite of nearly
  // everything else and an easy thing to get backwards.
  return { longitude: centre[0], latitude: centre[1], provider: "mapbox" };
}

async function geocodeWithNominatim(query: string): Promise<GeocodeResult | null> {
  await respectNominatimRateLimit();

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  url.searchParams.set("countrycodes", "us");

  const response = await fetch(url, {
    // Nominatim's usage policy requires an identifying User-Agent.
    headers: { "User-Agent": "PlanoHomeHub/0.1 (provider address geocoding)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;

  const body = (await response.json()) as { lat?: string; lon?: string }[];
  const first = body[0];
  if (!first?.lat || !first?.lon) return null;

  return {
    latitude: Number(first.lat),
    longitude: Number(first.lon),
    provider: "nominatim",
  };
}

export async function geocodeAddress(parts: {
  line1?: string | null;
  city?: string | null;
  state?: string | null;
  zip?: string | null;
}): Promise<GeocodeResult | null> {
  const query = buildQuery(parts);
  if (!query) return null;

  try {
    const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
    if (serverEnv.MAP_PROVIDER === "mapbox" && mapboxToken) {
      return await geocodeWithMapbox(query, mapboxToken);
    }
    return await geocodeWithNominatim(query);
  } catch (cause) {
    // A geocoder being slow or down must never block an approval. The business
    // simply keeps its metro pin.
    console.error("Geocoding failed", {
      cause: cause instanceof Error ? cause.message : String(cause),
    });
    return null;
  }
}
