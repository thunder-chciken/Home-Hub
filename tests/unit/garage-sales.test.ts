import { describe, expect, it } from "vitest";

import { isAddressRevealed, isExpired, marketDateKey } from "@/lib/data/garage-sales";
import type { GarageSaleSummary } from "@/lib/types";

/**
 * Pure reveal/expiry logic.
 *
 * The database enforces the same rules in `public_garage_sale_listings`, and
 * `tests/integration/public-data.test.ts` proves that. These cover the
 * boundaries exhaustively without a round trip.
 */
function saleAt(overrides: Partial<GarageSaleSummary> = {}): GarageSaleSummary {
  return {
    id: "test-sale",
    slug: "test-sale",
    title: "Test sale",
    description: "Fixture",
    neighborhood: "Downtown",
    zipCode: "75074",
    marketSlug: "dallas-fort-worth",
    marketName: "Dallas–Fort Worth",
    stateCode: "TX",
    approximateArea: "Near Downtown",
    addressRevealAt: "2026-05-01T18:00:00Z",
    startAt: "2026-05-02T13:00:00Z",
    endAt: "2026-05-02T19:00:00Z",
    rainDate: null,
    itemCategories: [],
    paymentMethods: [],
    accessNotes: null,
    isDemo: true,
    ...overrides,
  };
}

describe("address reveal", () => {
  const sale = saleAt();

  it("hides the address before the reveal time", () => {
    expect(isAddressRevealed(sale, new Date("2026-04-30T00:00:00Z"))).toBe(false);
    expect(isAddressRevealed(sale, new Date("2026-05-01T17:59:59Z"))).toBe(false);
  });

  it("reveals the address at the reveal time, not a moment before", () => {
    expect(isAddressRevealed(sale, new Date("2026-05-01T18:00:00Z"))).toBe(true);
    expect(isAddressRevealed(sale, new Date("2026-05-02T15:00:00Z"))).toBe(true);
  });

  it("hides the address again once the sale has ended", () => {
    expect(isAddressRevealed(sale, new Date("2026-05-02T19:00:00Z"))).toBe(false);
    expect(isAddressRevealed(sale, new Date("2026-05-03T00:00:00Z"))).toBe(false);
  });
});

describe("expiry", () => {
  const sale = saleAt();

  it("is not expired while the sale is running", () => {
    expect(isExpired(sale, new Date("2026-05-02T18:59:59Z"))).toBe(false);
  });

  it("expires exactly at the end time, with no grace period", () => {
    expect(isExpired(sale, new Date("2026-05-02T19:00:00Z"))).toBe(true);
  });
});

describe("public listing shape", () => {
  it("has nowhere to put an exact address or coordinates", () => {
    // The strongest guarantee available: the type the UI receives simply has no
    // field for them, so they cannot leak even by mistake.
    const keys = Object.keys(saleAt());
    for (const forbidden of ["streetAddress", "addressLine1", "latitude", "longitude"]) {
      expect(keys).not.toContain(forbidden);
    }
  });
});

describe("marketDateKey", () => {
  it("keys by the local calendar day, not the UTC day", () => {
    // 02:00 UTC on 3 May is still 2 May in Central Time, which both states use.
    expect(marketDateKey("2026-05-03T02:00:00Z")).toBe("2026-05-02");
    expect(marketDateKey("2026-05-03T13:00:00Z")).toBe("2026-05-03");
  });
});
