/**
 * Showcase businesses for every service page (Tulsa metro).
 *
 *   npx tsx scripts/db-seed-showcase.mts
 *
 * Each of the 10 service categories gets 3 sponsored businesses (slots 2–4 in
 * Tulsa, so the integration tests keep slot 1 free) and 5 ordinary directory
 * listings. Every business is fictional and flagged is_demo, so its card wears
 * the "Demo listing" badge. Phone numbers use the reserved 555-01xx range.
 * No ratings: the site never invents a review score.
 *
 * Safe to run again: providers upsert on slug, links use on conflict.
 */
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

type Biz = {
  name: string;
  tagline: string;
  description: string;
  years: number;
  emergency?: boolean;
  financing?: boolean;
  license?: string;
};

/** [3 sponsored, then 5 directory] per category. */
const showcase: Record<string, Biz[]> = {
  "air-conditioning-heating": [
    {
      name: "Redbud Heating & Air",
      tagline: "Same-day AC repair and new system installs across the Tulsa metro.",
      description:
        "Family-run HVAC team covering repairs, tune-ups and full system replacements. Upfront pricing before any work starts.",
      years: 18,
      emergency: true,
      financing: true,
      license: "Mechanical license reviewed",
    },
    {
      name: "Arkansas River Comfort Co.",
      tagline: "Furnaces, heat pumps and ductless mini-splits, installed right.",
      description:
        "Heat pump and mini-split specialists with seasonal maintenance plans for homes in Broken Arrow, Tulsa and Jenks.",
      years: 12,
      financing: true,
      license: "Mechanical license reviewed",
    },
    {
      name: "Green Country Climate Pros",
      tagline: "24/7 heating and cooling repair with no overtime charge.",
      description:
        "Round-the-clock service trucks for no-heat and no-cool calls, plus indoor air quality upgrades.",
      years: 9,
      emergency: true,
      license: "Mechanical license reviewed",
    },
    {
      name: "Coweta Creek Mechanical",
      tagline: "Honest diagnostics and repairs for every brand.",
      description: "Small shop that fixes what can be fixed before talking replacement.",
      years: 22,
    },
    {
      name: "Bluestem Air Service",
      tagline: "Tune-ups, filters and maintenance plans.",
      description: "Spring and fall check-ups that keep systems running longer.",
      years: 7,
    },
    {
      name: "Rose District Heat & Cool",
      tagline: "Local HVAC for Broken Arrow homes.",
      description: "Repairs, thermostats and duct cleaning close to home.",
      years: 5,
      emergency: true,
    },
    {
      name: "Owasso Air Works",
      tagline: "New construction and replacement systems.",
      description: "Equipment sizing, installs and permits handled for you.",
      years: 14,
      financing: true,
    },
    {
      name: "Southside Comfort Techs",
      tagline: "Fast AC repair in south Tulsa and Bixby.",
      description: "Two-tech crew focused on quick repairs and clear quotes.",
      years: 3,
    },
  ],
  electrical: [
    {
      name: "Bright Line Electric",
      tagline: "Panel upgrades, EV chargers and whole-home rewiring.",
      description:
        "Licensed electricians for upgrades, new circuits and code corrections, with clean work and labeled panels.",
      years: 16,
      emergency: true,
      financing: true,
      license: "Electrical contractor license reviewed",
    },
    {
      name: "Haikey Creek Electrical",
      tagline: "Lighting, outlets and generator hookups done safely.",
      description:
        "Residential electrical service from fixture swaps to standby generator installs.",
      years: 11,
      license: "Electrical contractor license reviewed",
    },
    {
      name: "Volt & Vine Electric Co.",
      tagline: "Same-week service calls and storm damage repair.",
      description: "Storm-damage specialists with after-hours response for outages and hazards.",
      years: 8,
      emergency: true,
      license: "Electrical contractor license reviewed",
    },
    {
      name: "Tall Grass Electric",
      tagline: "Ceiling fans, outlets and small jobs welcome.",
      description: "No job too small: fans, switches, GFCI outlets and troubleshooting.",
      years: 6,
    },
    {
      name: "Elm Street Wiring",
      tagline: "Older-home rewiring and panel replacements.",
      description: "Careful work in older homes, including aluminum wiring remediation.",
      years: 24,
    },
    {
      name: "Sooner Spark Electrical",
      tagline: "Landscape and security lighting.",
      description: "Outdoor lighting design and install for yards and driveways.",
      years: 4,
    },
    {
      name: "Midtown Current Electric",
      tagline: "Remodel wiring for kitchens and baths.",
      description: "Works alongside remodel crews to get inspections passed.",
      years: 13,
    },
    {
      name: "Jenks Line & Light",
      tagline: "Hot tub, shop and garage circuits.",
      description: "Dedicated circuits for shops, spas, welders and EV chargers.",
      years: 9,
      emergency: true,
    },
  ],
  plumbing: [
    {
      name: "Clearwater Plumbing Co.",
      tagline: "Leaks, water heaters and drain cleaning, fixed today.",
      description:
        "Full-service plumbing with stocked trucks, so most repairs finish on the first visit.",
      years: 20,
      emergency: true,
      financing: true,
      license: "Plumbing license reviewed",
    },
    {
      name: "Pipe & Pine Plumbing",
      tagline: "Tankless water heaters and repiping specialists.",
      description:
        "Tankless installs, whole-home repipes and water pressure fixes for the Tulsa metro.",
      years: 10,
      financing: true,
      license: "Plumbing license reviewed",
    },
    {
      name: "River Bend Rooter",
      tagline: "24/7 drain and sewer service with camera inspection.",
      description: "Camera-first drain diagnosis, hydro-jetting and sewer line repair.",
      years: 13,
      emergency: true,
      license: "Plumbing license reviewed",
    },
    {
      name: "Kenosha Street Plumbing",
      tagline: "Faucets, toilets and fixture installs.",
      description: "Fixture swaps and small repairs at fair, flat rates.",
      years: 8,
    },
    {
      name: "Bixby Pipeworks",
      tagline: "Slab leak detection and repair.",
      description: "Non-invasive leak detection before anyone breaks concrete.",
      years: 15,
      emergency: true,
    },
    {
      name: "Copperline Plumbing",
      tagline: "Water softeners and filtration.",
      description: "Softener, RO and whole-house filter installs and service.",
      years: 6,
      financing: true,
    },
    {
      name: "Prairie Drain Masters",
      tagline: "Clogged drains cleared, guaranteed.",
      description: "Kitchen, bath and main-line clogs cleared with a 30-day guarantee.",
      years: 4,
    },
    {
      name: "Hometown Water Heater Co.",
      tagline: "Water heater repair and same-day replacement.",
      description: "Gas and electric water heaters repaired or replaced, usually same day.",
      years: 11,
    },
  ],
  roofing: [
    {
      name: "Ridgeline Roofing & Exteriors",
      tagline: "Storm damage roofs and insurance claim help.",
      description:
        "Full roof replacements with help documenting hail and wind damage for your insurer.",
      years: 17,
      financing: true,
      license: "Roofing registration reviewed",
    },
    {
      name: "Shingle Creek Roofing",
      tagline: "Class 4 impact-resistant shingle installs.",
      description: "Impact-rated roofs that can lower premiums, installed by in-house crews.",
      years: 12,
      financing: true,
      license: "Roofing registration reviewed",
    },
    {
      name: "Summit Peak Roof Co.",
      tagline: "Emergency tarping and leak repair, day or night.",
      description: "Leak response, tarping and repairs, plus metal roofing for homes and shops.",
      years: 9,
      emergency: true,
      license: "Roofing registration reviewed",
    },
    {
      name: "Hail Alley Roof Repair",
      tagline: "Small repairs and free roof checkups.",
      description: "Repairs, flashing and vent boots before small leaks become big ones.",
      years: 7,
    },
    {
      name: "Osage Hills Roofing",
      tagline: "Metal and standing-seam roofs.",
      description: "Standing-seam metal roofs for homes, barns and shops.",
      years: 19,
    },
    {
      name: "Top Notch Gutters & Roofing",
      tagline: "Gutters, guards and roof tune-ups.",
      description: "Seamless gutters and guards installed with roof maintenance.",
      years: 5,
    },
    {
      name: "Cardinal Roofing Services",
      tagline: "Re-roofs for older homes.",
      description: "Tear-offs, decking repair and new roofs on older houses.",
      years: 14,
      financing: true,
    },
    {
      name: "Northside Roof Crew",
      tagline: "Fast quotes in Owasso and north Tulsa.",
      description: "Quick inspections and written quotes within a day.",
      years: 3,
    },
  ],
  "lawn-care-landscaping": [
    {
      name: "Bermuda Blade Lawn Care",
      tagline: "Weekly mowing, edging and seasonal cleanups.",
      description:
        "Reliable weekly crews with the same team every visit, plus spring and fall cleanups.",
      years: 11,
      license: "Commercial applicator license reviewed",
    },
    {
      name: "Redbud Landscape Design",
      tagline: "Flower beds, patios and full yard makeovers.",
      description:
        "Design-and-build landscaping, from new beds to stone patios and outdoor lighting.",
      years: 15,
      financing: true,
      license: "Liability insurance reviewed",
    },
    {
      name: "Green Acres Turf & Irrigation",
      tagline: "Sprinkler repair and fertilizer programs.",
      description: "Irrigation repair, winterizing and six-step lawn programs for thicker turf.",
      years: 9,
      license: "Commercial applicator license reviewed",
    },
    {
      name: "Two Brothers Mowing",
      tagline: "Affordable mowing in Broken Arrow.",
      description: "Mowing, trimming and leaf removal at simple flat rates.",
      years: 6,
    },
    {
      name: "Cedar Ridge Tree & Lawn",
      tagline: "Tree trimming and stump grinding.",
      description: "Trimming, removals and stump grinding with full cleanup.",
      years: 18,
    },
    {
      name: "Fresh Cut Yard Co.",
      tagline: "Sod installs and lawn renovation.",
      description: "Sod, seeding and aeration to bring tired lawns back.",
      years: 4,
    },
    {
      name: "Okie Outdoor Living",
      tagline: "Fire pits, pergolas and outdoor kitchens.",
      description: "Outdoor living builds for weekend backyards.",
      years: 8,
      financing: true,
    },
    {
      name: "Garden Gate Landscaping",
      tagline: "Mulch, beds and seasonal color.",
      description: "Bed maintenance, mulch refreshes and seasonal flowers.",
      years: 12,
    },
  ],
  "garage-doors": [
    {
      name: "Lift Right Garage Doors",
      tagline: "Broken springs fixed today, any brand.",
      description: "Spring and cable repairs with parts on every truck, plus new door installs.",
      years: 14,
      emergency: true,
      financing: true,
      license: "Liability insurance reviewed",
    },
    {
      name: "Overhead Pros of Tulsa",
      tagline: "New insulated doors and smart openers.",
      description: "Insulated steel and carriage-style doors with Wi-Fi openers installed.",
      years: 10,
      financing: true,
      license: "Liability insurance reviewed",
    },
    {
      name: "Open Sesame Door Co.",
      tagline: "24/7 garage door repair when you are stuck.",
      description: "After-hours help for doors stuck open or closed, off-track or noisy.",
      years: 7,
      emergency: true,
      license: "Liability insurance reviewed",
    },
    {
      name: "Track & Roller Repair",
      tagline: "Noisy doors tuned up and quiet again.",
      description: "Rollers, tracks and lubrication tune-ups at a flat price.",
      years: 5,
    },
    {
      name: "Iron Gate Garage Doors",
      tagline: "Custom wood and glass doors.",
      description: "Custom and full-view glass doors for modern homes.",
      years: 16,
    },
    {
      name: "Hometown Opener Service",
      tagline: "Opener repair and replacement.",
      description: "Chain, belt and wall-mount openers repaired or replaced.",
      years: 9,
    },
    {
      name: "Broken Arrow Door Works",
      tagline: "Local garage door service.",
      description: "Repairs and installs for Broken Arrow and Coweta.",
      years: 3,
      emergency: true,
    },
    {
      name: "Panel Perfect Doors",
      tagline: "Dented panel replacement.",
      description: "Single-panel replacement so you do not need a whole new door.",
      years: 11,
    },
  ],
  "handyman-remodeling": [
    {
      name: "Keystone Kitchen & Bath",
      tagline: "Kitchens, bathrooms and whole-home remodels.",
      description:
        "Design-build remodeling with a single project lead from first sketch to final walkthrough.",
      years: 19,
      financing: true,
      license: "Liability insurance reviewed",
    },
    {
      name: "Fix-It Fred's Handyman",
      tagline: "Honey-do lists done in a single visit.",
      description: "Drywall, doors, trim, shelves and the small jobs that pile up.",
      years: 12,
      license: "Liability insurance reviewed",
    },
    {
      name: "Bluebonnet Bath & Kitchen",
      tagline: "Walk-in showers and cabinet refacing.",
      description:
        "Tile showers, tub-to-shower conversions and cabinet refacing in about two weeks.",
      years: 8,
      financing: true,
      license: "Liability insurance reviewed",
    },
    {
      name: "Second Story Carpentry",
      tagline: "Decks, porches and custom built-ins.",
      description: "Finish carpentry, decks and built-in shelving.",
      years: 15,
    },
    {
      name: "Main Street Home Repair",
      tagline: "Drywall, doors and trim.",
      description: "Patch, paint-ready drywall and door adjustments.",
      years: 6,
    },
    {
      name: "Turnkey Rental Repairs",
      tagline: "Make-ready work for landlords.",
      description: "Fast turnovers between tenants, from patches to fixtures.",
      years: 4,
    },
    {
      name: "Heritage Home Builders",
      tagline: "Room additions and garage conversions.",
      description: "Permitted additions and conversions with in-house framing.",
      years: 21,
      financing: true,
    },
    {
      name: "Honey-Do Helpers",
      tagline: "Mounting, assembly and small fixes.",
      description: "TV mounting, furniture assembly and picture hanging.",
      years: 3,
    },
  ],
  painting: [
    {
      name: "Fresh Coat Painting Co.",
      tagline: "Interior and exterior painting with a 3-year warranty.",
      description:
        "Full prep, premium paint and a written warranty on every interior and exterior job.",
      years: 13,
      financing: true,
      license: "Liability insurance reviewed",
    },
    {
      name: "Brushstroke Brothers",
      tagline: "Cabinet painting that looks factory-finished.",
      description: "Spray-finished cabinets and trim in about a week, with no brush marks.",
      years: 9,
      license: "Liability insurance reviewed",
    },
    {
      name: "Color Craft Painters",
      tagline: "Exterior repaints, staining and power washing.",
      description: "Exterior repaints, fence and deck staining, and power washing.",
      years: 11,
      license: "Liability insurance reviewed",
    },
    {
      name: "Clean Lines Painting",
      tagline: "Interior rooms painted in a day.",
      description: "One-day room makeovers with furniture moved and replaced.",
      years: 5,
    },
    {
      name: "Prairie Sky Painters",
      tagline: "Drywall repair and repaint.",
      description: "Patch, texture match and paint in one visit.",
      years: 7,
    },
    {
      name: "Oak Leaf Finishes",
      tagline: "Fence and deck staining.",
      description: "Stain and seal for fences, decks and pergolas.",
      years: 14,
    },
    {
      name: "TrueTone Painting",
      tagline: "Color consults included.",
      description: "Free color consults with every whole-home interior.",
      years: 4,
    },
    {
      name: "Sapulpa Road Painting",
      tagline: "Commercial and rental repaints.",
      description: "Quick repaints for rentals and small offices.",
      years: 10,
    },
  ],
  "junk-removal": [
    {
      name: "Haul Yeah Junk Removal",
      tagline: "Same-day pickups, we do all the lifting.",
      description:
        "Furniture, appliances and garage cleanouts hauled away, with donations dropped off for you.",
      years: 8,
      emergency: true,
      license: "Liability insurance reviewed",
    },
    {
      name: "Clean Slate Hauling",
      tagline: "Estate and move-out cleanouts.",
      description: "Whole-house cleanouts for estates, move-outs and rentals.",
      years: 11,
      license: "Liability insurance reviewed",
    },
    {
      name: "Dumpster Dash",
      tagline: "Roll-off dumpsters delivered tomorrow.",
      description: "10 to 30-yard dumpsters for remodels, roofs and big cleanouts.",
      years: 6,
      license: "Liability insurance reviewed",
    },
    {
      name: "Trailer Load Hauling",
      tagline: "Small loads at small prices.",
      description: "Single-item and partial-load pickups.",
      years: 4,
    },
    {
      name: "Green Haul Recycling",
      tagline: "Eco-friendly junk removal.",
      description: "Recycles and donates as much of every load as possible.",
      years: 7,
    },
    {
      name: "Backyard Debris Co.",
      tagline: "Yard waste and storm debris.",
      description: "Branches, fencing and storm debris cleared and hauled.",
      years: 9,
      emergency: true,
    },
    {
      name: "Appliance Pickup Pros",
      tagline: "Old appliances hauled away.",
      description: "Fridges, washers and water heaters removed and recycled.",
      years: 5,
    },
    {
      name: "Garage Rescue Hauling",
      tagline: "Garage and attic cleanouts.",
      description: "Sort, haul and sweep so you can park inside again.",
      years: 3,
    },
  ],
  "pest-control": [
    {
      name: "Shieldline Pest Control",
      tagline: "Quarterly pest plans with free re-treats.",
      description:
        "Year-round protection from ants, roaches, spiders and scorpions, with free re-treats between visits.",
      years: 15,
      license: "Pesticide applicator license reviewed",
    },
    {
      name: "Termite Tamers of Oklahoma",
      tagline: "Termite inspections and bait systems.",
      description: "Termite inspections for home sales, liquid treatments and bait stations.",
      years: 20,
      financing: true,
      license: "Pesticide applicator license reviewed",
    },
    {
      name: "Critter Gone Wildlife",
      tagline: "Raccoons, squirrels and snakes removed humanely.",
      description: "Humane wildlife removal plus exclusion work to keep animals out.",
      years: 9,
      emergency: true,
      license: "Pesticide applicator license reviewed",
    },
    {
      name: "Mosquito Free Yards",
      tagline: "Monthly mosquito and tick treatments.",
      description: "Backyard barrier sprays from spring to fall.",
      years: 6,
    },
    {
      name: "Bug Out Exterminating",
      tagline: "One-time treatments, no contract.",
      description: "Single treatments for ants, roaches and spiders.",
      years: 12,
    },
    {
      name: "Green Country Pest Pros",
      tagline: "Pet-safe pest control.",
      description: "Low-toxicity treatments safe for kids and pets.",
      years: 8,
    },
    {
      name: "Bed Bug Busters",
      tagline: "Heat treatments for bed bugs.",
      description: "Whole-room heat treatments in a single day.",
      years: 5,
      emergency: true,
    },
    {
      name: "Rodent Patrol",
      tagline: "Mice and rat control.",
      description: "Trapping, sealing entry points and attic cleanup.",
      years: 10,
    },
  ],
};

/** Tulsa-metro ZIPs: Broken Arrow, Tulsa, Jenks, Bixby, Owasso, Coweta. */
const ZIP_SETS = [
  ["74011", "74012", "74014", "74133", "74136"],
  ["74011", "74012", "74037", "74008", "74137"],
  ["74014", "74429", "74012", "74055"],
  ["74133", "74136", "74137", "74105"],
];

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const db = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await db.connect();

try {
  await db.query("begin");

  const { rows: market } = await db.query("select id from public.markets where slug = 'tulsa'");
  const tulsaId = market[0]?.id as string | undefined;
  if (!tulsaId) throw new Error("Tulsa market not found");

  const { rows: admin } = await db.query(
    "select id from public.profiles where role = 'admin' order by created_at limit 1",
  );
  const adminId = (admin[0]?.id as string | undefined) ?? null;

  let phone = 100;
  let count = 0;
  let placements = 0;

  for (const [categorySlug, businesses] of Object.entries(showcase)) {
    const { rows: cat } = await db.query(
      "select id from public.service_categories where slug = $1",
      [categorySlug],
    );
    const categoryId = cat[0]?.id as string | undefined;
    if (!categoryId) throw new Error(`Category ${categorySlug} not found`);

    for (const [index, biz] of businesses.entries()) {
      const slug = `showcase-${slugify(biz.name)}`;
      const publicPhone = `(918) 555-0${String(phone++).padStart(3, "0")}`;

      const { rows } = await db.query(
        `insert into public.providers
           (slug, legal_name, public_name, primary_contact_name, public_phone, website_url,
            years_in_business, description, emergency_available, financing_available,
            application_status, publication_status, approved_at, approved_by,
            serves_market_confirmed_at, agreement_version, agreement_accepted_at,
            tagline, is_demo, state_code)
         values ($1,$2,$3,'Demo Contact',$4,null,$5,$6,$7,$8,'approved','published',now(),$9,
                 now(),'draft-2026-09',now(),$10,true,'OK')
         on conflict (slug) do update set
           public_name = excluded.public_name, tagline = excluded.tagline,
           description = excluded.description, public_phone = excluded.public_phone,
           years_in_business = excluded.years_in_business,
           emergency_available = excluded.emergency_available,
           financing_available = excluded.financing_available,
           application_status = 'approved', publication_status = 'published', is_demo = true
         returning id`,
        [
          slug,
          `${biz.name} LLC (demo)`,
          biz.name,
          publicPhone,
          biz.years,
          biz.description,
          biz.emergency ?? false,
          biz.financing ?? false,
          adminId,
          biz.tagline,
        ],
      );
      const providerId = rows[0]!.id as string;

      await db.query(
        `insert into public.provider_services (provider_id, category_id, is_primary)
         values ($1, $2, true) on conflict (provider_id, category_id) do nothing`,
        [providerId, categoryId],
      );
      await db.query(
        `insert into public.provider_markets (provider_id, market_id)
         values ($1, $2) on conflict (provider_id, market_id) do nothing`,
        [providerId, tulsaId],
      );
      for (const zip of ZIP_SETS[index % ZIP_SETS.length]!) {
        await db.query(
          `insert into public.provider_service_areas (provider_id, zip_code)
           values ($1, $2) on conflict (provider_id, zip_code) do nothing`,
          [providerId, zip],
        );
      }

      if (biz.license) {
        await db.query(
          `insert into public.provider_credentials
             (provider_id, credential_type, name, expires_at, review_status,
              reviewed_at, reviewed_by, public_label)
           select $1, $2::credential_type, $3, '2027-12-31', 'reviewed', now(), $4, $5
           where not exists (select 1 from public.provider_credentials where provider_id = $1)`,
          [
            providerId,
            /insurance/i.test(biz.license) ? "insurance" : "license",
            biz.license,
            adminId,
            `${biz.license} through December 2027`,
          ],
        );
      }

      // The first three are the sponsored ones: Tulsa slots 2, 3 and 4.
      if (index < 3) {
        await db.query(
          `insert into public.sponsored_placements
             (provider_id, category_id, market_id, display_order, status, created_by)
           select $1, $2, $3, $4, 'active', $5
           where not exists (
             select 1 from public.sponsored_placements
              where provider_id = $1 and category_id = $2 and market_id = $3
           )`,
          [providerId, categoryId, tulsaId, index + 2, adminId],
        );
        placements++;
      }
      count++;
    }
  }

  await db.query("commit");
  console.log(`✓ Showcase businesses: ${count} (${placements} sponsored)`);
} catch (error) {
  await db.query("rollback");
  throw error;
} finally {
  await db.end();
}
