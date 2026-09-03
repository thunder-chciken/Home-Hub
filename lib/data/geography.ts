import "server-only";

import { cache } from "react";

import { createSupabasePublicClient } from "@/lib/db/public";
import { features } from "@/lib/env/server";

/**
 * Geography reads.
 *
 * ZIP resolution is a database lookup against `zip_prefixes`, not a range check
 * in code. That is what makes a third state an INSERT: add the state, its
 * markets, and its ZIP3 prefixes, and every lookup below starts working with no
 * deploy.
 */

export type ZipResolution = {
  zip: string;
  stateCode: string;
  stateName: string;
  marketId: string;
  marketSlug: string;
  marketName: string;
  isCatchAll: boolean;
  /**
   * How precise the answer is.
   *
   * `metro` — the ZIP3 maps to a named metro.
   * `state` — we know the state but not the metro, so this is a catch-all and
   *           the person should pick something better if they can.
   */
  confidence: "metro" | "state";
};

/** Digits only, first five. Returns null when that is not a plausible ZIP. */
export function cleanZip(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  return digits.length >= 5 ? digits.slice(0, 5) : null;
}

/**
 * Resolve a ZIP to a market, or null when it is outside our coverage.
 *
 * Returning null is a real answer, not a failure: it is how the interface knows
 * to say "we do not cover that yet" instead of guessing.
 */
export const resolveZip = cache(async (input: string): Promise<ZipResolution | null> => {
  const zip = cleanZip(input);
  if (!zip || !features.database) return null;

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase.rpc("resolve_zip", { candidate: zip });

  if (error) {
    console.error("Could not resolve ZIP", { message: error.message });
    return null;
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;

  return {
    zip,
    stateCode: row.state_code,
    stateName: row.state_name,
    marketId: row.market_id,
    marketSlug: row.market_slug,
    marketName: row.market_name,
    isCatchAll: Boolean(row.is_catch_all),
    confidence: row.confidence === "state" ? "state" : "metro",
  };
});

export type ActiveState = { code: string; name: string; slug: string };

/** The states we currently operate in, from the database. */
export const listActiveStates = cache(async (): Promise<ActiveState[]> => {
  if (!features.database) return [];

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("states")
    .select("code, name, slug")
    .eq("is_active", true)
    // Explicit order, not alphabetical: the anchor market leads, and a third
    // state slots in where it belongs rather than where its name falls.
    .order("display_order");

  if (error) {
    console.error("Could not load states", { message: error.message });
    return [];
  }

  return data as ActiveState[];
});

/** "Texas and Oklahoma", or "Texas, Oklahoma and Arkansas" once there are three. */
export async function coverageLabel(): Promise<string> {
  const states = await listActiveStates();
  const names = states.map((state) => state.name);

  if (names.length === 0) return "our coverage area";
  if (names.length === 1) return names[0]!;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
