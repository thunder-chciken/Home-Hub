import { describe, expect, it } from "vitest";

import {
  getActiveCategories,
  getCategoryBySlug,
  getPopularCategories,
  serviceCategories,
} from "@/lib/data/categories";
import { advertisingLimits, getActivePlans, getPlanBySlug } from "@/lib/data/plans";
import { MAX_SPONSORED_SLOTS_PER_CATEGORY } from "@/lib/data/providers";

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

describe("plans", () => {
  it("offers a free listing and one flat featured price", () => {
    expect(getActivePlans().map((plan) => plan.slug)).toEqual(["free", "featured", "spotlight"]);
  });

  it("stores money as integer cents", () => {
    for (const plan of getActivePlans()) {
      expect(Number.isInteger(plan.priceCents)).toBe(true);
      expect(plan.priceCents).toBeGreaterThanOrEqual(0);
    }
  });

  it("prices the free tier at zero and the paid tiers above it", () => {
    expect(getPlanBySlug("free")?.priceCents).toBe(0);
    expect(getPlanBySlug("professional")).toBeUndefined();
    expect(getPlanBySlug("featured")?.priceCents).toBe(19900);
  });

  it("qualifies the price so the total is not understated", () => {
    // Statewide, a sponsor buys one category in one metro — the qualifier has
    // to say both, or the sticker price reads as far more coverage than it is.
    expect(getPlanBySlug("featured")?.priceQualifier).toBe("per category, per metro");
  });

  it("states that payment never affects lead assignment", () => {
    const text = advertisingLimits.join(" ").toLowerCase();
    expect(text).toContain("never affects which providers receive");
    expect(text).toContain("not an endorsement");
  });
});

describe("sponsored inventory", () => {
  it("caps a category at five slots per metro", () => {
    // Also enforced by a trigger and a partial unique index on
    // (category, market, slot); see tests/integration/authorization.test.ts.
    expect(MAX_SPONSORED_SLOTS_PER_CATEGORY).toBe(5);
  });
});
