/**
 * Geography configuration.
 *
 * Two levels, mirroring the database (`0008_statewide_markets.sql`):
 *
 *   State   the outer boundary. A request outside an active state is refused.
 *   Market  the metro or city a business actually sells into, and the unit
 *           sponsored inventory is sold by.
 *
 * Markets themselves live in the database — there are 37 and they change as
 * coverage grows, so they are data rather than code. What stays here is the
 * state list and the ZIP-to-state rule, because both are needed on the client
 * for immediate form feedback and neither changes often.
 *
 * ZIP resolution is **not** here. It lives in `zip_prefixes` in the database,
 * so adding a state is an INSERT rather than a code change — see
 * `lib/data/geography.ts` and migration 0010. What remains is the pure format
 * helper and the labels used in copy.
 *
 * `ACTIVE_STATES` and `COVERAGE_LABEL` are the one place geography is still
 * written twice. An integration test asserts they match the states actually
 * marked active in the database, so forgetting to update them is a failing
 * test rather than a page that quietly lies about where we operate.
 */

export type StateConfig = {
  code: "TX" | "OK";
  name: string;
  slug: string;
  timeZone: string;
};

export const ACTIVE_STATES: readonly StateConfig[] = [
  { code: "TX", name: "Texas", slug: "texas", timeZone: "America/Chicago" },
  { code: "OK", name: "Oklahoma", slug: "oklahoma", timeZone: "America/Chicago" },
] as const;

export type StateCode = StateConfig["code"];

/** Both states are Central. Kept per-state so a future market need not be. */
export const DEFAULT_TIME_ZONE = "America/Chicago";

/** How the coverage area is described in running copy. */
export const COVERAGE_LABEL = "Texas and Oklahoma";
export const COVERAGE_SHORT = "TX & OK";

/** Normalise user input to a bare 5-digit ZIP, or null if it is not one. */
export function normalizeZip(input: string): string | null {
  const match = /^(\d{5})(?:-\d{4})?$/.exec(input.trim());
  return match?.[1] ?? null;
}

export function stateByCode(code: string): StateConfig | undefined {
  return ACTIVE_STATES.find((entry) => entry.code === code);
}

export function stateName(code: string): string {
  return stateByCode(code)?.name ?? code;
}
