import { describe, expect, it } from "vitest";

import {
  getGarageSaleBySlug,
  isAddressRevealed,
  isExpired,
  listGarageSales,
  listGarageSaleSlugs,
  marketDateKey,
} from "@/lib/data/garage-sales";
import type { GarageSaleSummary } from "@/lib/types";

function saleAt(overrides: Partial<GarageSaleSummary> = {}): GarageSaleSummary {
  return {
    id: "test-sale",
    slug: "test-sale",
    title: "Test sale",
    description: "Fixture",
    neighborhood: "Downtown Plano",
    zipCode: "75074",
    approximateArea: "Near Downtown Plano",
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

describe("public listing surface", () => {
  it("never carries a street address field at all", async () => {
    // The strongest guarantee available: the public shape has nowhere to put one,
    // so an exact address cannot leak even by mistake.
    const sales = await listGarageSales();
    for (const sale of sales) {
      expect(Object.keys(sale)).not.toContain("streetAddress");
      expect(Object.keys(sale)).not.toContain("latitude");
      expect(Object.keys(sale)).not.toContain("longitude");
    }
  });

  it("only lists sales that have not ended", async () => {
    const now = new Date();
    for (const sale of await listGarageSales({}, now)) {
      expect(new Date(sale.endAt).getTime()).toBeGreaterThan(now.getTime());
    }
  });

  it("filters by neighbourhood", async () => {
    const results = await listGarageSales({ neighborhood: "Willow Bend" });
    for (const sale of results) {
      expect(sale.neighborhood).toBe("Willow Bend");
    }
  });

  it("filters by item category", async () => {
    const results = await listGarageSales({ itemCategory: "Tools" });
    for (const sale of results) {
      expect(sale.itemCategories).toContain("Tools");
    }
  });

  it("returns sales in chronological order", async () => {
    const starts = (await listGarageSales()).map((sale) => sale.startAt);
    expect(starts).toEqual([...starts].toSorted());
  });

  it("excludes expired sales from the sitemap", async () => {
    const slugs = await listGarageSaleSlugs();
    const listed = (await listGarageSales()).map((sale) => sale.slug);
    expect(slugs.toSorted()).toEqual(listed.toSorted());
  });

  it("labels every seeded sale as demo content with a placeholder location", async () => {
    for (const sale of await listGarageSales()) {
      expect(sale.isDemo).toBe(true);
      expect(sale.title).toMatch(/not a real sale/i);
      expect(sale.approximateArea).toMatch(/placeholder/i);
    }
  });

  it("resolves a sale by slug, and returns undefined for an unknown one", async () => {
    const [first] = await listGarageSales();
    expect(first).toBeDefined();
    expect((await getGarageSaleBySlug(first!.slug))?.slug).toBe(first!.slug);
    expect(await getGarageSaleBySlug("no-such-sale")).toBeUndefined();
  });
});

describe("marketDateKey", () => {
  it("keys by the Plano calendar day, not the UTC day", () => {
    // 02:00 UTC on 3 May is still 2 May in Central Time.
    expect(marketDateKey("2026-05-03T02:00:00Z")).toBe("2026-05-02");
    expect(marketDateKey("2026-05-03T13:00:00Z")).toBe("2026-05-03");
  });
});

describe("sitemap eligibility", () => {
  it("never advertises a noindex demo listing in the sitemap", async () => {
    const { listIndexableGarageSaleSlugs } = await import("@/lib/data/garage-sales");
    const indexable = await listIndexableGarageSaleSlugs();
    const demoSlugs = (await listGarageSales()).filter((sale) => sale.isDemo).map((s) => s.slug);
    for (const slug of demoSlugs) {
      expect(indexable).not.toContain(slug);
    }
  });
});
