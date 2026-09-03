/** Ad-hoc schema inspection. Prints a summary of what is actually deployed. */
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(root, ".env.local"), quiet: true });

const c = new pg.Client({
  connectionString: process.env.SUPABASE_DB_URL,
  ssl: { rejectUnauthorized: false },
});
await c.connect();

const q = async (label, sql) => {
  const { rows } = await c.query(sql);
  console.log(`\n=== ${label} ===`);
  console.table(rows);
};

await q(
  "Tables and RLS",
  `select c.relname as table_name, c.relrowsecurity as rls_enabled,
          (select count(*) from pg_policies p
            where p.schemaname='public' and p.tablename=c.relname) as policies
     from pg_class c
     join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r'
    order by c.relname`,
);

await q(
  "Public views",
  `select table_name from information_schema.views
    where table_schema='public' order by table_name`,
);

await q("Storage buckets", `select id, public, file_size_limit from storage.buckets order by id`);

await q(
  "Storage object policies",
  `select policyname, cmd from pg_policies
    where schemaname='storage' and tablename='objects' order by policyname`,
);

const { rows: counts } = await c.query(`
  select
    (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relkind='r') as tables,
    (select count(*) from pg_policies where schemaname='public') as public_policies,
    (select count(*) from pg_policies where schemaname='storage') as storage_policies,
    (select count(*) from pg_trigger t join pg_class c on c.oid=t.tgrelid
      join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and not t.tgisinternal) as triggers,
    (select count(*) from pg_type t join pg_namespace n on n.oid=t.typnamespace
      where n.nspname='public' and t.typtype='e') as enum_types
`);
console.log("\n=== Totals ===");
console.table(counts);

await c.end();
