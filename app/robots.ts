import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/config/site";

/**
 * Robots policy.
 *
 * Dashboards, admin routes and API endpoints are disallowed outright — they
 * carry private homeowner and credential data and must never be crawled, even
 * though authorization already blocks anonymous access (spec §18).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard/", "/api/", "/sign-in"],
      },
    ],
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
