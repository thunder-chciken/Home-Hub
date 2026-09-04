-- =============================================================================
-- Map support: coordinates, and an opt-in for showing a business address
--
-- THE PRIVACY PROBLEM THIS SOLVES
--
-- The provider application says, in as many words, "Business address (never
-- published)". `public_providers` has no address column, `docs/PRIVACY_MODEL.md`
-- commits to it, and an integration test enforces it.
--
-- Plotting every provider on a public map would break that promise to every
-- business that has already applied — and a great many trades are run from a
-- home address, so it would be publishing people's homes.
--
-- So it is opt-in. A business with a storefront usually *wants* to be found;
-- a sole trader working out of a spare room does not. Default off:
--
--   opted out  the business appears at the centre of each metro it serves,
--              which is true, useful, and gives nothing away
--   opted in   the business appears at its own address, and the address is
--              published alongside it
--
-- Garage sales are unchanged: they already carry rounded public coordinates and
-- exact private ones, and `public_garage_sale_listings` already decides between
-- them by reveal time. A map simply draws what that view already returns.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Market centres
--
-- Somewhere honest to put a business that serves a metro but has not published
-- an address. Approximate city centres — this is a "roughly here" marker, not a
-- claim about where anyone is.
-- -----------------------------------------------------------------------------

alter table public.markets
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  -- Sensible starting zoom: a metro area wants a closer view than a whole state.
  add column if not exists map_zoom integer not null default 10;

update public.markets m set latitude = v.lat, longitude = v.lng, map_zoom = v.zoom
from (values
  ('dallas-fort-worth',      32.7767,  -96.7970, 10),
  ('houston',                29.7604,  -95.3698, 10),
  ('san-antonio',            29.4241,  -98.4936, 10),
  ('austin',                 30.2672,  -97.7431, 10),
  ('el-paso',                31.7619, -106.4850, 11),
  ('corpus-christi',         27.8006,  -97.3964, 11),
  ('rio-grande-valley',      26.2034,  -98.2300, 10),
  ('lubbock',                33.5779, -101.8552, 11),
  ('amarillo',               35.2220, -101.8313, 11),
  ('waco',                   31.5493,  -97.1467, 11),
  ('killeen-temple',         31.1171,  -97.7278, 11),
  ('beaumont-port-arthur',   30.0802,  -94.1266, 11),
  ('midland-odessa',         31.9973, -102.0779, 11),
  ('tyler-longview',         32.3513,  -95.3011, 10),
  ('bryan-college-station',  30.6280,  -96.3344, 11),
  ('abilene',                32.4487,  -99.7331, 11),
  ('wichita-falls',          33.9137,  -98.4934, 11),
  ('laredo',                 27.5306,  -99.4803, 11),
  ('san-angelo',             31.4638, -100.4370, 11),
  ('texarkana',              33.4418,  -94.0377, 11),
  ('victoria',               28.8053,  -97.0036, 11),
  ('sherman-denison',        33.6357,  -96.6089, 11),
  ('elsewhere-in-texas',     31.9686,  -99.9018,  6),
  ('oklahoma-city',          35.4676,  -97.5164, 10),
  ('tulsa',                  36.1540,  -95.9928, 10),
  ('lawton',                 34.6036,  -98.3959, 11),
  ('enid',                   36.3956,  -97.8784, 11),
  ('stillwater',             36.1156,  -97.0584, 11),
  ('muskogee',               35.7479,  -95.3697, 11),
  ('bartlesville',           36.7473,  -95.9808, 11),
  ('ardmore',                34.1743,  -97.1436, 11),
  ('shawnee',                35.3273,  -96.9253, 11),
  ('ponca-city',             36.7070,  -97.0856, 11),
  ('duncan',                 34.5023,  -97.9578, 11),
  ('mcalester',              34.9334,  -95.7697, 11),
  ('durant',                 33.9937,  -96.3708, 11),
  ('elsewhere-in-oklahoma',  35.5653,  -97.4926,  6)
) as v(slug, lat, lng, zoom)
where m.slug = v.slug;

-- -----------------------------------------------------------------------------
-- Provider opt-in
-- -----------------------------------------------------------------------------

alter table public.providers
  /**
   * Publish the business address and pin it on the map. Default false, and it
   * stays false unless the business itself ticks the box — the address column
   * has been marked "never published" since the application form was written,
   * and this is the only thing that changes that for a given row.
   */
  add column if not exists show_public_address boolean not null default false,
  -- Geocoded from the business address, and only ever populated for a business
  -- that opted in. No opt-in, no coordinates stored.
  add column if not exists public_latitude double precision,
  add column if not exists public_longitude double precision,
  add column if not exists geocoded_at timestamptz;

/**
 * Opting out must actually erase the coordinates, not merely stop showing them.
 * A latitude sitting in a row "we do not display" is still a stored home
 * address, and retention should mean what it says.
 */
create or replace function public.clear_address_on_opt_out()
returns trigger
language plpgsql
as $$
begin
  if not new.show_public_address then
    new.public_latitude := null;
    new.public_longitude := null;
    new.geocoded_at := null;
  end if;
  return new;
end;
$$;

create trigger providers_clear_address_on_opt_out
  before insert or update on public.providers
  for each row execute function public.clear_address_on_opt_out();

-- =============================================================================
-- Map projections
--
-- Separate views from the directory ones. A map needs coordinates and very
-- little else, and keeping it narrow means the map endpoint cannot become an
-- accidental export of the whole directory.
-- =============================================================================

create or replace view public.public_provider_map
with (security_barrier = true)
as
select
  p.id,
  p.slug,
  p.public_name,
  coalesce(p.tagline, '') as tagline,
  p.is_demo,
  p.show_public_address,

  -- Address only when the business asked for it to be published.
  case when p.show_public_address then p.address_line1 else null end as address_line1,
  case when p.show_public_address then p.address_city else null end as address_city,
  case when p.show_public_address then p.address_state else null end as address_state,
  case when p.show_public_address then p.address_zip else null end as address_zip,

  -- An opted-in business sits at its own address. Everyone else sits at the
  -- centre of a metro they serve, which is honest rather than precise.
  case when p.show_public_address then p.public_latitude else m.latitude end as latitude,
  case when p.show_public_address then p.public_longitude else m.longitude end as longitude,
  (p.show_public_address and p.public_latitude is not null) as is_exact_location,

  m.slug as market_slug,
  m.name as market_name,
  m.state_code,

  coalesce(
    (
      select array_agg(c.slug order by c.display_order)
      from public.provider_services ps
      join public.service_categories c on c.id = ps.category_id
      where ps.provider_id = p.id
    ),
    array[]::text[]
  ) as category_slugs

from public.providers p
join public.provider_markets pm on pm.provider_id = p.id
join public.markets m on m.id = pm.market_id and m.is_active
where p.publication_status = 'published'
  and p.application_status = 'approved'
  and m.latitude is not null;

comment on view public.public_provider_map is
  'Map pins for published providers. A business appears once per metro it serves, at that metro centre, unless it opted in to publishing its address — in which case it appears at the address.';

grant select on public.public_provider_map to anon, authenticated;
