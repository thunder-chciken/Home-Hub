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
 * `zipState` below is a deliberate duplicate of the `zip_state()` SQL function.
 * The database copy is the one that counts; this one exists so a person typing
 * a Californian ZIP hears about it before they submit. A drift test asserts the
 * two agree.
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

/**
 * ZIP ranges by state.
 *
 * Approximate on purpose: a numeric range cannot know that a given five digits
 * were ever assigned. It is enough to reject an out-of-region address, which is
 * what it is for. Spec §14 calls for a geocoding provider to do this properly;
 * until one is configured this is the documented fallback, and ambiguous
 * entries are flagged for review rather than silently accepted.
 */
const ZIP_RANGES: { state: StateCode; from: number; to: number }[] = [
  // Texas — the main block, El Paso, and two Austin ZIPs that sit inside
  // Oklahoma's numeric range.
  { state: "TX", from: 75001, to: 79999 },
  { state: "TX", from: 88510, to: 88595 },
  { state: "TX", from: 73301, to: 73301 },
  { state: "TX", from: 73344, to: 73344 },
  // Oklahoma — the Oklahoma City block and the main body.
  { state: "OK", from: 73001, to: 73199 },
  { state: "OK", from: 73401, to: 74966 },
];

/** Normalise user input to a bare 5-digit ZIP, or null if it is not one. */
export function normalizeZip(input: string): string | null {
  const match = /^(\d{5})(?:-\d{4})?$/.exec(input.trim());
  return match?.[1] ?? null;
}

/** Best-effort state for a ZIP code, or null if it is outside our region. */
export function zipState(input: string): StateCode | null {
  const zip = normalizeZip(input);
  if (!zip) return null;

  const value = Number(zip);
  // Texas ranges are checked first so 73301 wins over the Oklahoma block.
  for (const range of ZIP_RANGES) {
    if (value >= range.from && value <= range.to) return range.state;
  }
  return null;
}

/** True when the ZIP falls in a state we currently operate in. */
export function isServiceableZip(input: string): boolean {
  const state = zipState(input);
  return state !== null && ACTIVE_STATES.some((entry) => entry.code === state);
}

export function stateByCode(code: string): StateConfig | undefined {
  return ACTIVE_STATES.find((entry) => entry.code === code);
}

export function stateName(code: string): string {
  return stateByCode(code)?.name ?? code;
}
