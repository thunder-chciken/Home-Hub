/**
 * Seed the database.
 *
 * Usage:
 *   npm run db:seed              reference data only
 *   npm run db:seed -- --demo    reference data plus clearly fictional demo content
 *
 * Two kinds of data live here and they are not the same thing:
 *
 *   Reference data — the Plano locality and its ZIP codes, the ten service
 *   categories, the garage-sale item categories, the plans. This is real
 *   product configuration. It is always seeded, and it is imported from the
 *   TypeScript modules that already define it, so there is exactly one source
 *   of truth rather than a SQL copy that drifts.
 *
 *   Demo content — fictional providers, a sponsored placement, garage sales,
 *   and three local accounts. Only written with `--demo`, always labelled as
 *   fictional, and never using a real business name, a working phone number or
 *   a resident's address (spec §21).
 *
 * The script is idempotent: every write is an upsert keyed on a natural key,
 * so running it twice changes nothing the second time.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import pg from "pg";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(root, ".env.local"), quiet: true });

const { PLANO } = await import("../lib/config/locality");
const { serviceCategories } = await import("../lib/data/categories");
const { plans } = await import("../lib/data/plans");
const { garageSaleItemCategories } = await import("../lib/data/garage-sales");

const withDemo = process.argv.includes("--demo");

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) {
  console.error("SUPABASE_DB_URL is not set. See .env.example.");
  process.exit(1);
}

const db = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
  application_name: "plano-home-hub-seed",
});

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

await db.connect();

try {
  // ---------------------------------------------------------------------------
  // Locality (spec §14)
  // ---------------------------------------------------------------------------
  const { rows: localityRows } = await db.query(
    `insert into public.localities (city, state, state_abbr, time_zone, is_active)
     values ($1, $2, $3, $4, true)
     on conflict (city, state) do update
       set state_abbr = excluded.state_abbr,
           time_zone  = excluded.time_zone,
           is_active  = true
     returning id`,
    [PLANO.city, PLANO.state, PLANO.stateAbbr, PLANO.timeZone],
  );
  const localityId = localityRows[0]!.id as string;

  for (const zip of PLANO.residentialZipCodes) {
    await db.query(
      `insert into public.locality_zip_codes (locality_id, zip_code, is_residential)
       values ($1, $2, true)
       on conflict (locality_id, zip_code) do update set is_residential = true`,
      [localityId, zip],
    );
  }
  for (const zip of PLANO.poBoxZipCodes) {
    await db.query(
      `insert into public.locality_zip_codes (locality_id, zip_code, is_residential)
       values ($1, $2, false)
       on conflict (locality_id, zip_code) do update set is_residential = false`,
      [localityId, zip],
    );
  }
  for (const [index, name] of PLANO.neighborhoods.entries()) {
    await db.query(
      `insert into public.locality_neighborhoods (locality_id, name, display_order, is_active)
       values ($1, $2, $3, true)
       on conflict (locality_id, name) do update
         set display_order = excluded.display_order, is_active = true`,
      [localityId, name, index],
    );
  }
  console.log(
    `✓ Locality: ${PLANO.city}, ${PLANO.stateAbbr} — ` +
      `${PLANO.residentialZipCodes.length} residential ZIPs, ` +
      `${PLANO.poBoxZipCodes.length} PO-box ZIPs, ` +
      `${PLANO.neighborhoods.length} neighbourhoods`,
  );

  // ---------------------------------------------------------------------------
  // Service categories
  // ---------------------------------------------------------------------------
  for (const category of serviceCategories) {
    await db.query(
      `insert into public.service_categories
         (name, slug, short_description, long_description, icon_key,
          display_order, is_active, seo_title, seo_description, faqs)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       on conflict (slug) do update set
         name              = excluded.name,
         short_description = excluded.short_description,
         long_description  = excluded.long_description,
         icon_key          = excluded.icon_key,
         display_order     = excluded.display_order,
         is_active         = excluded.is_active,
         seo_title         = excluded.seo_title,
         seo_description   = excluded.seo_description,
         faqs              = excluded.faqs`,
      [
        category.name,
        category.slug,
        category.shortDescription,
        category.longDescription,
        category.iconKey,
        category.displayOrder,
        category.isActive,
        category.seoTitle,
        category.seoDescription,
        JSON.stringify(category.faqs),
      ],
    );
  }
  console.log(`✓ Service categories: ${serviceCategories.length}`);

  // ---------------------------------------------------------------------------
  // Garage-sale item categories
  // ---------------------------------------------------------------------------
  for (const [index, name] of garageSaleItemCategories.entries()) {
    await db.query(
      `insert into public.garage_sale_categories (name, slug, display_order, is_active)
       values ($1, $2, $3, true)
       on conflict (slug) do update
         set name = excluded.name, display_order = excluded.display_order, is_active = true`,
      [name, slugify(name), index],
    );
  }
  console.log(`✓ Garage-sale item categories: ${garageSaleItemCategories.length}`);

  // ---------------------------------------------------------------------------
  // Plans — money stays in integer cents all the way down
  // ---------------------------------------------------------------------------
  for (const [index, plan] of plans.entries()) {
    await db.query(
      `insert into public.plans
         (name, slug, price_cents, billing_interval, price_qualifier, summary,
          features_json, is_active, grants_sponsored_slot, display_order)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       on conflict (slug) do update set
         name                  = excluded.name,
         price_cents           = excluded.price_cents,
         billing_interval      = excluded.billing_interval,
         price_qualifier       = excluded.price_qualifier,
         summary               = excluded.summary,
         features_json         = excluded.features_json,
         is_active             = excluded.is_active,
         grants_sponsored_slot = excluded.grants_sponsored_slot,
         display_order         = excluded.display_order`,
      [
        plan.name,
        plan.slug,
        plan.priceCents,
        plan.billingInterval,
        plan.priceQualifier,
        plan.summary,
        JSON.stringify(plan.features),
        plan.isActive,
        plan.slug === "featured",
        index,
      ],
    );
  }
  console.log(`✓ Plans: ${plans.length}`);

  if (!withDemo) {
    console.log("\nReference data seeded. Pass --demo to add fictional demo content.");
  } else {
    await seedDemo(db);
  }
} finally {
  await db.end();
}

// =============================================================================
// Demo content — fictional, labelled, and never resembling a real business
// =============================================================================

async function seedDemo(db: pg.Client) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error("\nDemo seeding needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
    process.exitCode = 1;
    return;
  }

  const auth = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Local development accounts. The password is deliberately obvious: these
  // exist only in a development project and must never be created in
  // production. `example.com` is reserved and cannot receive mail.
  const DEMO_PASSWORD = "DemoPassw0rd!2026";
  const demoAccounts = [
    { email: "demo-homeowner@example.com", role: "homeowner", name: "Demo Homeowner" },
    { email: "demo-provider@example.com", role: "provider_member", name: "Demo Provider Member" },
    { email: "demo-admin@example.com", role: "admin", name: "Demo Administrator" },
  ] as const;

  const userIds = new Map<string, string>();

  for (const account of demoAccounts) {
    const { data: created, error } = await auth.auth.admin.createUser({
      email: account.email,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { display_name: account.name },
    });

    if (created?.user) {
      userIds.set(account.email, created.user.id);
    } else if (error?.message?.match(/already been registered|already exists/i)) {
      // Idempotent re-run: find the existing account.
      const { data: list } = await auth.auth.admin.listUsers({ page: 1, perPage: 200 });
      const existing = list?.users.find((u) => u.email === account.email);
      if (!existing) throw new Error(`Could not resolve existing user ${account.email}`);
      userIds.set(account.email, existing.id);
    } else {
      throw new Error(`Creating ${account.email} failed: ${error?.message}`);
    }

    const id = userIds.get(account.email)!;
    await db.query(
      `update public.profiles
          set role = $2::user_role, display_name = $3, email_verified_at = coalesce(email_verified_at, now())
        where id = $1`,
      [id, account.role, account.name],
    );
  }
  console.log(`\n✓ Demo accounts: ${demoAccounts.length} (password: ${DEMO_PASSWORD})`);
  for (const account of demoAccounts) {
    console.log(`    ${account.role.padEnd(16)} ${account.email}`);
  }

  const adminId = userIds.get("demo-admin@example.com")!;
  const providerUserId = userIds.get("demo-provider@example.com")!;
  const homeownerId = userIds.get("demo-homeowner@example.com")!;

  // ---------------------------------------------------------------------------
  // Demo providers
  // ---------------------------------------------------------------------------
  const demoProviders = [
    {
      slug: "demo-provider-north-plano-mechanical",
      publicName: "Demo Provider — Not a Real Business (Mechanical)",
      tagline: "Placeholder listing used to develop the air conditioning category.",
      description:
        "This is seeded demo content, not a real company. It exists so the directory, category pages and profile layout can be reviewed before real providers apply.",
      categories: ["air-conditioning-heating", "electrical"],
      zips: ["75023", "75024", "75025", "75074", "75075", "75093", "75094"],
      neighborhoods: [
        "West Plano",
        "Legacy West",
        "Willow Bend",
        "Deerfield",
        "Prestonwood",
        "Downtown Plano",
        "East Plano",
      ],
      years: 12,
      emergency: true,
      financing: true,
      phone: "(972) 555-0142",
      website: "https://example.com",
      credentials: [
        {
          type: "insurance",
          name: "General liability certificate",
          label: "Insurance document reviewed through June 2027",
          expires: "2027-06-30",
        },
        {
          type: "license",
          name: "State licence",
          label: "Licence number on file and reviewed",
          expires: null,
        },
      ],
      member: true,
    },
    {
      slug: "demo-provider-east-plano-exteriors",
      publicName: "Demo Provider — Not a Real Business (Exteriors)",
      tagline: "Placeholder listing used to develop the roofing and painting categories.",
      description:
        "This is seeded demo content, not a real company. It exercises multi-category listings, service-area filtering and the credential display rules.",
      categories: ["roofing", "painting", "handyman-remodeling"],
      zips: ["75023", "75074", "75075", "75094"],
      neighborhoods: ["East Plano", "Downtown Plano", "Los Rios", "Ridgeview"],
      years: 6,
      emergency: false,
      financing: false,
      phone: "(972) 555-0177",
      website: null,
      credentials: [
        {
          type: "insurance",
          name: "General liability certificate",
          label: "Insurance document reviewed through January 2027",
          expires: "2027-01-31",
        },
      ],
      member: false,
    },
    {
      slug: "demo-provider-plano-grounds",
      publicName: "Demo Provider — Not a Real Business (Grounds)",
      tagline: "Placeholder listing used to develop the lawn care category.",
      description:
        "This is seeded demo content, not a real company. It exercises the free-listing presentation: one category, no credentials on file, no paid placement.",
      categories: ["lawn-care-landscaping"],
      zips: ["75024", "75025", "75093"],
      neighborhoods: ["Deerfield", "Prestonwood", "Willow Bend"],
      years: 3,
      emergency: false,
      financing: false,
      phone: null,
      website: null,
      credentials: [],
      member: false,
    },
  ] as const;

  const providerIds = new Map<string, string>();

  for (const provider of demoProviders) {
    const { rows } = await db.query(
      `insert into public.providers
         (slug, legal_name, public_name, primary_contact_name, public_phone, website_url,
          years_in_business, description, emergency_available, financing_available,
          application_status, publication_status, approved_at, approved_by,
          serves_market_confirmed_at, agreement_version, agreement_accepted_at,
          tagline, is_demo)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'approved','published',now(),$11,now(),'draft-2026-09',now(),$12,true)
       on conflict (slug) do update set
         public_name         = excluded.public_name,
         tagline             = excluded.tagline,
         description         = excluded.description,
         public_phone        = excluded.public_phone,
         website_url         = excluded.website_url,
         years_in_business   = excluded.years_in_business,
         emergency_available = excluded.emergency_available,
         financing_available = excluded.financing_available,
         is_demo             = true
       returning id`,
      [
        provider.slug,
        `${provider.publicName} LLC (demo)`,
        provider.publicName,
        "Demo Contact",
        provider.phone,
        provider.website,
        provider.years,
        provider.description,
        provider.emergency,
        provider.financing,
        adminId,
        provider.tagline,
      ],
    );
    const providerId = rows[0]!.id as string;
    providerIds.set(provider.slug, providerId);

    for (const [index, slug] of provider.categories.entries()) {
      await db.query(
        `insert into public.provider_services (provider_id, category_id, is_primary)
         select $1, c.id, $3 from public.service_categories c where c.slug = $2
         on conflict (provider_id, category_id) do update set is_primary = excluded.is_primary`,
        [providerId, slug, index === 0],
      );
    }

    for (const [index, zip] of provider.zips.entries()) {
      await db.query(
        `insert into public.provider_service_areas (provider_id, zip_code, neighborhood)
         values ($1, $2, $3)
         on conflict (provider_id, zip_code) do update set neighborhood = excluded.neighborhood`,
        [providerId, zip, provider.neighborhoods[index] ?? null],
      );
    }

    for (const credential of provider.credentials) {
      await db.query(
        `insert into public.provider_credentials
           (provider_id, credential_type, name, expires_at, review_status,
            reviewed_at, reviewed_by, public_label)
         select $1, $2::credential_type, $3, $4::date, 'reviewed', now(), $5, $6
         where not exists (
           select 1 from public.provider_credentials
            where provider_id = $1 and credential_type = $2::credential_type and name = $3
         )`,
        [
          providerId,
          credential.type,
          credential.name,
          credential.expires,
          adminId,
          credential.label,
        ],
      );
    }

    if (provider.member) {
      await db.query(
        `insert into public.provider_members (provider_id, user_id, member_role)
         values ($1, $2, 'owner') on conflict (provider_id, user_id) do nothing`,
        [providerId, providerUserId],
      );
    }
  }
  console.log(`✓ Demo providers: ${demoProviders.length} (approved and published)`);

  // ---------------------------------------------------------------------------
  // One demo sponsored placement — presentation only, never affects matching
  // ---------------------------------------------------------------------------
  await db.query(
    `insert into public.sponsored_placements
       (provider_id, category_id, display_order, status, created_by)
     select $1, c.id, 1, 'active', $3
       from public.service_categories c
      where c.slug = $2
        and not exists (
          select 1 from public.sponsored_placements sp
           where sp.provider_id = $1 and sp.category_id = c.id
        )`,
    [providerIds.get("demo-provider-north-plano-mechanical"), "air-conditioning-heating", adminId],
  );
  console.log("✓ Demo sponsored placement: 1 (Air Conditioning & Heating, slot 1)");

  // ---------------------------------------------------------------------------
  // Demo garage sales — placeholder addresses, never a resident's
  // ---------------------------------------------------------------------------
  const upcoming = (weekday: number, hour: number) => {
    const now = new Date();
    const d = new Date(now);
    const delta = (weekday - now.getUTCDay() + 7) % 7 || 7;
    d.setUTCDate(now.getUTCDate() + delta);
    d.setUTCHours(hour + 6, 0, 0, 0); // fixture times expressed in Central
    return d;
  };

  const demoSales = [
    {
      slug: "demo-listing-multi-family-sale",
      title: "Demo Listing — Not a Real Sale (Multi-Family)",
      description:
        "Seeded demo content used to build the garage-sale pages. No real sale is taking place and no resident address is represented.",
      neighborhood: "Downtown Plano",
      zip: "75074",
      start: upcoming(6, 8),
      hours: 6,
      items: ["Furniture", "Kids & baby", "Books", "Tools"],
      payments: ["Cash", "Venmo"],
      notes: "Placeholder access notes. Street parking on the demo block.",
    },
    {
      slug: "demo-listing-moving-sale",
      title: "Demo Listing — Not a Real Sale (Moving)",
      description:
        "Seeded demo content used to exercise the filters, the map fallback list, and the address-reveal countdown. No real sale, address or resident is represented.",
      neighborhood: "Willow Bend",
      zip: "75093",
      start: upcoming(0, 9),
      hours: 4,
      items: ["Home decor", "Kitchen", "Sporting goods"],
      payments: ["Cash"],
      notes: null,
    },
  ] as const;

  for (const sale of demoSales) {
    const end = new Date(sale.start);
    end.setUTCHours(end.getUTCHours() + sale.hours);
    const reveal = new Date(sale.start);
    reveal.setUTCDate(reveal.getUTCDate() - 1);

    const { rows } = await db.query(
      `insert into public.garage_sales
         (owner_id, slug, title, description, address_line1, zip_code, neighborhood,
          exact_latitude, exact_longitude, public_latitude, public_longitude,
          start_at, end_at, address_reveal_at, payment_methods_json, access_notes,
          status, published_at, moderated_by, is_demo)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'published',now(),$17,true)
       on conflict (slug) do update set
         title             = excluded.title,
         description       = excluded.description,
         start_at          = excluded.start_at,
         end_at            = excluded.end_at,
         address_reveal_at = excluded.address_reveal_at,
         status            = 'published',
         is_demo           = true
       returning id`,
      [
        homeownerId,
        sale.slug,
        sale.title,
        sale.description,
        "1 Placeholder Way (demo address — not a real location)",
        sale.zip,
        sale.neighborhood,
        // Deliberately imprecise coordinates near central Plano. The exact pair
        // is what the reveal gate protects, so demo data must not carry a real
        // residential position even before reveal time.
        33.0198,
        -96.6989,
        33.02,
        -96.7,
        sale.start.toISOString(),
        end.toISOString(),
        reveal.toISOString(),
        JSON.stringify(sale.payments),
        sale.notes,
        adminId,
      ],
    );

    const saleId = rows[0]!.id as string;
    for (const item of sale.items) {
      await db.query(
        `insert into public.garage_sale_category_links (garage_sale_id, category_id)
         select $1, c.id from public.garage_sale_categories c where c.slug = $2
         on conflict do nothing`,
        [saleId, slugify(item)],
      );
    }
  }
  console.log(`✓ Demo garage sales: ${demoSales.length} (published, upcoming weekend)`);

  console.log("\nDemo content seeded. Everything above is fictional and labelled as such.");
}
