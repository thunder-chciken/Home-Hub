/**
 * Market options for the request form, grouped by state.
 *
 * Declared separately so the client component can import the type without
 * pulling in `lib/data/markets`, which is server-only.
 */
export type MarketGroup = {
  code: string;
  name: string;
  markets: readonly { id: string; name: string; slug: string }[];
};
