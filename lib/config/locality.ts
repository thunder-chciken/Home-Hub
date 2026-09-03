/**
 * Locality configuration.
 *
 * Plano-only is a product rule, not marketing copy (spec §14). Every service
 * request and garage sale is validated against this configuration. The shape
 * is deliberately city-keyed so a second market can be added later without a
 * data-model change — but only Plano is exposed in the MVP.
 */

export type Locality = {
  city: string;
  state: string;
  stateAbbr: string;
  timeZone: string;
  /** ZIP codes with residential street delivery. Requests must match one. */
  residentialZipCodes: readonly string[];
  /**
   * PO-box-only ZIPs. Valid for provider mailing addresses, but never a valid
   * service-request or garage-sale location, because nobody lives there.
   */
  poBoxZipCodes: readonly string[];
  /**
   * Named areas offered as an optional, free-text-free selection. Used for
   * filtering only — never as a substitute for address validation.
   */
  neighborhoods: readonly string[];
};

export const PLANO: Locality = {
  city: "Plano",
  state: "Texas",
  stateAbbr: "TX",
  timeZone: "America/Chicago",
  residentialZipCodes: ["75023", "75024", "75025", "75074", "75075", "75093", "75094"],
  poBoxZipCodes: ["75026", "75086"],
  neighborhoods: [
    "Downtown Plano",
    "Legacy West",
    "Willow Bend",
    "Deerfield",
    "Prestonwood",
    "Hunters Glen",
    "Los Rios",
    "Russell Creek",
    "Ridgeview",
    "Shoal Creek",
    "Whiffletree",
    "West Plano",
    "East Plano",
    "Other / not listed",
  ],
};

/** The only market open in the MVP. */
export const activeLocality = PLANO;

/** ZIPs a homeowner may submit for a service request or garage sale. */
export function isServiceableZip(zip: string): boolean {
  return activeLocality.residentialZipCodes.includes(zip.trim());
}

/** ZIPs valid for a provider's mailing address, including PO boxes. */
export function isKnownLocalZip(zip: string): boolean {
  const value = zip.trim();
  return (
    activeLocality.residentialZipCodes.includes(value) ||
    activeLocality.poBoxZipCodes.includes(value)
  );
}

/** Normalise user input to a bare 5-digit ZIP, or null if it is not one. */
export function normalizeZip(input: string): string | null {
  const match = /^(\d{5})(?:-\d{4})?$/.exec(input.trim());
  return match?.[1] ?? null;
}
