/**
 * Apply the SQL migrations in `supabase/migrations` in filename order.
 *
 * Usage:
 *   npm run db:migrate           apply anything not yet applied
 *   npm run db:migrate -- --dry  list what would be applied, change nothing
 *
 * Requires SUPABASE_DB_URL in `.env.local` — the Postgres connection string
 * from Supabase → Project Settings → Database → Connection string (URI).
 * Prefer the **Session pooler** URI: the transaction pooler does not hold the
 * session state that DDL and advisory locks need.
 *
 * Each migration runs inside a transaction, so a failure leaves the database
 * exactly as it was rather than half-migrated. Applied filenames and their
 * checksums are recorded in `public.schema_migrations`; editing a migration
 * that has already run is detected and refused rather than silently ignored.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

dotenv.config({ path: path.join(root, ".env.local"), quiet: true });

const dryRun = process.argv.includes("--dry");
const connectionString = process.env.SUPABASE_DB_URL;

if (!connectionString) {
  console.error(
    "SUPABASE_DB_URL is not set.\n" +
      "Add it to .env.local — Supabase → Project Settings → Database → Connection string (URI).\n" +
      "Use the Session pooler URI, and remember to substitute your database password.",
  );
  process.exit(1);
}

const migrationsDir = path.join(root, "supabase", "migrations");

function checksum(sql) {
  return createHash("sha256").update(sql).digest("hex").slice(0, 16);
}

const client = new pg.Client({
  connectionString,
  // Supabase terminates TLS with its own chain; verification is handled by the
  // hostname in the connection string.
  ssl: { rejectUnauthorized: false },
  application_name: "plano-home-hub-migrate",
});

try {
  await client.connect();

  await client.query(`
    create table if not exists public.schema_migrations (
      filename   text primary key,
      checksum   text not null,
      applied_at timestamptz not null default now()
    );
  `);

  // Bookkeeping, but still a table in a schema PostgREST exposes. RLS on with
  // no policy means anon and authenticated can read nothing; the service role
  // and this script connect as postgres and are unaffected.
  await client.query("alter table public.schema_migrations enable row level security");
  await client.query("revoke all on public.schema_migrations from anon, authenticated");

  const { rows: applied } = await client.query(
    "select filename, checksum from public.schema_migrations",
  );
  const appliedByName = new Map(applied.map((row) => [row.filename, row.checksum]));

  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql")).sort();

  let ran = 0;

  for (const filename of files) {
    const sql = await readFile(path.join(migrationsDir, filename), "utf8");
    const hash = checksum(sql);
    const previous = appliedByName.get(filename);

    if (previous !== undefined) {
      if (previous !== hash) {
        console.error(
          `\n✗ ${filename} has changed since it was applied (${previous} → ${hash}).\n` +
            "  Migrations are immutable once applied. Add a new migration instead.",
        );
        process.exitCode = 1;
        break;
      }
      console.log(`· ${filename} (already applied)`);
      continue;
    }

    if (dryRun) {
      console.log(`→ ${filename} (would apply)`);
      ran += 1;
      continue;
    }

    process.stdout.write(`→ ${filename} ... `);
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query(
        "insert into public.schema_migrations (filename, checksum) values ($1, $2)",
        [filename, hash],
      );
      await client.query("commit");
      console.log("done");
      ran += 1;
    } catch (error) {
      await client.query("rollback");
      console.log("failed");
      console.error(`\n${error.message}`);
      if (error.position) console.error(`  at character ${error.position}`);
      if (error.hint) console.error(`  hint: ${error.hint}`);
      process.exitCode = 1;
      break;
    }
  }

  if (process.exitCode !== 1) {
    console.log(
      ran === 0
        ? "\nNothing to do — the database is up to date."
        : `\n${dryRun ? "Would apply" : "Applied"} ${ran} migration${ran === 1 ? "" : "s"}.`,
    );
  }
} finally {
  await client.end();
}
