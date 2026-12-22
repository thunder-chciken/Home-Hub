/**
 * Placeholder content for the network home page.
 *
 * Fictional, like everything on the Broken Arrow city page it mirrors: the
 * homes, prices and five of the six businesses are invented. Story Remodeling
 * is a real advertiser, with its own artwork and a real phone number. Keep
 * the two pages in step — the homes and sponsors here are copied from
 * public/broken-arrow/index.html.
 */

export type City = {
  slug: string;
  name: string;
  state: string;
  photo: string;
  alt: string;
  /** A live city links to its own site. */
  href?: string;
  status: "live" | "soon";
  note: string;
};

export const cities: readonly City[] = [
  {
    slug: "broken-arrow",
    name: "Broken Arrow",
    state: "OK",
    photo: "/cities/broken-arrow.jpg",
    alt: "A brick main street with awnings and string lights at golden hour",
    href: "/broken-arrow",
    status: "live",
    note: "142 homes · 6 local pros · 40 places",
  },
  {
    slug: "tulsa",
    name: "Tulsa",
    state: "OK",
    photo: "/cities/tulsa.jpg",
    alt: "A city skyline of art-deco towers across a riverside park at sunset",
    status: "soon",
    note: "Coming spring 2027",
  },
  {
    slug: "jenks",
    name: "Jenks",
    state: "OK",
    photo: "/cities/jenks.jpg",
    alt: "A riverfront boardwalk and pedestrian bridge in evening light",
    status: "soon",
    note: "Coming spring 2027",
  },
  {
    slug: "bixby",
    name: "Bixby",
    state: "OK",
    photo: "/cities/bixby.jpg",
    alt: "New brick homes at the edge of open green farm fields",
    status: "soon",
    note: "Coming summer 2027",
  },
  {
    slug: "owasso",
    name: "Owasso",
    state: "OK",
    photo: "/cities/owasso.jpg",
    alt: "Brick and stone family homes facing a neighbourhood park",
    status: "soon",
    note: "Coming summer 2027",
  },
  {
    slug: "coweta",
    name: "Coweta",
    state: "OK",
    photo: "/cities/coweta.jpg",
    alt: "A white water tower above the trees of a quiet small town",
    status: "soon",
    note: "Coming fall 2027",
  },
] as const;

/**
 * How the network is organised (Matt, 2026-12-21): one site per state, broken
 * down by each state's main cities and the territory around them, so every
 * metro is its own niche. `cities` above is the Tulsa metro — the only one
 * with photos, because Broken Arrow is the only live city. Everything else is
 * listed by name with a placeholder launch season.
 */
export type Metro = {
  name: string;
  /** Present on the one metro that has photo cards (Tulsa). */
  cities?: readonly City[];
  /** Name-only towns for metros that are not live yet. */
  towns?: readonly string[];
  note: string;
};

export type State = {
  slug: string;
  name: string;
  abbr: string;
  status: "live" | "soon";
  note: string;
  metros: readonly Metro[];
};

export const states: readonly State[] = [
  {
    slug: "oklahoma",
    name: "Oklahoma",
    abbr: "OK",
    status: "live",
    note: "First state · Broken Arrow is live",
    metros: [
      { name: "Tulsa metro", cities, note: "Broken Arrow live now" },
      {
        name: "Oklahoma City metro",
        towns: ["Oklahoma City", "Edmond", "Norman", "Moore", "Yukon", "Mustang"],
        note: "Coming fall 2027",
      },
      {
        name: "Green Country",
        towns: ["Muskogee", "Bartlesville", "Claremore", "Tahlequah"],
        note: "Coming 2028",
      },
    ],
  },
  {
    slug: "texas",
    name: "Texas",
    abbr: "TX",
    status: "soon",
    note: "Next state · coming 2028",
    metros: [
      {
        name: "Dallas–Fort Worth",
        towns: ["Plano", "Frisco", "McKinney", "Allen", "Arlington", "Denton"],
        note: "Coming 2028",
      },
      {
        name: "Houston",
        towns: ["Katy", "Sugar Land", "The Woodlands", "Pearland", "Cypress"],
        note: "Coming 2028",
      },
      {
        name: "Austin",
        towns: ["Round Rock", "Cedar Park", "Georgetown", "Pflugerville"],
        note: "Coming 2028",
      },
      {
        name: "San Antonio",
        towns: ["New Braunfels", "Boerne", "Schertz", "Helotes"],
        note: "Coming 2028",
      },
    ],
  },
] as const;

export type FeaturedHome = {
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  address: string;
  area: string;
  status?: string;
  photo: string;
};

/** The first three Broken Arrow listings, with the photos that page gives them. */
export const featuredHomes: readonly FeaturedHome[] = [
  {
    price: 289900,
    beds: 3,
    baths: 2,
    sqft: 1842,
    address: "2418 S Aspen Ave",
    area: "Battle Creek",
    status: "New",
    photo: "/broken-arrow/house-1.jpg",
  },
  {
    price: 419000,
    beds: 4,
    baths: 3,
    sqft: 2650,
    address: "3821 E Kenosha St",
    area: "Forest Ridge",
    photo: "/broken-arrow/house-2.jpg",
  },
  {
    price: 489900,
    beds: 4,
    baths: 3,
    sqft: 3120,
    address: "4627 S Olive Ave",
    area: "Forest Ridge",
    status: "Open Sat",
    photo: "/broken-arrow/house-5.jpg",
  },
] as const;

export type Sponsor = {
  trade: string;
  name: string;
  description: string;
  photo: string;
  alt: string;
  tel: string;
  phoneText: string;
  website?: string;
  /** The business's own Google profile. Without one, we link a Google Maps search. */
  reviewUrl?: string;
};

/** Same slug rule as the city page, so `/broken-arrow#pro-<slug>` opens the right profile. */
export function sponsorSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Google Maps search for a business, the same "see their reviews" link the city page uses. */
export function reviewSearchUrl(name: string, city = "Broken Arrow OK") {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${city}`)}`;
}

export const sponsors: readonly Sponsor[] = [
  {
    trade: "Remodeling",
    name: "Story Remodeling",
    description: "Kitchens, bathrooms, additions and whole-home renovations.",
    photo: "/broken-arrow/ad-remodeling.jpg",
    alt: "Story Remodeling & Restoration advert: transform your home with a trusted local expert. Home remodeling, restoration, kitchens and baths, decks and outdoor living, additions. Free estimates, licensed and insured. Call 918-955-6234",
    tel: "+19189556234",
    phoneText: "(918) 955-6234",
    website: "https://storyremodeling.com/",
    reviewUrl: "https://maps.google.com/?cid=845022084958539380",
  },
  {
    trade: "Electrical",
    name: "Redbud Electric",
    description: "Electrical repairs, lighting and panel upgrades.",
    photo: "/broken-arrow/ad-electrical.jpg",
    alt: "An electrician kneeling at an open breaker panel in a garage, testing a circuit with a multimeter",
    tel: "+19185550101",
    phoneText: "(918) 555-0101",
  },
  {
    trade: "Plumbing",
    name: "Clear Creek Plumbing",
    description: "Dependable plumbing repairs and water heaters.",
    photo: "/broken-arrow/ad-plumbing.jpg",
    alt: "A plumber working under a kitchen sink with a pipe wrench, toolbox open on the floor",
    tel: "+19185550102",
    phoneText: "(918) 555-0102",
  },
  {
    trade: "Painting",
    name: "Oak & Brush Painting",
    description: "Interior and exterior painting for your home.",
    photo: "/broken-arrow/ad-painting.jpg",
    alt: "A painter on a ladder cutting in the trim on the exterior of a two-storey house",
    tel: "+19185550103",
    phoneText: "(918) 555-0103",
  },
  {
    trade: "Roofing",
    name: "Prairie Shield Roofing",
    description: "Roof replacement, inspections and storm repairs.",
    photo: "/broken-arrow/ad-roofing.jpg",
    alt: "A roofer laying a course of shingles on a pitched roof, nail gun in hand",
    tel: "+19185550105",
    phoneText: "(918) 555-0105",
  },
  {
    trade: "HVAC",
    name: "Green Country Comfort",
    description: "Heating, cooling and year-round system maintenance.",
    photo: "/broken-arrow/ad-hvac.jpg",
    alt: "An HVAC technician checking gauges on an outdoor condenser unit beside a brick house",
    tel: "+19185550106",
    phoneText: "(918) 555-0106",
  },
] as const;

export const brands: readonly { file: string; name: string; height: number }[] = [
  { file: "home-depot", name: "The Home Depot", height: 44 },
  { file: "lowes", name: "Lowe's", height: 28 },
  { file: "floor-decor", name: "Floor & Decor", height: 30 },
  { file: "sherwin-williams", name: "Sherwin-Williams", height: 24 },
  { file: "ace-hardware", name: "Ace Hardware", height: 34 },
  { file: "dewalt", name: "DeWalt", height: 26 },
  { file: "ryobi", name: "Ryobi", height: 26 },
  { file: "milwaukee", name: "Milwaukee Tool", height: 26 },
  { file: "ferguson", name: "Ferguson", height: 20 },
  { file: "makita", name: "Makita", height: 22 },
] as const;
