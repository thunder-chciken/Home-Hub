import type { DailyStat } from "@/lib/agent-proto/store";

import type { ProBusiness } from "./types";

/**
 * Made-up businesses and numbers for /pros/demo. These are the fictional
 * sponsors already on the Broken Arrow page (Story Remodeling is left out: it
 * is a real company). Nothing here touches the database.
 */
type Demo = Omit<ProBusiness, "id" | "createdAt" | "review" | "googleUrl" | "logoUrl"> & {
  /** Rough daily "seen on a town page" at full strength. */
  reach: number;
};

const DEMOS: Demo[] = [
  {
    slug: "clear-creek-plumbing",
    name: "Clear Creek Plumbing",
    trade: "Plumbing",
    phone: "(918) 555-0102",
    email: "office@example.com",
    website: "https://example.com",
    description: "Dependable plumbing repairs and water heaters.",
    services: ["Leak repair", "Water heaters", "Drain cleaning", "Repipes"],
    towns: ["broken-arrow", "tulsa", "bixby"],
    licenseNumber: "OK-PL-000102",
    insured: true,
    adUrl: "/broken-arrow/ad-plumbing.jpg",
    plan: "spotlight",
    reach: 190,
  },
  {
    slug: "redbud-electric",
    name: "Redbud Electric",
    trade: "Electrical",
    phone: "(918) 555-0101",
    email: "office@example.com",
    website: "https://example.com",
    description: "Electrical repairs, lighting and panel upgrades.",
    services: ["Panel upgrades", "Lighting", "EV chargers", "Repairs"],
    towns: ["broken-arrow", "coweta"],
    licenseNumber: "OK-EL-000101",
    insured: true,
    adUrl: "/broken-arrow/ad-electrical.jpg",
    plan: "featured",
    reach: 120,
  },
  {
    slug: "green-country-comfort",
    name: "Green Country Comfort",
    trade: "HVAC",
    phone: "(918) 555-0106",
    email: "office@example.com",
    website: "https://example.com",
    description: "Heating, cooling and year-round system maintenance.",
    services: ["AC repair", "Furnaces", "Tune-ups", "New systems"],
    towns: ["broken-arrow", "tulsa", "jenks"],
    licenseNumber: "OK-MH-000106",
    insured: true,
    adUrl: "/broken-arrow/ad-hvac.jpg",
    plan: "featured",
    reach: 135,
  },
  {
    slug: "prairie-shield-roofing",
    name: "Prairie Shield Roofing",
    trade: "Roofing",
    phone: "(918) 555-0105",
    email: "office@example.com",
    website: "https://example.com",
    description: "Roof replacement, inspections and storm repairs.",
    services: ["Replacements", "Storm repair", "Inspections", "Gutters"],
    towns: ["broken-arrow", "owasso"],
    licenseNumber: "OK-RF-000105",
    insured: true,
    adUrl: "/broken-arrow/ad-roofing.jpg",
    plan: "featured",
    reach: 105,
  },
  {
    slug: "oak-and-brush-painting",
    name: "Oak & Brush Painting",
    trade: "Painting",
    phone: "(918) 555-0103",
    email: "office@example.com",
    website: "",
    description: "Interior and exterior painting for your home.",
    services: ["Interior", "Exterior", "Cabinets", "Decks"],
    towns: ["broken-arrow"],
    licenseNumber: "",
    insured: true,
    adUrl: "/broken-arrow/ad-painting.jpg",
    plan: "basic",
    reach: 38,
  },
];

/** Deterministic little RNG so the numbers don't jump on every visit. */
function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const pick = (n: number, p: number, r: () => number) => {
  let k = 0;
  for (let i = 0; i < n; i++) if (r() < p) k++;
  return k;
};

/** `days` are YYYY-MM-DD strings, oldest first (America/Chicago). */
export function demoBusinesses(days: string[]): { business: ProBusiness; stats: DailyStat[] }[] {
  return DEMOS.map(({ reach, ...d }) => {
    const stats: DailyStat[] = days.map((day, i) => {
      const r = rng(`${d.slug}:${day}`);
      const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
      const weekend = weekday === 0 || weekday === 6 ? 1.25 : 1;
      // A slow build-up over the months, plus day-to-day noise.
      const growth = 0.6 + 0.4 * (i / Math.max(1, days.length - 1));
      const impressions = Math.round(reach * weekend * growth * (0.8 + r() * 0.4));
      const views = pick(impressions, d.plan === "basic" ? 0.07 : 0.12, r);
      return {
        listingId: d.slug,
        day,
        impressions,
        views,
        calls: pick(views, 0.22, r),
        texts: pick(views, 0.08, r),
        emails: d.website ? pick(views, 0.14, r) : 0,
      };
    });
    return {
      business: {
        ...d,
        id: d.slug,
        googleUrl: "",
        logoUrl: null,
        review: "approved",
        createdAt: days[0] ?? "",
      },
      stats,
    };
  });
}
