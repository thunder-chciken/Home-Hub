import { describe, expect, it } from "vitest";

import {
  activeLocality,
  isKnownLocalZip,
  isServiceableZip,
  normalizeZip,
} from "@/lib/config/locality";

describe("locality", () => {
  it("only opens one market in the MVP", () => {
    expect(activeLocality.city).toBe("Plano");
    expect(activeLocality.state).toBe("Texas");
  });

  it("accepts seeded residential Plano ZIPs for service requests", () => {
    for (const zip of activeLocality.residentialZipCodes) {
      expect(isServiceableZip(zip)).toBe(true);
    }
  });

  it("rejects nearby non-Plano ZIPs", () => {
    // Allen, Frisco, Richardson, Dallas — all adjacent, none in the market.
    for (const zip of ["75002", "75034", "75080", "75201", "90210"]) {
      expect(isServiceableZip(zip)).toBe(false);
    }
  });

  it("rejects PO-box-only ZIPs for service requests, since nobody lives there", () => {
    for (const zip of activeLocality.poBoxZipCodes) {
      expect(isServiceableZip(zip)).toBe(false);
      // ...but they remain valid as a provider's mailing address.
      expect(isKnownLocalZip(zip)).toBe(true);
    }
  });

  it("tolerates surrounding whitespace", () => {
    expect(isServiceableZip("  75093 ")).toBe(true);
  });

  it("normalizes ZIP+4 down to the 5-digit ZIP", () => {
    expect(normalizeZip("75093-1234")).toBe("75093");
    expect(normalizeZip("75093")).toBe("75093");
  });

  it("rejects anything that is not a ZIP", () => {
    for (const input of ["", "7509", "750933", "abcde", "75093-12", "75 093"]) {
      expect(normalizeZip(input)).toBeNull();
    }
  });
});
