import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/config/site";
import { getActiveCategories } from "@/lib/data/categories";
import { listIndexableGarageSaleSlugs } from "@/lib/data/garage-sales";
import { listBrowsableMarkets } from "@/lib/data/markets";
import { listIndexableProviderSlugs, listProviders } from "@/lib/data/providers";

/**
 * Sitemap.
 *
 * Only genuinely public, indexable content appears here. Dashboards, admin
 * routes, private requests, drafts and rejected content are excluded by
 * construction — they are not in these lists at all. Expired garage sales drop
 * out automatically, and demo fixtures are excluded because their pages are
 * served with `noindex` (spec §18).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url;
  const now = new Date();

  const staticRoutes: {
    path: string;
    priority: number;
    changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  }[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/services", priority: 0.9, changeFrequency: "weekly" },
    { path: "/providers", priority: 0.8, changeFrequency: "weekly" },
    { path: "/garage-sales", priority: 0.8, changeFrequency: "daily" },
    { path: "/map", priority: 0.7, changeFrequency: "daily" },
    { path: "/request-service", priority: 0.8, changeFrequency: "monthly" },
    { path: "/providers/apply", priority: 0.6, changeFrequency: "monthly" },
    { path: "/garage-sales/post", priority: 0.6, changeFrequency: "monthly" },
    { path: "/advertise", priority: 0.6, changeFrequency: "monthly" },
    { path: "/how-it-works", priority: 0.6, changeFrequency: "monthly" },
    { path: "/trust-and-safety", priority: 0.5, changeFrequency: "monthly" },
    { path: "/about", priority: 0.4, changeFrequency: "yearly" },
    { path: "/contact", priority: 0.4, changeFrequency: "yearly" },
    { path: "/report", priority: 0.3, changeFrequency: "yearly" },
    { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
    { path: "/advertising-disclosure", priority: 0.3, changeFrequency: "yearly" },
    { path: "/provider-agreement", priority: 0.2, changeFrequency: "yearly" },
    { path: "/garage-sale-rules", priority: 0.3, changeFrequency: "yearly" },
  ];

  const [providerSlugs, saleSlugs, markets, allProviders] = await Promise.all([
    listIndexableProviderSlugs(),
    listIndexableGarageSaleSlugs(),
    listBrowsableMarkets(),
    listProviders(),
  ]);

  /**
   * Category × metro pages, but only the ones that have providers.
   *
   * Every combination is a real route, and a person who navigates to an empty
   * one gets something useful. But an empty page is served `noindex`, and a
   * sitemap that lists a noindex URL tells search engines two contradictory
   * things — which is also exactly the doorway-page pattern spec §18 warns
   * about. Pages earn their place here by having content.
   */
  const categoryMarketRoutes = getActiveCategories().flatMap((category) => {
    const marketsWithProviders = new Set(
      allProviders
        .filter((provider) => provider.categorySlugs.includes(category.slug))
        .flatMap((provider) => provider.markets.map((market) => market.slug)),
    );

    return markets
      .filter((market) => marketsWithProviders.has(market.slug))
      .map((market) => ({
        url: `${base}/services/${category.slug}/${market.slug}`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      }));
  });

  return [
    ...staticRoutes.map((route) => ({
      url: `${base}${route.path}`,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...getActiveCategories().map((category) => ({
      url: `${base}/services/${category.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...providerSlugs.map((slug) => ({
      url: `${base}/providers/${slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...categoryMarketRoutes,
    ...saleSlugs.map((slug) => ({
      url: `${base}/garage-sales/${slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.5,
    })),
  ];
}
