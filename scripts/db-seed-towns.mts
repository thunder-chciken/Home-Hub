/**
 * Load Oklahoma towns and ZIP codes into the database.
 *
 *   npx tsx scripts/db-seed-towns.mts
 *
 * Reads supabase/data/ok-*.json (built by scripts/geo/build_oklahoma.py from
 * free Census data) and upserts towns, zip_codes and zip_towns. Safe to re-run:
 * it replaces the ZIP links and keeps each town's page_status unless the town
 * is on the rollout list below.
 *
 * Each town's metro is the Census metro or micro area its centre sits in
 * ("Tulsa, OK Metro Area" -> the Tulsa market); towns outside every area, or in
 * an area we have no market for, get the "Elsewhere in Oklahoma" catch-all. Page status is the Council's rollout list (2026-12-30):
 * Broken Arrow is live; the rest of the Tulsa metro, the OKC metro and the
 * hub cities are "soon"; every other town is "none".
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(root, ".env.local"), quiet: true });

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) {
  console.error("SUPABASE_DB_URL is not set. See .env.example.");
  process.exit(1);
}

type Town = {
  geoid: string;
  name: string;
  slug: string;
  kind: "city" | "town";
  population: number;
  housing_units: number;
  land_sq_mi: number;
  lat: number;
  lng: number;
  main_zip: string | null;
  metro_area: string | null;
  boundary: unknown;
};
type Zip = { zip: string; lat: number; lng: number; population: number; housing_units: number };
type Link = {
  zip: string;
  geoid: string;
  share_of_zip: number;
  share_of_town: number;
  est_homes: number;
  is_primary: boolean;
  how: "overlap" | "nearest";
};

const read = <T,>(name: string): T =>
  JSON.parse(readFileSync(path.join(root, "supabase", "data", name), "utf8")) as T;

const towns = read<Town[]>("ok-towns.json");
const zips = read<Zip[]>("ok-zips.json");
const links = read<Link[]>("ok-zip-towns.json");

/** Live town pages: slug -> path. */
const LIVE: Record<string, string> = { "broken-arrow": "/broken-arrow" };
/** On the rollout list, no page yet. */
const SOON = [
  // Wave 1: Tulsa metro
  "tulsa",
  "bixby",
  "jenks",
  "owasso",
  "coweta",
  "sand-springs",
  "sapulpa",
  "glenpool",
  "claremore",
  // Wave 2: OKC metro
  "oklahoma-city",
  "edmond",
  "norman",
  "moore",
  "yukon",
  "mustang",
  "midwest-city",
  "choctaw",
  // Wave 3: hub cities
  "stillwater",
  "lawton",
  "enid",
  "bartlesville",
  "muskogee",
  "shawnee",
  "ardmore",
  "durant",
];

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();

try {
  await client.query("begin");

  const markets = await client.query<{ id: string; name: string; is_catch_all: boolean }>(
    "select id, name, is_catch_all from public.markets where state_code = 'OK'",
  );
  const marketByName = new Map(markets.rows.map((m) => [m.name, m.id]));
  const catchAll = markets.rows.find((m) => m.is_catch_all)?.id ?? null;
  const zipById = new Map(zips.map((z) => [z.zip, z]));
  const nearestZip = (t: Town) =>
    zips.reduce((best, z) =>
      Math.hypot(z.lat - t.lat, z.lng - t.lng) < Math.hypot(best.lat - t.lat, best.lng - t.lng)
        ? z
        : best,
    ).zip;

  for (const t of towns) {
    const mainZip = t.main_zip && zipById.has(t.main_zip) ? t.main_zip : nearestZip(t);
    const market = (t.metro_area && marketByName.get(t.metro_area)) || catchAll;
    const status = LIVE[t.slug] ? "live" : SOON.includes(t.slug) ? "soon" : null;
    await client.query(
      `insert into public.towns
         (geoid, state_code, slug, name, kind, population, housing_units, land_sq_mi,
          latitude, longitude, market_id, main_zip, page_status, page_path, boundary)
       values ($1,'OK',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,coalesce($12,'none'),$13,$14)
       on conflict (geoid) do update set
         slug = excluded.slug, name = excluded.name, kind = excluded.kind,
         population = excluded.population, housing_units = excluded.housing_units,
         land_sq_mi = excluded.land_sq_mi, latitude = excluded.latitude,
         longitude = excluded.longitude, market_id = excluded.market_id,
         main_zip = excluded.main_zip, boundary = excluded.boundary,
         page_status = coalesce($12, public.towns.page_status),
         page_path = case when $12 is null then public.towns.page_path else excluded.page_path end`,
      [
        t.geoid,
        t.slug,
        t.name,
        t.kind,
        t.population,
        t.housing_units,
        t.land_sq_mi,
        t.lat,
        t.lng,
        market,
        mainZip,
        status,
        LIVE[t.slug] ?? null,
        JSON.stringify(t.boundary),
      ],
    );
  }

  for (const z of zips) {
    await client.query(
      `insert into public.zip_codes (zip, state_code, latitude, longitude, population, housing_units)
       values ($1,'OK',$2,$3,$4,$5)
       on conflict (zip) do update set latitude = excluded.latitude, longitude = excluded.longitude,
         population = excluded.population, housing_units = excluded.housing_units`,
      [z.zip, z.lat, z.lng, z.population, z.housing_units],
    );
  }

  await client.query(
    "delete from public.zip_towns where zip in (select zip from public.zip_codes where state_code = 'OK')",
  );
  for (const l of links) {
    await client.query(
      `insert into public.zip_towns (zip, town_geoid, share_of_zip, share_of_town, est_homes, is_primary, match)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [l.zip, l.geoid, l.share_of_zip, l.share_of_town, l.est_homes, l.is_primary, l.how],
    );
  }

  await client.query("commit");
  const counts = await client.query(
    `select (select count(*) from public.towns where state_code='OK') towns,
            (select count(*) from public.towns where page_status='live') live,
            (select count(*) from public.towns where page_status='soon') soon,
            (select count(*) from public.zip_codes where state_code='OK') zips,
            (select count(*) from public.zip_towns) links`,
  );
  console.log("✓ Oklahoma geography loaded", counts.rows[0]);
} catch (error) {
  await client.query("rollback");
  console.error("Seeding failed, nothing changed:", error);
  process.exitCode = 1;
} finally {
  await client.end();
}
