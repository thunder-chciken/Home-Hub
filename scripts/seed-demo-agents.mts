/**
 * Five fictional real-estate agents for the stats-dashboard demo.
 *
 *   npx tsx scripts/seed-demo-agents.mts
 *
 * Each gets an account (random password nobody knows, so nobody can sign in
 * as them), a license-checked agent profile, two approved Broken Arrow
 * listings with photos, and 90 days of made-up daily stats. The demo page
 * (/agents/demo) finds them by their @demo.homehub.test email addresses.
 *
 * Safe to re-run: existing demo agents are deleted first (their listings,
 * photos and stats cascade), then everything is recreated.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import pg from "pg";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(root, ".env.local"), quiet: true });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
const dbUrl = process.env.SUPABASE_DB_URL;
if (!url || !serviceKey || !dbUrl) throw new Error("Missing Supabase settings in .env.local");

export const DEMO_DOMAIN = "demo.homehub.test";
const BUCKET = "agent-media";

const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const db = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });

/* deterministic "random" so re-runs give the same charts */
let seed = 20261221;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;

type DemoListing = {
  address: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  lot: number;
  year: number;
  photos: string[];
  daysListed: number;
  pull: number; // how popular: scales the daily numbers
  remarks: string;
  status?: "Active" | "Pending";
};

const AGENTS: {
  name: string;
  brokerage: string;
  phone: string;
  license: string;
  bio: string;
  listings: DemoListing[];
}[] = [
  {
    name: "Dana Whitfield",
    brokerage: "Prairie Gate Realty",
    phone: "(918) 555-0181",
    license: "OK-184220",
    bio: "Broken Arrow native, 12 years selling homes south of the Creek Turnpike.",
    listings: [
      {
        address: "1418 W Quincy St",
        price: 412000,
        beds: 4,
        baths: 3,
        sqft: 2740,
        lot: 0.28,
        year: 2012,
        photos: ["house-1.jpg", "house-4.jpg", "house-6.jpg"],
        daysListed: 74,
        pull: 1.3,
        remarks: "Open plan with a vaulted living room, quartz kitchen and a covered patio.",
      },
      {
        address: "907 S 9th St",
        price: 239900,
        beds: 3,
        baths: 2,
        sqft: 1610,
        lot: 0.19,
        year: 1998,
        photos: ["house-3.jpg", "house-2.jpg"],
        daysListed: 21,
        pull: 0.8,
        remarks: "Updated starter home near the Rose District, new roof in 2025.",
      },
    ],
  },
  {
    name: "Marcus Lee",
    brokerage: "Redbud Home Group",
    phone: "(918) 555-0137",
    license: "OK-176305",
    bio: "Former builder. I walk every house with buyers like I'd buy it myself.",
    listings: [
      {
        address: "5511 S Elm Pl",
        price: 549000,
        beds: 5,
        baths: 4,
        sqft: 3620,
        lot: 0.41,
        year: 2019,
        photos: ["house-5.jpg", "house-1.jpg", "house-3.jpg"],
        daysListed: 88,
        pull: 1.6,
        remarks: "Five bedrooms in Forest Ridge with a pool, media room and three-car garage.",
      },
      {
        address: "2302 E Kenosha St",
        price: 329500,
        beds: 3,
        baths: 2,
        sqft: 2050,
        lot: 0.24,
        year: 2006,
        photos: ["house-2.jpg", "house-6.jpg"],
        daysListed: 46,
        pull: 1.0,
        remarks: "Corner lot, split bedrooms and a big fenced yard.",
        status: "Pending",
      },
    ],
  },
  {
    name: "Priya Natarajan",
    brokerage: "Arrowhead Realty Co.",
    phone: "(918) 555-0164",
    license: "OK-191877",
    bio: "First-time buyers are my favorite clients. Ask me anything.",
    listings: [
      {
        address: "3804 S Aspen Ave",
        price: 284000,
        beds: 3,
        baths: 2,
        sqft: 1880,
        lot: 0.22,
        year: 2003,
        photos: ["house-6.jpg", "house-5.jpg"],
        daysListed: 33,
        pull: 1.1,
        remarks: "Move-in ready in Battle Creek, walk to the golf course.",
      },
      {
        address: "1120 N Juniper Ave",
        price: 199500,
        beds: 3,
        baths: 1,
        sqft: 1340,
        lot: 0.17,
        year: 1985,
        photos: ["house-4.jpg", "house-2.jpg"],
        daysListed: 9,
        pull: 0.9,
        remarks: "Cute brick ranch with new floors and paint.",
      },
    ],
  },
  {
    name: "Cody Brennan",
    brokerage: "Green Country Homes",
    phone: "(918) 555-0129",
    license: "OK-168944",
    bio: "Acreage and new construction, Broken Arrow to Coweta.",
    listings: [
      {
        address: "24510 E 121st St S",
        price: 689000,
        beds: 4,
        baths: 3,
        sqft: 3380,
        lot: 2.5,
        year: 2021,
        photos: ["house-3.jpg", "house-1.jpg", "house-5.jpg"],
        daysListed: 61,
        pull: 1.2,
        remarks: "Modern farmhouse on 2.5 acres with a shop and pond views.",
      },
      {
        address: "4417 W Detroit St",
        price: 359900,
        beds: 4,
        baths: 2,
        sqft: 2290,
        lot: 0.26,
        year: 2015,
        photos: ["house-5.jpg", "house-4.jpg"],
        daysListed: 15,
        pull: 0.7,
        remarks: "Bright two-story near schools, storm shelter in the garage.",
      },
    ],
  },
  {
    name: "Ashley Moreno",
    brokerage: "Rose District Realty",
    phone: "(918) 555-0152",
    license: "OK-199031",
    bio: "Downtown Broken Arrow specialist. I know every porch on Main Street.",
    listings: [
      {
        address: "215 W Dallas St",
        price: 315000,
        beds: 3,
        baths: 2,
        sqft: 1760,
        lot: 0.16,
        year: 1952,
        photos: ["house-2.jpg", "house-3.jpg"],
        daysListed: 52,
        pull: 1.4,
        remarks: "Restored 1950s bungalow two blocks from the Rose District.",
      },
      {
        address: "618 E Washington St",
        price: 269000,
        beds: 2,
        baths: 2,
        sqft: 1420,
        lot: 0.14,
        year: 1964,
        photos: ["house-6.jpg", "house-1.jpg"],
        daysListed: 27,
        pull: 1.0,
        remarks: "Updated cottage with a detached studio out back.",
      },
    ],
  },
];

const slug = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, ".");

function chicagoDay(offset: number): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const t = Date.parse(`${today}T12:00:00Z`) - offset * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/** Made-up but believable daily numbers: a launch spike, a slow fade, busier weekends. */
function dailyStats(l: DemoListing) {
  const rows: {
    day: string;
    impressions: number;
    views: number;
    calls: number;
    texts: number;
    emails: number;
  }[] = [];
  for (let age = 0; age < Math.min(l.daysListed, 90); age++) {
    const offset = l.daysListed - 1 - age; // days before today
    if (offset < 0) continue;
    const day = chicagoDay(offset);
    const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
    const weekend = dow === 0 || dow === 6 ? 1.35 : 1;
    const launch = 1 + 1.6 * Math.exp(-age / 6);
    const fade = 0.55 + 0.45 * Math.exp(-age / 60);
    const impressions = Math.round(48 * l.pull * launch * fade * weekend * (0.75 + rand() * 0.5));
    const views = Math.round(impressions * (0.09 + rand() * 0.07));
    const calls = rand() < views / 45 ? 1 + (rand() < 0.15 ? 1 : 0) : 0;
    const texts = rand() < views / 38 ? 1 : 0;
    const emails = rand() < views / 90 ? 1 : 0;
    rows.push({ day, impressions, views, calls, texts, emails });
  }
  return rows;
}

await db.connect();

// 1. Clear out any earlier demo agents (cascades to listings, photos, stats).
const old = await db.query<{ id: string }>("select id from auth.users where email like $1", [
  `%@${DEMO_DOMAIN}`,
]);
for (const { id } of old.rows) {
  const files = await admin.storage.from(BUCKET).list(id, { limit: 100 });
  for (const f of files.data ?? []) {
    const sub = await admin.storage.from(BUCKET).list(`${id}/${f.name}`, { limit: 100 });
    const paths = (sub.data ?? []).map((s) => `${id}/${f.name}/${s.name}`);
    if (paths.length) await admin.storage.from(BUCKET).remove(paths);
  }
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) throw error;
}
if (old.rows.length) console.log(`Removed ${old.rows.length} earlier demo agents.`);

// 2. Shrink the house photos once.
const photoCache = new Map<string, Buffer>();
async function photo(file: string) {
  if (!photoCache.has(file)) {
    const src = await readFile(path.join(root, "public/broken-arrow", file));
    photoCache.set(
      file,
      await sharp(src)
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer(),
    );
  }
  return photoCache.get(file)!;
}

for (const a of AGENTS) {
  const email = `${slug(a.name)}@${DEMO_DOMAIN}`;
  const created = await admin.auth.admin.createUser({
    email,
    password: randomBytes(24).toString("base64url"),
    email_confirm: true,
    user_metadata: { display_name: a.name },
  });
  if (created.error) throw created.error;
  const uid = created.data.user.id;

  await db.query(
    `insert into public.agents (id, full_name, brokerage, phone, email, license_number, bio, license_checked_at)
     values ($1,$2,$3,$4,$5,$6,$7, now())`,
    [uid, a.name, a.brokerage, a.phone, email, a.license, a.bio],
  );

  for (const l of a.listings) {
    const listingId = randomUUID();
    const listedAt = new Date(Date.now() - l.daysListed * 86_400_000).toISOString();
    await db.query(
      `insert into public.agent_listings
         (id, agent_id, unparsed_address, town, postal_code, list_price_cents, bedrooms_total,
          bathrooms_total_integer, living_area, lot_size_acres, year_built, property_type,
          public_remarks, standard_status, seller_consent_at, review, reviewed_at, confirmed_at,
          created_at)
       values ($1,$2,$3,'broken-arrow',$4,$5,$6,$7,$8,$9,$10,'Single family',$11,$12,$13,'approved',$13, now(), $13)`,
      [
        listingId,
        uid,
        l.address,
        pick(["74011", "74012", "74014"]),
        l.price * 100,
        l.beds,
        l.baths,
        l.sqft,
        l.lot,
        l.year,
        `Sample listing. ${l.remarks}`,
        l.status ?? "Active",
        listedAt,
      ],
    );

    for (const [position, file] of l.photos.entries()) {
      const photoId = randomUUID();
      const storagePath = `${uid}/${listingId}/${photoId}.webp`;
      const buf = await photo(file);
      const up = await admin.storage
        .from(BUCKET)
        .upload(storagePath, buf, { contentType: "image/webp" });
      if (up.error) throw up.error;
      const meta = await sharp(buf).metadata();
      await db.query(
        `insert into public.agent_listing_photos (id, listing_id, storage_path, width, height, position)
         values ($1,$2,$3,$4,$5,$6)`,
        [photoId, listingId, storagePath, meta.width, meta.height, position],
      );
    }

    for (const r of dailyStats(l)) {
      await db.query(
        `insert into public.agent_listing_daily (listing_id, day, impressions, views, calls, texts, emails)
         values ($1,$2,$3,$4,$5,$6,$7)`,
        [listingId, r.day, r.impressions, r.views, r.calls, r.texts, r.emails],
      );
    }
  }
  console.log(`✓ ${a.name} (${a.listings.length} listings)`);
}

await db.end();
console.log("Done.");
