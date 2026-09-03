import { describe, expect, it } from "vitest";

import {
  getActiveCategories,
  getCategoryBySlug,
  getPopularCategories,
  serviceCategories,
} from "@/lib/data/categories";
import { advertisingLimits, getActivePlans, getPlanBySlug } from "@/lib/data/plans";
import {
  MAX_SPONSORED_SLOTS_PER_CATEGORY,
  listProviders,
  listSponsoredProviders,
} from "@/lib/data/providers";

describe("service categories", () => {
  it("seeds exactly the ten launch categories", () => {
    expect(serviceCategories).toHaveLength(10);
    expect(getActiveCategories()).toHaveLength(10);
  });

  it("has a unique slug and display order for every category", () => {
    const slugs = serviceCategories.map((category) => category.slug);
    const orders = serviceCategories.map((category) => category.displayOrder);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(orders).size).toBe(orders.length);
  });

  it("returns categories in display order", () => {
    const orders = getActiveCategories().map((category) => category.displayOrder);
    expect(orders).toEqual([...orders].toSorted((a, b) => a - b));
  });

  it("surfaces six categories on the homepage", () => {
    expect(getPopularCategories()).toHaveLength(6);
  });

  it("resolves a category by slug and returns undefined for unknown ones", () => {
    expect(getCategoryBySlug("plumbing")?.name).toBe("Plumbing");
    expect(getCategoryBySlug("not-a-category")).toBeUndefined();
  });

  it("gives every category the SEO fields the category page needs", () => {
    for (const category of serviceCategories) {
      expect(category.seoTitle.length).toBeGreaterThan(0);
      expect(category.seoDescription.length).toBeGreaterThan(0);
      expect(category.iconKey.length).toBeGreaterThan(0);
    }
  });

  it("makes no unsupported superlative claims in category copy", () => {
    // Spec §8: no "best", "top-rated", "fully verified" or comparable wording.
    const banned = /\b(best|top-rated|top rated|#1|number one|fully verified|guaranteed)\b/i;
    for (const category of serviceCategories) {
      const copy = [
        category.name,
        category.shortDescription,
        category.longDescription,
        category.seoTitle,
        category.seoDescription,
        ...category.faqs.flatMap((faq) => [faq.question, faq.answer]),
      ].join(" ");
      expect(copy, `category "${category.slug}"`).not.toMatch(banned);
    }
  });
});

describe("provider directory", () => {
  it("orders organic results deterministically and without regard to payment", async () => {
    const first = await listProviders();
    const second = await listProviders();
    expect(first.map((p) => p.slug)).toEqual(second.map((p) => p.slug));

    const years = first.map((provider) => provider.yearsInBusiness);
    expect(years).toEqual([...years].toSorted((a, b) => b - a));
  });

  it("filters by category", async () => {
    const results = await listProviders({ categorySlug: "roofing" });
    expect(results.length).toBeGreaterThan(0);
    for (const provider of results) {
      expect(provider.categorySlugs).toContain("roofing");
    }
  });

  it("filters by ZIP served", async () => {
    const results = await listProviders({ zip: "75093" });
    for (const provider of results) {
      expect(provider.serviceAreaZips).toContain("75093");
    }
  });

  it("combines filters conjunctively", async () => {
    const results = await listProviders({ categorySlug: "roofing", emergencyOnly: true });
    for (const provider of results) {
      expect(provider.categorySlugs).toContain("roofing");
      expect(provider.emergencyAvailable).toBe(true);
    }
  });

  it("never invents a rating", async () => {
    for (const provider of await listProviders()) {
      expect(provider.rating).toBeNull();
    }
  });

  it("labels every seeded provider as demo content", async () => {
    for (const provider of await listProviders()) {
      expect(provider.isDemo).toBe(true);
      expect(provider.publicName).toMatch(/not a real business/i);
    }
  });

  it("uses reserved fiction phone numbers and reserved domains", async () => {
    for (const provider of await listProviders()) {
      if (provider.publicPhone) {
        // 555-01xx is the block reserved for use in fiction.
        expect(provider.publicPhone).toMatch(/555-01\d\d$/);
      }
      if (provider.websiteUrl) {
        expect(new URL(provider.websiteUrl).hostname).toMatch(/(^|\.)example\.com$/);
      }
    }
  });

  it("states exactly what was reviewed, never a blanket verification claim", async () => {
    for (const provider of await listProviders()) {
      for (const credential of provider.credentials) {
        expect(credential.label).not.toMatch(/\bverified\b/i);
        expect(credential.label).toMatch(/reviewed/i);
      }
    }
  });
});

describe("sponsored placements", () => {
  it("never exceeds the five-slot cap for a category", async () => {
    for (const category of getActiveCategories()) {
      const sponsored = await listSponsoredProviders(category.slug);
      expect(sponsored.length).toBeLessThanOrEqual(MAX_SPONSORED_SLOTS_PER_CATEGORY);
    }
  });

  it("only returns providers that actually offer the sponsored category", async () => {
    for (const category of getActiveCategories()) {
      for (const provider of await listSponsoredProviders(category.slug)) {
        expect(provider.categorySlugs).toContain(category.slug);
      }
    }
  });

  it("returns nothing for a category with no placement", async () => {
    expect(await listSponsoredProviders("junk-removal")).toEqual([]);
  });
});

describe("plans", () => {
  it("offers the three plans from the spec", () => {
    expect(getActivePlans().map((plan) => plan.slug)).toEqual(["free", "professional", "featured"]);
  });

  it("stores money as integer cents", () => {
    for (const plan of getActivePlans()) {
      expect(Number.isInteger(plan.priceCents)).toBe(true);
      expect(plan.priceCents).toBeGreaterThanOrEqual(0);
    }
  });

  it("prices the free tier at zero and the paid tiers above it", () => {
    expect(getPlanBySlug("free")?.priceCents).toBe(0);
    expect(getPlanBySlug("professional")?.priceCents).toBe(7900);
    expect(getPlanBySlug("featured")?.priceCents).toBe(19900);
  });

  it("qualifies the per-category price so the total is not understated", () => {
    expect(getPlanBySlug("featured")?.priceQualifier).toBe("per category");
  });

  it("states that payment never affects lead assignment", () => {
    const text = advertisingLimits.join(" ").toLowerCase();
    expect(text).toContain("never affects which providers receive");
    expect(text).toContain("not an endorsement");
  });
});

describe("sitemap eligibility", () => {
  it("never advertises a noindex demo provider in the sitemap", async () => {
    const { listIndexableProviderSlugs } = await import("@/lib/data/providers");
    const indexable = await listIndexableProviderSlugs();
    const demoSlugs = (await listProviders()).filter((p) => p.isDemo).map((p) => p.slug);
    for (const slug of demoSlugs) {
      expect(indexable).not.toContain(slug);
    }
  });
});
